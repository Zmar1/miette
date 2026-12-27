/* Éditeur de fiche restaurant, partagé entre l'espace pro et l'administration.
   Chaque page reçoit ctx = { r, meta, admin, base, setR(r) } :
   r = fiche complète, base = préfixe des liens (#/ ou #/restaurants/ID/). */
import {
  api, h, icon, $, $$, toast, toastError, modal, confirmDialog, formModal, setBusy, readForm, field, selectField, toggle, bindCounters,
  watchForm, prepareImage, dropzone, bindDropzone, emptyState, statsChart, tagInput, bindTagInput, plural, fmtMoney, fmtNumber,
  DAY_ORDER, dayName, STATUS, statusPill, promoPill, promoWhen, MENU_TAGS, todayIso
} from './core.js';

export const publicLink = r => `/?city=${encodeURIComponent(r.cityId)}&r=${encodeURIComponent(r.id)}`;
const menuCount = r => r.menu.reduce((n, s) => n + s.items.length, 0);

/* ---------- Complétude de la fiche ---------- */
export function completeness(r) {
  const items = [
    { ok: (r.description || '').length >= 40, label: 'Une description qui donne envie', page: 'info', focus: 'description' },
    { ok: r.photos.length >= 3, label: `Au moins 3 photos (${r.photos.length}/3)`, page: 'photos' },
    { ok: !!r.hours, label: 'Vos horaires d’ouverture', page: 'hours' },
    { ok: !!r.phone, label: 'Un numéro de téléphone', page: 'info', focus: 'phone' },
    { ok: menuCount(r) >= 3, label: `Votre carte, au moins 3 plats (${Math.min(menuCount(r), 3)}/3)`, page: 'menu' },
    { ok: r.specialties.length > 0, label: 'Vos spécialités', page: 'info', focus: 'specialties' },
    { ok: r.services.length > 0, label: 'Vos services (terrasse, livraison…)', page: 'info', focus: 'services' },
    { ok: r.promotions.some(p => p.active && p.state !== 'expired'), label: 'Un bon plan pour attirer du monde', page: 'promos', bonus: true }
  ];
  const required = items.filter(i => !i.bonus);
  return { items, percent: Math.round((required.filter(i => i.ok).length / required.length) * 100) };
}

/* ---------- Aperçu / tableau de bord d'une fiche ---------- */
export async function overviewPage(view, ctx) {
  const { r } = ctx;
  const { items, percent } = completeness(r);
  const running = r.promotions.filter(p => p.state === 'running' || p.state === 'other-day' || p.state === 'scheduled');
  const statusText = {
    published: `Votre fiche est <strong>en ligne</strong> : les visiteurs de miette peuvent la découvrir.`,
    pending: `Votre fiche est <strong>en cours de validation</strong> par l’équipe miette. Vous pouvez déjà la compléter : elle sera mise en ligne dès qu’elle sera validée.`,
    hidden: `Votre fiche est <strong>masquée</strong> et n’apparaît pas sur le site. Contactez l’équipe miette pour plus d’informations.`
  }[r.status];
  view.innerHTML = `
    <div class="status-banner status-${r.status}">
      <span class="status-emoji" aria-hidden="true">${r.status === 'published' ? '🟢' : r.status === 'pending' ? '⏳' : '🙈'}</span>
      <p>${ctx.admin ? `${statusPill(r.status)} ${STATUS[r.status].hint}` : statusText}</p>
      ${r.status === 'published' ? `<a class="btn btn-ghost" href="${publicLink(r)}" target="_blank" rel="noopener">${icon('external')} Voir ma fiche</a>` : ''}
    </div>
    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h2>Votre fiche est complète à ${percent} %</h2></div>
        <div class="progress" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${percent}%"></span></div>
        <p class="muted small">${percent === 100 ? 'Bravo, votre fiche est au top ! 🎉' : 'Une fiche complète est beaucoup plus consultée. Il ne vous reste que quelques étapes :'}</p>
        <ul class="checklist">${items.map(i => `<li class="${i.ok ? 'is-done' : ''}"><a href="${ctx.base}${i.page}${i.focus ? `?focus=${i.focus}` : ''}">
          <span class="check-dot">${i.ok ? icon('check') : ''}</span><span>${h(i.label)}${i.bonus ? ' <span class="pill pill-info">bonus</span>' : ''}</span>${icon('right', 'chev')}</a></li>`).join('')}</ul>
      </section>
      <section class="card">
        <div class="card-head"><h2>Fréquentation</h2><span class="muted small">30 derniers jours</span></div>
        <div class="kpis-inline"><div><strong data-kpi="views">–</strong><span>vues de la fiche</span></div><div><strong data-kpi="contacts">–</strong><span>clics appel / itinéraire / site</span></div></div>
        <div class="chart-wrap" data-chart><div class="skeleton" style="height:160px"></div></div>
        <p class="chart-legend"><span class="lg-bar"></span> Vues <span class="lg-line"></span> Contacts</p>
      </section>
    </div>
    <section class="card">
      <div class="card-head"><h2>Vos bons plans</h2><a class="btn btn-ghost btn-sm" href="${ctx.base}promos">${icon('plus')} Nouvelle promo</a></div>
      ${running.length ? `<ul class="promo-mini">${running.map(p => `<li><strong>${h(p.title)}</strong> ${promoPill(p.state)}<span class="muted small">${h(promoWhen(p))}</span></li>`).join('')}</ul>`
        : `<p class="muted">Aucune promotion en cours. Un « dessert offert » ou un « happy hour » met votre fiche en avant avec un badge sur la carte.</p>`}
    </section>
    <div class="quick-actions">
      <a href="${ctx.base}photos" class="quick">${icon('image')}<span>Ajouter des photos</span></a>
      <a href="${ctx.base}menu" class="quick">${icon('book')}<span>Modifier la carte</span></a>
      <a href="${ctx.base}hours" class="quick">${icon('clock')}<span>Changer les horaires</span></a>
      <a href="${ctx.base}promos" class="quick">${icon('tag')}<span>Créer une promo</span></a>
    </div>`;
  try {
    const stats = await api(`/restaurants/${r.id}/stats?days=30`);
    if (!view.isConnected) return;
    $('[data-kpi=views]', view).textContent = fmtNumber(stats.reduce((n, s) => n + s.views, 0));
    $('[data-kpi=contacts]', view).textContent = fmtNumber(stats.reduce((n, s) => n + s.contacts, 0));
    $('[data-chart]', view).innerHTML = statsChart(stats);
  } catch (err) { $('[data-chart]', view).innerHTML = `<p class="muted">${h(err.message)}</p>`; }
}

