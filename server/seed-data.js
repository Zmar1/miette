/* ==========================================================================
   Données initiales — TOUT EST FICTIF (noms, notes, téléphones, promotions).
   Utilisées uniquement pour remplir la base SQLite au premier démarrage
   (voir server/db.js). Ensuite, tout se gère depuis /admin et /pro.
   ========================================================================== */

const APP_CONFIG = {
  demo: true,                       // true : les appels / WhatsApp sont simulés (numéros fictifs)
  defaultCity: 'paris',
  contact: {
    email: 'contact@example.com',   // reçoit les propositions d'adresses (modifiable dans /admin → Paramètres)
    whatsapp: ''
  }
};

/* ---------- Villes / zones couvertes ---------- */
const CITIES = {
  paris: {
    name: { fr: 'Paris' }, country: { fr: 'France' },
    center: [48.8615, 2.355], zoom: 14, radiusKm: 30, timeZone: 'Europe/Paris',
    currency: '€', priceLabels: ['€', '€€', '€€€'],
    searchHint: { fr: 'Pizza, Marais, brunch…' }
  },
  luxembourg: {
    name: { fr: 'Luxembourg' }, country: { fr: 'Luxembourg' },
    center: [49.6116, 6.1319], zoom: 14, radiusKm: 25, timeZone: 'Europe/Luxembourg',
    currency: '€', priceLabels: ['€', '€€', '€€€'],
    searchHint: { fr: 'Judd, Grund, sushi…' }
  },
  bruxelles: {
    name: { fr: 'Bruxelles' }, country: { fr: 'Belgique' },
    center: [50.8466, 4.3528], zoom: 14, radiusKm: 25, timeZone: 'Europe/Brussels',
    currency: '€', priceLabels: ['€', '€€', '€€€'],
    searchHint: { fr: 'Moules-frites, gaufre, Flagey…' }
  }
};

/* ---------- Catégories (envies) ---------- */
const CATEGORIES = [
  { id: 'all', emoji: '✳', fr: 'Tout' },
  { id: 'french', emoji: '🥐', fr: 'Français' },
  { id: 'belgian', emoji: '🦪', fr: 'Belge' },
  { id: 'luxembourgish', emoji: '🥔', fr: 'Luxembourgeois' },
  { id: 'fries', emoji: '🍟', fr: 'Friterie' },
  { id: 'italian', emoji: '🍝', fr: 'Italien' },
  { id: 'burger', emoji: '🍔', fr: 'Burger' },
  { id: 'japanese', emoji: '🍣', fr: 'Japonais' },
  { id: 'african', emoji: '🍲', fr: 'Africain' },
  { id: 'vegetarian', emoji: '🥑', fr: 'Végétarien' },
  { id: 'brunch', emoji: '☀️', fr: 'Brunch' },
  { id: 'cafe', emoji: '☕', fr: 'Café' },
  { id: 'pastry', emoji: '🧇', fr: 'Gaufres & douceurs' }
];

/* ---------- Services / critères pratiques ---------- */
const SERVICES = [
  { id: 'dine-in', icon: '🍽️', fr: 'Sur place' },
  { id: 'takeaway', icon: '🥡', fr: 'À emporter' },
  { id: 'delivery', icon: '🛵', fr: 'Livraison' },
  { id: 'terrace', icon: '🌿', fr: 'Terrasse' },
  { id: 'family', icon: '👨‍👩‍👧', fr: 'Familial' },
  { id: 'veggie', icon: '🥗', fr: 'Options végé' },
  { id: 'no-alcohol', icon: '🧃', fr: 'Sans alcool' },
  { id: 'wifi', icon: '📶', fr: 'Wi-Fi' },
  { id: 'ac', icon: '❄️', fr: 'Climatisé' },
  { id: 'parking', icon: '🅿️', fr: 'Parking' },
  { id: 'card', icon: '💳', fr: 'Carte bancaire' },
  { id: 'accessible', icon: '♿', fr: 'Accessible PMR' }
];

/* ---------- Horaires ----------
   Tableau de 7 jours, index 0 = dimanche … 6 = samedi.
   Chaque jour = liste de plages ['HH:MM', 'HH:MM'] ; une fermeture « avant » l'ouverture
   signifie après minuit (ex. ['18:00', '01:00']). Liste vide = fermé. */
const weekly = (ranges, except = {}) => Array.from({ length: 7 }, (_, day) => except[day] ?? ranges);
const LUNCH_DINNER = [['12:00', '14:30'], ['19:00', '23:00']];

