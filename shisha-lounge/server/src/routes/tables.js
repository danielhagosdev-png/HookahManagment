// Table management. Staff can view tables and change status (e.g. mark a
// table as cleaning after a guest leaves). Only managers can create or
// rename tables.

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { emitTableUpdate } = require('../socket');
const localOnly      = require('../middleware/localOnly');
const requireClockIn = require('../middleware/requireClockIn');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const zonesParam = req.query.zones ? String(req.query.zones) : null;
    const zoneIds = zonesParam
      ? zonesParam.split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0)
      : null;

    // Check if this employee has table-level assignments.
    // If yes → return only those (assignment_type: 'table').
    // If no  → fall back to zone-based filtering (assignment_type: 'zone').
    const staffId = req.user?.id;
    let assignmentType = 'zone';
    let params = [];
    let whereClause = '';

    if (staffId) {
      const { rows: tableAssigns } = await query(
        `SELECT table_id FROM waiter_tables WHERE staff_id = $1`,
        [staffId],
      );

      if (tableAssigns.length > 0) {
        // Table-level: use only assigned table IDs.
        assignmentType = 'table';
        const ids = tableAssigns.map((r) => r.table_id);
        whereClause = `AND t.id = ANY($1::int[])`;
        params = [ids];
      } else if (zoneIds && zoneIds.length > 0) {
        // Zone-level fallback.
        whereClause = `AND t.zone_id = ANY($1::int[])`;
        params = [zoneIds];
      }
    } else if (zoneIds && zoneIds.length > 0) {
      whereClause = `AND t.zone_id = ANY($1::int[])`;
      params = [zoneIds];
    }

    const { rows } = await query(
      `SELECT t.id, t.label, t.seats, t.status, t.notes,
              t.zone_id, t.created_at, t.updated_at,
              z.name AS zone_name, a.name AS area_name,
              o.id   AS open_order_id,
              o.opened_at AS session_opened_at,
              last_o.closed_at AS last_order_at,
              CASE WHEN last_o.closed_at IS NOT NULL
                   THEN EXTRACT(EPOCH FROM (NOW() - last_o.closed_at)) / 60
                   ELSE NULL
              END AS minutes_since_last_order
         FROM tables t
         LEFT JOIN zones  z  ON z.id = t.zone_id
         LEFT JOIN areas  a  ON a.id = z.area_id
         LEFT JOIN orders o  ON o.table_id = t.id AND o.status = 'open'
         LEFT JOIN LATERAL (
           SELECT closed_at FROM orders
            WHERE table_id = t.id AND status = 'closed'
            ORDER BY closed_at DESC LIMIT 1
         ) last_o ON TRUE
        WHERE 1=1 ${whereClause}
        ORDER BY a.display_order ASC NULLS LAST,
                 z.display_order ASC NULLS LAST,
                 t.label ASC`,
      params,
    );

    // Attach assignment metadata so the app can display context.
    res.json(rows.map((r) => ({ ...r, assignment_type: assignmentType })));
  } catch (err) { next(err); }
});

const CreateSchema = z.object({
  label: z.string().trim().min(1).max(60),
  seats: z.number().int().positive().max(50),
  notes: z.string().trim().max(500).optional(),
});

