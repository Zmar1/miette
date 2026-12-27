/* Point d'entrée du back-office : connexion, mise en page, navigation, pages de l'espace pro et « Mon compte ». */
import {
  MODE, api, h, icon, $, $$, toast, toastError, formModal, setBusy, readForm, field, selectField, passwordField, onUnauthorized,
  hasUnsaved, confirmLeave, clearDirty, loadingBlock, errorBlock, emptyState, statusPill, timeAgo, bindCounters
} from './core.js';
import { overviewPage, infoPage, hoursPage, photosPage, menuPage, promosPage, publicLink } from './editor.js';
import { adminRoutes, adminNav, refreshAdminBadges } from './admin.js';

const root = $('#app');
const session = { config: null, user: null, restaurants: [], claims: [], meta: null, current: null };
const STORE_KEY = 'miette-pro-restaurant';

/* ---------- Démarrage ---------- */
async function start() {
  onUnauthorized(() => { if (session.user) { session.user = null; clearDirty(); showLogin('Votre session a expiré. Reconnectez-vous.'); } });
  try { session.config = await api('/auth/config'); }
  catch (err) { root.innerHTML = errorBlock(err); $('[data-retry]', root)?.addEventListener('click', () => location.reload()); return; }
  try { await loadMe(); }
  catch (err) { if (err.status === 401) return showLogin(); root.innerHTML = errorBlock(err); $('[data-retry]', root)?.addEventListener('click', () => location.reload()); return; }
  enter();
}

async function loadMe() {
  const me = await api('/auth/me');
  Object.assign(session, { user: me.user, restaurants: me.restaurants, claims: me.claims });
}

function enter() {
  const { user } = session;
  if (MODE === 'pro' && user.role === 'admin') { location.replace('/admin/'); return; }
  if (MODE === 'admin' && user.role !== 'admin') return wrongSpace();
  document.title = MODE === 'admin' ? 'Administration — miette' : 'Espace pro — miette';
  renderShell();
  route();
}

/* ---------- Connexion / inscription ---------- */
function showLogin(notice = '') {
  const { config } = session;
  const pro = MODE === 'pro';
  const demo = (config?.demoAccounts || []).find(a => a.role === MODE);
  const canRegister = pro && config?.allowRegistration;
  document.title = pro ? 'Espace pro — miette' : 'Administration — miette';
  root.innerHTML = `<div class="auth">
    <aside class="auth-art">
      <a class="auth-brand" href="/">miette<span>.</span></a>
      ${pro ? `<h2>Faites découvrir votre restaurant aux gourmands du quartier.</h2>
        <ul class="auth-points"><li>${icon('image')} Vos plus belles photos</li><li>${icon('book')} Votre carte toujours à jour</li><li>${icon('tag')} Des promos qui attirent du monde</li><li>${icon('chart')} Vos statistiques de visites</li></ul>`
        : `<h2>Administration</h2><p>Gérez les fiches, les restaurateurs, les demandes et les paramètres du guide.</p>`}
      <p class="auth-foot">Gratuit, simple, et sans engagement.</p>
    </aside>
    <main class="auth-panel"><div class="auth-card">
      ${notice ? `<p class="notice">${h(notice)}</p>` : ''}
      ${canRegister ? `<div class="tabs" role="tablist"><button role="tab" class="tab is-active" data-tab="login" aria-selected="true">Se connecter</button><button role="tab" class="tab" data-tab="register" aria-selected="false">Créer un compte</button></div>`
        : `<h1>${pro ? 'Espace restaurateur' : 'Connexion'}</h1>`}
      <form class="bo-form" data-form="login" novalidate>
        ${field({ label: 'E-mail', name: 'email', type: 'email', required: true, attrs: 'autocomplete="username" autofocus' })}
        ${passwordField({ label: 'Mot de passe', name: 'password' })}
        <p class="form-error" role="alert" hidden></p>
        <button class="btn btn-primary btn-block" type="submit">Se connecter</button>
        <p class="muted small center">Mot de passe oublié ? Contactez l’équipe miette : elle vous enverra un mot de passe provisoire.</p>
      </form>
      ${canRegister ? `<form class="bo-form" data-form="register" novalidate hidden>
        <p class="muted small">Créez votre compte, puis ajoutez votre restaurant ou revendiquez sa fiche s’il est déjà sur miette.</p>
        ${field({ label: 'Votre nom', name: 'name', required: true, max: 80, attrs: 'autocomplete="name"' })}
        ${field({ label: 'E-mail professionnel', name: 'email', type: 'email', required: true, attrs: 'autocomplete="email"' })}
        ${field({ label: 'Téléphone (facultatif)', name: 'phone', type: 'tel', attrs: 'autocomplete="tel"' })}
        ${passwordField({ label: 'Mot de passe', name: 'password', autocomplete: 'new-password', minlength: 8, hint: '8 caractères minimum' })}
        <p class="form-error" role="alert" hidden></p>
        <button class="btn btn-primary btn-block" type="submit">Créer mon compte</button>
      </form>` : ''}
      ${demo ? `<div class="demo-box"><strong>🧪 Mode démo</strong><span>Compte de test : <code>${h(demo.email)}</code> / <code>${h(demo.password)}</code></span>
        <button type="button" class="btn btn-ghost btn-sm" data-demo>Utiliser ce compte</button></div>` : ''}
      <p class="auth-links"><a href="/">← Retour au site</a> · ${pro ? '<a href="/admin/">Équipe miette</a>' : '<a href="/pro/">Espace restaurateur</a>'}</p>
    </div></main></div>`;

  const forms = $$('form[data-form]', root);
  $('.tabs', root)?.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab]');
    if (!tab) return;
    $$('.tab', root).forEach(t => { t.classList.toggle('is-active', t === tab); t.setAttribute('aria-selected', t === tab); });
    forms.forEach(f => { f.hidden = f.dataset.form !== tab.dataset.tab; });
    $(`form[data-form=${tab.dataset.tab}] input`, root)?.focus();
  });
  $('[data-demo]', root)?.addEventListener('click', () => {
    const form = $('form[data-form=login]', root);
    form.email.value = demo.email; form.password.value = demo.password;
    form.requestSubmit();
  });
  forms.forEach(form => form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const error = $('.form-error', form);
    const button = $('[type=submit]', form);
    error.hidden = true; setBusy(button, true);
    try {
      await api(`/auth/${form.dataset.form}`, { method: 'POST', body: readForm(form) });
      await loadMe();
      if (form.dataset.form === 'register') location.hash = '#/welcome';
      enter();
      if (form.dataset.form === 'login') toast(`Bonjour ${session.user.name.split(' ')[0]} 👋`);
    } catch (err) { error.textContent = err.message; error.hidden = false; }
    finally { setBusy(button, false); }
  }));
  setTimeout(() => $('form:not([hidden]) input', root)?.focus(), 30);
}

