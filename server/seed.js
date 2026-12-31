/**
 * Carga inicial de demonstração.
 *
 * Só roda quando o banco ainda não tem artistas, para que a página inicial e os
 * painéis nunca fiquem vazios na primeira execução. As contas criadas aqui são
 * contas reais de artistas (com senha criptografada), e todo o conteúdo é
 * gravado nas mesmas tabelas usadas pela aplicação — nada é simulado em tela.
 *
 * Desative com SEED_DEMO=0 se preferir começar com o banco vazio.
 */
import fs from 'node:fs';
import path from 'node:path';
import { all, get, run, getSetting, setSetting } from './db.js';
import { hashPassword } from './auth.js';
import { slugify, now, monthKey, money } from './http.js';
import { COVERS_DIR, AUDIO_DIR } from './config.js';

export const DEMO_PASSWORD = 'Demo@2026';

const DEMO_ARTISTS = [
  {
    name: 'Luna Reis',
    email: 'luna@picapaucds.com.br',
    genre: 'MPB',
    city: 'Recife',
    bio: 'Cantora e compositora pernambucana que mistura MPB, brega e ritmos nordestinos em arranjos contemporâneos.',
    color: '#e11d2e',
  },
  {
    name: 'MC Kaique',
    email: 'kaique@picapaucds.com.br',
    genre: 'Funk',
    city: 'São Paulo',
    bio: 'MC da zona leste de São Paulo, com letras sobre a quebrada, festas e superação.',
    color: '#f59e0b',
  },
  {
    name: 'Banda Cordilheira',
    email: 'cordilheira@picapaucds.com.br',
    genre: 'Rock alternativo',
    city: 'Belo Horizonte',
    bio: 'Quarteto mineiro de rock alternativo com guitarras sujas e refrões que ficam na cabeça.',
    color: '#3b82f6',
  },
];

const DEMO_ALBUMS = [
  {
    artist: 'Luna Reis',
    title: 'Maré de Abril',
    type: 'album',
    genre: 'MPB',
    release_date: '2026-04-11',
    description: 'Primeiro álbum de estúdio de Luna Reis, gravado entre Recife e Olinda, com quatro faixas autorais.',
    status: 'aprovado',
    tracks: [
      { title: 'Maré de Abril', freq: 392, duration: 3.2 },
      { title: 'Vento do Portão', freq: 440, duration: 2.8 },
      { title: 'Sal e Canela', freq: 349, duration: 3.0 },
      { title: 'Recife é Longe', freq: 494, duration: 3.4 },
    ],
  },
  {
    artist: 'Luna Reis',
    title: 'Saudade Elétrica',
    type: 'single',
    genre: 'MPB',
    release_date: '2026-08-22',
    description: 'Single que antecipa a nova fase da artista, com sintetizadores e violão de nylon.',
    status: 'aprovado',
    tracks: [{ title: 'Saudade Elétrica', freq: 523, duration: 3.0 }],
  },
  {
    artist: 'MC Kaique',
    title: 'Baile do Pica-Pau',
    type: 'ep',
    genre: 'Funk',
    release_date: '2026-06-18',
    description: 'EP com três faixas feitas para os bailes de rua da zona leste.',
    status: 'aprovado',
    tracks: [
      { title: 'Baile do Pica-Pau', freq: 294, duration: 2.6 },
      { title: 'Toma Toma', freq: 330, duration: 2.4 },
      { title: 'Quebrada Me Representa', freq: 262, duration: 2.9 },
    ],
  },
  {
    artist: 'MC Kaique',
    title: 'Voz da Quebrada',
    type: 'single',
    genre: 'Funk',
    release_date: '2026-12-10',
    description: 'Single recém-enviado para análise com homenagem ao bairro onde cresceu.',
    status: 'em_analise',
    tracks: [{ title: 'Voz da Quebrada', freq: 311, duration: 2.7 }],
  },
  {
    artist: 'Banda Cordilheira',
    title: 'Estrada Sem Volta',
    type: 'album',
    genre: 'Rock alternativo',
    release_date: '2026-05-09',
    description: 'Álbum de rock alternativo gravado ao vivo no estúdio, com duas faixas.',
    status: 'aprovado',
    tracks: [
      { title: 'Estrada Sem Volta', freq: 196, duration: 3.1 },
      { title: 'Cidade de Ferro', freq: 220, duration: 2.9 },
    ],
  },
  {
    artist: 'Banda Cordilheira',
    title: 'Fogo de Palha',
    type: 'single',
    genre: 'Rock alternativo',
    release_date: '2026-11-01',
    description: 'Single de inverno da banda mineira.',
    status: 'rejeitado',
    review_notes: 'A capa está com baixa resolução. Reenvie com uma arte de pelo menos 1500x1500 px.',
    tracks: [{ title: 'Fogo de Palha', freq: 174, duration: 2.5 }],
  },
  {
    artist: 'Banda Cordilheira',
    title: 'Rascunho do Novo Ciclo',
    type: 'single',
    genre: 'Rock alternativo',
    release_date: '2027-01-20',
    description: 'Esboço de single ainda em gravação, não enviado para análise.',
    status: 'rascunho',
    tracks: [],
  },
];

