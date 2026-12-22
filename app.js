/* Données fictives : elles servent uniquement à illustrer le parcours du POC. */
const restaurants = [
  { id: 'basilico', name: 'Basilico', category: 'Italien', emoji: '🍝', rating: '4,8', neighborhood: 'Le Marais', address: '12 rue des Francs-Bourgeois, Paris', lat: 48.8578, lng: 2.3583, price: '€€', offer: '−20% sur la carte', badge: 'Coup de cœur', logo: 'Ba', color: '#b55b40' },
  { id: 'bonnie', name: 'Bonnie & Bun', category: 'Burger', emoji: '🍔', rating: '4,7', neighborhood: 'République', address: '22 rue du Faubourg du Temple, Paris', lat: 48.8685, lng: 2.3670, price: '€€', offer: '', badge: 'Très apprécié', logo: 'B&B', color: '#d99b42' },
  { id: 'sakura', name: 'Sakura House', category: 'Japonais', emoji: '🍣', rating: '4,9', neighborhood: 'Canal Saint-Martin', address: '34 quai de Valmy, Paris', lat: 48.8721, lng: 2.3631, price: '€€€', offer: 'Menu midi à 18€', badge: 'Pépite', logo: '桜', color: '#d38a82' },
  { id: 'jardin', name: 'Le Jardin Sauvage', category: 'Végétarien', emoji: '🥑', rating: '4,8', neighborhood: 'Bastille', address: '8 rue de Charonne, Paris', lat: 48.8531, lng: 2.3721, price: '€€', offer: '−15% ce soir', badge: 'De saison', logo: 'JS', color: '#68815a' },
  { id: 'comptoir', name: 'Le Petit Comptoir', category: 'Français', emoji: '🥐', rating: '4,6', neighborhood: 'Saint-Germain', address: '18 rue de Buci, Paris', lat: 48.8535, lng: 2.3378, price: '€€', offer: '', badge: 'Bistrot de quartier', logo: 'PC', color: '#476579' },
  { id: 'soleil', name: 'Maison Soleil', category: 'Brunch', emoji: '☀️', rating: '4,7', neighborhood: 'Oberkampf', address: '45 rue Oberkampf, Paris', lat: 48.8638, lng: 2.3747, price: '€€', offer: 'Boisson offerte', badge: 'Brunch all day', logo: 'MS', color: '#cf995c' },
  { id: 'nona', name: 'Chez Nona', category: 'Italien', emoji: '🍝', rating: '4,8', neighborhood: 'Montorgueil', address: '16 rue Montorgueil, Paris', lat: 48.8651, lng: 2.3475, price: '€€', offer: '', badge: 'Fait maison', logo: 'N', color: '#b45449' },
  { id: 'miso', name: 'Miso Miso', category: 'Japonais', emoji: '🍣', rating: '4,7', neighborhood: 'Opéra', address: '9 rue Sainte-Anne, Paris', lat: 48.8684, lng: 2.3361, price: '€€', offer: '−10% au déjeuner', badge: 'À découvrir', logo: '味', color: '#345f54' }
];

const categories = [ ['Tout', '✳'], ['Italien', '🍝'], ['Burger', '🍔'], ['Japonais', '🍣'], ['Végétarien', '🥑'], ['Français', '🥐'], ['Brunch', '☀️'] ];
const paris = [48.8615, 2.355];
const state = { category: 'Tout', query: '', promos: false, favoritesOnly: false, selected: null, position: null, favorites: loadFavorites(), view: 'list' };