function wrongSpace() {
  root.innerHTML = `<div class="auth auth-single"><main class="auth-panel"><div class="auth-card center">
    <div class="bo-empty-emoji">🔒</div><h1>Espace réservé</h1>
    <p class="muted">Cette page est réservée à l’équipe miette. Vous êtes connecté en tant que restaurateur (${h(session.user.email)}).</p>
    <a class="btn btn-primary btn-block" href="/pro/">Aller à mon espace pro</a>
    <button class="btn btn-ghost btn-block" type="button" data-logout>Se déconnecter</button></div></main></div>`;
}

async function logout() {
  if (!await confirmLeave()) return;
  try { await api('/auth/logout', { method: 'POST' }); } catch { /* déjà déconnecté */ }
  session.user = null; session.current = null; session.meta = null;
  location.hash = '';
  showLogin('Vous êtes déconnecté. À bientôt !');
}

/* ---------- Mise en page ---------- */
const PRO_NAV = [
  { key: 'dashboard', href: '#/dashboard', icon: 'home', label: 'Tableau de bord' },
  { key: 'info', href: '#/info', icon: 'store', label: 'Ma fiche' },
  { key: 'hours', href: '#/hours', icon: 'clock', label: 'Horaires' },
  { key: 'photos', href: '#/photos', icon: 'image', label: 'Photos' },
  { key: 'menu', href: '#/menu', icon: 'book', label: 'La carte' },
  { key: 'promos', href: '#/promos', icon: 'tag', label: 'Promotions' }
];

