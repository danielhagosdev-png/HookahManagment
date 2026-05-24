// File upload helpers — multer-based, separated so multiple routes can reuse.
// Files land under <repo>/uploads/{photos,docs}/ and are served at /uploads/...

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

// Sharp is optional — degrades gracefully if not installed.
let sharp = null;
try { sharp = require('sharp'); } catch { /* no-op */ }

const UPLOADS_ROOT = path.resolve(__dirname, '..', '..', 'uploads');
const PHOTOS_DIR   = path.join(UPLOADS_ROOT, 'photos');
const DOCS_DIR     = path.join(UPLOADS_ROOT, 'docs');

// Make sure the dirs exist on boot.
for (const d of [UPLOADS_ROOT, PHOTOS_DIR, DOCS_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

function randomName(originalName) {
  const ext = path.extname(originalName).toLowerCase().slice(0, 10);
  const id  = crypto.randomBytes(12).toString('hex');
  return `${id}${ext}`;
}

function storageFor(dir) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, dir),
    filename:    (_req, file, cb) => cb(null, randomName(file.originalname)),
  });
}

const IMAGE_MIMES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
]);
const DOC_MIMES = new Set([
  'application/pdf',
  'image/jpeg', 'image/png', 'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const photoUpload = multer({
  storage: storageFor(PHOTOS_DIR),
  limits: { fileSize: 5 * 1024 * 1024 },   // 5 MB
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIMES.has(file.mimetype)) return cb(new Error('Photo must be JPG, PNG, WEBP or GIF.'));
    cb(null, true);
  },
});

const docUpload = multer({
  storage: storageFor(DOCS_DIR),
  limits: { fileSize: 10 * 1024 * 1024 },  // 10 MB
  fileFilter: (_req, file, cb) => {
    if (!DOC_MIMES.has(file.mimetype)) return cb(new Error('Document must be PDF, JPG, PNG, WEBP, or DOC/DOCX.'));
    cb(null, true);
  },
});

function publicUrlForPhoto(filename) { return `/uploads/photos/${filename}`; }
function publicUrlForDoc(filename)   { return `/uploads/docs/${filename}`; }

/**
 * Optimize an uploaded photo with Sharp:
 *   - Resize to max 800px width (preserving aspect ratio).
 *   - Convert to JPEG quality 80.
 *   - Also writes a 100×100 thumbnail with `_thumb` suffix.
 * Returns { optimizedPath, thumbPath, thumbUrl } (thumbPath null if Sharp unavailable).
 */
async function optimizePhoto(filePath, filename) {
  if (!sharp) return { thumbUrl: null };

  try {
    const ext     = path.extname(filename);
    const base    = filename.slice(0, -ext.length);
    const thumbFn = `${base}_thumb.jpg`;
    const thumbPath = path.join(PHOTOS_DIR, thumbFn);

    // Overwrite original with resized + compressed version.
    await sharp(filePath)
      .resize({ width: 800, withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toFile(filePath + '.tmp');

    fs.renameSync(filePath + '.tmp', filePath);

    // Thumbnail.
    await sharp(filePath)
      .resize(100, 100, { fit: 'cover' })
      .jpeg({ quality: 75 })
      .toFile(thumbPath);

    return { thumbUrl: `/uploads/photos/${thumbFn}` };
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[sharp] optimization failed:', err.message);
    return { thumbUrl: null };
  }
}

module.exports = {
  UPLOADS_ROOT, PHOTOS_DIR, DOCS_DIR,
  photoUpload, docUpload,
  publicUrlForPhoto, publicUrlForDoc,
  optimizePhoto,
};
