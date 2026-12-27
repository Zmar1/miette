/* Envoi d'images : stockage en mémoire, vérification du contenu réel (signature du fichier),
   puis écriture sous un nom aléatoire dans data/uploads. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const multer = require('multer');
const { UPLOAD_DIR } = require('./db');
const { HttpError } = require('./auth');

const MAX_SIZE = 8 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_SIZE, files: 12 } });

function detectImage(buffer) {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  if (buffer.subarray(0, 6).toString('ascii') === 'GIF87a' || buffer.subarray(0, 6).toString('ascii') === 'GIF89a') return 'gif';
  return null;
}

function saveImage(file) {
  const ext = detectImage(file.buffer);
  if (!ext) throw new HttpError(400, `« ${file.originalname} » n'est pas une image valide (JPG, PNG, WebP ou GIF).`);
  const name = `${Date.now().toString(36)}-${crypto.randomBytes(9).toString('base64url')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), file.buffer);
  return name;
}

function deleteImage(name) {
  if (!name || name.includes('/') || name.includes('\\')) return;
  fs.rm(path.join(UPLOAD_DIR, name), { force: true }, () => {});
}

/* Transforme les erreurs Multer en messages lisibles. */
const handle = middleware => (req, res, next) => middleware(req, res, error => {
  if (!error) return next();
  if (error.code === 'LIMIT_FILE_SIZE') return next(new HttpError(413, 'Image trop lourde (8 Mo maximum).'));
  if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') return next(new HttpError(400, 'Trop de fichiers envoyés en une fois (12 maximum).'));
  next(error);
});

module.exports = { uploadMany: handle(upload.array('photos', 12)), uploadOne: handle(upload.single('photo')), saveImage, deleteImage };
