import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import { PORT, MEDIA_DIR } from './config.js';
import { initDb } from './db.js';
import { seedDemo } from './seed.js';
import { HttpError } from './http.js';
import { loadUser } from './auth.js';
import authRoutes from './routes/auth.js';
import albumRoutes from './routes/albums.js';
import adminRoutes from './routes/admin.js';
import financeRoutes from './routes/finance.js';
import publicRoutes from './routes/public.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

await initDb();
if (process.env.NODE_ENV !== 'test' && process.env.SEED_DEMO !== '0') {
  await seedDemo();
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(loadUser);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'picapau-cds', time: new Date().toISOString() });
});

app.use('/media', express.static(MEDIA_DIR, { fallthrough: false, maxAge: '7d', index: false }));

app.use('/api/auth', authRoutes);
app.use('/api/albums', albumRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', financeRoutes);
app.use('/api/public', publicRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Rota de API não encontrada.' });
});

// Arquivos estáticos do front-end compilado
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.get(/^(?!\/api|\/media).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.type('text/plain').send('PICAPAU CDs — front-end não compilado. Rode "npm run build" e reinicie o servidor.');
  });
}

app.use((err, req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Arquivo maior que o limite permitido (capas até 5 MB, áudios até 60 MB).'
        : `Falha no upload: ${err.message}`;
    return res.status(400).json({ error: message });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err?.status === 404 || err?.statusCode === 404) {
    return res.status(404).json({ error: 'Recurso não encontrado.' });
  }
  console.error('[erro]', err);
  res.status(500).json({ error: 'Erro interno no servidor. Tente novamente.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`PICAPAU CDs rodando em http://0.0.0.0:${PORT}`);
});
