/* Outils communs du back-office : API, rendu, notifications, fenêtres, formulaires, images. */

export const MODE = location.pathname.startsWith('/admin') ? 'admin' : 'pro';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const h = value => String(value ?? '').replace(/[&<>"']/g, c => ESC[c]);
export const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/* ---------- API ---------- */
export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
let unauthorizedHandler = () => {};
export const onUnauthorized = fn => { unauthorizedHandler = fn; };

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = { 'X-Requested-With': 'miette', Accept: 'application/json' };
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try { res = await fetch(`/api${path}`, { method, headers, body: payload, credentials: 'same-origin' }); }
  catch { throw new ApiError(0, 'Connexion impossible. Vérifiez votre réseau puis réessayez.'); }
  const data = (res.headers.get('content-type') || '').includes('json') ? await res.json().catch(() => ({})) : {};
  if (res.status === 401 && path !== '/auth/login') unauthorizedHandler();
  if (!res.ok) throw new ApiError(res.status, data.error || (res.status === 413 ? 'Fichier trop lourd.' : 'Une erreur est survenue. Réessayez.'));
  return data;
}

/* ---------- Formats ---------- */
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // lundi → dimanche (0 = dimanche, comme Date.getDay)
const dayFmt = (style) => new Intl.DateTimeFormat('fr-FR', { weekday: style, timeZone: 'UTC' });
export const dayName = (d, style = 'long') => { const s = dayFmt(style).format(new Date(Date.UTC(2026, 0, 4 + d, 12))); return s.charAt(0).toUpperCase() + s.slice(1).replace('.', ''); };
export const fmtDate = (iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => iso ? new Intl.DateTimeFormat('fr-FR', { ...opts, timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T12:00:00Z`)) : '';
export const fmtMoney = (value, currency = 'EUR') => {
  if (value == null || value === '') return '';
  const digits = Number.isInteger(+value) ? 0 : 2;
  if (/^[A-Z]{3}$/.test(currency)) {
    try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value); } catch { /* code inconnu */ }
  }
  return `${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)} ${currency || '€'}`;
};
export const fmtNumber = n => new Intl.NumberFormat('fr-FR').format(n || 0);
/* Les dates SQLite (« AAAA-MM-JJ HH:MM:SS ») sont en UTC. */
export function timeAgo(sqlDate) {
  if (!sqlDate) return 'jamais';
  const date = new Date(`${sqlDate.replace(' ', 'T')}Z`);
  const diff = (Date.now() - date.getTime()) / 1000;
  if (diff < 60) return 'à l’instant';
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
  if (diff < 86400 * 7) { const d = Math.floor(diff / 86400); return d === 1 ? 'hier' : `il y a ${d} jours`; }
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: diff > 86400 * 300 ? 'numeric' : undefined }).format(date);
}
export const todayIso = () => new Date().toLocaleDateString('sv-SE');

export const STATUS = {
  published: { label: 'En ligne', cls: 'ok', hint: 'Visible par tous les visiteurs.' },
  pending: { label: 'En attente', cls: 'warn', hint: 'En cours de validation par l’équipe miette.' },
  hidden: { label: 'Masquée', cls: 'muted', hint: 'Invisible sur le site.' }
};
export const statusPill = s => `<span class="pill pill-${STATUS[s]?.cls || 'muted'}">${STATUS[s]?.label || h(s)}</span>`;

export const PROMO_STATE = {
  running: { label: 'En cours', cls: 'ok' },
  'other-day': { label: 'Pas aujourd’hui', cls: 'info' },
  scheduled: { label: 'Programmée', cls: 'info' },
  expired: { label: 'Terminée', cls: 'muted' },
  off: { label: 'Désactivée', cls: 'muted' }
};
export const promoPill = s => `<span class="pill pill-${PROMO_STATE[s]?.cls || 'muted'}">${PROMO_STATE[s]?.label || h(s)}</span>`;
export function promoWhen(p) {
  const days = p.days?.length ? p.days.slice().sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b)).map(d => dayName(d, 'short')).join(', ') : 'Tous les jours';
  const range = p.startDate && p.endDate ? `du ${fmtDate(p.startDate)} au ${fmtDate(p.endDate)}` : p.endDate ? `jusqu’au ${fmtDate(p.endDate)}` : p.startDate ? `à partir du ${fmtDate(p.startDate)}` : 'sans date de fin';
  return `${days} · ${range}`;
}

export const MENU_TAGS = {
  veggie: { emoji: '🌱', label: 'Végétarien' }, vegan: { emoji: '🥬', label: 'Vegan' }, spicy: { emoji: '🌶️', label: 'Épicé' },
  'gluten-free': { emoji: '🌾', label: 'Sans gluten' }, new: { emoji: '✨', label: 'Nouveauté' }, chef: { emoji: '👨‍🍳', label: 'Suggestion du chef' }, halal: { emoji: '☪️', label: 'Halal' }
};

/* ---------- Notifications ---------- */
export function toast(message, type = 'ok') {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = `bo-toast bo-toast-${type}`;
  el.innerHTML = `${icon(type === 'error' ? 'info' : 'check')}<span>${h(message)}</span>`;
  box.append(el);
  requestAnimationFrame(() => el.classList.add('is-visible'));
  setTimeout(() => { el.classList.remove('is-visible'); setTimeout(() => el.remove(), 300); }, type === 'error' ? 6000 : 3200);
}
export const toastError = err => toast(err?.message || 'Une erreur est survenue.', 'error');

/* ---------- Fenêtres (dialog natif : Échap, focus piégé, accessibilité) ---------- */
export function modal({ title, content = '', wide = false, onClose } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = `bo-modal${wide ? ' is-wide' : ''}`;
  dialog.innerHTML = `<div class="bo-modal-head"><h2>${h(title)}</h2><button type="button" class="icon-button" data-close aria-label="Fermer">${icon('close')}</button></div><div class="bo-modal-body">${content}</div>`;
  document.body.append(dialog);
  const close = () => { if (!dialog.open) return; dialog.close(); };
  dialog.addEventListener('close', () => { dialog.remove(); onClose?.(); });
  dialog.addEventListener('click', e => { if (e.target === dialog || e.target.closest('[data-close]')) close(); });
  dialog.showModal();
  dialog.querySelector('[autofocus]')?.focus();
  return { el: dialog, body: dialog.querySelector('.bo-modal-body'), close };
}

export function confirmDialog({ title = 'Confirmer', message = '', confirm = 'Confirmer', danger = false } = {}) {
  return new Promise(resolve => {
    let answer = false;
    const m = modal({
      title,
      content: `<p class="bo-modal-text">${message}</p><div class="bo-modal-actions"><button type="button" class="btn btn-ghost" data-close>Annuler</button><button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok autofocus>${h(confirm)}</button></div>`,
      onClose: () => resolve(answer)
    });
    m.el.querySelector('[data-ok]').focus();
    m.el.querySelector('[data-ok]').addEventListener('click', () => { answer = true; m.close(); });
  });
}

/* Fenêtre contenant un formulaire : gère l'envoi, l'état « en cours » et l'erreur affichée dans la fenêtre. */
export function formModal({ title, fields, submit = 'Enregistrer', wide = false, onSubmit, onOpen, extraActions = '' }) {
  const m = modal({
    title, wide,
    content: `<form class="bo-form" novalidate>${fields}<p class="form-error" role="alert" hidden></p>
      <div class="bo-modal-actions">${extraActions}<span class="spacer"></span><button type="button" class="btn btn-ghost" data-close>Annuler</button><button type="submit" class="btn btn-primary">${h(submit)}</button></div></form>`
  });
  const form = m.el.querySelector('form');
  const error = form.querySelector('.form-error');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    error.hidden = true;
    const button = form.querySelector('[type=submit]');
    setBusy(button, true);
    try { await onSubmit(readForm(form), form, m); m.close(); }
    catch (err) { error.textContent = err.message; error.hidden = false; }
    finally { setBusy(button, false); }
  });
  onOpen?.(form, m);
  (form.querySelector('[autofocus]') || form.querySelector('input:not([type=hidden]), textarea, select'))?.focus();
  return m;
}

export function setBusy(button, busy) {
  if (!button) return;
  button.disabled = busy;
  button.classList.toggle('is-busy', busy);
}

/* ---------- Formulaires ---------- */
/* Lit un formulaire : cases à cocher → booléens, groupes data-list → tableaux, nombres → Number. */
export function readForm(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.dataset.list !== undefined) { (out[el.name] ||= []); if (el.checked) out[el.name].push(el.dataset.number !== undefined ? Number(el.value) : el.value); continue; }
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
    else if (el.type === 'number') out[el.name] = el.value === '' ? null : Number(el.value);
    else out[el.name] = el.value.trim();
  }
  return out;
}

export const field = ({ label, name, value = '', type = 'text', hint = '', required = false, attrs = '', full = false, max }) => `
  <label class="field${full ? ' is-full' : ''}"><span class="field-label">${h(label)}${required ? ' <b class="req">*</b>' : ''}</span>
    ${type === 'textarea'
      ? `<textarea name="${name}" rows="4" ${max ? `maxlength="${max}" data-count` : ''} ${required ? 'required' : ''} ${attrs}>${h(value)}</textarea>`
      : `<input type="${type}" name="${name}" value="${h(value)}" ${max ? `maxlength="${max}"` : ''} ${required ? 'required' : ''} ${attrs}>`}
    ${hint || max ? `<small class="field-hint">${hint ? h(hint) : ''}${max && type === 'textarea' ? `<span class="counter" aria-live="polite"></span>` : ''}</small>` : ''}
  </label>`;

export const selectField = ({ label, name, options, value, hint = '', required = false, full = false, attrs = '' }) => `
  <label class="field${full ? ' is-full' : ''}"><span class="field-label">${h(label)}${required ? ' <b class="req">*</b>' : ''}</span>
    <select name="${name}" ${required ? 'required' : ''} ${attrs}>${options.map(o => `<option value="${h(o.value)}" ${String(o.value) === String(value ?? '') ? 'selected' : ''}>${h(o.label)}</option>`).join('')}</select>
    ${hint ? `<small class="field-hint">${h(hint)}</small>` : ''}
  </label>`;

export const toggle = ({ label, name, checked, hint = '' }) => `
  <label class="switch-row"><span><strong>${h(label)}</strong>${hint ? `<small>${h(hint)}</small>` : ''}</span>
    <input type="checkbox" class="switch" name="${name}" ${checked ? 'checked' : ''}></label>`;

/* Compteurs de caractères des zones de texte. */
export function bindCounters(root) {
  $$('textarea[data-count]', root).forEach(t => {
    const counter = t.closest('.field')?.querySelector('.counter');
    if (!counter) return;
    const update = () => { counter.textContent = `${t.value.length} / ${t.maxLength}`; counter.classList.toggle('is-near', t.value.length > t.maxLength * 0.9); };
    t.addEventListener('input', update); update();
  });
}

/* ---------- Modifications non enregistrées ---------- */
let dirty = null;
export const hasUnsaved = () => !!dirty;
export async function confirmLeave() {
  if (!dirty) return true;
  const ok = await confirmDialog({ title: 'Modifications non enregistrées', message: 'Vous avez des modifications non enregistrées. Voulez-vous les abandonner ?', confirm: 'Abandonner', danger: true });
  if (ok) clearDirty();
  return ok;
}
export function clearDirty() {
  dirty = null;
  $('.bo-savebar')?.classList.remove('is-visible');
}
window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

/* Barre « Enregistrer / Annuler » qui apparaît dès qu'un formulaire est modifié. */
export function watchForm(form, { onSave, onReset, label = 'Modifications non enregistrées' }) {
  let bar = $('.bo-savebar');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'bo-savebar';
    bar.innerHTML = `<span class="bo-savebar-text">${icon('info')}<span></span></span><span class="spacer"></span><button type="button" class="btn btn-ghost" data-reset>Annuler</button><button type="button" class="btn btn-primary" data-save>${icon('check')} Enregistrer</button>`;
    document.body.append(bar);
    bar.addEventListener('click', e => {
      if (e.target.closest('[data-save]')) dirty?.save();
      if (e.target.closest('[data-reset]')) dirty?.reset();
    });
  }
  const entry = {
    form,
    save: async () => {
      if (!form.reportValidity()) return;
      const button = bar.querySelector('[data-save]');
      setBusy(button, true);
      try { await onSave(readForm(form)); clearDirty(); toast('Modifications enregistrées'); }
      catch (err) { toastError(err); }
      finally { setBusy(button, false); }
    },
    reset: () => { clearDirty(); onReset(); }
  };
  const markDirty = () => {
    dirty = entry;
    bar.querySelector('.bo-savebar-text span').textContent = label;
    bar.classList.add('is-visible');
  };
  form.addEventListener('input', markDirty);
  form.addEventListener('change', markDirty);
  form.addEventListener('submit', e => { e.preventDefault(); entry.save(); });
  return { markDirty };
}

/* ---------- Images : redimensionnement côté navigateur avant l'envoi ---------- */
const MAX_UPLOAD = 8 * 1024 * 1024;
export async function prepareImage(file, max = 1600) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error(`« ${file.name} » n’est pas une image JPG, PNG, WebP ou GIF.`);
  if (file.type !== 'image/gif') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      if (scale < 1 || file.size > 1.5 * 1024 * 1024) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
        const blob = await new Promise(resolve => canvas.toBlob(resolve, type, 0.85));
        if (blob && (blob.type === 'image/jpeg' || blob.type === 'image/webp') && blob.size < file.size) {
          return new File([blob], file.name.replace(/\.\w+$/, blob.type === 'image/jpeg' ? '.jpg' : '.webp'), { type: blob.type });
        }
      }
    } catch { /* navigateur ancien : on envoie le fichier tel quel */ }
  }
  if (file.size > MAX_UPLOAD) throw new Error(`« ${file.name} » dépasse 8 Mo.`);
  return file;
}

/* Zone de dépôt : clic, glisser-déposer ou collage. */
export function dropzone({ multiple = true, label = 'Glissez vos photos ici', hint = 'ou cliquez pour choisir — JPG, PNG, WebP' } = {}) {
  return `<div class="dropzone" tabindex="0" role="button" aria-label="${h(label)}">
    ${icon('upload', 'dropzone-icon')}<strong>${h(label)}</strong><span>${h(hint)}</span>
    <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" ${multiple ? 'multiple' : ''} hidden>
  </div>`;
}
export function bindDropzone(zone, onFiles) {
  const input = zone.querySelector('input[type=file]');
  zone.addEventListener('click', e => { if (e.target !== input) input.click(); });
  zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]); input.value = ''; });
  ['dragenter', 'dragover'].forEach(t => zone.addEventListener(t, e => { e.preventDefault(); zone.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach(t => zone.addEventListener(t, e => { e.preventDefault(); zone.classList.remove('is-over'); }));
  zone.addEventListener('drop', e => { const files = [...(e.dataTransfer?.files || [])]; if (files.length) onFiles(input.multiple ? files : files.slice(0, 1)); });
}

/* ---------- Petits composants ---------- */
export const emptyState = ({ emoji = '🍽️', title, text = '', action = '' }) => `<div class="bo-empty"><div class="bo-empty-emoji" aria-hidden="true">${emoji}</div><h3>${h(title)}</h3>${text ? `<p>${text}</p>` : ''}${action}</div>`;
export const loadingBlock = (text = 'Chargement…') => `<div class="bo-loading"><span class="bo-spinner" aria-hidden="true"></span> ${h(text)}</div>`;
export const errorBlock = (err, retry = true) => `<div class="bo-empty"><div class="bo-empty-emoji" aria-hidden="true">😕</div><h3>Oups…</h3><p>${h(err?.message || 'Une erreur est survenue.')}</p>${retry ? '<button class="btn btn-primary" type="button" data-retry>Réessayer</button>' : ''}</div>`;

/* Graphique en barres (vues) avec ligne des contacts, en SVG. */
export function statsChart(series) {
  const W = 640, H = 180, P = 24;
  const max = Math.max(4, ...series.map(s => s.views));
  const bw = (W - P * 2) / series.length;
  const y = v => H - P - (v / max) * (H - P * 2);
  const bars = series.map((s, i) => `<rect x="${(P + i * bw + bw * 0.15).toFixed(1)}" y="${y(s.views).toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" height="${(H - P - y(s.views)).toFixed(1)}" rx="2" class="bar"><title>${fmtDate(s.day, { day: 'numeric', month: 'short' })} : ${plural(s.views, 'vue')}, ${plural(s.contacts, 'contact')}</title></rect>`).join('');
  const line = series.map((s, i) => `${(P + i * bw + bw / 2).toFixed(1)},${y(s.contacts).toFixed(1)}`).join(' ');
  const labels = series.map((s, i) => (i % Math.ceil(series.length / 6) === 0 || i === series.length - 1) ? `<text x="${(P + i * bw + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${fmtDate(s.day, { day: 'numeric', month: 'short' })}</text>` : '').join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Vues et contacts sur ${series.length} jours">
    <line x1="${P}" x2="${W - P}" y1="${H - P}" y2="${H - P}" class="axis"/>
    <text x="${P}" y="${P - 8}" class="max">${max}</text>${bars}<polyline points="${line}" class="line"/>${labels}</svg>`;
}

/* Saisie de mots-clés (spécialités) : Entrée ou virgule pour ajouter. */
export function tagInput({ name, values = [], max = 10, placeholder = 'Ajouter…' }) {
  return `<div class="tag-input" data-name="${name}" data-max="${max}">
    <div class="tag-input-list">${values.map(v => tagChip(v)).join('')}</div>
    <input type="text" placeholder="${h(placeholder)}" maxlength="50" aria-label="${h(placeholder)}">
    <input type="hidden" name="${name}" value="${h(JSON.stringify(values))}">
  </div>`;
}
const tagChip = v => `<span class="tag-chip" data-value="${h(v)}">${h(v)}<button type="button" aria-label="Retirer ${h(v)}">×</button></span>`;
export function bindTagInput(root) {
  const list = root.querySelector('.tag-input-list');
  const input = root.querySelector('input[type=text]');
  const hidden = root.querySelector('input[type=hidden]');
  const max = Number(root.dataset.max);
  const values = () => $$('.tag-chip', list).map(c => c.dataset.value);
  const sync = () => { hidden.value = JSON.stringify(values()); hidden.dispatchEvent(new Event('change', { bubbles: true })); input.hidden = values().length >= max; };
  const add = () => {
    const v = input.value.replace(/,/g, '').trim();
    if (!v || values().some(x => x.toLowerCase() === v.toLowerCase()) || values().length >= max) { input.value = ''; return; }
    list.insertAdjacentHTML('beforeend', tagChip(v)); input.value = ''; sync();
  };
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
    else if (e.key === 'Backspace' && !input.value) { list.lastElementChild?.remove(); sync(); }
  });
  input.addEventListener('blur', add);
  list.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { b.parentElement.remove(); sync(); input.focus(); } });
  root.addEventListener('click', e => { if (e.target === root || e.target === list) input.focus(); });
  input.hidden = values().length >= max;
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copié dans le presse-papiers'); }
  catch { toast('Copie impossible : sélectionnez le texte manuellement.', 'error'); }
}

/* Affiche/masque le mot de passe. */
export function passwordField({ label, name, autocomplete = 'current-password', hint = '', minlength }) {
  return `<label class="field"><span class="field-label">${h(label)}</span>
    <span class="password-wrap"><input type="password" name="${name}" required autocomplete="${autocomplete}" ${minlength ? `minlength="${minlength}"` : ''}>
    <button type="button" class="icon-button" data-toggle-password aria-label="Afficher le mot de passe">${icon('eye')}</button></span>
    ${hint ? `<small class="field-hint">${h(hint)}</small>` : ''}</label>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-toggle-password]');
  if (!b) return;
  const input = b.parentElement.querySelector('input');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  b.innerHTML = icon(show ? 'eye-off' : 'eye');
  b.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
});
