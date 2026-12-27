/* Remplit une base vide avec les données de démonstration et crée les comptes initiaux. */
const { db, transaction, saveSettings, getSettings } = require('./db');
const { hashPassword } = require('./auth');
const seed = require('./seed-data');

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@miette.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin-miette';
const DEMO_PRO_EMAIL = 'pro@miette.local';
const DEMO_PRO_PASSWORD = 'pro-miette';

function seedIfEmpty() {
  if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) return;

  transaction(() => {
    saveSettings({ ...getSettings(), demo: seed.APP_CONFIG.demo, contactEmail: seed.APP_CONFIG.contact.email, contactWhatsapp: seed.APP_CONFIG.contact.whatsapp, defaultCity: seed.APP_CONFIG.defaultCity });

    const insertCity = db.prepare(`INSERT INTO cities (id, name, country, lat, lng, zoom, radius_km, time_zone, currency, price_labels, search_hint, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    Object.entries(seed.CITIES).forEach(([id, c], i) => insertCity.run(id, c.name.fr, c.country.fr, c.center[0], c.center[1], c.zoom, c.radiusKm, c.timeZone, c.currency, JSON.stringify(c.priceLabels), c.searchHint.fr, i));

    const insertCategory = db.prepare('INSERT INTO categories (id, label, emoji, sort_order) VALUES (?, ?, ?, ?)');
    seed.CATEGORIES.filter(c => c.id !== 'all').forEach((c, i) => insertCategory.run(c.id, c.fr, c.emoji, i));

    const insertService = db.prepare('INSERT INTO services (id, label, icon, sort_order) VALUES (?, ?, ?, ?)');
    seed.SERVICES.forEach((s, i) => insertService.run(s.id, s.fr, s.icon, i));

    const insertUser = db.prepare('INSERT INTO users (email, name, role, password_hash, must_change_password) VALUES (?, ?, ?, ?, ?)');
    insertUser.run(ADMIN_EMAIL, 'Administrateur', 'admin', hashPassword(ADMIN_PASSWORD), process.env.ADMIN_PASSWORD ? 0 : 1);
    const proId = Number(insertUser.run(DEMO_PRO_EMAIL, 'Giulia Rossi', 'pro', hashPassword(DEMO_PRO_PASSWORD), 0).lastInsertRowid);
    const demoOwned = new Set(['basilico', 'nona']);

    const insertRestaurant = db.prepare(`INSERT INTO restaurants (id, city_id, owner_id, status, name, category_id, emoji, logo, color, art, rating, reviews, badge, description,
      neighborhood, address, lat, lng, price_level, avg_price, phone, whatsapp, hours, services, specialties) VALUES (?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    const insertPromo = db.prepare('INSERT INTO promotions (restaurant_id, title) VALUES (?, ?)');
    const insertSection = db.prepare('INSERT INTO menu_sections (restaurant_id, name, sort_order) VALUES (?, ?, 0)');
    const insertItem = db.prepare('INSERT INTO menu_items (section_id, name, price, sort_order) VALUES (?, ?, ?, ?)');
    const ratios = [0.45, 0.7, 0.3];

    for (const r of seed.restaurants) {
      insertRestaurant.run(r.id, r.city, demoOwned.has(r.id) ? proId : null, r.name, r.category, r.emoji, r.logo, r.color, r.art ? 1 : 0, r.rating, r.reviews, r.badge,
        r.neighborhood, r.address, r.lat, r.lng, r.priceLevel, r.avgPrice, r.phone, r.whatsapp ? 1 : 0, JSON.stringify(r.hours), JSON.stringify(r.services), JSON.stringify(r.specialties));
      if (r.offer) insertPromo.run(r.id, r.offer);
      if (r.specialties?.length) {
        const sectionId = insertSection.run(r.id, 'Nos spécialités').lastInsertRowid;
        r.specialties.forEach((name, i) => insertItem.run(sectionId, name, Math.max(3, Math.round(r.avgPrice * ratios[i % 3] * 2) / 2), i));
      }
    }

    db.prepare(`INSERT INTO submissions (type, name, city, category, area, message, owner) VALUES ('suggest', 'Le Comptoir Fictif', 'paris', 'french', '11 rue Imaginaire, Paris', 'Super bistrot, à ajouter !', 0)`).run();
    db.prepare(`INSERT INTO submissions (type, restaurant_id, name, city, category, area, message) VALUES ('report', 'sakura', 'Sakura House', 'paris', 'japanese', '34 quai de Valmy, Paris', 'Fermé le lundi midi désormais.')`).run();
  });

  console.log('\n  ✳ Base initialisée avec les données de démonstration.');
  console.log(`    Admin : ${ADMIN_EMAIL} / ${process.env.ADMIN_PASSWORD ? '(ADMIN_PASSWORD)' : ADMIN_PASSWORD}`);
  console.log(`    Pro   : ${DEMO_PRO_EMAIL} / ${DEMO_PRO_PASSWORD}\n`);
}

module.exports = { seedIfEmpty, DEMO_ACCOUNTS: { admin: { email: ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD ? null : ADMIN_PASSWORD }, pro: { email: DEMO_PRO_EMAIL, password: DEMO_PRO_PASSWORD } } };
