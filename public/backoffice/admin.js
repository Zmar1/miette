/* Pages de l'administration : tableau de bord, fiches, utilisateurs, demandes, promotions, référentiels, paramètres. */
import {
  api, h, icon, $, $$, toast, toastError, modal, confirmDialog, formModal, readForm, field, selectField, toggle, bindCounters, watchForm,
  loadingBlock, emptyState, statusPill, promoPill, promoWhen, timeAgo, fmtNumber, plural, copyText, STATUS, PROMO_STATE
} from './core.js';
import { overviewPage, infoPage, hoursPage, photosPage, menuPage, promosPage, publicLink, mapPicker, geocode } from './editor.js';

/* ---------- Navigation & pastilles ---------- */
const badges = { requests: 0, pending: 0, at: 0 };
export const adminNav = () => [
  { key: 'dashboard', href: '#/dashboard', icon: 'home', label: 'Tableau de bord' },
  { key: 'restaurants', href: '#/restaurants', icon: 'store', label: 'Restaurants', badge: badges.pending || '' },
  { key: 'requests', href: '#/requests', icon: 'inbox', label: 'Demandes', badge: badges.requests || '' },
  { key: 'promos', href: '#/promos', icon: 'tag', label: 'Promotions' },
  { key: 'users', href: '#/users', icon: 'users', label: 'Utilisateurs' },
  { key: 'refs', href: '#/refs', icon: 'layers', label: 'Référentiels' },
  { key: 'settings', href: '#/settings', icon: 'settings', label: 'Paramètres' }
];
export async function refreshAdminBadges(rerender, force = false) {
  if (!force && Date.now() - badges.at < 20000) return;
  badges.at = Date.now();
  try {
    const { kpis } = await api('/admin/dashboard');
    const changed = badges.requests !== kpis.openRequests || badges.pending !== kpis.pending;
    Object.assign(badges, { requests: kpis.openRequests, pending: kpis.pending });
    if (changed) rerender();
  } catch { /* pastilles non critiques */ }
}
const invalidateBadges = () => { badges.at = 0; };

let meta = null;
const loadMeta = async (force = false) => (meta && !force ? meta : (meta = await api('/restaurants/meta')));
const cityName = id => meta?.cities.find(c => c.id === id)?.name || id;

/* ---------- Tableau de bord ---------- */
async function dashboardPage(view, { setHeader, app }) {
  setHeader({ title: 'Tableau de bord', subtitle: 'Vue d’ensemble du guide' });
  const d = await api('/admin/dashboard');
  Object.assign(badges, { requests: d.kpis.openRequests, pending: d.kpis.pending, at: Date.now() });
  app.renderNav();
  const k = d.kpis;
  const kpi = (value, label, ico, href, tone = '') => `<a class="kpi ${tone}" href="${href}">${icon(ico)}<strong>${fmtNumber(value)}</strong><span>${label}</span></a>`;
  view.innerHTML = `
    <div class="kpi-grid">
      ${kpi(k.published, 'fiches en ligne', 'store', '#/restaurants?status=published')}
      ${kpi(k.pending, 'fiches à valider', 'clock', '#/restaurants?status=pending', k.pending ? 'is-warn' : '')}
      ${kpi(k.openRequests, 'demandes à traiter', 'inbox', '#/requests', k.openRequests ? 'is-warn' : '')}
      ${kpi(k.pros, 'restaurateurs', 'users', '#/users?role=pro')}
      ${kpi(k.runningPromos, 'promos en cours', 'tag', '#/promos?state=running')}
      ${kpi(k.views30, 'vues (30 j)', 'eye', '#/dashboard')}
      ${kpi(k.contacts30, 'contacts (30 j)', 'phone', '#/dashboard')}
      ${kpi(k.hidden, 'fiches masquées', 'eye-off', '#/restaurants?status=hidden')}
    </div>
    <div class="grid-2">
      <section class="card"><div class="card-head"><h2>Fiches à valider</h2><a href="#/restaurants?status=pending" class="link-btn">Tout voir</a></div>
        ${d.pendingRestaurants.length ? `<ul class="simple-list">${d.pendingRestaurants.map(r => `<li data-id="${h(r.id)}"><span class="claim-emoji">${h(r.emoji)}</span>
          <a href="#/restaurants/${encodeURIComponent(r.id)}"><strong>${h(r.name)}</strong><small class="muted">${h(r.cityName)} · ${r.ownerName ? h(r.ownerName) : 'sans restaurateur'} · ${timeAgo(r.createdAt)}</small></a>
          <button class="btn btn-sm btn-primary" type="button" data-publish>${icon('check')} Publier</button></li>`).join('')}</ul>`
          : '<p class="muted">Rien à valider, tout est à jour ✨</p>'}</section>
      <section class="card"><div class="card-head"><h2>Demandes récentes</h2><a href="#/requests" class="link-btn">Tout voir</a></div>
        ${d.requests.length ? `<ul class="simple-list">${d.requests.map(s => `<li><span class="claim-emoji">${REQUEST_TYPES[s.type].emoji}</span>
          <a href="#/requests"><strong>${h(REQUEST_TYPES[s.type].label)} · ${h(s.restaurantName || s.name)}</strong><small class="muted">${h(s.user?.name || s.phone || 'Visiteur')} · ${timeAgo(s.createdAt)}</small></a></li>`).join('')}</ul>`
          : '<p class="muted">Aucune demande en attente.</p>'}</section>
      <section class="card"><div class="card-head"><h2>Fiches les plus vues</h2><span class="muted small">30 jours</span></div>
        ${d.topViewed.length ? `<ol class="rank-list">${d.topViewed.map(r => `<li><a href="#/restaurants/${encodeURIComponent(r.id)}">${h(r.emoji)} ${h(r.name)}</a><span class="muted small">${plural(r.views, 'vue')} · ${plural(r.contacts, 'contact')}</span></li>`).join('')}</ol>`
          : '<p class="muted">Pas encore de statistiques. Elles apparaîtront dès les premières visites.</p>'}</section>
      <section class="card"><div class="card-head"><h2>Activité récente</h2></div>
        ${d.activity.length ? `<ul class="activity">${d.activity.map(a => `<li><span class="dot ${a.role === 'admin' ? 'is-admin' : ''}"></span><span><strong>${h(a.userName || 'Système')}</strong> — ${h(a.action)}${a.target ? ` <em>${h(a.target)}</em>` : ''}</span><time class="muted small">${timeAgo(a.createdAt)}</time></li>`).join('')}</ul>`
          : '<p class="muted">Aucune activité pour le moment.</p>'}</section>
    </div>`;
  view.onclick = async e => {
    const b = e.target.closest('[data-publish]');
    if (!b) return;
    try { await api(`/restaurants/${encodeURIComponent(b.closest('[data-id]').dataset.id)}`, { method: 'PUT', body: { status: 'published' } }); toast('Fiche publiée 🎉'); invalidateBadges(); app.refresh(); }
    catch (err) { toastError(err); }
  };
}

