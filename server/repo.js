/* Lecture et mise en forme des données (API publique et back-office). */
const { db, parseJson, cityToday, promoState, uploadUrl, getSettings } = require('./db');

const groupBy = (rows, key) => rows.reduce((map, row) => { (map[row[key]] ||= []).push(row); return map; }, {});

function cityRows({ activeOnly = false } = {}) {
  return db.prepare(`SELECT * FROM cities ${activeOnly ? 'WHERE active = 1' : ''} ORDER BY sort_order, name`).all();
}
const cityOut = c => ({ id: c.id, name: c.name, country: c.country, lat: c.lat, lng: c.lng, zoom: c.zoom, radiusKm: c.radius_km, timeZone: c.time_zone, currency: c.currency, priceLabels: parseJson(c.price_labels, ['€', '€€', '€€€']), searchHint: c.search_hint, sortOrder: c.sort_order, active: !!c.active });
const categoryRows = () => db.prepare('SELECT * FROM categories ORDER BY sort_order, label').all();
const serviceRows = () => db.prepare('SELECT * FROM services ORDER BY sort_order, label').all();

const promoOut = (p, today) => ({ id: p.id, title: p.title, description: p.description, startDate: p.start_date, endDate: p.end_date, days: parseJson(p.days, []), active: !!p.active, state: promoState(p, today), createdAt: p.created_at });
const itemOut = i => ({ id: i.id, sectionId: i.section_id, name: i.name, description: i.description, price: i.price, photo: uploadUrl(i.photo), tags: parseJson(i.tags, []), available: !!i.available });

function menuFor(restaurantIds, { availableOnly = false } = {}) {
  if (!restaurantIds.length) return {};
  const marks = restaurantIds.map(() => '?').join(',');
  const sections = db.prepare(`SELECT * FROM menu_sections WHERE restaurant_id IN (${marks}) ORDER BY sort_order, id`).all(...restaurantIds);
  const items = sections.length ? db.prepare(`SELECT * FROM menu_items WHERE section_id IN (${sections.map(() => '?').join(',')}) ${availableOnly ? 'AND available = 1' : ''} ORDER BY sort_order, id`).all(...sections.map(s => s.id)) : [];
  const itemsBySection = groupBy(items, 'section_id');
  const result = {};
  for (const s of sections) (result[s.restaurant_id] ||= []).push({ id: s.id, name: s.name, items: (itemsBySection[s.id] || []).map(itemOut) });
  return result;
}

/* Données publiques : tout ce dont le site visiteur a besoin, en un seul appel. */
function publicData() {
  const settings = getSettings();
  const cities = cityRows({ activeOnly: true });
  const cityById = Object.fromEntries(cities.map(c => [c.id, c]));
  const todayByCity = Object.fromEntries(cities.map(c => [c.id, cityToday(c.time_zone)]));
  const rows = db.prepare("SELECT * FROM restaurants WHERE status = 'published' ORDER BY name").all().filter(r => cityById[r.city_id]);
  const ids = rows.map(r => r.id);
  const marks = ids.map(() => '?').join(',');
  const photos = ids.length ? groupBy(db.prepare(`SELECT * FROM photos WHERE restaurant_id IN (${marks}) ORDER BY sort_order, id`).all(...ids), 'restaurant_id') : {};
  const promos = ids.length ? groupBy(db.prepare(`SELECT * FROM promotions WHERE restaurant_id IN (${marks}) ORDER BY id`).all(...ids), 'restaurant_id') : {};
  const menus = menuFor(ids, { availableOnly: true });

  const restaurants = rows.map(r => {
    const today = todayByCity[r.city_id];
    const visiblePromos = (promos[r.id] || []).map(p => promoOut(p, today)).filter(p => p.state === 'running' || p.state === 'other-day');
    const running = visiblePromos.find(p => p.state === 'running');
    const pics = (photos[r.id] || []).map(p => ({ url: uploadUrl(p.file), caption: p.caption }));
    return {
      id: r.id, city: r.city_id, name: r.name, category: r.category_id, emoji: r.emoji, logo: r.logo || r.name.slice(0, 2), color: r.color, art: !!r.art && !pics.length,
      rating: r.rating, reviews: r.reviews, badge: r.badge, description: r.description, offer: running ? running.title : '',
      neighborhood: r.neighborhood, address: r.address, lat: r.lat, lng: r.lng, priceLevel: r.price_level, avgPrice: r.avg_price,
      phone: r.phone, whatsapp: !!r.whatsapp, website: r.website, hours: parseJson(r.hours, null), services: parseJson(r.services, []), specialties: parseJson(r.specialties, []),
      photos: pics, cover: pics[0]?.url || null,
      menu: (menus[r.id] || []).filter(s => s.items.length).map(s => ({ name: s.name, items: s.items.map(({ name, description, price, photo, tags }) => ({ name, description, price, photo, tags })) })),
      promotions: visiblePromos.map(({ title, description, days, endDate, state }) => ({ title, description, days, endDate, today: state === 'running' }))
    };
  }).filter(r => r.lat != null && r.lng != null);

  return {
    config: { demo: !!settings.demo, defaultCity: cityById[settings.defaultCity] ? settings.defaultCity : cities[0]?.id, contact: { email: settings.contactEmail, whatsapp: settings.contactWhatsapp } },
    cities: Object.fromEntries(cities.map(c => [c.id, { name: { fr: c.name }, country: { fr: c.country }, center: [c.lat, c.lng], zoom: c.zoom, radiusKm: c.radius_km, timeZone: c.time_zone, currency: c.currency, priceLabels: parseJson(c.price_labels, ['€', '€€', '€€€']), searchHint: { fr: c.search_hint } }])),
    categories: [{ id: 'all', emoji: '✳', fr: 'Tout' }, ...categoryRows().map(c => ({ id: c.id, emoji: c.emoji, fr: c.label }))],
    services: serviceRows().map(s => ({ id: s.id, icon: s.icon, fr: s.label })),
    restaurants
  };
}

