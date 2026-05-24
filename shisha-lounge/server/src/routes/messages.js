// Manager messages — waiter sends a message to the manager inbox.
//
//   POST /api/messages          — send a message (any authed staff)
//   GET  /api/messages          — manager: all messages
//   PUT  /api/messages/:id/read — manager: mark as read

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');

const router = express.Router();
router.use(requireAuth);

const MessageSchema = z.object({
  message: z.string().trim().min(1).max(1000),
});

router.post('/', async (req, res, next) => {
  try {
    const { message } = MessageSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO manager_messages (sender_id, message)
       VALUES ($1, $2)
       RETURNING id, sender_id, message, created_at, is_read`,
      [req.user.id, message],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.get('/', requireRole('manager'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT m.id, m.message, m.created_at, m.is_read,
              s.name AS sender_name, s.role AS sender_role
         FROM manager_messages m
         LEFT JOIN staff s ON s.id = m.sender_id
        ORDER BY m.created_at DESC
        LIMIT 200`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.put('/:id/read', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `UPDATE manager_messages SET is_read = TRUE WHERE id = $1 RETURNING *`,
      [id],
    );
    if (rows.length === 0) throw httpError(404, 'Message not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