/* ---------- Restaurants : liste ---------- */
async function restaurantsPage(view, { setHeader, query, app }) {
  await loadMeta();
  setHeader({ title: 'Restaurants', actions: `<button class="btn btn-primary" type="button" data-new-restaurant>${icon('plus')} Nouvelle fiche</button>` });
  view.innerHTML = `<div class="toolbar">
      <label class="search-box">${icon('search')}<input type="search" data-q value="${h(query.q || '')}" placeholder="Rechercher un nom, une adresse…" aria-label="Rechercher"></label>
      <select data-city aria-label="Ville"><option value="">Toutes les villes</option>${meta.cities.map(c => `<option value="${h(c.id)}" ${query.city === c.id ? 'selected' : ''}>${h(c.name)}</option>`).join('')}</select>
      <select data-status aria-label="Statut"><option value="">Tous les statuts</option>${Object.entries(STATUS).map(([k, s]) => `<option value="${k}" ${query.status === k ? 'selected' : ''}>${s.label}</option>`).join('')}</select>
      ${query.owner ? `<span class="chip is-on">Restaurateur filtré <a href="#/restaurants" aria-label="Retirer le filtre">×</a></span>` : ''}
    </div><div data-list>${loadingBlock()}</div>`;
  const list = $('[data-list]', view);
  const load = async () => {
    const p = new URLSearchParams();
    const q = $('[data-q]', view).value.trim(), city = $('[data-city]', view).value, status = $('[data-status]', view).value;
    if (q) p.set('q', q); if (city) p.set('city', city); if (status) p.set('status', status); if (query.owner) p.set('owner', query.owner);
    history.replaceState(null, '', `#/restaurants${p.toString() ? `?${p}` : ''}`);
    const rows = await api(`/restaurants?${p}`);
    list.innerHTML = rows.length ? `<p class="muted small">${plural(rows.length, 'fiche')}</p><div class="table-wrap"><table class="table">
      <thead><tr><th>Restaurant</th><th>Statut</th><th>Restaurateur</th><th>Contenu</th><th>Modifiée</th></tr></thead>
      <tbody>${rows.map(r => `<tr data-href="#/restaurants/${encodeURIComponent(r.id)}" tabindex="0">
        <td><div class="cell-main">${r.cover ? `<img src="${h(r.cover)}" alt="" class="thumb">` : `<span class="thumb thumb-emoji" style="background:${h(r.color)}">${h(r.emoji)}</span>`}
          <span><strong>${h(r.name)}</strong><small class="muted">${h(r.cityName)}</small></span></div></td>
        <td data-label="Statut">${statusPill(r.status)}</td>
        <td data-label="Restaurateur">${r.owner ? h(r.owner.name) : '<span class="muted">—</span>'}</td>
        <td data-label="Contenu"><span class="muted small">${icon('image')} ${r.photoCount} · ${icon('book')} ${r.menuCount}${r.runningPromos ? ` · <span class="pill pill-ok">${plural(r.runningPromos, 'promo')}</span>` : ''}</span></td>
        <td data-label="Modifiée" class="muted small">${timeAgo(r.updatedAt)}</td></tr>`).join('')}</tbody></table></div>`
      : emptyState({ emoji: '🔍', title: 'Aucune fiche trouvée', text: 'Modifiez les filtres ou créez une nouvelle fiche.' });
  };
  let timer;
  $('[data-q]', view).addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load().catch(toastError), 250); });
  $$('select', view).forEach(s => s.addEventListener('change', () => load().catch(toastError)));
  list.addEventListener('click', e => { const tr = e.target.closest('tr[data-href]'); if (tr) location.hash = tr.dataset.href; });
  list.addEventListener('keydown', e => { const tr = e.target.closest('tr[data-href]'); if (tr && e.key === 'Enter') location.hash = tr.dataset.href; });
  $('[data-new-restaurant]')?.addEventListener('click', () => newRestaurantModal({}, app));
  await load();
}

async function newRestaurantModal(prefill = {}, app, onCreated) {
  await loadMeta(true);
  formModal({
    title: 'Nouvelle fiche', submit: 'Créer la fiche',
    fields: `<div class="form-grid">
      ${field({ label: 'Nom du restaurant', name: 'name', value: prefill.name || '', required: true, max: 80, full: true, attrs: 'autofocus' })}
      ${selectField({ label: 'Ville', name: 'cityId', value: prefill.cityId || meta.cities[0]?.id, options: meta.cities.map(c => ({ value: c.id, label: c.name })), required: true })}
      ${selectField({ label: 'Type de cuisine', name: 'categoryId', value: prefill.categoryId || '', options: [{ value: '', label: 'Choisir…' }, ...meta.categories.map(c => ({ value: c.id, label: `${c.emoji} ${c.label}` }))], required: true })}
      ${field({ label: 'Adresse', name: 'address', value: prefill.address || '', max: 160, full: true })}
      ${field({ label: 'Quartier', name: 'neighborhood', value: prefill.neighborhood || '', max: 60 })}
      ${field({ label: 'Téléphone', name: 'phone', value: prefill.phone || '', type: 'tel', max: 30 })}
      ${selectField({ label: 'Statut', name: 'status', value: prefill.status || 'pending', options: Object.entries(STATUS).map(([k, s]) => ({ value: k, label: s.label })), hint: 'Laissez « En attente » le temps de compléter la fiche.' })}
      ${selectField({ label: 'Restaurateur', name: 'ownerId', value: prefill.ownerId || '', options: [{ value: '', label: 'Aucun pour l’instant' }, ...meta.owners.map(o => ({ value: o.id, label: `${o.name} (${o.email})` }))] })}
    </div>`,
    onSubmit: async d => {
      const r = await api('/restaurants', { method: 'POST', body: d });
      toast('Fiche créée. Complétez-la maintenant !');
      invalidateBadges();
      await onCreated?.(r);
      app.navigate(`#/restaurants/${encodeURIComponent(r.id)}/info`);
    }
  });
}

