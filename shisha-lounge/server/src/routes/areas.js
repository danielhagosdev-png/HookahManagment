// Floor-layout management: areas, zones, waiter-zone assignments.
//
//   GET    /api/areas                     — full hierarchy (areas → zones → tables)
//   POST   /api/areas                     — create area
//   PUT    /api/areas/:id                 — update area
//   DELETE /api/areas/:id                 — delete area (cascades to zones)
//   POST   /api/zones                     — create zone inside an area
//   PUT    /api/zones/:id                 — update zone
//   DELETE /api/zones/:id                 — delete zone (sets tables.zone_id null)
//   GET    /api/waiter-zones              — list assignments (?staff_id=)
//   POST   /api/waiter-zones              — assign staff to zone
//   DELETE /api/waiter-zones/:id         — remove assignment

const express = require('express');
const { z }   = require('zod');

const { query }               = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError }           = require('../middleware/error');

// ── Routers ───────────────────────────────────────────────────────────────────

const areasRouter       = express.Router();
const zonesRouter       = express.Router();
const waiterZonesRouter = express.Router();

areasRouter.use(requireAuth);
zonesRouter.use(requireAuth);
waiterZonesRouter.use(requireAuth);

// ── Areas ─────────────────────────────────────────────────────────────────────

// Full hierarchy for the layout page — includes live session data and zone stats.
areasRouter.get('/', async (_req, res, next) => {
  try {
    const { rows: areas } = await query(
      `SELECT id, name, display_order FROM areas ORDER BY display_order ASC, name ASC`,
    );

    // Tables with live session info + ALL assigned waiters aggregated into arrays.
    // Using a subquery so we don't duplicate rows when multiple waiters are assigned.
    const { rows: tables } = await query(
      `SELECT t.id, t.label, t.seats, t.status, t.zone_id,
              o.id          AS order_id,
              o.opened_at,
              s.name        AS waiter_name,
              EXTRACT(EPOCH FROM (NOW() - o.opened_at))::int / 60 AS session_minutes,
              COALESCE(asgn.waiter_ids,   '{}') AS assigned_waiter_ids,
              COALESCE(asgn.waiter_names, '{}') AS assigned_waiter_names
         FROM tables t
         LEFT JOIN orders o ON o.table_id = t.id AND o.status = 'open'
         LEFT JOIN staff  s ON s.id = o.opened_by
         LEFT JOIN LATERAL (
           SELECT array_agg(wt.staff_id  ORDER BY wt.id) AS waiter_ids,
                  array_agg(ws.name      ORDER BY wt.id) AS waiter_names
             FROM waiter_tables wt
             JOIN staff ws ON ws.id = wt.staff_id
            WHERE wt.table_id = t.id
         ) asgn ON TRUE
        WHERE t.zone_id IS NOT NULL
        ORDER BY t.label ASC`,
    );

    // Zone stats (waiter list + status counts).
    const { rows: zoneStatsRows } = await query(
      `SELECT z.id AS zone_id, z.description,
              COUNT(t.id)::int                                        AS total_tables,
              COUNT(t.id) FILTER (WHERE t.status = 'available')::int  AS available,
              COUNT(t.id) FILTER (WHERE t.status = 'occupied')::int   AS occupied,
              COUNT(t.id) FILTER (WHERE t.status = 'cleaning')::int   AS needs_cleaning,
              COUNT(t.id) FILTER (WHERE t.status = 'reserved')::int   AS reserved
         FROM zones z
         LEFT JOIN tables t ON t.zone_id = z.id
        GROUP BY z.id, z.description`,
    );

    const { rows: waiterAssignRows } = await query(
      `SELECT wz.zone_id, s.name AS staff_name
         FROM waiter_zones wz
         JOIN staff s ON s.id = wz.staff_id`,
    );

    // Index by zone_id.
    const statsById = {};
    for (const r of zoneStatsRows) {
      statsById[r.zone_id] = {
        total_tables:    r.total_tables,
        available:       r.available,
        occupied:        r.occupied,
        needs_cleaning:  r.needs_cleaning,
        reserved:        r.reserved,
        description:     r.description,
        assigned_waiters: [],
        occupancy_percent: r.total_tables > 0
          ? Math.round((r.occupied / r.total_tables) * 100) : 0,
      };
    }
    for (const w of waiterAssignRows) {
      if (statsById[w.zone_id]) statsById[w.zone_id].assigned_waiters.push(w.staff_name);
    }

    const { rows: zones } = await query(
      `SELECT z.id, z.area_id, z.name, z.display_order, z.description
         FROM zones z
        ORDER BY z.display_order ASC, z.name ASC`,
    );

    const tablesByZone = {};
    for (const t of tables) {
      if (!tablesByZone[t.zone_id]) tablesByZone[t.zone_id] = [];
      tablesByZone[t.zone_id].push(t);
    }

    const zonesByArea = {};
    for (const z of zones) {
      if (!zonesByArea[z.area_id]) zonesByArea[z.area_id] = [];
      zonesByArea[z.area_id].push({
        ...z,
        tables:     tablesByZone[z.id] || [],
        zone_stats: statsById[z.id]    || { total_tables: 0, available: 0, occupied: 0, needs_cleaning: 0, reserved: 0, assigned_waiters: [], occupancy_percent: 0 },
      });
    }

    const result = areas.map((a) => ({ ...a, zones: zonesByArea[a.id] || [] }));
    res.json(result);
  } catch (err) { next(err); }
});

