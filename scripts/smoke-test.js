/**
 * Teste de fumaça ponta a ponta da API PICAPAU CDs.
 * SuBE o servidor real com um banco temporário e exercita o fluxo completo:
 * cadastro do artista -> capa/áudio -> submissão -> rejeição -> reaprovação ->
 * aprovação do admin -> catálogo público -> royalties -> relatórios -> permissões.
 *
 * Uso: npm test
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const PORT = 4317;
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = mkdtempSync(path.join(os.tmpdir(), 'picapau-test-'));
const ADMIN_EMAIL = 'admin-teste@picapaucds.local';
const ADMIN_PASSWORD = 'TesteAdmin#2026';

const server = spawn(process.execPath, ['server/index.js'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    PORT: String(PORT),
    DATA_DIR,
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    ADMIN_NAME: 'Admin Teste',
    NODE_ENV: 'test',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d.toString()));
server.stderr.on('data', (d) => (serverLog += d.toString()));

const cleanup = () => {
  try {
    server.kill('SIGKILL');
  } catch {
    /* já encerrado */
  }
  try {
    rmSync(DATA_DIR, { recursive: true, force: true });
  } catch {
    /* nada a limpar */
  }
};

async function waitForServer() {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      /* ainda subindo */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Servidor não respondeu em 15s.\nLog:\n${serverLog}`);
}

function cookieOf(res) {
  const raw = res.headers.getSetCookie?.() || [res.headers.get('set-cookie') || ''];
  const line = raw.find((value) => value.startsWith('pcu_session='));
  return line ? line.split(';')[0] : '';
}

let adminCookie = '';
let artistCookie = '';
let secondArtistCookie = '';

async function call(method, url, { body, cookie, form } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${url}`, { method, headers, body: payload });
  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data, res };
}

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const audioBytes = Buffer.alloc(2048, 7);

function fileForm(fields, fileField, fileBuffer, fileName, mime) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, String(value));
  form.append(fileField, new Blob([fileBuffer], { type: mime }), fileName);
  return form;
}

