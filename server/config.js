import path from 'node:path';

export const PORT = Number(process.env.PORT) || 3000;
export const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
export const MEDIA_DIR = path.join(DATA_DIR, 'media');
export const COVERS_DIR = path.join(MEDIA_DIR, 'covers');
export const AUDIO_DIR = path.join(MEDIA_DIR, 'audio');
export const DB_FILE = path.join(DATA_DIR, 'picapau.sqlite');

export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@picapaucds.com.br').toLowerCase();
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Picapau@2026';
export const ADMIN_NAME = process.env.ADMIN_NAME || 'Administrador PICAPAU';

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';