/* ---------- Restaurant : éditeur à onglets ---------- */
const TABS = [
  { key: 'overview', label: 'Aperçu', icon: 'chart', render: overviewPage },
  { key: 'info', label: 'Fiche', icon: 'store', render: infoPage },
  { key: 'hours', label: 'Horaires', icon: 'clock', render: hoursPage },
  { key: 'photos', label: 'Photos', icon: 'image', render: photosPage },
  { key: 'menu', label: 'Carte', icon: 'book', render: menuPage },
  { key: 'promos', label: 'Promos', icon: 'tag', render: promosPage },
  { key: 'admin', label: 'Gestion', icon: 'settings', render: adminTab }
];
let cached = null;

async function restaurantEditor(view, { params, query, setHeader, app }) {
  await loadMeta();
  const tab = TABS.find(t => t.key === params.tab) || TABS[0];
  if (cached?.id !== params.id || tab.key === 'overview') cached = await api(`/restaurants/${encodeURIComponent(params.id)}`);
  const base = `#/restaurants/${encodeURIComponent(params.id)}/`;
  const header = r => setHeader({
    title: `${r.emoji} ${r.name}`,
    subtitle: `<a href="#/restaurants" class="back-link">${icon('left')} Restaurants</a> · ${statusPill(r.status)} · ${h(cityName(r.cityId))} · ${r.owner ? `géré par <a href="#/users?q=${encodeURIComponent(r.owner.email)}">${h(r.owner.name)}</a>` : 'sans restaurateur'}`,
    actions: `${r.status !== 'published' ? `<button class="btn btn-primary" type="button" data-quick-publish>${icon('check')} Publier</button>` : ''}
      ${r.status === 'published' ? `<a class="btn btn-ghost" href="${publicLink(r)}" target="_blank" rel="noopener">${icon('external')} Voir sur le site</a>` : ''}`
  });
  const ctx = { r: cached, meta, admin: true, base, setR: r => { cached = r; ctx.r = r; header(r); } };
  header(cached);
  $('[data-quick-publish]')?.addEventListener('click', async () => {
    try { ctx.setR(await api(`/restaurants/${encodeURIComponent(ctx.r.id)}`, { method: 'PUT', body: { status: 'published' } })); toast('Fiche publiée 🎉'); invalidateBadges(); app.refresh(); }
    catch (err) { toastError(err); }
  });
  view.innerHTML = `<nav class="tabs tabs-scroll" aria-label="Sections de la fiche">${TABS.map(t => `<a class="tab ${t === tab ? 'is-active' : ''}" href="${base}${t.key}" ${t === tab ? 'aria-current="page"' : ''}>${icon(t.icon)} ${t.label}</a>`).join('')}</nav><div data-tab-view></div>`;
  await tab.render($('[data-tab-view]', view), ctx, query, app);
}

function adminTab(view, ctx, _query, app) {
  const { r } = ctx;
  view.innerHTML = `<form class="bo-form" novalidate>
    <section class="card"><div class="card-head"><h2>Statut de la fiche</h2></div>
      <div class="radio-cards">${Object.entries(STATUS).map(([k, s]) => `<label class="radio-card"><input type="radio" name="status" value="${k}" ${r.status === k ? 'checked' : ''}><span>${statusPill(k)}<small>${s.hint}</small></span></label>`).join('')}</div>
    </section>
    <section class="card"><div class="card-head"><h2>Restaurateur</h2></div>
      ${selectField({ label: 'Compte qui gère cette fiche', name: 'ownerId', value: r.owner?.id || '', options: [{ value: '', label: 'Aucun' }, ...meta.owners.map(o => ({ value: o.id, label: `${o.name} (${o.email})` }))], hint: 'Le restaurateur pourra modifier la fiche, les photos, la carte et les promos depuis son espace pro.' })}
    </section>
    <section class="card"><div class="card-head"><h2>Note & présentation</h2></div>
      <div class="form-grid">
        ${field({ label: 'Note moyenne (sur 5)', name: 'rating', value: r.rating ?? '', type: 'number', attrs: 'min="0" max="5" step="0.1"' })}
        ${field({ label: 'Nombre d’avis', name: 'reviews', value: r.reviews ?? '', type: 'number', attrs: 'min="0" step="1"', hint: '0 = la fiche affiche « Nouveau »' })}
        <div class="is-full">${toggle({ label: 'Illustration dessinée', name: 'art', checked: r.art, hint: 'Affichée à la place de la couverture tant qu’aucune photo n’est ajoutée.' })}</div>
      </div>
    </section>
  </form>
  <section class="card danger-zone"><div class="card-head"><h2>Zone sensible</h2></div>
    <p class="muted small">La suppression efface définitivement la fiche, ses photos, sa carte, ses promotions et ses statistiques. Pour la retirer temporairement du site, choisissez plutôt le statut « Masquée ».</p>
    <button class="btn btn-danger" type="button" data-delete>${icon('trash')} Supprimer la fiche</button></section>`;
  watchForm($('form', view), {
    onSave: async d => { ctx.setR(await api(`/restaurants/${encodeURIComponent(r.id)}`, { method: 'PUT', body: { ...d, ownerId: d.ownerId || null } })); invalidateBadges(); adminTab(view, ctx, _query, app); },
    onReset: () => adminTab(view, ctx, _query, app)
  });
  $('[data-delete]', view).addEventListener('click', async () => {
    if (!await confirmDialog({ title: `Supprimer « ${h(r.name)} » ?`, message: `Cette action est <strong>définitive</strong> : ${plural(r.photos.length, 'photo')}, ${plural(r.menu.reduce((n, s) => n + s.items.length, 0), 'plat')} et ${plural(r.promotions.length, 'promotion')} seront supprimés.`, confirm: 'Supprimer définitivement', danger: true })) return;
    try { await api(`/restaurants/${encodeURIComponent(r.id)}`, { method: 'DELETE' }); cached = null; toast('Fiche supprimée'); app.navigate('#/restaurants'); }
    catch (err) { toastError(err); }
  });
}

