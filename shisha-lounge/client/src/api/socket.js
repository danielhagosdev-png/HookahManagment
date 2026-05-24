// Single shared Socket.io connection. Reconnects automatically; emits
// custom events the app listens to.

import { io } from 'socket.io-client';

let socket = null;

export function connectSocket(token) {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  // Same-origin so Vite's proxy handles WebSocket forwarding in dev.
  socket = io({
    auth: { token },
    transports: ['websocket', 'polling'],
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
