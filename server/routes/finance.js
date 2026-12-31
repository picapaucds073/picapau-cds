import { Router } from 'express';
import { all, get, run } from '../db.js';
import { HttpError, now, text, toNumber, money, monthKey, assertMonth } from '../http.js';
import { requireAuth, requireAdmin, requireArtist } from '../auth.js';

const router = Router();

function entriesFor(where, params) {
  return all(
    `SELECT r.*, a.title AS album_title, ar.name AS artist_name
       FROM royalty_entries r
       JOIN artists ar ON ar.id = r.artist_id
       LEFT JOIN albums a ON a.id = r.album_id
      WHERE ${where} ORDER BY r.reference_month DESC, r.id DESC`,
    params,
  );
}

function summarize(rows) {
  return rows.reduce(
    (acc, row) => {
      acc.gross = money(acc.gross + Number(row.gross_amount));
      acc.artistTotal = money(acc.artistTotal + Number(row.artist_amount));
      acc.streams += Number(row.streams);
      if (row.status === 'pago') acc.paid = money(acc.paid + Number(row.artist_amount));
      else acc.pending = money(acc.pending + Number(row.artist_amount));
      return acc;
    },
    { gross: 0, artistTotal: 0, streams: 0, paid: 0, pending: 0 },
  );
}

router.get('/royalties', requireAuth, (req, res) => {
  if (req.user.role === 'artist') {
    if (!req.user.artist) return res.json({ entries: [], summary: summarize([]) });
    const rows = entriesFor('r.artist_id = ?', [req.user.artist.id]);
    return res.json({ entries: rows, summary: summarize(rows) });
  }
  const filters = ['1 = 1'];
  const params = [];
  if (req.query.artist_id) {
    filters.push('r.artist_id = ?');
    params.push(Number(req.query.artist_id));
  }
  if (req.query.status) {
    filters.push('r.status = ?');
    params.push(String(req.query.status));
  }
  if (req.query.month) {
    filters.push('r.reference_month = ?');
    params.push(String(req.query.month));
  }
  const rows = entriesFor(filters.join(' AND '), params);
  res.json({ entries: rows, summary: summarize(rows) });
});

router.post('/admin/royalties', requireAdmin, (req, res) => {
  const artistId = Number(req.body?.artist_id);
  const artist = get('SELECT * FROM artists WHERE id = ?', [artistId]);
  if (!artist) throw new HttpError(400, 'Selecione um artista válido.');
  const platform = text(req.body?.platform, { required: true, max: 40, field: 'plataforma' });
  const referenceMonth = assertMonth(text(req.body?.reference_month, { required: true, max: 7, field: 'mês de referência' }));
  const streams = Math.max(0, Math.round(toNumber(req.body?.streams, 0)));
  const gross = Math.max(0, money(toNumber(req.body?.gross_amount, 0)));
  const rateInput = toNumber(req.body?.artist_rate, 0.7);
  const rate = rateInput > 1 ? rateInput / 100 : rateInput;
  if (rate <= 0 || rate > 1) throw new HttpError(400, 'Percentual do artista deve estar entre 1% e 100%.');
  if (gross <= 0 && streams <= 0) throw new HttpError(400, 'Informe receita bruta ou quantidade de streams/execuções.');
  let albumId = null;
  if (req.body?.album_id) {
    const album = get('SELECT * FROM albums WHERE id = ? AND artist_id = ?', [Number(req.body.album_id), artistId]);
    if (!album) throw new HttpError(400, 'O lançamento selecionado não pertence a este artista.');
    albumId = album.id;
  }
  const notes = text(req.body?.notes, { max: 500, field: 'observações' }) || null;
  const artistAmount = money(gross * rate);
  const created = run(
    `INSERT INTO royalty_entries (artist_id, album_id, platform, reference_month, streams, gross_amount, artist_rate, artist_amount, status, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'a_pagar', ?, ?)`,
    [artistId, albumId, platform, referenceMonth, streams, gross, rate, artistAmount, notes, now()],
  );
  const entry = get(
    `SELECT r.*, a.title AS album_title, ar.name AS artist_name FROM royalty_entries r
       JOIN artists ar ON ar.id = r.artist_id LEFT JOIN albums a ON a.id = r.album_id WHERE r.id = ?`,
    [created.id],
  );
  res.status(201).json({ entry });
});

