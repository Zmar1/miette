/* ==========================================================================
   Données de la démo — TOUT EST FICTIF (noms, notes, téléphones, promotions).
   En production, ce fichier sera remplacé par une API ou une base de données
   (voir README.md, section « Schéma des données »).
   ========================================================================== */

const APP_CONFIG = {
  demo: true,                       // true : les appels / WhatsApp sont simulés (numéros fictifs)
  defaultCity: 'paris',
  contact: {
    email: 'contact@example.com',   // à remplacer : reçoit les propositions d'adresses
    whatsapp: ''                    // ex. '21620000000' (format international sans « + ») — prioritaire si renseigné
  },
  // Périodes de Ramadan : les restaurants ayant des « ramadanHours » basculent automatiquement.
  // Dates approximatives, à confirmer chaque année (observation lunaire).
  ramadan: [{ start: '2027-02-08', end: '2027-03-09' }]
};

/* ---------- Villes / zones couvertes ---------- */
const CITIES = {
  paris: {
    name: { fr: 'Paris', ar: 'باريس' }, country: { fr: 'France', ar: 'فرنسا' },
    center: [48.8615, 2.355], zoom: 14, radiusKm: 30, timeZone: 'Europe/Paris',
    currency: '€', priceLabels: ['€', '€€', '€€€'],
    searchHint: { fr: 'Pizza, Marais, brunch…', ar: 'بيتزا، برانش…' }
  },
  tunis: {
    name: { fr: 'Grand Tunis', ar: 'تونس الكبرى' }, country: { fr: 'Tunisie', ar: 'تونس' },
    center: [36.835, 10.24], zoom: 12, radiusKm: 35, timeZone: 'Africa/Tunis',
    currency: 'DT', priceLabels: ['< 15 DT', '15–40 DT', '> 40 DT'],
    searchHint: { fr: 'Lablabi, La Marsa, couscous…', ar: 'لبلابي، المرسى، كسكسي…' }
  },
  sousse: {
    name: { fr: 'Sousse', ar: 'سوسة' }, country: { fr: 'Tunisie', ar: 'تونس' },
    center: [35.85, 10.62], zoom: 13, radiusKm: 25, timeZone: 'Africa/Tunis',
    currency: 'DT', priceLabels: ['< 15 DT', '15–40 DT', '> 40 DT'],
    searchHint: { fr: 'Chapati, poisson, médina…', ar: 'شباتي، سمك، المدينة…' }
  }
};

/* ---------- Catégories (envies) ---------- */
const CATEGORIES = [
  { id: 'all', emoji: '✳', fr: 'Tout', ar: 'الكل' },
  { id: 'tunisian', emoji: '🥘', fr: 'Tunisien', ar: 'تونسي' },
  { id: 'street', emoji: '🥙', fr: 'Street food', ar: 'أكلة سريعة شعبية' },
  { id: 'grill', emoji: '🍢', fr: 'Grillades', ar: 'مشاوي' },
  { id: 'fish', emoji: '🐟', fr: 'Poisson', ar: 'سمك' },
  { id: 'italian', emoji: '🍝', fr: 'Italien', ar: 'إيطالي' },
  { id: 'burger', emoji: '🍔', fr: 'Burger', ar: 'برغر' },
  { id: 'japanese', emoji: '🍣', fr: 'Japonais', ar: 'ياباني' },
  { id: 'vegetarian', emoji: '🥑', fr: 'Végétarien', ar: 'نباتي' },
  { id: 'french', emoji: '🥐', fr: 'Français', ar: 'فرنسي' },
  { id: 'brunch', emoji: '☀️', fr: 'Brunch', ar: 'برانش' },
  { id: 'cafe', emoji: '☕', fr: 'Café', ar: 'مقهى' },
  { id: 'pastry', emoji: '🍰', fr: 'Pâtisserie', ar: 'حلويات' }
];

