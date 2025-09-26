import { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Handshake,
  MessageCircle,
  UserCheck,
  UserX,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Briefcase,
  Calendar,
  Phone,
  ArrowLeft,
  X,
  Check,
  CheckCheck,
  Video
} from 'lucide-react';
import { BASE_URL1, BASE_URL } from '@/config';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { getChatUsers, getMessagesForUser, toggleBlockUser } from '@/helpers/apiHelper';
import { useAuth } from '@/context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '@/components/ui/use-toast';

const playstore = '/img/google-play-store.png';
const PAGE_LIMIT = 20;
const PLACEHOLDER = "/img/umeedNew.png";
const DAILY_SELECTION_KEY = 'umeed_chat_selections';
const DAILY_LIMIT = 5;

interface ChatScreenProps {
  chatUser?: any;
  onBack?: () => void;
  onBlock?: (userId: string) => void;
  setCurrentScreen?: (screen: string) => void; // optional prop to switch to membership screen
}

const ChatScreen = ({ chatUser: initialChatUser, onBack, onBlock, setCurrentScreen }: ChatScreenProps) => {
  const [chatUsers, setChatUsers] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any | null>(
    initialChatUser ? { user: initialChatUser } : null
  );

  // messages stored oldest -> newest
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreOlder, setHasMoreOlder] = useState(true);
  const [messageOffset, setMessageOffset] = useState(0);

  const [activePopup, setActivePopup] = useState<'voice' | 'video' | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [isProcessingBlock, setIsProcessingBlock] = useState(false);
  const [localBlocked, setLocalBlocked] = useState<boolean | null>(null);

  const selectedChatId = selectedUser?.user?.id;

  // auto scroll to bottom after new messages but not when we are prepending older messages
  useEffect(() => {
    if (!loadingOlder) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loadingOlder]);

  // ---------------------
  // Helpers for daily selection limit (localStorage)
  // ---------------------
  type SelectionRecord = { date: string; count: number };

  const todayDate = () => new Date().toISOString().slice(0, 10);

  const readSelectionRecord = (): SelectionRecord => {
    try {
      const raw = localStorage.getItem(DAILY_SELECTION_KEY);
      if (!raw) return { date: todayDate(), count: 0 };
      const parsed = JSON.parse(raw) as SelectionRecord;
      if (!parsed || typeof parsed.date !== 'string' || typeof parsed.count !== 'number') return { date: todayDate(), count: 0 };
      // reset if date differs
      if (parsed.date !== todayDate()) return { date: todayDate(), count: 0 };
      return parsed;
    } catch {
      return { date: todayDate(), count: 0 };
    }
  };

  const writeSelectionRecord = (rec: SelectionRecord) => {
    try {
      localStorage.setItem(DAILY_SELECTION_KEY, JSON.stringify(rec));
    } catch {
      // ignore storage errors
    }
  };

  const canOpenChatForCurrentUser = (): boolean => {
    // enforce only when currentUser.status is "active" (case-insensitive)
    if (!currentUser || !currentUser.status) return true;
    if (String(currentUser.status).toLowerCase() !== 'active') return true;
    const rec = readSelectionRecord();
    return rec.count < DAILY_LIMIT;
  };

  const incrementSelectionCount = () => {
    const rec = readSelectionRecord();
    const next = { ...rec, count: rec.count + 1, date: todayDate() };
    writeSelectionRecord(next);
    return next;
  };

  // ---------------------
  // Utility: normalize incoming raw message to a consistent shape
  // shape: { id?, sender_id, receiver_id, message: string|object, timestamp, is_read?, parsed? , isSystemEvent? }
  // parsed: the parsed JSON object if message field contained JSON with type
  // isSystemEvent: parsed.type !== 'chat_message'
  // ---------------------
  const formatTime = (timestamp?: string) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const normalizeMsg = (raw: any) => {
    const out: any = {
      id: raw.id ?? raw.message_id ?? null,
      sender_id: raw.sender_id ?? raw.from_id ?? raw.user ?? null,
      receiver_id: raw.receiver_id ?? raw.to_id ?? null,
      message: raw.message ?? raw.msg ?? '',
      timestamp: raw.timestamp ?? new Date().toISOString(),
      is_read: raw.is_read ?? raw.read ?? false,
      parsed: null,
      isSystemEvent: false,
    };

    // if message is string & JSON encoded, try parse
    if (typeof out.message === 'string') {
      try {
        const maybe = JSON.parse(out.message);
        if (maybe && typeof maybe === 'object' && maybe.type) {
          out.parsed = maybe;
          out.isSystemEvent = maybe.type !== 'chat_message';
        }
      } catch {
        // plain text
      }
    } else if (out.message && typeof out.message === 'object' && out.message.type) {
      out.parsed = out.message;
      out.isSystemEvent = out.message.type !== 'chat_message';
    }

    return out;
  };

  // ---------------------
  // Dedupe / upsert logic
  const makeSignature = (m: any) => {
    const ts = m.timestamp ? Math.floor(new Date(m.timestamp).getTime() / 1000) : 0; // seconds
    const sender = m.sender_id ?? '';
    const text = typeof m.message === 'string' ? m.message : JSON.stringify(m.message);
    return `${sender}::${ts}::${text}`;
  };

  const upsertMessage = (normalized: any) => {
    setMessages((prev) => {
      if (normalized.id) {
        const idx = prev.findIndex((p) => p.id && p.id === normalized.id);
        if (idx !== -1) {
          const copy = prev.slice();
          copy[idx] = { ...copy[idx], ...normalized };
          return copy;
        }
      }

      const sig = makeSignature(normalized);
      const matchIndex = prev.findIndex((p) => {
        if (p.id && normalized.id && p.id === normalized.id) return true;
        const pSig = makeSignature(p);
        if (pSig === sig) return true;
        if (
          p.sender_id === normalized.sender_id &&
          (typeof p.message === 'string' ? p.message : JSON.stringify(p.message)) ===
            (typeof normalized.message === 'string' ? normalized.message : JSON.stringify(normalized.message))
        ) {
          const t1 = Math.floor(new Date(p.timestamp).getTime() / 1000);
          const t2 = Math.floor(new Date(normalized.timestamp).getTime() / 1000);
          if (Math.abs(t1 - t2) <= 2) return true;
        }
        return false;
      });

      if (matchIndex !== -1) {
        const copy = prev.slice();
        copy[matchIndex] = { ...copy[matchIndex], ...normalized };
        return copy;
      }

      return [...prev, normalized];
    });
  };

  const mergeMessageArray = (incoming: any[]) => {
    setMessages((prev) => {
      const mapById = new Map<string | number, any>();
      const sigSet = new Set<string>();
      prev.forEach((m) => {
        if (m.id) mapById.set(String(m.id), m);
        sigSet.add(makeSignature(m));
      });

      incoming.forEach((m) => {
        if (m.id && mapById.has(String(m.id))) {
          mapById.set(String(m.id), { ...mapById.get(String(m.id)), ...m });
        } else {
          const sig = makeSignature(m);
          if (!sigSet.has(sig)) {
            if (m.id) {
              mapById.set(String(m.id), m);
            } else {
              const key = `s_${sig}_${Math.random().toString(36).slice(2, 8)}`;
              mapById.set(key, m);
            }
            sigSet.add(sig);
          } else {
            for (const [k, v] of mapById.entries()) {
              if (makeSignature(v) === sig) {
                mapById.set(k, { ...v, ...m });
                break;
              }
            }
          }
        }
      });

      const arr = Array.from(mapById.values()).sort((a: any, b: any) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      return arr;
    });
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
            last_message: typeof lastMessagePayload === 'string' ? lastMessagePayload : JSON.stringify(lastMessagePayload),
            timestamp: lastMessagePayload.timestamp ?? new Date().toISOString(),
          };
        }
        return c;
      })
    );
  };

  const applyBlockEventToState = (by_id: string, target_id: string, blocked: boolean) => {
    setChatUsers((prev) =>
      prev.map((c) => {
        const uid = c.user?.id;
        if (!uid) return c;
        if (uid === target_id && by_id === currentUser.id) {
          return { ...c, isBlocked: blocked };
        }
        if (uid === by_id && target_id === currentUser.id) {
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
      if (by_id === otherId && target_id === currentUser.id) next.isBlockedByOther = blocked;
      if (by_id === currentUser.id && target_id === otherId) {
        next.isBlocked = blocked;
        setLocalBlocked(blocked);
      }
      return next;
    });
  };

  const handleSocketEvent = (ev: any, outer?: any) => {
    if (!ev || !ev.type) return;
    switch (ev.type) {
      case 'block': {
        const { by_id, target_id, blocked } = ev;
        applyBlockEventToState(by_id, target_id, !!blocked);
        break;
      }
      case 'chat_message': {
        const normalized = normalizeMsg({
          id: ev.id ?? outer?.id,
          from_id: ev.from_id ?? ev.sender_id,
          to_id: ev.to_id ?? ev.receiver_id,
          message: ev.message,
          timestamp: ev.timestamp,
          is_read: ev.is_read,
        });
        upsertMessage(normalized);
        const otherId = normalized.sender_id === currentUser.id ? normalized.receiver_id : normalized.sender_id;
        if (otherId) updateChatUsersLastMessage(otherId, { type: 'chat_message', message: normalized.parsed?.message ?? normalized.message, timestamp: normalized.timestamp });
        break;
      }
      case 'audio_call':
      case 'video_call': {
        const normalized = normalizeMsg({
          id: ev.id ?? outer?.id,
          from_id: ev.from_id ?? ev.sender_id,
          to_id: ev.to_id ?? ev.receiver_id,
          message: ev,
          timestamp: ev.timestamp,
        });
        upsertMessage(normalized);
        break;
      }
      default:
        break;
    }
  };

  const fetchUsers = async () => {
    try {
      const users = await getChatUsers();
      setChatUsers((Array.isArray(users) ? users : []) as any[]);
      if (selectedUser) {
        const arr = Array.isArray(users) ? users : [];
        const updated = arr.find((c: any) => c.user?.id === selectedUser.user?.id);
        if (updated) setSelectedUser(updated);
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

  // ---------------------
  // fetchInitialMessages
  // ---------------------
  const fetchInitialMessages = async (otherId: string) => {
    setLoadingMessages(true);
    setHasMoreOlder(true);
    try {
      const newestFirst = (await getMessagesForUser(otherId, PAGE_LIMIT, 0)) || [];
      const oldestFirst = Array.isArray(newestFirst) ? newestFirst.slice().reverse() : [];
      const normalizedArr = oldestFirst.map(normalizeMsg);
      setMessages(normalizedArr);
      setMessageOffset(PAGE_LIMIT);
      setHasMoreOlder(Array.isArray(newestFirst) && newestFirst.length === PAGE_LIMIT);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'auto' }), 50);
    } catch (err) {
      console.error('Failed to load messages', err);
    } finally {
      setLoadingMessages(false);
    }
  };

  const loadOlderMessages = async () => {
    if (!selectedChatId || loadingOlder || !hasMoreOlder) return;
    if (messages.length === 0) {
      await fetchInitialMessages(selectedChatId);
      return;
    }

    setLoadingOlder(true);
    try {
      const container = containerRef.current;
      const prevScrollHeight = container?.scrollHeight ?? 0;
      const prevScrollTop = container?.scrollTop ?? 0;

      const newestFirstOlder = (await getMessagesForUser(selectedChatId, PAGE_LIMIT, messageOffset)) || [];
      if (!Array.isArray(newestFirstOlder) || newestFirstOlder.length === 0) {
        setHasMoreOlder(false);
        setLoadingOlder(false);
        return;
      }
      const oldestFirstOlder = newestFirstOlder.slice().reverse();
      const normalizedArr = oldestFirstOlder.map(normalizeMsg);
      mergeMessageArray(normalizedArr);

      setMessageOffset((prev) => prev + PAGE_LIMIT);
      setHasMoreOlder(newestFirstOlder.length === PAGE_LIMIT);

      setTimeout(() => {
        const newScrollHeight = container?.scrollHeight ?? 0;
        if (container) container.scrollTop = newScrollHeight - prevScrollHeight + prevScrollTop;
      }, 20);
    } catch (err) {
      console.error('Failed to load older messages', err);
    } finally {
      setLoadingOlder(false);
    }
  };

  useEffect(() => {
    if (!selectedChatId) {
      setMessages([]);
      setMessageOffset(0);
      return;
    }
    fetchInitialMessages(selectedChatId);
    (async () => {
      await fetchUsers();
      const users = (await getChatUsers()) || [];
      if (Array.isArray(users)) {
        const updated = users.find((c: any) => c.user?.id === selectedChatId);
        if (updated) setSelectedUser(updated);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChatId]);

  // ---------------------
  // WebSocket connection
  // ---------------------
  useEffect(() => {
    if (wsRef.current) {
      try { wsRef.current.close(); } catch {}
      wsRef.current = null;
    }
    if (!selectedChatId) return;

    const token = localStorage.getItem('token') || localStorage.getItem('access_token') || '';
    const wsUrl = `${BASE_URL.replace(/^http/, 'ws')}/chat/ws/chat/${selectedChatId}?token=${token}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {/*console.log('ws open');*/};

    ws.onmessage = (event) => {
      let data: any = null;
      try { data = JSON.parse(event.data); } catch { data = { raw: event.data }; }

      if (data && data.type) {
        handleSocketEvent(data);
        return;
      }

      if (data && typeof data.message === 'string') {
        try {
          const inner = JSON.parse(data.message);
          if (inner && inner.type) {
            handleSocketEvent(inner, data);
            return;
          }
        } catch {}
      }

      if (data && (typeof data.message === 'string' || data.raw)) {
        const payload = {
          id: data.id ?? Date.now(),
          sender_id: data.from_id ?? data.sender_id ?? null,
          receiver_id: data.to_id ?? data.receiver_id ?? null,
          message: data.message ?? data.raw ?? '',
          timestamp: data.timestamp ?? new Date().toISOString(),
          is_read: data.is_read ?? false,
        };

        if (typeof payload.message === 'string') {
          try {
            const parsed = JSON.parse(payload.message);
            if (parsed && parsed.type) {
              handleSocketEvent(parsed, payload);
              return;
            }
          } catch {}
        }

        const normalized = normalizeMsg(payload);
        upsertMessage(normalized);
        const otherId = normalized.sender_id === currentUser.id ? normalized.receiver_id : normalized.sender_id;
        if (otherId) updateChatUsersLastMessage(otherId, { type: 'chat_message', message: normalized.parsed?.message ?? normalized.message, timestamp: normalized.timestamp });
        return;
      }

      if (data && data.raw) {
        const normalized = normalizeMsg({ message: data.raw, timestamp: new Date().toISOString() });
        upsertMessage(normalized);
      }
    };

    ws.onerror = (err) => console.error('WS error', err);
    ws.onclose = () => {/*console.log('ws closed');*/};

    return () => { try { ws.close(); } catch {} wsRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChatId, currentUser?.id]);

  const handleSendMessage = () => {
    if (!selectedChatId) return;
    if (newMessage.trim() && wsRef.current?.readyState === WebSocket.OPEN) {
      const payload = { type: 'chat_message', message: newMessage, timestamp: new Date().toISOString() };
      try {
        wsRef.current.send(JSON.stringify(payload));
      } catch (e) {
        console.warn('WS send failed', e);
      }
      const optimistic = normalizeMsg({
        id: `temp_${Date.now()}`,
        from_id: currentUser.id,
        to_id: selectedChatId,
        message: payload,
        timestamp: payload.timestamp,
        is_read: false,
      });
      upsertMessage(optimistic);
      updateChatUsersLastMessage(selectedChatId, { type: 'chat_message', message: newMessage, timestamp: optimistic.timestamp });
      setNewMessage('');
    }
  };

  // ---------------------
  // Block toggle
  // ---------------------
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
      await fetchUsers();
      const ws = wsRef.current;
      const eventPayload = { type: 'block', by_id: currentUser.id, target_id: otherId, blocked: nextBlocked, timestamp: new Date().toISOString() };
      try { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(eventPayload)); } catch {}
      toast({ title: nextBlocked ? 'User Blocked' : 'User Unblocked' });
      const arr = await getChatUsers();
      if (Array.isArray(arr)) {
        const updated = arr.find((c: any) => c.user?.id === otherId);
        if (updated) setSelectedUser(updated);
      }
    } catch (err) {
      console.error('Block/unblock failed', err);
      setLocalBlocked(previous);
      toast({ title: 'Action failed', description: 'Could not update block status. Please try again.' });
    } finally {
      setIsProcessingBlock(false);
    }
  };

  // ---------------------
  // when user chooses a chat from the list we check daily limit and either open or redirect to membership
  // ---------------------
  const handleSelectChat = async (chat: any) => {
    const otherId = chat.user?.id;
    if (!otherId) return;

    // If current user status is active, enforce daily limit
    if (currentUser && String(currentUser.status).toLowerCase() === 'active') {
      const rec = readSelectionRecord();
      if (rec.count >= DAILY_LIMIT) {
        toast({ title: 'Limit reached', description: `You have reached ${DAILY_LIMIT} chat opens today.` });
        if (typeof setCurrentScreen === 'function') {
          setCurrentScreen('membership');
        }
        return;
      }

      // increment and persist selection count
      incrementSelectionCount();
    }

    // proceed to open chat normally
    setSelectedUser(chat);
    await fetchInitialMessages(otherId);
  };

  const onScrollContainer = (e: React.UIEvent<HTMLDivElement, UIEvent>) => {
    const el = e.currentTarget;
    if (el.scrollTop <= 20 && !loadingOlder && hasMoreOlder) {
      loadOlderMessages();
    }
  };

  const handleBack = () => {
    setSelectedUser(null);
    setMessages([]);
    if (onBack) onBack();
  };

  return (
    <div className="flex flex-col min-h-screen pb-16 md:pb-0">
      <main className="flex-1">
        {selectedUser ? (
          <div className="flex flex-col h-[calc(100vh-80px)] ">
            {/* header */}
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-4 flex items-center space-x-3 sticky top-0 z-50">
              <Button variant="ghost" size="sm" onClick={handleBack} className="text-white hover:bg-white/20">
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <img src={selectedUser.user.photo1 === 'nophoto.gif' ? PLACEHOLDER : `${BASE_URL1}/${selectedUser.user.photo1}`}
                   alt={currentUser?.id} className="w-10 h-10 rounded-full object-cover"
                   onError={(e:any)=>{ e.currentTarget.src = PLACEHOLDER }} />
              <div className="flex-1">
                <h3 className="font-semibold">{selectedUser.user.id}</h3>
                <p className="text-sm opacity-90">{selectedUser.user.onlineUsers ? 'Online' : 'Last seen recently'}</p>
              </div>

              <div className="flex space-x-2">
                <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={()=>setActivePopup('voice')}>
                  <Phone className="w-5 h-5" />
                </Button>
                <Button variant="ghost" size="sm" className="text-white hover:bg-white/20" onClick={()=>setActivePopup('video')}>
                  <Video className="w-5 h-5" />
                </Button>

                {isBlockedByOther ? (
                  <div className="flex items-center space-x-2">
                    <div className="px-3 py-1 rounded-full bg-gray-700 text-white text-sm opacity-80">Blocked</div>
                  </div>
                ) : (
                  <Button variant="ghost" size="sm" className="text-white hover:bg-white/20 flex items-center space-x-2"
                          onClick={handleToggleBlock} disabled={isProcessingBlock} title={isBlocked ? 'Unblock user' : 'Block user'}>
                    {isBlocked ? <UserCheck className="w-5 h-5" /> : <UserX className="w-5 h-5" />}
                  </Button>
                )}
              </div>
            </div>

            {/* messages container */}
            <div ref={containerRef} onScroll={onScrollContainer} className="flex-1 p-4 space-y-3 pb-28 md:pb-6 overflow-y-auto" style={{ display: 'flex', flexDirection: 'column' }}>
              {loadingOlder && <div className="text-center text-gray-500 py-2">Loading older messages...</div>}
              {loadingMessages && messages.length === 0 ? (
                <div className="text-center text-gray-400">Loading messages...</div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const parsed = msg.parsed ?? (typeof msg.message === 'object' ? msg.message : null);

                    if (parsed && parsed.type && parsed.type !== 'chat_message') {
                      if (parsed.type === 'block') {
                        return (
                          <div key={msg.id ?? JSON.stringify(msg).slice(0, 20)} className="flex justify-center">
                            <div className="text-xs text-gray-500 italic py-1">{parsed.blocked ? 'User has been blocked' : 'User was unblocked'}</div>
                          </div>
                        );
                      }
                      if (parsed.type === 'audio_call' || parsed.type === 'video_call') {
                        const callLabel = parsed.type === 'audio_call' ? 'Audio Call' : 'Video Call';
                        return (
                          <div key={msg.id ?? JSON.stringify(msg).slice(0, 20)} className={`flex ${msg.sender_id === currentUser.id ? 'justify-end' : 'justify-start'}`}>
                            <div className="px-4 py-2 rounded-2xl text-sm max-w-[80%] bg-gray-100 text-gray-800">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => toast({ title: `${callLabel} Feature`, description: 'Download the Umeed App to use calling features.' })}
                              >
                                {callLabel}
                              </Button>
                              <div className="text-xs text-gray-500 mt-2">{formatTime(msg.timestamp)}</div>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }

                    let displayText = '';
                    try {
                      if (parsed && parsed.type === 'chat_message') displayText = parsed.message ?? '';
                      else if (typeof msg.message === 'string') displayText = msg.message;
                      else displayText = String(msg.message ?? '');
                    } catch {
                      displayText = String(msg.message ?? '');
                    }

                    const isMine = msg.sender_id === currentUser.id;

                    return (
                      <div key={msg.id ?? makeSignature(msg)} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`px-4 py-2 rounded-2xl text-sm sm:text-base max-w-[80%] sm:max-w-sm md:max-w-md break-words ${isMine ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-yellow' : 'bg-gray-100 text-gray-800'}`}>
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

            {/* input */}
            <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4 z-[60] md:z-20 pb-[env(safe-area-inset-bottom)]">
              <div className="flex space-x-2 mt-2">
                <input value={newMessage} onChange={(e) => setNewMessage(e.target.value)} placeholder={(isBlocked || isBlockedByOther) ? 'Messaging disabled' : 'Type a message...'} onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()} className="flex-1 border rounded px-3 py-2" disabled={isBlocked || isBlockedByOther} />
                <Button onClick={handleSendMessage} className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700" disabled={!newMessage.trim() || isBlocked || isBlockedByOther}>Send</Button>
              </div>
            </div>
          </div>
        ) : (
          // chat list
          <div className="p-4 pb-20 md:pb-4">
            <h2 className="text-xl font-bold mb-4">Messages</h2>
            <div className="space-y-3">
              {chatUsers.length === 0 ? (
                <div className="p-6 text-center text-gray-400">No chat started</div>
              ) : (
                chatUsers.map((chat) =>
                  chat.user ? (
                    <Card key={chat.user.id} className="p-3 cursor-pointer" onClick={() => handleSelectChat(chat)}>
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-3">
                          <div className="relative">
                            <img src={chat.user.photo1 === 'nophoto.gif' ? PLACEHOLDER : `${BASE_URL1}/${chat.user.photo1}`} alt={currentUser?.id} className="w-12 h-12 rounded-full object-cover" onError={(e:any)=>{ e.currentTarget.src = PLACEHOLDER; }} />
                            {chat.user.onlineUsers && <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold truncate">{chat.user.id}</h3>
                              <div className="flex items-center space-x-2">
                                {chat.is_read ? <CheckCheck className="w-4 h-4 text-green-500" /> : <Check className="w-4 h-4 text-gray-400" />}
                                {chat.timestamp && <span className="text-xs text-gray-500">{new Date(chat.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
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

      {/* popup */}
      <AnimatePresence>
        {activePopup && (
          <motion.div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-[999]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} transition={{ duration: 0.3 }} className="bg-white rounded-2xl shadow-2xl p-6 sm:p-8 w-[90%] max-w-sm sm:max-w-md text-center relative">
              <button onClick={() => setActivePopup(null)} className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 transition"><X className="w-6 h-6" /></button>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-4">Enhance Your Experience!</h2>
              <p className="text-gray-600 text-sm sm:text-base mb-6 leading-relaxed">For a smoother and faster experience, download the <span className="font-semibold text-pink-500">Umeed App</span>.</p>
              <a href="https://play.google.com/store/apps/details?id=com.umeeds.app&hl=en_IN&gl=US" target="_blank" rel="noopener noreferrer" className="inline-block bg-pink-500 text-white font-medium text-sm sm:text-base px-6 py-3 rounded-full hover:bg-pink-600 transition-all shadow-lg">Download Umeed App</a>
              <div className="mt-4"><img src={playstore} alt="Get it on Google Play" className="mx-auto w-36 sm:w-44" /></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChatScreen;