function renderShell() {
  const { user } = session;
  const initials = user.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  root.innerHTML = `<div class="bo-shell">
    <aside class="bo-side" id="bo-side">
      <div class="bo-brand"><a href="#/">miette<span>.</span></a><span class="bo-space">${MODE === 'admin' ? 'Admin' : 'Pro'}</span>
        <button class="icon-button bo-side-close" type="button" data-close-side aria-label="Fermer le menu">${icon('close')}</button></div>
      ${MODE === 'pro' ? '<div class="bo-switcher" data-switcher></div>' : ''}
      <nav class="bo-nav" data-nav aria-label="Navigation principale"></nav>
      <div class="bo-side-foot">
        <a class="bo-nav-link" href="/" target="_blank" rel="noopener">${icon('external')}<span>Voir le site</span></a>
        <div class="bo-user"><span class="avatar" aria-hidden="true">${h(initials)}</span>
          <a href="#/account" class="bo-user-text"><strong>${h(user.name)}</strong><small>${h(user.email)}</small></a>
          <button class="icon-button" type="button" data-logout aria-label="Se déconnecter" title="Se déconnecter">${icon('logout')}</button></div>
      </div>
    </aside>
    <div class="bo-scrim" data-close-side></div>
    <main class="bo-main">
      <header class="bo-top">
        <button class="icon-button bo-burger" type="button" data-open-side aria-label="Ouvrir le menu" aria-controls="bo-side">${icon('menu')}</button>
        <div class="bo-titles"><h1 data-title></h1><p data-subtitle></p></div>
        <div class="bo-top-actions" data-actions></div>
      </header>
      <div data-banner></div>
      <div class="bo-content" data-content tabindex="-1"></div>
    </main></div>`;
  renderNav();
  renderBanner();
}

function renderNav(active = '') {
  const nav = $('[data-nav]', root);
  if (!nav) return;
  let items;
  if (MODE === 'admin') items = adminNav();
  else items = session.restaurants.length ? PRO_NAV : [{ key: 'welcome', href: '#/welcome', icon: 'sparkle', label: 'Bienvenue' }];
  items = [...items, { key: 'account', href: '#/account', icon: 'user', label: 'Mon compte' }];
  nav.innerHTML = items.map(i => `<a class="bo-nav-link ${i.key === active ? 'is-active' : ''}" href="${i.href}" ${i.key === active ? 'aria-current="page"' : ''}>${icon(i.icon)}<span>${h(i.label)}</span>${i.badge ? `<b class="nav-badge">${i.badge}</b>` : ''}</a>`).join('');
  nav.dataset.active = active;
  if (MODE === 'pro') renderSwitcher();
}

function renderSwitcher() {
  const box = $('[data-switcher]', root);
  if (!box) return;
  const list = session.restaurants;
  if (!list.length) { box.innerHTML = ''; return; }
  const cur = list.find(r => r.id === currentId()) || list[0];
  box.innerHTML = `<label class="switcher"><span class="switcher-emoji" aria-hidden="true">${h(cur.emoji)}</span>
      <span class="switcher-text"><small>Restaurant</small>
        <select data-switch aria-label="Choisir le restaurant">${list.map(r => `<option value="${h(r.id)}" ${r.id === cur.id ? 'selected' : ''}>${h(r.name)}</option>`).join('')}<option value="__new">+ Ajouter un restaurant</option></select>
      </span>${icon('down', 'switcher-chev')}</label>
    <div class="switcher-status">${statusPill(cur.status)}${cur.status === 'published' ? `<a href="${publicLink({ id: cur.id, cityId: cur.cityId })}" target="_blank" rel="noopener">Voir ${icon('external')}</a>` : ''}</div>`;
  $('[data-switch]', box).addEventListener('change', async e => {
    const value = e.target.value;
    if (!await confirmLeave()) { e.target.value = cur.id; return; }
    if (value === '__new') { e.target.value = cur.id; location.hash = '#/welcome'; return; }
    localStorage.setItem(STORE_KEY, value);
    session.current = null;
    renderSwitcher();
    route();
  });
}

function renderBanner() {
  const box = $('[data-banner]', root);
  if (!box) return;
  box.innerHTML = session.user?.mustChangePassword
    ? `<div class="bo-banner">${icon('lock')}<span>Vous utilisez un <strong>mot de passe provisoire</strong>. Choisissez-en un nouveau pour sécuriser votre compte.</span><a class="btn btn-sm btn-primary" href="#/account?focus=password">Changer mon mot de passe</a></div>`
    : '';
}

let routeToken = 0;
function setHeader({ title = '', subtitle = '', actions = '' } = {}, token = routeToken) {
  if (token !== routeToken) return;
  $('[data-title]', root).textContent = title;
  const sub = $('[data-subtitle]', root);
  sub.innerHTML = subtitle; sub.hidden = !subtitle;
  $('[data-actions]', root).innerHTML = actions;
  document.title = `${title} — miette ${MODE === 'admin' ? 'admin' : 'pro'}`;
}

