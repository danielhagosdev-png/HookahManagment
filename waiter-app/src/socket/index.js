// Single socket.io instance shared across the app.
// Call connect(token) once after login; disconnect() on logout.

import { io } from 'socket.io-client';
import { SERVER_URL } from '../api/client';

let socket = null;

export function connectSocket(token) {
  if (socket?.connected) return socket;

  socket = io(SERVER_URL, {
    auth:         { token },
    transports:   ['websocket'],
    reconnection: true,
    reconnectionDelay: 1500,
  });

  socket.on('connect', () => {
    console.log('[socket] connected', socket.id);
  });
  socket.on('connect_error', (err) => {
    console.warn('[socket] connect error', err.message);
  });
  socket.on('disconnect', (reason) => {
    console.log('[socket] disconnected', reason);
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