const $ = selector => document.querySelector(selector);
const list = $('#restaurant-list');
const search = $('#search');
const categoryContainer = $('#categories');
const promoButton = $('#promo-filter');
const favButton = $('#fav-filter');
const surpriseButton = $('#surprise');
const layout = $('.app-layout');
const mobileQuery = window.matchMedia('(max-width: 760px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let map, markerLayer, userMarker, toastTimer, rolling = false, listScroll = 0;

/* ---------- Utilitaires ---------- */
function loadFavorites() {
  try { const saved = JSON.parse(localStorage.getItem('miette-favorites') || '[]'); return new Set(Array.isArray(saved) ? saved : []); }
  catch { return new Set(); }
}
function saveFavorites() { try { localStorage.setItem('miette-favorites', JSON.stringify([...state.favorites])); } catch { /* La navigation reste possible sans stockage. */ } }
function normalize(value) { return value.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function distanceKm(a, b) {
  const radians = n => n * Math.PI / 180;
  const dLat = radians(b[0] - a[0]), dLng = radians(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a[0])) * Math.cos(radians(b[0])) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
function distanceLabel(restaurant) {
  if (!state.position) return restaurant.neighborhood;
  const distance = distanceKm(state.position, [restaurant.lat, restaurant.lng]);
  return `${restaurant.neighborhood} · ${distance < 1 ? `${Math.round(distance * 1000)} m` : `${distance.toFixed(1).replace('.', ',')} km`}`;
}
function filteredRestaurants() {
  const query = normalize(state.query.trim());
  return restaurants.filter(r => (state.category === 'Tout' || r.category === state.category)
      && (!state.promos || r.offer)
      && (!state.favoritesOnly || state.favorites.has(r.id))
      && normalize(`${r.name} ${r.category} ${r.neighborhood} ${r.address} ${r.badge}`).includes(query))
    .sort((a, b) => state.position ? distanceKm(state.position, [a.lat, a.lng]) - distanceKm(state.position, [b.lat, b.lng]) : 0);
}
function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

/* ---------- Ambiance selon l'heure ---------- */
function applyMoment() {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const moments = [
    [5, 11, 'Bonjour ☀️ Un petit-déj ?', 'ce matin'],
    [11, 14.5, 'C’est l’heure du déjeuner 🍽️', 'ce midi'],
    [14.5, 18, 'Un petit creux ? 🍪', 'cet aprèm'],
    [18, 23, 'Bonsoir 🌙 On sort dîner ?', 'ce soir']
  ];
  const [, , greeting, moment] = moments.find(([from, to]) => hour >= from && hour < to) || [0, 0, 'Fringale nocturne 🌜', 'cette nuit'];
  $('#greeting').textContent = greeting;
  $('#meal-time').textContent = moment;
}

/* ---------- Bandeau des bons plans ---------- */
function renderTicker() {
  const group = hidden => restaurants.filter(r => r.offer).map(r =>
    `<button type="button" class="ticker-item" data-ticker="${r.id}" ${hidden ? 'tabindex="-1"' : ''}><span aria-hidden="true">${r.emoji}</span> ${escapeHtml(r.offer)} chez <strong>${escapeHtml(r.name)}</strong></button><span class="ticker-sep" aria-hidden="true">✦</span>`).join('');
  $('#ticker').innerHTML = `<div class="ticker-group">${group(false)}</div><div class="ticker-group" aria-hidden="true">${group(true)}</div>`;
}

/* ---------- Rendu ---------- */
function renderCategories() {
  categoryContainer.innerHTML = categories.map(([name, emoji]) => `<button type="button" class="category ${state.category === name ? 'active' : ''}" data-category="${escapeHtml(name)}" aria-pressed="${state.category === name}"><span aria-hidden="true">${emoji}</span>${escapeHtml(name)}</button>`).join('');
}
function cardTemplate(r, index) {
  const isFavorite = state.favorites.has(r.id);
  return `<article class="restaurant-card ${state.selected === r.id ? 'selected' : ''}" style="--c:${r.color};--i:${index}" data-id="${r.id}" tabindex="0" role="button" aria-label="Voir ${escapeHtml(r.name)} sur la carte">
    <div class="card-visual"><svg class="card-image" viewBox="0 0 120 108" aria-hidden="true"><use href="illustrations.svg#${r.id}"></use></svg><span class="card-num" aria-hidden="true">N°${String(index + 1).padStart(2, '0')}</span></div>
    <div class="card-content">
      <span class="card-category">${r.emoji} ${escapeHtml(r.category)} · ${r.price}</span>
      <div class="card-name">${escapeHtml(r.name)}</div>
      <div class="card-meta"><svg class="icon" aria-hidden="true"><use href="#i-pin"></use></svg>${escapeHtml(distanceLabel(r))}</div>
      <div class="card-bottom"><span class="rating" aria-label="Note ${r.rating} sur 5">★ ${r.rating}</span>${r.offer ? `<span class="offer">✦ ${escapeHtml(r.offer)}</span>` : `<span class="tag">${escapeHtml(r.badge)}</span>`}</div>
    </div>
    <button class="favorite ${isFavorite ? 'is-favorite' : ''}" type="button" data-favorite="${r.id}" aria-label="${isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${escapeHtml(r.name)}" aria-pressed="${isFavorite}"><svg class="icon"><use href="#i-heart"></use></svg></button>
  </article>`;
}
function emptyTemplate() {
  if (state.favoritesOnly && !state.favorites.size) {
    return '<div class="empty-state"><span class="empty-emoji" aria-hidden="true">💌</span><strong>Pas encore de coup de cœur.</strong>Touchez le ♥ d’une adresse pour la retrouver ici.<br><button class="reset-button" type="button" data-reset>Voir toutes les adresses</button></div>';
  }
  return '<div class="empty-state"><span class="empty-emoji" aria-hidden="true">🍽️</span><strong>Rien au menu pour le moment.</strong>Essayez une autre recherche ou modifiez vos filtres.<br><button class="reset-button" type="button" data-reset>Réinitialiser les filtres</button></div>';
}
function render({ animate = false } = {}) {
  const results = filteredRestaurants();
  renderCategories();
  $('#result-count').textContent = results.length;
  $('#fav-count').textContent = state.favorites.size;
  $('#results-description').textContent = state.favoritesOnly ? 'Vos adresses chouchoutées, gardées dans ce navigateur'
    : state.position ? 'Triées de la plus proche à la plus éloignée' : 'Des adresses fictives pour découvrir le concept';
  promoButton.setAttribute('aria-pressed', String(state.promos));
  favButton.setAttribute('aria-pressed', String(state.favoritesOnly));
  list.classList.toggle('animate-in', animate);
  list.innerHTML = results.length ? results.map(cardTemplate).join('') : emptyTemplate();
  renderMarkers(results);
}
function renderMarkers(results) {
  if (!map || !markerLayer) return;
  markerLayer.clearLayers();
  results.forEach(r => {
    const icon = L.divIcon({ className: 'custom-marker', iconSize: [52, 60], iconAnchor: [26, 56], popupAnchor: [0, -52], html: `<div class="marker-wrap ${state.selected === r.id ? 'active' : ''}" style="--c:${r.color}"><div class="marker-logo">${escapeHtml(r.logo)}</div><div class="marker-pin"></div>${r.offer ? '<span class="marker-offer" aria-hidden="true">✦</span>' : ''}<div class="marker-label" aria-hidden="true"><span class="marker-name">${escapeHtml(r.name)}</span><span class="marker-rating">★ ${escapeHtml(r.rating)}</span></div></div>` });
    const marker = L.marker([r.lat, r.lng], { icon, title: `${r.name} — ${r.category} — note ${r.rating} sur 5${r.offer ? ' — promotion disponible' : ''}`, keyboard: true, riseOnHover: true, zIndexOffset: state.selected === r.id ? 1000 : 0 }).addTo(markerLayer);
    marker.bindPopup(`<div class="popup-name">${r.emoji} ${escapeHtml(r.name)} <span>★ ${r.rating}</span></div><div class="popup-meta">${escapeHtml(r.category)} · ${escapeHtml(r.neighborhood)} · ${r.price}<br>${escapeHtml(r.address)}</div>${r.offer ? `<span class="popup-offer">✦ ${escapeHtml(r.offer)}</span>` : ''}<a class="popup-link" href="https://www.google.com/maps/dir/?api=1&destination=${r.lat}%2C${r.lng}" target="_blank" rel="noopener noreferrer">Y aller ↗</a>`);
    marker.on('click', () => {
      state.selected = r.id;
      document.querySelectorAll('.restaurant-card').forEach(card => card.classList.toggle('selected', card.dataset.id === r.id));
      document.querySelectorAll('.marker-wrap').forEach(el => el.classList.remove('active'));
      marker.getElement()?.querySelector('.marker-wrap')?.classList.add('active');
      if (!mobileQuery.matches) list.querySelector('.selected')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    });
    if (state.selected === r.id) marker.openPopup();
  });
}

/* ---------- Actions ---------- */
function resetFilters() {
  Object.assign(state, { category: 'Tout', query: '', promos: false, favoritesOnly: false });
  search.value = '';
}
function setAppView(view) {
  if (view === state.view) return;
  if (state.view === 'list') listScroll = window.scrollY;
  state.view = view;
  layout.dataset.view = view;
  document.querySelectorAll('[data-view-btn]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.viewBtn === view)));
  if (view === 'map' && map) map.invalidateSize();
  if (mobileQuery.matches) window.scrollTo({ top: view === 'list' ? listScroll : 0 });
}
function selectRestaurant(id) {
  const restaurant = restaurants.find(r => r.id === id);
  if (!restaurant) return;
  if (!filteredRestaurants().some(r => r.id === id)) resetFilters();
  state.selected = id;
  if (mobileQuery.matches) setAppView('map');
  render();
  if (map) {
    map.setView([restaurant.lat, restaurant.lng], Math.max(map.getZoom(), 15), { animate: !reducedMotion.matches });
    if (!mobileQuery.matches) list.querySelector('.selected')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  } else showToast('La carte est indisponible pour le moment.');
}
function surprise() {
  if (rolling) return;
  const results = filteredRestaurants();
  if (!results.length) { showToast('Aucune adresse à tirer au sort avec ces filtres.'); return; }
  const winner = results[Math.floor(Math.random() * results.length)];
  const announce = () => showToast(`🎲 Le hasard a choisi : ${winner.name} !`);
  if (reducedMotion.matches || results.length < 2 || (mobileQuery.matches && state.view === 'map')) { selectRestaurant(winner.id); announce(); return; }

  rolling = true; surpriseButton.disabled = true; surpriseButton.classList.add('rolling');
  $('.list-heading').scrollIntoView({ block: 'start', behavior: 'smooth' });
  const cards = [...list.querySelectorAll('.restaurant-card')];
  const steps = cards.length * Math.ceil(10 / cards.length) + results.indexOf(winner);
  let step = 0;
  const tick = () => {
    cards.forEach(card => card.classList.remove('roulette'));
    const current = cards[step % cards.length];
    current.classList.add('roulette');
    if (step >= steps) {
      setTimeout(() => {
        current.classList.remove('roulette');
        rolling = false; surpriseButton.disabled = false; surpriseButton.classList.remove('rolling');
        selectRestaurant(winner.id); announce();
      }, 380);
      return;
    }
    step++;
    setTimeout(tick, 55 + step * step * 0.9);
  };
  tick();
}
function toggleFavorite(id) {
  const name = restaurants.find(r => r.id === id)?.name || '';
  if (state.favorites.has(id)) { state.favorites.delete(id); showToast(`${name} retiré de vos favoris`); }
  else { state.favorites.add(id); showToast(`${name} ajouté à vos favoris ♥`); }
  saveFavorites(); render();
  const button = list.querySelector(`[data-favorite="${id}"]`);
  if (button) { button.classList.add('pop'); button.focus({ preventScroll: true }); }
}

/* ---------- Événements ---------- */
categoryContainer.addEventListener('click', event => { const button = event.target.closest('[data-category]'); if (!button) return; state.category = button.dataset.category; state.selected = null; render({ animate: true }); });
search.addEventListener('input', () => { state.query = search.value; state.selected = null; render({ animate: true }); });
promoButton.addEventListener('click', () => { state.promos = !state.promos; state.selected = null; render({ animate: true }); });
favButton.addEventListener('click', () => { state.favoritesOnly = !state.favoritesOnly; state.selected = null; render({ animate: true }); });
surpriseButton.addEventListener('click', surprise);
list.addEventListener('click', event => {
  if (rolling) return;
  const favorite = event.target.closest('[data-favorite]');
  if (favorite) { toggleFavorite(favorite.dataset.favorite); return; }
  if (event.target.closest('[data-reset]')) { resetFilters(); state.selected = null; render({ animate: true }); return; }
  const card = event.target.closest('[data-id]'); if (card) selectRestaurant(card.dataset.id);
});
list.addEventListener('keydown', event => { if (event.target.matches('.restaurant-card') && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); selectRestaurant(event.target.dataset.id); } });
$('#ticker').addEventListener('click', event => { const item = event.target.closest('[data-ticker]'); if (item) selectRestaurant(item.dataset.ticker); });
document.querySelectorAll('[data-view-btn]').forEach(button => button.addEventListener('click', () => setAppView(button.dataset.viewBtn)));
document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); if (mobileQuery.matches) setAppView('list'); search.focus(); search.select(); }
  if (event.key === 'Escape' && document.activeElement === search && search.value) { search.value = ''; state.query = ''; render({ animate: true }); }
});
if (/Mac|iPhone|iPad/i.test(navigator.userAgentData?.platform || navigator.platform || '')) $('#search-shortcut').textContent = '⌘ K';