/* ---------- Ma fiche : identité, adresse & carte, contact, prix & services ---------- */
const EMOJIS = ['🍽️', '🍕', '🍝', '🍣', '🍜', '🍔', '🥗', '🥙', '🌮', '🥐', '☕', '🍷', '🍺', '🍰', '🥘', '🍛', '🦞', '🥩', '🌿', '🧆'];

export function infoPage(view, ctx, query = {}) {
  const { r, meta } = ctx;
  const city = meta.cities.find(c => c.id === r.cityId) || meta.cities[0];
  const labels = city?.priceLabels || r.priceLabels;
  view.innerHTML = `
    <form class="bo-form editor-form" novalidate>
      <section class="card">
        <div class="card-head"><h2>Identité</h2></div>
        <div class="identity">
          <div class="identity-preview" aria-hidden="true">
            <div class="mini-card"><span class="mini-logo" data-preview="logo"></span><div><strong data-preview="name"></strong><small data-preview="meta"></small><em data-preview="badge"></em></div></div>
            <small class="muted">Aperçu sur la carte</small>
          </div>
          <div class="form-grid">
            ${field({ label: 'Nom du restaurant', name: 'name', value: r.name, required: true, max: 80 })}
            ${selectField({ label: 'Type de cuisine', name: 'categoryId', value: r.categoryId, options: meta.categories.map(c => ({ value: c.id, label: `${c.emoji} ${c.label}` })) })}
            ${field({ label: 'Accroche', name: 'badge', value: r.badge, max: 40, hint: 'Courte et percutante, ex. « Pâtes fraîches maison »' })}
            <div class="field"><span class="field-label">Emoji</span>
              <div class="emoji-row"><input name="emoji" value="${h(r.emoji)}" maxlength="8" class="emoji-input" aria-label="Emoji">
              <div class="emoji-picks">${EMOJIS.map(e => `<button type="button" data-emoji="${e}" aria-label="Choisir ${e}">${e}</button>`).join('')}</div></div>
            </div>
            ${field({ label: 'Description', name: 'description', value: r.description, type: 'textarea', max: 800, full: true, hint: 'Racontez votre cuisine, votre ambiance, ce qui vous rend unique.' })}
            <div class="field"><span class="field-label">Couleur du logo</span><span class="color-row"><input type="color" name="color" value="${h(r.color || '#1f4d3a')}"><span class="muted small">Utilisée pour votre pastille sur la carte</span></span></div>
            ${field({ label: 'Monogramme', name: 'logo', value: r.logo, max: 3, hint: '1 à 3 lettres, ex. « BC »' })}
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h2>Adresse & position</h2></div>
        <div class="form-grid">
          ${field({ label: 'Adresse', name: 'address', value: r.address, max: 160, full: true, attrs: 'autocomplete="street-address"' })}
          ${field({ label: 'Quartier', name: 'neighborhood', value: r.neighborhood, max: 60, hint: 'Ex. « Marais », « Kirchberg »' })}
          ${selectField({ label: 'Ville', name: 'cityId', value: r.cityId, options: meta.cities.map(c => ({ value: c.id, label: c.name })) })}
        </div>
        <div class="map-tools"><button type="button" class="btn btn-ghost btn-sm" data-geocode>${icon('search')} Placer depuis l’adresse</button>
          <span class="muted small">ou faites glisser l’épingle / cliquez sur la carte pour ajuster la position exacte.</span></div>
        <div class="map-picker" data-map></div>
        <input type="hidden" name="lat" value="${r.lat ?? ''}"><input type="hidden" name="lng" value="${r.lng ?? ''}">
      </section>

      <section class="card">
        <div class="card-head"><h2>Contact</h2></div>
        <div class="form-grid">
          ${field({ label: 'Téléphone', name: 'phone', value: r.phone, type: 'tel', max: 30, attrs: 'autocomplete="tel" placeholder="+33 1 23 45 67 89"' })}
          ${field({ label: 'Site web ou page Instagram', name: 'website', value: r.website, type: 'text', attrs: 'inputmode="url" placeholder="www.mon-restaurant.fr"' })}
          <div class="is-full">${toggle({ label: 'Ce numéro est joignable sur WhatsApp', name: 'whatsapp', checked: r.whatsapp, hint: 'Un bouton WhatsApp apparaîtra sur votre fiche.' })}</div>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h2>Prix & services</h2></div>
        <div class="form-grid">
          <div class="field"><span class="field-label">Gamme de prix</span>
            <div class="segmented" role="radiogroup">${[1, 2, 3].map(n => `<label><input type="radio" name="priceLevel" value="${n}" ${r.priceLevel === n ? 'checked' : ''}><span>${h(labels[n - 1])}</span></label>`).join('')}</div></div>
          ${field({ label: `Prix moyen d’un repas (${city?.currency || r.currency})`, name: 'avgPrice', value: r.avgPrice ?? '', type: 'number', attrs: 'min="0" step="0.5" inputmode="decimal"' })}
          <div class="field is-full" id="f-services"><span class="field-label">Services proposés</span>
            <div class="chips-toggle">${meta.services.map(s => `<label class="chip-check"><input type="checkbox" name="services" value="${h(s.id)}" data-list ${r.services.includes(s.id) ? 'checked' : ''}><span>${h(s.icon)} ${h(s.label)}</span></label>`).join('')}</div></div>
          <div class="field is-full" id="f-specialties"><span class="field-label">Spécialités <small class="muted">(10 max — Entrée pour valider)</small></span>
            ${tagInput({ name: 'specialties', values: r.specialties, placeholder: 'Ex. Carbonara, Tiramisu…' })}</div>
        </div>
      </section>
    </form>`;

  const form = $('form', view);
  bindCounters(form);
  bindTagInput($('.tag-input', form));

  const preview = () => {
    const d = readForm(form);
    const cat = meta.categories.find(c => c.id === d.categoryId);
    const logo = $('[data-preview=logo]', view);
    logo.textContent = d.logo || d.name.slice(0, 2);
    logo.style.background = d.color;
    $('[data-preview=name]', view).textContent = d.name || 'Votre restaurant';
    $('[data-preview=meta]', view).textContent = `${d.emoji || ''} ${cat?.label || ''} · ${d.neighborhood || ''}`;
    $('[data-preview=badge]', view).textContent = d.badge;
  };
  form.addEventListener('input', preview);
  preview();

  $('.emoji-picks', form).addEventListener('click', e => {
    const b = e.target.closest('[data-emoji]');
    if (!b) return;
    form.emoji.value = b.dataset.emoji;
    form.emoji.dispatchEvent(new Event('input', { bubbles: true }));
  });

  /* Carte Leaflet avec épingle déplaçable */
  const map = mapPicker($('[data-map]', view), {
    lat: r.lat ?? city?.lat, lng: r.lng ?? city?.lng,
    onMove: (lat, lng) => { form.lat.value = lat.toFixed(6); form.lng.value = lng.toFixed(6); form.lat.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  $('[data-geocode]', view).addEventListener('click', async e => {
    const d = readForm(form);
    const cityName = meta.cities.find(c => c.id === d.cityId)?.name || '';
    if (!d.address) { toast('Saisissez d’abord l’adresse.', 'error'); form.address.focus(); return; }
    setBusy(e.currentTarget, true);
    try {
      const found = await geocode(`${d.address}, ${cityName}`);
      if (!found) toast('Adresse introuvable. Placez l’épingle à la main sur la carte.', 'error');
      else { map?.moveTo(found.lat, found.lng); toast('Position trouvée ! Vérifiez l’épingle sur la carte.'); }
    } catch { toast('Service de localisation indisponible. Placez l’épingle à la main.', 'error'); }
    finally { setBusy(e.currentTarget, false); }
  });

  watchForm(form, {
    onSave: async d => {
      const body = { ...d, priceLevel: Number(d.priceLevel || 1), specialties: JSON.parse(d.specialties || '[]') };
      if (body.lat === '' || body.lng === '') { delete body.lat; delete body.lng; } else { body.lat = Number(body.lat); body.lng = Number(body.lng); }
      ctx.setR(await api(`/restaurants/${r.id}`, { method: 'PUT', body }));
    },
    onReset: () => infoPage(view, ctx)
  });

  if (query.focus) {
    const target = form.elements[query.focus] || $(`#f-${query.focus}`, view);
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => (target?.focus ? target : $('input', target))?.focus?.({ preventScroll: true }), 350);
  }
}

export function mapPicker(el, { lat, lng, zoom = 16, onMove }) {
  if (!window.L || lat == null) { el.innerHTML = '<p class="muted small map-off">Carte indisponible (hors ligne ?). La position actuelle est conservée.</p>'; return null; }
  const map = L.map(el, { scrollWheelZoom: false }).setView([lat, lng], zoom);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  const marker = L.marker([lat, lng], { draggable: true, autoPan: true }).addTo(map);
  marker.on('dragend', () => { const p = marker.getLatLng(); onMove(p.lat, p.lng); });
  map.on('click', e => { marker.setLatLng(e.latlng); onMove(e.latlng.lat, e.latlng.lng); });
  setTimeout(() => map.invalidateSize(), 50);
  return { map, moveTo: (la, ln) => { marker.setLatLng([la, ln]); map.setView([la, ln], 17); onMove(la, ln); } };
}

export async function geocode(q) {
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`, { headers: { 'Accept-Language': 'fr' } });
  const [hit] = await res.json();
  return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
}

/* ---------- Horaires ---------- */
const PRESETS = [
  { label: 'Midi & soir', hours: d => (d === 0 ? [] : [['12:00', '14:30'], ['19:00', '22:30']]) },
  { label: 'Non-stop 11h – 23h', hours: () => [['11:00', '23:00']] },
  { label: 'Café 8h – 18h', hours: d => (d === 0 ? [['09:00', '16:00']] : [['08:00', '18:00']]) },
  { label: 'Soir seulement', hours: d => (d === 1 ? [] : [['19:00', '23:30']]) }
];

export function hoursPage(view, ctx) {
  let hours = ctx.r.hours ? ctx.r.hours.map(d => d.map(r => [...r])) : null;
  view.innerHTML = `<form class="bo-form" novalidate><section class="card">
      <div class="card-head"><h2>Horaires d’ouverture</h2></div>
      <p class="muted small">Les visiteurs voient si vous êtes ouvert en ce moment. Pour un service après minuit, indiquez par exemple 19:00 → 02:00.</p>
      <div class="presets"><span class="muted small">Modèles rapides :</span>${PRESETS.map((p, i) => `<button type="button" class="chip" data-preset="${i}">${h(p.label)}</button>`).join('')}</div>
      ${toggle({ label: 'Ne pas afficher d’horaires', name: 'none', checked: !hours, hint: 'Si vos horaires changent souvent, les visiteurs seront invités à vous appeler.' })}
      <div class="hours-grid" data-rows></div>
    </section></form>`;
  const form = $('form', view);
  const rows = $('[data-rows]', view);
  const collect = () => {
    if (form.none.checked) return null;
    const out = Array.from({ length: 7 }, () => []);
    $$('.hours-row', rows).forEach(row => {
      const d = Number(row.dataset.day);
      if (!$('[data-open]', row).checked) return;
      $$('.range', row).forEach(rg => { const [a, b] = $$('input[type=time]', rg).map(i => i.value); if (a && b) out[d].push([a, b]); });
    });
    return out;
  };
  const render = () => {
    rows.hidden = !hours;
    if (!hours) { rows.innerHTML = ''; return; }
    rows.innerHTML = DAY_ORDER.map(d => {
      const ranges = hours[d] || [];
      const open = ranges.length > 0;
      return `<div class="hours-row ${open ? '' : 'is-closed'}" data-day="${d}">
        <label class="hours-day"><input type="checkbox" class="switch" data-open ${open ? 'checked' : ''}><strong>${dayName(d)}</strong></label>
        <div class="ranges">${open ? ranges.map((rg, i) => `<span class="range"><input type="time" value="${rg[0]}" step="300" required aria-label="Ouverture"><span aria-hidden="true">→</span><input type="time" value="${rg[1]}" step="300" required aria-label="Fermeture">
          <button type="button" class="icon-button" data-remove="${i}" aria-label="Supprimer cette plage">${icon('close')}</button></span>`).join('') : '<span class="muted">Fermé</span>'}
          ${open && ranges.length < 4 ? `<button type="button" class="link-btn" data-add>${icon('plus')} Ajouter une plage</button>` : ''}</div>
        ${open ? `<button type="button" class="link-btn" data-copy title="Appliquer ces horaires à tous les jours">${icon('copy')} Copier partout</button>` : '<span></span>'}
      </div>`;
    }).join('');
  };
  render();
  const { markDirty } = watchForm(form, {
    onSave: async () => { ctx.setR(await api(`/restaurants/${ctx.r.id}`, { method: 'PUT', body: { hours: collect() } })); hours = ctx.r.hours ? ctx.r.hours.map(d => d.map(r => [...r])) : null; render(); },
    onReset: () => hoursPage(view, ctx)
  });
  const change = fn => { hours = collect() || Array.from({ length: 7 }, () => []); fn(); render(); markDirty(); };

  form.none.addEventListener('change', () => { hours = form.none.checked ? null : (ctx.r.hours ? ctx.r.hours.map(d => d.map(x => [...x])) : Array.from({ length: 7 }, (_, d) => PRESETS[0].hours(d))); render(); });
  $('.presets', view).addEventListener('click', e => {
    const b = e.target.closest('[data-preset]');
    if (!b) return;
    form.none.checked = false;
    hours = Array.from({ length: 7 }, (_, d) => PRESETS[b.dataset.preset].hours(d));
    render(); markDirty();
  });
  rows.addEventListener('change', e => {
    const open = e.target.closest('[data-open]');
    if (!open) return;
    const d = Number(open.closest('.hours-row').dataset.day);
    change(() => { hours[d] = open.checked ? [['12:00', '14:30'], ['19:00', '22:30']] : []; });
  });
  rows.addEventListener('click', e => {
    const row = e.target.closest('.hours-row');
    if (!row) return;
    const d = Number(row.dataset.day);
    if (e.target.closest('[data-add]')) change(() => { const last = hours[d].at(-1); hours[d].push(last && last[1] < '18:00' ? ['19:00', '22:30'] : ['12:00', '14:30']); });
    else if (e.target.closest('[data-remove]')) change(() => { hours[d].splice(Number(e.target.closest('[data-remove]').dataset.remove), 1); });
    else if (e.target.closest('[data-copy]')) change(() => { hours = hours.map(() => hours[d].map(r => [...r])); toast(`Horaires du ${dayName(d).toLowerCase()} appliqués à toute la semaine.`); });
  });
}

/* ---------- Photos ---------- */
export function photosPage(view, ctx) {
  const { r } = ctx;
  view.innerHTML = `<section class="card">
      <div class="card-head"><h2>Photos <span class="muted small">${r.photos.length} / 30</span></h2></div>
      <p class="muted small">La première photo sert de <strong>couverture</strong> sur la carte et dans la liste. Conseil : des photos lumineuses, au format paysage, de vos plats et de la salle.</p>
      ${dropzone({ label: 'Glissez vos photos ici', hint: 'ou cliquez pour les choisir — plusieurs à la fois possible' })}
      <div class="upload-status" data-status hidden></div>
      ${r.photos.length ? `<ul class="photo-grid">${r.photos.map((p, i) => `<li class="photo-card" data-id="${p.id}">
          <div class="photo-thumb"><img src="${h(p.url)}" alt="${h(p.caption)}" loading="lazy">${i === 0 ? '<span class="cover-badge">★ Couverture</span>' : ''}</div>
          <input class="caption" value="${h(p.caption)}" maxlength="120" placeholder="Légende (facultatif)" aria-label="Légende de la photo">
          <div class="photo-actions">
            <button type="button" class="icon-button" data-act="left" ${i === 0 ? 'disabled' : ''} aria-label="Déplacer vers la gauche" title="Avancer">${icon('left')}</button>
            <button type="button" class="icon-button" data-act="right" ${i === r.photos.length - 1 ? 'disabled' : ''} aria-label="Déplacer vers la droite" title="Reculer">${icon('right')}</button>
            ${i ? `<button type="button" class="btn btn-ghost btn-sm" data-act="cover">${icon('star')} Couverture</button>` : '<span class="spacer"></span>'}
            <button type="button" class="icon-button danger" data-act="delete" aria-label="Supprimer la photo" title="Supprimer">${icon('trash')}</button>
          </div></li>`).join('')}</ul>`
        : emptyState({ emoji: '📸', title: 'Aucune photo pour le moment', text: 'Les fiches avec photos sont beaucoup plus consultées. Ajoutez-en au moins 3 !' })}
    </section>`;
  const status = $('[data-status]', view);
  bindDropzone($('.dropzone', view), async files => {
    status.hidden = false;
    status.innerHTML = `<span class="bo-spinner"></span> Préparation de ${plural(files.length, 'photo')}…`;
    try {
      const form = new FormData();
      const errors = [];
      for (const f of files) { try { form.append('photos', await prepareImage(f)); } catch (err) { errors.push(err.message); } }
      if (errors.length) toast(errors.join(' '), 'error');
      const count = form.getAll('photos').length;
      if (!count) { status.hidden = true; return; }
      status.innerHTML = `<span class="bo-spinner"></span> Envoi de ${plural(count, 'photo')}…`;
      ctx.setR({ ...ctx.r, photos: await api(`/restaurants/${r.id}/photos`, { method: 'POST', form }) });
      toast(`${plural(count, 'photo ajoutée', 'photos ajoutées')}`);
      photosPage(view, ctx);
    } catch (err) { status.hidden = true; toastError(err); }
  });
  const order = async ids => { ctx.setR({ ...ctx.r, photos: await api(`/restaurants/${r.id}/photos/order`, { method: 'PUT', body: { ids } }) }); photosPage(view, ctx); };
  view.onclick = async e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = Number(b.closest('[data-id]').dataset.id);
    const ids = ctx.r.photos.map(p => p.id);
    const i = ids.indexOf(id);
    try {
      if (b.dataset.act === 'delete') {
        if (!await confirmDialog({ title: 'Supprimer la photo ?', message: 'Elle sera retirée de votre fiche. Cette action est définitive.', confirm: 'Supprimer', danger: true })) return;
        ctx.setR({ ...ctx.r, photos: await api(`/restaurants/${r.id}/photos/${id}`, { method: 'DELETE' }) });
        toast('Photo supprimée'); photosPage(view, ctx);
      } else if (b.dataset.act === 'cover') { await order([id, ...ids.filter(x => x !== id)]); toast('Nouvelle photo de couverture'); }
      else { const j = b.dataset.act === 'left' ? i - 1 : i + 1; [ids[i], ids[j]] = [ids[j], ids[i]]; await order(ids); }
    } catch (err) { toastError(err); }
  };
  view.onchange = async e => {
    if (!e.target.matches('.caption')) return;
    const id = Number(e.target.closest('[data-id]').dataset.id);
    try { await api(`/restaurants/${r.id}/photos/${id}`, { method: 'PUT', body: { caption: e.target.value.trim() } }); ctx.r.photos.find(p => p.id === id).caption = e.target.value.trim(); toast('Légende enregistrée'); }
    catch (err) { toastError(err); }
  };
}

/* ---------- La carte (menu) ---------- */
const SUGGESTED_SECTIONS = ['Entrées', 'Plats', 'Desserts', 'Boissons', 'Formules', 'Pizzas', 'Pâtes', 'Salades', 'Burgers', 'Vins', 'Cocktails', 'Menu enfant'];

export function menuPage(view, ctx) {
  const { r } = ctx;
  const cur = r.currency;
  const sectionCard = (s, si) => `<section class="card menu-section" data-section="${s.id}">
      <div class="menu-section-head">
        <h2><button type="button" class="rename" data-act="rename-section" title="Renommer">${h(s.name)} ${icon('edit')}</button></h2>
        <span class="muted small">${plural(s.items.length, 'plat')}</span><span class="spacer"></span>
        <button type="button" class="icon-button" data-act="section-up" ${si === 0 ? 'disabled' : ''} aria-label="Monter la rubrique">${icon('up')}</button>
        <button type="button" class="icon-button" data-act="section-down" ${si === r.menu.length - 1 ? 'disabled' : ''} aria-label="Descendre la rubrique">${icon('down')}</button>
        <button type="button" class="icon-button danger" data-act="delete-section" aria-label="Supprimer la rubrique">${icon('trash')}</button>
      </div>
      ${s.items.length ? `<ul class="menu-list">${s.items.map((it, ii) => `<li class="menu-row ${it.available ? '' : 'is-off'}" data-item="${it.id}">
          <div class="menu-thumb">${it.photo ? `<img src="${h(it.photo)}" alt="" loading="lazy">` : '<span aria-hidden="true">🍽️</span>'}</div>
          <div class="menu-row-text"><strong>${h(it.name)}</strong> ${it.tags.map(t => `<span title="${h(MENU_TAGS[t]?.label)}">${MENU_TAGS[t]?.emoji || ''}</span>`).join('')}
            ${it.description ? `<small class="muted">${h(it.description)}</small>` : ''}${it.available ? '' : '<small class="pill pill-muted">Indisponible</small>'}</div>
          <span class="menu-row-price">${it.price != null ? h(fmtMoney(it.price, cur)) : ''}</span>
          <div class="menu-row-actions">
            <label class="mini-switch" title="Disponible aujourd’hui"><input type="checkbox" class="switch" data-act="available" ${it.available ? 'checked' : ''} aria-label="Disponible"></label>
            <button type="button" class="icon-button" data-act="item-up" ${ii === 0 ? 'disabled' : ''} aria-label="Monter">${icon('up')}</button>
            <button type="button" class="icon-button" data-act="item-down" ${ii === s.items.length - 1 ? 'disabled' : ''} aria-label="Descendre">${icon('down')}</button>
            <button type="button" class="icon-button" data-act="edit-item" aria-label="Modifier">${icon('edit')}</button>
          </div></li>`).join('')}</ul>` : '<p class="muted small menu-empty">Aucun plat dans cette rubrique.</p>'}
      <button type="button" class="btn btn-ghost btn-sm add-item" data-act="add-item">${icon('plus')} Ajouter un plat</button>
    </section>`;

  view.innerHTML = r.menu.length
    ? `<div class="page-actions"><p class="muted small">Votre carte apparaît sur votre fiche. Décochez un plat pour le masquer temporairement (rupture, saison…).</p>
        <button type="button" class="btn btn-primary" data-act="add-section">${icon('plus')} Nouvelle rubrique</button></div>
       ${r.menu.map(sectionCard).join('')}`
    : `<section class="card">${emptyState({ emoji: '📖', title: 'Créez votre carte en quelques clics', text: 'Choisissez les rubriques de votre carte (vous pourrez les renommer ensuite) :' })}
        <div class="suggest-sections">${SUGGESTED_SECTIONS.map((s, i) => `<label class="chip-check"><input type="checkbox" value="${h(s)}" ${i < 4 ? 'checked' : ''}><span>${h(s)}</span></label>`).join('')}</div>
        <div class="center"><button type="button" class="btn btn-primary" data-act="create-sections">${icon('check')} Créer ces rubriques</button></div></section>`;

  const setMenu = menu => { ctx.setR({ ...ctx.r, menu }); menuPage(view, ctx); };
  const base = `/restaurants/${r.id}/menu`;

  view.onclick = async e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.dataset.act === 'available') return;
    const sectionId = Number(b.closest('[data-section]')?.dataset.section);
    const itemId = Number(b.closest('[data-item]')?.dataset.item);
    const section = ctx.r.menu.find(s => s.id === sectionId);
    try {
      switch (b.dataset.act) {
        case 'create-sections': {
          const names = $$('.suggest-sections input:checked', view).map(i => i.value);
          if (!names.length) return toast('Cochez au moins une rubrique.', 'error');
          setMenu(await api(`${base}/sections`, { method: 'POST', body: { names } }));
          return toast('Rubriques créées. Ajoutez maintenant vos plats !');
        }
        case 'add-section': return sectionModal(null);
        case 'rename-section': return sectionModal(section);
        case 'delete-section':
          if (!await confirmDialog({ title: `Supprimer « ${section.name} » ?`, message: section.items.length ? `Les ${plural(section.items.length, 'plat')} de cette rubrique seront aussi supprimés.` : 'Cette rubrique est vide.', confirm: 'Supprimer', danger: true })) return;
          setMenu(await api(`${base}/sections/${sectionId}`, { method: 'DELETE' })); return toast('Rubrique supprimée');
        case 'section-up': case 'section-down': {
          const ids = ctx.r.menu.map(s => s.id); const i = ids.indexOf(sectionId); const j = b.dataset.act === 'section-up' ? i - 1 : i + 1;
          [ids[i], ids[j]] = [ids[j], ids[i]];
          return setMenu(await api(`${base}/sections/order`, { method: 'PUT', body: { ids } }));
        }
        case 'item-up': case 'item-down': {
          const ids = section.items.map(it => it.id); const i = ids.indexOf(itemId); const j = b.dataset.act === 'item-up' ? i - 1 : i + 1;
          [ids[i], ids[j]] = [ids[j], ids[i]];
          return setMenu(await api(`${base}/items/order`, { method: 'PUT', body: { sectionId, ids } }));
        }
        case 'add-item': return itemModal(null, sectionId);
        case 'edit-item': return itemModal(section.items.find(it => it.id === itemId), sectionId);
      }
    } catch (err) { toastError(err); }
  };
  view.onchange = async e => {
    if (e.target.dataset.act !== 'available') return;
    const itemId = Number(e.target.closest('[data-item]').dataset.item);
    try { setMenu(await api(`${base}/items/${itemId}`, { method: 'PUT', body: { available: e.target.checked } })); toast(e.target.checked ? 'Plat de nouveau disponible' : 'Plat masqué de la carte'); }
    catch (err) { e.target.checked = !e.target.checked; toastError(err); }
  };

  function sectionModal(section) {
    formModal({
      title: section ? 'Renommer la rubrique' : 'Nouvelle rubrique',
      submit: section ? 'Renommer' : 'Ajouter',
      fields: `${field({ label: 'Nom de la rubrique', name: 'name', value: section?.name || '', required: true, max: 60, attrs: 'autofocus placeholder="Ex. Entrées, Pizzas, Desserts…"' })}`,
      onSubmit: async d => setMenu(section ? await api(`${base}/sections/${section.id}`, { method: 'PUT', body: d }) : await api(`${base}/sections`, { method: 'POST', body: d }))
    });
  }

  function itemModal(item, sectionId) {
    let photoFile = null, removePhoto = false;
    const m = formModal({
      title: item ? 'Modifier le plat' : 'Nouveau plat', wide: true, submit: item ? 'Enregistrer' : 'Ajouter le plat',
      extraActions: item ? `<button type="button" class="btn btn-ghost danger" data-delete-item>${icon('trash')} Supprimer</button>` : '',
      fields: `<div class="item-form">
        <div class="item-photo"><span class="field-label">Photo du plat</span>
          <div class="item-photo-preview" data-preview>${item?.photo ? `<img src="${h(item.photo)}" alt="">` : ''}</div>
          ${dropzone({ multiple: false, label: 'Ajouter une photo', hint: 'facultatif' })}
          <button type="button" class="link-btn danger" data-remove-photo ${item?.photo ? '' : 'hidden'}>${icon('trash')} Retirer la photo</button>
        </div>
        <div class="form-grid">
          ${field({ label: 'Nom du plat', name: 'name', value: item?.name || '', required: true, max: 80, full: true, attrs: 'autofocus placeholder="Ex. Burrata crémeuse"' })}
          ${field({ label: 'Description', name: 'description', value: item?.description || '', type: 'textarea', max: 300, full: true, hint: 'Ingrédients, accompagnement…' })}
          ${field({ label: `Prix (${cur})`, name: 'price', value: item?.price ?? '', type: 'number', attrs: 'min="0" step="0.1" inputmode="decimal" placeholder="Ex. 14.5"' })}
          ${selectField({ label: 'Rubrique', name: 'sectionId', value: sectionId, options: ctx.r.menu.map(s => ({ value: s.id, label: s.name })) })}
          <div class="field is-full"><span class="field-label">Étiquettes</span><div class="chips-toggle">${Object.entries(MENU_TAGS).map(([k, t]) => `<label class="chip-check"><input type="checkbox" name="tags" value="${k}" data-list ${item?.tags.includes(k) ? 'checked' : ''}><span>${t.emoji} ${t.label}</span></label>`).join('')}</div></div>
          <div class="is-full">${toggle({ label: 'Disponible', name: 'available', checked: item ? item.available : true, hint: 'Décochez pour le masquer temporairement de la carte.' })}</div>
        </div></div>`,
      onOpen: (form, mm) => {
        bindCounters(form);
        const preview = $('[data-preview]', form);
        const removeBtn = $('[data-remove-photo]', form);
        bindDropzone($('.dropzone', form), async ([file]) => {
          try { photoFile = await prepareImage(file, 1200); removePhoto = false; preview.innerHTML = `<img src="${URL.createObjectURL(photoFile)}" alt="">`; removeBtn.hidden = false; }
          catch (err) { toastError(err); }
        });
        removeBtn.addEventListener('click', () => { photoFile = null; removePhoto = !!item?.photo; preview.innerHTML = ''; removeBtn.hidden = true; });
        $('[data-delete-item]', form)?.addEventListener('click', async () => {
          if (!await confirmDialog({ title: `Supprimer « ${item.name} » ?`, message: 'Ce plat sera retiré de votre carte.', confirm: 'Supprimer', danger: true })) return;
          try { setMenu(await api(`${base}/items/${item.id}`, { method: 'DELETE' })); mm.close(); toast('Plat supprimé'); } catch (err) { toastError(err); }
        });
      },
      onSubmit: async d => {
        const body = { ...d, sectionId: Number(d.sectionId) };
        let id = item?.id, menu;
        if (item) menu = await api(`${base}/items/${id}`, { method: 'PUT', body });
        else ({ id, menu } = await api(`${base}/items`, { method: 'POST', body }));
        if (photoFile) { const form = new FormData(); form.append('photo', photoFile); menu = await api(`${base}/items/${id}/photo`, { method: 'POST', form }); }
        else if (removePhoto) menu = await api(`${base}/items/${id}/photo`, { method: 'DELETE' });
        setMenu(menu);
        toast(item ? 'Plat modifié' : 'Plat ajouté à la carte');
      }
    });
    return m;
  }
}

/* ---------- Promotions ---------- */
const PROMO_TEMPLATES = [
  { emoji: '💸', title: '-10 % sur l’addition', description: 'Sur présentation de miette, hors boissons.' },
  { emoji: '🍹', title: 'Happy hour 18h – 20h', description: 'Cocktails et pintes à prix doux.' },
  { emoji: '🍰', title: 'Dessert offert', description: 'Pour tout plat acheté, le midi.' },
  { emoji: '🍽️', title: 'Formule midi', description: 'Entrée + plat ou plat + dessert.' },
  { emoji: '☕', title: 'Café offert', description: 'Avec chaque menu.' },
  { emoji: '🎉', title: 'Soirée spéciale', description: 'Animation et menu dégustation.' }
];

export function promosPage(view, ctx) {
  const { r } = ctx;
  view.innerHTML = `<div class="page-actions"><p class="muted small">Les promotions actives apparaissent sur votre fiche et un badge s’affiche sur la carte les jours concernés.</p>
      <button type="button" class="btn btn-primary" data-new>${icon('plus')} Nouvelle promotion</button></div>
    ${r.promotions.length ? `<div class="promo-cards">${r.promotions.map(p => `<article class="card promo-card ${p.active ? '' : 'is-off'}" data-promo="${p.id}">
        <div class="promo-card-head"><h3>${h(p.title)}</h3>${promoPill(p.state)}</div>
        ${p.description ? `<p>${h(p.description)}</p>` : ''}
        <p class="muted small">${icon('clock')} ${h(promoWhen(p))}</p>
        <div class="promo-card-actions">
          <label class="switch-inline"><input type="checkbox" class="switch" data-toggle ${p.active ? 'checked' : ''}> ${p.active ? 'Activée' : 'Désactivée'}</label>
          <span class="spacer"></span>
          <button type="button" class="icon-button" data-edit aria-label="Modifier">${icon('edit')}</button>
          <button type="button" class="icon-button" data-duplicate aria-label="Dupliquer" title="Dupliquer">${icon('copy')}</button>
          <button type="button" class="icon-button danger" data-delete aria-label="Supprimer">${icon('trash')}</button>
        </div></article>`).join('')}</div>`
      : `<section class="card">${emptyState({ emoji: '🏷️', title: 'Aucune promotion', text: 'Démarrez avec un modèle :' })}
          <div class="templates">${PROMO_TEMPLATES.map((t, i) => `<button type="button" class="template" data-template="${i}"><span>${t.emoji}</span><strong>${h(t.title)}</strong><small>${h(t.description)}</small></button>`).join('')}</div></section>`}`;

  const setPromos = promotions => { ctx.setR({ ...ctx.r, promotions }); promosPage(view, ctx); };
  const base = `/restaurants/${r.id}/promotions`;
  view.onclick = async e => {
    const card = e.target.closest('[data-promo]');
    const promo = card && ctx.r.promotions.find(p => p.id === Number(card.dataset.promo));
    try {
      if (e.target.closest('[data-new]')) promoModal(null);
      else if (e.target.closest('[data-template]')) promoModal({ ...PROMO_TEMPLATES[e.target.closest('[data-template]').dataset.template], days: [], active: true });
      else if (e.target.closest('[data-edit]')) promoModal(promo);
      else if (e.target.closest('[data-duplicate]')) promoModal({ ...promo, id: undefined, title: `${promo.title} (copie)` });
      else if (e.target.closest('[data-delete]')) {
        if (!await confirmDialog({ title: 'Supprimer la promotion ?', message: `« ${h(promo.title)} » sera définitivement supprimée. Pour la suspendre seulement, désactivez-la.`, confirm: 'Supprimer', danger: true })) return;
        setPromos(await api(`${base}/${promo.id}`, { method: 'DELETE' })); toast('Promotion supprimée');
      }
    } catch (err) { toastError(err); }
  };
  view.onchange = async e => {
    if (!e.target.matches('[data-toggle]')) return;
    const id = Number(e.target.closest('[data-promo]').dataset.promo);
    try { setPromos(await api(`${base}/${id}`, { method: 'PUT', body: { active: e.target.checked } })); toast(e.target.checked ? 'Promotion activée' : 'Promotion désactivée'); }
    catch (err) { e.target.checked = !e.target.checked; toastError(err); }
  };

  function promoModal(p) {
    const editing = p?.id;
    formModal({
      title: editing ? 'Modifier la promotion' : 'Nouvelle promotion', wide: true, submit: editing ? 'Enregistrer' : 'Publier la promotion',
      fields: `<div class="promo-form">
        <div class="form-grid">
          ${!p ? `<div class="field is-full"><span class="field-label">Partir d’un modèle</span><div class="chips-row">${PROMO_TEMPLATES.map((t, i) => `<button type="button" class="chip" data-fill="${i}">${t.emoji} ${h(t.title)}</button>`).join('')}</div></div>` : ''}
          ${field({ label: 'Titre de l’offre', name: 'title', value: p?.title || '', required: true, max: 60, full: true, attrs: 'autofocus placeholder="Ex. Dessert offert"' })}
          ${field({ label: 'Conditions', name: 'description', value: p?.description || '', type: 'textarea', max: 300, full: true, hint: 'Ex. « Le midi, du lundi au vendredi, hors boissons »' })}
          <div class="field is-full"><span class="field-label">Jours de validité</span>
            <div class="chips-toggle days">${DAY_ORDER.map(d => `<label class="chip-check"><input type="checkbox" name="days" value="${d}" data-list data-number ${p?.days?.includes(d) ? 'checked' : ''}><span>${dayName(d, 'short')}</span></label>`).join('')}</div>
            <small class="field-hint">Aucun jour coché = tous les jours.</small></div>
          ${field({ label: 'Début (facultatif)', name: 'startDate', value: p?.startDate || '', type: 'date', attrs: `min="${editing ? '' : todayIso()}"` })}
          ${field({ label: 'Fin (facultatif)', name: 'endDate', value: p?.endDate || '', type: 'date' })}
          <div class="is-full">${toggle({ label: 'Activer la promotion', name: 'active', checked: p ? p.active !== false : true })}</div>
        </div>
        <aside class="promo-preview"><span class="field-label">Aperçu sur la carte</span>
          <div class="preview-card"><div class="preview-photo" style="${r.photos[0] ? `background-image:url('${h(r.photos[0].url)}')` : `background:${h(r.color)}`}"><span class="offer" data-pv-title></span></div>
          <strong>${h(r.name)}</strong><small class="muted" data-pv-when></small></div></aside>
      </div>`,
      onOpen: form => {
        bindCounters(form);
        const update = () => {
          const d = readForm(form);
          $('[data-pv-title]', form).textContent = `🏷️ ${d.title || 'Votre offre'}`;
          $('[data-pv-when]', form).textContent = promoWhen({ days: d.days, startDate: d.startDate, endDate: d.endDate });
        };
        form.addEventListener('input', update); form.addEventListener('change', update); update();
        form.addEventListener('click', e => {
          const b = e.target.closest('[data-fill]');
          if (!b) return;
          const t = PROMO_TEMPLATES[b.dataset.fill];
          form.elements.title.value = t.title; form.elements.description.value = t.description;
          for (const el of [form.elements.title, form.elements.description]) el.dispatchEvent(new Event('input', { bubbles: true }));
        });
      },
      onSubmit: async d => {
        const promotions = editing ? await api(`${base}/${p.id}`, { method: 'PUT', body: d }) : await api(base, { method: 'POST', body: d });
        setPromos(promotions);
        toast(editing ? 'Promotion modifiée' : d.active ? 'Promotion publiée 🎉' : 'Promotion enregistrée (désactivée)');
      }
    });
  }
}