// Zone stats — standalone endpoint.
zonesRouter.get('/:id/stats', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

    const { rows: counts } = await query(
      `SELECT COUNT(*)::int                                        AS total_tables,
              COUNT(*) FILTER (WHERE t.status = 'available')::int  AS available,
              COUNT(*) FILTER (WHERE t.status = 'occupied')::int   AS occupied,
              COUNT(*) FILTER (WHERE t.status = 'cleaning')::int   AS needs_cleaning,
              COUNT(*) FILTER (WHERE t.status = 'reserved')::int   AS reserved
         FROM tables t WHERE t.zone_id = $1`,
      [id],
    );
    const { rows: waiters } = await query(
      `SELECT s.name FROM waiter_zones wz JOIN staff s ON s.id = wz.staff_id WHERE wz.zone_id = $1`,
      [id],
    );
    const c = counts[0];
    res.json({
      total_tables:     c.total_tables,
      available:        c.available,
      occupied:         c.occupied,
      needs_cleaning:   c.needs_cleaning,
      reserved:         c.reserved,
      assigned_waiters: waiters.map((w) => w.name),
      occupancy_percent: c.total_tables > 0 ? Math.round((c.occupied / c.total_tables) * 100) : 0,
    });
  } catch (err) { next(err); }
});

const AreaSchema = z.object({
  name:          z.string().trim().min(1).max(50),
  display_order: z.number().int().min(0).optional(),
});

