// Employee photo + document uploads (multer-backed).
//
//   POST /api/staff/:id/photo           multipart 'photo' — set the employee's photo_url
//   POST /api/staff/:id/documents       multipart 'file' + body { doc_type } — add a doc row
//   DELETE /api/staff/:id/documents/:docId
//
// Mounted under /api/staff so the URL hierarchy matches the resource.

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { photoUpload, docUpload, publicUrlForPhoto, publicUrlForDoc, optimizePhoto } = require('../uploads');

const router = express.Router();

router.use(requireAuth);
router.use(requireRole('manager'));   // admin satisfies this implicitly

router.post('/:id/photo', (req, res, next) => {
  photoUpload.single('photo')(req, res, async (err) => {
    try {
      if (err) throw httpError(400, err.message || 'Upload failed');
      if (!req.file) throw httpError(400, 'No photo uploaded');
      const id = parseInt(req.params.id, 10);
      if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

      // Optimize: resize to 800px max, convert to JPEG 80, create 100x100 thumb.
      const { thumbUrl } = await optimizePhoto(req.file.path, req.file.filename);

      const url = publicUrlForPhoto(req.file.filename);
      const { rows } = await query(
        `UPDATE staff SET photo_url = $1 WHERE id = $2 RETURNING id, photo_url`,
        [url, id],
      );
      if (rows.length === 0) throw httpError(404, 'Employee not found');
      res.json({ ...rows[0], thumb_url: thumbUrl });
    } catch (e) { next(e); }
  });
});

router.post('/:id/documents', (req, res, next) => {
  docUpload.single('file')(req, res, async (err) => {
    try {
      if (err) throw httpError(400, err.message || 'Upload failed');
      if (!req.file) throw httpError(400, 'No file uploaded');
      const id = parseInt(req.params.id, 10);
      if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

      // doc_type comes in as a form field
      const docType = z.string().trim().min(1).max(60).parse(req.body.doc_type || 'other');

      const url = publicUrlForDoc(req.file.filename);
      const { rows } = await query(
        `INSERT INTO employee_documents (staff_id, doc_type, file_url, original_name, size_bytes, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, doc_type, file_url, original_name, size_bytes, uploaded_at`,
        [id, docType, url, req.file.originalname, req.file.size, req.user.id],
      );
      res.status(201).json(rows[0]);
    } catch (e) { next(e); }
  });
});

router.delete('/:id/documents/:docId', async (req, res, next) => {
  try {
    const staffId = parseInt(req.params.id, 10);
    const docId   = parseInt(req.params.docId, 10);
    if (!Number.isInteger(staffId) || staffId <= 0) throw httpError(400, 'Invalid id');
    if (!Number.isInteger(docId)   || docId   <= 0) throw httpError(400, 'Invalid id');
    const { rowCount } = await query(
      `DELETE FROM employee_documents WHERE id = $1 AND staff_id = $2`,
      [docId, staffId],
    );
    if (rowCount === 0) throw httpError(404, 'Document not found');
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
