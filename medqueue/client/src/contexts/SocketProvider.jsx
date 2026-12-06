import { useEffect, useSyncExternalStore } from 'react';

import { useAuth } from './useAuth';
import { SocketContext } from './socketContext';
import { connectQueueSocket, getQueueSocketSnapshot, subscribeQueueSocket } from '../services/queueSocket';

export function SocketProvider({ children }) {
  const { token, user, doctor } = useAuth();
  const currentUser = user || doctor;
  const { socket, connected, error } = useSyncExternalStore(subscribeQueueSocket, getQueueSocketSnapshot, getQueueSocketSnapshot);

  useEffect(() => {
    return connectQueueSocket(token, currentUser?.role);
  }, [token, currentUser?.role]);

  return <SocketContext.Provider value={{ socket, connected, error }}>{children}</SocketContext.Provider>;
}