/* ---------- Utilisateurs ---------- */
const genPassword = () => { const a = new Uint8Array(9); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/[+/=]/g, '').slice(0, 12); };

async function usersPage(view, { setHeader, query, app }) {
  setHeader({ title: 'Utilisateurs', subtitle: 'Équipe miette et restaurateurs', actions: `<button class="btn btn-primary" type="button" data-new-user>${icon('plus')} Nouveau compte</button>` });
  const role = query.role || '';
  view.innerHTML = `<div class="toolbar">
      <div class="tabs tabs-pills" role="tablist">${[['', 'Tous'], ['pro', 'Restaurateurs'], ['admin', 'Administrateurs']].map(([k, l]) => `<a class="tab ${role === k ? 'is-active' : ''}" href="#/users${k ? `?role=${k}` : ''}">${l}</a>`).join('')}</div>
      <label class="search-box">${icon('search')}<input type="search" data-q value="${h(query.q || '')}" placeholder="Nom ou e-mail" aria-label="Rechercher"></label>
    </div><div data-list>${loadingBlock()}</div>`;
  let users = [];
  const list = $('[data-list]', view);
  const load = async () => {
    const p = new URLSearchParams();
    if (role) p.set('role', role);
    const q = $('[data-q]', view).value.trim();
    if (q) p.set('q', q);
    users = await api(`/admin/users?${p}`);
    list.innerHTML = users.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>Compte</th><th>Rôle</th><th>Restaurants</th><th>Dernière connexion</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${users.map(u => `<tr data-user="${u.id}" class="${u.active ? '' : 'is-off'}">
        <td><div class="cell-main"><span class="avatar">${h(u.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase())}</span><span><strong>${h(u.name)}</strong><small class="muted">${h(u.email)}</small></span></div></td>
        <td data-label="Rôle">${u.role === 'admin' ? '<span class="pill pill-info">Admin</span>' : '<span class="pill">Restaurateur</span>'}${u.active ? '' : ' <span class="pill pill-muted">Désactivé</span>'}${u.mustChangePassword ? ' <span class="pill pill-warn" title="Doit changer son mot de passe">MDP provisoire</span>' : ''}</td>
        <td data-label="Restaurants">${u.restaurants.length ? u.restaurants.map(r => `<a class="chip chip-sm" href="#/restaurants/${encodeURIComponent(r.id)}">${h(r.emoji)} ${h(r.name)}</a>`).join(' ') : '<span class="muted">—</span>'}</td>
        <td data-label="Connexion" class="muted small">${timeAgo(u.lastLoginAt)}</td>
        <td class="row-actions"><button class="icon-button" type="button" data-edit aria-label="Modifier" title="Modifier">${icon('edit')}</button>
          <button class="icon-button" type="button" data-reset aria-label="Réinitialiser le mot de passe" title="Réinitialiser le mot de passe">${icon('key')}</button>
          ${u.id === app.session.user.id ? '' : `<button class="icon-button danger" type="button" data-delete aria-label="Supprimer" title="Supprimer">${icon('trash')}</button>`}</td></tr>`).join('')}</tbody></table></div>`
      : emptyState({ emoji: '👥', title: 'Aucun compte trouvé' });
  };
  let timer;
  $('[data-q]', view).addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => load().catch(toastError), 250); });
  $('[data-new-user]')?.addEventListener('click', () => userModal(null, load, app));
  list.addEventListener('click', async e => {
    const row = e.target.closest('[data-user]');
    if (!row) return;
    const u = users.find(x => x.id === Number(row.dataset.user));
    try {
      if (e.target.closest('[data-edit]')) userModal(u, load, app);
      else if (e.target.closest('[data-reset]')) {
        if (!await confirmDialog({ title: 'Réinitialiser le mot de passe ?', message: `Un mot de passe provisoire sera généré pour <strong>${h(u.name)}</strong>. Il devra le changer à sa prochaine connexion.`, confirm: 'Générer' })) return;
        const { password } = await api(`/admin/users/${u.id}/reset-password`, { method: 'POST' });
        credentialsModal(u.email, password);
        load();
      } else if (e.target.closest('[data-delete]')) {
        if (!await confirmDialog({ title: `Supprimer le compte de ${h(u.name)} ?`, message: u.restaurants.length ? `Ses ${plural(u.restaurants.length, 'fiche')} resteront en ligne mais n’auront plus de restaurateur.` : 'Cette action est définitive.', confirm: 'Supprimer', danger: true })) return;
        await api(`/admin/users/${u.id}`, { method: 'DELETE' });
        toast('Compte supprimé'); load();
      }
    } catch (err) { toastError(err); }
  });
  await load();
}

function credentialsModal(email, password) {
  const m = modal({
    title: 'Identifiants à transmettre',
    content: `<p class="muted">Communiquez ces identifiants à la personne (de vive voix ou par message). Ce mot de passe ne sera plus affiché ensuite.</p>
      <div class="credentials"><div><small>Adresse de connexion</small><code>${h(location.origin)}/pro/</code></div><div><small>E-mail</small><code>${h(email)}</code></div><div><small>Mot de passe provisoire</small><code>${h(password)}</code></div></div>
      <div class="bo-modal-actions"><button class="btn btn-ghost" type="button" data-copy>${icon('copy')} Tout copier</button><button class="btn btn-primary" type="button" data-close>J’ai noté</button></div>`
  });
  $('[data-copy]', m.el).addEventListener('click', () => copyText(`Espace pro miette : ${location.origin}/pro/\nE-mail : ${email}\nMot de passe provisoire : ${password}`));
}

async function userModal(user, reload, app) {
  const restaurants = await api('/restaurants');
  const owned = new Set((user?.restaurants || []).map(r => r.id));
  formModal({
    title: user ? `Modifier ${user.name}` : 'Nouveau compte', wide: true, submit: user ? 'Enregistrer' : 'Créer le compte',
    fields: `<div class="form-grid">
      ${field({ label: 'Nom', name: 'name', value: user?.name || '', required: true, max: 80, attrs: 'autofocus' })}
      ${field({ label: 'E-mail', name: 'email', value: user?.email || '', type: 'email', required: true })}
      ${field({ label: 'Téléphone', name: 'phone', value: user?.phone || '', type: 'tel', max: 30 })}
      ${selectField({ label: 'Rôle', name: 'role', value: user?.role || 'pro', options: [{ value: 'pro', label: 'Restaurateur' }, { value: 'admin', label: 'Administrateur (équipe miette)' }] })}
      <div class="field"><span class="field-label">${user ? 'Nouveau mot de passe (facultatif)' : 'Mot de passe'}${user ? '' : ' <b class="req">*</b>'}</span>
        <span class="password-wrap"><input type="text" name="password" ${user ? '' : `required value="${genPassword()}"`} minlength="8" autocomplete="new-password" placeholder="${user ? 'Laisser vide pour ne pas changer' : ''}">
        <button type="button" class="icon-button" data-gen title="Générer un mot de passe" aria-label="Générer un mot de passe">${icon('key')}</button></span></div>
      <div class="field">${toggle({ label: 'Changer à la 1re connexion', name: 'mustChangePassword', checked: !user, hint: 'Recommandé pour un mot de passe transmis.' })}</div>
      <div class="is-full">${toggle({ label: 'Compte actif', name: 'active', checked: user ? user.active : true, hint: 'Un compte désactivé ne peut plus se connecter.' })}</div>
      <div class="field is-full" data-owned><span class="field-label">Restaurants gérés</span>
        <label class="search-box search-sm">${icon('search')}<input type="search" data-filter placeholder="Filtrer les restaurants" aria-label="Filtrer"></label>
        <div class="check-list">${restaurants.map(r => `<label class="check-item" data-name="${h(r.name.toLowerCase())}"><input type="checkbox" name="restaurantIds" value="${h(r.id)}" data-list ${owned.has(r.id) ? 'checked' : ''}>
          <span>${h(r.emoji)} ${h(r.name)} <small class="muted">${h(r.cityName)}${r.owner && !owned.has(r.id) ? ` · géré par ${h(r.owner.name)}` : ''}</small></span></label>`).join('')}</div>
        <small class="field-hint">Cocher une fiche déjà gérée la transfère à ce compte.</small></div>
    </div>`,
    onOpen: form => {
      const syncRole = () => { $('[data-owned]', form).hidden = form.elements.role.value !== 'pro'; };
      form.elements.role.addEventListener('change', syncRole); syncRole();
      $('[data-gen]', form).addEventListener('click', () => { form.elements.password.value = genPassword(); form.elements.mustChangePassword.checked = true; });
      $('[data-filter]', form).addEventListener('input', e => { const q = e.target.value.toLowerCase(); $$('.check-item', form).forEach(i => { i.hidden = !i.dataset.name.includes(q); }); });
    },
    onSubmit: async d => {
      const body = { ...d };
      if (user && !body.password) delete body.password;
      const saved = await api(user ? `/admin/users/${user.id}` : '/admin/users', { method: user ? 'PUT' : 'POST', body });
      toast(user ? 'Compte modifié' : 'Compte créé');
      meta = null;
      if (body.password) credentialsModal(saved.email, body.password);
      if (user?.id === app.session.user.id) Object.assign(app.session.user, { name: saved.name, email: saved.email, phone: saved.phone });
      await reload();
    }
  });
}

/* ---------- Demandes ---------- */
const REQUEST_TYPES = {
  suggest: { label: 'Nouvelle adresse', emoji: '💡' },
  report: { label: 'Signalement', emoji: '🚩' },
  claim: { label: 'Revendication', emoji: '🔑' }
};

async function requestsPage(view, { setHeader, query, app }) {
  setHeader({ title: 'Demandes', subtitle: 'Propositions des visiteurs, signalements et demandes de gestion de fiche' });
  const status = query.status === 'closed' ? 'closed' : 'open';
  const type = query.type || '';
  const qs = (s, t) => { const p = new URLSearchParams(); if (s === 'closed') p.set('status', 'closed'); if (t) p.set('type', t); return p.toString() ? `?${p}` : ''; };
  view.innerHTML = `<div class="toolbar">
      <div class="tabs tabs-pills">${[['open', 'À traiter'], ['closed', 'Traitées']].map(([k, l]) => `<a class="tab ${status === k ? 'is-active' : ''}" href="#/requests${qs(k, type)}">${l}</a>`).join('')}</div>
      <div class="chips-row">${[['', 'Toutes'], ...Object.entries(REQUEST_TYPES).map(([k, t]) => [k, `${t.emoji} ${t.label}`])].map(([k, l]) => `<a class="chip ${type === k ? 'is-on' : ''}" href="#/requests${qs(status, k)}">${l}</a>`).join('')}</div>
    </div><div data-list>${loadingBlock()}</div>`;
  const list = $('[data-list]', view);
  let items = [];
  const load = async () => {
    items = await api(`/admin/submissions?status=${status}${type ? `&type=${type}` : ''}`);
    list.innerHTML = items.length ? `<div class="request-list">${items.map(s => requestCard(s)).join('')}</div>`
      : emptyState({ emoji: status === 'open' ? '🎉' : '🗂️', title: status === 'open' ? 'Aucune demande à traiter' : 'Aucune demande traitée', text: status === 'open' ? 'Tout est à jour !' : '' });
  };
  const setStatus = async (s, next, message) => {
    await api(`/admin/submissions/${s.id}`, { method: 'PUT', body: { status: next } });
    toast(message); invalidateBadges(); await load(); refreshAdminBadges(app.renderNav, true);
  };
  list.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const s = items.find(x => x.id === Number(b.closest('[data-sid]').dataset.sid));
    try {
      switch (b.dataset.act) {
        case 'create': return newRestaurantModal({ name: s.name, cityId: s.city, categoryId: s.category, neighborhood: s.area, phone: s.phone }, app,
          () => api(`/admin/submissions/${s.id}`, { method: 'PUT', body: { status: 'done' } }));
        case 'open': return app.navigate(`#/restaurants/${encodeURIComponent(s.restaurantId)}/info`);
        case 'grant':
          if (!await confirmDialog({ title: 'Accorder la gestion ?', message: `<strong>${h(s.user?.name)}</strong> (${h(s.user?.email)}) pourra gérer la fiche « ${h(s.restaurantName)} » depuis son espace pro.`, confirm: 'Accorder' })) return;
          return setStatus(s, 'done', 'Gestion accordée 🔑');
        case 'done': return setStatus(s, 'done', 'Demande marquée comme traitée');
        case 'reject': return setStatus(s, 'rejected', 'Demande rejetée');
        case 'reopen': return setStatus(s, 'new', 'Demande rouverte');
        case 'delete':
          if (!await confirmDialog({ title: 'Supprimer la demande ?', confirm: 'Supprimer', danger: true })) return;
          await api(`/admin/submissions/${s.id}`, { method: 'DELETE' }); toast('Demande supprimée'); return load();
      }
    } catch (err) { toastError(err); }
  });
  await load();
}

