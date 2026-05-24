// Per-table waiter assignments (finer-grained than zone-level).
//
//   GET    /api/waiter-tables?zone_id=       — assignments for a zone
//   POST   /api/waiter-tables                — assign single table
//   POST   /api/waiter-tables/bulk           — assign multiple (or all in zone)
//   DELETE /api/waiter-tables/:id            — remove one assignment
//   DELETE /api/waiter-tables/bulk           — remove by table_ids + zone_id
//   DELETE /api/waiter-tables/clear?zone_id= — clear all assignments in zone

const express = require('express');
const { z }   = require('zod');

const { query, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');

const router = express.Router();
router.use(requireAuth, requireRole('manager'));

// ── GET — all assignments for a zone ─────────────────────────────────────────

router.get('/', async (req, res, next) => {
  try {
    const zone_id = req.query.zone_id ? parseInt(req.query.zone_id, 10) : null;
    const params = []; let where = '';
    if (zone_id) { where = 'WHERE wt.zone_id = $1'; params.push(zone_id); }

    const { rows } = await query(
      `SELECT wt.id, wt.staff_id, s.name AS staff_name,
              wt.table_id, t.label AS table_label,
              wt.zone_id
         FROM waiter_tables wt
         JOIN staff   s ON s.id = wt.staff_id
         JOIN tables  t ON t.id = wt.table_id
         ${where}
        ORDER BY t.label ASC, s.name ASC`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── POST /bulk — assign many tables (or all in zone) to one waiter ────────────

const BulkSchema = z.object({
  staff_id:  z.number().int().positive(),
  table_ids: z.array(z.number().int().positive()).optional(),
  zone_id:   z.number().int().positive(),
});

router.post('/bulk', async (req, res, next) => {
  try {
    const b = BulkSchema.parse(req.body);

    // Resolve table_ids: if empty/missing, use ALL tables in the zone.
    let tableIds = b.table_ids || [];
    if (tableIds.length === 0) {
      const { rows: allTables } = await query(
        `SELECT id FROM tables WHERE zone_id = $1`, [b.zone_id],
      );
      tableIds = allTables.map((t) => t.id);
    }

    const inserted = await withTransaction(async (client) => {
      const out = [];
      for (const tableId of tableIds) {
        const { rows } = await client.query(
          `INSERT INTO waiter_tables (staff_id, table_id, zone_id)
           VALUES ($1, $2, $3)
           ON CONFLICT (staff_id, table_id) DO UPDATE SET zone_id = EXCLUDED.zone_id
           RETURNING id, staff_id, table_id, zone_id`,
          [b.staff_id, tableId, b.zone_id],
        );
        if (rows.length) out.push(rows[0]);
      }
      return out;
    });

    res.status(201).json({ assigned: inserted.length, rows: inserted });
  } catch (err) { next(err); }
});

// ── POST — assign single table ────────────────────────────────────────────────

const SingleSchema = z.object({
  staff_id: z.number().int().positive(),
  table_id: z.number().int().positive(),
  zone_id:  z.number().int().positive().optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const b = SingleSchema.parse(req.body);

    // Auto-resolve zone_id from table if not provided.
    let zoneId = b.zone_id ?? null;
    if (!zoneId) {
      const { rows } = await query(`SELECT zone_id FROM tables WHERE id = $1`, [b.table_id]);
      zoneId = rows[0]?.zone_id ?? null;
    }

    const { rows } = await query(
      `INSERT INTO waiter_tables (staff_id, table_id, zone_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (staff_id, table_id) DO UPDATE SET zone_id = EXCLUDED.zone_id
       RETURNING id, staff_id, table_id, zone_id`,
      [b.staff_id, b.table_id, zoneId],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

// ── DELETE /clear — remove all table assignments in a zone ───────────────────

router.delete('/clear', async (req, res, next) => {
  try {
    const zone_id = parseInt(req.query.zone_id, 10);
    if (!Number.isInteger(zone_id) || zone_id <= 0) throw httpError(400, 'zone_id required');
    const { rowCount } = await query(
      `DELETE FROM waiter_tables WHERE zone_id = $1`, [zone_id],
    );
    res.json({ ok: true, deleted: rowCount });
  } catch (err) { next(err); }
});

// ── DELETE /bulk — remove specific tables (by table_ids) in a zone ────────────

router.delete('/bulk', async (req, res, next) => {
  try {
    const { table_ids, zone_id } = z.object({
      table_ids: z.array(z.number().int().positive()).min(1),
      zone_id:   z.number().int().positive(),
    }).parse(req.body);
    const { rowCount } = await query(
      `DELETE FROM waiter_tables WHERE table_id = ANY($1::int[]) AND zone_id = $2`,
      [table_ids, zone_id],
    );
    res.json({ ok: true, deleted: rowCount });
  } catch (err) { next(err); }
});

// ── DELETE /unassign — remove one waiter from one table by staff_id + table_id ─

router.delete('/unassign', async (req, res, next) => {
  try {
    const { staff_id, table_id } = z.object({
      staff_id:  z.number().int().positive(),
      table_id:  z.number().int().positive(),
    }).parse(req.body);
    const { rowCount } = await query(
      `DELETE FROM waiter_tables WHERE staff_id = $1 AND table_id = $2`,
      [staff_id, table_id],
    );
    if (!rowCount) throw httpError(404, 'Assignment not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── DELETE /:id — remove one assignment by row id ────────────────────────────

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rowCount } = await query(`DELETE FROM waiter_tables WHERE id = $1`, [id]);
    if (!rowCount) throw httpError(404, 'Assignment not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