router.patch('/admin/royalties/:id/pay', requireAdmin, (req, res) => {
  const entry = get('SELECT * FROM royalty_entries WHERE id = ?', [Number(req.params.id)]);
  if (!entry) throw new HttpError(404, 'Lançamento de royalties não encontrado.');
  if (entry.status === 'pago') throw new HttpError(409, 'Este repasse já foi marcado como pago.');
  run(`UPDATE royalty_entries SET status = 'pago', paid_at = ? WHERE id = ?`, [now(), entry.id]);
  res.json({ entry: get('SELECT * FROM royalty_entries WHERE id = ?', [entry.id]) });
});

router.delete('/admin/royalties/:id', requireAdmin, (req, res) => {
  const entry = get('SELECT * FROM royalty_entries WHERE id = ?', [Number(req.params.id)]);
  if (!entry) throw new HttpError(404, 'Lançamento de royalties não encontrado.');
  run('DELETE FROM royalty_entries WHERE id = ?', [entry.id]);
  res.json({ ok: true });
});

function monthlySeries(whereSql, params, months = 6) {
  const rows = all(
    `SELECT reference_month AS month,
            COALESCE(SUM(streams), 0) AS streams,
            COALESCE(SUM(gross_amount), 0) AS gross,
            COALESCE(SUM(artist_amount), 0) AS artist_amount
       FROM royalty_entries WHERE ${whereSql}
      GROUP BY reference_month ORDER BY reference_month DESC LIMIT ?`,
    [...params, months],
  );
  return rows.reverse();
}

router.get('/admin/reports', requireAdmin, (_req, res) => {
  const statusRows = all('SELECT status, COUNT(*) AS total FROM albums GROUP BY status');
  const releasesByStatus = { rascunho: 0, em_analise: 0, aprovado: 0, rejeitado: 0 };
  statusRows.forEach((row) => {
    releasesByStatus[row.status] = Number(row.total);
  });
  const countArtists = Number(get('SELECT COUNT(*) AS total FROM artists').total);
  const countActiveArtists = Number(get("SELECT COUNT(*) AS total FROM artists WHERE status = 'ativo'").total);
  const catalog = get(
    `SELECT COUNT(*) AS tracks, COALESCE(SUM(plays), 0) AS streams,
            COALESCE(SUM(CASE WHEN audio IS NOT NULL THEN 1 ELSE 0 END), 0) AS with_audio
       FROM tracks`,
  );
  const royaltyTotals = get(
    `SELECT COALESCE(SUM(gross_amount), 0) AS gross, COALESCE(SUM(artist_amount), 0) AS artist_total,
            COALESCE(SUM(CASE WHEN status = 'pago' THEN artist_amount END), 0) AS paid,
            COALESCE(SUM(CASE WHEN status = 'a_pagar' THEN artist_amount END), 0) AS pending,
            COALESCE(SUM(streams), 0) AS streams
       FROM royalty_entries`,
  );
  const byPlatform = all(
    `SELECT platform, COALESCE(SUM(streams), 0) AS streams, COALESCE(SUM(gross_amount), 0) AS gross,
            COALESCE(SUM(artist_amount), 0) AS artist_amount
       FROM royalty_entries GROUP BY platform ORDER BY gross DESC`,
  );
  const topArtists = all(
    `SELECT ar.id, ar.name, ar.genre,
            (SELECT COALESCE(SUM(t.plays), 0) FROM tracks t WHERE t.artist_id = ar.id) AS streams,
            (SELECT COUNT(*) FROM albums a WHERE a.artist_id = ar.id AND a.status = 'aprovado') AS approved,
            (SELECT COALESCE(SUM(r.artist_amount), 0) FROM royalty_entries r WHERE r.artist_id = ar.id) AS royalties
       FROM artists ar ORDER BY royalties DESC, streams DESC LIMIT 6`,
  );
  const pendingReleases = all(
    `SELECT a.id, a.title, a.type, a.status, a.submitted_at, ar.name AS artist_name
       FROM albums a JOIN artists ar ON ar.id = a.artist_id
      WHERE a.status = 'em_analise' ORDER BY a.submitted_at ASC LIMIT 6`,
  );
  res.json({
    totals: {
      artists: countArtists,
      activeArtists: countActiveArtists,
      releases: Object.values(releasesByStatus).reduce((a, b) => a + b, 0),
      tracks: Number(catalog.tracks),
      streams: Number(catalog.streams),
      royaltyGross: Number(royaltyTotals.gross),
      royaltyArtistTotal: Number(royaltyTotals.artist_total),
      royaltyPaid: Number(royaltyTotals.paid),
      royaltyPending: Number(royaltyTotals.pending),
      royaltyStreams: Number(royaltyTotals.streams),
    },
    releasesByStatus,
    monthly: monthlySeries('1 = 1', []),
    byPlatform: byPlatform.map((row) => ({
      ...row,
      streams: Number(row.streams),
      gross: Number(row.gross),
      artist_amount: Number(row.artist_amount),
    })),
    topArtists: topArtists.map((row) => ({
      ...row,
      streams: Number(row.streams),
      approved: Number(row.approved),
      royalties: Number(row.royalties),
    })),
    pendingReleases,
    generatedAt: now(),
  });
});

