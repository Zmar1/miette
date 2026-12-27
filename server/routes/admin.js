/* API d'administration : tableau de bord, utilisateurs, demandes, référentiels, promotions, paramètres. */
const express = require('express');
const crypto = require('node:crypto');
const { db, transaction, getSettings, saveSettings, logActivity, cityToday, promoState } = require('../db');
const { cityRows, cityOut, categoryRows, serviceRows, promoOut } = require('../repo');
const { requireRole, hashPassword, passwordProblem, HttpError } = require('../auth');
const v = require('../validate');

const router = express.Router();
router.use(requireRole('admin'));

/* ---------- Tableau de bord ---------- */
router.get('/dashboard', (_req, res) => {
  const count = (sql, ...p) => db.prepare(sql).get(...p).n;
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const promos = db.prepare('SELECT p.*, c.time_zone FROM promotions p JOIN restaurants r ON r.id = p.restaurant_id JOIN cities c ON c.id = r.city_id').all();
  res.json({
    kpis: {
      published: count("SELECT COUNT(*) AS n FROM restaurants WHERE status = 'published'"),
      pending: count("SELECT COUNT(*) AS n FROM restaurants WHERE status = 'pending'"),
      hidden: count("SELECT COUNT(*) AS n FROM restaurants WHERE status = 'hidden'"),
      pros: count("SELECT COUNT(*) AS n FROM users WHERE role = 'pro' AND active = 1"),
      openRequests: count("SELECT COUNT(*) AS n FROM submissions WHERE status = 'new'"),
      runningPromos: promos.filter(p => promoState(p, cityToday(p.time_zone)) === 'running').length,
      views30: count('SELECT COALESCE(SUM(views), 0) AS n FROM stats WHERE day >= ?', since),
      contacts30: count('SELECT COALESCE(SUM(contacts), 0) AS n FROM stats WHERE day >= ?', since)
    },
    pendingRestaurants: db.prepare(`SELECT r.id, r.name, r.emoji, r.created_at AS createdAt, c.name AS cityName, u.name AS ownerName FROM restaurants r
      JOIN cities c ON c.id = r.city_id LEFT JOIN users u ON u.id = r.owner_id WHERE r.status = 'pending' ORDER BY r.created_at DESC LIMIT 8`).all(),
    requests: submissionsQuery("WHERE s.status = 'new'", [], 6),
    activity: db.prepare(`SELECT a.action, a.target, a.created_at AS createdAt, u.name AS userName, u.role FROM activity a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 15`).all(),
    topViewed: db.prepare(`SELECT r.id, r.name, r.emoji, SUM(s.views) AS views, SUM(s.contacts) AS contacts FROM stats s JOIN restaurants r ON r.id = s.restaurant_id
      WHERE s.day >= ? GROUP BY r.id ORDER BY views DESC LIMIT 5`).all(since)
  });
});

/* ---------- Utilisateurs ---------- */
const userOut = u => ({ id: u.id, email: u.email, name: u.name, phone: u.phone, role: u.role, active: !!u.active, mustChangePassword: !!u.must_change_password, createdAt: u.created_at, lastLoginAt: u.last_login_at, restaurants: u.restaurants ? JSON.parse(u.restaurants) : [] });
const usersQuery = (where = '', params = []) => db.prepare(`SELECT u.*, (SELECT json_group_array(json_object('id', r.id, 'name', r.name, 'emoji', r.emoji, 'status', r.status))
  FROM restaurants r WHERE r.owner_id = u.id) AS restaurants FROM users u ${where} ORDER BY u.role, u.name`).all(...params).map(userOut);

router.get('/users', (req, res) => {
  const where = [], params = [];
  if (req.query.role) { where.push('u.role = ?'); params.push(String(req.query.role)); }
  if (req.query.q) { where.push('(u.name LIKE ? OR u.email LIKE ?)'); params.push(`%${req.query.q}%`, `%${req.query.q}%`); }
  res.json(usersQuery(where.length ? `WHERE ${where.join(' AND ')}` : '', params));
});

function readUser(body, { creating }) {
  const out = {
    name: v.text(body.name, 'Le nom', { max: 80, required: true }),
    email: v.email(body.email),
    phone: v.text(body.phone, 'Le téléphone', { max: 30 }),
    role: body.role === 'admin' ? 'admin' : 'pro',
    active: body.active === undefined ? 1 : (v.bool(body.active) ? 1 : 0)
  };
  if (creating || body.password) {
    const problem = passwordProblem(body.password);
    if (problem) throw new HttpError(400, problem);
    out.password = body.password;
  }
  return out;
}
function setOwnedRestaurants(userId, ids) {
  if (!Array.isArray(ids)) return;
  const clean = ids.map(String).filter(id => db.prepare('SELECT 1 FROM restaurants WHERE id = ?').get(id));
  db.prepare('UPDATE restaurants SET owner_id = NULL WHERE owner_id = ?').run(userId);
  const assign = db.prepare("UPDATE restaurants SET owner_id = ?, updated_at = datetime('now') WHERE id = ?");
  clean.forEach(id => assign.run(userId, id));
}

