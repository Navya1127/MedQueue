import { io } from 'socket.io-client';

const socketUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
const listeners = new Set();
let socket = null;
let snapshot = { socket: null, connected: false, error: '' };

const publish = (next) => {
  snapshot = next;
  listeners.forEach((listener) => listener());
};

export const subscribeQueueSocket = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getQueueSocketSnapshot = () => snapshot;

export const connectQueueSocket = (token, role) => {
  if (!token || !['doctor', 'patient', 'admin'].includes(role)) return () => {};

  const connection = io(socketUrl, {
    auth: { token },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
  });
  socket = connection;
  publish({ socket: connection, connected: false, error: '' });

  const onConnect = () => publish({ socket: connection, connected: true, error: '' });
  const onDisconnect = () => publish({ socket: connection, connected: false, error: '' });
  const onConnectError = (error) => publish({ socket: connection, connected: false, error: error.message || 'Live queue updates are temporarily unavailable.' });
  connection.on('connect', onConnect);
  connection.on('disconnect', onDisconnect);
  connection.on('connect_error', onConnectError);

  return () => {
    connection.off('connect', onConnect);
    connection.off('disconnect', onDisconnect);
    connection.off('connect_error', onConnectError);
    connection.disconnect();
    if (socket === connection) {
      socket = null;
      publish({ socket: null, connected: false, error: '' });
    }
  };
};

export const disconnectQueueSocket = () => {
  if (socket) socket.disconnect();
  socket = null;
  publish({ socket: null, connected: false, error: '' });
};
