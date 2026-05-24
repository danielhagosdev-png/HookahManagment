// Cleaning Zones module — generalised replacement for the washroom system.
//
//  Zones CRUD:
//   GET    /api/cleaning-zones              — list active zones
//   POST   /api/cleaning-zones              — create zone
//   PUT    /api/cleaning-zones/:id          — update zone
//   DELETE /api/cleaning-zones/:id          — soft-delete
//   GET    /api/cleaning-zones/status       — live status per zone (dashboard + app)
//   GET    /api/cleaning-zones/:id/checklist
//   POST   /api/cleaning-zones/:id/checklist
//   PUT    /api/cleaning-zones/:id/checklist/:taskId
//   DELETE /api/cleaning-zones/:id/checklist/:taskId
//
//  Assignments:
//   GET    /api/cleaning-assignments?date=  — by date
//   POST   /api/cleaning-assignments/bulk   — replace all for zone+date
//   DELETE /api/cleaning-assignments/:id
//
//  Logs:
//   GET    /api/cleaning-logs               — filterable (manager)
//   POST   /api/cleaning-logs               — employee submits cleaning
//
//  Requests (manager view only — public endpoint is in public.js):
//   GET    /api/cleaning-requests           — list
//   PUT    /api/cleaning-requests/:id       — update status
//
//  My Duties (employee):
//   GET    /api/cleaning/my-duties          — zones assigned today

const express = require('express');
const { z }   = require('zod');

const { query, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError }               = require('../middleware/error');
const { sendManagerAlert }        = require('../utils/notifications');
const cache                       = require('../utils/cache');

// ── Relative time helper ──────────────────────────────────────────────────────

