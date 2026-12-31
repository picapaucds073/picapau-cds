import { Router } from 'express';
import { all, get, run } from '../db.js';
import { HttpError, now, text, toNumber } from '../http.js';
import { requireAuth, requireArtist } from '../auth.js';
import { coverUpload, audioUpload, removeMedia } from '../uploads.js';

const router = Router();

const TYPES = ['single', 'ep', 'album'];
const EDITABLE = ['rascunho', 'rejeitado'];

function albumView(row) {
  return {
    ...row,
    cover_url: row.cover ? `/media/${row.cover}` : null,
  };
}

function albumRows(where, params, order = 'a.updated_at DESC') {
  return all(
    `SELECT a.*, ar.name AS artist_name, ar.slug AS artist_slug,
            (SELECT COUNT(*) FROM tracks t WHERE t.album_id = a.id) AS tracks_count,
            (SELECT COALESCE(SUM(t.plays), 0) FROM tracks t WHERE t.album_id = a.id) AS streams
       FROM albums a JOIN artists ar ON ar.id = a.artist_id
      WHERE ${where} ORDER BY ${order}`,
    params,
  ).map(albumView);
}

function loadAlbum(id) {
  const album = get(
    `SELECT a.*, ar.name AS artist_name, ar.slug AS artist_slug
       FROM albums a JOIN artists ar ON ar.id = a.artist_id WHERE a.id = ?`,
    [Number(id)],
  );
  if (!album) throw new HttpError(404, 'Lançamento não encontrado.');
  return album;
}

function assertAccess(req, album, write = false) {
  if (req.user.role === 'admin') return;
  if (!req.user.artist || album.artist_id !== req.user.artist.id) {
    throw new HttpError(403, 'Você não tem permissão para acessar este lançamento.');
  }
  if (write && !EDITABLE.includes(album.status)) {
    throw new HttpError(409, 'Lançamento em análise ou aprovado não pode ser editado. Aguarde a revisão ou fale com o administrador.');
  }
}

function parseType(value, fallback = 'single') {
  if (value === undefined || value === null || value === '') return fallback;
  if (!TYPES.includes(value)) throw new HttpError(400, 'Tipo de lançamento inválido (use single, ep ou album).');
  return value;
}

function parseDate(value) {
  const clean = text(value, { max: 10, field: 'data de lançamento' });
  if (!clean) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) throw new HttpError(400, 'Data de lançamento deve estar no formato AAAA-MM-DD.');
  return clean;
}

router.get('/', requireAuth, (req, res) => {
  if (req.user.role === 'artist') {
    if (!req.user.artist) return res.json({ albums: [] });
    const status = req.query.status ? String(req.query.status) : null;
    const rows = status
      ? albumRows('a.artist_id = ? AND a.status = ?', [req.user.artist.id, status])
      : albumRows('a.artist_id = ?', [req.user.artist.id]);
    return res.json({ albums: rows });
  }
  const filters = ['1 = 1'];
  const params = [];
  if (req.query.status) {
    filters.push('a.status = ?');
    params.push(String(req.query.status));
  }
  if (req.query.artist_id) {
    filters.push('a.artist_id = ?');
    params.push(Number(req.query.artist_id));
  }
  res.json({ albums: albumRows(filters.join(' AND '), params) });
});

router.post('/', requireAuth, (req, res) => {
  let artistId;
  if (req.user.role === 'admin') {
    artistId = Number(req.body?.artist_id);
    if (!artistId || !get('SELECT id FROM artists WHERE id = ?', [artistId])) {
      throw new HttpError(400, 'Selecione um artista válido.');
    }
  } else {
    if (!req.user.artist) throw new HttpError(409, 'Perfil de artista não encontrado.');
    artistId = req.user.artist.id;
  }
  const title = text(req.body?.title, { required: true, max: 120, field: 'título' });
  const type = parseType(req.body?.type);
  const genre = text(req.body?.genre, { max: 60, field: 'gênero' }) || null;
  const description = text(req.body?.description, { max: 1200, field: 'descrição' }) || null;
  const releaseDate = parseDate(req.body?.release_date);
  const stamp = now();
  const created = run(
    `INSERT INTO albums (artist_id, title, type, genre, release_date, description, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'rascunho', ?, ?)`,
    [artistId, title, type, genre, releaseDate, description, stamp, stamp],
  );
  res.status(201).json({ album: albumView(loadAlbum(created.id)) });
});

