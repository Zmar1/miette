/* ==========================================================================
   miette — logique de l'application
   Les données (villes, catégories, services, restaurants, photos, menus, promos)
   sont chargées depuis l'API du serveur (/api/public/data) au démarrage.
   Dépend de : i18n.js (LANGS, I18N) et Leaflet (optionnel, pour la carte).
   ========================================================================== */

/* ---------- Données (remplies par loadData) ---------- */
let APP_CONFIG = { demo: true, defaultCity: null, contact: {} };
let CITIES = {}, CATEGORIES = [], SERVICES = [], restaurants = [];

/* ---------- Utilitaires de base ---------- */
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* navigation privée : on continue sans stockage */ } }
};
const params = new URLSearchParams(location.search);
const pick = (...candidates) => candidates.find(Boolean);
const savedFavorites = store.get('miette-favorites', []);

const state = {
  lang: 'fr',
  city: null,
  category: 'all', query: '', promos: false, openNow: false, favoritesOnly: false,
  budget: new Set(), services: new Set(), sort: 'recommended', bounds: null,
  selected: null, position: null, view: 'list',
  favorites: new Set(Array.isArray(savedFavorites) ? savedFavorites : [])
};

const list = $('#restaurant-list');
const search = $('#search');
const categoryContainer = $('#categories');
const promoButton = $('#promo-filter');
const openButton = $('#open-filter');
const favButton = $('#fav-filter');
const surpriseButton = $('#surprise');
const citySelect = $('#city-select');
const sortSelect = $('#sort-select');
const searchAreaButton = $('#search-area');
const detailsDialog = $('#details-dialog');
const detailsContent = $('#details-content');
const suggestDialog = $('#suggest-dialog');
const suggestForm = $('#suggest-form');
const layout = $('.app-layout');
const mobileQuery = window.matchMedia('(max-width: 760px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let map, markerLayer, userMarker, toastTimer, rolling = false, listScroll = 0, userMovedMap = false;

/* ---------- Langue ---------- */
function t(key, vars = {}) {
  const text = I18N[state.lang]?.[key] ?? I18N.fr[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? '');
}
const label = obj => obj?.[state.lang] ?? obj?.fr ?? '';
const locale = () => LANGS[state.lang].locale;
const city = () => CITIES[state.city];
const categoryById = id => CATEGORIES.find(c => c.id === id);
const serviceById = id => SERVICES.find(s => s.id === id);
const capitalize = s => s.charAt(0).toLocaleUpperCase(locale()) + s.slice(1);

function applyStaticI18n() {
  document.documentElement.lang = state.lang;
  document.title = t('pageTitle');
  $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  $$('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  $$('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
}

/* ---------- Formatage ---------- */
function normalize(value) {
  return String(value).toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
const fmtNumber = (n, digits = 0) => new Intl.NumberFormat(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
const fmtRating = r => fmtNumber(r.rating, 1);
const priceText = r => `${r.avgPrice} ${CITIES[r.city].currency}`;
const priceLevelText = r => CITIES[r.city].priceLabels[r.priceLevel - 1] || '';
const directionsUrl = r => `https://www.google.com/maps/dir/?api=1&destination=${r.lat}%2C${r.lng}`;
const wazeUrl = r => `https://waze.com/ul?ll=${r.lat}%2C${r.lng}&navigate=yes`;
const shareUrl = r => `${location.origin}${location.pathname}?city=${r.city}&r=${r.id}`;

function distanceKm(a, b) {
  const rad = n => n * Math.PI / 180;
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
const distanceTo = r => state.position ? distanceKm(state.position, [r.lat, r.lng]) : null;
function distanceText(km) {
  const value = km < 1 ? `${fmtNumber(Math.round(km * 1000 / 10) * 10)} m` : `${fmtNumber(km, 1)} km`;
  return km < 2.5 ? `${value} · ${t('walk', { n: Math.max(1, Math.round(km * 1.3 / 5 * 60)) })}` : value;
}
function placeLabel(r) {
  const km = distanceTo(r);
  return km === null ? r.neighborhood : `${r.neighborhood} · ${distanceText(km)}`;
}

/* ---------- Horaires d'ouverture (dans le fuseau de la ville) ---------- */
const DAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const clockFormatters = new Map();
function cityNow(timeZone) {
  if (!clockFormatters.has(timeZone)) clockFormatters.set(timeZone, new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  const p = Object.fromEntries(clockFormatters.get(timeZone).formatToParts(new Date()).map(part => [part.type, part.value]));
  return { day: DAY_INDEX[p.weekday], minutes: (Number(p.hour) % 24) * 60 + Number(p.minute), date: `${p.year}-${p.month}-${p.day}` };
}
const toMinutes = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const fmtTime = minutes => { const m = ((minutes % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const dayName = day => new Intl.DateTimeFormat(locale(), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 4 + day, 12))); // 4 janv. 2026 = dimanche
function computeStatus(r) {
  const now = cityNow(CITIES[r.city].timeZone);
  const hours = r.hours;
  if (!hours) return { state: 'unknown', isOpen: false, text: t('noHours') };
  const ranges = day => (hours[(day + 7) % 7] || []).map(([o, c]) => { const a = toMinutes(o); let b = toMinutes(c); if (b <= a) b += 1440; return [a, b]; });
  const candidates = [...ranges(now.day), ...ranges(now.day - 1).map(([a, b]) => [a - 1440, b - 1440])];
  const current = candidates.find(([a, b]) => now.minutes >= a && now.minutes < b);
  if (current) {
    if (current[1] - current[0] >= 1440) return { state: 'open', isOpen: true, text: t('open24') };
    const soon = current[1] - now.minutes <= 45;
    return { state: soon ? 'soon' : 'open', isOpen: true, text: t(soon ? 'closingSoon' : 'openUntil', { time: fmtTime(current[1]) }) };
  }
  for (let k = 0; k < 7; k++) {
    const next = ranges(now.day + k).map(([a]) => a).filter(a => k > 0 || a > now.minutes).sort((x, y) => x - y)[0];
    if (next === undefined) continue;
    const time = fmtTime(next);
    const text = k === 0 ? t('opensAt', { time }) : k === 1 ? t('opensTomorrow', { time }) : t('opensDay', { day: dayName((now.day + k) % 7), time });
    return { state: 'closed', isOpen: false, text };
  }
  return { state: 'closed', isOpen: false, text: t('closed') };
}
const statusCache = new Map();
let statusMinute = 0;
function statusOf(r) {
  const minute = Math.floor(Date.now() / 60000);
  if (minute !== statusMinute) { statusCache.clear(); statusMinute = minute; }
  if (!statusCache.has(r.id)) statusCache.set(r.id, computeStatus(r));
  return statusCache.get(r.id);
}

/* ---------- Filtrage & tri ---------- */
const cityRestaurants = () => restaurants.filter(r => r.city === state.city);
function matchesQuery(r, query) {
  if (!query) return true;
  const cat = categoryById(r.category);
  return normalize([r.name, cat?.fr, r.neighborhood, r.address, r.badge, r.offer, ...(r.specialties || [])].join(' ')).includes(query);
}
function filteredRestaurants() {
  const query = normalize(state.query.trim());
  const results = cityRestaurants().filter(r => (state.category === 'all' || r.category === state.category)
    && (!state.promos || r.offer)
    && (!state.favoritesOnly || state.favorites.has(r.id))
    && (!state.openNow || statusOf(r).isOpen)
    && (!state.budget.size || state.budget.has(r.priceLevel))
    && [...state.services].every(s => r.services?.includes(s))
    && (!state.bounds || state.bounds.contains([r.lat, r.lng]))
    && matchesQuery(r, query));
  const dist = r => distanceTo(r) ?? 0;
  const sorters = {
    recommended: (a, b) => (statusOf(b).isOpen - statusOf(a).isOpen) || (b.rating - a.rating) || (b.reviews - a.reviews),
    distance: (a, b) => dist(a) - dist(b),
    rating: (a, b) => (b.rating - a.rating) || (b.reviews - a.reviews),
    price: (a, b) => a.avgPrice - b.avgPrice
  };
  return results.sort(sorters[state.sort] || sorters.recommended);
}
const advancedFilterCount = () => state.budget.size + state.services.size + (state.sort !== 'recommended' ? 1 : 0);

/* ---------- Notifications ---------- */
function showToast(message) {
  const toast = $('#toast');
  const host = document.querySelector('dialog[open]') || document.body; // visible au-dessus des fenêtres modales
  if (toast.parentElement !== host) host.appendChild(toast);
  toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3400);
}

/* ---------- Ambiance selon l'heure locale de la ville ---------- */
function applyMoment() {
  const hour = cityNow(city().timeZone).minutes / 60;
  const moments = [[5, 11, 'morning', 'momentMorning'], [11, 14.5, 'lunch', 'momentLunch'], [14.5, 18, 'afternoon', 'momentAfternoon'], [18, 23, 'evening', 'momentEvening']];
  const [, , greeting, moment] = moments.find(([from, to]) => hour >= from && hour < to) || [0, 0, 'night', 'momentNight'];
  $('#greeting').textContent = t(greeting);
  $('#title').innerHTML = t('title', { moment: `<span class="hl">${t(moment)}</span>` });
}

/* ---------- Bandeau des bons plans ---------- */
function renderTicker() {
  const ticker = $('#ticker');
  const offers = cityRestaurants().filter(r => r.offer);
  ticker.classList.toggle('is-static', !offers.length);
  if (!offers.length) { ticker.innerHTML = `<div class="ticker-group"><span class="ticker-item">${t('tickerEmpty')}</span></div>`; return; }
  const items = Array.from({ length: Math.max(1, Math.ceil(6 / offers.length)) }, () => offers).flat();
  const group = hidden => items.map((r, i) => `<button type="button" class="ticker-item" data-ticker="${r.id}" ${hidden || i >= offers.length ? 'tabindex="-1"' : ''}><span aria-hidden="true">${r.emoji}</span> ${t('tickerItem', { offer: escapeHtml(r.offer), name: escapeHtml(r.name) })}</button><span class="ticker-sep" aria-hidden="true">✦</span>`).join('');
  ticker.innerHTML = `<div class="ticker-group">${group(false)}</div><div class="ticker-group" aria-hidden="true">${group(true)}</div>`;
}

/* ---------- Rendu de la liste ---------- */
function renderCitySelect() {
  citySelect.innerHTML = Object.entries(CITIES).map(([id, c]) => `<option value="${id}">${escapeHtml(label(c.name))}, ${escapeHtml(label(c.country))}</option>`).join('');
  citySelect.value = state.city;
}
function renderCategories() {
  const present = new Set(cityRestaurants().map(r => r.category));
  categoryContainer.innerHTML = CATEGORIES.filter(c => c.id === 'all' || present.has(c.id)).map(c =>
    `<button type="button" class="category ${state.category === c.id ? 'active' : ''}" data-category="${c.id}" aria-pressed="${state.category === c.id}"><span aria-hidden="true">${c.emoji}</span>${escapeHtml(label(c))}</button>`).join('');
}
function renderFilterPanel() {
  $('#budget-chips').innerHTML = city().priceLabels.map((text, i) =>
    `<button type="button" class="chip" data-budget="${i + 1}" aria-pressed="${state.budget.has(i + 1)}">${escapeHtml(text)}</button>`).join('');
  const present = new Set(cityRestaurants().flatMap(r => r.services || []));
  $('#service-chips').innerHTML = SERVICES.filter(s => present.has(s.id)).map(s =>
    `<button type="button" class="chip" data-service="${s.id}" aria-pressed="${state.services.has(s.id)}"><span aria-hidden="true">${s.icon}</span> ${escapeHtml(label(s))}</button>`).join('');
  sortSelect.value = state.sort;
  sortSelect.querySelector('[value="distance"]').disabled = !state.position;
  const count = advancedFilterCount();
  $('#filters-count').hidden = !count;
  $('#filters-count').textContent = count;
}
function cardVisual(r, className = 'card-image') {
  if (r.cover) return `<img class="${className} card-photo" src="${escapeHtml(r.cover)}" alt="" loading="lazy" decoding="async">`;
  return r.art
    ? `<svg class="${className}" viewBox="0 0 120 108" aria-hidden="true"><use href="illustrations.svg#${r.id}"></use></svg>`
    : `<div class="${className} card-emoji" aria-hidden="true"><span>${r.emoji}</span></div>`;
}
function cardTemplate(r, index) {
  const isFavorite = state.favorites.has(r.id);
  const status = statusOf(r);
  return `<article class="restaurant-card ${state.selected === r.id ? 'selected' : ''}" style="--c:${r.color};--i:${index}" data-id="${r.id}" tabindex="0" role="button" aria-label="${escapeHtml(t('seeDetails', { name: r.name }))}">
    <div class="card-visual">${cardVisual(r)}</div>
    <div class="card-content">
      <span class="card-category">${r.emoji} ${escapeHtml(label(categoryById(r.category)))} · ≈ ${escapeHtml(priceText(r))}</span>
      <div class="card-name">${escapeHtml(r.name)}</div>
      <div class="card-meta"><svg class="icon" aria-hidden="true"><use href="#i-pin"></use></svg>${escapeHtml(placeLabel(r))}</div>
      <div class="card-status is-${status.state}" data-status="${r.id}">${escapeHtml(status.text)}</div>
      <div class="card-bottom"><span class="rating" aria-label="${escapeHtml(t('ratingAria', { rating: fmtRating(r) }))}">★ ${fmtRating(r)}</span>${r.offer ? `<span class="offer">✦ ${escapeHtml(r.offer)}</span>` : `<span class="tag">${escapeHtml(r.badge)}</span>`}</div>
    </div>
    <button class="favorite ${isFavorite ? 'is-favorite' : ''}" type="button" data-favorite="${r.id}" aria-label="${escapeHtml(`${t(isFavorite ? 'removeFav' : 'addFav')} : ${r.name}`)}" aria-pressed="${isFavorite}"><svg class="icon"><use href="#i-heart"></use></svg></button>
  </article>`;
}
function emptyTemplate() {
  const fav = state.favoritesOnly && !cityRestaurants().some(r => state.favorites.has(r.id));
  return `<div class="empty-state"><span class="empty-emoji" aria-hidden="true">${fav ? '💌' : '🍽️'}</span><strong>${t(fav ? 'emptyFavTitle' : 'emptyTitle')}</strong>${t(fav ? 'emptyFavText' : 'emptyText')}<br><button class="reset-button" type="button" data-reset>${t(fav ? 'emptyFavButton' : 'emptyButton')}</button></div>`;
}
function render({ animate = false } = {}) {
  if (state.sort === 'distance' && !state.position) state.sort = 'recommended';
  const results = filteredRestaurants();
  renderCategories();
  renderFilterPanel();
  $('#result-count').textContent = results.length;
  $('#fav-count').textContent = cityRestaurants().filter(r => state.favorites.has(r.id)).length;
  $('#results-description').textContent = state.favoritesOnly ? t('descFavorites')
    : state.bounds ? t('descZone') : (state.position && state.sort === 'distance') ? t('descPosition') : t('descDefault');
  $('#zone-chip').hidden = !state.bounds;
  promoButton.setAttribute('aria-pressed', String(state.promos));
  openButton.setAttribute('aria-pressed', String(state.openNow));
  favButton.setAttribute('aria-pressed', String(state.favoritesOnly));
  list.classList.toggle('animate-in', animate);
  list.innerHTML = results.length ? results.map(cardTemplate).join('') : emptyTemplate();
  renderMarkers(results);
}
/* Met à jour les statuts « ouvert / fermé » sans reconstruire la liste. */
function refreshStatuses() {
  statusCache.clear();
  $$('[data-status]').forEach(el => {
    const r = restaurants.find(x => x.id === el.dataset.status);
    if (!r) return;
    const status = statusOf(r);
    el.className = `card-status is-${status.state}`;
    el.textContent = status.text;
  });
}

/* ---------- Carte ---------- */
function popupTemplate(r) {
  const status = statusOf(r);
  return `<div class="popup-name">${r.emoji} ${escapeHtml(r.name)} <span>★ ${fmtRating(r)}</span></div>
    <div class="popup-meta">${escapeHtml(label(categoryById(r.category)))} · ${escapeHtml(r.neighborhood)} · ≈ ${escapeHtml(priceText(r))}</div>
    <div class="popup-status is-${status.state}">${escapeHtml(status.text)}</div>
    ${r.offer ? `<span class="popup-offer">✦ ${escapeHtml(r.offer)}</span>` : ''}
    <div class="popup-actions"><button type="button" class="popup-details" data-details="${r.id}">${t('details')}</button><a class="popup-link" href="${directionsUrl(r)}" target="_blank" rel="noopener noreferrer">${t('go')}</a></div>`;
}
function renderMarkers(results) {
  if (!map || !markerLayer) return;
  markerLayer.clearLayers();
  results.forEach(r => {
    const icon = L.divIcon({ className: 'custom-marker', iconSize: [52, 60], iconAnchor: [26, 49], popupAnchor: [0, -46], html: `<div class="marker-wrap ${state.selected === r.id ? 'active' : ''}" style="--c:${r.color}"><div class="marker-logo">${escapeHtml(r.logo)}</div><div class="marker-pin"></div>${r.offer ? '<span class="marker-offer" aria-hidden="true">✦</span>' : ''}<div class="marker-label" aria-hidden="true"><span class="marker-name">${escapeHtml(r.name)}</span><span class="marker-rating">★ ${fmtRating(r)}</span></div></div>` });
    const marker = L.marker([r.lat, r.lng], { icon, title: `${r.name} — ${label(categoryById(r.category))} — ${t('ratingAria', { rating: fmtRating(r) })}${r.offer ? ` — ${t('promoAvailable')}` : ''}`, keyboard: true, riseOnHover: true, zIndexOffset: state.selected === r.id ? 1000 : 0 }).addTo(markerLayer);
    marker.bindPopup(popupTemplate(r));
    marker.on('click', () => {
      state.selected = r.id;
      $$('.restaurant-card').forEach(card => card.classList.toggle('selected', card.dataset.id === r.id));
      $$('.marker-wrap').forEach(el => el.classList.remove('active'));
      marker.getElement()?.querySelector('.marker-wrap')?.classList.add('active');
      if (!mobileQuery.matches) list.querySelector('.selected')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    });
    if (state.selected === r.id) marker.openPopup();
  });
}
function fitCity() {
  if (!map) return;
  const points = cityRestaurants().map(r => [r.lat, r.lng]);
  if (points.length) map.fitBounds(L.latLngBounds(points), { padding: [60, 60], maxZoom: 15, animate: !reducedMotion.matches });
  else map.setView(city().center, city().zoom);
}
function initMap() {
  if (typeof L === 'undefined') { $('#map-fallback').hidden = false; return; }
  map = L.map('map', { zoomControl: false }).setView(city().center, city().zoom);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  const zoom = L.control.zoom({ position: 'bottomright', zoomInTitle: '+', zoomOutTitle: '−' }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);

  // « Rechercher dans cette zone » : uniquement après un déplacement fait par l'utilisateur.
  const markUserMove = () => { userMovedMap = true; };
  const mapEl = $('#map');
  map.on('dragstart', markUserMove);
  map.on('dblclick', markUserMove);
  mapEl.addEventListener('wheel', markUserMove, { passive: true });
  mapEl.addEventListener('touchstart', e => { if (e.touches.length > 1) markUserMove(); }, { passive: true });
  mapEl.addEventListener('keydown', e => { if (/^(Arrow|\+|-|=)/.test(e.key)) markUserMove(); });
  zoom.getContainer().addEventListener('click', markUserMove);
  map.on('moveend', () => { if (userMovedMap) { userMovedMap = false; searchAreaButton.hidden = false; } });

  map.on('popupopen', e => {
    const button = e.popup.getElement()?.querySelector('[data-details]');
    button?.addEventListener('click', () => openDetails(button.dataset.details));
  });
}
function setUserMarker(coords) {
  if (!map) return;
  if (userMarker) map.removeLayer(userMarker);
  userMarker = L.circleMarker(coords, { radius: 9, color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).addTo(map).bindPopup(t('youAreHere'));
}
function clearPosition() {
  state.position = null;
  if (userMarker && map) { map.removeLayer(userMarker); userMarker = null; }
}

/* ---------- Actions ---------- */
function resetFilters() {
  Object.assign(state, { category: 'all', query: '', promos: false, openNow: false, favoritesOnly: false, bounds: null });
  state.budget.clear(); state.services.clear();
  search.value = '';
  searchAreaButton.hidden = true;
}
function updateUrl(restaurantId = null) {
  const p = new URLSearchParams({ city: state.city });
  if (restaurantId) p.set('r', restaurantId);
  try { history.replaceState(null, '', `${location.pathname}?${p}`); } catch { /* file:// */ }
}
function setCity(id, { fit = true, announce = false } = {}) {
  if (!CITIES[id]) return;
  const changed = id !== state.city;
  state.city = id;
  store.set('miette-city', id);
  if (changed) {
    resetFilters();
    state.selected = null;
    if (state.position && distanceKm(state.position, CITIES[id].center) > CITIES[id].radiusKm) clearPosition();
  }
  citySelect.value = id;
  search.placeholder = label(CITIES[id].searchHint);
  applyMoment();
  renderTicker();
  if (fit) fitCity();
  updateUrl();
  if (announce && changed) showToast(t('cityChanged', { city: label(CITIES[id].name) }));
}
function setAppView(view) {
  if (view === state.view) return;
  if (state.view === 'list') listScroll = window.scrollY;
  state.view = view;
  layout.dataset.view = view;
  $$('[data-view-btn]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.viewBtn === view)));
  if (view === 'map' && map) {
    map.invalidateSize();
    const r = restaurants.find(x => x.id === state.selected && x.city === state.city);
    if (r) map.setView([r.lat, r.lng], Math.max(map.getZoom(), 15), { animate: false });
  }
  if (mobileQuery.matches) window.scrollTo({ top: view === 'list' ? listScroll : 0 });
}
function focusOnMap(id, { switchView = false } = {}) {
  const r = restaurants.find(x => x.id === id);
  if (!r) return;
  if (r.city !== state.city) setCity(r.city, { fit: false });
  if (!filteredRestaurants().some(x => x.id === id)) resetFilters();
  state.selected = id;
  if (switchView && mobileQuery.matches) setAppView('map');
  render();
  if (map) {
    map.setView([r.lat, r.lng], Math.max(map.getZoom(), 15), { animate: !reducedMotion.matches });
    if (!mobileQuery.matches) list.querySelector('.selected')?.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  } else if (switchView) showToast(t('mapUnavailable'));
}
function surprise() {
  if (rolling) return;
  const results = filteredRestaurants();
  if (!results.length) { showToast(t('noSurprise')); return; }
  const winner = results[Math.floor(Math.random() * results.length)];
  const finish = () => { openDetails(winner.id); showToast(t('surprisePick', { name: winner.name })); };
  if (reducedMotion.matches || results.length < 2 || (mobileQuery.matches && state.view === 'map')) { finish(); return; }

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
        finish();
      }, 380);
      return;
    }
    step++;
    setTimeout(tick, 55 + step * step * 0.9);
  };
  tick();
}
function toggleFavorite(id, { fromDetails = false } = {}) {
  const name = restaurants.find(r => r.id === id)?.name || '';
  if (state.favorites.has(id)) { state.favorites.delete(id); showToast(t('favRemoved', { name })); }
  else { state.favorites.add(id); showToast(t('favAdded', { name })); }
  store.set('miette-favorites', [...state.favorites]);
  render();
  if (fromDetails) { renderDetails(restaurants.find(r => r.id === id)); detailsContent.querySelector('[data-fav-details]')?.focus(); return; }
  const button = list.querySelector(`[data-favorite="${id}"]`);
  if (button) { button.classList.add('pop'); button.focus({ preventScroll: true }); }
}
async function shareRestaurant(r) {
  const url = shareUrl(r);
  const text = t('shareText', { name: r.name, category: label(categoryById(r.category)), area: r.neighborhood });
  if (navigator.share) { try { await navigator.share({ title: r.name, text, url }); } catch { /* partage annulé */ } return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); showToast(t('linkCopied')); }
  catch { showToast(t('shareFail')); }
}

/* ---------- Fiche restaurant ---------- */
const MENU_TAGS = { veggie: '🥗', vegan: '🌱', spicy: '🌶️', 'gluten-free': '🌾', new: '✨', chef: '👨‍🍳', halal: '☪️' };
const shortDay = day => new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 4 + day, 12)));
const fmtDate = iso => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
function fmtMoney(value, r) {
  const n = Number(value);
  return `${fmtNumber(n, Number.isInteger(n) ? 0 : 2)} ${CITIES[r.city].currency}`;
}
function promotionsSection(r) {
  const promos = r.promotions || [];
  if (!promos.length) return '';
  return `<section class="details-section"><h3>${t('promosTitle')}</h3><ul class="promo-list">${promos.map(p => {
    const when = [p.days?.length ? p.days.map(shortDay).join(', ') : '', p.endDate ? t('promoUntil', { date: fmtDate(p.endDate) }) : ''].filter(Boolean).join(' · ');
    return `<li class="${p.today ? 'is-today' : ''}"><strong>✦ ${escapeHtml(p.title)}</strong>${p.description ? `<span>${escapeHtml(p.description)}</span>` : ''}${when ? `<small>${escapeHtml(when)}${p.today ? '' : ` · ${t('promoNotToday')}`}</small>` : ''}</li>`;
  }).join('')}</ul></section>`;
}
function menuSection(r) {
  const menu = r.menu || [];
  if (!menu.length) return '';
  return `<section class="details-section"><h3>${t('menuTitle')}</h3>${menu.map((s, i) => `<details class="menu-group" ${i === 0 ? 'open' : ''}>
    <summary>${escapeHtml(s.name)} <span class="muted">${s.items.length}</span></summary>
    <ul class="menu-items">${s.items.map(item => `<li>
      ${item.photo ? `<img src="${escapeHtml(item.photo)}" alt="" loading="lazy" decoding="async">` : ''}
      <div class="menu-item-text"><div class="menu-item-head"><strong>${escapeHtml(item.name)}</strong>${(item.tags || []).map(tag => MENU_TAGS[tag] ? `<span class="menu-tag" title="${escapeHtml(t(`tag_${tag}`))}">${MENU_TAGS[tag]}</span>` : '').join('')}</div>${item.description ? `<span class="muted">${escapeHtml(item.description)}</span>` : ''}</div>
      ${item.price != null ? `<span class="menu-price">${escapeHtml(fmtMoney(item.price, r))}</span>` : ''}
    </li>`).join('')}</ul></details>`).join('')}</section>`;
}
function renderDetails(r) {
  if (!r) return;
  const c = CITIES[r.city];
  const now = cityNow(c.timeZone);
  const hours = r.hours;
  const status = statusOf(r);
  const isFavorite = state.favorites.has(r.id);
  const km = distanceTo(r);
  const phone = (r.phone || '').replace(/[^\d+]/g, '');
  const week = [1, 2, 3, 4, 5, 6, 0];
  const hoursRows = hours ? week.map(d => `<tr class="${d === now.day ? 'is-today' : ''}"><th scope="row">${escapeHtml(capitalize(dayName(d)))}${d === now.day ? ` <span class="today-pill">${t('today')}</span>` : ''}</th><td>${(hours[d] || []).length ? hours[d].map(([o, cl]) => `${o} – ${cl}`).join('<br>') : `<span class="muted">${t('closed')}</span>`}</td></tr>`).join('') : '';
  const services = (r.services || []).map(serviceById).filter(Boolean);
  const photos = r.photos || [];
  const hero = photos.length > 1
    ? `<div class="details-gallery" tabindex="0" aria-label="${escapeHtml(t('photos'))}">${photos.map((p, i) => `<img src="${escapeHtml(p.url)}" alt="${escapeHtml(p.caption || `${r.name} — ${i + 1}`)}" ${i ? 'loading="lazy"' : ''} decoding="async">`).join('')}</div><span class="gallery-count">📷 ${photos.length}</span>`
    : cardVisual(r, 'details-image');
  const website = r.website ? r.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : '';

  detailsDialog.dataset.id = r.id;
  detailsContent.innerHTML = `
    <div class="details-hero ${photos.length ? 'has-photo' : ''}" style="--c:${r.color}">
      ${hero}
      <div class="details-hero-actions">
        <button class="icon-button ${isFavorite ? 'is-favorite' : ''}" type="button" data-fav-details="${r.id}" aria-pressed="${isFavorite}" aria-label="${escapeHtml(t(isFavorite ? 'removeFav' : 'addFav'))}"><svg class="icon" aria-hidden="true"><use href="#i-heart"></use></svg></button>
        <button class="icon-button" type="button" data-close aria-label="${escapeHtml(t('close'))}"><svg class="icon" aria-hidden="true"><use href="#i-close"></use></svg></button>
      </div>
    </div>
    <div class="details-body">
      <span class="card-category">${r.emoji} ${escapeHtml(label(categoryById(r.category)))} · ${escapeHtml(r.neighborhood)}</span>
      <h2 id="details-name" class="details-name">${escapeHtml(r.name)}</h2>
      <div class="details-rating">${r.reviews ? `<span class="rating">★ ${fmtRating(r)}</span><span class="muted">${t('reviews', { n: fmtNumber(r.reviews) })}</span>` : `<span class="tag">${t('newPlace')}</span>`}${r.badge ? `<span class="tag">${escapeHtml(r.badge)}</span>` : ''}</div>
      <div class="card-status is-${status.state}">${escapeHtml(status.text)}</div>
      ${r.offer ? `<div class="details-offer">✦ ${escapeHtml(r.offer)}</div>` : ''}
      ${r.description ? `<p class="details-description">${escapeHtml(r.description)}</p>` : ''}

      <div class="details-actions">
        <a class="action action-primary" href="${directionsUrl(r)}" target="_blank" rel="noopener noreferrer" data-track><svg class="icon" aria-hidden="true"><use href="#i-route"></use></svg>${t('directions')}</a>
        ${phone ? `<a class="action" href="tel:${phone}" data-contact><svg class="icon" aria-hidden="true"><use href="#i-phone"></use></svg>${t('call')}</a>` : ''}
        ${phone && r.whatsapp ? `<a class="action action-wa" href="https://wa.me/${phone.replace(/\D/g, '')}" target="_blank" rel="noopener noreferrer" data-contact><svg class="icon" aria-hidden="true"><use href="#i-chat"></use></svg>${t('whatsapp')}</a>` : ''}
        <button class="action" type="button" data-share="${r.id}"><svg class="icon" aria-hidden="true"><use href="#i-share"></use></svg>${t('share')}</button>
      </div>

      ${promotionsSection(r)}

      <section class="details-section">
        <h3>${t('address')}</h3>
        <p>${escapeHtml(r.address)}${km !== null ? `<br><span class="muted">${escapeHtml(distanceText(km))}</span>` : ''}</p>
        <div class="inline-links"><button class="link-button" type="button" data-show-map="${r.id}"><svg class="icon" aria-hidden="true"><use href="#i-map"></use></svg>${t('showOnMap')}</button><a class="link-button" href="${wazeUrl(r)}" target="_blank" rel="noopener noreferrer" data-track><svg class="icon" aria-hidden="true"><use href="#i-route"></use></svg>${t('waze')}</a>${website ? `<a class="link-button" href="${escapeHtml(r.website)}" target="_blank" rel="noopener noreferrer" data-track>🌐 ${escapeHtml(website)}</a>` : ''}</div>
      </section>

      <section class="details-section">
        <h3>${t('avgPrice')}</h3>
        <p>≈ ${escapeHtml(priceText(r))} ${t('perPerson')} <span class="muted">· ${escapeHtml(priceLevelText(r))}</span></p>
      </section>

      ${menuSection(r)}

      ${r.specialties?.length ? `<section class="details-section"><h3>${t('specialties')}</h3><div class="chips static">${r.specialties.map(s => `<span class="chip">${escapeHtml(s)}</span>`).join('')}</div></section>` : ''}

      ${services.length ? `<section class="details-section"><h3>${t('servicesTitle')}</h3><ul class="service-list">${services.map(s => `<li><span aria-hidden="true">${s.icon}</span>${escapeHtml(label(s))}</li>`).join('')}</ul></section>` : ''}

      <section class="details-section">
        <h3>${t('hours')}</h3>
        ${hours ? `<table class="hours-table"><tbody>${hoursRows}</tbody></table>` : `<p class="muted">${t('noHours')}</p>`}
      </section>

      <button class="link-button report-link" type="button" data-report="${r.id}"><svg class="icon" aria-hidden="true"><use href="#i-flag"></use></svg>${t('report')}</button>
    </div>`;
}
function openDetails(id) {
  const r = restaurants.find(x => x.id === id);
  if (!r) return;
  if (r.city !== state.city) setCity(r.city, { fit: false });
  if (mobileQuery.matches && state.view === 'list') { state.selected = id; render(); }
  else focusOnMap(id);
  renderDetails(r);
  if (!detailsDialog.open) detailsDialog.showModal();
  detailsDialog.scrollTop = 0;
  updateUrl(id);
  track(id, 'view');
}

