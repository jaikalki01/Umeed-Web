import { useEffect, useRef, useState } from 'react';
import { getMessagesForUser } from '@/helpers/apiHelper';
import { BASE_URL1, BASE_URL } from '@/config';
import { useAuth } from '@/context/AuthContext';

interface UserChatPageProps {
  selectedUser: any;
  onBack: () => void;
}

const UserChatPage = ({ selectedUser, onBack }: UserChatPageProps) => {
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loadingMessages, setLoadingMessages] = useState(false);
  const PLACEHOLDER = "/img/umeedNew.png";

  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const { user } = useAuth();

  const selectedChatId = selectedUser?.id;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!selectedChatId) return;
    const fetchMessages = async () => {
      setLoadingMessages(true);
      const msgs = await getMessagesForUser(selectedChatId);
      setMessages(msgs as any[]);
      setLoadingMessages(false);
    };
    fetchMessages();
  }, [selectedChatId]);

  useEffect(() => {
    if (!selectedChatId) return;
    const token = localStorage.getItem('token');
    const ws = new WebSocket(`${BASE_URL.replace(/^http/, 'ws')}/chat/ws/chat/${selectedChatId}?token=${token}`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setMessages(prev => [...prev, { id: data.id, sender_id: data.from_id, receiver_id: data.to_id, message: data.message, timestamp: data.timestamp }]);
    };

    return () => ws.close();
  }, [selectedChatId]);

  const handleSendMessage = () => {
    if (newMessage.trim() && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(newMessage);
      setNewMessage('');
    }
  };

  const formatTime = (timestamp?: string) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const containerStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', height: '100vh', paddingBottom: 80 };
  const chatHeaderStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', padding: 16, background: 'linear-gradient(to right, #7e5bef, #f472b6)', color: 'white' };
  const messageContainerStyle: React.CSSProperties = { flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 8 };
  const messageBubbleStyle = (isOwn: boolean): React.CSSProperties => ({
    alignSelf: isOwn ? 'flex-end' : 'flex-start',
    maxWidth: '80%',
    padding: '8px 16px',
    borderRadius: 16,
    background: isOwn ? 'linear-gradient(to right, #7e5bef, #f472b6)' : '#f3f4f6',
    color: isOwn ? 'white' : '#1f2937',
    wordBreak: 'break-word',
  });
  const inputContainerStyle: React.CSSProperties = { display: 'flex', padding: 16, gap: 8, borderTop: '1px solid #e5e7eb', position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: 'white' };

  return (
    <div style={containerStyle}>
      {/* Chat Header */}
      <div style={chatHeaderStyle}>
        <button onClick={onBack} style={{ marginRight: 12, background: 'transparent', border: 'none', color: 'white', cursor: 'pointer' }}>Back</button>
        <img src={selectedUser.photo1 === 'nophoto.gif' ? PLACEHOLDER : `${BASE_URL1}/${selectedUser.photo1}`} alt={user.id} style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }} />
        <div style={{ marginLeft: 8 }}>
          <h3 style={{ fontWeight: 600 }}>{selectedUser.id}</h3>
          <p style={{ fontSize: 12 }}>{selectedUser.onlineUsers ? 'Online' : 'Last seen recently'}</p>
        </div>
      </div>

      {/* Messages */}
      <div style={messageContainerStyle}>
        {loadingMessages && <div style={{ textAlign: 'center', color: '#9ca3af' }}>Loading messages...</div>}
        {messages.map(msg => (
          <div key={msg.id} style={messageBubbleStyle(msg.sender_id === user.id)}>
            <p>{msg.message}</p>
            <p style={{ fontSize: 10, marginTop: 4, color: msg.sender_id === user.id ? 'rgba(255,255,255,0.7)' : '#6b7280' }}>
              {formatTime(msg.timestamp)}
            </p>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={inputContainerStyle}>
        <input
          style={{ flex: 1, padding: 8, borderRadius: 12, border: '1px solid #e5e7eb' }}
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
          placeholder="Type a message..."
        />
        <button onClick={handleSendMessage} disabled={!newMessage.trim()} style={{ padding: '8px 16px', borderRadius: 12, background: '#7e5bef', color: 'white', border: 'none' }}>Send</button>
      </div>
    </div>
  );
};

export default UserChatPage;
