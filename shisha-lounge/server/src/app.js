// Express app factory. Exported as a function so tests can build a clean app.

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const config = require('./config');
const { notFound, errorHandler } = require('./middleware/error');
const { menuLimiter, wifiLimiter, publicPostLimiter, customerAuthLimiter } = require('./middleware/rateLimiter');
const { UPLOADS_ROOT } = require('./uploads');

const authRoutes         = require('./routes/auth');
const menuRoutes         = require('./routes/menu');
const tableRoutes        = require('./routes/tables');
const orderRoutes        = require('./routes/orders');
const staffRoutes        = require('./routes/staff');
const publicRoutes       = require('./routes/public');
const attendanceRoutes   = require('./routes/attendance');
const reportsRoutes      = require('./routes/reports');
const inventoryRoutes    = require('./routes/inventory');
const suppliersRoutes    = require('./routes/suppliers');
const customersRoutes    = require('./routes/customers');
const reservationsRoutes = require('./routes/reservations');
const expensesRoutes     = require('./routes/expenses');
const leavesRoutes       = require('./routes/leaves');
const dashboardRoutes    = require('./routes/dashboard');
const documentsRoutes    = require('./routes/documents');
const settingsRoutes     = require('./routes/settings');
const callWaiterRoutes   = require('./routes/call-waiter');
const equipmentRoutes    = require('./routes/equipment');
const deliveriesRoutes   = require('./routes/deliveries');
const incidentsRoutes    = require('./routes/incidents');
const auditRoutes        = require('./routes/audit');
const backupsRoutes      = require('./routes/backups');
const uniformsRoutes     = require('./routes/uniforms');
const checklistsRoutes   = require('./routes/checklists');
const { sessionsRouter, billsRouter } = require('./routes/sessions');
const managerRoutes      = require('./routes/manager');
const messagesRoutes     = require('./routes/messages');
const payrollRoutes      = require('./routes/payroll');
const customerRoutes     = require('./routes/customer');
const feedbackRoutes     = require('./routes/feedback');
const { areasRouter, zonesRouter, waiterZonesRouter } = require('./routes/areas');
const waiterTablesRouter = require('./routes/waiter-tables');
const {
  washroomsRouter, assignmentsRouter, myDutiesRouter, logsRouter, requestsRouter,
} = require('./routes/washrooms');
const {
  zonesRouter:      cleaningZonesRouter,
  assignmentsRouter: cleaningAssignmentsRouter,
  logsRouter:        cleaningLogsRouter,
  requestsRouter:    cleaningRequestsRouter,
  myDutiesRouter:    cleaningMyDutiesRouter,
} = require('./routes/cleaning');

function buildApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  // Allow the web client + any device on the lounge LAN (mobile app, etc.)
  app.use(cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);  // same-origin / server-to-server
      if (
        origin === config.clientOrigin ||
        /^https?:\/\/192\.168\.\d+\.\d+/.test(origin) ||
        /^https?:\/\/localhost/.test(origin)
      ) {
        return callback(null, true);
      }
      callback(new Error(`CORS: origin not allowed — ${origin}`));
    },
    credentials: true,
  }));
  app.use(express.json({ limit: '1mb' }));
  if (config.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  // Rate-limit auth specifically — PIN brute-force is the main worry.
  const authLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 30,                  // 30 attempts / 5 minutes / IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Try again in a few minutes.' },
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  // Serve uploaded files (employee photos, documents) read-only.
  app.use('/uploads', express.static(UPLOADS_ROOT, { maxAge: '1d', fallthrough: false }));

  // Public guest-facing endpoints (no auth required) — scoped rate limits.
  app.use('/api/public/menu',             menuLimiter);
  app.use('/api/public/wifi',             wifiLimiter);
  app.use('/api/public/cleaning-request', publicPostLimiter);
  app.use('/api/public/washroom-request', publicPostLimiter);
  app.use('/api/customer/signup',         customerAuthLimiter);
  app.use('/api/customer/login',          customerAuthLimiter);
  app.use('/api/public', publicRoutes);

  app.use('/api/auth',         authLimiter, authRoutes);
  app.use('/api/menu',         menuRoutes);
  app.use('/api/tables',       tableRoutes);
  app.use('/api/orders',       orderRoutes);
  app.use('/api/staff',        staffRoutes);
  app.use('/api/staff',        documentsRoutes);   // mounts /:id/documents and /:id/photo
  app.use('/api/attendance',   attendanceRoutes);
  app.use('/api/reports',      reportsRoutes);
  app.use('/api/inventory',    inventoryRoutes);
  app.use('/api/suppliers',    suppliersRoutes);
  app.use('/api/customers',    customersRoutes);
  app.use('/api/reservations', reservationsRoutes);
  app.use('/api/expenses',     expensesRoutes);
  app.use('/api/leaves',       leavesRoutes);
  app.use('/api/dashboard',    dashboardRoutes);

  // New feature routes.
  app.use('/api/settings',     settingsRoutes);
  app.use('/api/call-waiter',  callWaiterRoutes);
  app.use('/api/equipment',    equipmentRoutes);
  app.use('/api/deliveries',   deliveriesRoutes);
  app.use('/api/incidents',    incidentsRoutes);
  app.use('/api/audit',        auditRoutes);
  app.use('/api/admin',        backupsRoutes);
  app.use('/api/staff',        uniformsRoutes);
  app.use('/api/checklists',   checklistsRoutes);
  app.use('/api/sessions',     sessionsRouter);
  app.use('/api/bills',        billsRouter);
  app.use('/api/manager',      managerRoutes);
  app.use('/api/messages',     messagesRoutes);
  app.use('/api/payroll',      payrollRoutes);
  app.use('/api/customer',     customerRoutes);
  app.use('/api/feedback',     feedbackRoutes);
  app.use('/api/areas',        areasRouter);
  app.use('/api/zones',        zonesRouter);
  app.use('/api/waiter-zones',  waiterZonesRouter);
  app.use('/api/waiter-tables', waiterTablesRouter);
  app.use('/api/washrooms',             washroomsRouter);
  app.use('/api/washroom-assignments',  assignmentsRouter);
  app.use('/api/washroom/my-duties',    myDutiesRouter);
  app.use('/api/washroom-cleaning-logs', logsRouter);
  app.use('/api/washroom-requests',     requestsRouter);

  // Cleaning Zones (new generalised system).
  app.use('/api/cleaning-zones',        cleaningZonesRouter);
  app.use('/api/cleaning-assignments',  cleaningAssignmentsRouter);
  app.use('/api/cleaning-logs',         cleaningLogsRouter);
  app.use('/api/cleaning-requests',     cleaningRequestsRouter);
  app.use('/api/cleaning/my-duties',    cleaningMyDutiesRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { buildApp };