function requestCard(s) {
  const t = REQUEST_TYPES[s.type];
  const details = [
    s.type === 'suggest' && s.name && ['Nom', h(s.name)],
    s.restaurantName && ['Fiche', `<a href="#/restaurants/${encodeURIComponent(s.restaurantId)}">${h(s.restaurantName)}</a>`],
    s.type === 'suggest' && s.cityName && ['Ville', h(s.cityName)],
    s.type === 'suggest' && s.categoryLabel && ['Cuisine', h(s.categoryLabel)],
    s.area && ['Adresse / quartier', h(s.area)],
    s.user && ['Compte', `${h(s.user.name)} · <a href="mailto:${h(s.user.email)}">${h(s.user.email)}</a>`],
    s.phone && ['Téléphone', `<a href="tel:${h(s.phone)}">${h(s.phone)}</a>`],
    s.owner && s.type !== 'claim' && ['', '<span class="pill pill-info">Envoyé par le restaurateur</span>']
  ].filter(Boolean);
  const actions = s.status === 'new' ? {
    suggest: `<button class="btn btn-primary btn-sm" data-act="create">${icon('plus')} Créer la fiche</button><button class="btn btn-ghost btn-sm" data-act="done">${icon('check')} Traité</button><button class="btn btn-ghost btn-sm" data-act="reject">Rejeter</button>`,
    report: `${s.restaurantId ? `<button class="btn btn-primary btn-sm" data-act="open">${icon('edit')} Corriger la fiche</button>` : ''}<button class="btn btn-ghost btn-sm" data-act="done">${icon('check')} Traité</button><button class="btn btn-ghost btn-sm" data-act="reject">Rejeter</button>`,
    claim: `<button class="btn btn-primary btn-sm" data-act="grant">${icon('key')} Accorder la gestion</button><button class="btn btn-ghost btn-sm" data-act="reject">Refuser</button>`
  }[s.type] : `<span class="pill pill-${s.status === 'done' ? 'ok' : 'muted'}">${s.status === 'done' ? 'Traitée' : 'Rejetée'}</span><span class="muted small">${timeAgo(s.handledAt)}</span><span class="spacer"></span>
      <button class="btn btn-ghost btn-sm" data-act="reopen">Rouvrir</button><button class="icon-button danger" data-act="delete" aria-label="Supprimer">${icon('trash')}</button>`;
  return `<article class="card request" data-sid="${s.id}">
    <header><span class="request-type">${t.emoji} ${t.label}</span><time class="muted small">${timeAgo(s.createdAt)}</time></header>
    ${details.length ? `<dl class="request-details">${details.map(([k, v]) => `<div>${k ? `<dt>${k}</dt>` : ''}<dd>${v}</dd></div>`).join('')}</dl>` : ''}
    ${s.message ? `<blockquote>${h(s.message)}</blockquote>` : ''}
    <footer class="request-actions">${actions}</footer></article>`;
}

