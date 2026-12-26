import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../services/api';
import { useAuth } from './AuthContext';

const SocketContext = createContext({ socket: null, connected: false, lastEventAt: 0 });

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [lastEventAt, setLastEventAt] = useState(0);

  useEffect(() => {
    if (!user?.org_id) return;

    const instance = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      withCredentials: true,
    });

    instance.on('connect', () => {
      setConnected(true);
      instance.emit('join-org', user.org_id);
    });

    instance.on('disconnect', () => setConnected(false));

    const markUpdated = () => setLastEventAt(Date.now());
    ['dashboard-updated', 'siv-created', 'siv-approved', 'siv-issued', 'cnote-created'].forEach((evt) =>
      instance.on(evt, markUpdated)
    );

    setSocket(instance);

    return () => {
      instance.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [user?.org_id]);

  return (
    <SocketContext.Provider value={{ socket, connected, lastEventAt }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