function relativeTime(date) {
  if (!date) return 'Never';
  const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 1)   return 'Just now';
  if (mins < 60)  return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h < 24)    return m > 0 ? `${h}h ${m}m ago` : `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

// ── Settings ──────────────────────────────────────────────────────────────────

async function getCleaningSettings() {
  const { rows } = await query(
    `SELECT key, value FROM lounge_settings
      WHERE key IN ('cleaning_default_interval_minutes','cleaning_alert_delay_minutes','notify_cleaning')`,
  );
  const cfg = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    intervalMins: parseInt(cfg.cleaning_default_interval_minutes ?? '120', 10),
    alertDelay:   parseInt(cfg.cleaning_alert_delay_minutes      ?? '30',  10),
    notifyOn:     cfg.notify_cleaning !== 'false',
  };
}

// ── Status builder (shared by /status and my-duties) ─────────────────────────

async function buildStatusArray() {
  const { intervalMins } = await getCleaningSettings();

  const { rows: zones } = await query(
    `SELECT id, name, location, icon, color FROM cleaning_zones WHERE is_active = TRUE ORDER BY id ASC`,
  );

  const { rows: lastLogs } = await query(
    `SELECT DISTINCT ON (zone_id)
            zone_id, cleaned_at, s.name AS cleaned_by_name
       FROM cleaning_logs cl
       LEFT JOIN staff s ON s.id = cl.staff_id
      ORDER BY zone_id, cleaned_at DESC`,
  );
  const lastByZone = Object.fromEntries(lastLogs.map((r) => [r.zone_id, r]));

  const today = new Date().toISOString().slice(0, 10);
  const { rows: assigns } = await query(
    `SELECT ca.zone_id, s.id AS staff_id, s.name
       FROM cleaning_assignments ca
       JOIN staff s ON s.id = ca.staff_id
      WHERE ca.shift_date = $1`,
    [today],
  );
  const assignsByZone = {};
  for (const a of assigns) {
    if (!assignsByZone[a.zone_id]) assignsByZone[a.zone_id] = [];
    assignsByZone[a.zone_id].push({ id: a.staff_id, name: a.name });
  }

  const { rows: tasks } = await query(
    `SELECT zone_id, task_description FROM zone_checklists ORDER BY zone_id, task_order ASC`,
  );
  const tasksByZone = {};
  for (const t of tasks) {
    if (!tasksByZone[t.zone_id]) tasksByZone[t.zone_id] = [];
    tasksByZone[t.zone_id].push(t.task_description);
  }

  const now = Date.now();

  // Shift starts at 12:00 PM. If it's before 02:00 AM the shift began yesterday noon.
  const shiftStart = new Date();
  if (shiftStart.getHours() < 2) shiftStart.setDate(shiftStart.getDate() - 1);
  shiftStart.setHours(12, 0, 0, 0);
  const shiftStartMs = shiftStart.getTime();

  // Fixed schedule slots: 12:00, 12:00+interval, 12:00+2*interval …
  const elapsedMins   = (now - shiftStartMs) / 60000;
  const slotIndex     = Math.max(0, Math.floor(elapsedMins / intervalMins));
  const currentSlotStartMs = shiftStartMs + slotIndex * intervalMins * 60000;
  const nextDueMs          = shiftStartMs + (slotIndex + 1) * intervalMins * 60000;

  return zones.map((z) => {
    const last      = lastByZone[z.id];
    const lastAt    = last ? new Date(last.cleaned_at) : null;
    const minsSince = lastAt ? Math.floor((now - lastAt.getTime()) / 60000) : null;

    // Cleaned since the current slot began?
    const cleanedThisSlot = lastAt && lastAt.getTime() >= currentSlotStartMs;
    const minsIntoSlot    = (now - currentSlotStartMs) / 60000;

    let status;
    if (cleanedThisSlot)                      status = 'clean';
    else if (minsIntoSlot < intervalMins / 2) status = 'warning';
    else                                      status = 'overdue';

    const nextDueAt = new Date(nextDueMs);

    return {
      id:                       z.id,
      name:                     z.name,
      location:                 z.location,
      icon:                     z.icon,
      color:                    z.color,
      last_cleaned_at:          lastAt?.toISOString() || null,
      last_cleaned_by:          last?.cleaned_by_name || null,
      last_cleaned_relative:    relativeTime(lastAt),
      minutes_since_last_clean: minsSince,
      status,
      next_clean_due_at:        nextDueAt?.toISOString() || null,
      assigned_employees_today: assignsByZone[z.id] || [],
      checklist:                tasksByZone[z.id]   || [],
    };
  });
}

// ── Notify assigned cleaners via Socket.io ───────────────────────────────────

async function notifyAssignedCleaners(io, zoneId, eventName, payload) {
  if (!io) return;
  const today = new Date().toISOString().slice(0, 10);
  const { rows } = await query(
    `SELECT ca.staff_id FROM cleaning_assignments ca
      WHERE ca.zone_id = $1 AND ca.shift_date = $2`,
    [zoneId, today],
  );
  for (const { staff_id } of rows) {
    io.to(`employee:${staff_id}`).emit(eventName, payload);
  }
}

// ── Zones Router ──────────────────────────────────────────────────────────────

const zonesRouter = express.Router();
zonesRouter.use(requireAuth);

zonesRouter.get('/status', async (_req, res, next) => {
  try {
    const cached = cache.get('cleaning_status');
    if (cached) { res.json(cached); return; }
    const data = await buildStatusArray();
    cache.set('cleaning_status', data, 30);
    res.json(data);
  } catch (err) { next(err); }
});

zonesRouter.get('/', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT cz.id, cz.name, cz.location, cz.icon, cz.color, cz.is_active, cz.created_at,
              COUNT(zc.id)::int AS checklist_count
         FROM cleaning_zones cz
         LEFT JOIN zone_checklists zc ON zc.zone_id = cz.id
        WHERE cz.is_active = TRUE
        GROUP BY cz.id
        ORDER BY cz.id ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const ZoneSchema = z.object({
  name:     z.string().trim().min(1).max(100),
  location: z.string().trim().max(100).nullable().optional(),
  icon:     z.string().trim().max(50).optional(),
  color:    z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

zonesRouter.post('/', requireRole('manager'), async (req, res, next) => {
  try {
    const b = ZoneSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO cleaning_zones (name, location, icon, color)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, location, icon, color, is_active`,
      [b.name, b.location ?? null, b.icon ?? '🧹', b.color ?? '#c9a227'],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

