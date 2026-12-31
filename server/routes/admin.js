import { Router } from 'express';
import { all, get, run } from '../db.js';
import { HttpError, now, text, isValidEmail, slugify } from '../http.js';
import { requireAdmin, hashPassword } from '../auth.js';
import { providerStatus, PLATFORMS } from '../integrations/providers.js';
import { removeMedia } from '../uploads.js';

const router = Router();
router.use(requireAdmin);

function uniqueSlug(base) {
  const root = slugify(base) || 'artista';
  let candidate = root;
  let i = 1;
  while (get('SELECT id FROM artists WHERE slug = ?', [candidate])) candidate = `${root}-${++i}`;
  return candidate;
}

function artistView(row) {
  return { ...row, photo_url: row.photo ? `/media/${row.photo}` : null };
}

router.get('/artists', (_req, res) => {
  const artists = all(
    `SELECT ar.*, u.email AS user_email, u.status AS user_status, u.name AS user_name,
            (SELECT COUNT(*) FROM albums a WHERE a.artist_id = ar.id) AS releases,
            (SELECT COUNT(*) FROM albums a WHERE a.artist_id = ar.id AND a.status = 'aprovado') AS approved,
            (SELECT COUNT(*) FROM albums a WHERE a.artist_id = ar.id AND a.status = 'em_analise') AS pending,
            (SELECT COALESCE(SUM(t.plays), 0) FROM tracks t WHERE t.artist_id = ar.id) AS streams,
            (SELECT COALESCE(SUM(r.artist_amount), 0) FROM royalty_entries r WHERE r.artist_id = ar.id) AS royalties
       FROM artists ar LEFT JOIN users u ON u.id = ar.user_id
      ORDER BY ar.created_at DESC`,
  ).map(artistView);
  res.json({ artists });
});

router.post('/artists', (req, res) => {
  const name = text(req.body?.name, { required: true, max: 90, field: 'nome do artista' });
  const genre = text(req.body?.genre, { max: 60, field: 'gênero musical' }) || null;
  const bio = text(req.body?.bio, { max: 1500, field: 'biografia' }) || null;
  const city = text(req.body?.city, { max: 90, field: 'cidade' }) || null;
  const email = text(req.body?.email, { max: 160, field: 'e-mail' }).toLowerCase();
  const password = text(req.body?.password, { max: 100, field: 'senha' });

  let userId = null;
  if (email) {
    if (!isValidEmail(email)) throw new HttpError(400, 'Informe um e-mail válido para o acesso do artista.');
    if (get('SELECT id FROM users WHERE email = ?', [email])) throw new HttpError(409, 'Já existe uma conta com este e-mail.');
    if (password && password.length < 6) throw new HttpError(400, 'A senha deve ter no mínimo 6 caracteres.');
    userId = run(
      'INSERT INTO users (name, email, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [name, email, hashPassword(password || 'Picapau@2026'), 'artist', 'ativo', now()],
    ).id;
  }
  const created = run(
    'INSERT INTO artists (user_id, name, slug, genre, bio, city, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [userId, name, uniqueSlug(name), genre, bio, city, 'ativo', now()],
  );
  res.status(201).json({
    artist: artistView(get('SELECT * FROM artists WHERE id = ?', [created.id])),
    access: userId ? { email, created: true } : null,
  });
});

router.patch('/artists/:id', (req, res) => {
  const artist = get('SELECT * FROM artists WHERE id = ?', [Number(req.params.id)]);
  if (!artist) throw new HttpError(404, 'Artista não encontrado.');
  const updates = [];
  const params = [];
  const body = req.body || {};
  if (body.name !== undefined) {
    updates.push('name = ?');
    params.push(text(body.name, { required: true, max: 90, field: 'nome do artista' }));
  }
  if (body.genre !== undefined) {
    updates.push('genre = ?');
    params.push(text(body.genre, { max: 60, field: 'gênero musical' }) || null);
  }
  if (body.bio !== undefined) {
    updates.push('bio = ?');
    params.push(text(body.bio, { max: 1500, field: 'biografia' }) || null);
  }
  if (body.city !== undefined) {
    updates.push('city = ?');
    params.push(text(body.city, { max: 90, field: 'cidade' }) || null);
  }
  if (body.status !== undefined) {
    const status = ['ativo', 'inativo'].includes(body.status) ? body.status : null;
    if (!status) throw new HttpError(400, 'Status inválido. Use ativo ou inativo.');
    updates.push('status = ?');
    params.push(status);
    if (artist.user_id) {
      run('UPDATE users SET status = ? WHERE id = ?', [status === 'ativo' ? 'ativo' : 'inativo', artist.user_id]);
    }
  }
  if (!updates.length) throw new HttpError(400, 'Nenhuma alteração enviada.');
  params.push(artist.id);
  run(`UPDATE artists SET ${updates.join(', ')} WHERE id = ?`, params);
  res.json({ artist: artistView(get('SELECT * FROM artists WHERE id = ?', [artist.id])) });
});