/* ---------- Restaurants ----------
   art: true → illustration disponible dans illustrations.svg (sinon pastille emoji). */
const restaurants = [
  /* ===== Paris ===== */
  { id: 'basilico', city: 'paris', art: true, name: 'Basilico', category: 'italian', emoji: '🍝', rating: 4.8, reviews: 312, neighborhood: 'Le Marais', address: '12 rue des Francs-Bourgeois, Paris', lat: 48.8578, lng: 2.3583, priceLevel: 2, avgPrice: 28, offer: '−20% sur la carte', badge: 'Coup de cœur', logo: 'Ba', color: '#b55b40', phone: '+33 1 00 00 00 01', whatsapp: false, hours: weekly(LUNCH_DINNER, { 1: [] }), services: ['dine-in', 'takeaway', 'terrace', 'veggie', 'card'], specialties: ['Burrata crémeuse', 'Pâtes fraîches au pesto', 'Tiramisu maison'] },
  { id: 'bonnie', city: 'paris', art: true, name: 'Bonnie & Bun', category: 'burger', emoji: '🍔', rating: 4.7, reviews: 540, neighborhood: 'République', address: '22 rue du Faubourg du Temple, Paris', lat: 48.8685, lng: 2.3670, priceLevel: 2, avgPrice: 18, offer: '', badge: 'Très apprécié', logo: 'B&B', color: '#d99b42', phone: '+33 1 00 00 00 02', whatsapp: false, hours: weekly([['11:30', '23:30']]), services: ['dine-in', 'takeaway', 'delivery', 'card'], specialties: ['Smash burger', 'Frites maison', 'Milkshake'] },
  { id: 'sakura', city: 'paris', art: true, name: 'Sakura House', category: 'japanese', emoji: '🍣', rating: 4.9, reviews: 221, neighborhood: 'Canal Saint-Martin', address: '34 quai de Valmy, Paris', lat: 48.8721, lng: 2.3631, priceLevel: 3, avgPrice: 45, offer: 'Menu midi à 18€', badge: 'Pépite', logo: '桜', color: '#d38a82', phone: '+33 1 00 00 00 03', whatsapp: false, hours: weekly(LUNCH_DINNER, { 0: [] }), services: ['dine-in', 'takeaway', 'card', 'no-alcohol'], specialties: ['Omakase', 'Chirashi saumon', 'Mochi glacé'] },
  { id: 'jardin', city: 'paris', art: true, name: 'Le Jardin Sauvage', category: 'vegetarian', emoji: '🥑', rating: 4.8, reviews: 189, neighborhood: 'Bastille', address: '8 rue de Charonne, Paris', lat: 48.8531, lng: 2.3721, priceLevel: 2, avgPrice: 24, offer: '−15% ce soir', badge: 'De saison', logo: 'JS', color: '#68815a', phone: '+33 1 00 00 00 04', whatsapp: false, hours: weekly([['12:00', '15:00'], ['19:00', '22:30']]), services: ['dine-in', 'takeaway', 'veggie', 'terrace', 'accessible', 'card'], specialties: ['Bowl de saison', 'Curry de légumes', 'Carrot cake'] },
  { id: 'comptoir', city: 'paris', art: true, name: 'Le Petit Comptoir', category: 'french', emoji: '🥐', rating: 4.6, reviews: 402, neighborhood: 'Saint-Germain', address: '18 rue de Buci, Paris', lat: 48.8535, lng: 2.3378, priceLevel: 2, avgPrice: 32, offer: '', badge: 'Bistrot de quartier', logo: 'PC', color: '#476579', phone: '+33 1 00 00 00 05', whatsapp: false, hours: weekly([['08:00', '23:30']]), services: ['dine-in', 'terrace', 'card'], specialties: ['Œuf mayo', 'Bœuf bourguignon', 'Crème brûlée'] },
  { id: 'soleil', city: 'paris', art: true, name: 'Maison Soleil', category: 'brunch', emoji: '☀️', rating: 4.7, reviews: 276, neighborhood: 'Oberkampf', address: '45 rue Oberkampf, Paris', lat: 48.8638, lng: 2.3747, priceLevel: 2, avgPrice: 26, offer: 'Boisson offerte', badge: 'Brunch all day', logo: 'MS', color: '#cf995c', phone: '+33 1 00 00 00 06', whatsapp: false, hours: weekly([['09:00', '17:00']], { 1: [] }), services: ['dine-in', 'veggie', 'family', 'wifi', 'card'], specialties: ['Pancakes', 'Avocado toast', 'Granola maison'] },
  { id: 'nona', city: 'paris', art: true, name: 'Chez Nona', category: 'italian', emoji: '🍝', rating: 4.8, reviews: 358, neighborhood: 'Montorgueil', address: '16 rue Montorgueil, Paris', lat: 48.8651, lng: 2.3475, priceLevel: 2, avgPrice: 27, offer: '', badge: 'Fait maison', logo: 'N', color: '#b45449', phone: '+33 1 00 00 00 07', whatsapp: false, hours: weekly(LUNCH_DINNER), services: ['dine-in', 'takeaway', 'delivery', 'family', 'card'], specialties: ['Pizza napolitaine', 'Lasagnes de Nona', 'Panna cotta'] },
  { id: 'miso', city: 'paris', art: true, name: 'Miso Miso', category: 'japanese', emoji: '🍣', rating: 4.7, reviews: 197, neighborhood: 'Opéra', address: '9 rue Sainte-Anne, Paris', lat: 48.8684, lng: 2.3361, priceLevel: 2, avgPrice: 19, offer: '−10% au déjeuner', badge: 'À découvrir', logo: '味', color: '#345f54', phone: '+33 1 00 00 00 08', whatsapp: false, hours: weekly([['11:30', '15:00'], ['18:30', '22:30']]), services: ['dine-in', 'takeaway', 'delivery', 'card'], specialties: ['Ramen miso', 'Gyoza', 'Onigiri'] },

  /* ===== Luxembourg ===== */
  { id: 'stuff-grund', city: 'luxembourg', name: 'A Stuff vum Grund', category: 'luxembourgish', emoji: '🥔', rating: 4.8, reviews: 236, neighborhood: 'Grund', address: 'Montée fictive du Grund, Luxembourg', lat: 49.6085, lng: 6.1365, priceLevel: 2, avgPrice: 32, offer: 'Crémant offert au dessert', badge: 'Cuisine du terroir', logo: 'SG', color: '#6d4c3d', phone: '+352 20 00 00 01', whatsapp: false, hours: weekly(LUNCH_DINNER, { 1: [] }), services: ['dine-in', 'terrace', 'family', 'card'], specialties: ['Judd mat Gaardebounen', 'Bouneschlupp', 'Gromperekichelcher'] },
  { id: 'rives-clausen', city: 'luxembourg', name: 'Brasserie des Rives', category: 'french', emoji: '🥐', rating: 4.6, reviews: 318, neighborhood: 'Clausen', address: 'Rue fictive de Clausen, Luxembourg', lat: 49.6138, lng: 6.1430, priceLevel: 2, avgPrice: 30, offer: '', badge: 'Au bord de l’Alzette', logo: 'BR', color: '#3f5e73', phone: '+352 20 00 00 02', whatsapp: false, hours: weekly([['11:30', '23:00']]), services: ['dine-in', 'terrace', 'card', 'accessible'], specialties: ['Moules au riesling', 'Entrecôte frites', 'Quetschentaart'] },
  { id: 'kaze-kirchberg', city: 'luxembourg', name: 'Kaze Sushi', category: 'japanese', emoji: '🍣', rating: 4.7, reviews: 174, neighborhood: 'Kirchberg', address: 'Avenue fictive, Kirchberg, Luxembourg', lat: 49.6280, lng: 6.1600, priceLevel: 3, avgPrice: 42, offer: 'Menu midi à 19€', badge: 'Pause déj’ express', logo: '風', color: '#2f5d62', phone: '+352 20 00 00 03', whatsapp: true, hours: weekly([['11:30', '14:30'], ['18:30', '22:30']], { 0: [] }), services: ['dine-in', 'takeaway', 'delivery', 'ac', 'card'], specialties: ['Plateau maki', 'Chirashi', 'Ramen tonkotsu'] },
  { id: 'bol-vert', city: 'luxembourg', name: 'Bol Vert', category: 'vegetarian', emoji: '🥑', rating: 4.7, reviews: 142, neighborhood: 'Limpertsberg', address: 'Rue fictive, Limpertsberg, Luxembourg', lat: 49.6230, lng: 6.1200, priceLevel: 2, avgPrice: 18, offer: '−15% à emporter', badge: 'Bio & local', logo: 'BV', color: '#5f7d4e', phone: '+352 20 00 00 04', whatsapp: true, hours: weekly([['11:00', '15:00'], ['18:00', '21:30']], { 0: [] }), services: ['dine-in', 'takeaway', 'delivery', 'veggie', 'wifi', 'card'], specialties: ['Bowl Buddha', 'Soupe du jour', 'Brownie vegan'] },
  { id: 'trattoria-gare', city: 'luxembourg', name: 'Trattoria Lussemburgo', category: 'italian', emoji: '🍕', rating: 4.5, reviews: 401, neighborhood: 'Gare', address: 'Avenue fictive de la Gare, Luxembourg', lat: 49.6005, lng: 6.1335, priceLevel: 2, avgPrice: 24, offer: '', badge: 'Pizza au feu de bois', logo: 'TL', color: '#a8473b', phone: '+352 20 00 00 05', whatsapp: false, hours: weekly(LUNCH_DINNER), services: ['dine-in', 'takeaway', 'delivery', 'family', 'card'], specialties: ['Pizza diavola', 'Vitello tonnato', 'Tiramisu'] },
  { id: 'kaffi-kleeschen', city: 'luxembourg', name: 'Kaffi Kleeschen', category: 'cafe', emoji: '☕', rating: 4.6, reviews: 289, neighborhood: 'Ville-Haute', address: 'Rue fictive, Ville-Haute, Luxembourg', lat: 49.6112, lng: 6.1302, priceLevel: 1, avgPrice: 12, offer: '', badge: 'Pâtisseries maison', logo: 'KK', color: '#8a6a4f', phone: '+352 20 00 00 06', whatsapp: false, hours: weekly([['07:30', '19:00']], { 0: [['09:00', '18:00']] }), services: ['dine-in', 'takeaway', 'terrace', 'family', 'wifi', 'card'], specialties: ['Bretzel', 'Tarte aux quetsches', 'Tartine au kachkéis'] },
  { id: 'smash-hollerich', city: 'luxembourg', name: 'Smash Hollerich', category: 'burger', emoji: '🍔', rating: 4.5, reviews: 213, neighborhood: 'Hollerich', address: 'Rue fictive, Hollerich, Luxembourg', lat: 49.5990, lng: 6.1200, priceLevel: 2, avgPrice: 19, offer: 'Frites offertes le jeudi', badge: 'Ouvert tard le week-end', logo: 'SH', color: '#d1902f', phone: '+352 20 00 00 07', whatsapp: true, hours: weekly([['11:30', '23:00']], { 5: [['11:30', '01:00']], 6: [['11:30', '01:00']] }), services: ['dine-in', 'takeaway', 'delivery', 'card'], specialties: ['Double smash', 'Chicken burger', 'Frites cheddar'] },

  /* ===== Bruxelles ===== */
  { id: 'petit-estaminet', city: 'bruxelles', name: 'Le Petit Estaminet', category: 'belgian', emoji: '🦪', rating: 4.7, reviews: 527, neighborhood: 'Sainte-Catherine', address: 'Quai fictif, Sainte-Catherine, Bruxelles', lat: 50.8510, lng: 4.3480, priceLevel: 2, avgPrice: 30, offer: '−10% le midi en semaine', badge: 'Cuisine belge', logo: 'PE', color: '#8b3a2f', phone: '+32 2 000 00 01', whatsapp: false, hours: weekly([['12:00', '15:00'], ['18:30', '23:00']]), services: ['dine-in', 'terrace', 'family', 'card'], specialties: ['Moules-frites', 'Carbonnade flamande', 'Croquettes aux crevettes'] },
  { id: 'friterie-flagey', city: 'bruxelles', name: 'Friterie du Square', category: 'fries', emoji: '🍟', rating: 4.6, reviews: 812, neighborhood: 'Flagey', address: 'Place fictive, Ixelles, Bruxelles', lat: 50.8275, lng: 4.3720, priceLevel: 1, avgPrice: 7, offer: '', badge: 'Ouvert tard', logo: 'FS', color: '#c9932c', phone: '+32 2 000 00 02', whatsapp: false, hours: weekly([['11:30', '00:00']], { 5: [['11:30', '02:00']], 6: [['11:30', '02:00']] }), services: ['takeaway', 'family'], specialties: ['Frites sauce andalouse', 'Fricadelle', 'Mitraillette'] },
  { id: 'maison-gaufrette', city: 'bruxelles', name: 'Maison Gaufrette', category: 'pastry', emoji: '🧇', rating: 4.8, reviews: 644, neighborhood: 'Grand-Place', address: 'Rue fictive, Îlot Sacré, Bruxelles', lat: 50.8465, lng: 4.3518, priceLevel: 1, avgPrice: 6, offer: 'Chocolat chaud offert avant 11h', badge: 'Gaufre de Liège', logo: 'MG', color: '#b07a3b', phone: '+32 2 000 00 03', whatsapp: false, hours: weekly([['09:00', '22:00']]), services: ['takeaway', 'family', 'card'], specialties: ['Gaufre de Liège', 'Gaufre de Bruxelles', 'Speculoos'] },
  { id: 'bistrot-sablon', city: 'bruxelles', name: 'Bistrot du Sablon', category: 'french', emoji: '🥐', rating: 4.6, reviews: 298, neighborhood: 'Sablon', address: 'Rue fictive, Sablon, Bruxelles', lat: 50.8405, lng: 4.3560, priceLevel: 3, avgPrice: 48, offer: '', badge: 'Table élégante', logo: 'BS', color: '#3d4f6b', phone: '+32 2 000 00 04', whatsapp: false, hours: weekly(LUNCH_DINNER, { 0: [], 1: [] }), services: ['dine-in', 'terrace', 'card', 'accessible'], specialties: ['Vol-au-vent', 'Filet américain', 'Dame blanche'] },
  { id: 'saveurs-matonge', city: 'bruxelles', name: 'Saveurs de Matonge', category: 'african', emoji: '🍲', rating: 4.7, reviews: 233, neighborhood: 'Matonge', address: 'Chaussée fictive, Ixelles, Bruxelles', lat: 50.8350, lng: 4.3670, priceLevel: 1, avgPrice: 16, offer: 'Jus de bissap offert', badge: 'Généreux', logo: 'SM', color: '#a2552a', phone: '+32 2 000 00 05', whatsapp: true, hours: weekly([['12:00', '23:00']], { 1: [] }), services: ['dine-in', 'takeaway', 'delivery', 'family', 'card'], specialties: ['Poulet moambe', 'Poisson braisé', 'Bananes plantain'] },
  { id: 'racines-saint-gilles', city: 'bruxelles', name: 'Racines', category: 'vegetarian', emoji: '🥑', rating: 4.8, reviews: 187, neighborhood: 'Saint-Gilles', address: 'Rue fictive, Saint-Gilles, Bruxelles', lat: 50.8300, lng: 4.3460, priceLevel: 2, avgPrice: 20, offer: '', badge: 'De saison', logo: 'R', color: '#5c7a52', phone: '+32 2 000 00 06', whatsapp: false, hours: weekly([['12:00', '14:30'], ['18:30', '22:00']], { 0: [], 1: [] }), services: ['dine-in', 'veggie', 'terrace', 'wifi', 'card'], specialties: ['Assiette du marché', 'Stoemp aux légumes', 'Crumble'] },
  { id: 'forno-dansaert', city: 'bruxelles', name: 'Forno Dansaert', category: 'italian', emoji: '🍕', rating: 4.6, reviews: 356, neighborhood: 'Dansaert', address: 'Rue fictive Antoine Dansaert, Bruxelles', lat: 50.8500, lng: 4.3440, priceLevel: 2, avgPrice: 22, offer: '−20% le mardi', badge: 'Pâte maturée 48 h', logo: 'FD', color: '#b14d3c', phone: '+32 2 000 00 07', whatsapp: true, hours: weekly([['12:00', '14:30'], ['18:30', '23:00']]), services: ['dine-in', 'takeaway', 'delivery', 'family', 'card'], specialties: ['Pizza margherita', 'Pizza truffe', 'Cannoli'] },
  { id: 'dimanche-chatelain', city: 'bruxelles', name: 'Dimanche Matin', category: 'brunch', emoji: '☀️', rating: 4.7, reviews: 265, neighborhood: 'Châtelain', address: 'Rue fictive, Châtelain, Bruxelles', lat: 50.8235, lng: 4.3600, priceLevel: 2, avgPrice: 24, offer: 'Jus pressé offert', badge: 'Brunch tous les jours', logo: 'DM', color: '#cf995c', phone: '+32 2 000 00 08', whatsapp: false, hours: weekly([['08:30', '16:00']], { 1: [] }), services: ['dine-in', 'veggie', 'family', 'wifi', 'card'], specialties: ['Pancakes', 'Œufs Bénédicte', 'Granola maison'] }
];


module.exports = { APP_CONFIG, CITIES, CATEGORIES, SERVICES, restaurants };
