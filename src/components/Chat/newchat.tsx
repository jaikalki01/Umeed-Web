import { useEffect, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  UserX,
  UserCheck,
  MessageCircle,
  Phone,
  Video,
  ArrowLeft,
  X,
  Check,
  CheckCheck,
} from 'lucide-react';
import {
  getChatUsers,
  getMessagesForUser,
  toggleBlockUser,
} from '@/helpers/apiHelper';
import { BASE_URL1, BASE_URL } from '@/config';
import { useAuth } from '@/context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '@/components/ui/use-toast';

const playstore = '/img/google-play-store.png';

interface ChatScreenProps {
  chatUser?: any;
  onBack?: () => void;
  onBlock?: (userId: string) => void;
}

const PAGE_LIMIT = 20; // messages per "page" load

const ChatScreen = ({ chatUser: initialChatUser, onBack, onBlock }: ChatScreenProps) => {
  const [chatUsers, setChatUsers] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any | null>(
    initialChatUser ? { user: initialChatUser } : null
  );

  // messages array will be stored in ascending chronological order (oldest -> newest)
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreOlder, setHasMoreOlder] = useState(true);

  const [activePopup, setActivePopup] = useState<'voice' | 'video' | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null); // scroll container ref
  const { user } = useAuth();
  const { toast } = useToast();
  const [isProcessingBlock, setIsProcessingBlock] = useState(false);
  const [localBlocked, setLocalBlocked] = useState<boolean | null>(null); // optimistic local state

  const selectedChatId = selectedUser?.user?.id;

  // Scroll to bottom when new messages appended to show newest
  useEffect(() => {
    // only auto-scroll when not loading older pages. If we've prepended older messages we preserve scroll.
    if (!loadingOlder) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loadingOlder]);

  // ----------------------
  // Helpers
  // ----------------------
  const formatTime = (timestamp?: string) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getLastMessagePreview = (chat: any): string => {
    const raw = chat?.last_message;
    if (!raw) return 'Start a conversation';
    let parsed: any = null;
    if (typeof raw === 'object') parsed = raw;
    else if (typeof raw === 'string') {
      try {
        parsed = JSON.parse(raw);
      } catch {}
    }
    if (parsed && parsed.type) {
      switch (parsed.type) {
        case 'chat_message':
          return String(parsed.message ?? '').trim() || 'Start a conversation';
        case 'audio_call':
          return 'Audio Call';
        case 'video_call':
          return 'Video Call';
        case 'block':
          return parsed.blocked ? 'User blocked' : 'User unblocked';
        default:
          return parsed.message ? String(parsed.message) : 'Start a conversation';
      }
    }
    return typeof raw === 'string' ? raw.trim() || 'Start a conversation' : 'Start a conversation';
  };

  const updateChatUsersLastMessage = (otherId: string, lastMessagePayload: any) => {
    setChatUsers((prev) =>
      prev.map((c) => {
        if (!c.user) return c;
        if (c.user.id === otherId) {
          return {
            ...c,
            last_message:
              typeof lastMessagePayload === 'string'
                ? lastMessagePayload
                : JSON.stringify(lastMessagePayload),
            timestamp: lastMessagePayload.timestamp ?? new Date().toISOString(),
          };
        }
        return c;
      })
    );
  };

  // Apply block event to chatUsers and selectedUser
  const applyBlockEventToState = (by_id: string, target_id: string, blocked: boolean) => {
    setChatUsers((prev) =>
      prev.map((c) => {
        const uid = c.user?.id;
        if (!uid) return c;
        if (uid === target_id && by_id === user.id) {
          return { ...c, isBlocked: blocked };
        }
        if (uid === by_id && target_id === user.id) {
          return { ...c, isBlockedByOther: blocked };
        }
        return c;
      })
    );

    setSelectedUser((prev: any) => {
      if (!prev) return prev;
      const otherId = prev.user?.id;
      if (!otherId) return prev;
      const next = { ...prev };
      if (by_id === otherId && target_id === user.id) next.isBlockedByOther = blocked;
      if (by_id === user.id && target_id === otherId) {
        next.isBlocked = blocked;
        setLocalBlocked(blocked);
      }
      return next;
    });
  };

  // handle socket typed event or nested event
  const handleSocketEvent = (ev: any, outer?: any) => {
    if (!ev || !ev.type) return;
    switch (ev.type) {
      case 'block': {
        const { by_id, target_id, blocked } = ev;
        applyBlockEventToState(by_id, target_id, !!blocked);
        break;
      }
      case 'chat_message': {
        const payload = {
          id: ev.id ?? outer?.id ?? Date.now(),
          sender_id: ev.from_id ?? outer?.from_id,
          receiver_id: ev.to_id ?? outer?.to_id,
          message: ev.message ?? outer?.message,
          timestamp: ev.timestamp ?? outer?.timestamp ?? new Date().toISOString(),
          is_read: ev.is_read ?? false,
          parsed: ev,
        };
        // append and update chat list preview
        setMessages((prev) => [...prev, payload]);
        const otherId = payload.sender_id === user.id ? payload.receiver_id : payload.sender_id;
        if (otherId) {
          updateChatUsersLastMessage(otherId, { type: 'chat_message', message: payload.message, timestamp: payload.timestamp });
        }
        break;
      }
      default:
        break;
    }
  };

  // ----------------------
  // Fetch chat users
  // ----------------------
  const fetchUsers = async () => {
    try {
      const users = await getChatUsers();
      setChatUsers((users as any[]) || []);
      if (selectedUser && users) {
        const updated = (users as any[]).find((c: any) => c.user?.id === selectedUser.user?.id);
        if (updated) {
          setSelectedUser(updated); // ensure block icons reflect server state
        }
      }
    } catch (err) {
      console.error('Failed to fetch chat users', err);
    }
  };

  useEffect(() => {
    if (initialChatUser) return;
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialChatUser]);

  // ----------------------
  // Fetch messages with "before_id" pagination
  // - initial load: get latest PAGE_LIMIT messages (server should return newest->oldest)
  // - we convert them to oldest->newest by reversing
  // - when loading older: call with before_id = oldestMessageId and prepend reversed older batch
  const [messageOffset, setMessageOffset] = useState(0);
  // ----------------------
 const fetchInitialMessages = async (otherId: string) => {
  setLoadingMessages(true);
  setHasMoreOlder(true);
  try {
    // call helper with (otherUserId, limit, offset)
    const newestFirst = (await getMessagesForUser(otherId, PAGE_LIMIT, 0)) || [];
    // convert to oldest -> newest for rendering
    const oldestFirst = Array.isArray(newestFirst) ? newestFirst.slice().reverse() : [];
    setMessages(oldestFirst);

    // if server returned exactly PAGE_LIMIT, there may be older messages
    setHasMoreOlder(Array.isArray(newestFirst) && newestFirst.length === PAGE_LIMIT);

    // set next offset to PAGE_LIMIT (so next loadOlder call will request page 2)
    setMessageOffset(PAGE_LIMIT);

    // scroll to bottom after initial load
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'auto' }), 50);
  } catch (err) {
    console.error('Failed to load messages', err);
  } finally {
    setLoadingMessages(false);
  }
};