/* ---------- Proposer une adresse / signaler une erreur ---------- */
function openSuggest(type = 'suggest', r = null) {
  const field = name => suggestForm.elements.namedItem(name);
  suggestForm.reset();
  $('#suggest-city').innerHTML = Object.entries(CITIES).map(([id, c]) => `<option value="${id}">${escapeHtml(label(c.name))}</option>`).join('') + `<option value="other">…</option>`;
  $('#suggest-category').innerHTML = CATEGORIES.filter(c => c.id !== 'all').map(c => `<option value="${c.id}">${c.emoji} ${escapeHtml(label(c))}</option>`).join('');
  $('#suggest-title').textContent = t(type === 'report' ? 'reportTitle' : 'suggestTitle');
  $('#suggest-intro').textContent = t(type === 'report' ? 'reportIntro' : 'suggestIntro');
  field('type').value = type;
  field('restaurantId').value = r?.id || '';
  field('city').value = r?.city || state.city;
  if (r) { field('name').value = r.name; field('category').value = r.category; field('area').value = r.address; }
  if (!suggestDialog.open) suggestDialog.showModal();
  (r ? field('message') : field('name')).focus();
}
async function submitSuggestion(event) {
  event.preventDefault();
  const data = new FormData(suggestForm);
  const payload = Object.fromEntries(data.entries());
  payload.owner = data.has('owner');
  const submitButton = suggestForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  try {
    const response = await fetch('/api/public/submissions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'miette' }, body: JSON.stringify(payload) });
    if (response.ok) { suggestDialog.close(); showToast(t('sentApi')); return; }
    const { error } = await response.json().catch(() => ({}));
    if (response.status < 500 && error) { showToast(error); return; }
    sendByMessage(data);
  } catch { sendByMessage(data); }
  finally { submitButton.disabled = false; }
}
/* Secours si le serveur est injoignable : message pré-rempli par WhatsApp ou e-mail. */
function sendByMessage(data) {
  const type = data.get('type');
  const subject = `[miette] ${t(type === 'report' ? 'mailSubjectReport' : 'mailSubjectSuggest')} — ${data.get('name')}`;
  const cityId = data.get('city');
  const body = [
    subject, '',
    `Type : ${type === 'report' ? 'correction' : 'nouvelle adresse'}`,
    data.get('restaurantId') ? `Fiche : ${data.get('restaurantId')}` : '',
    `Nom : ${data.get('name')}`,
    `Ville : ${CITIES[cityId] ? CITIES[cityId].name.fr : 'autre'}`,
    `Catégorie : ${categoryById(data.get('category'))?.fr || ''}`,
    `Quartier / adresse : ${data.get('area') || '-'}`,
    `Téléphone : ${data.get('phone') || '-'}`,
    `Propriétaire : ${data.get('owner') ? 'oui' : 'non'}`, '',
    `${data.get('message') || ''}`
  ].filter(line => line !== null).join('\n');
  const { whatsapp, email } = APP_CONFIG.contact;
  if (whatsapp) window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(body)}`, '_blank', 'noopener');
  else location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  suggestDialog.close();
  showToast(t('sent'));
}

/* ---------- Statistiques pour les restaurateurs (vues de fiche, clics de contact) ---------- */
const trackedViews = new Set();
function track(id, type) {
  if (type === 'view') { if (trackedViews.has(id)) return; trackedViews.add(id); }
  const body = JSON.stringify({ id, type });
  fetch('/api/public/track', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'miette' }, body, keepalive: true }).catch(() => {});
}

/* ---------- Événements ---------- */
categoryContainer.addEventListener('click', event => { const button = event.target.closest('[data-category]'); if (!button) return; state.category = button.dataset.category; state.selected = null; render({ animate: true }); categoryContainer.querySelector(`[data-category="${state.category}"]`)?.focus(); });
search.addEventListener('input', () => { state.query = search.value; state.selected = null; render({ animate: true }); });
promoButton.addEventListener('click', () => { state.promos = !state.promos; state.selected = null; render({ animate: true }); });
openButton.addEventListener('click', () => { state.openNow = !state.openNow; state.selected = null; render({ animate: true }); });
favButton.addEventListener('click', () => { state.favoritesOnly = !state.favoritesOnly; state.selected = null; render({ animate: true }); });
surpriseButton.addEventListener('click', surprise);
sortSelect.addEventListener('change', () => { state.sort = sortSelect.value; render({ animate: true }); });
$('#budget-chips').addEventListener('click', event => {
  const chip = event.target.closest('[data-budget]'); if (!chip) return;
  const level = Number(chip.dataset.budget);
  state.budget.has(level) ? state.budget.delete(level) : state.budget.add(level);
  render({ animate: true }); $(`[data-budget="${level}"]`)?.focus();
});
$('#service-chips').addEventListener('click', event => {
  const chip = event.target.closest('[data-service]'); if (!chip) return;
  const id = chip.dataset.service;
  state.services.has(id) ? state.services.delete(id) : state.services.add(id);
  render({ animate: true }); $(`[data-service="${id}"]`)?.focus();
});
$('#clear-filters').addEventListener('click', () => { state.budget.clear(); state.services.clear(); state.sort = state.position ? 'distance' : 'recommended'; render({ animate: true }); });
$('#zone-chip').addEventListener('click', () => { state.bounds = null; render({ animate: true }); });
searchAreaButton.addEventListener('click', () => {
  if (!map) return;
  state.bounds = map.getBounds(); state.selected = null; searchAreaButton.hidden = true;
  render({ animate: true });
  showToast(t('zoneResults', { n: filteredRestaurants().length }));
});
citySelect.addEventListener('change', () => { setCity(citySelect.value, { announce: true }); render({ animate: true }); });
$('#suggest-open').addEventListener('click', () => openSuggest('suggest'));

list.addEventListener('click', event => {
  if (rolling) return;
  const favorite = event.target.closest('[data-favorite]');
  if (favorite) { toggleFavorite(favorite.dataset.favorite); return; }
  if (event.target.closest('[data-reload]')) { location.reload(); return; }
  if (event.target.closest('[data-reset]')) { resetFilters(); state.selected = null; render({ animate: true }); return; }
  const card = event.target.closest('[data-id]'); if (card) openDetails(card.dataset.id);
});
list.addEventListener('keydown', event => { if (event.target.matches('.restaurant-card') && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openDetails(event.target.dataset.id); } });
$('#ticker').addEventListener('click', event => { const item = event.target.closest('[data-ticker]'); if (item) openDetails(item.dataset.ticker); });
$$('[data-view-btn]').forEach(button => button.addEventListener('click', () => setAppView(button.dataset.viewBtn)));

detailsDialog.addEventListener('click', event => {
  if (event.target === detailsDialog || event.target.closest('[data-close]')) { detailsDialog.close(); return; }
  const r = restaurants.find(x => x.id === detailsDialog.dataset.id);
  if (!r) return;
  if (event.target.closest('[data-contact]')) {
    track(r.id, 'contact');
    if (APP_CONFIG.demo) { event.preventDefault(); showToast(t('demoContact')); }
    return;
  }
  if (event.target.closest('[data-track]')) { track(r.id, 'contact'); return; }
  if (event.target.closest('[data-share]')) { shareRestaurant(r); return; }
  if (event.target.closest('[data-fav-details]')) { toggleFavorite(r.id, { fromDetails: true }); return; }
  if (event.target.closest('[data-show-map]')) { detailsDialog.close(); focusOnMap(r.id, { switchView: true }); return; }
  if (event.target.closest('[data-report]')) { detailsDialog.close(); openSuggest('report', r); }
});
detailsDialog.addEventListener('close', () => updateUrl());
suggestDialog.addEventListener('click', event => { if (event.target === suggestDialog || event.target.closest('[data-close]')) suggestDialog.close(); });
suggestForm.addEventListener('submit', submitSuggestion);

document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); if (mobileQuery.matches) setAppView('list'); search.focus(); search.select(); }
  if (event.key === 'Escape' && document.activeElement === search && search.value) { search.value = ''; state.query = ''; render({ animate: true }); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && state.city) { applyMoment(); refreshStatuses(); } });
setInterval(() => { if (!document.hidden) refreshStatuses(); }, 60000);
if (/Mac|iPhone|iPad/i.test(navigator.userAgentData?.platform || navigator.platform || '')) $('#search-shortcut').textContent = '⌘ K';

/* ---------- Géolocalisation ---------- */
$('#locate').addEventListener('click', () => {
  if (!navigator.geolocation) { showToast(t('geoUnsupported')); return; }
  showToast(t('geoSearching'));
  navigator.geolocation.getCurrentPosition(position => {
    const coords = [position.coords.latitude, position.coords.longitude];
    const [nearestId, nearestKm] = Object.keys(CITIES).map(id => [id, distanceKm(coords, CITIES[id].center)]).sort((a, b) => a[1] - b[1])[0];
    if (nearestKm > CITIES[nearestId].radiusKm) {
      showToast(t('geoOutside', { cities: Object.values(CITIES).map(c => label(c.name)).join(', ') }));
      return;
    }
    if (nearestId !== state.city) setCity(nearestId, { fit: false });
    state.position = coords; state.sort = 'distance'; state.bounds = null; searchAreaButton.hidden = true;
    if (map) {
      setUserMarker(coords);
      const nearest = cityRestaurants().sort((a, b) => distanceKm(coords, [a.lat, a.lng]) - distanceKm(coords, [b.lat, b.lng])).slice(0, 5);
      map.fitBounds(L.latLngBounds([coords, ...nearest.map(r => [r.lat, r.lng])]), { padding: [70, 70], maxZoom: 15 });
    }
    render({ animate: true }); showToast(t('geoFound'));
  }, error => {
    const messages = { 1: 'geoDenied', 2: 'geoUnavailable', 3: 'geoTimeout' };
    showToast(t(messages[error.code] || 'geoError'));
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
});

/* ---------- Démarrage ---------- */
async function loadData() {
  const response = await fetch('/api/public/data', { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  APP_CONFIG = data.config;
  CITIES = data.cities;
  CATEGORIES = data.categories;
  SERVICES = data.services;
  restaurants = data.restaurants;
}
async function boot() {
  applyStaticI18n();
  list.innerHTML = `<div class="empty-state"><span class="empty-emoji" aria-hidden="true">🍳</span>${t('loading')}</div>`;
  try { await loadData(); }
  catch {
    list.innerHTML = `<div class="empty-state"><span class="empty-emoji" aria-hidden="true">🔌</span><strong>${t('loadErrorTitle')}</strong>${t('loadErrorText')}<br><button class="reset-button" type="button" data-reload>${t('retry')}</button></div>`;
    return;
  }
  if (!Object.keys(CITIES).length) { list.innerHTML = `<div class="empty-state">${t('emptyTitle')}</div>`; return; }
  state.city = pick(CITIES[params.get('city')] && params.get('city'), CITIES[store.get('miette-city')] && store.get('miette-city'), CITIES[APP_CONFIG.defaultCity] && APP_CONFIG.defaultCity, Object.keys(CITIES)[0]);
  renderCitySelect();
  initMap();
  setCity(state.city);
  render({ animate: true });
  const deepLink = params.get('r');
  if (deepLink && restaurants.some(r => r.id === deepLink)) openDetails(deepLink);
}
boot();

// Application installable + consultation hors ligne (nécessite http(s) : localhost ou hébergement).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* facultatif */ }));
}
