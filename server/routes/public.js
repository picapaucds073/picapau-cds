import { Router } from 'express';
import { all, get } from '../db.js';
import { HttpError } from '../http.js';
import { providerStatus } from '../integrations/providers.js';

const router = Router();

router.get('/overview', (_req, res) => {
  const catalog = all(
    `SELECT a.id, a.title, a.type, a.genre, a.release_date, a.description, a.cover, a.reviewed_at,
            ar.name AS artist_name, ar.slug AS artist_slug, ar.genre AS artist_genre,
            (SELECT COUNT(*) FROM tracks t WHERE t.album_id = a.id) AS tracks_count,
            (SELECT COALESCE(SUM(t.plays), 0) FROM tracks t WHERE t.album_id = a.id) AS streams
       FROM albums a JOIN artists ar ON ar.id = a.artist_id
      WHERE a.status = 'aprovado' AND ar.status = 'ativo'
      ORDER BY a.reviewed_at DESC, a.id DESC LIMIT 9`,
  ).map((row) => ({ ...row, cover_url: row.cover ? `/media/${row.cover}` : null }));

  const artists = all(
    `SELECT ar.id, ar.name, ar.slug, ar.genre, ar.photo, ar.city,
            (SELECT COUNT(*) FROM albums a WHERE a.artist_id = ar.id AND a.status = 'aprovado') AS releases
       FROM artists ar
      WHERE ar.status = 'ativo' AND EXISTS (SELECT 1 FROM albums a WHERE a.artist_id = ar.id AND a.status = 'aprovado')
      ORDER BY releases DESC, ar.name ASC LIMIT 6`,
  ).map((row) => ({ ...row, photo_url: row.photo ? `/media/${row.photo}` : null }));

  const stats = {
    artists: Number(get("SELECT COUNT(*) AS total FROM artists WHERE status = 'ativo'").total),
    releases: Number(get("SELECT COUNT(*) AS total FROM albums WHERE status = 'aprovado'").total),
    tracks: Number(get('SELECT COUNT(*) AS total FROM tracks').total),
    streams: Number(get('SELECT COALESCE(SUM(plays), 0) AS total FROM tracks').total),
  };

  res.json({ stats, catalog, artists, platforms: providerStatus().map((p) => ({ name: p.name, status: p.status })) });
});

router.get('/releases/:id', (req, res) => {
  const album = get(
    `SELECT a.id, a.title, a.type, a.genre, a.release_date, a.description, a.cover, a.reviewed_at,
            ar.name AS artist_name, ar.slug AS artist_slug, ar.bio AS artist_bio, ar.genre AS artist_genre
       FROM albums a JOIN artists ar ON ar.id = a.artist_id
      WHERE a.id = ? AND a.status = 'aprovado' AND ar.status = 'ativo'`,
    [Number(req.params.id)],
  );
  if (!album) throw new HttpError(404, 'Lançamento não encontrado no catálogo público.');
  const tracks = all(
    `SELECT id, title, track_number, duration, plays FROM tracks WHERE album_id = ? ORDER BY track_number ASC, id ASC`,
    [album.id],
  );
  res.json({ album: { ...album, cover_url: album.cover ? `/media/${album.cover}` : null }, tracks });
});

export default router;
