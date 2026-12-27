/* ==========================================================================
   Base de données SQLite (module natif node:sqlite, aucune dépendance).
   Le fichier est créé dans data/miette.db au premier démarrage puis rempli
   avec les données de démonstration (server/seed-data.js).
   ========================================================================== */
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new DatabaseSync(process.env.DB_FILE || path.join(DATA_DIR, 'miette.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

db.exec(`
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('admin', 'pro')),
  password_hash TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  lat REAL NOT NULL, lng REAL NOT NULL,
  zoom INTEGER NOT NULL DEFAULT 14,
  radius_km REAL NOT NULL DEFAULT 25,
  time_zone TEXT NOT NULL DEFAULT 'Europe/Paris',
  currency TEXT NOT NULL DEFAULT '€',
  price_labels TEXT NOT NULL DEFAULT '["€","€€","€€€"]',
  search_hint TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, label TEXT NOT NULL, emoji TEXT NOT NULL DEFAULT '🍽️', sort_order INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS services (id TEXT PRIMARY KEY, label TEXT NOT NULL, icon TEXT NOT NULL DEFAULT '✓', sort_order INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY,
  city_id TEXT NOT NULL REFERENCES cities(id),
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending', 'hidden')),
  name TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  emoji TEXT NOT NULL DEFAULT '🍽️',
  logo TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#1f4d3a',
  art INTEGER NOT NULL DEFAULT 0,
  rating REAL NOT NULL DEFAULT 0,
  reviews INTEGER NOT NULL DEFAULT 0,
  badge TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  neighborhood TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  lat REAL, lng REAL,
  price_level INTEGER NOT NULL DEFAULT 2,
  avg_price REAL NOT NULL DEFAULT 0,
  phone TEXT NOT NULL DEFAULT '',
  whatsapp INTEGER NOT NULL DEFAULT 0,
  website TEXT NOT NULL DEFAULT '',
  hours TEXT,
  services TEXT NOT NULL DEFAULT '[]',
  specialties TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_restaurants_city ON restaurants(city_id);
CREATE INDEX IF NOT EXISTS idx_restaurants_owner ON restaurants(owner_id);

CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  file TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS menu_sections (
  id INTEGER PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY,
  section_id INTEGER NOT NULL REFERENCES menu_sections(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price REAL,
  photo TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  available INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS promotions (
  id INTEGER PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  start_date TEXT,
  end_date TEXT,
  days TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('suggest', 'report', 'claim')),
  restaurant_id TEXT REFERENCES restaurants(id) ON DELETE SET NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  owner INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'done', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  handled_at TEXT
);

CREATE TABLE IF NOT EXISTS stats (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  contacts INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (restaurant_id, day)
);

CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

/* ---------- Petits utilitaires ---------- */
const parseJson = (value, fallback) => { try { return value == null ? fallback : JSON.parse(value); } catch { return fallback; } };

function transaction(fn) {
  if (db.isTransaction) return fn();
  db.exec('BEGIN');
  try { const result = fn(); db.exec('COMMIT'); return result; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}

const DEFAULT_SETTINGS = { demo: true, contactEmail: 'contact@example.com', contactWhatsapp: '', defaultCity: 'paris', allowRegistration: true };
function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const stored = Object.fromEntries(rows.map(r => [r.key, parseJson(r.value, null)]));
  return { ...DEFAULT_SETTINGS, ...stored };
}
function saveSettings(values) {
  const stmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  transaction(() => Object.entries(values).forEach(([k, v]) => { if (k in DEFAULT_SETTINGS) stmt.run(k, JSON.stringify(v)); }));
}

function logActivity(userId, action, target = '') {
  db.prepare('INSERT INTO activity (user_id, action, target) VALUES (?, ?, ?)').run(userId ?? null, action, String(target).slice(0, 200));
}

function slugify(text) {
  return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'restaurant';
}
function uniqueRestaurantId(name) {
  const base = slugify(name);
  let id = base, n = 2;
  while (db.prepare('SELECT 1 FROM restaurants WHERE id = ?').get(id)) id = `${base}-${n++}`;
  return id;
}

/* ---------- Dates dans le fuseau d'une ville ---------- */
function cityToday(timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' })
    .formatToParts(new Date()).map(p => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday) };
}

/* État d'une promotion : running (valable aujourd'hui), scheduled, expired, off, ou today-off (valable mais pas ce jour-là). */
function promoState(promo, today) {
  if (!promo.active) return 'off';
  if (promo.end_date && promo.end_date < today.date) return 'expired';
  if (promo.start_date && promo.start_date > today.date) return 'scheduled';
  const days = parseJson(promo.days, []);
  if (days.length && !days.includes(today.day)) return 'other-day';
  return 'running';
}

const uploadUrl = file => (file ? `/uploads/${file}` : null);

module.exports = { db, DATA_DIR, UPLOAD_DIR, parseJson, transaction, getSettings, saveSettings, logActivity, slugify, uniqueRestaurantId, cityToday, promoState, uploadUrl };

require('./seed').seedIfEmpty();
