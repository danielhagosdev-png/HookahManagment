// Menu: categories, flavor groups, and items.
// Any authenticated user can read. Only managers can write.

const express = require('express');
const { z }   = require('zod');

const { query }                    = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError }                = require('../middleware/error');
const cache                        = require('../utils/cache');

const CACHE_KEY        = 'menu';
const CACHE_KEY_PUBLIC = 'public_menu';

const router = express.Router();
router.use(requireAuth);

// ── Helpers ───────────────────────────────────────────────────────────────────
function bustCache() { cache.del(CACHE_KEY); cache.del(CACHE_KEY_PUBLIC); }

// ── GET /api/menu  — full menu (all availabilities) for staff ─────────────────
router.get('/', async (_req, res, next) => {
  try {
    const cached = cache.get(CACHE_KEY);
    if (cached) { res.json(cached); return; }

    const { rows: categories } = await query(
      `SELECT id, name, sort_order, is_active
         FROM menu_categories
        WHERE is_active = TRUE
        ORDER BY sort_order ASC, name ASC`,
    );

    // Gracefully handle pre-migration databases
    const { rows: cols } = await query(
      `SELECT column_name FROM information_schema.columns
        WHERE table_name = 'menu_items'
          AND column_name IN ('availability','flavor_group_id')`,
    );
    const hasMigration = cols.length === 2;

    let items;
    if (hasMigration) {
      const { rows: tbl } = await query(
        `SELECT 1 FROM information_schema.tables WHERE table_name = 'menu_flavor_groups'`,
      );
      if (tbl.length > 0) {
        ({ rows: items } = await query(
          `SELECT mi.id, mi.category_id, mi.name, mi.description,
                  mi.price_cents, mi.is_shisha, mi.image_url,
                  COALESCE(mi.availability,'in_stock') AS availability,
                  mi.is_available, mi.flavor_group_id,
                  fg.name AS flavor_group_name
             FROM menu_items mi
             LEFT JOIN menu_flavor_groups fg ON fg.id = mi.flavor_group_id
            ORDER BY mi.name ASC`,
        ));
      } else {
        ({ rows: items } = await query(
          `SELECT id, category_id, name, description, price_cents, is_shisha,
                  image_url,
                  COALESCE(availability,'in_stock') AS availability,
                  is_available, NULL AS flavor_group_id, NULL AS flavor_group_name
             FROM menu_items ORDER BY name ASC`,
        ));
      }
    } else {
      ({ rows: items } = await query(
        `SELECT id, category_id, name, description, price_cents, is_shisha,
                image_url,
                CASE WHEN is_available THEN 'in_stock' ELSE 'out_of_stock' END AS availability,
                is_available, NULL AS flavor_group_id, NULL AS flavor_group_name
           FROM menu_items ORDER BY name ASC`,
      ));
    }

    const grouped = categories.map((c) => ({
      ...c,
      items: items.filter((i) => i.category_id === c.id),
    }));
    cache.set(CACHE_KEY, grouped, 60);
    res.json(grouped);
  } catch (err) { next(err); }
});

// ── GET /api/menu/items  — flat list, all items ───────────────────────────────
router.get('/items', async (_req, res, next) => {
  try {
    const { rows: cols } = await query(
      `SELECT column_name FROM information_schema.columns
        WHERE table_name = 'menu_items'
          AND column_name IN ('availability','flavor_group_id')`,
    );
    const hasMigration = cols.length === 2;
    const { rows: tbl } = await query(
      `SELECT 1 FROM information_schema.tables WHERE table_name = 'menu_flavor_groups'`,
    );
    const hasFgTable = tbl.length > 0;

    let rows;
    if (hasMigration && hasFgTable) {
      ({ rows } = await query(
        `SELECT mi.id, mi.category_id, mi.name, mi.description,
                mi.price_cents, mi.is_shisha,
                COALESCE(mi.availability,'in_stock') AS availability,
                mi.is_available,
                mi.flavor_group_id,
                fg.name AS flavor_group_name,
                mi.created_at, mi.updated_at
           FROM menu_items mi
           LEFT JOIN menu_flavor_groups fg ON fg.id = mi.flavor_group_id
          ORDER BY mi.name ASC`,
      ));
    } else {
      ({ rows } = await query(
        `SELECT id, category_id, name, description, price_cents, is_shisha,
                CASE WHEN is_available THEN 'in_stock' ELSE 'out_of_stock' END AS availability,
                is_available,
                NULL AS flavor_group_id, NULL AS flavor_group_name,
                created_at, updated_at
           FROM menu_items ORDER BY name ASC`,
      ));
    }
    res.json(rows);
  } catch (err) { next(err); }
});

