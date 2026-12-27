/* API publique : données du site visiteur, propositions d'adresses, statistiques de consultation. */
const express = require('express');
const { db, cityToday } = require('../db');
const { publicData } = require('../repo');
const { HttpError } = require('../auth');
const v = require('../validate');

const router = express.Router();

router.get('/data', (_req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.json(publicData());
});

/* Anti-abus très simple : nombre d'envois limité par adresse IP et par heure. */
const recent = new Map();
function rateLimit(ip, max) {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter(t => now - t < 3600000);
  if (list.length >= max) throw new HttpError(429, 'Trop d’envois. Réessayez plus tard.');
  list.push(now); recent.set(ip, list);
}

router.post('/submissions', (req, res) => {
  const body = req.body || {};
  if (body.website) return res.status(201).json({ ok: true }); // champ piège pour les robots
  rateLimit(req.ip, 10);
  const type = body.type === 'report' ? 'report' : 'suggest';
  const restaurantId = type === 'report' && db.prepare('SELECT 1 FROM restaurants WHERE id = ?').get(String(body.restaurantId || '')) ? String(body.restaurantId) : null;
  db.prepare('INSERT INTO submissions (type, restaurant_id, name, city, category, area, phone, message, owner) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    type, restaurantId,
    v.text(body.name, 'Le nom du lieu', { max: 80, required: true }),
    v.text(body.city, 'La ville', { max: 40 }),
    v.text(body.category, 'La catégorie', { max: 40 }),
    v.text(body.area, 'L’adresse', { max: 120 }),
    v.text(body.phone, 'Le téléphone', { max: 30 }),
    v.text(body.message, 'Le message', { max: 600, multiline: true }),
    v.bool(body.owner) ? 1 : 0
  );
  res.status(201).json({ ok: true });
});

router.post('/track', (req, res) => {
  const { id, type } = req.body || {};
  const r = db.prepare("SELECT r.id, c.time_zone FROM restaurants r JOIN cities c ON c.id = r.city_id WHERE r.id = ? AND r.status = 'published'").get(String(id || ''));
  if (r && (type === 'view' || type === 'contact')) {
    const column = type === 'view' ? 'views' : 'contacts';
    db.prepare(`INSERT INTO stats (restaurant_id, day, ${column}) VALUES (?, ?, 1) ON CONFLICT(restaurant_id, day) DO UPDATE SET ${column} = ${column} + 1`).run(r.id, cityToday(r.time_zone).date);
  }
  res.status(204).end();
});

module.exports = router;