async function main() {
  await waitForServer();

  /* ---------- 1. cadastro e login do artista ---------- */
  const reg = await call('POST', '/api/auth/register', {
    body: {
      name: 'Artista Teste',
      artist_name: 'MC Teste',
      email: 'artista-teste@picapaucds.local',
      password: 'Senha@2026',
      genre: 'MPB',
    },
  });
  assert.equal(reg.status, 201, `cadastro deveria retornar 201: ${JSON.stringify(reg.data)}`);
  assert.equal(reg.data.user.role, 'artist');
  artistCookie = cookieOf(reg.res);
  assert.match(artistCookie, /^pcu_session=/, 'cadastro deve emitir cookie de sessão');

  const me = await call('GET', '/api/auth/me', { cookie: artistCookie });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, 'artista-teste@picapaucds.local');
  assert.ok(me.data.user.artist?.id, 'conta de artista deve ter registro em artists');

  const login = await call('POST', '/api/auth/login', {
    body: { email: 'artista-teste@picapaucds.local', password: 'Senha@2026' },
  });
  assert.equal(login.status, 200);
  artistCookie = cookieOf(login.res);

  /* ---------- 2. criação do lançamento ---------- */
  const created = await call('POST', '/api/albums', {
    cookie: artistCookie,
    body: {
      title: 'Meu Primeiro Single',
      type: 'single',
      genre: 'MPB',
      release_date: '2026-02-20',
      description: 'Faixa de estreia gravada em estúdio.',
    },
  });
  assert.equal(created.status, 201, `criação de álbum: ${JSON.stringify(created.data)}`);
  const albumId = created.data.album.id;
  assert.equal(created.data.album.status, 'rascunho');

  /* ---------- 3. upload de capa e de áudio ---------- */
  const cover = await call('POST', `/api/albums/${albumId}/cover`, {
    cookie: artistCookie,
    form: fileForm({}, 'cover', png, 'capa.png', 'image/png'),
  });
  assert.equal(cover.status, 200, `upload de capa: ${JSON.stringify(cover.data)}`);
  assert.match(cover.data.album.cover_url, /^\/media\/covers\//);

  const coverRes = await fetch(`${BASE}${cover.data.album.cover_url}`);
  assert.equal(coverRes.status, 200, 'capa enviada deve ser servida em /media');

  const track = await call('POST', `/api/albums/${albumId}/tracks`, {
    cookie: artistCookie,
    form: fileForm({ title: 'Faixa de Estreia', duration: '185', explicit: 'false' }, 'audio', audioBytes, 'faixa.mp3', 'audio/mpeg'),
  });
  assert.equal(track.status, 201, `upload de áudio: ${JSON.stringify(track.data)}`);
  assert.match(track.data.track.audio_url, /^\/media\/audio\//);

  const audioRes = await fetch(`${BASE}${track.data.track.audio_url}`);
  assert.equal(audioRes.status, 200, 'áudio enviado deve ser servido em /media');

  /* ---------- 4. submissão para análise ---------- */
  const submitted = await call('POST', `/api/albums/${albumId}/submit`, { cookie: artistCookie });
  assert.equal(submitted.status, 200);
  assert.equal(submitted.data.album.status, 'em_analise');

  const blockedEdit = await call('PATCH', `/api/albums/${albumId}`, {
    cookie: artistCookie,
    body: { title: 'Alteração bloqueada' },
  });
  assert.equal(blockedEdit.status, 409, 'lançamento em análise não pode ser editado pelo artista');

  /* ---------- 5. acesso do administrador ---------- */
  const adminLogin = await call('POST', '/api/auth/login', {
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  assert.equal(adminLogin.status, 200, `login admin: ${JSON.stringify(adminLogin.data)}`);
  assert.equal(adminLogin.data.user.role, 'admin');
  adminCookie = cookieOf(adminLogin.res);

  const forbidden = await call('GET', '/api/admin/artists', { cookie: artistCookie });
  assert.equal(forbidden.status, 403, 'artista não pode acessar rotas administrativas');

  const anon = await call('GET', '/api/albums');
  assert.equal(anon.status, 401, 'rotas privadas exigem autenticação');

  /* ---------- 6. fila de análise, rejeição e reaprovação ---------- */
  const queue = await call('GET', '/api/admin/releases?status=em_analise', { cookie: adminCookie });
  assert.equal(queue.status, 200);
  assert.ok(queue.data.albums.some((album) => album.id === albumId), 'lançamento deve aparecer na fila de análise');

  const rejectWithoutNotes = await call('POST', `/api/admin/releases/${albumId}/review`, {
    cookie: adminCookie,
    body: { decision: 'rejeitar' },
  });
  assert.equal(rejectWithoutNotes.status, 400, 'rejeição exige parecer');

  const rejected = await call('POST', `/api/admin/releases/${albumId}/review`, {
    cookie: adminCookie,
    body: { decision: 'rejeitar', notes: 'Ajustar a arte da capa.' },
  });
  assert.equal(rejected.status, 200);
  assert.equal(rejected.data.album.status, 'rejeitado');

  const detailAfterReject = await call('GET', `/api/albums/${albumId}`, { cookie: artistCookie });
  assert.equal(detailAfterReject.data.album.review_notes, 'Ajustar a arte da capa.');
  assert.equal(detailAfterReject.data.tracks.length, 1);

  const editAfterReject = await call('PATCH', `/api/albums/${albumId}`, {
    cookie: artistCookie,
    body: { title: 'Meu Primeiro Single (Remaster)' },
  });
  assert.equal(editAfterReject.status, 200, 'lançamento rejeitado volta a ser editável');
  assert.equal(editAfterReject.data.album.status, 'rejeitado');

  const resubmit = await call('POST', `/api/albums/${albumId}/submit`, { cookie: artistCookie });
  assert.equal(resubmit.status, 200);
  assert.equal(resubmit.data.album.status, 'em_analise');

  const approved = await call('POST', `/api/admin/releases/${albumId}/review`, {
    cookie: adminCookie,
    body: { decision: 'aprovar', notes: 'Capa ajustada, lançamento aprovado.' },
  });
  assert.equal(approved.status, 200);
  assert.equal(approved.data.album.status, 'aprovado');

  /* ---------- 7. catálogo público ---------- */
  const overview = await call('GET', '/api/public/overview');
  assert.equal(overview.status, 200);
  assert.ok(overview.data.catalog.some((album) => album.id === albumId), 'aprovado deve aparecer no catálogo público');
  assert.equal(overview.data.platforms.length, 3);
  assert.ok(overview.data.platforms.every((platform) => platform.status === 'nao_configurado' || platform.status === 'aguardando_conexao'));

  const publicDetail = await call('GET', `/api/public/releases/${albumId}`);
  assert.equal(publicDetail.status, 200);
  assert.equal(publicDetail.data.tracks.length, 1);

  const artistList = await call('GET', '/api/albums', { cookie: artistCookie });
  assert.ok(artistList.data.albums.some((album) => album.id === albumId));

  const targets = await call('GET', `/api/albums/${albumId}`, { cookie: artistCookie });
  assert.equal(targets.status, 200);
  assert.ok(targets.data.targets.length >= 3, 'aprovação deve preparar os canais como aguardando_conexao');
  assert.ok(targets.data.targets.every((target) => target.status === 'aguardando_conexao'));

  /* ---------- 8. administração de artistas ---------- */
  const artistsList = await call('GET', '/api/admin/artists', { cookie: adminCookie });
  assert.equal(artistsList.status, 200);
  const mainArtist = artistsList.data.artists.find((artist) => artist.name === 'MC Teste');
  assert.ok(mainArtist?.id, 'artista cadastrado deve aparecer no admin');
  assert.equal(Number(mainArtist.approved), 1);

  const adminCreated = await call('POST', '/api/admin/artists', {
    cookie: adminCookie,
    body: { name: 'Banda Nova', genre: 'Rock', city: 'São Paulo', email: 'banda@picapaucds.local', password: 'Senha@2026' },
  });
  assert.equal(adminCreated.status, 201, `admin cria artista: ${JSON.stringify(adminCreated.data)}`);
  assert.equal(adminCreated.data.access.email, 'banda@picapaucds.local');

  const secondLogin = await call('POST', '/api/auth/login', {
    body: { email: 'banda@picapaucds.local', password: 'Senha@2026' },
  });
  assert.equal(secondLogin.status, 200, 'artista criado pelo admin deve conseguir entrar');
  secondArtistCookie = cookieOf(secondLogin.res);

  const crossAccess = await call('GET', `/api/albums/${albumId}`, { cookie: secondArtistCookie });
  assert.equal(crossAccess.status, 403, 'artista não pode ver lançamento de outro artista');

  const otherArtistRoyalties = await call('GET', '/api/royalties', { cookie: secondArtistCookie });
  assert.equal(otherArtistRoyalties.status, 200, 'outro artista acessa seus próprios royalties');
  assert.equal(otherArtistRoyalties.data.entries.length, 0, 'royalties de um artista não aparecem para outro artista');

  const deactivate = await call('PATCH', `/api/admin/artists/${adminCreated.data.artist.id}`, {
    cookie: adminCookie,
    body: { status: 'inativo' },
  });
  assert.equal(deactivate.status, 200);
  const blockedLogin = await call('POST', '/api/auth/login', {
    body: { email: 'banda@picapaucds.local', password: 'Senha@2026' },
  });
  assert.equal(blockedLogin.status, 403, 'artista desativado não pode entrar');

  /* ---------- 9. royalties ---------- */
  const royaltyCreate = await call('POST', '/api/admin/royalties', {
    cookie: adminCookie,
    body: {
      artist_id: mainArtist.id,
      album_id: albumId,
      platform: 'Spotify',
      reference_month: '2026-02',
      streams: 1000,
      gross_amount: 100,
      artist_rate: 0.7,
    },
  });
  assert.equal(royaltyCreate.status, 201, `registro de royalties: ${JSON.stringify(royaltyCreate.data)}`);
  const royaltyId = royaltyCreate.data.entry.id;
  assert.equal(royaltyCreate.data.entry.artist_amount, 70);
  assert.equal(royaltyCreate.data.entry.status, 'a_pagar');

  const artistRoyalties = await call('GET', '/api/royalties', { cookie: artistCookie });
  assert.equal(artistRoyalties.status, 200);
  assert.equal(artistRoyalties.data.entries.length, 1);
  assert.equal(artistRoyalties.data.summary.pending, 70);
  assert.equal(artistRoyalties.data.summary.paid, 0);

  const pay = await call('PATCH', `/api/admin/royalties/${royaltyId}/pay`, { cookie: adminCookie, body: {} });
  assert.equal(pay.status, 200);

  const afterPay = await call('GET', '/api/royalties', { cookie: artistCookie });
  assert.equal(afterPay.data.summary.paid, 70);
  assert.equal(afterPay.data.summary.pending, 0);

  /* ---------- 10. relatórios ---------- */
  const adminReports = await call('GET', '/api/admin/reports', { cookie: adminCookie });
  assert.equal(adminReports.status, 200);
  assert.equal(adminReports.data.totals.releases, 1);
  assert.equal(adminReports.data.totals.artists, 2);
  assert.equal(adminReports.data.releasesByStatus.aprovado, 1);
  assert.equal(adminReports.data.totals.royaltyPaid, 70);
  assert.ok(adminReports.data.monthly.length >= 1, 'relatório deve ter série mensal');
  assert.ok(adminReports.data.topArtists.length >= 1);

  const artistReports = await call('GET', '/api/artist/reports', { cookie: artistCookie });
  assert.equal(artistReports.status, 200);
  assert.equal(artistReports.data.totals.releases, 1);
  assert.equal(artistReports.data.totals.tracks, 1);
  assert.equal(artistReports.data.totals.royaltyPaid, 70);
  assert.ok(artistReports.data.topTracks.length >= 1);

  const adminRoyaltiesList = await call('GET', '/api/royalties', { cookie: adminCookie });
  assert.equal(adminRoyaltiesList.status, 200, 'admin lista os royalties de todos os artistas');
  assert.equal(adminRoyaltiesList.data.entries.length, 1);
  assert.equal(adminRoyaltiesList.data.summary.paid, 70);

  const artistReportsByAdmin = await call('GET', '/api/artist/reports', { cookie: adminCookie });
  assert.equal(artistReportsByAdmin.status, 403);

  /* ---------- 11. integrações preparadas, sem simulação ---------- */
  const integrations = await call('GET', '/api/admin/integrations', { cookie: adminCookie });
  assert.equal(integrations.status, 200);
  assert.equal(integrations.data.platforms.length, 3);
  assert.ok(integrations.data.platforms.every((platform) => platform.connected === false), 'nenhuma plataforma pode constar conectada');
  assert.ok(integrations.data.platforms.some((platform) => platform.name === 'Spotify'));
  assert.ok(integrations.data.platforms.some((platform) => platform.name === 'Deezer'));
  assert.ok(integrations.data.platforms.some((platform) => platform.name === 'Apple Music'));
  assert.ok(integrations.data.targets.length >= 3);

  /* ---------- 12. perfil do artista e troca de senha ---------- */
  const profile = await call('PATCH', '/api/albums/artist/profile', {
    cookie: artistCookie,
    body: { genre: 'MPB', bio: 'Artista de teste', city: 'Recife' },
  });
  assert.equal(profile.status, 200, `perfil do artista: ${JSON.stringify(profile.data)}`);

  const wrongPassword = await call('POST', '/api/auth/password', {
    cookie: artistCookie,
    body: { current: 'senha-errada', next: 'NovaSenha@2026' },
  });
  assert.equal(wrongPassword.status, 400);
  const changedPassword = await call('POST', '/api/auth/password', {
    cookie: artistCookie,
    body: { current: 'Senha@2026', next: 'NovaSenha@2026' },
  });
  assert.equal(changedPassword.status, 200);
  const relogin = await call('POST', '/api/auth/login', {
    body: { email: 'artista-teste@picapaucds.local', password: 'NovaSenha@2026' },
  });
  assert.equal(relogin.status, 200);

  /* ---------- 13. exclusão de lançamento pelo artista ---------- */
  const draft = await call('POST', '/api/albums', {
    cookie: artistCookie,
    body: { title: 'Rascunho para excluir', type: 'ep' },
  });
  assert.equal(draft.status, 201);
  const removed = await call('DELETE', `/api/albums/${draft.data.album.id}`, { cookie: artistCookie });
  assert.equal(removed.status, 200);

  console.log('SMOKE OK — fluxo completo validado:');
  console.log('  • cadastro/login/senha do artista e sessão por cookie');
  console.log('  • criação de álbum, upload real de capa/áudio e entrega via /media');
  console.log('  • submissão, bloqueio de edição, rejeição com parecer, reenvio e aprovação');
  console.log('  • catálogo público com lançamento aprovado e canais aguardando_conexao');
  console.log('  • admin: artistas (criar/desativar), fila de análise, integrações reais sem conexão simulada');
  console.log('  • royalties: lançamento, cálculo de repasse, pagamento e visão do artista');
  console.log('  • relatórios administrativos e do artista');
  console.log('  • permissões: artista não acessa admin nem lançamento de terceiro; anônimo recebe 401');
}

main()
  .then(() => {
    cleanup();
    process.exit(0);
  })
  .catch((err) => {
    console.error('SMOKE FALHOU:', err?.stack || err);
    console.error('--- log do servidor ---');
    console.error(serverLog.slice(-4000));
    cleanup();
    process.exit(1);
  });
