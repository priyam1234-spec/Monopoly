import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from './protocol.ts';

const URL = import.meta.env.VITE_SERVER_URL as string | undefined;

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(URL || undefined, {
  autoConnect: false,
  transports: ['websocket', 'polling'],
});
