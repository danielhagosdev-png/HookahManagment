// Lounge & Receipt settings routes.
//
//   GET  /api/settings              — public: returns all lounge_settings as {key:value}
//   PUT  /api/settings/:key         — manager only: update a lounge setting
//   GET  /api/settings/receipt      — manager only: all receipt_settings as {key:value}
//   PUT  /api/settings/receipt/:key — manager only: update a receipt setting

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');
const cache = require('../utils/cache');

const router = express.Router();

async function settingsToObject(table) {
  const { rows } = await query(`SELECT key, value FROM ${table} ORDER BY key ASC`);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// Public: Wi-Fi + lounge name are used on the login screen with no auth.
router.get('/', async (_req, res, next) => {
  try {
    const cached = cache.get('settings');
    if (cached) { res.json(cached); return; }
    const data = await settingsToObject('lounge_settings');
    cache.set('settings', data, 60);
    res.json(data);
  } catch (err) { next(err); }
});

const ValueSchema = z.object({ value: z.string().trim().max(1000) });

router.put('/:key', requireAuth, requireRole('manager'), async (req, res, next) => {
  try {
    const { key } = req.params;
    if (!/^[a-z0-9_]{1,80}$/.test(key)) throw httpError(400, 'Invalid key');
    const { value } = ValueSchema.parse(req.body);

    // Get old value for audit
    const { rows: old } = await query(`SELECT value FROM lounge_settings WHERE key = $1`, [key]);

    const { rows } = await query(
      `INSERT INTO lounge_settings (key, value)
       VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
       RETURNING key, value`,
      [key, value],
    );

    await logAudit(query, {
      employeeId: req.user.id,
      action: 'UPDATE',
      tableName: 'lounge_settings',
      recordId: null,
      oldValues: old.length ? { [key]: old[0].value } : null,
      newValues: { [key]: value },
    });

    cache.del('settings'); cache.del('public_wifi');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.get('/receipt', requireAuth, requireRole('manager'), async (_req, res, next) => {
  try {
    res.json(await settingsToObject('receipt_settings'));
  } catch (err) { next(err); }
});

router.put('/receipt/:key', requireAuth, requireRole('manager'), async (req, res, next) => {
  try {
    const { key } = req.params;
    if (!/^[a-z0-9_]{1,80}$/.test(key)) throw httpError(400, 'Invalid key');
    const { value } = ValueSchema.parse(req.body);

    const { rows } = await query(
      `INSERT INTO receipt_settings (key, value)
       VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
       RETURNING key, value`,
      [key, value],
    );
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