router.post('/users', (req, res) => {
  const u = readUser(req.body || {}, { creating: true });
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(u.email)) throw new HttpError(409, 'Un compte existe déjà avec cet e-mail.');
  const id = transaction(() => {
    const newId = Number(db.prepare('INSERT INTO users (email, name, phone, role, password_hash, active, must_change_password) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(u.email, u.name, u.phone, u.role, hashPassword(u.password), u.active, v.bool(req.body.mustChangePassword) ? 1 : 0).lastInsertRowid);
    if (u.role === 'pro') setOwnedRestaurants(newId, req.body.restaurantIds);
    return newId;
  });
  logActivity(req.user.id, `Compte ${u.role === 'admin' ? 'administrateur' : 'restaurateur'} créé`, u.email);
  res.status(201).json(usersQuery('WHERE u.id = ?', [id])[0]);
});

router.put('/users/:userId', (req, res) => {
  const id = Number(req.params.userId);
  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!current) throw new HttpError(404, 'Utilisateur introuvable.');
  const u = readUser(req.body || {}, { creating: false });
  if (id === req.user.id && (u.role !== 'admin' || !u.active)) throw new HttpError(400, 'Vous ne pouvez pas retirer vos propres droits d’administrateur.');
  if (db.prepare('SELECT 1 FROM users WHERE email = ? AND id <> ?').get(u.email, id)) throw new HttpError(409, 'Cet e-mail est déjà utilisé.');
  transaction(() => {
    db.prepare('UPDATE users SET name = ?, email = ?, phone = ?, role = ?, active = ? WHERE id = ?').run(u.name, u.email, u.phone, u.role, u.active, id);
    if (u.password) {
      db.prepare('UPDATE users SET password_hash = ?, must_change_password = ? WHERE id = ?').run(hashPassword(u.password), v.bool(req.body.mustChangePassword) ? 1 : 0, id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    }
    if (!u.active) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    if (u.role === 'pro') setOwnedRestaurants(id, req.body.restaurantIds);
    else db.prepare('UPDATE restaurants SET owner_id = NULL WHERE owner_id = ?').run(id);
  });
  logActivity(req.user.id, 'Compte modifié', u.email);
  res.json(usersQuery('WHERE u.id = ?', [id])[0]);
});

router.delete('/users/:userId', (req, res) => {
  const id = Number(req.params.userId);
  if (id === req.user.id) throw new HttpError(400, 'Vous ne pouvez pas supprimer votre propre compte.');
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!u) throw new HttpError(404, 'Utilisateur introuvable.');
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  logActivity(req.user.id, 'Compte supprimé', u.email);
  res.json({ ok: true });
});

router.post('/users/:userId/reset-password', (req, res) => {
  const id = Number(req.params.userId);
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!u) throw new HttpError(404, 'Utilisateur introuvable.');
  const password = crypto.randomBytes(9).toString('base64url');
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?').run(hashPassword(password), id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  logActivity(req.user.id, 'Mot de passe réinitialisé', u.email);
  res.json({ password });
});

