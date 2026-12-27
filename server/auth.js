/* ==========================================================================
   Authentification : mots de passe (scrypt), sessions en base, rôles.
   ========================================================================== */
const crypto = require('node:crypto');
const { db } = require('./db');

const COOKIE = 'miette_sid';
const SESSION_DAYS = 14;

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}
function verifyPassword(password, stored) {
  const [scheme, saltB64, hashB64] = String(stored).split('$');
  if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = crypto.scryptSync(password, Buffer.from(saltB64, 'base64'), expected.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(actual, expected);
}
function passwordProblem(password) {
  if (typeof password !== 'string' || password.length < 8) return 'Le mot de passe doit contenir au moins 8 caractères.';
  if (password.length > 200) return 'Mot de passe trop long.';
  return null;
}

const tokenHash = token => crypto.createHash('sha256').update(token).digest('hex');

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(part => part.trim().split('=')).filter(([k, v]) => k && v !== undefined)
    .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}

function cookieOptions(req, maxAgeSeconds) {
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure ? '; Secure' : ''}`;
}

function createSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = Date.now() + SESSION_DAYS * 86400000;
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(tokenHash(token), userId, expires);
  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(userId);
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; ${cookieOptions(req, SESSION_DAYS * 86400)}`);
}
function destroySession(req, res) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash(token));
  res.setHeader('Set-Cookie', `${COOKIE}=; ${cookieOptions(req, 0)}`);
}

const publicUser = u => u && ({ id: u.id, email: u.email, name: u.name, phone: u.phone, role: u.role, mustChangePassword: !!u.must_change_password });

/* Charge l'utilisateur de la session (s'il existe) dans req.user. */
function loadUser(req, _res, next) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (token) {
    const row = db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`).get(tokenHash(token), Date.now());
    if (row) req.user = row;
  }
  next();
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function requireAuth(req, _res, next) {
  if (!req.user) throw new HttpError(401, 'Veuillez vous connecter.');
  next();
}
const requireRole = role => (req, _res, next) => {
  if (!req.user) throw new HttpError(401, 'Veuillez vous connecter.');
  if (req.user.role !== role) throw new HttpError(403, 'Accès réservé.');
  next();
};

/* Protection CSRF : les requêtes qui modifient des données doivent venir de notre interface
   (en-tête personnalisé impossible à envoyer depuis un autre site sans autorisation CORS). */
function csrfGuard(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'miette') throw new HttpError(403, 'Requête refusée.');
  next();
}

/* Limitation simple des tentatives de connexion (en mémoire). */
const attempts = new Map();
function loginThrottle(key) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && entry.until > now && entry.count >= 8) {
    throw new HttpError(429, `Trop de tentatives. Réessayez dans ${Math.ceil((entry.until - now) / 60000)} min.`);
  }
  return {
    fail() { const e = attempts.get(key); attempts.set(key, e && e.until > now ? { count: e.count + 1, until: e.until } : { count: 1, until: now + 15 * 60000 }); },
    success() { attempts.delete(key); }
  };
}

module.exports = { hashPassword, verifyPassword, passwordProblem, createSession, destroySession, loadUser, requireAuth, requireRole, csrfGuard, loginThrottle, publicUser, HttpError };
