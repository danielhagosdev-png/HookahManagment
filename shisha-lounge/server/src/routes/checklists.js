// Checklists — uses existing checklist_templates + checklist_entries tables.
//
//   GET    /api/checklists/templates              — list all active templates
//   POST   /api/checklists/templates              — create template (manager)
//   PATCH  /api/checklists/templates/:id          — update template (manager)
//   GET    /api/checklists/entries                — list entries (optional ?date= ?template_id=)
//   POST   /api/checklists/entries                — submit a completed checklist

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');

const router = express.Router();
router.use(requireAuth);

// ---- Templates ----------------------------------------------------------------

router.get('/templates', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, items, is_active, created_at
         FROM checklist_templates
        WHERE is_active = TRUE
        ORDER BY name ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const TemplateSchema = z.object({
  name:  z.string().trim().min(1).max(120),
  items: z.array(z.object({
    title:    z.string().trim().min(1).max(200),
    required: z.boolean().optional(),
  })).min(1),
  is_active: z.boolean().optional(),
});

router.post('/templates', requireRole('manager'), async (req, res, next) => {
  try {
    const b = TemplateSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO checklist_templates (name, items)
       VALUES ($1, $2)
       RETURNING id, name, items, is_active, created_at`,
      [b.name, JSON.stringify(b.items)],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.patch('/templates/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

    const b = TemplateSchema.partial().parse(req.body);
    if (Object.keys(b).length === 0) throw httpError(400, 'No fields to update');

    const sets = [];
    const params = [];
    let i = 1;
    if (b.name !== undefined)      { sets.push(`name = $${i++}`);      params.push(b.name); }
    if (b.items !== undefined)     { sets.push(`items = $${i++}`);     params.push(JSON.stringify(b.items)); }
    if (b.is_active !== undefined) { sets.push(`is_active = $${i++}`); params.push(b.is_active); }
    params.push(id);

    const { rows } = await query(
      `UPDATE checklist_templates SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Template not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// ---- Entries (completions) ----------------------------------------------------

router.get('/entries', async (req, res, next) => {
  try {
    const { date, template_id } = req.query;
    const isManager = ['manager','admin'].includes(req.user.role);
    const conds = [];
    const params = [];
    let i = 1;

    if (!isManager) { conds.push(`e.staff_id = $${i++}`);      params.push(req.user.id); }
    if (date)        { conds.push(`e.shift_date = $${i++}`);   params.push(date); }
    if (template_id) { conds.push(`e.template_id = $${i++}`);  params.push(parseInt(template_id, 10)); }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT e.id, e.template_id, e.shift_date, e.completed_items, e.created_at, e.completed_at,
              t.name AS template_name,
              s.name AS staff_name
         FROM checklist_entries e
         JOIN checklist_templates t ON t.id = e.template_id
         LEFT JOIN staff s ON s.id = e.staff_id
         ${where}
        ORDER BY e.created_at DESC
        LIMIT 200`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const EntrySchema = z.object({
  template_id:     z.number().int().positive(),
  shift_date:      z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  completed_items: z.array(z.object({
    item_index: z.number().int().nonnegative(),
    completed:  z.boolean(),
    note:       z.string().trim().max(300).optional(),
  })),
});

router.post('/entries', async (req, res, next) => {
  try {
    const b = EntrySchema.parse(req.body);

    // Verify template exists.
    const { rows: tpl } = await query(
      `SELECT id FROM checklist_templates WHERE id = $1 AND is_active = TRUE`,
      [b.template_id],
    );
    if (tpl.length === 0) throw httpError(404, 'Template not found');

    const today = new Date().toISOString().split('T')[0];
    const allDone = b.completed_items.every((c) => c.completed);

    const { rows } = await query(
      `INSERT INTO checklist_entries (template_id, staff_id, shift_date, completed_items, completed_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [b.template_id, req.user.id, b.shift_date || today,
       JSON.stringify(b.completed_items),
       allDone ? new Date() : null],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
