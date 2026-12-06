import { useContext } from 'react';

import { SocketContext } from './socketContext';

export const useQueueSocket = () => useContext(SocketContext);