/* ---------- Promotions (toutes les fiches) ---------- */
async function promosOverview(view, { setHeader, query }) {
  setHeader({ title: 'Promotions', subtitle: 'Toutes les offres des restaurants' });
  const state = query.state || '';
  view.innerHTML = `<div class="toolbar"><div class="chips-row">${[['', 'Toutes'], ...Object.entries(PROMO_STATE).map(([k, s]) => [k, s.label])].map(([k, l]) => `<a class="chip ${state === k ? 'is-on' : ''}" href="#/promos${k ? `?state=${k}` : ''}">${l}</a>`).join('')}</div></div><div data-list>${loadingBlock()}</div>`;
  const list = $('[data-list]', view);
  let promos = [];
  const load = async () => {
    promos = (await api('/admin/promotions')).filter(p => !state || p.state === state);
    list.innerHTML = promos.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Offre</th><th>Restaurant</th><th>Quand</th><th>État</th><th><span class="sr-only">Active</span></th></tr></thead>
      <tbody>${promos.map(p => `<tr data-pid="${p.id}"><td><strong>${h(p.title)}</strong>${p.description ? `<small class="muted block">${h(p.description)}</small>` : ''}</td>
        <td data-label="Restaurant"><a href="#/restaurants/${encodeURIComponent(p.restaurantId)}/promos">${h(p.emoji)} ${h(p.restaurantName)}</a><small class="muted block">${h(p.cityName)}</small></td>
        <td data-label="Quand" class="small">${h(promoWhen(p))}</td><td data-label="État">${promoPill(p.state)}</td>
        <td><label class="mini-switch" title="${p.active ? 'Désactiver' : 'Activer'}"><input type="checkbox" class="switch" data-toggle ${p.active ? 'checked' : ''} aria-label="Active"></label></td></tr>`).join('')}</tbody></table></div>`
      : emptyState({ emoji: '🏷️', title: 'Aucune promotion', text: state ? 'Aucune promotion dans cet état.' : 'Les restaurateurs peuvent créer leurs offres depuis leur espace pro.' });
  };
  list.addEventListener('change', async e => {
    if (!e.target.matches('[data-toggle]')) return;
    const p = promos.find(x => x.id === Number(e.target.closest('[data-pid]').dataset.pid));
    try { await api(`/restaurants/${encodeURIComponent(p.restaurantId)}/promotions/${p.id}`, { method: 'PUT', body: { active: e.target.checked } }); toast(e.target.checked ? 'Promotion activée' : 'Promotion désactivée'); await load(); }
    catch (err) { e.target.checked = !e.target.checked; toastError(err); }
  });
  await load();
}

/* ---------- Référentiels ---------- */
const slugify = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const REFS = {
  cities: { label: 'Villes', single: 'ville', icon: 'pin' },
  categories: { label: 'Types de cuisine', single: 'type de cuisine', icon: 'book' },
  services: { label: 'Services', single: 'service', icon: 'check' }
};

async function refsPage(view, { params, setHeader }) {
  const ref = REFS[params.ref] ? params.ref : 'cities';
  const info = REFS[ref];
  setHeader({ title: 'Référentiels', subtitle: 'Villes, types de cuisine et services proposés dans les fiches', actions: `<button class="btn btn-primary" type="button" data-add>${icon('plus')} Ajouter ${info.single === 'ville' ? 'une ville' : `un ${info.single}`}</button>` });
  view.innerHTML = `<nav class="tabs" aria-label="Référentiels">${Object.entries(REFS).map(([k, r]) => `<a class="tab ${k === ref ? 'is-active' : ''}" href="#/refs/${k}">${icon(r.icon)} ${r.label}</a>`).join('')}</nav><div data-list>${loadingBlock()}</div>`;
  const list = $('[data-list]', view);
  let rows = await api(`/admin/refs/${ref}`);
  const render = () => {
    const head = { cities: ['Ville', 'Pays', 'Devise', 'Fuseau', 'Statut'], categories: ['Type de cuisine', 'Fiches', 'Ordre'], services: ['Service', 'Ordre'] }[ref];
    const cells = {
      cities: c => [`<strong>${h(c.name)}</strong> <small class="muted">${h(c.id)}</small>`, h(c.country), `${h(c.currency)} · ${c.priceLabels.map(h).join(' ')}`, h(c.timeZone), c.active ? '<span class="pill pill-ok">Active</span>' : '<span class="pill pill-muted">Masquée</span>'],
      categories: c => [`${h(c.emoji)} <strong>${h(c.label)}</strong> <small class="muted">${h(c.id)}</small>`, c.usage, c.sortOrder],
      services: s => [`${h(s.icon)} <strong>${h(s.label)}</strong> <small class="muted">${h(s.id)}</small>`, s.sortOrder]
    }[ref];
    list.innerHTML = rows.length ? `<div class="table-wrap"><table class="table"><thead><tr>${head.map(t => `<th>${t}</th>`).join('')}<th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${rows.map(r => `<tr data-ref="${h(r.id)}">${cells(r).map((c, i) => `<td data-label="${head[i]}">${c}</td>`).join('')}<td class="row-actions">
        <button class="icon-button" type="button" data-edit aria-label="Modifier">${icon('edit')}</button><button class="icon-button danger" type="button" data-delete aria-label="Supprimer">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></div>`
      : emptyState({ emoji: '🗂️', title: `Aucun élément` });
  };
  render();
  const openModal = item => refModal(ref, item, updated => { rows = updated; meta = null; render(); });
  $('[data-add]')?.addEventListener('click', () => openModal(null));
  list.addEventListener('click', async e => {
    const row = e.target.closest('[data-ref]');
    if (!row) return;
    const item = rows.find(r => r.id === row.dataset.ref);
    if (e.target.closest('[data-edit]')) openModal(item);
    else if (e.target.closest('[data-delete]')) {
      if (!await confirmDialog({ title: `Supprimer « ${h(item.name || item.label)} » ?`, message: ref === 'services' ? 'Ce service sera retiré de toutes les fiches.' : 'Impossible si des fiches l’utilisent encore.', confirm: 'Supprimer', danger: true })) return;
      try { rows = await api(`/admin/refs/${ref}/${encodeURIComponent(item.id)}`, { method: 'DELETE' }); meta = null; render(); toast('Élément supprimé'); }
      catch (err) { toastError(err); }
    }
  });
}

function refModal(ref, item, done) {
  const idField = item ? '' : field({ label: 'Identifiant', name: 'id', required: true, attrs: 'pattern="[a-z0-9-]+" data-id', hint: 'Lettres minuscules, chiffres et tirets. Non modifiable ensuite.' });
  const fields = {
    cities: () => {
      let zones = [];
      try { zones = Intl.supportedValuesOf('timeZone'); } catch { /* ancien navigateur */ }
      return `<div class="form-grid">
        ${field({ label: 'Nom', name: 'name', value: item?.name || '', required: true, max: 60, attrs: 'autofocus data-source' })}${idField}
        ${field({ label: 'Pays', name: 'country', value: item?.country || '', max: 60 })}
        ${field({ label: 'Fuseau horaire', name: 'timeZone', value: item?.timeZone || 'Europe/Paris', required: true, attrs: 'list="tz-list"' })}<datalist id="tz-list">${zones.map(z => `<option value="${z}">`).join('')}</datalist>
        ${field({ label: 'Devise', name: 'currency', value: item?.currency || '€', required: true, max: 6, attrs: 'list="cur-list"', hint: 'Symbole affiché sur le site : €, CHF, DT…' })}<datalist id="cur-list"><option value="€"><option value="CHF"><option value="DT"><option value="MAD"><option value="£"><option value="$"></datalist>
        <div class="field"><span class="field-label">Libellés des prix</span><span class="inline-3">${[0, 1, 2].map(i => `<input name="pl${i}" value="${h(item?.priceLabels?.[i] || ['€', '€€', '€€€'][i])}" maxlength="8" aria-label="Niveau ${i + 1}">`).join('')}</span></div>
        ${field({ label: 'Exemple de recherche', name: 'searchHint', value: item?.searchHint || '', max: 80, hint: 'Affiché dans la barre de recherche, ex. « Marais, Bastille… »' })}
        <div class="field is-full"><span class="field-label">Centre de la carte</span>
          <div class="map-tools"><button type="button" class="btn btn-ghost btn-sm" data-geo>${icon('search')} Trouver la ville</button><span class="muted small">puis ajustez l’épingle.</span></div>
          <div class="map-picker map-sm" data-map></div></div>
        ${field({ label: 'Latitude', name: 'lat', value: item?.lat ?? '', type: 'number', required: true, attrs: 'step="any"' })}
        ${field({ label: 'Longitude', name: 'lng', value: item?.lng ?? '', type: 'number', required: true, attrs: 'step="any"' })}
        ${field({ label: 'Zoom', name: 'zoom', value: item?.zoom ?? 14, type: 'number', attrs: 'min="3" max="18"' })}
        ${field({ label: 'Rayon de recherche (km)', name: 'radiusKm', value: item?.radiusKm ?? 25, type: 'number', attrs: 'min="1" max="500"' })}
        ${field({ label: 'Ordre d’affichage', name: 'sortOrder', value: item?.sortOrder ?? 0, type: 'number', attrs: 'min="0" max="999"' })}
        <div class="field">${toggle({ label: 'Ville active', name: 'active', checked: item ? item.active : true, hint: 'Visible dans le sélecteur du site.' })}</div>
      </div>`;
    },
    categories: () => `<div class="form-grid">${field({ label: 'Libellé', name: 'label', value: item?.label || '', required: true, max: 40, attrs: 'autofocus data-source' })}${idField}
      ${field({ label: 'Emoji', name: 'emoji', value: item?.emoji || '🍽️', max: 8 })}${field({ label: 'Ordre d’affichage', name: 'sortOrder', value: item?.sortOrder ?? 0, type: 'number', attrs: 'min="0" max="999"' })}</div>`,
    services: () => `<div class="form-grid">${field({ label: 'Libellé', name: 'label', value: item?.label || '', required: true, max: 40, attrs: 'autofocus data-source' })}${idField}
      ${field({ label: 'Icône (emoji)', name: 'icon', value: item?.icon || '✓', max: 8 })}${field({ label: 'Ordre d’affichage', name: 'sortOrder', value: item?.sortOrder ?? 0, type: 'number', attrs: 'min="0" max="999"' })}</div>`
  }[ref]();
  formModal({
    title: item ? `Modifier « ${item.name || item.label} »` : `Ajouter ${REFS[ref].single === 'ville' ? 'une ville' : `un ${REFS[ref].single}`}`, wide: ref === 'cities', submit: item ? 'Enregistrer' : 'Ajouter',
    fields,
    onOpen: form => {
      const id = $('[data-id]', form);
      if (id) { let touched = false; id.addEventListener('input', () => { touched = true; }); $('[data-source]', form).addEventListener('input', e => { if (!touched) id.value = slugify(e.target.value); }); }
      if (ref === 'cities') {
        const el = form.elements;
        const picker = mapPicker($('[data-map]', form), { lat: item?.lat ?? 48.8566, lng: item?.lng ?? 2.3522, zoom: item?.zoom ?? 11, onMove: (lat, lng) => { el.lat.value = lat.toFixed(5); el.lng.value = lng.toFixed(5); } });
        setTimeout(() => picker?.map.invalidateSize(), 200);
        $('[data-geo]', form).addEventListener('click', async () => {
          try { const hit = await geocode(`${el.name.value}, ${el.country.value}`); if (hit) { picker?.moveTo(hit.lat, hit.lng); picker?.map.setZoom(12); } else toast('Ville introuvable.', 'error'); }
          catch { toast('Service de localisation indisponible.', 'error'); }
        });
      }
    },
    onSubmit: async d => {
      if (ref === 'cities') { d.priceLabels = [d.pl0, d.pl1, d.pl2]; delete d.pl0; delete d.pl1; delete d.pl2; }
      done(await api(item ? `/admin/refs/${ref}/${encodeURIComponent(item.id)}` : `/admin/refs/${ref}`, { method: item ? 'PUT' : 'POST', body: d }));
      toast(item ? 'Modifications enregistrées' : 'Élément ajouté');
    }
  });
}

/* ---------- Paramètres ---------- */
async function settingsPage(view, { setHeader }) {
  setHeader({ title: 'Paramètres', subtitle: 'Réglages généraux du site' });
  const [settings, cities] = await Promise.all([api('/admin/settings'), api('/admin/refs/cities')]);
  const render = s => {
    view.innerHTML = `<form class="bo-form" novalidate>
      <section class="card"><div class="card-head"><h2>Site public</h2></div>
        ${selectField({ label: 'Ville affichée par défaut', name: 'defaultCity', value: s.defaultCity, options: cities.map(c => ({ value: c.id, label: c.name + (c.active ? '' : ' (masquée)') })), hint: 'Pour les visiteurs qui arrivent pour la première fois.' })}
        ${toggle({ label: 'Mode démo', name: 'demo', checked: s.demo, hint: 'Les boutons d’appel du site affichent un message au lieu d’appeler (numéros fictifs) et les comptes de test sont proposés à la connexion. À désactiver en production.' })}
      </section>
      <section class="card"><div class="card-head"><h2>Restaurateurs</h2></div>
        ${toggle({ label: 'Inscriptions ouvertes', name: 'allowRegistration', checked: s.allowRegistration, hint: 'Les restaurateurs peuvent créer leur compte eux-mêmes depuis l’espace pro. Sinon, seule l’équipe peut créer les comptes.' })}
      </section>
      <section class="card"><div class="card-head"><h2>Contact</h2></div>
        <p class="muted small" style="margin-bottom: 12px">Utilisés en secours si l’envoi d’une proposition depuis le site échoue (le visiteur pourra vous écrire directement).</p>
        <div class="form-grid">
          ${field({ label: 'E-mail de contact', name: 'contactEmail', value: s.contactEmail, type: 'email' })}
          ${field({ label: 'Numéro WhatsApp', name: 'contactWhatsapp', value: s.contactWhatsapp, type: 'tel', hint: 'Format international sans +, ex. 33612345678' })}
        </div>
      </section></form>`;
    watchForm($('form', view), { onSave: async d => render(await api('/admin/settings', { method: 'PUT', body: d })), onReset: () => render(s) });
  };
  render(settings);
}

export const adminRoutes = [
  { path: '/', render: () => location.replace('#/dashboard') },
  { path: '/dashboard', nav: 'dashboard', title: 'Tableau de bord', render: dashboardPage },
  { path: '/restaurants', nav: 'restaurants', title: 'Restaurants', render: restaurantsPage },
  { path: '/restaurants/:id/:tab?', nav: 'restaurants', title: 'Restaurant', render: restaurantEditor },
  { path: '/users', nav: 'users', title: 'Utilisateurs', render: usersPage },
  { path: '/requests', nav: 'requests', title: 'Demandes', render: requestsPage },
  { path: '/promos', nav: 'promos', title: 'Promotions', render: promosOverview },
  { path: '/refs/:ref?', nav: 'refs', title: 'Référentiels', render: refsPage },
  { path: '/settings', nav: 'settings', title: 'Paramètres', render: settingsPage }
];
