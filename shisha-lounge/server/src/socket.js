// Socket.io setup. The client connects with a JWT in the auth payload,
// we verify it, attach the staff identity to the socket, and join role rooms.
//
// Rooms used:
//   staff         — every authenticated user joins this
//   managers      — managers only (manager dashboard)
//   prep:bar      — bar prep board
//   prep:hookah   — hookah prep board
//
// Events emitted from REST handlers (see emit helpers below):
//   tables:updated  { table }
//   orders:updated  { order }                  full order with items
//   orders:created  { order }
//   orders:closed   { orderId, tableId }

const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('./config');

// Allowed origins: the configured web client + anything from the lounge LAN
// (React Native / Expo app connecting from 192.168.x.x devices).
function isAllowedOrigin(origin) {
  if (!origin) return true;                              // native mobile (no Origin header)
  if (origin === config.clientOrigin) return true;      // web admin client
  if (/^https?:\/\/192\.168\.\d+\.\d+/.test(origin)) return true; // lounge LAN devices
  if (/^https?:\/\/localhost/.test(origin)) return true;           // local dev
  return false;
}

function attachSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: isAllowedOrigin,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('Missing token'));
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      socket.user = { id: payload.sub, name: payload.name, role: payload.role };
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.user;
    socket.join('staff');
    socket.join(`employee:${id}`);   // personal room for targeted notifications
    if (role === 'manager') socket.join('managers');
    socket.join('prep:bar');
    socket.join('prep:hookah');

    socket.on('disconnect', () => {
      // No-op for now — rooms are torn down automatically.
    });
  });

  return io;
}

/**
 * Convenience emit helpers — handlers call these so the room contract lives
 * in one place.
 */
function emitTableUpdate(io, table) {
  io.to('staff').emit('tables:updated', { table });
}
function emitOrderCreated(io, order) {
  io.to('staff').emit('orders:created', { order });
}
function emitOrderUpdated(io, order) {
  io.to('staff').emit('orders:updated', { order });
}
function emitOrderClosed(io, payload) {
  io.to('staff').emit('orders:closed', payload);
}

function emitWaiterCall(io, request) {
  io.to('staff').emit('waiter_call', { request });
}

function emitWashroomAttention(io, request) {
  io.to('staff').emit('washroom_attention', { request });
  io.to('managers').emit('new_washroom_request', { request });
}

module.exports = {
  attachSocket,
  emitTableUpdate,
  emitOrderCreated,
  emitOrderUpdated,
  emitOrderClosed,
  emitWaiterCall,
  emitWashroomAttention,
};
