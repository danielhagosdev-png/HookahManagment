// Scheduled jobs — daily DB backup at 3 AM.
// Requires `node-cron` package: npm install node-cron --prefix server

let cron;
try {
  cron = require('node-cron');
} catch {
  // node-cron not installed yet — skip scheduling.
  // eslint-disable-next-line no-console
  console.warn('[cron] node-cron not installed — scheduled backups disabled. Run: npm install node-cron --prefix server');
  module.exports = { initCron: () => {} };
  return;
}

const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const { query } = require('./db');
const { sendManagerAlert } = require('./utils/notifications');
const { checkCleaningAlerts } = require('./routes/cleaning');

const BACKUP_DIR = path.join(__dirname, '..', '..', 'backups');

function runBackup() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) return;

  try {
    const u = new URL(dbUrl);
    const db = {
      host: u.hostname, port: u.port || '5432',
      user: u.username, password: u.password,
      database: u.pathname.replace(/^\//, ''),
    };

    if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });

    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filepath = path.join(BACKUP_DIR, `backup_${ts}.sql`);
    const env = { ...process.env, PGPASSWORD: db.password };
    const args = ['-h', db.host, '-p', db.port, '-U', db.user, '-F', 'p', '-f', filepath, db.database];

    execFile('pg_dump', args, { env }, (err, _stdout, stderr) => {
      if (err) {
        // eslint-disable-next-line no-console
        console.error('[cron] backup failed:', stderr || err.message);
      } else {
        // eslint-disable-next-line no-console
        console.log('[cron] backup saved:', filepath);
        pruneOldBackups();
      }
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[cron] backup error:', err.message);
  }
}

// Keep the 30 most recent backups to avoid filling the disk.
function pruneOldBackups() {
  try {
    const files = fs.readdirSync(BACKUP_DIR)
      .filter((f) => f.endsWith('.sql'))
      .map((f) => ({ f, t: fs.statSync(path.join(BACKUP_DIR, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
    files.slice(30).forEach(({ f }) => {
      fs.unlinkSync(path.join(BACKUP_DIR, f));
    });
  } catch { /* no-op */ }
}

// ── Washroom alert checker ────────────────────────────────────────────────────

async function checkWashroomAlerts() {
  try {
    const { rows: settings } = await query(
      `SELECT key, value FROM lounge_settings
        WHERE key IN ('washroom_clean_interval_minutes','washroom_alert_delay_minutes','notify_washroom')`,
    );
    const cfg = Object.fromEntries(settings.map((r) => [r.key, r.value]));
    if (cfg.notify_washroom !== 'true') return;

    const intervalMins = parseInt(cfg.washroom_clean_interval_minutes ?? '120', 10);
    const alertDelay   = parseInt(cfg.washroom_alert_delay_minutes    ?? '30',  10);
    const overdueThreshold = intervalMins + alertDelay;

    const { rows: washrooms } = await query(
      `SELECT w.id, w.name FROM washrooms w WHERE w.is_active = TRUE`,
    );
    const { rows: lastCleans } = await query(
      `SELECT DISTINCT ON (washroom_id) washroom_id, cleaned_at
         FROM washroom_cleaning_logs ORDER BY washroom_id, cleaned_at DESC`,
    );
    const lastByWashroom = Object.fromEntries(lastCleans.map((r) => [r.washroom_id, r]));

    const today = new Date().toISOString().slice(0, 10);
    const { rows: assigns } = await query(
      `SELECT wa.washroom_id, s.name
         FROM washroom_assignments wa JOIN staff s ON s.id = wa.staff_id
        WHERE wa.shift_date = $1`,
      [today],
    );
    const assignsByWashroom = {};
    for (const a of assigns) {
      if (!assignsByWashroom[a.washroom_id]) assignsByWashroom[a.washroom_id] = [];
      assignsByWashroom[a.washroom_id].push(a.name);
    }

    const now = Date.now();
    for (const w of washrooms) {
      const last = lastByWashroom[w.id];
      const lastAt = last ? new Date(last.cleaned_at) : null;
      const minsSince = lastAt ? Math.floor((now - lastAt.getTime()) / 60000) : overdueThreshold + 1;

      if (minsSince > overdueThreshold) {
        const employees = (assignsByWashroom[w.id] || []).join(', ') || 'unassigned';
        await sendManagerAlert(
          `🚽 Washroom "${w.name}" has not been cleaned in ${minsSince} minutes. Assigned: ${employees}`,
          'washroom',
        );
      }
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[cron] washroom check failed:', err.message);
  }
}

function initCron(ioInstance) {
  // Daily at 03:00 server local time.
  cron.schedule('0 3 * * *', () => {
    // eslint-disable-next-line no-console
    console.log('[cron] running scheduled backup…');
    runBackup();
  });

  // Washroom alert check every 5 minutes (legacy).
  cron.schedule('*/5 * * * *', () => {
    checkWashroomAlerts();
  });

  // Cleaning Zones alert check every 5 minutes.
  cron.schedule('*/5 * * * *', () => {
    checkCleaningAlerts(ioInstance);
  });

  // eslint-disable-next-line no-console
  console.log('[cron] scheduled daily backup at 03:00 · cleaning checks every 5 min');
}

module.exports = { initCron };