/* ---------- Carte ---------- */
if (typeof L !== 'undefined') {
  map = L.map('map', { zoomControl: false }).setView(paris, 14);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);
} else $('#map-fallback').hidden = false;

$('#locate').addEventListener('click', () => {
  if (!navigator.geolocation) { showToast('La géolocalisation n’est pas disponible sur cet appareil.'); return; }
  showToast('📍 Recherche de votre position…');
  navigator.geolocation.getCurrentPosition(position => {
    const coords = [position.coords.latitude, position.coords.longitude];
    if (distanceKm(coords, paris) > 30) {
      state.position = null; $('#location-label').textContent = 'Paris, France';
      if (userMarker && map) { map.removeLayer(userMarker); userMarker = null; }
      if (map) map.setView(paris, 13);
      render(); showToast('Démo limitée à Paris : les adresses affichées sont fictives.'); return;
    }
    state.position = coords; $('#location-label').textContent = 'Autour de vous';
    if (map) {
      if (userMarker) map.removeLayer(userMarker);
      userMarker = L.circleMarker(coords, { radius: 9, color: '#1f1b16', weight: 3, fillColor: '#ff5b37', fillOpacity: 1 }).addTo(map).bindPopup('Vous êtes ici');
      map.fitBounds(L.latLngBounds([coords, ...restaurants.map(r => [r.lat, r.lng])]), { padding: [70, 70], maxZoom: 14 });
    }
    render({ animate: true }); showToast('Position trouvée ! Les distances sont à vol d’oiseau.');
  }, error => { const messages = { 1: 'Autorisez la géolocalisation dans votre navigateur pour utiliser cette fonction.', 2: 'Votre position est momentanément indisponible.', 3: 'La recherche de position a expiré. Réessayez.' }; showToast(messages[error.code] || 'Impossible de déterminer votre position.'); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
});

applyMoment();
renderTicker();
render({ animate: true });