router.get('/tracks', requireAuth, (req, res) => {
  const base = `SELECT t.*, al.title AS album_title, al.status AS album_status, ar.name AS artist_name
                  FROM tracks t JOIN albums al ON al.id = t.album_id JOIN artists ar ON ar.id = t.artist_id`;
  const rows =
    req.user.role === 'admin'
      ? all(`${base} ORDER BY ar.name, al.title, t.track_number`)
      : all(`${base} WHERE t.artist_id = ? ORDER BY al.updated_at DESC, t.track_number`, [req.user.artist?.id || 0]);
  res.json({ tracks: rows.map((t) => ({ ...t, audio_url: t.audio ? `/media/${t.audio}` : null })) });
});

router.get('/:id', requireAuth, (req, res) => {
  const album = loadAlbum(req.params.id);
  assertAccess(req, album);
  const tracks = all(
    `SELECT * FROM tracks WHERE album_id = ? ORDER BY track_number ASC, id ASC`,
    [album.id],
  ).map((t) => ({ ...t, audio_url: t.audio ? `/media/${t.audio}` : null }));
  const targets = all('SELECT * FROM distribution_targets WHERE album_id = ?', [album.id]);
  res.json({ album: { ...albumView(album), cover_url: album.cover ? `/media/${album.cover}` : null }, tracks, targets });
});

router.patch('/:id', requireAuth, (req, res) => {
  const album = loadAlbum(req.params.id);
  assertAccess(req, album, true);
  const updates = [];
  const params = [];
  const body = req.body || {};
  if (body.title !== undefined) {
    updates.push('title = ?');
    params.push(text(body.title, { required: true, max: 120, field: 'título' }));
  }
  if (body.type !== undefined) {
    updates.push('type = ?');
    params.push(parseType(body.type, album.type));
  }
  if (body.genre !== undefined) {
    updates.push('genre = ?');
    params.push(text(body.genre, { max: 60, field: 'gênero' }) || null);
  }
  if (body.release_date !== undefined) {
    updates.push('release_date = ?');
    params.push(parseDate(body.release_date));
  }
  if (body.description !== undefined) {
    updates.push('description = ?');
    params.push(text(body.description, { max: 1200, field: 'descrição' }) || null);
  }
  if (!updates.length) throw new HttpError(400, 'Nenhuma alteração enviada.');
  updates.push('updated_at = ?');
  params.push(now(), album.id);
  run(`UPDATE albums SET ${updates.join(', ')} WHERE id = ?`, params);
  res.json({ album: albumView(loadAlbum(album.id)) });
});

router.delete('/:id', requireAuth, (req, res) => {
  const album = loadAlbum(req.params.id);
  assertAccess(req, album, true);
  const tracks = all('SELECT audio FROM tracks WHERE album_id = ?', [album.id]);
  tracks.forEach((t) => removeMedia(t.audio));
  removeMedia(album.cover);
  run('DELETE FROM albums WHERE id = ?', [album.id]);
  res.json({ ok: true });
});

router.post('/:id/cover', requireAuth, (req, res, next) => {
  const album = loadAlbum(req.params.id);
  try {
    assertAccess(req, album, true);
  } catch (err) {
    return next(err);
  }
  coverUpload.single('cover')(req, res, (err) => {
    if (err) return next(err);
    if (!req.file) return next(new HttpError(400, 'Selecione uma imagem de capa (JPG, PNG ou WEBP).'));
    const previous = album.cover;
    const relative = `covers/${req.file.filename}`;
    run('UPDATE albums SET cover = ?, updated_at = ? WHERE id = ?', [relative, now(), album.id]);
    if (previous) removeMedia(previous);
    res.json({ album: albumView(loadAlbum(album.id)) });
  });
});