// ── GET /api/menu/categories ─────────────────────────────────────────────────
router.get('/categories', async (_req, res, next) => {
  try {
    // description column may not exist yet if migration 026 hasn't run
    const { rows: cols } = await query(
      `SELECT column_name FROM information_schema.columns
        WHERE table_name = 'menu_categories' AND column_name = 'description'`,
    );
    const hasDesc = cols.length > 0;
    const { rows } = await query(
      `SELECT c.id, c.name, ${hasDesc ? 'c.description,' : "'' AS description,"} c.sort_order, c.is_active,
              COUNT(mi.id)::int AS item_count
         FROM menu_categories c
         LEFT JOIN menu_items mi ON mi.category_id = c.id
        GROUP BY c.id
        ORDER BY c.sort_order ASC, c.name ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── GET /api/menu/flavor-groups ──────────────────────────────────────────────
router.get('/flavor-groups', async (_req, res, next) => {
  try {
    // Return empty array if table doesn't exist yet
    const { rows: tbl } = await query(
      `SELECT 1 FROM information_schema.tables WHERE table_name = 'menu_flavor_groups'`,
    );
    if (!tbl.length) { res.json([]); return; }

    const { rows } = await query(
      `SELECT fg.id, fg.name, fg.description, fg.display_order, fg.is_active,
              COUNT(mi.id)::int AS item_count
         FROM menu_flavor_groups fg
         LEFT JOIN menu_items mi ON mi.flavor_group_id = fg.id
        GROUP BY fg.id
        ORDER BY fg.display_order ASC, fg.name ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── GET /api/menu/low-stock ───────────────────────────────────────────────────
router.get('/low-stock', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT mi.id AS menu_item_id, mi.name,
              ii.id AS inventory_item_id,
              ii.current_stock, ii.reorder_threshold
         FROM menu_items mi
         JOIN inventory_items ii ON ii.id = mi.inventory_item_id
        WHERE mi.is_shisha = TRUE
          AND COALESCE(mi.availability,'in_stock') = 'in_stock'
          AND ii.current_stock <= ii.reorder_threshold`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── Write: manager only ───────────────────────────────────────────────────────
router.use(requireRole('manager'));

// ── Categories ────────────────────────────────────────────────────────────────
const CategorySchema = z.object({
  name:        z.string().trim().min(1).max(120),
  description: z.string().trim().max(300).nullable().optional(),
  sort_order:  z.number().int().min(0).max(9999).optional(),
  is_active:   z.boolean().optional(),
});

router.post('/categories', async (req, res, next) => {
  try {
    const b = CategorySchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO menu_categories (name, description, sort_order, is_active)
       VALUES ($1, $2, COALESCE($3,0), COALESCE($4,TRUE))
       RETURNING id, name, description, sort_order, is_active`,
      [b.name, b.description ?? null, b.sort_order ?? null, b.is_active ?? null],
    );
    bustCache();
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.patch('/categories/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = CategorySchema.partial().parse(req.body);
    if (!Object.keys(b).length) throw httpError(400, 'No fields to update');

    const sets = []; const params = []; let i = 1;
    for (const k of ['name','description','sort_order','is_active']) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    params.push(id);
    const { rows } = await query(
      `UPDATE menu_categories SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, name, description, sort_order, is_active`,
      params,
    );
    if (!rows.length) throw httpError(404, 'Category not found');
    bustCache();
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/categories/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    // Unlink items first
    await query(`UPDATE menu_items SET category_id = NULL WHERE category_id = $1`, [id]);
    const { rows } = await query(`DELETE FROM menu_categories WHERE id = $1 RETURNING id`, [id]);
    if (!rows.length) throw httpError(404, 'Category not found');
    bustCache();
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Flavor Groups ─────────────────────────────────────────────────────────────
const FlavorGroupSchema = z.object({
  name:          z.string().trim().min(1).max(50),
  description:   z.string().trim().max(200).nullable().optional(),
  display_order: z.number().int().min(0).optional(),
  is_active:     z.boolean().optional(),
});

router.post('/flavor-groups', async (req, res, next) => {
  try {
    const b = FlavorGroupSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO menu_flavor_groups (name, description, display_order, is_active)
       VALUES ($1, $2, COALESCE($3,0), COALESCE($4,TRUE))
       RETURNING id, name, description, display_order, is_active`,
      [b.name, b.description ?? null, b.display_order ?? null, b.is_active ?? null],
    );
    bustCache();
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.patch('/flavor-groups/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = FlavorGroupSchema.partial().parse(req.body);
    if (!Object.keys(b).length) throw httpError(400, 'No fields to update');

    const sets = []; const params = []; let i = 1;
    for (const k of ['name','description','display_order','is_active']) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    params.push(id);
    const { rows } = await query(
      `UPDATE menu_flavor_groups SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, name, description, display_order, is_active`,
      params,
    );
    if (!rows.length) throw httpError(404, 'Group not found');
    bustCache();
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/flavor-groups/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    await query(`UPDATE menu_items SET flavor_group_id = NULL WHERE flavor_group_id = $1`, [id]);
    const { rows } = await query(`DELETE FROM menu_flavor_groups WHERE id = $1 RETURNING id`, [id]);
    if (!rows.length) throw httpError(404, 'Group not found');
    bustCache();
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Items ─────────────────────────────────────────────────────────────────────
const ItemSchema = z.object({
  category_id:       z.number().int().positive(),
  name:              z.string().trim().min(1).max(120),
  description:       z.string().trim().max(500).nullable().optional(),
  price_cents:       z.number().int().min(0).max(1_000_000),
  is_shisha:         z.boolean().optional(),
  availability:      z.enum(['in_stock','out_of_stock','coming_soon']).optional(),
  flavor_group_id:   z.number().int().positive().nullable().optional(),
  inventory_item_id: z.number().int().positive().nullable().optional(),
  image_url:         z.string().trim().url().nullable().optional(),
});

router.post('/items', async (req, res, next) => {
  try {
    const b = ItemSchema.parse(req.body);

    const { rows: cols } = await query(
      `SELECT column_name FROM information_schema.columns
        WHERE table_name='menu_items' AND column_name IN ('availability','flavor_group_id')`,
    );
    const hasMigration = cols.length === 2;

    let rows;
    if (hasMigration) {
      const avail = b.availability ?? 'in_stock';
      ({ rows } = await query(
        `INSERT INTO menu_items
           (category_id, name, description, price_cents, is_shisha,
            availability, is_available, flavor_group_id, inventory_item_id, image_url)
         VALUES ($1,$2,$3,$4,COALESCE($5,FALSE),$6,$6='in_stock',$7,$8,$9)
         RETURNING id, category_id, name, description, price_cents,
                   is_shisha, availability, is_available, flavor_group_id, image_url, created_at`,
        [b.category_id, b.name, b.description ?? null, b.price_cents,
         b.is_shisha ?? null, avail, b.flavor_group_id ?? null, b.inventory_item_id ?? null,
         b.image_url ?? null],
      ));
    } else {
      ({ rows } = await query(
        `INSERT INTO menu_items
           (category_id, name, description, price_cents, is_shisha, is_available, inventory_item_id, image_url)
         VALUES ($1,$2,$3,$4,COALESCE($5,FALSE),TRUE,$6,$7)
         RETURNING id, category_id, name, description, price_cents, is_shisha, is_available, image_url, created_at`,
        [b.category_id, b.name, b.description ?? null, b.price_cents,
         b.is_shisha ?? null, b.inventory_item_id ?? null, b.image_url ?? null],
      ));
    }
    bustCache();
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.patch('/items/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = ItemSchema.partial().parse(req.body);
    if (!Object.keys(b).length) throw httpError(400, 'No fields to update');

    const { rows: cols } = await query(
      `SELECT column_name FROM information_schema.columns
        WHERE table_name='menu_items' AND column_name IN ('availability','flavor_group_id')`,
    );
    const hasMigration = cols.length === 2;

    const sets = []; const params = []; let i = 1;

    // Always-safe columns
    for (const k of ['category_id','name','description','price_cents','is_shisha','inventory_item_id','image_url']) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }

    if (hasMigration) {
      if (b.flavor_group_id !== undefined) { sets.push(`flavor_group_id = $${i++}`); params.push(b.flavor_group_id); }
      if (b.availability !== undefined) {
        sets.push(`availability = $${i++}`); params.push(b.availability);
        sets.push(`is_available = $${i++}`); params.push(b.availability === 'in_stock');
      }
    } else {
      // Pre-migration: map availability → is_available
      if (b.availability !== undefined) {
        sets.push(`is_available = $${i++}`); params.push(b.availability === 'in_stock');
      }
      if (b.is_available !== undefined) {
        sets.push(`is_available = $${i++}`); params.push(b.is_available);
      }
    }

    if (!sets.length) throw httpError(400, 'No valid fields to update');
    params.push(id);

    const { rows } = await query(
      `UPDATE menu_items SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, category_id, name, description, price_cents,
                 is_shisha, is_available, image_url, updated_at`,
      params,
    );
    if (!rows.length) throw httpError(404, 'Item not found');
    bustCache();
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/items/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(`DELETE FROM menu_items WHERE id = $1 RETURNING id`, [id]);
    if (!rows.length) throw httpError(404, 'Item not found');
    bustCache();
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