// Load older messages using offset pagination
const loadOlderMessages = async () => {
  if (!selectedChatId || loadingOlder || !hasMoreOlder) return;
  // if messages is empty we should call fetchInitialMessages instead
  if (messages.length === 0) {
    await fetchInitialMessages(selectedChatId);
    return;
  }

  setLoadingOlder(true);
  try {
    const oldestId = messages[0].id; // not used for offset paging but kept if needed later
    const container = containerRef.current;
    const prevScrollHeight = container?.scrollHeight ?? 0;
    const prevScrollTop = container?.scrollTop ?? 0;

    // request older page using current messageOffset
    const newestFirstOlder = (await getMessagesForUser(selectedChatId, PAGE_LIMIT, messageOffset)) || [];

    // no more older messages
    if (!Array.isArray(newestFirstOlder) || newestFirstOlder.length === 0) {
      setHasMoreOlder(false);
      setLoadingOlder(false);
      return;
    }

    // convert to oldest->newest
    const oldestFirstOlder = newestFirstOlder.slice().reverse();

    // prepend older messages to existing array
    setMessages((prev) => [...oldestFirstOlder, ...prev]);

    // advance offset for next page
    setMessageOffset((prev) => prev + PAGE_LIMIT);

    // if server returned fewer than page size, no more older
    setHasMoreOlder(newestFirstOlder.length === PAGE_LIMIT);

    // preserve scroll position so user stays at same place in timeline
    setTimeout(() => {
      const newScrollHeight = container?.scrollHeight ?? 0;
      if (container) {
        container.scrollTop = newScrollHeight - prevScrollHeight + prevScrollTop;
      }
    }, 20);
  } catch (err) {
    console.error('Failed to load older messages', err);
  } finally {
    setLoadingOlder(false);
  }
};

