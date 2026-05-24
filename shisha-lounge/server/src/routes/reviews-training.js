// Performance reviews + training records. Mounted under /api/staff so the
// URL hierarchy reads naturally: /api/staff/:id/reviews etc.

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { docUpload, publicUrlForDoc } = require('../uploads');

const router = express.Router();
router.use(requireAuth);
router.use(requireRole('manager'));

// ---- Reviews ---------------------------------------------------------
router.get('/:id/reviews', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `SELECT r.id, r.review_date, r.rating, r.comments, r.created_at,
              rv.name AS reviewer_name
         FROM performance_reviews r
         LEFT JOIN staff rv ON rv.id = r.reviewer_id
        WHERE r.staff_id = $1
        ORDER BY r.review_date DESC, r.id DESC`,
      [id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const ReviewSchema = z.object({
  review_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  rating:      z.number().int().min(1).max(5),
  comments:    z.string().trim().max(2000).optional(),
});

router.post('/:id/reviews', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = ReviewSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO performance_reviews (staff_id, reviewer_id, review_date, rating, comments)
       VALUES ($1, $2, COALESCE($3, CURRENT_DATE), $4, $5)
       RETURNING *`,
      [id, req.user.id, b.review_date ?? null, b.rating, b.comments ?? null],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

// ---- Training --------------------------------------------------------
router.get('/:id/training', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `SELECT id, training_name, completion_date, expiry_date, certificate_url, notes, created_at
         FROM training_records WHERE staff_id = $1
        ORDER BY completion_date DESC NULLS LAST, id DESC`,
      [id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.post('/:id/training', (req, res, next) => {
  // Optional certificate file as 'certificate'
  docUpload.single('certificate')(req, res, async (err) => {
    try {
      if (err) throw httpError(400, err.message || 'Upload failed');
      const id = parseInt(req.params.id, 10);
      if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
      const schema = z.object({
        training_name:   z.string().trim().min(1).max(200),
        completion_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        expiry_date:     z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        notes:           z.string().trim().max(1000).optional(),
      });
      const b = schema.parse(req.body || {});
      const certUrl = req.file ? publicUrlForDoc(req.file.filename) : null;
      const { rows } = await query(
        `INSERT INTO training_records (staff_id, training_name, completion_date, expiry_date, certificate_url, notes)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [id, b.training_name, b.completion_date || null, b.expiry_date || null, certUrl, b.notes || null],
      );
      res.status(201).json(rows[0]);
    } catch (e) { next(e); }
  });
});

module.exports = router;
