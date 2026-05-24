// Notifications log — simulated send for now; the row is the audit trail.

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');

const router = express.Router();
router.use(requireAuth);
router.use(requireRole('manager'));

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT n.id, n.recipient_type, n.recipients, n.message, n.sent_at,
              s.name AS sender_name
         FROM notifications_log n
         LEFT JOIN staff s ON s.id = n.sender_id
        ORDER BY n.sent_at DESC
        LIMIT 200`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const SendSchema = z.object({
  recipient_type: z.enum(['all_staff','role','specific']),
  // For 'specific': array of staff ids. For 'role': role name. For all_staff: ignored.
  recipients:     z.union([z.array(z.number().int().positive()), z.string()]).optional(),
  message:        z.string().trim().min(1).max(2000),
});

router.post('/send', async (req, res, next) => {
  try {
    const b = SendSchema.parse(req.body);
    let recipientsText = null;
    if (b.recipient_type === 'specific') {
      if (!Array.isArray(b.recipients) || b.recipients.length === 0) {
        throw httpError(400, 'recipients must be a non-empty array of staff ids');
      }
      recipientsText = b.recipients.join(',');
    } else if (b.recipient_type === 'role') {
      if (typeof b.recipients !== 'string' || !b.recipients) {
        throw httpError(400, 'recipients must be a role name');
      }
      recipientsText = b.recipients;
    }
    const { rows } = await query(
      `INSERT INTO notifications_log (sender_id, recipient_type, recipients, message)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.user.id, b.recipient_type, recipientsText, b.message],
    );
    // In production, this is where you'd hit Twilio / WhatsApp / etc.
    res.status(201).json({ ...rows[0], simulated: true });
  } catch (err) { next(err); }
});

module.exports = router;
