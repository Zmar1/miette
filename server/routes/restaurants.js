/* API des fiches restaurant, partagée entre l'espace pro (ses propres fiches) et l'administration (toutes). */
const express = require('express');
const { db, transaction, logActivity, uniqueRestaurantId, cityToday, parseJson } = require('../db');
const { restaurantDetail, restaurantSummaries, cityRows, categoryRows, serviceRows } = require('../repo');
const { requireAuth, HttpError } = require('../auth');
const { uploadMany, uploadOne, saveImage, deleteImage } = require('../uploads');
const v = require('../validate');

const router = express.Router();
router.use(requireAuth);

const isAdmin = req => req.user.role === 'admin';
const MAX_PHOTOS = 30;

/* Référentiels nécessaires aux formulaires. */
router.get('/meta', (req, res) => {
  res.json({
    cities: cityRows({ activeOnly: !isAdmin(req) }).map(c => ({ id: c.id, name: c.name, lat: c.lat, lng: c.lng, zoom: c.zoom, currency: c.currency, priceLabels: parseJson(c.price_labels, ['€', '€€', '€€€']) })),
    categories: categoryRows().map(c => ({ id: c.id, label: c.label, emoji: c.emoji })),
    services: serviceRows().map(s => ({ id: s.id, label: s.label, icon: s.icon })),
    owners: isAdmin(req) ? db.prepare("SELECT id, name, email FROM users WHERE role = 'pro' ORDER BY name").all() : []
  });
});

/* ---------- Revendication d'une fiche existante (restaurateur) ---------- */
router.get('/claimable', (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  res.json(db.prepare(`SELECT r.id, r.name, r.emoji, r.address, c.name AS cityName FROM restaurants r JOIN cities c ON c.id = r.city_id
    WHERE r.owner_id IS NULL AND r.status = 'published' AND (r.name LIKE ? OR r.address LIKE ?) ORDER BY r.name LIMIT 20`).all(q, q));
});
router.post('/claim', (req, res) => {
  const r = db.prepare('SELECT id, name, owner_id FROM restaurants WHERE id = ?').get(String(req.body?.restaurantId || ''));
  if (!r) throw new HttpError(404, 'Fiche introuvable.');
  if (r.owner_id) throw new HttpError(409, 'Cette fiche est déjà gérée par un restaurateur. Contactez-nous si c’est une erreur.');
  if (db.prepare("SELECT 1 FROM submissions WHERE type = 'claim' AND status = 'new' AND user_id = ? AND restaurant_id = ?").get(req.user.id, r.id)) throw new HttpError(409, 'Vous avez déjà une demande en cours pour cette fiche.');
  db.prepare("INSERT INTO submissions (type, restaurant_id, user_id, name, phone, message, owner) VALUES ('claim', ?, ?, ?, ?, ?, 1)")
    .run(r.id, req.user.id, r.name, req.user.phone, v.text(req.body?.message, 'Le message', { max: 600, multiline: true }));
  logActivity(req.user.id, 'Demande de gestion de fiche', r.name);
  res.status(201).json({ ok: true });
});

/* ---------- Liste & création ---------- */
router.get('/', (req, res) => {
  if (!isAdmin(req)) return res.json(restaurantSummaries('WHERE r.owner_id = ?', [req.user.id]));
  const where = [], params = [];
  if (req.query.q) { where.push('(r.name LIKE ? OR r.address LIKE ? OR r.neighborhood LIKE ?)'); const q = `%${req.query.q}%`; params.push(q, q, q); }
  if (req.query.city) { where.push('r.city_id = ?'); params.push(String(req.query.city)); }
  if (req.query.status) { where.push('r.status = ?'); params.push(String(req.query.status)); }
  if (req.query.owner) { where.push('r.owner_id = ?'); params.push(Number(req.query.owner)); }
  res.json(restaurantSummaries(where.length ? `WHERE ${where.join(' AND ')}` : '', params));
});