/* ---------- Services / critères pratiques ---------- */
const SERVICES = [
  { id: 'dine-in', icon: '🍽️', fr: 'Sur place', ar: 'في المكان' },
  { id: 'takeaway', icon: '🥡', fr: 'À emporter', ar: 'للأخذ' },
  { id: 'delivery', icon: '🛵', fr: 'Livraison', ar: 'توصيل' },
  { id: 'terrace', icon: '🌿', fr: 'Terrasse', ar: 'تراس' },
  { id: 'family', icon: '👨‍👩‍👧', fr: 'Familial', ar: 'عائلي' },
  { id: 'veggie', icon: '🥗', fr: 'Options végé', ar: 'خيارات نباتية' },
  { id: 'no-alcohol', icon: '🧃', fr: 'Sans alcool', ar: 'بدون كحول' },
  { id: 'wifi', icon: '📶', fr: 'Wi-Fi', ar: 'واي فاي' },
  { id: 'ac', icon: '❄️', fr: 'Climatisé', ar: 'مكيّف' },
  { id: 'parking', icon: '🅿️', fr: 'Parking', ar: 'موقف سيارات' },
  { id: 'card', icon: '💳', fr: 'Carte bancaire', ar: 'الدفع بالبطاقة' },
  { id: 'accessible', icon: '♿', fr: 'Accessible PMR', ar: 'مهيأ لذوي الإعاقة' }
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

  /* ===== Grand Tunis ===== */
  { id: 'dar-jasmin', city: 'tunis', name: 'Dar Jasmin', category: 'tunisian', emoji: '🥘', rating: 4.8, reviews: 214, neighborhood: 'Médina', address: 'Rue fictive de la Médina, Tunis', lat: 36.7983, lng: 10.1712, priceLevel: 2, avgPrice: 35, offer: 'Thé à la menthe offert', badge: 'Maison d’hôtes', logo: 'DJ', color: '#2f6f8f', phone: '+216 71 000 001', whatsapp: true, hours: weekly([['12:00', '16:00'], ['19:00', '23:00']], { 0: [] }), ramadanHours: weekly([['18:00', '23:30']]), services: ['dine-in', 'family', 'no-alcohol', 'ac', 'card'], specialties: ['Couscous à l’agneau', 'Mloukhia', 'Brik à l’œuf'] },
  { id: 'lablabi-hedi', city: 'tunis', name: 'Lablabi Chez Hédi', category: 'street', emoji: '🥣', rating: 4.6, reviews: 488, neighborhood: 'Centre-ville', address: 'Rue fictive, Bab Bhar, Tunis', lat: 36.7995, lng: 10.1790, priceLevel: 1, avgPrice: 6, offer: '', badge: 'Petit prix', logo: 'H', color: '#b0702c', phone: '+216 71 000 002', whatsapp: false, hours: weekly([['06:00', '15:00']]), ramadanHours: weekly([['20:00', '02:00']]), services: ['dine-in', 'takeaway', 'no-alcohol'], specialties: ['Lablabi', 'Fricassé', 'Kafteji'] },
  { id: 'dar-khalti', city: 'tunis', name: 'Dar Khalti', category: 'tunisian', emoji: '🥘', rating: 4.7, reviews: 301, neighborhood: 'Lafayette', address: 'Rue fictive, Lafayette, Tunis', lat: 36.8105, lng: 10.1810, priceLevel: 1, avgPrice: 12, offer: 'Couscous du vendredi', badge: 'Cuisine de maman', logo: 'DK', color: '#9a4a32', phone: '+216 71 000 003', whatsapp: true, hours: weekly([['11:30', '16:00']], { 0: [] }), ramadanHours: weekly([['18:00', '01:00']]), services: ['dine-in', 'takeaway', 'family', 'no-alcohol'], specialties: ['Ojja merguez', 'Kammounia', 'Couscous au poisson'] },
  { id: 'mlawi-corner', city: 'tunis', name: 'Mlawi Corner', category: 'street', emoji: '🌯', rating: 4.5, reviews: 362, neighborhood: 'Ennasr', address: 'Avenue fictive, Ennasr 2, Ariana', lat: 36.8605, lng: 10.1625, priceLevel: 1, avgPrice: 5, offer: 'Jus offert pour 2 mlawis', badge: 'Ouvert tard', logo: 'MC', color: '#c2802f', phone: '+216 20 000 004', whatsapp: true, hours: weekly([['10:00', '01:00']]), services: ['takeaway', 'delivery', 'no-alcohol'], specialties: ['Mlawi thon-fromage', 'Chapati', 'Baguette farcie'] },
  { id: 'sushi-kumo', city: 'tunis', name: 'Kumo Sushi', category: 'japanese', emoji: '🍣', rating: 4.6, reviews: 158, neighborhood: 'Ennasr', address: 'Rue fictive, Ennasr 1, Ariana', lat: 36.8590, lng: 10.1660, priceLevel: 3, avgPrice: 50, offer: '', badge: 'Tendance', logo: '雲', color: '#3d5a6c', phone: '+216 70 000 005', whatsapp: true, hours: weekly([['12:00', '15:00'], ['19:00', '23:00']]), services: ['dine-in', 'takeaway', 'delivery', 'ac', 'card', 'no-alcohol'], specialties: ['Plateau maki', 'California crevette', 'Ramen'] },
  { id: 'mechoui-menzah', city: 'tunis', name: 'Méchoui El Menzah', category: 'grill', emoji: '🍢', rating: 4.7, reviews: 420, neighborhood: 'El Menzah 6', address: 'Avenue fictive, El Menzah 6, Ariana', lat: 36.8440, lng: 10.1765, priceLevel: 2, avgPrice: 25, offer: '', badge: 'Grillé au charbon', logo: 'ME', color: '#7c3a2d', phone: '+216 71 000 006', whatsapp: true, hours: weekly([['12:00', '00:00']]), ramadanHours: weekly([['18:30', '02:00']]), services: ['dine-in', 'takeaway', 'delivery', 'family', 'parking', 'no-alcohol'], specialties: ['Côtelettes d’agneau', 'Merguez maison', 'Kebda'] },
  { id: 'smash-lac', city: 'tunis', name: 'Smash Lac', category: 'burger', emoji: '🍔', rating: 4.5, reviews: 276, neighborhood: 'Les Berges du Lac 2', address: 'Rue fictive, Lac 2, Tunis', lat: 36.8495, lng: 10.2795, priceLevel: 2, avgPrice: 22, offer: 'Menu étudiant 15 DT', badge: 'Très apprécié', logo: 'SL', color: '#d1902f', phone: '+216 70 000 007', whatsapp: true, hours: weekly([['12:00', '00:30']]), services: ['dine-in', 'takeaway', 'delivery', 'wifi', 'ac', 'card', 'no-alcohol'], specialties: ['Double smash', 'Chicken crispy', 'Frites cheddar'] },
  { id: 'patisserie-zephyr', city: 'tunis', name: 'Pâtisserie Zéphyr', category: 'pastry', emoji: '🍰', rating: 4.8, reviews: 233, neighborhood: 'Les Berges du Lac 1', address: 'Rue fictive, Lac 1, Tunis', lat: 36.8335, lng: 10.2350, priceLevel: 2, avgPrice: 15, offer: '−10% sur les plateaux de fête', badge: 'Fait maison', logo: 'Z', color: '#b86b7a', phone: '+216 71 000 008', whatsapp: true, hours: weekly([['08:00', '22:00']]), services: ['takeaway', 'delivery', 'parking', 'card', 'no-alcohol'], specialties: ['Baklawa', 'Kaak warka', 'Makroudh'] },
  { id: 'nonna-marsa', city: 'tunis', name: 'Nonna Marsa', category: 'italian', emoji: '🍕', rating: 4.6, reviews: 312, neighborhood: 'La Marsa', address: 'Avenue fictive, La Marsa', lat: 36.8775, lng: 10.3245, priceLevel: 2, avgPrice: 28, offer: '−20% le mardi', badge: 'Pizza au feu de bois', logo: 'NM', color: '#a8473b', phone: '+216 71 000 009', whatsapp: true, hours: weekly([['12:00', '15:00'], ['18:30', '23:30']]), services: ['dine-in', 'takeaway', 'delivery', 'terrace', 'family', 'wifi', 'card'], specialties: ['Pizza tunisienne', 'Pâtes aux fruits de mer', 'Tiramisu'] },
  { id: 'balcon-bleu', city: 'tunis', name: 'Le Balcon Bleu', category: 'cafe', emoji: '☕', rating: 4.7, reviews: 615, neighborhood: 'Sidi Bou Saïd', address: 'Rue fictive, Sidi Bou Saïd', lat: 36.8690, lng: 10.3420, priceLevel: 1, avgPrice: 8, offer: '', badge: 'Vue mer', logo: 'BB', color: '#2e6fa7', phone: '+216 71 000 010', whatsapp: false, hours: weekly([['08:00', '00:00']]), ramadanHours: weekly([['20:00', '03:00']]), services: ['dine-in', 'terrace', 'family', 'wifi', 'no-alcohol'], specialties: ['Thé aux pignons', 'Bambalouni', 'Café turc'] },
  { id: 'pecheur-goulette', city: 'tunis', name: 'Le Pêcheur', category: 'fish', emoji: '🐟', rating: 4.6, reviews: 389, neighborhood: 'La Goulette', address: 'Avenue fictive, La Goulette', lat: 36.8185, lng: 10.3055, priceLevel: 3, avgPrice: 70, offer: '', badge: 'Poisson du jour', logo: 'LP', color: '#1f6e7a', phone: '+216 71 000 011', whatsapp: true, hours: weekly([['12:00', '15:30'], ['19:00', '23:30']]), services: ['dine-in', 'terrace', 'family', 'parking', 'card'], specialties: ['Poisson grillé', 'Salade méchouia', 'Couscous au mérou'] },
  { id: 'neroli-gammarth', city: 'tunis', name: 'Maison Néroli', category: 'brunch', emoji: '☀️', rating: 4.7, reviews: 144, neighborhood: 'Gammarth', address: 'Route fictive, Gammarth', lat: 36.9160, lng: 10.2860, priceLevel: 3, avgPrice: 45, offer: 'Jus pressé offert', badge: 'Brunch du week-end', logo: 'MN', color: '#c48a3f', phone: '+216 71 000 012', whatsapp: true, hours: weekly([['08:30', '16:00']], { 1: [] }), services: ['dine-in', 'terrace', 'family', 'wifi', 'parking', 'card', 'veggie'], specialties: ['Brunch tunisien', 'Ftayer au miel', 'Shakshuka'] },

  /* ===== Sousse ===== */
  { id: 'dar-ribat', city: 'sousse', name: 'Dar Ribat', category: 'tunisian', emoji: '🥘', rating: 4.7, reviews: 198, neighborhood: 'Médina', address: 'Rue fictive, Médina de Sousse', lat: 35.8270, lng: 10.6380, priceLevel: 1, avgPrice: 15, offer: 'Dessert offert le midi', badge: 'Cuisine sahélienne', logo: 'DR', color: '#8b5a2b', phone: '+216 73 000 001', whatsapp: true, hours: weekly([['12:00', '16:00'], ['19:00', '22:30']]), ramadanHours: weekly([['18:00', '23:30']]), services: ['dine-in', 'family', 'no-alcohol'], specialties: ['Couscous au poulpe', 'Ojja aux fruits de mer', 'Brik'] },
  { id: 'chapati-khezama', city: 'sousse', name: 'Chapati Khezama', category: 'street', emoji: '🌯', rating: 4.5, reviews: 276, neighborhood: 'Khezama', address: 'Avenue fictive, Khezama', lat: 35.8460, lng: 10.6060, priceLevel: 1, avgPrice: 5, offer: '', badge: 'Ouvert tard', logo: 'CK', color: '#bf7a30', phone: '+216 50 000 002', whatsapp: true, hours: weekly([['11:00', '02:00']]), services: ['takeaway', 'delivery', 'no-alcohol'], specialties: ['Chapati escalope', 'Mlawi', 'Makloub'] },
  { id: 'cafe-corniche', city: 'sousse', name: 'Café de la Corniche', category: 'cafe', emoji: '☕', rating: 4.4, reviews: 351, neighborhood: 'Boujaafar', address: 'Corniche fictive, Boujaafar', lat: 35.8360, lng: 10.6340, priceLevel: 1, avgPrice: 7, offer: '', badge: 'Face à la mer', logo: 'CC', color: '#3a7ca5', phone: '+216 73 000 003', whatsapp: false, hours: weekly([['07:00', '00:00']]), ramadanHours: weekly([['20:00', '03:00']]), services: ['dine-in', 'terrace', 'family', 'wifi', 'no-alcohol'], specialties: ['Capucin', 'Citronnade', 'Bambalouni'] },
  { id: 'marina-bleue', city: 'sousse', name: 'La Marina Bleue', category: 'fish', emoji: '🐟', rating: 4.6, reviews: 167, neighborhood: 'Port El Kantaoui', address: 'Port fictif, El Kantaoui', lat: 35.8915, lng: 10.5965, priceLevel: 3, avgPrice: 60, offer: '−15% en semaine', badge: 'Vue sur le port', logo: 'MB', color: '#245c7a', phone: '+216 73 000 004', whatsapp: true, hours: weekly([['12:00', '15:30'], ['19:00', '23:30']]), services: ['dine-in', 'terrace', 'family', 'parking', 'card'], specialties: ['Loup grillé', 'Gambas à la plancha', 'Salade tunisienne'] }
];