/* Tiroir de navigation sur mobile */
const closeSide = () => document.body.classList.remove('side-open');
document.addEventListener('click', e => {
  if (e.target.closest('[data-open-side]')) document.body.classList.add('side-open');
  else if (e.target.closest('[data-close-side]') || e.target.closest('.bo-nav-link')) closeSide();
  if (e.target.closest('[data-logout]')) logout();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSide(); });

/* ---------- Routeur (hash) ---------- */
const compile = path => new RegExp(`^${path.replace(/\/:(\w+)\?/g, '(?:/([^/]+))?').replace(/:(\w+)/g, '([^/]+)')}$`);
const keysOf = path => [...path.matchAll(/:(\w+)/g)].map(m => m[1]);

function proRoutes() {
  const page = (key, title, subtitle, render) => ({
    path: `/${key}`, nav: key, title,
    render: async (view, args) => {
      if (!session.restaurants.length) { location.replace('#/welcome'); return; }
      const ctx = await proContext();
      args.setHeader({ title, subtitle: `${h(ctx.r.emoji)} ${h(ctx.r.name)}${subtitle ? ` · ${subtitle}` : ''}` });
      return render(view, ctx, args.query);
    }
  });
  return [
    { path: '/', render: () => location.replace(session.restaurants.length ? '#/dashboard' : '#/welcome') },
    page('dashboard', `Bonjour ${session.user.name.split(' ')[0]} 👋`, '', overviewPage),
    page('info', 'Ma fiche', 'Les informations affichées sur votre fiche', infoPage),
    page('hours', 'Horaires', '', hoursPage),
    page('photos', 'Photos', '', photosPage),
    page('menu', 'La carte', '', menuPage),
    page('promos', 'Promotions', 'Bons plans et offres spéciales', promosPage),
    { path: '/welcome', nav: 'welcome', title: 'Bienvenue', render: welcomePage }
  ];
}

const currentId = () => {
  const saved = localStorage.getItem(STORE_KEY);
  return session.restaurants.some(r => r.id === saved) ? saved : session.restaurants[0]?.id;
};

async function proContext() {
  const id = currentId();
  if (!session.meta) session.meta = await api('/restaurants/meta');
  if (session.current?.id !== id) session.current = await api(`/restaurants/${encodeURIComponent(id)}`);
  const ctx = {
    r: session.current, meta: session.meta, admin: false, base: '#/',
    setR: r => {
      session.current = r; ctx.r = r;
      const item = session.restaurants.find(x => x.id === r.id);
      if (item) Object.assign(item, { name: r.name, emoji: r.emoji, status: r.status, cityId: r.cityId });
      renderSwitcher();
    }
  };
  return ctx;
}

let currentHash = location.hash;
window.addEventListener('hashchange', async () => {
  if (!session.user || !$('[data-content]', root)) return;
  if (hasUnsaved()) {
    const target = location.hash;
    history.replaceState(null, '', currentHash || '#/');
    if (!await confirmLeave()) return;
    location.hash = target;
    return;
  }
  route();
});

async function route() {
  const content = $('[data-content]', root);
  if (!content) return;
  currentHash = location.hash;
  const [path, qs = ''] = (location.hash.slice(1) || '/').split('?');
  const query = Object.fromEntries(new URLSearchParams(qs));
  const all = [...(MODE === 'admin' ? adminRoutes : proRoutes()), { path: '/account', nav: 'account', title: 'Mon compte', render: accountPage }];
  let match = null, params = {};
  for (const r of all) {
    const m = compile(r.path).exec(path);
    if (m) { match = r; keysOf(r.path).forEach((k, i) => { params[k] = m[i + 1] && decodeURIComponent(m[i + 1]); }); break; }
  }
  const token = ++routeToken;
  closeSide();
  clearDirty();
  const view = document.createElement('div');
  view.className = 'bo-view';
  content.replaceChildren(view);
  window.scrollTo(0, 0);
  if (!match) { setHeader({ title: 'Page introuvable' }); view.innerHTML = emptyState({ emoji: '🧭', title: 'Cette page n’existe pas', action: '<a class="btn btn-primary" href="#/">Retour à l’accueil</a>' }); return; }
  renderNav(match.nav);
  setHeader({ title: match.title || '' });
  view.innerHTML = loadingBlock();
  const app = { session, navigate: hash => { location.hash = hash; }, refresh: route, renderNav: () => renderNav(match.nav), reloadMe: loadMe };
  try {
    await match.render(view, { params, query, app, setHeader: opts => setHeader(opts, token), isCurrent: () => token === routeToken });
  } catch (err) {
    if (token !== routeToken || err.status === 401) return;
    view.innerHTML = errorBlock(err);
    $('[data-retry]', view)?.addEventListener('click', route);
  }
  if (MODE === 'admin') refreshAdminBadges(() => renderNav(match.nav));
}

