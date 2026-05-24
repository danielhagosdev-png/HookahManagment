// Entry point — loads env (from repo root), builds the app, starts the
// HTTP + Socket.io server.

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const http = require('http');
const { buildApp } = require('./src/app');
const { attachSocket } = require('./src/socket');
const { initCron } = require('./src/cron');
const config = require('./src/config');

const app = buildApp();
const server = http.createServer(app);

// Make the io instance reachable from request handlers via req.app.get('io').
const io = attachSocket(server);
app.set('io', io);

server.listen(config.port, '0.0.0.0', () => {
  // eslint-disable-next-line no-console
  console.log(`[shisha-lounge] API listening on http://localhost:${config.port}`);
  initCron(io);
});

// Graceful shutdown so nodemon restarts don't leak the port.
function shutdown(signal) {
  // eslint-disable-next-line no-console
  console.log(`\n[shisha-lounge] ${signal} received, closing server…`);
  const { pool } = require('./src/db');
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
