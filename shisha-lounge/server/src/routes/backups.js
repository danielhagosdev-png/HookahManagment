// Database backup + admin utilities.
//
//   POST /api/admin/backup      — runs pg_dump and streams the SQL file.
//   GET  /api/admin/            — list existing backups.
//   POST /api/admin/end-of-day  — closes open sessions, clocks out staff, marks tables.

const express = require('express');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');

const { query, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');
const { emitTableUpdate } = require('../socket');

const router = express.Router();
router.use(requireAuth, requireRole('manager'));

const BACKUP_DIR = path.join(__dirname, '..', '..', '..', 'backups');

function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function parseDatabaseUrl(url) {
  try {
    const u = new URL(url);
    return {
      host:     u.hostname,
      port:     u.port || '5432',
      user:     u.username,
      password: u.password,
      database: u.pathname.replace(/^\//, ''),
    };
  } catch {
    return null;
  }
}

router.post('/', async (req, res, next) => {
  try {
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) throw httpError(500, 'DATABASE_URL not set');

    const db = parseDatabaseUrl(dbUrl);
    if (!db) throw httpError(500, 'Could not parse DATABASE_URL');

    ensureBackupDir();

    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `backup_${ts}.sql`;
    const filepath = path.join(BACKUP_DIR, filename);

    const env = { ...process.env, PGPASSWORD: db.password };
    const args = ['-h', db.host, '-p', db.port, '-U', db.user, '-F', 'p', '-f', filepath, db.database];

    await new Promise((resolve, reject) => {
      execFile('pg_dump', args, { env }, (err, _stdout, stderr) => {
        if (err) return reject(new Error(`pg_dump failed: ${stderr || err.message}`));
        resolve();
      });
    });

    await logAudit(require('../db').query, {
      employeeId: req.user.id,
      action: 'BACKUP',
      tableName: 'database',
      newValues: { filename },
    });

    res.download(filepath, filename, (dlErr) => {
      if (dlErr) {
        // If download fails after headers sent, just log — can't call next(err) anymore.
        // eslint-disable-next-line no-console
        console.error('[backup] download error:', dlErr.message);
      }
    });
  } catch (err) { next(err); }
});

// List existing backup files.
router.get('/', async (_req, res, next) => {
  try {
    ensureBackupDir();
    const files = fs.readdirSync(BACKUP_DIR)
      .filter((f) => f.endsWith('.sql'))
      .map((f) => {
        const st = fs.statSync(path.join(BACKUP_DIR, f));
        return { filename: f, size_bytes: st.size, created_at: st.birthtime };
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    res.json(files);
  } catch (err) { next(err); }
});

// ── POST /api/admin/end-of-day ────────────────────────────────────────────────

router.post('/end-of-day', requireRole('admin'), async (req, res, next) => {
  try {
    const results = { sessions_closed: 0, tables_marked: 0, employees_clocked_out: 0, errors: [] };

    // 1. Close all open orders that are in 'open' status.
    try {
      const { rows: openOrders } = await query(
        `SELECT o.id, o.table_id,
                COALESCE(SUM(oi.unit_price_cents * oi.quantity), 0)::int AS subtotal
           FROM orders o
           LEFT JOIN order_items oi ON oi.order_id = o.id AND oi.status <> 'voided'
          WHERE o.status = 'open'
          GROUP BY o.id, o.table_id`,
      );
      for (const ord of openOrders) {
        try {
          await query(
            `UPDATE orders
                SET status = 'closed', closed_at = NOW(),
                    subtotal_cents = $1, total_cents = $1,
                    closed_by = $2
              WHERE id = $3`,
            [ord.subtotal, req.user.id, ord.id],
          );
          results.sessions_closed++;
        } catch (e) { results.errors.push(`Order ${ord.id}: ${e.message}`); }
      }
    } catch (e) { results.errors.push(`Close sessions: ${e.message}`); }

    // 2. Mark all occupied tables as needs_cleaning.
    try {
      const { rowCount } = await query(
        `UPDATE tables SET status = 'needs_cleaning'
          WHERE status = 'occupied'`,
      );
      results.tables_marked = rowCount;
      const io = req.app.get('io');
      if (io) {
        const { rows: tables } = await query(
          `SELECT id, label, seats, status, notes, created_at, updated_at FROM tables WHERE status = 'needs_cleaning'`,
        );
        for (const t of tables) emitTableUpdate(io, t);
      }
    } catch (e) { results.errors.push(`Mark tables: ${e.message}`); }

    // 3. Clock out all staff who are still clocked in.
    try {
      const { rows: openShifts } = await query(
        `UPDATE attendance SET clocked_out_at = NOW()
          WHERE clocked_out_at IS NULL
          RETURNING staff_id`,
      );
      results.employees_clocked_out = openShifts.length;
    } catch (e) { results.errors.push(`Clock out staff: ${e.message}`); }

    await logAudit(query, {
      employeeId: req.user.id,
      action:     'END_OF_DAY',
      tableName:  'orders',
      newValues:  results,
    });

    res.json({ ok: true, date: new Date().toISOString().slice(0, 10), ...results });
  } catch (err) { next(err); }
});

module.exports = router;