/* ---------- Bienvenue : créer ou revendiquer une fiche ---------- */
const CLAIM_STATUS = { new: ['En attente de validation', 'warn'], done: ['Acceptée', 'ok'], rejected: ['Refusée', 'muted'] };

async function welcomePage(view, { setHeader, app }) {
  if (!session.meta) session.meta = await api('/restaurants/meta');
  const { meta } = session;
  const first = !session.restaurants.length;
  setHeader({ title: first ? `Bienvenue ${session.user.name.split(' ')[0]} !` : 'Ajouter un restaurant', subtitle: 'Commençons par votre restaurant' });
  view.innerHTML = `
    ${session.claims.length ? `<section class="card"><div class="card-head"><h2>Vos demandes</h2></div><ul class="simple-list">${session.claims.map(c => `<li><strong>${h(c.name || 'Fiche')}</strong><span class="pill pill-${CLAIM_STATUS[c.status][1]}">${CLAIM_STATUS[c.status][0]}</span><span class="muted small">${timeAgo(c.createdAt)}</span></li>`).join('')}</ul>
      <p class="muted small">L’équipe miette vérifie chaque demande (en général sous 48 h). Vous pourrez ensuite gérer la fiche ici.</p></section>` : ''}
    <div class="grid-2 welcome">
      <section class="card choice">
        <div class="choice-emoji" aria-hidden="true">🔎</div>
        <h2>Mon restaurant est déjà sur miette</h2>
        <p class="muted">Retrouvez sa fiche et demandez à la gérer.</p>
        <label class="search-box">${icon('search')}<input type="search" data-claim-search placeholder="Nom ou adresse du restaurant" aria-label="Rechercher votre restaurant"></label>
        <ul class="claim-results" data-results></ul>
      </section>
      <section class="card choice">
        <div class="choice-emoji" aria-hidden="true">✨</div>
        <h2>Ajouter mon restaurant</h2>
        <p class="muted">Créez sa fiche en 1 minute. Elle sera publiée après une rapide vérification.</p>
        <form class="bo-form" data-create novalidate><div class="form-grid">
          ${field({ label: 'Nom du restaurant', name: 'name', required: true, max: 80, full: true })}
          ${selectField({ label: 'Ville', name: 'cityId', value: meta.cities[0]?.id, options: meta.cities.map(c => ({ value: c.id, label: c.name })), required: true })}
          ${selectField({ label: 'Type de cuisine', name: 'categoryId', value: '', options: [{ value: '', label: 'Choisir…' }, ...meta.categories.map(c => ({ value: c.id, label: `${c.emoji} ${c.label}` }))], required: true })}
          ${field({ label: 'Adresse', name: 'address', max: 160, full: true, attrs: 'autocomplete="street-address"' })}
          ${field({ label: 'Téléphone', name: 'phone', type: 'tel', max: 30 })}
        </div><p class="form-error" role="alert" hidden></p>
        <button class="btn btn-primary btn-block" type="submit">${icon('plus')} Créer ma fiche</button></form>
      </section>
    </div>`;

  const results = $('[data-results]', view);
  let timer;
  $('[data-claim-search]', view).addEventListener('input', e => {
    clearTimeout(timer);
    const q = e.target.value.trim();
    if (q.length < 2) { results.innerHTML = ''; return; }
    timer = setTimeout(async () => {
      try {
        const list = await api(`/restaurants/claimable?q=${encodeURIComponent(q)}`);
        results.innerHTML = list.length ? list.map(r => `<li><span class="claim-emoji">${h(r.emoji)}</span><span><strong>${h(r.name)}</strong><small class="muted">${h(r.address)} · ${h(r.cityName)}</small></span>
          <button type="button" class="btn btn-ghost btn-sm" data-claim="${h(r.id)}" data-name="${h(r.name)}">C’est le mien</button></li>`).join('')
          : `<li class="muted small">Aucune fiche disponible pour « ${h(q)} ». Elle est peut-être déjà gérée, ou pas encore sur miette : créez-la à droite !</li>`;
      } catch (err) { toastError(err); }
    }, 250);
  });
  results.addEventListener('click', e => {
    const b = e.target.closest('[data-claim]');
    if (!b) return;
    formModal({
      title: `Gérer « ${b.dataset.name} »`, submit: 'Envoyer ma demande',
      fields: `<p class="muted small">Pour vérifier que vous êtes bien le gérant, l’équipe miette pourra vous appeler au numéro du restaurant.</p>
        ${field({ label: 'Message (facultatif)', name: 'message', type: 'textarea', max: 600, attrs: 'placeholder="Ex. Je suis le gérant depuis 2019, joignable au 06…"' })}`,
      onOpen: form => bindCounters(form),
      onSubmit: async d => {
        await api('/restaurants/claim', { method: 'POST', body: { restaurantId: b.dataset.claim, message: d.message } });
        await loadMe();
        toast('Demande envoyée ! Nous revenons vers vous rapidement.');
        app.refresh();
      }
    });
  });

  const form = $('[data-create]', view);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const error = $('.form-error', form);
    const button = $('[type=submit]', form);
    error.hidden = true; setBusy(button, true);
    try {
      const r = await api('/restaurants', { method: 'POST', body: readForm(form) });
      await loadMe();
      localStorage.setItem(STORE_KEY, r.id);
      session.current = r;
      toast('Fiche créée ! Complétez-la pendant que nous la vérifions.');
      location.hash = '#/dashboard';
    } catch (err) { error.textContent = err.message; error.hidden = false; }
    finally { setBusy(button, false); }
  });
}

