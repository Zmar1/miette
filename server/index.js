/* ==========================================================================
   miette — serveur : site public, API, espace restaurateur (/pro) et administration (/admin).
   Démarrage : npm start  →  http://localhost:3000
   ========================================================================== */
const path = require('node:path');
const express = require('express');
const { UPLOAD_DIR } = require('./db');
const { loadUser, csrfGuard, HttpError } = require('./auth');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY);

/* En-têtes de sécurité (CSP compatible avec Leaflet/unpkg, Google Fonts et les tuiles OpenStreetMap). */
app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self' https://unpkg.com",
      "style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://tile.openstreetmap.org https://unpkg.com",
      "connect-src 'self' https://nominatim.openstreetmap.org https://unpkg.com https://fonts.googleapis.com https://fonts.gstatic.com",
      "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'"
    ].join('; ')
  });
  next();
});

app.use(express.json({ limit: '200kb' }));
app.use(loadUser);

/* ---------- API ---------- */
app.use('/api', csrfGuard);
app.use('/api/public', require('./routes/public'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/restaurants', require('./routes/restaurants'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Ressource introuvable.')));

/* ---------- Fichiers ---------- */
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true, fallthrough: false }));
const backoffice = (req, res) => {
  if (!req.originalUrl.split('?')[0].endsWith('/')) return res.redirect(301, `${req.baseUrl}${req.path.replace(/\/?$/, '/')}`);
  res.set('Cache-Control', 'no-cache').sendFile(path.join(PUBLIC_DIR, 'backoffice', 'index.html'));
};
app.get(['/admin', '/pro'], backoffice);
app.use(express.static(PUBLIC_DIR, { extensions: ['html'], setHeaders: res => res.set('Cache-Control', 'no-cache') }));

/* ---------- Erreurs ---------- */
app.use((error, req, res, _next) => {
  const status = error.status || error.statusCode || 500;
  if (status >= 500) console.error(error);
  const message = status >= 500 ? 'Une erreur est survenue. Réessayez dans un instant.' : (error.type === 'entity.too.large' ? 'Données trop volumineuses.' : error.message);
  if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return res.status(status).json({ error: message });
  res.status(status).type('text').send(message);
});

app.listen(PORT, () => {
  console.log(`  miette tourne sur http://localhost:${PORT}`);
  console.log(`    Espace pro     : http://localhost:${PORT}/pro/`);
  console.log(`    Administration : http://localhost:${PORT}/admin/`);
});