function checkRefs({ cityId, categoryId }) {
  if (cityId !== undefined && !db.prepare('SELECT 1 FROM cities WHERE id = ?').get(cityId)) v.fail('Ville inconnue.');
  if (categoryId !== undefined && !db.prepare('SELECT 1 FROM categories WHERE id = ?').get(categoryId)) v.fail('Type de cuisine inconnu.');
}

router.post('/', (req, res) => {
  const body = req.body || {};
  const name = v.text(body.name, 'Le nom', { max: 80, required: true });
  const cityId = v.text(body.cityId, 'La ville', { required: true });
  const categoryId = v.text(body.categoryId, 'Le type de cuisine', { required: true });
  checkRefs({ cityId, categoryId });
  const city = db.prepare('SELECT * FROM cities WHERE id = ?').get(cityId);
  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  const id = uniqueRestaurantId(name);
  const admin = isAdmin(req);
  const ownerId = admin ? (body.ownerId ? Number(body.ownerId) : null) : req.user.id;
  if (ownerId && !db.prepare("SELECT 1 FROM users WHERE id = ? AND role = 'pro'").get(ownerId)) v.fail('Restaurateur inconnu.');
  const status = admin ? (['published', 'pending', 'hidden'].includes(body.status) ? body.status : 'published') : 'pending';
  const initials = name.split(/\s+/).filter(w => w.length > 2 || /^[A-Z]/.test(w)).map(w => w[0].toUpperCase()).join('').slice(0, 3) || name.slice(0, 2);
  db.prepare(`INSERT INTO restaurants (id, city_id, owner_id, status, name, category_id, emoji, logo, address, neighborhood, phone, lat, lng, hours)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`).run(id, cityId, ownerId, status, name, categoryId, category.emoji, initials,
    v.text(body.address, 'L’adresse', { max: 160 }), v.text(body.neighborhood, 'Le quartier', { max: 60 }), v.text(body.phone, 'Le téléphone', { max: 30 }),
    v.number(body.lat, 'La latitude', { min: -90, max: 90 }) ?? city.lat, v.number(body.lng, 'La longitude', { min: -180, max: 180 }) ?? city.lng);
  logActivity(req.user.id, admin ? 'Fiche créée' : 'Fiche créée (en attente de validation)', name);
  res.status(201).json(restaurantDetail(id));
});

/* ---------- Accès à une fiche : admin ou propriétaire ---------- */
router.param('id', (req, _res, next, id) => {
  const r = db.prepare('SELECT * FROM restaurants WHERE id = ?').get(id);
  if (!r || (!isAdmin(req) && r.owner_id !== req.user.id)) throw new HttpError(404, 'Fiche introuvable.');
  req.restaurant = r;
  next();
});
const touch = id => db.prepare("UPDATE restaurants SET updated_at = datetime('now') WHERE id = ?").run(id);

router.get('/:id', (req, res) => res.json(restaurantDetail(req.restaurant.id)));