/* ---------- Demandes : propositions, signalements, revendications ---------- */
function submissionsQuery(where, params, limit = 200) {
  return db.prepare(`SELECT s.*, r.name AS restaurant_name, u.name AS user_name, u.email AS user_email, c.name AS city_name, cat.label AS category_label
    FROM submissions s LEFT JOIN restaurants r ON r.id = s.restaurant_id LEFT JOIN users u ON u.id = s.user_id
    LEFT JOIN cities c ON c.id = s.city LEFT JOIN categories cat ON cat.id = s.category ${where} ORDER BY s.id DESC LIMIT ${limit}`).all(...params)
    .map(s => ({ id: s.id, type: s.type, status: s.status, restaurantId: s.restaurant_id, restaurantName: s.restaurant_name, user: s.user_id ? { id: s.user_id, name: s.user_name, email: s.user_email } : null,
      name: s.name, city: s.city, cityName: s.city_name || s.city, category: s.category, categoryLabel: s.category_label || s.category, area: s.area, phone: s.phone, message: s.message, owner: !!s.owner, createdAt: s.created_at, handledAt: s.handled_at }));
}
router.get('/submissions', (req, res) => {
  const where = [], params = [];
  if (req.query.status === 'open') where.push("s.status = 'new'");
  else if (req.query.status === 'closed') where.push("s.status <> 'new'");
  if (req.query.type) { where.push('s.type = ?'); params.push(String(req.query.type)); }
  res.json(submissionsQuery(where.length ? `WHERE ${where.join(' AND ')}` : '', params));
});
router.put('/submissions/:sid', (req, res) => {
  const s = db.prepare('SELECT * FROM submissions WHERE id = ?').get(Number(req.params.sid));
  if (!s) throw new HttpError(404, 'Demande introuvable.');
  const status = ['new', 'done', 'rejected'].includes(req.body?.status) ? req.body.status : v.fail('Statut invalide.');
  transaction(() => {
    if (s.type === 'claim' && status === 'done') {
      const r = db.prepare('SELECT owner_id, name FROM restaurants WHERE id = ?').get(s.restaurant_id);
      if (!r) v.fail('La fiche concernée n’existe plus.');
      if (r.owner_id && r.owner_id !== s.user_id) v.fail('Cette fiche a déjà un autre restaurateur. Retirez-le d’abord.');
      db.prepare("UPDATE restaurants SET owner_id = ?, updated_at = datetime('now') WHERE id = ?").run(s.user_id, s.restaurant_id);
      logActivity(req.user.id, 'Gestion de fiche accordée', r.name);
    }
    db.prepare(`UPDATE submissions SET status = ?, handled_at = ${status === 'new' ? 'NULL' : "datetime('now')"} WHERE id = ?`).run(status, s.id);
  });
  res.json(submissionsQuery('WHERE s.id = ?', [s.id])[0]);
});
router.delete('/submissions/:sid', (req, res) => {
  db.prepare('DELETE FROM submissions WHERE id = ?').run(Number(req.params.sid));
  res.json({ ok: true });
});

/* ---------- Promotions (vue d'ensemble) ---------- */
router.get('/promotions', (_req, res) => {
  const rows = db.prepare(`SELECT p.*, r.name AS restaurant_name, r.emoji, c.name AS city_name, c.time_zone FROM promotions p
    JOIN restaurants r ON r.id = p.restaurant_id JOIN cities c ON c.id = r.city_id ORDER BY p.id DESC`).all();
  res.json(rows.map(p => ({ ...promoOut(p, cityToday(p.time_zone)), restaurantId: p.restaurant_id, restaurantName: p.restaurant_name, emoji: p.emoji, cityName: p.city_name })));
});