/* ---------- Mon compte ---------- */
function accountPage(view, { query }) {
  const { user } = session;
  view.innerHTML = `<div class="grid-2">
    <section class="card"><div class="card-head"><h2>Mes informations</h2></div>
      <form class="bo-form" data-profile novalidate>
        ${field({ label: 'Nom', name: 'name', value: user.name, required: true, max: 80, attrs: 'autocomplete="name"' })}
        ${field({ label: 'E-mail', name: 'email', value: user.email, type: 'email', required: true, attrs: 'autocomplete="email"' })}
        ${field({ label: 'Téléphone', name: 'phone', value: user.phone, type: 'tel', max: 30, attrs: 'autocomplete="tel"' })}
        <button class="btn btn-primary" type="submit">Enregistrer</button>
      </form></section>
    <section class="card" id="password"><div class="card-head"><h2>Mot de passe</h2></div>
      <form class="bo-form" data-password novalidate>
        ${passwordField({ label: 'Mot de passe actuel', name: 'current' })}
        ${passwordField({ label: 'Nouveau mot de passe', name: 'next', autocomplete: 'new-password', minlength: 8, hint: '8 caractères minimum. Astuce : une petite phrase est facile à retenir.' })}
        ${passwordField({ label: 'Confirmer le nouveau mot de passe', name: 'confirm', autocomplete: 'new-password', minlength: 8 })}
        <p class="form-error" role="alert" hidden></p>
        <button class="btn btn-primary" type="submit">${icon('lock')} Changer le mot de passe</button>
      </form></section></div>`;

  const profile = $('[data-profile]', view);
  profile.addEventListener('submit', async e => {
    e.preventDefault();
    if (!profile.reportValidity()) return;
    const button = $('[type=submit]', profile);
    setBusy(button, true);
    try {
      const { user: updated } = await api('/auth/me', { method: 'PUT', body: readForm(profile) });
      session.user = updated;
      $('.bo-user-text strong', root).textContent = updated.name;
      $('.bo-user-text small', root).textContent = updated.email;
      toast('Informations enregistrées');
    } catch (err) { toastError(err); }
    finally { setBusy(button, false); }
  });

  const pwd = $('[data-password]', view);
  pwd.addEventListener('submit', async e => {
    e.preventDefault();
    const error = $('.form-error', pwd);
    error.hidden = true;
    if (!pwd.reportValidity()) return;
    const d = readForm(pwd);
    if (d.next !== d.confirm) { error.textContent = 'Les deux nouveaux mots de passe ne correspondent pas.'; error.hidden = false; return; }
    const button = $('[type=submit]', pwd);
    setBusy(button, true);
    try {
      await api('/auth/password', { method: 'PUT', body: { current: d.current, next: d.next } });
      session.user.mustChangePassword = false;
      renderBanner();
      pwd.reset();
      toast('Mot de passe modifié 🔐');
    } catch (err) { error.textContent = err.message; error.hidden = false; }
    finally { setBusy(button, false); }
  });

  if (query.focus === 'password') { $('#password', view).scrollIntoView({ block: 'center' }); pwd.current.focus({ preventScroll: true }); }
}

start();