/* Mise à jour partielle : seuls les champs présents sont modifiés. */
router.put('/:id', (req, res) => {
  const body = req.body || {};
  const admin = isAdmin(req);
  const services = serviceRows().map(s => s.id);
  const fields = {
    name: ['name', () => v.text(body.name, 'Le nom', { max: 80, required: true })],
    cityId: ['city_id', () => v.text(body.cityId, 'La ville', { required: true })],
    categoryId: ['category_id', () => v.text(body.categoryId, 'Le type de cuisine', { required: true })],
    emoji: ['emoji', () => v.text(body.emoji, 'L’emoji', { max: 8 }) || '🍽️'],
    logo: ['logo', () => v.text(body.logo, 'Le monogramme', { max: 3 })],
    color: ['color', () => v.color(body.color)],
    badge: ['badge', () => v.text(body.badge, 'L’accroche', { max: 40 })],
    description: ['description', () => v.text(body.description, 'La description', { max: 800, multiline: true })],
    neighborhood: ['neighborhood', () => v.text(body.neighborhood, 'Le quartier', { max: 60 })],
    address: ['address', () => v.text(body.address, 'L’adresse', { max: 160 })],
    lat: ['lat', () => v.number(body.lat, 'La latitude', { min: -90, max: 90, required: true })],
    lng: ['lng', () => v.number(body.lng, 'La longitude', { min: -180, max: 180, required: true })],
    priceLevel: ['price_level', () => v.number(body.priceLevel, 'Le niveau de prix', { min: 1, max: 3, integer: true, required: true })],
    avgPrice: ['avg_price', () => v.number(body.avgPrice, 'Le prix moyen', { min: 0, max: 10000 }) ?? 0],
    phone: ['phone', () => v.text(body.phone, 'Le téléphone', { max: 30 })],
    whatsapp: ['whatsapp', () => (v.bool(body.whatsapp) ? 1 : 0)],
    website: ['website', () => v.url(body.website)],
    hours: ['hours', () => { const h = v.hours(body.hours); return h ? JSON.stringify(h) : null; }],
    services: ['services', () => JSON.stringify(v.idList(body.services, services, 'Service'))],
    specialties: ['specialties', () => JSON.stringify(v.stringList(body.specialties, 'Spécialités', { maxItems: 10, maxLength: 50 }))]
  };
  if (admin) Object.assign(fields, {
    status: ['status', () => (['published', 'pending', 'hidden'].includes(body.status) ? body.status : v.fail('Statut invalide.'))],
    ownerId: ['owner_id', () => {
      if (!body.ownerId) return null;
      const id = Number(body.ownerId);
      if (!db.prepare("SELECT 1 FROM users WHERE id = ? AND role = 'pro'").get(id)) v.fail('Restaurateur inconnu.');
      return id;
    }],
    rating: ['rating', () => v.number(body.rating, 'La note', { min: 0, max: 5 }) ?? 0],
    reviews: ['reviews', () => v.number(body.reviews, 'Le nombre d’avis', { min: 0, max: 1e7, integer: true }) ?? 0],
    art: ['art', () => (v.bool(body.art) ? 1 : 0)]
  });
  checkRefs({ cityId: body.cityId, categoryId: body.categoryId });

  const sets = [], params = [];
  for (const [key, [column, read]] of Object.entries(fields)) {
    if (!(key in body)) continue;
    sets.push(`${column} = ?`); params.push(read());
  }
  if (!sets.length) return res.json(restaurantDetail(req.restaurant.id));
  db.prepare(`UPDATE restaurants SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...params, req.restaurant.id);
  logActivity(req.user.id, 'Fiche modifiée', body.name || req.restaurant.name);
  res.json(restaurantDetail(req.restaurant.id));
});

router.delete('/:id', (req, res) => {
  if (!isAdmin(req)) throw new HttpError(403, 'Seule l’équipe miette peut supprimer une fiche. Contactez-nous.');
  const id = req.restaurant.id;
  const files = [
    ...db.prepare('SELECT file FROM photos WHERE restaurant_id = ?').all(id).map(p => p.file),
    ...db.prepare('SELECT mi.photo FROM menu_items mi JOIN menu_sections ms ON ms.id = mi.section_id WHERE ms.restaurant_id = ? AND mi.photo IS NOT NULL').all(id).map(p => p.photo)
  ];
  db.prepare('DELETE FROM restaurants WHERE id = ?').run(id);
  files.forEach(deleteImage);
  logActivity(req.user.id, 'Fiche supprimée', req.restaurant.name);
  res.json({ ok: true });
});

/* ---------- Photos ---------- */
router.post('/:id/photos', uploadMany, (req, res) => {
  const files = req.files || [];
  if (!files.length) v.fail('Aucune image reçue.');
  const id = req.restaurant.id;
  const count = db.prepare('SELECT COUNT(*) AS n FROM photos WHERE restaurant_id = ?').get(id).n;
  if (count + files.length > MAX_PHOTOS) v.fail(`${MAX_PHOTOS} photos maximum par fiche (il reste ${Math.max(0, MAX_PHOTOS - count)} place(s)).`);
  const saved = files.map(saveImage);
  let order = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM photos WHERE restaurant_id = ?').get(id).m;
  const insert = db.prepare('INSERT INTO photos (restaurant_id, file, sort_order) VALUES (?, ?, ?)');
  transaction(() => saved.forEach(file => insert.run(id, file, ++order)));
  touch(id);
  logActivity(req.user.id, `${saved.length} photo(s) ajoutée(s)`, req.restaurant.name);
  res.status(201).json(restaurantDetail(id).photos);
});
router.put('/:id/photos/order', (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
  const update = db.prepare('UPDATE photos SET sort_order = ? WHERE id = ? AND restaurant_id = ?');
  transaction(() => ids.forEach((pid, i) => update.run(i, pid, req.restaurant.id)));
  touch(req.restaurant.id);
  res.json(restaurantDetail(req.restaurant.id).photos);
});
router.put('/:id/photos/:photoId', (req, res) => {
  const info = db.prepare('UPDATE photos SET caption = ? WHERE id = ? AND restaurant_id = ?').run(v.text(req.body?.caption, 'La légende', { max: 120 }), Number(req.params.photoId), req.restaurant.id);
  if (!info.changes) throw new HttpError(404, 'Photo introuvable.');
  res.json({ ok: true });
});
router.delete('/:id/photos/:photoId', (req, res) => {
  const photo = db.prepare('SELECT * FROM photos WHERE id = ? AND restaurant_id = ?').get(Number(req.params.photoId), req.restaurant.id);
  if (!photo) throw new HttpError(404, 'Photo introuvable.');
  db.prepare('DELETE FROM photos WHERE id = ?').run(photo.id);
  deleteImage(photo.file);
  touch(req.restaurant.id);
  res.json(restaurantDetail(req.restaurant.id).photos);
});

/* ---------- Menu ---------- */
const sectionOf = (req, sectionId) => {
  const s = db.prepare('SELECT * FROM menu_sections WHERE id = ? AND restaurant_id = ?').get(Number(sectionId), req.restaurant.id);
  if (!s) throw new HttpError(404, 'Rubrique introuvable.');
  return s;
};
const itemOf = (req, itemId) => {
  const i = db.prepare('SELECT mi.* FROM menu_items mi JOIN menu_sections ms ON ms.id = mi.section_id WHERE mi.id = ? AND ms.restaurant_id = ?').get(Number(itemId), req.restaurant.id);
  if (!i) throw new HttpError(404, 'Plat introuvable.');
  return i;
};
const menuResponse = (req, res) => { touch(req.restaurant.id); res.json(restaurantDetail(req.restaurant.id).menu); };
const ITEM_TAGS = ['veggie', 'vegan', 'spicy', 'gluten-free', 'new', 'chef', 'halal'];

router.post('/:id/menu/sections', (req, res) => {
  const order = db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM menu_sections WHERE restaurant_id = ?').get(req.restaurant.id).n;
  const names = (Array.isArray(req.body?.names) ? req.body.names : [req.body?.name]).map(n => v.text(n, 'Le nom de la rubrique', { max: 60, required: true }));
  const insert = db.prepare('INSERT INTO menu_sections (restaurant_id, name, sort_order) VALUES (?, ?, ?)');
  transaction(() => names.forEach((name, i) => insert.run(req.restaurant.id, name, order + i)));
  menuResponse(req, res);
});
router.put('/:id/menu/sections/order', (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
  const update = db.prepare('UPDATE menu_sections SET sort_order = ? WHERE id = ? AND restaurant_id = ?');
  transaction(() => ids.forEach((sid, i) => update.run(i, sid, req.restaurant.id)));
  menuResponse(req, res);
});
router.put('/:id/menu/sections/:sectionId', (req, res) => {
  const s = sectionOf(req, req.params.sectionId);
  db.prepare('UPDATE menu_sections SET name = ? WHERE id = ?').run(v.text(req.body?.name, 'Le nom de la rubrique', { max: 60, required: true }), s.id);
  menuResponse(req, res);
});
router.delete('/:id/menu/sections/:sectionId', (req, res) => {
  const s = sectionOf(req, req.params.sectionId);
  const photos = db.prepare('SELECT photo FROM menu_items WHERE section_id = ? AND photo IS NOT NULL').all(s.id).map(i => i.photo);
  db.prepare('DELETE FROM menu_sections WHERE id = ?').run(s.id);
  photos.forEach(deleteImage);
  menuResponse(req, res);
});

function readItem(body) {
  return {
    name: v.text(body.name, 'Le nom du plat', { max: 80, required: true }),
    description: v.text(body.description, 'La description', { max: 300, multiline: true }),
    price: v.number(body.price, 'Le prix', { min: 0, max: 100000 }),
    tags: JSON.stringify(v.idList(body.tags, ITEM_TAGS, 'Étiquette')),
    available: body.available === undefined ? 1 : (v.bool(body.available) ? 1 : 0)
  };
}
router.post('/:id/menu/items', (req, res) => {
  const s = sectionOf(req, req.body?.sectionId);
  const item = readItem(req.body || {});
  const order = db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM menu_items WHERE section_id = ?').get(s.id).n;
  const id = db.prepare('INSERT INTO menu_items (section_id, name, description, price, tags, available, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(s.id, item.name, item.description, item.price, item.tags, item.available, order).lastInsertRowid;
  touch(req.restaurant.id);
  res.status(201).json({ id: Number(id), menu: restaurantDetail(req.restaurant.id).menu });
});
router.put('/:id/menu/items/order', (req, res) => {
  const s = sectionOf(req, req.body?.sectionId);
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
  const update = db.prepare('UPDATE menu_items SET sort_order = ?, section_id = ? WHERE id = ? AND section_id IN (SELECT id FROM menu_sections WHERE restaurant_id = ?)');
  transaction(() => ids.forEach((iid, i) => update.run(i, s.id, iid, req.restaurant.id)));
  menuResponse(req, res);
});
router.put('/:id/menu/items/:itemId', (req, res) => {
  const current = itemOf(req, req.params.itemId);
  const body = req.body || {};
  if (Object.keys(body).length === 1 && 'available' in body) {
    db.prepare('UPDATE menu_items SET available = ? WHERE id = ?').run(v.bool(body.available) ? 1 : 0, current.id);
    return menuResponse(req, res);
  }
  const item = readItem(body);
  const sectionId = body.sectionId ? sectionOf(req, body.sectionId).id : current.section_id;
  db.prepare('UPDATE menu_items SET name = ?, description = ?, price = ?, tags = ?, available = ?, section_id = ? WHERE id = ?')
    .run(item.name, item.description, item.price, item.tags, item.available, sectionId, current.id);
  menuResponse(req, res);
});
router.delete('/:id/menu/items/:itemId', (req, res) => {
  const item = itemOf(req, req.params.itemId);
  db.prepare('DELETE FROM menu_items WHERE id = ?').run(item.id);
  deleteImage(item.photo);
  menuResponse(req, res);
});
router.post('/:id/menu/items/:itemId/photo', uploadOne, (req, res) => {
  const item = itemOf(req, req.params.itemId);
  if (!req.file) v.fail('Aucune image reçue.');
  const file = saveImage(req.file);
  db.prepare('UPDATE menu_items SET photo = ? WHERE id = ?').run(file, item.id);
  deleteImage(item.photo);
  menuResponse(req, res);
});
router.delete('/:id/menu/items/:itemId/photo', (req, res) => {
  const item = itemOf(req, req.params.itemId);
  db.prepare('UPDATE menu_items SET photo = NULL WHERE id = ?').run(item.id);
  deleteImage(item.photo);
  menuResponse(req, res);
});

/* ---------- Promotions ---------- */
function readPromo(body) {
  const startDate = v.date(body.startDate, 'La date de début');
  const endDate = v.date(body.endDate, 'La date de fin');
  if (startDate && endDate && endDate < startDate) v.fail('La date de fin doit être après la date de début.');
  const days = Array.isArray(body.days) ? [...new Set(body.days.map(Number))].filter(d => Number.isInteger(d) && d >= 0 && d <= 6).sort() : [];
  return {
    title: v.text(body.title, 'Le titre', { max: 60, required: true }),
    description: v.text(body.description, 'Les conditions', { max: 300, multiline: true }),
    startDate, endDate, days: JSON.stringify(days.length === 7 ? [] : days),
    active: body.active === undefined ? 1 : (v.bool(body.active) ? 1 : 0)
  };
}
const promoResponse = (req, res, status = 200) => { touch(req.restaurant.id); res.status(status).json(restaurantDetail(req.restaurant.id).promotions); };
const promoOf = (req, pid) => {
  const p = db.prepare('SELECT * FROM promotions WHERE id = ? AND restaurant_id = ?').get(Number(pid), req.restaurant.id);
  if (!p) throw new HttpError(404, 'Promotion introuvable.');
  return p;
};
router.post('/:id/promotions', (req, res) => {
  const p = readPromo(req.body || {});
  db.prepare('INSERT INTO promotions (restaurant_id, title, description, start_date, end_date, days, active) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(req.restaurant.id, p.title, p.description, p.startDate, p.endDate, p.days, p.active);
  logActivity(req.user.id, 'Promotion créée', `${req.restaurant.name} — ${p.title}`);
  promoResponse(req, res, 201);
});
router.put('/:id/promotions/:promoId', (req, res) => {
  const current = promoOf(req, req.params.promoId);
  const body = req.body || {};
  if (Object.keys(body).length === 1 && 'active' in body) {
    db.prepare('UPDATE promotions SET active = ? WHERE id = ?').run(v.bool(body.active) ? 1 : 0, current.id);
    return promoResponse(req, res);
  }
  const p = readPromo(body);
  db.prepare('UPDATE promotions SET title = ?, description = ?, start_date = ?, end_date = ?, days = ?, active = ? WHERE id = ?')
    .run(p.title, p.description, p.startDate, p.endDate, p.days, p.active, current.id);
  promoResponse(req, res);
});
router.delete('/:id/promotions/:promoId', (req, res) => {
  const p = promoOf(req, req.params.promoId);
  db.prepare('DELETE FROM promotions WHERE id = ?').run(p.id);
  promoResponse(req, res);
});

/* ---------- Statistiques (vues de la fiche, clics de contact) ---------- */
router.get('/:id/stats', (req, res) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
  const tz = db.prepare('SELECT time_zone FROM cities WHERE id = ?').get(req.restaurant.city_id).time_zone;
  const end = new Date(`${cityToday(tz).date}T00:00:00Z`);
  const series = Array.from({ length: days }, (_, i) => new Date(end.getTime() - (days - 1 - i) * 86400000).toISOString().slice(0, 10));
  const rows = Object.fromEntries(db.prepare('SELECT day, views, contacts FROM stats WHERE restaurant_id = ? AND day >= ?').all(req.restaurant.id, series[0]).map(r => [r.day, r]));
  res.json(series.map(day => ({ day, views: rows[day]?.views || 0, contacts: rows[day]?.contacts || 0 })));
});

module.exports = router;