router.get('/artist/reports', requireArtist, (req, res) => {
  const artist = req.user.artist;
  const releases = all('SELECT status, COUNT(*) AS total FROM albums WHERE artist_id = ? GROUP BY status', [artist.id]);
  const releasesByStatus = { rascunho: 0, em_analise: 0, aprovado: 0, rejeitado: 0 };
  releases.forEach((row) => {
    releasesByStatus[row.status] = Number(row.total);
  });
  const royaltyTotals = get(
    `SELECT COALESCE(SUM(gross_amount), 0) AS gross, COALESCE(SUM(artist_amount), 0) AS total,
            COALESCE(SUM(CASE WHEN status = 'pago' THEN artist_amount END), 0) AS paid,
            COALESCE(SUM(CASE WHEN status = 'a_pagar' THEN artist_amount END), 0) AS pending,
            COALESCE(SUM(streams), 0) AS streams
       FROM royalty_entries WHERE artist_id = ?`,
    [artist.id],
  );
  const trackTotals = get(
    'SELECT COUNT(*) AS tracks, COALESCE(SUM(plays), 0) AS streams FROM tracks WHERE artist_id = ?',
    [artist.id],
  );
  const topTracks = all(
    `SELECT t.id, t.title, t.plays, t.duration, a.title AS album_title
       FROM tracks t JOIN albums a ON a.id = t.album_id
      WHERE t.artist_id = ? ORDER BY t.plays DESC, t.id ASC LIMIT 8`,
    [artist.id],
  );
  const byPlatform = all(
    `SELECT platform, COALESCE(SUM(streams), 0) AS streams, COALESCE(SUM(artist_amount), 0) AS amount
       FROM royalty_entries WHERE artist_id = ? GROUP BY platform ORDER BY amount DESC`,
    [artist.id],
  );
  res.json({
    releasesByStatus,
    totals: {
      releases: Object.values(releasesByStatus).reduce((a, b) => a + b, 0),
      tracks: Number(trackTotals.tracks),
      streams: Number(trackTotals.streams),
      royaltyGross: Number(royaltyTotals.gross),
      royaltyTotal: Number(royaltyTotals.total),
      royaltyPaid: Number(royaltyTotals.paid),
      royaltyPending: Number(royaltyTotals.pending),
      royaltyStreams: Number(royaltyTotals.streams),
    },
    monthly: monthlySeries('artist_id = ?', [artist.id]),
    byPlatform: byPlatform.map((row) => ({ ...row, streams: Number(row.streams), amount: Number(row.amount) })),
    topTracks,
    generatedAt: now(),
  });
});

router.get('/royalty-options', requireAdmin, (_req, res) => {
  const artists = all("SELECT id, name FROM artists ORDER BY name");
  const albums = all("SELECT id, artist_id, title FROM albums WHERE status = 'aprovado' ORDER BY title");
  res.json({ artists, albums, currentMonth: monthKey() });
});

export default router;
