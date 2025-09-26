import { useEffect, useState } from 'react';
import { getChatUsers } from '@/helpers/apiHelper';
import { BASE_URL1 } from '@/config';
import { useAuth } from '@/context/AuthContext';

interface UserListPageProps {
  onSelectUser: (user: any) => void;
}

const UserListPage = ({ onSelectUser }: UserListPageProps) => {
  const [chatUsers, setChatUsers] = useState<any[]>([]);
  const { user } = useAuth();
  const PLACEHOLDER = "/img/umeedNew.png";

  useEffect(() => {
    const fetchUsers = async () => {
      const users = await getChatUsers();
      setChatUsers(users as any[]);
    };
    fetchUsers();
  }, []);

  const containerStyle: React.CSSProperties = { padding: 16 };
  const cardStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: 12, cursor: 'pointer', border: '1px solid #e5e7eb', borderRadius: 12 };
  const avatarStyle: React.CSSProperties = { width: 48, height: 48, borderRadius: '50%', objectFit: 'cover' };
  const onlineDotStyle: React.CSSProperties = { position: 'absolute', bottom: 0, right: 0, width: 12, height: 12, backgroundColor: '#22c55e', borderRadius: '50%', border: '2px solid white' };

  return (
    <div style={containerStyle}>
      <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 16 }}>Messages</h2>
      {chatUsers.length === 0 && <div style={{ textAlign: 'center', padding: 24, color: '#9ca3af' }}>No chat started</div>}
      {chatUsers.map(chat => (
        chat.user && (
          <div key={chat.user.id} style={cardStyle} onClick={() => onSelectUser(chat.user)}>
            <div style={{ position: 'relative' }}>
              <img
                src={chat.user.photo1 === 'nophoto.gif' ? PLACEHOLDER : `${BASE_URL1}/${chat.user.photo1}`}
                alt={user.id}
                style={avatarStyle}
                onError={(e) => { e.currentTarget.src = PLACEHOLDER; }}
              />
              {chat.user.onlineUsers && <div style={onlineDotStyle} />}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{chat.user.id}</h3>
                {chat.timestamp && <span style={{ fontSize: 12, color: '#6b7280' }}>{new Date(chat.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
              </div>
              <p style={{ fontSize: 14, color: '#4b5563', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {chat.last_message || 'Start a conversation'}
              </p>
            </div>
          </div>
        )
      ))}
    </div>
  );
};

export default UserListPage;