/* ---------- Référentiels : villes, catégories, services ---------- */
const TIME_ZONES = new Set(Intl.supportedValuesOf('timeZone'));
const references = {
  cities: {
    list: () => cityRows().map(cityOut),
    read: (b, id) => {
      const tz = v.text(b.timeZone, 'Le fuseau horaire', { required: true });
      if (!TIME_ZONES.has(tz)) v.fail('Fuseau horaire inconnu.');
      const labels = Array.isArray(b.priceLabels) ? b.priceLabels.map(l => v.text(l, 'Libellé de prix', { max: 8 })) : [];
      return [
        ['name', v.text(b.name, 'Le nom', { max: 60, required: true })], ['country', v.text(b.country, 'Le pays', { max: 60 })],
        ['lat', v.number(b.lat, 'La latitude', { min: -90, max: 90, required: true })], ['lng', v.number(b.lng, 'La longitude', { min: -180, max: 180, required: true })],
        ['zoom', v.number(b.zoom, 'Le zoom', { min: 3, max: 18, integer: true }) ?? 14], ['radius_km', v.number(b.radiusKm, 'Le rayon', { min: 1, max: 500 }) ?? 25],
        ['time_zone', tz], ['currency', v.text(b.currency, 'La devise', { max: 6, required: true })],
        ['price_labels', JSON.stringify(labels.length === 3 && labels.every(Boolean) ? labels : ['€', '€€', '€€€'])],
        ['search_hint', v.text(b.searchHint, 'L’exemple de recherche', { max: 80 })],
        ['sort_order', v.number(b.sortOrder, 'L’ordre', { integer: true, min: 0, max: 999 }) ?? 0], ['active', v.bool(b.active ?? true) ? 1 : 0]
      ];
    },
    usage: id => db.prepare('SELECT COUNT(*) AS n FROM restaurants WHERE city_id = ?').get(id).n
  },
  categories: {
    list: () => categoryRows().map(c => ({ id: c.id, label: c.label, emoji: c.emoji, sortOrder: c.sort_order, usage: db.prepare('SELECT COUNT(*) AS n FROM restaurants WHERE category_id = ?').get(c.id).n })),
    read: b => [['label', v.text(b.label, 'Le libellé', { max: 40, required: true })], ['emoji', v.text(b.emoji, 'L’emoji', { max: 8 }) || '🍽️'], ['sort_order', v.number(b.sortOrder, 'L’ordre', { integer: true, min: 0, max: 999 }) ?? 0]],
    usage: id => db.prepare('SELECT COUNT(*) AS n FROM restaurants WHERE category_id = ?').get(id).n
  },
  services: {
    list: () => serviceRows().map(s => ({ id: s.id, label: s.label, icon: s.icon, sortOrder: s.sort_order })),
    read: b => [['label', v.text(b.label, 'Le libellé', { max: 40, required: true })], ['icon', v.text(b.icon, 'L’icône', { max: 8 }) || '✓'], ['sort_order', v.number(b.sortOrder, 'L’ordre', { integer: true, min: 0, max: 999 }) ?? 0]],
    usage: () => 0
  }
};
router.param('ref', (_req, _res, next, ref) => { if (!references[ref]) throw new HttpError(404, 'Référentiel inconnu.'); next(); });
router.get('/refs/:ref', (req, res) => res.json(references[req.params.ref].list()));
router.post('/refs/:ref', (req, res) => {
  const { ref } = req.params;
  const id = v.slug(req.body?.id, 'L’identifiant');
  if (db.prepare(`SELECT 1 FROM ${ref} WHERE id = ?`).get(id)) throw new HttpError(409, 'Cet identifiant existe déjà.');
  const cols = references[ref].read(req.body || {});
  db.prepare(`INSERT INTO ${ref} (id, ${cols.map(c => c[0]).join(', ')}) VALUES (?, ${cols.map(() => '?').join(', ')})`).run(id, ...cols.map(c => c[1]));
  logActivity(req.user.id, `Référentiel « ${ref} » : ajout`, id);
  res.status(201).json(references[ref].list());
});
router.put('/refs/:ref/:refId', (req, res) => {
  const { ref, refId } = req.params;
  if (!db.prepare(`SELECT 1 FROM ${ref} WHERE id = ?`).get(refId)) throw new HttpError(404, 'Élément introuvable.');
  const cols = references[ref].read(req.body || {}, refId);
  db.prepare(`UPDATE ${ref} SET ${cols.map(c => `${c[0]} = ?`).join(', ')} WHERE id = ?`).run(...cols.map(c => c[1]), refId);
  logActivity(req.user.id, `Référentiel « ${ref} » : modification`, refId);
  res.json(references[ref].list());
});
router.delete('/refs/:ref/:refId', (req, res) => {
  const { ref, refId } = req.params;
  const used = references[ref].usage(refId);
  if (used) throw new HttpError(409, `Impossible : ${used} fiche(s) l’utilisent encore.`);
  if (ref === 'services') {
    const rows = db.prepare('SELECT id, services FROM restaurants').all();
    const update = db.prepare('UPDATE restaurants SET services = ? WHERE id = ?');
    transaction(() => rows.forEach(r => { const list = JSON.parse(r.services || '[]'); if (list.includes(refId)) update.run(JSON.stringify(list.filter(s => s !== refId)), r.id); }));
  }
  db.prepare(`DELETE FROM ${ref} WHERE id = ?`).run(refId);
  logActivity(req.user.id, `Référentiel « ${ref} » : suppression`, refId);
  res.json(references[ref].list());
});

/* ---------- Paramètres ---------- */
router.get('/settings', (_req, res) => res.json(getSettings()));
router.put('/settings', (req, res) => {
  const b = req.body || {};
  const defaultCity = v.text(b.defaultCity, 'La ville par défaut', { max: 40 });
  if (defaultCity && !db.prepare('SELECT 1 FROM cities WHERE id = ?').get(defaultCity)) v.fail('Ville par défaut inconnue.');
  const whatsapp = v.text(b.contactWhatsapp, 'Le numéro WhatsApp', { max: 20 }).replace(/\D/g, '');
  saveSettings({ demo: v.bool(b.demo), allowRegistration: v.bool(b.allowRegistration), contactEmail: v.email(b.contactEmail, { required: false }), contactWhatsapp: whatsapp, defaultCity: defaultCity || getSettings().defaultCity });
  logActivity(req.user.id, 'Paramètres modifiés');
  res.json(getSettings());
});

module.exports = router;