// useEffect to call initial load when selectedChatId changes — replace your previous hook with this:
useEffect(() => {
  if (!selectedChatId) {
    setMessages([]);
    setMessageOffset(0);
    return;
  }
  // initial load
  fetchInitialMessages(selectedChatId);

  // Also refresh chat user flags (block status)
  (async () => {
    await fetchUsers();
    // sync selectedUser from fresh chatUsers list if present
    const users = await getChatUsers();
if (Array.isArray(users)) {
  const updated = users.find((c: any) => c.user?.id === selectedChatId);
  if (updated) setSelectedUser(updated);
}

  })();

  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [selectedChatId]);

  // When selected user changes, fetch initial messages & ensure selectedUser block flags reflect server
  useEffect(() => {
    if (!selectedChatId) {
      setMessages([]);
      return;
    }
    // fetch messages
    fetchInitialMessages(selectedChatId);
    // ensure selectedUser flags up-to-date from server chat list
    (async () => {
      await fetchUsers();
      // after fetchUsers, find selected user and set
      const updated = chatUsers.find((c) => c.user?.id === selectedChatId);
      if (updated) setSelectedUser(updated);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChatId]);

  // ----------------------
  // WebSocket connection per selected chat
  // ----------------------
  useEffect(() => {
    // close previous socket
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {}
      wsRef.current = null;
    }

    if (!selectedChatId) return;

    const token = localStorage.getItem('token') || localStorage.getItem('access_token') || '';
    const wsUrl = `${BASE_URL.replace(/^http/, 'ws')}/chat/ws/chat/${selectedChatId}?token=${token}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      // console.log('WS connected', wsUrl);
    };

    ws.onmessage = (event) => {
      let data: any = null;
      try {
        data = JSON.parse(event.data);
      } catch {
        data = { raw: event.data };
      }

      // 1) top-level typed event
      if (data && data.type) {
        handleSocketEvent(data);
        return;
      }

      // 2) nested typed event inside data.message string
      if (data && typeof data.message === 'string') {
        try {
          const inner = JSON.parse(data.message);
          if (inner && inner.type) {
            handleSocketEvent(inner, data);
            return;
          }
        } catch {}
      }

      // 3) fallback chat message
      if (data && (typeof data.message === 'string' || data.raw)) {
        const payload = {
          id: data.id ?? Date.now(),
          sender_id: data.from_id ?? data.sender_id ?? null,
          receiver_id: data.to_id ?? data.receiver_id ?? null,
          message: data.message ?? data.raw ?? '',
          timestamp: data.timestamp ?? new Date().toISOString(),
          is_read: data.is_read ?? false,
        };

        // If payload is a system event encoded as message string, try parse and handle
        if (typeof payload.message === 'string') {
          try {
            const parsed = JSON.parse(payload.message);
            if (parsed && parsed.type) {
              handleSocketEvent(parsed, payload);
              return;
            }
          } catch {}
        }

        // Append to messages (newest at bottom)
        setMessages((prev) => [...prev, payload]);
        // update chat preview
        const otherId = payload.sender_id === user.id ? payload.receiver_id : payload.sender_id;
        if (otherId) updateChatUsersLastMessage(otherId, { type: 'chat_message', message: payload.message, timestamp: payload.timestamp });
        return;
      }

      // final fallback raw
      if (data && data.raw) {
        setMessages((prev) => [
          ...prev,
          { id: Date.now(), sender_id: null, receiver_id: null, message: data.raw, timestamp: new Date().toISOString() },
        ]);
      }
    };

    ws.onerror = (err) => console.error('WebSocket error', err);
    ws.onclose = () => {
      // console.log('WS closed');
    };

    return () => {
      try {
        ws.close();
      } catch {}
      wsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChatId, user?.id]);

  // ----------------------
  // Send message
  // ----------------------
  const handleSendMessage = () => {
    if (!selectedChatId) return;
    if (newMessage.trim() && wsRef.current?.readyState === WebSocket.OPEN) {
      const payload = { type: 'chat_message', message: newMessage };
      wsRef.current.send(JSON.stringify(payload));

      // optimistic append
      const optimistic = {
        id: Date.now(),
        sender_id: user.id,
        receiver_id: selectedChatId,
        message: newMessage,
        timestamp: new Date().toISOString(),
        is_read: false,
        parsed: payload,
      };
      setMessages((prev) => [...prev, optimistic]);
      updateChatUsersLastMessage(selectedChatId, { ...payload, timestamp: optimistic.timestamp });
      setNewMessage('');
    }
  };

  // ----------------------
  // Toggle block/unblock (optimistic) + re-fetch users to refresh flags
  // ----------------------
  const isBlocked = localBlocked !== null ? localBlocked : !!(selectedUser?.isBlocked);
  const isBlockedByOther = !!(selectedUser?.isBlockedByOther);
  const otherId = selectedUser?.user?.id;

  const handleToggleBlock = async () => {
    if (!otherId) return;
    if (isBlockedByOther) return;

    const previous = isBlocked;
    const nextBlocked = !previous;
    setLocalBlocked(nextBlocked);
    setIsProcessingBlock(true);
    try {
      await toggleBlockUser(otherId);
      await fetchUsers(); // refresh server authoritative block flags

      // emit block event via WS (server should rebroadcast) — best effort
      const ws = wsRef.current;
      const eventPayload = { type: 'block', by_id: user.id, target_id: otherId, blocked: nextBlocked };
      try {
        if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(eventPayload));
      } catch (e) {
        console.warn('Failed to emit block event via WS', e);
      }

      toast({ title: nextBlocked ? 'User Blocked' : 'User Unblocked' });
      // ensure selectedUser updated from latest chatUsers
      const updated = chatUsers.find((c) => c.user?.id === otherId);
      if (updated) setSelectedUser(updated);
      else setSelectedUser((prev: any) => (prev ? { ...prev, isBlocked: nextBlocked } : prev));
    } catch (err) {
      console.error('Block/unblock failed', err);
      setLocalBlocked(previous);
      toast({ title: 'Action failed', description: 'Could not update block status. Please try again.' });
    } finally {
      setIsProcessingBlock(false);
    }
  };

  // ----------------------
  // Scroll event: detect scroll-to-top to load older messages
  // ----------------------
  const onScrollContainer = (e: React.UIEvent<HTMLDivElement, UIEvent>) => {
    const el = e.currentTarget;
    if (el.scrollTop <= 20 && !loadingOlder && hasMoreOlder) {
      // load older messages
      loadOlderMessages();
    }
  };

  // ----------------------
  // Back handler
  // ----------------------
  const handleBack = () => {
    setSelectedUser(null);
    setMessages([]);
    if (onBack) onBack();
  };

  // ----------------------
  // Render
  // ----------------------
  return (
    <div className="flex flex-col min-h-screen pb-16 md:pb-0">
      <main className="flex-1">
        {selectedUser ? (
          <div className="flex flex-col h-[calc(100vh-80px)] ">
            {/* Chat Header */}
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-4 flex items-center space-x-3 sticky top-0 z-50">
              <Button variant="ghost" size="sm" onClick={handleBack} className="text-white hover:bg-white/20">
                <ArrowLeft className="w-5 h-5" />
              </Button>

              <img
                src={
                  selectedUser.user.photo1 === 'nophoto.gif'
                    ? `${BASE_URL1}/umeedc00145b6-a62e-4cc0-a258-7d35443c8fb4newlogo.png`
                    : `${BASE_URL1}/${selectedUser.user.photo1}`
                }
                alt={user.id}
                className="w-10 h-10 rounded-full object-cover"
                onError={(e) => {
                  e.currentTarget.src = `${BASE_URL1}/umeedc00145b6-a62e-4cc0-a258-7d35443c8fb4newlogo.png`;
                }}
              />
              <div className="flex-1">
                <h3 className="font-semibold">{selectedUser.user.id}</h3>
                <p className="text-sm opacity-90">
                  {selectedUser.user.onlineUsers ? 'Online' : 'Last seen recently'}
                </p>
              </div>

              {/* Call & Block controls */}
              <div className="flex space-x-2">
                <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={() => setActivePopup('voice')}>
                  <Phone className="w-5 h-5" />
                </Button>
                <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={() => setActivePopup('video')}>
                  <Video className="w-5 h-5" />
                </Button>

                {isBlockedByOther ? (
                  <div className="flex items-center space-x-2">
                    <div className="px-3 py-1 rounded-full bg-gray-700 text-white text-sm opacity-80">Blocked</div>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-white hover:bg-white/20 flex items-center space-x-2"
                    onClick={handleToggleBlock}
                    disabled={isProcessingBlock}
                    title={isBlocked ? 'Unblock user' : 'Block user'}
                  >
                    {isBlocked ? <UserCheck className="w-5 h-5" /> : <UserX className="w-5 h-5" />}
                  </Button>
                )}
              </div>
            </div>

            {/* Chat Messages */}
            <div
              ref={containerRef}
              onScroll={onScrollContainer}
              className="flex-1 p-4 space-y-3 pb-28 md:pb-6 overflow-y-auto"
              style={{ display: 'flex', flexDirection: 'column' }}
            >
              {/* Loading older indicator */}
              {loadingOlder && (
                <div className="text-center text-gray-500 py-2">Loading older messages...</div>
              )}

              {loadingMessages && messages.length === 0 ? (
                <div className="text-center text-gray-400">Loading messages...</div>
              ) : (
                <>
                  {/* messages are oldest->newest. render in that order */}
                  {messages.map((msg) => {
                    const parsed = msg.parsed ?? (typeof msg.message === 'object' ? msg.message : null);

                    // system events (block)
                    if (parsed && parsed.type && parsed.type !== 'chat_message') {
                      if (parsed.type === 'block') {
                        return (
                          <div key={msg.id} className="flex justify-center">
                            <div className="text-xs text-gray-500 italic py-1">
                              {parsed.blocked ? 'User has been blocked' : 'User was unblocked'}
                            </div>
                          </div>
                        );
                      }
                      if (parsed.type === 'audio_call' || parsed.type === 'video_call') {
                        const callLabel = parsed.type === 'audio_call' ? 'Audio Call' : 'Video Call';
                        return (
                          <div key={msg.id} className={`flex ${msg.sender_id === user.id ? 'justify-end' : 'justify-start'}`}>
                            <div className="px-4 py-2 rounded-2xl text-sm max-w-[80%] bg-gray-100 text-gray-800">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  toast({
                                    title: `${callLabel} Feature`,
                                    description: 'Download the Umeed App to use calling features.',
                                  })
                                }
                              >
                                {callLabel}
                              </Button>
                              <div className="text-xs text-gray-500 mt-2">{formatTime(msg.timestamp)}</div>
                            </div>
                          </div>
                        );
                      }
                      // hide other system events by default
                      return null;
                    }

                    // normal chat message
                    let displayText = '';
                    try {
                      if (parsed && parsed.type === 'chat_message') displayText = parsed.message ?? '';
                      else if (typeof msg.message === 'string') displayText = msg.message;
                      else displayText = String(msg.message ?? '');
                    } catch {
                      displayText = String(msg.message ?? '');
                    }

                    const isMine = msg.sender_id === user.id;

                    return (
                      <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`px-4 py-2 rounded-2xl text-sm sm:text-base max-w-[80%] sm:max-w-sm md:max-w-md break-words ${
                            isMine ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-yellow' : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          <p>{displayText}</p>
                          <div className="flex items-center justify-between mt-1">
                            <p className={`text-xs ${isMine ? 'text-white/70' : 'text-gray-500'}`}>{formatTime(msg.timestamp)}</p>
                            {isMine && (
                              <span className="ml-2">
                                {msg.is_read ? <CheckCheck className="w-4 h-4 text-green-500" /> : <Check className="w-4 h-4 text-gray-400" />}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <div ref={bottomRef} />
                </>
              )}
            </div>

            {/* Input */}
            <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4 z-[60] md:z-20 pb-[env(safe-area-inset-bottom)]">
              <div className="flex space-x-2 mt-2">
                <Input
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={isBlocked || isBlockedByOther ? 'Messaging disabled' : 'Type a message...'}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  className="flex-1"
                  disabled={isBlocked || isBlockedByOther}
                />
                <Button
                  onClick={handleSendMessage}
                  className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
                  disabled={!newMessage.trim() || isBlocked || isBlockedByOther}
                >
                  Send
                </Button>
              </div>
            </div>
          </div>
        ) : (
          // Chat user list
          <div className="p-4 pb-20 md:pb-4">
            <h2 className="text-xl font-bold mb-4">Messages</h2>
            <div className="space-y-3">
              {chatUsers.length === 0 ? (
                <div className="p-6 text-center text-gray-400">No chat started</div>
              ) : (
                chatUsers.map((chat) =>
                  chat.user ? (
                    <Card
                      key={chat.user.id}
                      className="p-3 cursor-pointer"
                      onClick={() => {
                        setSelectedUser(chat);
                        fetchInitialMessages(chat.user.id);
                      }}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-3">
                          <div className="relative">
                            <img
                              src={
                                chat.user.photo1 === 'nophoto.gif'
                                  ? `${BASE_URL1}/umeedc00145b6-a62e-4cc0-a258-7d35443c8fb4newlogo.png`
                                  : `${BASE_URL1}/${chat.user.photo1}`
                              }
                              alt={user.id}
                              className="w-12 h-12 rounded-full object-cover"
                              onError={(e) => {
                                e.currentTarget.src = `${BASE_URL1}/umeedc00145b6-a62e-4cc0-a258-7d35443c8fb4newlogo.png`;
                              }}
                            />
                            {chat.user.onlineUsers && <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold truncate">{chat.user.id}</h3>
                              <div className="flex items-center space-x-2">
                                {chat.is_read ? <CheckCheck className="w-4 h-4 text-green-500" /> : <Check className="w-4 h-4 text-gray-400" />}
                                {chat.timestamp && <span className="text-xs text-gray-500">{formatTime(chat.timestamp)}</span>}
                              </div>
                            </div>

                            <p className="text-sm text-gray-600 truncate">{getLastMessagePreview(chat)}</p>
                          </div>

                          <MessageCircle className="w-5 h-5 text-gray-400" />
                        </div>
                      </CardContent>
                    </Card>
                  ) : null
                )
              )}
            </div>
          </div>
        )}
      </main>

      {/* Voice & Video Popup */}
      <AnimatePresence>
        {activePopup && (
          <motion.div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-[999]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} transition={{ duration: 0.3 }} className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8 w-[90%] max-w-sm sm:max-w-md text-center relative">
              <button onClick={() => setActivePopup(null)} className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 transition">
                <X className="w-6 h-6" />
              </button>

              <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-4">Enhance Your Experience!</h2>
              <p className="text-gray-600 text-sm sm:text-base mb-6 leading-relaxed">
                For a smoother and faster experience, download the <span className="font-semibold text-pink-500">Umeed App</span>.
              </p>

              <a href="https://play.google.com/store/apps/details?id=com.umeeds.app&hl=en_IN&gl=US" target="_blank" rel="noopener noreferrer" className="inline-block bg-pink-500 text-white font-medium text-sm sm:text-base px-6 py-3 rounded-full hover:bg-pink-600 transition-all shadow-lg">
                Download Umeed App
              </a>

              <div className="mt-4">
                <img src={playstore} alt="Get it on Google Play" className="mx-auto w-36 sm:w-44" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChatScreen;