router.post('/:id/submit', requireAuth, (req, res) => {
  const album = loadAlbum(req.params.id);
  assertAccess(req, album, true);
  const { total, ready } = get(
    'SELECT COUNT(*) AS total, SUM(CASE WHEN audio IS NOT NULL THEN 1 ELSE 0 END) AS ready FROM tracks WHERE album_id = ?',
    [album.id],
  );
  if (!total || !ready) {
    throw new HttpError(400, 'Adicione ao menos uma música com arquivo de áudio antes de enviar para análise.');
  }
  const stamp = now();
  run(
    `UPDATE albums SET status = 'em_analise', review_notes = NULL, submitted_at = ?, reviewed_at = NULL, updated_at = ? WHERE id = ?`,
    [stamp, stamp, album.id],
  );
  res.json({ album: albumView(loadAlbum(album.id)) });
});

router.post('/:id/tracks', requireAuth, (req, res, next) => {
  const album = loadAlbum(req.params.id);
  try {
    assertAccess(req, album, true);
  } catch (err) {
    return next(err);
  }
  audioUpload.single('audio')(req, res, (err) => {
    if (err) return next(err);
    try {
      if (!req.file) throw new HttpError(400, 'Selecione um arquivo de áudio para a música.');
      const title = text(req.body?.title || req.file.originalname.replace(/\.[^.]+$/, ''), {
        required: true,
        max: 140,
        field: 'título da música',
      });
      const duration = Math.max(0, Math.min(36000, Math.round(toNumber(req.body?.duration, 0))));
      const explicit = String(req.body?.explicit) === 'true' || String(req.body?.explicit) === '1' ? 1 : 0;
      let trackNumber = Math.round(toNumber(req.body?.track_number, 0));
      if (!trackNumber || trackNumber < 1) {
        const maxRow = get('SELECT COALESCE(MAX(track_number), 0) AS max FROM tracks WHERE album_id = ?', [album.id]);
        trackNumber = Number(maxRow.max) + 1;
      }
      const created = run(
        `INSERT INTO tracks (album_id, artist_id, title, track_number, duration, audio, explicit, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [album.id, album.artist_id, title, trackNumber, duration, `audio/${req.file.filename}`, explicit, now()],
      );
      run('UPDATE albums SET updated_at = ? WHERE id = ?', [now(), album.id]);
      const track = get('SELECT * FROM tracks WHERE id = ?', [created.id]);
      res.status(201).json({ track: { ...track, audio_url: `/media/${track.audio}` } });
    } catch (error) {
      if (req.file) removeMedia(`audio/${req.file.filename}`);
      next(error);
    }
  });
});

router.patch('/tracks/:trackId', requireAuth, (req, res) => {
  const track = get('SELECT * FROM tracks WHERE id = ?', [Number(req.params.trackId)]);
  if (!track) throw new HttpError(404, 'Música não encontrada.');
  const album = loadAlbum(track.album_id);
  assertAccess(req, album, true);
  const updates = [];
  const params = [];
  if (req.body?.title !== undefined) {
    updates.push('title = ?');
    params.push(text(req.body.title, { required: true, max: 140, field: 'título da música' }));
  }
  if (req.body?.track_number !== undefined) {
    updates.push('track_number = ?');
    params.push(Math.max(1, Math.round(toNumber(req.body.track_number, track.track_number))));
  }
  if (req.body?.explicit !== undefined) {
    updates.push('explicit = ?');
    params.push(req.body.explicit ? 1 : 0);
  }
  if (!updates.length) throw new HttpError(400, 'Nenhuma alteração enviada.');
  params.push(track.id);
  run(`UPDATE tracks SET ${updates.join(', ')} WHERE id = ?`, params);
  run('UPDATE albums SET updated_at = ? WHERE id = ?', [now(), album.id]);
  res.json({ track: get('SELECT * FROM tracks WHERE id = ?', [track.id]) });
});

router.delete('/tracks/:trackId', requireAuth, (req, res) => {
  const track = get('SELECT * FROM tracks WHERE id = ?', [Number(req.params.trackId)]);
  if (!track) throw new HttpError(404, 'Música não encontrada.');
  const album = loadAlbum(track.album_id);
  assertAccess(req, album, true);
  run('DELETE FROM tracks WHERE id = ?', [track.id]);
  removeMedia(track.audio);
  res.json({ ok: true });
});

/* ---------- Perfil e painel do artista ---------- */

router.get('/artist/dashboard', requireArtist, (req, res) => {
  const artist = req.user.artist;
  const statusRows = all('SELECT status, COUNT(*) AS total FROM albums WHERE artist_id = ? GROUP BY status', [artist.id]);
  const statusCounts = { rascunho: 0, em_analise: 0, aprovado: 0, rejeitado: 0 };
  statusRows.forEach((row) => {
    statusCounts[row.status] = Number(row.total);
  });
  const trackTotals = get(
    'SELECT COUNT(*) AS tracks, COALESCE(SUM(plays), 0) AS streams FROM tracks WHERE artist_id = ?',
    [artist.id],
  );
  const royalties = get(
    `SELECT COALESCE(SUM(gross_amount), 0) AS gross, COALESCE(SUM(artist_amount), 0) AS total,
            COALESCE(SUM(CASE WHEN status = 'a_pagar' THEN artist_amount END), 0) AS pending
       FROM royalty_entries WHERE artist_id = ?`,
    [artist.id],
  );
  const recentAlbums = albumRows('a.artist_id = ?', [artist.id], 'a.updated_at DESC').slice(0, 5);
  const recentRoyalties = all(
    `SELECT r.*, a.title AS album_title FROM royalty_entries r
       LEFT JOIN albums a ON a.id = r.album_id
      WHERE r.artist_id = ? ORDER BY r.reference_month DESC, r.id DESC LIMIT 5`,
    [artist.id],
  );
  const monthly = all(
    `SELECT reference_month AS month, COALESCE(SUM(streams), 0) AS streams, COALESCE(SUM(artist_amount), 0) AS amount
       FROM royalty_entries WHERE artist_id = ? GROUP BY reference_month ORDER BY reference_month DESC LIMIT 6`,
    [artist.id],
  ).reverse();
  res.json({
    artist: { ...artist, photo_url: artist.photo ? `/media/${artist.photo}` : null },
    statusCounts,
    totals: {
      tracks: Number(trackTotals.tracks),
      streams: Number(trackTotals.streams),
      royaltiesTotal: Number(royalties.total),
      royaltiesPending: Number(royalties.pending),
      releases: Object.values(statusCounts).reduce((a, b) => a + b, 0),
    },
    recentAlbums,
    recentRoyalties,
    monthly,
  });
});

router.get('/artist/profile', requireArtist, (req, res) => {
  res.json({ artist: { ...req.user.artist, photo_url: req.user.artist.photo ? `/media/${req.user.artist.photo}` : null } });
});

router.patch('/artist/profile', requireArtist, (req, res, next) => {
  coverUpload.single('photo')(req, res, (err) => {
    if (err) return next(err);
    try {
      const artist = req.user.artist;
      const updates = [];
      const params = [];
      const body = req.body || {};
      if (body.name !== undefined) {
        updates.push('name = ?');
        params.push(text(body.name, { required: true, max: 90, field: 'nome artístico' }));
      }
      if (body.genre !== undefined) {
        updates.push('genre = ?');
        params.push(text(body.genre, { max: 60, field: 'gênero' }) || null);
      }
      if (body.bio !== undefined) {
        updates.push('bio = ?');
        params.push(text(body.bio, { max: 1500, field: 'biografia' }) || null);
      }
      if (body.city !== undefined) {
        updates.push('city = ?');
        params.push(text(body.city, { max: 90, field: 'cidade' }) || null);
      }
      let previousPhoto = null;
      if (req.file) {
        previousPhoto = artist.photo;
        updates.push('photo = ?');
        params.push(`covers/${req.file.filename}`);
      }
      if (updates.length) {
        params.push(artist.id);
        run(`UPDATE artists SET ${updates.join(', ')} WHERE id = ?`, params);
        if (previousPhoto) removeMedia(previousPhoto);
      }
      const updated = get('SELECT * FROM artists WHERE id = ?', [artist.id]);
      res.json({ artist: { ...updated, photo_url: updated.photo ? `/media/${updated.photo}` : null } });
    } catch (error) {
      if (req.file) removeMedia(`covers/${req.file.filename}`);
      next(error);
    }
  });
});

export default router;