zonesRouter.put('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = ZoneSchema.partial().extend({ is_active: z.boolean().optional() }).parse(req.body);
    const sets = []; const params = []; let i = 1;
    if (b.name      !== undefined) { sets.push(`name = $${i++}`);      params.push(b.name); }
    if (b.location  !== undefined) { sets.push(`location = $${i++}`);  params.push(b.location); }
    if (b.icon      !== undefined) { sets.push(`icon = $${i++}`);      params.push(b.icon); }
    if (b.color     !== undefined) { sets.push(`color = $${i++}`);     params.push(b.color); }
    if (b.is_active !== undefined) { sets.push(`is_active = $${i++}`); params.push(b.is_active); }
    if (!sets.length) throw httpError(400, 'Nothing to update');
    params.push(id);
    const { rows } = await query(
      `UPDATE cleaning_zones SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, name, location, icon, color, is_active`,
      params,
    );
    if (!rows.length) throw httpError(404, 'Zone not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

zonesRouter.delete('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    await query(`UPDATE cleaning_zones SET is_active = FALSE WHERE id = $1`, [id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

zonesRouter.get('/:id/checklist', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { rows } = await query(
      `SELECT id, task_order, task_description FROM zone_checklists
        WHERE zone_id = $1 ORDER BY task_order ASC`,
      [id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

zonesRouter.post('/:id/checklist', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { task_description, task_order } = z.object({
      task_description: z.string().trim().min(1).max(255),
      task_order:       z.number().int().min(0).optional(),
    }).parse(req.body);
    const { rows } = await query(
      `INSERT INTO zone_checklists (zone_id, task_description, task_order) VALUES ($1, $2, $3)
       RETURNING id, zone_id, task_order, task_description`,
      [id, task_description, task_order ?? 0],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

zonesRouter.put('/:id/checklist/:taskId', requireRole('manager'), async (req, res, next) => {
  try {
    const taskId = parseInt(req.params.taskId, 10);
    const { task_description, task_order } = z.object({
      task_description: z.string().trim().min(1).max(255).optional(),
      task_order:       z.number().int().min(0).optional(),
    }).parse(req.body);
    const sets = []; const params = []; let i = 1;
    if (task_description !== undefined) { sets.push(`task_description = $${i++}`); params.push(task_description); }
    if (task_order       !== undefined) { sets.push(`task_order = $${i++}`);       params.push(task_order); }
    if (!sets.length) throw httpError(400, 'Nothing to update');
    params.push(taskId);
    const { rows } = await query(
      `UPDATE zone_checklists SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, zone_id, task_order, task_description`,
      params,
    );
    if (!rows.length) throw httpError(404, 'Task not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

zonesRouter.delete('/:id/checklist/:taskId', requireRole('manager'), async (req, res, next) => {
  try {
    const taskId = parseInt(req.params.taskId, 10);
    const { rowCount } = await query(`DELETE FROM zone_checklists WHERE id = $1`, [taskId]);
    if (!rowCount) throw httpError(404, 'Task not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Assignments Router ────────────────────────────────────────────────────────

const assignmentsRouter = express.Router();
assignmentsRouter.use(requireAuth, requireRole('manager'));

assignmentsRouter.get('/', async (req, res, next) => {
  try {
    const date = (req.query.date || new Date().toISOString().slice(0, 10)).toString();
    const { rows } = await query(
      `SELECT ca.id, ca.zone_id, cz.name AS zone_name, cz.icon, cz.color,
              ca.staff_id, s.name AS staff_name, ca.shift_date
         FROM cleaning_assignments ca
         JOIN cleaning_zones cz ON cz.id = ca.zone_id
         JOIN staff s          ON s.id  = ca.staff_id
        WHERE ca.shift_date = $1
        ORDER BY cz.name ASC, s.name ASC`,
      [date],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

assignmentsRouter.post('/bulk', async (req, res, next) => {
  try {
    const { zone_id, shift_date, staff_ids } = z.object({
      zone_id:    z.number().int().positive(),
      shift_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      staff_ids:  z.array(z.number().int().positive()),
    }).parse(req.body);

    // Load zone info before transaction so we can notify cleaners.
    const { rows: zoneRows } = await query(
      `SELECT id, name, icon, color FROM cleaning_zones WHERE id = $1`, [zone_id],
    );
    const zone = zoneRows[0] || null;

    const rows = await withTransaction(async (client) => {
      await client.query(
        `DELETE FROM cleaning_assignments WHERE zone_id = $1 AND shift_date = $2`,
        [zone_id, shift_date],
      );
      const out = [];
      for (const sid of staff_ids) {
        const { rows: r } = await client.query(
          `INSERT INTO cleaning_assignments (zone_id, staff_id, shift_date) VALUES ($1,$2,$3)
           ON CONFLICT DO NOTHING
           RETURNING id, zone_id, staff_id, shift_date`,
          [zone_id, sid, shift_date],
        );
        if (r.length) out.push(r[0]);
      }
      return out;
    });

    // Notify every newly assigned cleaner via their personal socket room.
    const io = req.app.get('io');
    if (io && zone && staff_ids.length > 0) {
      const checklist = await query(
        `SELECT task_description FROM zone_checklists WHERE zone_id = $1 ORDER BY task_order ASC`,
        [zone_id],
      ).then((r) => r.rows.map((t) => t.task_description));

      const payload = {
        zone_id,
        zone_name:  zone.name,
        zone_icon:  zone.icon,
        zone_color: zone.color,
        shift_date,
        checklist,
        message: `You have been assigned to clean ${zone.name} on ${shift_date}.`,
      };

      for (const sid of staff_ids) {
        io.to(`employee:${sid}`).emit('cleaning_assigned', payload);
      }
    }

    res.status(201).json(rows);
  } catch (err) { next(err); }
});

assignmentsRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    await query(`DELETE FROM cleaning_assignments WHERE id = $1`, [id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Logs Router ───────────────────────────────────────────────────────────────

const logsRouter = express.Router();
logsRouter.use(requireAuth);

logsRouter.get('/', requireRole('manager'), async (req, res, next) => {
  try {
    const { date, zone_id, employee_id } = req.query;
    const conds = []; const params = []; let i = 1;
    if (date)        { conds.push(`cl.cleaned_at::date = $${i++}`); params.push(date); }
    if (zone_id)     { conds.push(`cl.zone_id = $${i++}`);         params.push(parseInt(zone_id, 10)); }
    if (employee_id) { conds.push(`cl.staff_id = $${i++}`);        params.push(parseInt(employee_id, 10)); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT cl.id, cl.cleaned_at, cl.completed_tasks, cl.notes,
              cl.zone_id, cz.name AS zone_name, cz.icon, cz.color,
              cl.staff_id, s.name AS staff_name
         FROM cleaning_logs cl
         JOIN cleaning_zones cz ON cz.id = cl.zone_id
         LEFT JOIN staff s ON s.id = cl.staff_id
         ${where}
        ORDER BY cl.cleaned_at DESC
        LIMIT 500`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

logsRouter.post('/', async (req, res, next) => {
  try {
    const b = z.object({
      zone_id:         z.number().int().positive(),
      completed_tasks: z.array(z.string()).optional(),
      notes:           z.string().trim().max(500).optional(),
    }).parse(req.body);

    if (req.user.role !== 'manager' && req.user.role !== 'admin') {
      const today = new Date().toISOString().slice(0, 10);
      const { rows: duty } = await query(
        `SELECT 1 FROM cleaning_assignments
          WHERE staff_id = $1 AND zone_id = $2 AND shift_date = $3`,
        [req.user.id, b.zone_id, today],
      );
      if (!duty.length) throw httpError(403, 'You are not assigned to this cleaning zone today.');
    }

    const { rows } = await query(
      `INSERT INTO cleaning_logs (zone_id, staff_id, completed_tasks, notes)
       VALUES ($1, $2, $3, $4)
       RETURNING id, zone_id, staff_id, cleaned_at, completed_tasks, notes`,
      [b.zone_id, req.user.id, JSON.stringify(b.completed_tasks ?? []), b.notes ?? null],
    );
    const log = rows[0];

    // Invalidate status cache so next poll gets fresh data.
    cache.del('cleaning_status');

    // Build the updated zone status to broadcast with the event.
    const allZones   = await buildStatusArray();
    const zoneStatus = allZones.find((z) => z.id === b.zone_id) || null;

    const io = req.app.get('io');
    if (io) {
      const payload = { log, zone: zoneStatus };
      // Push to manager dashboard.
      io.to('managers').emit('cleaning_logged', payload);
      // Push to every assigned cleaner's personal room.
      await notifyAssignedCleaners(io, b.zone_id, 'cleaning_logged', payload);
    }

    res.status(201).json(log);
  } catch (err) { next(err); }
});

// ── Requests Router ───────────────────────────────────────────────────────────

const requestsRouter = express.Router();
requestsRouter.use(requireAuth, requireRole('manager'));

requestsRouter.get('/', async (req, res, next) => {
  try {
    const status = req.query.status || null;
    const params = []; let where = '';
    if (status) { where = 'WHERE cr.status = $1'; params.push(status); }
    const { rows } = await query(
      `SELECT cr.id, cr.zone_id, cz.name AS zone_name, cz.icon, cz.color,
              cr.table_number, cr.message, cr.status, cr.created_at
         FROM cleaning_requests cr
         LEFT JOIN cleaning_zones cz ON cz.id = cr.zone_id
         ${where}
        ORDER BY cr.created_at DESC
        LIMIT 200`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

requestsRouter.put('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = z.object({
      status: z.enum(['pending','acknowledged','completed']),
    }).parse(req.body);
    const { rows } = await query(
      `UPDATE cleaning_requests SET status = $1 WHERE id = $2
       RETURNING id, status`,
      [status, id],
    );
    if (!rows.length) throw httpError(404, 'Request not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// ── My Duties Router (employee) ───────────────────────────────────────────────

const myDutiesRouter = express.Router();
myDutiesRouter.use(requireAuth);

myDutiesRouter.get('/', async (req, res, next) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const { rows: zoneIds } = await query(
      `SELECT zone_id FROM cleaning_assignments
        WHERE staff_id = $1 AND shift_date = $2`,
      [req.user.id, today],
    );
    if (!zoneIds.length) { res.json([]); return; }

    const ids = zoneIds.map((r) => r.zone_id);
    const all = await buildStatusArray();
    res.json(all.filter((z) => ids.includes(z.id)));
  } catch (err) { next(err); }
});

// ── Cron helper (exported for cron.js) ───────────────────────────────────────

async function checkCleaningAlerts(io) {
  try {
    const { intervalMins, alertDelay, notifyOn } = await getCleaningSettings();
    if (!notifyOn) return;

    const overdueThreshold = intervalMins + alertDelay;
    const dueSoonThreshold = intervalMins - 10; // warn 10 min before due
    const zones = await buildStatusArray();

    for (const z of zones) {
      const mins = z.minutes_since_last_clean;
      const elapsed = mins === null ? overdueThreshold + 1 : mins;

      // Overdue alert.
      if (elapsed > overdueThreshold) {
        const employees = z.assigned_employees_today.map((e) => e.name).join(', ') || 'unassigned';
        await sendManagerAlert(
          `🧹 Cleaning zone "${z.name}" has not been cleaned in ${elapsed} minutes. Assigned: ${employees}`,
          'cleaning',
        );
        if (io) {
          io.to('managers').emit('cleaning_overdue', { zone: z });
          await notifyAssignedCleaners(io, z.id, 'cleaning_overdue', {
            zoneId:   z.id,
            zoneName: z.name,
            dueAt:    z.next_clean_due_at,
            message:  `${z.name} is overdue for cleaning! Please clean now.`,
          });
        }
      // Due-soon alert (within 10 minutes of threshold).
      } else if (elapsed >= dueSoonThreshold && elapsed <= intervalMins) {
        const minsLeft = intervalMins - elapsed;
        if (io) {
          await notifyAssignedCleaners(io, z.id, 'cleaning_due_soon', {
            zoneId:   z.id,
            zoneName: z.name,
            dueAt:    z.next_clean_due_at,
            message:  `Time to clean ${z.name} in ${minsLeft} minute${minsLeft !== 1 ? 's' : ''}.`,
          });
        }
      }
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[cron] cleaning check failed:', err.message);
  }
}

module.exports = {
  zonesRouter,
  assignmentsRouter,
  logsRouter,
  requestsRouter,
  myDutiesRouter,
  checkCleaningAlerts,
  notifyAssignedCleaners,
};
