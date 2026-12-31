import crypto from 'node:crypto';
import { getSetting, setSetting, get } from './db.js';
import { IS_PRODUCTION } from './config.js';

const COOKIE_NAME = 'pcu_session';
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 dias

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('scrypt$')) return false;
  const [, salt, hash] = stored.split('$');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function secret() {
  let current = getSetting('session_secret');
  if (!current) {
    current = process.env.SESSION_SECRET || crypto.randomBytes(48).toString('hex');
    setSetting('session_secret', current);
  }
  return current;
}

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

export function signToken(payload) {
  const body = { ...payload, exp: Date.now() + TOKEN_TTL_MS };
  const raw = base64url(JSON.stringify(body));
  const sig = crypto.createHmac('sha256', secret()).update(raw).digest('base64url');
  return `${raw}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [raw, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', secret()).update(raw).digest('base64url');
  const a = Buffer.from(sig || '');
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const body = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (!body.exp || body.exp < Date.now()) return null;
    return body;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function setSessionCookie(req, res, user) {
  const token = signToken({ uid: user.id, role: user.role });
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TOKEN_TTL_MS / 1000}${secure ? '; Secure' : ''}`,
  );
  return token;
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function loadUser(req, _res, next) {
  const cookies = parseCookies(req);
  let token = cookies[COOKIE_NAME];
  const header = req.headers.authorization;
  if (!token && header?.startsWith('Bearer ')) token = header.slice(7);
  const payload = verifyToken(token);
  if (payload) {
    const user = get('SELECT id, name, email, role, status, created_at FROM users WHERE id = ?', [payload.uid]);
    if (user && user.status === 'ativo') {
      user.artist = get('SELECT * FROM artists WHERE user_id = ?', [user.id]) || null;
      req.user = user;
    }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Autenticação necessária. Faça login para continuar.' });
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Autenticação necessária. Faça login para continuar.' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Acesso restrito ao administrador.' });
  next();
}

export function requireArtist(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Autenticação necessária. Faça login para continuar.' });
  if (req.user.role !== 'artist') return res.status(403).json({ error: 'Área exclusiva de artistas.' });
  if (!req.user.artist) return res.status(409).json({ error: 'Perfil de artista não encontrado para esta conta.' });
  next();
}