areasRouter.post('/', requireRole('manager'), async (req, res, next) => {
  try {
    const b = AreaSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO areas (name, display_order) VALUES ($1, $2)
       RETURNING id, name, display_order, created_at`,
      [b.name, b.display_order ?? 0],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

areasRouter.put('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = AreaSchema.partial().parse(req.body);
    const sets = []; const params = []; let i = 1;
    if (b.name          !== undefined) { sets.push(`name = $${i++}`);          params.push(b.name); }
    if (b.display_order !== undefined) { sets.push(`display_order = $${i++}`); params.push(b.display_order); }
    if (!sets.length) throw httpError(400, 'Nothing to update');
    params.push(id);
    const { rows } = await query(
      `UPDATE areas SET ${sets.join(', ')} WHERE id = $${i} RETURNING id, name, display_order`,
      params,
    );
    if (!rows.length) throw httpError(404, 'Area not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

areasRouter.delete('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(`DELETE FROM areas WHERE id = $1 RETURNING id`, [id]);
    if (!rows.length) throw httpError(404, 'Area not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Zones ─────────────────────────────────────────────────────────────────────

const ZoneSchema = z.object({
  area_id:       z.number().int().positive(),
  name:          z.string().trim().min(1).max(50),
  display_order: z.number().int().min(0).optional(),
  description:   z.string().trim().max(100).nullable().optional(),
});

zonesRouter.post('/', requireRole('manager'), async (req, res, next) => {
  try {
    const b = ZoneSchema.parse(req.body);
    const { rows: areaRows } = await query(`SELECT id FROM areas WHERE id = $1`, [b.area_id]);
    if (!areaRows.length) throw httpError(404, 'Category not found');
    const { rows } = await query(
      `INSERT INTO zones (area_id, name, display_order, description) VALUES ($1, $2, $3, $4)
       RETURNING id, area_id, name, display_order, description, created_at`,
      [b.area_id, b.name, b.display_order ?? 0, b.description ?? null],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

zonesRouter.put('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = ZoneSchema.partial().parse(req.body);
    const sets = []; const params = []; let i = 1;
    if (b.name          !== undefined) { sets.push(`name = $${i++}`);          params.push(b.name); }
    if (b.display_order !== undefined) { sets.push(`display_order = $${i++}`); params.push(b.display_order); }
    if (b.area_id       !== undefined) { sets.push(`area_id = $${i++}`);       params.push(b.area_id); }
    if (b.description   !== undefined) { sets.push(`description = $${i++}`);   params.push(b.description); }
    if (!sets.length) throw httpError(400, 'Nothing to update');
    params.push(id);
    const { rows } = await query(
      `UPDATE zones SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, area_id, name, display_order, description`,
      params,
    );
    if (!rows.length) throw httpError(404, 'Area not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

zonesRouter.delete('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(`DELETE FROM zones WHERE id = $1 RETURNING id`, [id]);
    if (!rows.length) throw httpError(404, 'Zone not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Waiter-Zone assignments ───────────────────────────────────────────────────

waiterZonesRouter.get('/', async (req, res, next) => {
  try {
    const staffId = req.query.staff_id ? parseInt(req.query.staff_id, 10) : null;
    const params = [];
    let where = '';
    if (staffId) { where = 'WHERE wz.staff_id = $1'; params.push(staffId); }
    const { rows } = await query(
      `SELECT wz.id, wz.staff_id, s.name AS staff_name,
              wz.zone_id, z.name AS zone_name, z.area_id,
              a.name AS area_name
         FROM waiter_zones wz
         JOIN staff s ON s.id = wz.staff_id
         JOIN zones z ON z.id = wz.zone_id
         JOIN areas a ON a.id = z.area_id
         ${where}
        ORDER BY a.name ASC, z.name ASC, s.name ASC`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const WaiterZoneSchema = z.object({
  staff_id: z.number().int().positive(),
  zone_id:  z.number().int().positive(),
});

waiterZonesRouter.post('/', requireRole('manager'), async (req, res, next) => {
  try {
    const b = WaiterZoneSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO waiter_zones (staff_id, zone_id) VALUES ($1, $2)
       ON CONFLICT (staff_id, zone_id) DO NOTHING
       RETURNING id, staff_id, zone_id`,
      [b.staff_id, b.zone_id],
    );
    // If conflict (already assigned), still return success
    const result = rows[0] || { staff_id: b.staff_id, zone_id: b.zone_id };
    res.status(201).json(result);
  } catch (err) { next(err); }
});

waiterZonesRouter.delete('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(`DELETE FROM waiter_zones WHERE id = $1 RETURNING id`, [id]);
    if (!rows.length) throw httpError(404, 'Assignment not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = { areasRouter, zonesRouter, waiterZonesRouter };
