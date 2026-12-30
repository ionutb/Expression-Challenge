import 'dotenv/config';
import express from 'express';
import { createServer as createHttpsServer } from 'node:https';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import evaluateRoute from './routes/evaluateRoute.js';
import narrationRoute from './routes/narrationRoute.js';
import { allowApp } from './services/appOrigin.js';
import { warnAboutFamilyCode } from './services/familyAccess.js';

const app = express();
const port = Number(process.env.PORT) || 3000;
const here = path.dirname(fileURLToPath(import.meta.url));

app.disable('x-powered-by');
if (process.env.RENDER === 'true') app.set('trust proxy', 1);
app.use('/vendor/mediapipe', express.static(path.resolve(here, '../node_modules/@mediapipe/tasks-vision')));
app.use(express.static(path.resolve(here, '../public')));
app.use('/api', allowApp);
app.use('/api', narrationRoute);
app.use('/api', evaluateRoute);
app.use((error, _req, res, _next) => {
  if (error?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ success: false, error: { code: 'INVALID_FILE', message: 'Fișierul depășește limita de 5 MB.' } });
  }
  if (error?.code === 'LIMIT_UNEXPECTED_FILE' || error?.code === 'UNSUPPORTED_MEDIA_TYPE') {
    return res.status(400).json({ success: false, error: { code: 'INVALID_FILE', message: 'Format de imagine invalid sau câmp neașteptat.' } });
  }
  console.error('Request error:', error);
  return res.status(500).json({ success: false, error: { code: 'AI_PROVIDER_ERROR', message: 'A apărut o eroare internă. Încearcă din nou.' } });
});

const certFile = process.env.HTTPS_CERT_FILE?.trim();
const keyFile = process.env.HTTPS_KEY_FILE?.trim();

if (Boolean(certFile) !== Boolean(keyFile)) {
  throw new Error('Configurează împreună HTTPS_CERT_FILE și HTTPS_KEY_FILE sau lasă-le pe ambele necompletate.');
}

const protocol = certFile ? 'https' : 'http';
const server = certFile
  ? createHttpsServer({
      cert: readFileSync(path.resolve(certFile)),
      key: readFileSync(path.resolve(keyFile))
    }, app)
  : app;

server.listen(port, () => {
  console.log(`Expression Challenge rulează la ${protocol}://localhost:${port}`);
  warnAboutFamilyCode();
});