/* Fiche complète pour le back-office. */
function restaurantDetail(id) {
  const r = db.prepare(`SELECT r.*, u.name AS owner_name, u.email AS owner_email, c.time_zone, c.currency, c.price_labels
    FROM restaurants r LEFT JOIN users u ON u.id = r.owner_id JOIN cities c ON c.id = r.city_id WHERE r.id = ?`).get(id);
  if (!r) return null;
  const today = cityToday(r.time_zone);
  return {
    id: r.id, cityId: r.city_id, status: r.status, name: r.name, categoryId: r.category_id, emoji: r.emoji, logo: r.logo, color: r.color, art: !!r.art,
    rating: r.rating, reviews: r.reviews, badge: r.badge, description: r.description, neighborhood: r.neighborhood, address: r.address, lat: r.lat, lng: r.lng,
    priceLevel: r.price_level, avgPrice: r.avg_price, phone: r.phone, whatsapp: !!r.whatsapp, website: r.website,
    hours: parseJson(r.hours, null), services: parseJson(r.services, []), specialties: parseJson(r.specialties, []),
    currency: r.currency, priceLabels: parseJson(r.price_labels, ['€', '€€', '€€€']),
    owner: r.owner_id ? { id: r.owner_id, name: r.owner_name, email: r.owner_email } : null,
    photos: db.prepare('SELECT * FROM photos WHERE restaurant_id = ? ORDER BY sort_order, id').all(id).map(p => ({ id: p.id, url: uploadUrl(p.file), caption: p.caption })),
    menu: menuFor([id])[id] || [],
    promotions: db.prepare('SELECT * FROM promotions WHERE restaurant_id = ? ORDER BY active DESC, id DESC').all(id).map(p => promoOut(p, today)),
    createdAt: r.created_at, updatedAt: r.updated_at
  };
}

/* Liste résumée (tableaux du back-office). */
function restaurantSummaries(where = '', params = []) {
  const rows = db.prepare(`SELECT r.id, r.name, r.city_id, r.status, r.category_id, r.emoji, r.color, r.updated_at, r.owner_id, u.name AS owner_name,
      c.name AS city_name, c.time_zone,
      (SELECT file FROM photos p WHERE p.restaurant_id = r.id ORDER BY sort_order, id LIMIT 1) AS cover,
      (SELECT COUNT(*) FROM menu_items mi JOIN menu_sections ms ON ms.id = mi.section_id WHERE ms.restaurant_id = r.id) AS menu_count,
      (SELECT COUNT(*) FROM photos p WHERE p.restaurant_id = r.id) AS photo_count
    FROM restaurants r JOIN cities c ON c.id = r.city_id LEFT JOIN users u ON u.id = r.owner_id ${where} ORDER BY r.updated_at DESC, r.name`).all(...params);
  const promos = groupBy(db.prepare('SELECT * FROM promotions').all(), 'restaurant_id');
  return rows.map(r => ({
    id: r.id, name: r.name, cityId: r.city_id, cityName: r.city_name, status: r.status, categoryId: r.category_id, emoji: r.emoji, color: r.color,
    owner: r.owner_id ? { id: r.owner_id, name: r.owner_name } : null, cover: uploadUrl(r.cover), menuCount: r.menu_count, photoCount: r.photo_count,
    runningPromos: (promos[r.id] || []).filter(p => promoState(p, cityToday(r.time_zone)) === 'running').length, updatedAt: r.updated_at
  }));
}

module.exports = { publicData, restaurantDetail, restaurantSummaries, cityRows, cityOut, categoryRows, serviceRows, promoOut, itemOut };