const ROYALTY_PLATFORMS = [
  { name: 'Spotify', streamFactor: 1.0 },
  { name: 'Deezer', streamFactor: 0.45 },
  { name: 'Apple Music', streamFactor: 0.62 },
];

const RATE_PER_STREAM = 0.014; // valor médio bruto por execução, usado só na carga inicial
const ARTIST_RATE = 0.7;

/* ---------- geração de mídia local (capa SVG e tom WAV de exemplo) ---------- */

function writeSvgCover(fileName, title, artistName, color) {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const safeArtist = artistName.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0a0a0c"/>
      <stop offset="0.55" stop-color="#17171b"/>
      <stop offset="1" stop-color="${color}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.78" cy="0.22" r="0.55">
      <stop offset="0" stop-color="${color}" stop-opacity="0.9"/>
      <stop offset="1" stop-color="${color}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="800" fill="url(#bg)"/>
  <rect width="800" height="800" fill="url(#glow)"/>
  <circle cx="560" cy="250" r="190" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2"/>
  <circle cx="560" cy="250" r="120" fill="none" stroke="#ffffff" stroke-opacity="0.25" stroke-width="2"/>
  <circle cx="560" cy="250" r="34" fill="#ffffff" fill-opacity="0.9"/>
  <circle cx="560" cy="250" r="12" fill="#0a0a0c"/>
  <text x="48" y="610" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="54" fill="#ffffff">${safeTitle}</text>
  <text x="48" y="668" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#ffffff" fill-opacity="0.72">${safeArtist}</text>
  <rect x="48" y="704" width="120" height="8" fill="#e11d2e"/>
  <text x="48" y="90" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="24" letter-spacing="4" fill="#ffffff" fill-opacity="0.8">PICAPAU CDs</text>
</svg>`;
  fs.writeFileSync(path.join(COVERS_DIR, fileName), svg, 'utf8');
}

function wavTone(freq, seconds, sampleRate = 22050) {
  const samples = Math.floor(sampleRate * seconds);
  const dataSize = samples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  const fade = Math.floor(sampleRate * 0.35);
  for (let i = 0; i < samples; i += 1) {
    const t = i / sampleRate;
    const env = Math.min(1, i / fade, (samples - i) / fade);
    const wave = Math.sin(2 * Math.PI * freq * t) * 0.55 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.18;
    buffer.writeInt16LE(Math.round(wave * env * 9000), 44 + i * 2);
  }
  return buffer;
}

function writeAudio(fileName, freq, seconds) {
  fs.writeFileSync(path.join(AUDIO_DIR, fileName), wavTone(freq, seconds));
}

/* ---------- carga ---------- */

function previousMonths(count) {
  const list = [];
  const base = new Date();
  for (let i = 0; i < count; i += 1) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    list.push(monthKey(d));
  }
  return list; // mais recente primeiro
}

export async function seedDemo() {
  if (getSetting('demo_seeded')) return false;
  if (Number(get('SELECT COUNT(*) AS total FROM artists').total) > 0) {
    setSetting('demo_seeded', now());
    return false;
  }

  const stamp = now();
  const passwordHash = hashPassword(DEMO_PASSWORD);
  const artistIds = {};
  const albumIds = {};

  DEMO_ALBUMS.forEach((album) => {
    albumIds[album.title] = null;
  });

  const artistsByName = {};

  for (const demo of DEMO_ARTISTS) {
    const userId = run(
      'INSERT INTO users (name, email, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [demo.name, demo.email, passwordHash, 'artist', 'ativo', stamp],
    ).id;
    const artistId = run(
      'INSERT INTO artists (user_id, name, slug, genre, bio, city, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [userId, demo.name, slugify(demo.name), demo.genre, demo.bio, demo.city, 'ativo', stamp],
    ).id;
    artistIds[demo.name] = artistId;
    artistsByName[demo.name] = demo;
  }

  const months = previousMonths(6);

  for (const album of DEMO_ALBUMS) {
    const demo = artistsByName[album.artist];
    const artistId = artistIds[album.artist];
    const coverName = `${slugify(album.title)}.svg`;
    writeSvgCover(coverName, album.title, album.artist, demo.color);

    const submitted = album.status === 'rascunho' ? null : stamp;
    const reviewed = album.status === 'aprovado' || album.status === 'rejeitado' ? stamp : null;

    const albumId = run(
      `INSERT INTO albums (artist_id, title, type, genre, release_date, description, cover, status, review_notes,
                           submitted_at, reviewed_at, reviewed_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        artistId,
        album.title,
        album.type,
        album.genre,
        album.release_date,
        album.description,
        `covers/${coverName}`,
        album.status,
        album.review_notes || null,
        submitted,
        reviewed,
        reviewed ? 'Administrador PICAPAU' : null,
        stamp,
        stamp,
      ],
    ).id;
    albumIds[album.title] = albumId;

    let trackNumber = 0;
    for (const track of album.tracks) {
      trackNumber += 1;
      const audioName = `${slugify(album.title)}-${trackNumber}-${slugify(track.title)}.wav`;
      writeAudio(audioName, track.freq, track.duration);
      const plays =
        album.status === 'aprovado'
          ? Math.round(18000 * demo.color.length + (trackNumber % 3) * 6400 + 1200)
          : 0;
      run(
        `INSERT INTO tracks (album_id, artist_id, title, track_number, duration, audio, explicit, plays, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          albumId,
          artistId,
          track.title,
          trackNumber,
          Math.round(track.duration),
          `audio/${audioName}`,
          album.status === 'aprovado' && album.genre === 'Funk' && trackNumber === 2 ? 1 : 0,
          plays,
          stamp,
        ],
      );
    }

    if (album.status === 'aprovado') {
      for (const platform of ROYALTY_PLATFORMS) {
        run(
          `INSERT INTO distribution_targets (album_id, platform, status, created_at)
           VALUES (?, ?, 'aguardando_conexao', ?)`,
          [albumId, platform.name, stamp],
        );
      }

      ROYALTY_PLATFORMS.forEach((platform, platformIndex) => {
        months.forEach((month, monthIndex) => {
          const streams = Math.round(
            (album.tracks.length * 950 + (platformIndex + 1) * 420 + monthIndex * 130) * platform.streamFactor,
          );
          const gross = money(streams * RATE_PER_STREAM);
          const artistAmount = money(gross * ARTIST_RATE);
          const paid = monthIndex >= 2;
          const status = paid ? 'pago' : 'a_pagar';
          run(
            `INSERT INTO royalty_entries (artist_id, album_id, platform, reference_month, streams, gross_amount,
                                          artist_rate, artist_amount, status, notes, paid_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              artistId,
              albumId,
              platform.name,
              month,
              streams,
              gross,
              ARTIST_RATE,
              artistAmount,
              status,
              paid ? 'Repasse confirmado pelo financeiro.' : null,
              paid ? `${month}-25T12:00:00.000Z` : null,
              stamp,
            ],
          );
        });
      });
    }
  }

  setSetting('demo_seeded', stamp);
  console.log('[seed] carga de demonstração criada (3 artistas, 7 lançamentos, royalties e fila de análise).');
  return true;
}