router.delete('/artists/:id', (req, res) => {
  const artist = get('SELECT * FROM artists WHERE id = ?', [Number(req.params.id)]);
  if (!artist) throw new HttpError(404, 'Artista não encontrado.');
  const covers = all('SELECT cover FROM albums WHERE artist_id = ?', [artist.id]);
  const audio = all('SELECT audio FROM tracks WHERE artist_id = ?', [artist.id]);
  run('DELETE FROM artists WHERE id = ?', [artist.id]);
  if (artist.user_id) run('DELETE FROM users WHERE id = ? AND role = ?', [artist.user_id, 'artist']);
  covers.forEach((c) => removeMedia(c.cover));
  audio.forEach((a) => removeMedia(a.audio));
  if (artist.photo) removeMedia(artist.photo);
  res.json({ ok: true });
});

router.get('/releases', (req, res) => {
  const filters = ['1 = 1'];
  const params = [];
  if (req.query.status) {
    filters.push('a.status = ?');
    params.push(String(req.query.status));
  }
  const albums = all(
    `SELECT a.*, ar.name AS artist_name, ar.slug AS artist_slug,
            (SELECT COUNT(*) FROM tracks t WHERE t.album_id = a.id) AS tracks_count,
            (SELECT COALESCE(SUM(t.plays), 0) FROM tracks t WHERE t.album_id = a.id) AS streams
       FROM albums a JOIN artists ar ON ar.id = a.artist_id
      WHERE ${filters.join(' AND ')}
      ORDER BY CASE a.status WHEN 'em_analise' THEN 0 ELSE 1 END, a.submitted_at DESC, a.updated_at DESC`,
    params,
  ).map((row) => ({ ...row, cover_url: row.cover ? `/media/${row.cover}` : null }));
  res.json({ albums });
});

router.post('/releases/:id/review', (req, res) => {
  const album = get(
    `SELECT a.*, ar.name AS artist_name FROM albums a JOIN artists ar ON ar.id = a.artist_id WHERE a.id = ?`,
    [Number(req.params.id)],
  );
  if (!album) throw new HttpError(404, 'Lançamento não encontrado.');
  const decision = String(req.body?.decision || '').toLowerCase();
  if (!['aprovar', 'rejeitar'].includes(decision)) {
    throw new HttpError(400, 'Decisão inválida. Use aprovar ou rejeitar.');
  }
  const notes = text(req.body?.notes, { max: 1000, field: 'parecer' }) || null;
  if (decision === 'rejeitar' && !notes) {
    throw new HttpError(400, 'Informe o motivo da rejeição para orientar o artista.');
  }
  if (decision === 'aprovar' && album.status === 'rascunho') {
    const { total, ready } = get(
      'SELECT COUNT(*) AS total, SUM(CASE WHEN audio IS NOT NULL THEN 1 ELSE 0 END) AS ready FROM tracks WHERE album_id = ?',
      [album.id],
    );
    if (!total || !ready) throw new HttpError(400, 'Não é possível aprovar um lançamento sem músicas com áudio.');
  }
  const status = decision === 'aprovar' ? 'aprovado' : 'rejeitado';
  const stamp = now();
  run(
    `UPDATE albums SET status = ?, review_notes = ?, reviewed_at = ?, reviewed_by = ?, updated_at = ? WHERE id = ?`,
    [status, notes, stamp, req.user.name, stamp, album.id],
  );
  if (status === 'aprovado') {
    const existing = all('SELECT platform FROM distribution_targets WHERE album_id = ?', [album.id]);
    const known = new Set(existing.map((row) => row.platform));
    for (const platform of PLATFORMS) {
      if (!known.has(platform.key)) {
        run(
          'INSERT INTO distribution_targets (album_id, platform, status, created_at) VALUES (?, ?, ?, ?)',
          [album.id, platform.key, 'aguardando_conexao', stamp],
        );
      }
    }
  }
  res.json({
    album: { ...album, status, review_notes: notes, reviewed_at: stamp, reviewed_by: req.user.name },
  });
});

router.get('/integrations', (_req, res) => {
  const targets = all(
    `SELECT d.platform, d.status, COUNT(*) AS total
       FROM distribution_targets d GROUP BY d.platform, d.status`,
  );
  res.json({ platforms: providerStatus(), targets });
});

export default router;
