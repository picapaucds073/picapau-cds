import multer from 'multer';
import crypto from 'node:crypto';
import path from 'node:path';
import { COVERS_DIR, AUDIO_DIR } from './config.js';
import { HttpError } from './http.js';

const IMAGE_TYPES = { 'image/jpeg': '.jpg', 'image/pjpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const AUDIO_EXT = new Set(['.mp3', '.wav', '.m4a', '.ogg', '.flac', '.aac', '.opus', '.mp4', '.webm']);

const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_AUDIO = 60 * 1024 * 1024;

function randomName(ext) {
  return `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
}

const coverStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, COVERS_DIR),
  filename: (_req, file, cb) => cb(null, randomName(IMAGE_TYPES[file.mimetype] || '.jpg')),
});

const audioStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, AUDIO_DIR),
  filename: (_req, _file, cb) => cb(null, randomName(path.extname(_file.originalname || '.mp3').toLowerCase() || '.mp3')),
});

function coverFilter(_req, file, cb) {
  if (!IMAGE_TYPES[file.mimetype]) {
    return cb(new HttpError(400, 'Formato de capa inválido. Envie uma imagem JPG, PNG ou WEBP.'));
  }
  cb(null, true);
}

function audioFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const looksAudio = (file.mimetype || '').startsWith('audio/') || ['application/octet-stream', 'video/mp4', 'video/webm'].includes(file.mimetype);
  if (!AUDIO_EXT.has(ext) || !looksAudio) {
    return cb(new HttpError(400, 'Formato de áudio inválido. Envie MP3, WAV, M4A, OGG, FLAC ou AAC.'));
  }
  cb(null, true);
}

export const coverUpload = multer({
  storage: coverStorage,
  limits: { fileSize: MAX_IMAGE, files: 1 },
  fileFilter: coverFilter,
});

export const audioUpload = multer({
  storage: audioStorage,
  limits: { fileSize: MAX_AUDIO, files: 1 },
  fileFilter: audioFilter,
});

export function mediaUrl(relativePath) {
  return relativePath ? `/media/${relativePath}` : null;
}

export function removeMedia(relativePath) {
  if (!relativePath) return;
  const safe = path.basename(relativePath);
  const dir = relativePath.startsWith('audio/') ? AUDIO_DIR : COVERS_DIR;
  try {
    require('node:fs').unlinkSync(path.join(dir, safe));
  } catch {
    /* arquivo já removido */
  }
}
