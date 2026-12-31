import { Router } from 'express';
import { all, get, run } from '../db.js';
import { HttpError, now, text, isValidEmail } from '../http.js';
import {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
} from '../auth.js';
import { slugify } from '../http.js';

const router = Router();

function uniqueSlug(base) {
  const root = slugify(base) || 'artista';
  let candidate = root;
  let i = 1;
  while (get('SELECT id FROM artists WHERE slug = ?', [candidate])) {
    candidate = `${root}-${++i}`;
  }
  return candidate;
}

router.post('/register', (req, res) => {
  const name = text(req.body?.name, { required: true, max: 90, field: 'nome' });
  const email = text(req.body?.email, { required: true, max: 160, field: 'e-mail' }).toLowerCase();
  const password = text(req.body?.password, { required: true, min: 6, max: 100, field: 'senha' });
  const artistName = text(req.body?.artist_name || name, { required: true, max: 90, field: 'nome artístico' });
  const genre = text(req.body?.genre, { max: 60, field: 'gênero musical' });

  if (!isValidEmail(email)) throw new HttpError(400, 'Informe um e-mail válido.');
  if (get('SELECT id FROM users WHERE email = ?', [email])) {
    throw new HttpError(409, 'Este e-mail já está cadastrado. Faça login para continuar.');
  }

  const createdAt = now();
  const user = run(
    'INSERT INTO users (name, email, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [name, email, hashPassword(password), 'artist', 'ativo', createdAt],
  );
  const artist = run(
    'INSERT INTO artists (user_id, name, slug, genre, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, artistName, uniqueSlug(artistName), genre || null, 'ativo', createdAt],
  );

  const sessionUser = { id: user.id, name, email, role: 'artist' };
  setSessionCookie(req, res, sessionUser);
  res.status(201).json({
    user: { id: user.id, name, email, role: 'artist', artist: { id: artist.id, name: artistName, genre } },
  });
});

router.post('/login', (req, res) => {
  const email = text(req.body?.email, { required: true, max: 160, field: 'e-mail' }).toLowerCase();
  const password = text(req.body?.password, { required: true, field: 'senha' });
  const user = get('SELECT * FROM users WHERE email = ?', [email]);
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new HttpError(401, 'E-mail ou senha incorretos.');
  }
  if (user.status !== 'ativo') {
    throw new HttpError(403, 'Conta desativada. Fale com o administrador da plataforma.');
  }
  setSessionCookie(req, res, user);
  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      artist: get('SELECT * FROM artists WHERE user_id = ?', [user.id]) || null,
    },
  });
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  if (!req.user) return res.json({ user: null });
  const { id, name, email, role, artist } = req.user;
  res.json({ user: { id, name, email, role, artist: artist || null } });
});

router.post('/password', requireAuth, (req, res) => {
  const current = text(req.body?.current, { required: true, field: 'senha atual' });
  const next = text(req.body?.next, { required: true, min: 6, max: 100, field: 'nova senha' });
  const user = get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!verifyPassword(current, user.password_hash)) throw new HttpError(400, 'Senha atual incorreta.');
  run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(next), user.id]);
  res.json({ ok: true });
});

router.get('/artists-publicos', (_req, res) => {
  const artists = all(
    `SELECT ar.id, ar.name, ar.slug, ar.genre, ar.photo, ar.status,
            (SELECT COUNT(*) FROM albums a WHERE a.artist_id = ar.id AND a.status = 'aprovado') AS releases
     FROM artists ar WHERE ar.status = 'ativo' ORDER BY ar.name LIMIT 12`,
  );
  res.json({ artists });
});

export default router;