router.post('/', requireRole('manager'), async (req, res, next) => {
  try {
    const { label, seats, notes } = CreateSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO tables (label, seats, notes)
       VALUES ($1, $2, $3)
       RETURNING id, label, seats, status, notes, created_at, updated_at`,
      [label, seats, notes || null],
    );
    const io = req.app.get('io');
    emitTableUpdate(io, rows[0]);
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

const StatusSchema = z.object({
  status: z.enum(['available', 'occupied', 'reserved', 'cleaning']),
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { status } = StatusSchema.parse(req.body);

    // Safety: if there's an open order, the table must stay 'occupied'.
    const { rows: openRows } = await query(
      `SELECT 1 FROM orders WHERE table_id = $1 AND status = 'open'`,
      [id],
    );
    if (openRows.length > 0 && status !== 'occupied') {
      throw httpError(
        400,
        'Table has an open tab — close the order before changing its status.',
      );
    }

    const { rows } = await query(
      `UPDATE tables SET status = $1 WHERE id = $2
       RETURNING id, label, seats, status, notes, created_at, updated_at`,
      [status, id],
    );
    if (rows.length === 0) throw httpError(404, 'Table not found');
    const io = req.app.get('io');
    emitTableUpdate(io, rows[0]);
    res.json(rows[0]);
  } catch (err) { next(err); }
});

const UpdateSchema = z.object({
  label: z.string().trim().min(1).max(60).optional(),
  seats: z.number().int().positive().max(50).optional(),
  notes: z.string().trim().max(500).nullable().optional(),
}).refine((v) => Object.keys(v).length > 0, { message: 'No fields to update' });

router.patch('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const payload = UpdateSchema.parse(req.body);

    const sets = [];
    const params = [];
    let i = 1;
    if (payload.label !== undefined) { sets.push(`label = $${i++}`); params.push(payload.label); }
    if (payload.seats !== undefined) { sets.push(`seats = $${i++}`); params.push(payload.seats); }
    if (payload.notes !== undefined) { sets.push(`notes = $${i++}`); params.push(payload.notes); }
    params.push(id);

    const { rows } = await query(
      `UPDATE tables SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, label, seats, status, notes, created_at, updated_at`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Table not found');
    const io = req.app.get('io');
    emitTableUpdate(io, rows[0]);
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// ── Bulk create tables ────────────────────────────────────────────────────────

const BulkCreateSchema = z.object({
  zone_id:      z.number().int().positive(),
  start_number: z.number().int().min(1).max(9999),
  count:        z.number().int().min(1).max(100),
  label_prefix: z.string().trim().max(20).optional(),
  seats:        z.number().int().positive().max(50).optional(),
});

router.post('/bulk', requireRole('manager'), async (req, res, next) => {
  try {
    const b = BulkCreateSchema.parse(req.body);

    // Verify zone and get its name for auto-prefix.
    const { rows: zoneRows } = await query(
      `SELECT z.id, z.name FROM zones z WHERE z.id = $1`, [b.zone_id],
    );
    if (!zoneRows.length) throw httpError(404, 'Zone not found');
    const zoneName = zoneRows[0].name;
    const prefix   = b.label_prefix ?? zoneName;

    const created  = [];
    const skipped  = [];

    for (let i = 0; i < b.count; i++) {
      const num   = b.start_number + i;
      const label = `${prefix}${num}`;

      // Skip if label already exists.
      const { rows: existing } = await query(
        `SELECT id FROM tables WHERE label = $1`, [label],
      );
      if (existing.length > 0) { skipped.push(label); continue; }

      const { rows: inserted } = await query(
        `INSERT INTO tables (label, seats, zone_id, status)
         VALUES ($1, $2, $3, 'available')
         RETURNING id, label, seats, status, zone_id`,
        [label, b.seats ?? 4, b.zone_id],
      );
      created.push(inserted[0]);
    }

    res.status(201).json({ created, skipped });
  } catch (err) { next(err); }
});

// ── Bulk move tables ──────────────────────────────────────────────────────────

const BulkMoveSchema = z.object({
  table_ids:      z.array(z.number().int().positive()).min(1).max(200),
  target_zone_id: z.number().int().positive(),
  update_labels:  z.boolean().optional(),
});

router.put('/bulk-move', requireRole('manager'), async (req, res, next) => {
  try {
    const b = BulkMoveSchema.parse(req.body);

    const { rows: zoneRows } = await query(
      `SELECT id, name FROM zones WHERE id = $1`, [b.target_zone_id],
    );
    if (!zoneRows.length) throw httpError(404, 'Target zone not found');
    const zoneName = zoneRows[0].name;

    const updated = [];
    for (const tableId of b.table_ids) {
      if (b.update_labels) {
        // Derive numeric suffix from current label or id.
        const { rows: tRows } = await query(`SELECT id, label FROM tables WHERE id = $1`, [tableId]);
        if (!tRows.length) continue;
        const suffix = tRows[0].label.replace(/^[^0-9]*/, '') || String(tableId);
        const newLabel = `${zoneName}${suffix}`;
        const { rows } = await query(
          `UPDATE tables SET zone_id = $1, label = $2 WHERE id = $3
           RETURNING id, label, seats, status, zone_id`,
          [b.target_zone_id, newLabel, tableId],
        );
        if (rows.length) updated.push(rows[0]);
      } else {
        const { rows } = await query(
          `UPDATE tables SET zone_id = $1 WHERE id = $2
           RETURNING id, label, seats, status, zone_id`,
          [b.target_zone_id, tableId],
        );
        if (rows.length) updated.push(rows[0]);
      }
    }

    res.json({ updated });
  } catch (err) { next(err); }
});

// ── Zone assignment ────────────────────────────────────────────────────────────

router.put('/:id/zone', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

    const { zone_id, label: customLabel } = z.object({
      zone_id: z.number().int().positive(),
      label:   z.string().trim().max(60).optional(),
    }).parse(req.body);

    // Verify zone exists and get its name for auto-label.
    const { rows: zoneRows } = await query(`SELECT id, name FROM zones WHERE id = $1`, [zone_id]);
    if (!zoneRows.length) throw httpError(404, 'Zone not found');

    // Resolve display label: custom > auto (zoneName + tableId).
    const displayLabel = customLabel || `${zoneRows[0].name}${id}`;

    const { rows } = await query(
      `UPDATE tables SET zone_id = $1, label = $2 WHERE id = $3
       RETURNING id, label, seats, status, zone_id`,
      [zone_id, displayLabel, id],
    );
    if (!rows.length) throw httpError(404, 'Table not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.put('/:id/remove-zone', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `UPDATE tables SET zone_id = NULL WHERE id = $1
       RETURNING id, label, seats, status, zone_id`,
      [id],
    );
    if (!rows.length) throw httpError(404, 'Table not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// ── Waiter zone info (used by mobile app after login) ─────────────────────────

router.get('/my-zones', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT wz.id, wz.zone_id, z.name AS zone_name,
              z.area_id, a.name AS area_name, z.display_order
         FROM waiter_zones wz
         JOIN zones z ON z.id = wz.zone_id
         JOIN areas a ON a.id = z.area_id
        WHERE wz.staff_id = $1
        ORDER BY a.display_order ASC, z.display_order ASC`,
      [req.user.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── Mobile waiter app: start-session & active-session ─────────────────────────

// PUT /api/tables/:id/start-session — opens a tab (creates an order)
router.put('/:id/start-session', localOnly, requireClockIn, async (req, res, next) => {
  try {
    const tableId = parseInt(req.params.id, 10);
    if (!Number.isInteger(tableId) || tableId <= 0) throw httpError(400, 'Invalid id');

    // Verify table exists and is available
    const { rows: tableRows } = await query(
      `SELECT id, status FROM tables WHERE id = $1`, [tableId],
    );
    if (tableRows.length === 0) throw httpError(404, 'Table not found');
    if (tableRows[0].status === 'occupied') throw httpError(409, 'Table already has an open session.');

    // Create order
    const { rows: orderRows } = await query(
      `INSERT INTO orders (table_id, opened_by)
       VALUES ($1, $2)
       RETURNING id, table_id, status, opened_at`,
      [tableId, req.user.id],
    );

    // Mark table occupied
    const { rows: updatedTable } = await query(
      `UPDATE tables SET status = 'occupied' WHERE id = $1
       RETURNING id, label, seats, status, notes, created_at, updated_at`,
      [tableId],
    );

    const io = req.app.get('io');
    emitTableUpdate(io, updatedTable[0]);

    res.status(201).json({
      id:         orderRows[0].id,
      session_id: orderRows[0].id,
      table_id:   tableId,
      status:     orderRows[0].status,
      opened_at:  orderRows[0].opened_at,
    });
  } catch (err) { next(err); }
});

// GET /api/tables/:id/active-session — returns open order + items for a table
router.get('/:id/active-session', async (req, res, next) => {
  try {
    const tableId = parseInt(req.params.id, 10);
    if (!Number.isInteger(tableId) || tableId <= 0) throw httpError(400, 'Invalid id');

    const { rows: orderRows } = await query(
      `SELECT o.id, o.table_id, o.status, o.opened_at, o.opened_by,
              t.label AS table_label, s.name AS waiter_name
         FROM orders o
         JOIN tables t ON t.id = o.table_id
         JOIN staff  s ON s.id = o.opened_by
        WHERE o.table_id = $1 AND o.status = 'open'
        LIMIT 1`,
      [tableId],
    );
    if (orderRows.length === 0) throw httpError(404, 'No active session for this table');

    const order = orderRows[0];
    const { rows: items } = await query(
      `SELECT oi.id, oi.order_id, oi.menu_item_id, oi.name_snapshot,
              oi.unit_price_cents, oi.quantity, oi.status, oi.notes,
              oi.created_at, s.name AS created_by_name
         FROM order_items oi
         JOIN staff s ON s.id = oi.created_by
        WHERE oi.order_id = $1
        ORDER BY oi.id ASC`,
      [order.id],
    );

    res.json({
      id:         order.id,
      session_id: order.id,
      table_id:   order.table_id,
      table_label: order.table_label,
      waiter_name: order.waiter_name,
      status:     order.status,
      opened_at:  order.opened_at,
      orders:     items,
    });
  } catch (err) { next(err); }
});

module.exports = router;
