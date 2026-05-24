// Inventory management — manager-only.
//
//   GET   /api/inventory                  — list (filterable by category, condition)
//   GET   /api/inventory/restock          — items at or below threshold
//   GET   /api/inventory/equipment        — equipment categories, all conditions
//   POST  /api/inventory                  — create
//   PATCH /api/inventory/:id              — update fields
//   POST  /api/inventory/:id/restock      — record stock arrival
//   POST  /api/inventory/:id/adjust       — manual stock adjustment
//   POST  /api/inventory/:id/condition    — update condition + log it
//   GET   /api/inventory/:id/history      — stock movements
//   GET   /api/inventory/:id/condition-log — condition change history

const express = require('express');
const { z } = require('zod');

const { query, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');
const { sendManagerAlert } = require('../utils/notifications');

const router = express.Router();
router.use(requireAuth);
router.use(requireRole('manager'));

// Equipment-type categories (physical items with condition tracking).
const EQUIPMENT_CATS = ['kitchen','toilet','shisha','mainroom','uniforms','office','outdoor'];

const ALL_CATS = [
  'tobacco','coal','hose','bowl','accessory','cleaning','beverage','snack',
  'kitchen','toilet','shisha','mainroom','uniforms','office','outdoor','other',
];

// ── List ──────────────────────────────────────────────────────────────────────

router.get('/', async (req, res, next) => {
  try {
    const category  = req.query.category  || null;
    const condition = req.query.condition || null;

    const conds  = ['1=1']; const params = []; let i = 1;
    if (category)  { conds.push(`category = $${i++}`);  params.push(category); }
    if (condition) { conds.push(`condition = $${i++}`); params.push(condition); }

    const { rows } = await query(
      `SELECT id, name, category, unit, current_stock, reorder_threshold, reorder_quantity,
              consume_per_order, condition, last_maintenance_date, location,
              supplier_id, cost_price_cents, selling_price_cents,
              created_at, updated_at,
              (current_stock <= reorder_threshold) AS needs_restock
         FROM inventory_items
        WHERE ${conds.join(' AND ')}
        ORDER BY needs_restock DESC, condition DESC, name ASC`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── Restock list ──────────────────────────────────────────────────────────────

router.get('/restock', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, category, unit, current_stock, reorder_threshold, reorder_quantity
         FROM inventory_items
        WHERE current_stock <= reorder_threshold
        ORDER BY name ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── Equipment health endpoint ─────────────────────────────────────────────────

router.get('/equipment', async (req, res, next) => {
  try {
    // Returns all items in equipment categories.
    // Optional ?condition_filter=non-good to get only items needing attention.
    const onlyNonGood = req.query.condition_filter === 'non-good';

    const condWhere = onlyNonGood ? `AND condition != 'good'` : '';
    const { rows: items } = await query(
      `SELECT id, name, category, unit, current_stock, condition,
              last_maintenance_date, location, updated_at
         FROM inventory_items
        WHERE category = ANY($1::text[]) ${condWhere}
        ORDER BY
          CASE condition
            WHEN 'broken'           THEN 1
            WHEN 'needs_repair'     THEN 2
            WHEN 'under_maintenance'THEN 3
            ELSE 4
          END,
          category ASC, name ASC`,
      [EQUIPMENT_CATS],
    );

    // Per-category summary.
    const { rows: summary } = await query(
      `SELECT category,
              COUNT(*) FILTER (WHERE condition = 'good')::int              AS good,
              COUNT(*) FILTER (WHERE condition = 'needs_repair')::int      AS needs_repair,
              COUNT(*) FILTER (WHERE condition = 'broken')::int            AS broken,
              COUNT(*) FILTER (WHERE condition = 'under_maintenance')::int AS under_maintenance,
              COUNT(*)::int                                                 AS total
         FROM inventory_items
        WHERE category = ANY($1::text[])
        GROUP BY category
        ORDER BY category ASC`,
      [EQUIPMENT_CATS],
    );

    res.json({ items, summary });
  } catch (err) { next(err); }
});

// ── Create ────────────────────────────────────────────────────────────────────

const CreateSchema = z.object({
  name:                 z.string().trim().min(1).max(120),
  unit:                 z.string().trim().min(1).max(20),
  category:             z.enum(ALL_CATS).optional().default('other'),
  current_stock:        z.number().nonnegative().max(999_999),
  reorder_threshold:    z.number().nonnegative().max(999_999),
  reorder_quantity:     z.number().nonnegative().max(999_999),
  consume_per_order:    z.number().nonnegative().max(999_999).optional(),
  condition:            z.enum(['good','needs_repair','broken','under_maintenance']).optional(),
  location:             z.string().trim().max(100).nullable().optional(),
  last_maintenance_date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  supplier_id:          z.number().int().positive().nullable().optional(),
  cost_price_cents:     z.number().int().nonnegative().nullable().optional(),
  selling_price_cents:  z.number().int().nonnegative().nullable().optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const b = CreateSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO inventory_items
         (name, unit, category, current_stock, reorder_threshold, reorder_quantity,
          consume_per_order, condition, location, last_maintenance_date,
          supplier_id, cost_price_cents, selling_price_cents)
       VALUES ($1,$2,$3,$4,$5,$6, COALESCE($7,1), $8,$9,$10,$11,$12,$13)
       RETURNING id, name, category, unit, current_stock, reorder_threshold,
                 reorder_quantity, consume_per_order, condition, location,
                 last_maintenance_date, created_at, updated_at`,
      [
        b.name, b.unit, b.category, b.current_stock, b.reorder_threshold,
        b.reorder_quantity, b.consume_per_order ?? null,
        b.condition ?? 'good', b.location ?? null,
        b.last_maintenance_date ?? null,
        b.supplier_id ?? null, b.cost_price_cents ?? null, b.selling_price_cents ?? null,
      ],
    );
    await logAudit(query, { employeeId: req.user.id, action: 'CREATE', tableName: 'inventory_items', recordId: rows[0].id, newValues: b });
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

// ── Update ────────────────────────────────────────────────────────────────────

const UpdateSchema = CreateSchema.partial();

router.patch('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = UpdateSchema.parse(req.body);
    if (Object.keys(b).length === 0) throw httpError(400, 'No fields to update');

    const updateableKeys = [
      'name','unit','category','current_stock','reorder_threshold','reorder_quantity',
      'consume_per_order','condition','location','last_maintenance_date',
      'supplier_id','cost_price_cents','selling_price_cents',
    ];
    const sets = []; const params = []; let i = 1;
    for (const k of updateableKeys) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    const { rows: oldRows } = await query(`SELECT * FROM inventory_items WHERE id = $1`, [id]);
    params.push(id);
    const { rows } = await query(
      `UPDATE inventory_items SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, name, category, unit, current_stock, reorder_threshold,
                 reorder_quantity, consume_per_order, condition, location,
                 last_maintenance_date, created_at, updated_at`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Item not found');
    await logAudit(query, { employeeId: req.user.id, action: 'UPDATE', tableName: 'inventory_items', recordId: id, oldValues: oldRows[0] || null, newValues: b });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// ── Condition update ──────────────────────────────────────────────────────────

router.post('/:id/condition', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { condition, notes } = z.object({
      condition: z.enum(['good','needs_repair','broken','under_maintenance']),
      notes:     z.string().trim().max(500).optional(),
    }).parse(req.body);

    const { rows: current } = await query(
      `SELECT condition FROM inventory_items WHERE id = $1`, [id],
    );
    if (!current.length) throw httpError(404, 'Item not found');
    const oldCondition = current[0].condition;

    const { rows } = await query(
      `UPDATE inventory_items
          SET condition = $1,
              last_maintenance_date = CASE WHEN $1 = 'good' THEN CURRENT_DATE ELSE last_maintenance_date END
        WHERE id = $2
       RETURNING id, name, condition, last_maintenance_date`,
      [condition, id],
    );

    // Log the change.
    await query(
      `INSERT INTO equipment_condition_log (item_id, old_condition, new_condition, changed_by, notes)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, oldCondition, condition, req.user.id, notes ?? null],
    );

    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.get('/:id/condition-log', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `SELECT ecl.id, ecl.old_condition, ecl.new_condition, ecl.notes, ecl.changed_at,
              s.name AS changed_by_name
         FROM equipment_condition_log ecl
         LEFT JOIN staff s ON s.id = ecl.changed_by
        WHERE ecl.item_id = $1
        ORDER BY ecl.changed_at DESC
        LIMIT 50`,
      [id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── Stock movements ───────────────────────────────────────────────────────────

const ChangeSchema = z.object({
  amount: z.number().refine((n) => n !== 0, { message: 'amount must be non-zero' }),
  notes:  z.string().trim().max(280).optional(),
});

async function applyMovement(client, { itemId, amount, reason, staffId, notes }) {
  const { rows: locked } = await client.query(
    `SELECT id, name, current_stock, reorder_threshold FROM inventory_items WHERE id = $1 FOR UPDATE`,
    [itemId],
  );
  if (locked.length === 0) throw httpError(404, 'Inventory item not found');
  const newStock = Number(locked[0].current_stock) + Number(amount);
  if (newStock < 0) throw httpError(400, 'Insufficient stock for this change.');

  await client.query(
    `UPDATE inventory_items SET current_stock = $1 WHERE id = $2`,
    [newStock, itemId],
  );
  await client.query(
    `INSERT INTO inventory_movements (inventory_item_id, change_amount, reason, staff_id, notes)
     VALUES ($1, $2, $3, $4, $5)`,
    [itemId, amount, reason, staffId || null, notes || null],
  );
  if (newStock <= locked[0].reorder_threshold) {
    sendManagerAlert(
      `⚠️ Low stock: "${locked[0].name}" has ${newStock} left (threshold: ${locked[0].reorder_threshold})`,
      'low_stock',
    ).catch(() => {});
  }
  return newStock;
}

router.post('/:id/restock', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { amount, notes } = ChangeSchema.parse(req.body);
    if (amount <= 0) throw httpError(400, 'Restock amount must be positive.');
    const newStock = await withTransaction((client) =>
      applyMovement(client, { itemId: id, amount, reason: 'restock', staffId: req.user.id, notes }),
    );
    await logAudit(query, { employeeId: req.user.id, action: 'STOCK_IN', tableName: 'inventory_items', recordId: id, newValues: { amount, notes, new_stock: newStock } });
    res.json({ id, current_stock: newStock });
  } catch (err) { next(err); }
});

router.post('/:id/adjust', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { amount, notes } = ChangeSchema.parse(req.body);
    const newStock = await withTransaction((client) =>
      applyMovement(client, { itemId: id, amount, reason: 'manual_adjust', staffId: req.user.id, notes }),
    );
    await logAudit(query, { employeeId: req.user.id, action: 'STOCK_ADJUST', tableName: 'inventory_items', recordId: id, newValues: { amount, notes, new_stock: newStock } });
    res.json({ id, current_stock: newStock });
  } catch (err) { next(err); }
});

router.get('/:id/history', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `SELECT m.id, m.change_amount, m.reason, m.notes, m.created_at,
              s.name AS staff_name, m.order_item_id
         FROM inventory_movements m
         LEFT JOIN staff s ON s.id = m.staff_id
        WHERE m.inventory_item_id = $1
        ORDER BY m.created_at DESC
        LIMIT 100`,
      [id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

module.exports = router;
