import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import initSqlJs from 'sql.js';
import { DATA_DIR, MEDIA_DIR, COVERS_DIR, AUDIO_DIR, DB_FILE, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } from './config.js';
import { hashPassword } from './auth.js';

const require = createRequire(import.meta.url);

let db;
let persistTimer = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'artist',
  status TEXT NOT NULL DEFAULT 'ativo',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS artists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  genre TEXT,
  bio TEXT,
  photo TEXT,
  city TEXT,
  status TEXT NOT NULL DEFAULT 'ativo',
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS albums (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  artist_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'single',
  genre TEXT,
  release_date TEXT,
  description TEXT,
  cover TEXT,
  status TEXT NOT NULL DEFAULT 'rascunho',
  review_notes TEXT,
  submitted_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (artist_id) REFERENCES artists(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tracks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  album_id INTEGER NOT NULL,
  artist_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  track_number INTEGER NOT NULL DEFAULT 1,
  duration INTEGER NOT NULL DEFAULT 0,
  audio TEXT,
  explicit INTEGER NOT NULL DEFAULT 0,
  plays INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE CASCADE,
  FOREIGN KEY (artist_id) REFERENCES artists(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS distribution_targets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  album_id INTEGER NOT NULL,
  platform TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aguardando_conexao',
  external_id TEXT,
  url TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS royalty_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  artist_id INTEGER NOT NULL,
  album_id INTEGER,
  platform TEXT NOT NULL,
  reference_month TEXT NOT NULL,
  streams INTEGER NOT NULL DEFAULT 0,
  gross_amount REAL NOT NULL DEFAULT 0,
  artist_rate REAL NOT NULL DEFAULT 0.7,
  artist_amount REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'a_pagar',
  notes TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (artist_id) REFERENCES artists(id) ON DELETE CASCADE,
  FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_albums_artist ON albums(artist_id);
CREATE INDEX IF NOT EXISTS idx_albums_status ON albums(status);
CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album_id);
CREATE INDEX IF NOT EXISTS idx_royalties_artist ON royalty_entries(artist_id);
CREATE INDEX IF NOT EXISTS idx_targets_album ON distribution_targets(album_id);
`;

export async function initDb() {
  for (const dir of [DATA_DIR, MEDIA_DIR, COVERS_DIR, AUDIO_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
  const SQL = await initSqlJs({ locateFile: () => wasmPath });
  const exists = fs.existsSync(DB_FILE);
  db = exists ? new SQL.Database(fs.readFileSync(DB_FILE)) : new SQL.Database();
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  persistNow();
  if (!exists) console.log(`[db] banco criado em ${DB_FILE}`);
  seedAdmin();
}

export function persistNow() {
  if (!db) return;
  const data = db.export();
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, Buffer.from(data));
  fs.renameSync(tmp, DB_FILE);
}

function persist() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      persistNow();
    } catch (err) {
      console.error('[db] falha ao persistir', err);
    }
  }, 25);
}

export function all(sql, params = []) {
  const stmt = db.prepare(sql);
  const rows = [];
  try {
    stmt.bind(params);
    while (stmt.step()) rows.push(stmt.getAsObject());
  } finally {
    stmt.free();
  }
  return rows;
}

export function get(sql, params = []) {
  return all(sql, params)[0];
}

export function run(sql, params = []) {
  db.run(sql, params);
  const meta = db.exec('SELECT last_insert_rowid() AS id, changes() AS changes');
  const values = meta[0]?.values?.[0] || [0, 0];
  persist();
  return { id: Number(values[0]), changes: Number(values[1]) };
}

export function getSetting(key) {
  return get('SELECT value FROM settings WHERE key = ?', [key])?.value;
}

export function setSetting(key, value) {
  run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
}

function seedAdmin() {
  const existing = get('SELECT id FROM users WHERE role = ? LIMIT 1', ['admin']);
  if (existing) return;
  const now = new Date().toISOString();
  run(
    'INSERT INTO users (name, email, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [ADMIN_NAME, ADMIN_EMAIL, hashPassword(ADMIN_PASSWORD), 'admin', 'ativo', now],
  );
  console.log(`[db] administrador inicial criado: ${ADMIN_EMAIL}`);
}
