/* Validation des données reçues : chaque fonction renvoie une valeur propre ou lève une erreur 400 lisible. */
const { HttpError } = require('./auth');

const fail = message => { throw new HttpError(400, message); };

function text(value, label, { max = 200, required = false, multiline = false } = {}) {
  let v = value == null ? '' : String(value);
  v = multiline ? v.replace(/\r\n/g, '\n').trim() : v.replace(/\s+/g, ' ').trim();
  if (required && !v) fail(`${label} est obligatoire.`);
  if (v.length > max) fail(`${label} : ${max} caractères maximum.`);
  return v;
}
function number(value, label, { min = -Infinity, max = Infinity, required = false, integer = false } = {}) {
  if (value === '' || value == null) { if (required) fail(`${label} est obligatoire.`); return null; }
  const n = Number(value);
  if (!Number.isFinite(n) || (integer && !Number.isInteger(n))) fail(`${label} doit être un nombre${integer ? ' entier' : ''}.`);
  if (n < min || n > max) fail(`${label} doit être compris entre ${min} et ${max}.`);
  return n;
}
const bool = value => value === true || value === 1 || value === '1' || value === 'true' || value === 'on';
function email(value, { required = true } = {}) {
  const v = text(value, 'L’e-mail', { max: 160, required }).toLowerCase();
  if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) fail('Adresse e-mail invalide.');
  return v;
}
function color(value) {
  const v = text(value, 'La couleur', { max: 7 }) || '#1f4d3a';
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) fail('Couleur invalide (format #RRGGBB).');
  return v.toLowerCase();
}
function url(value) {
  const v = text(value, 'Le site web', { max: 300 });
  if (!v) return '';
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try { const u = new URL(withScheme); if (!['http:', 'https:'].includes(u.protocol)) throw new Error(); return u.href; }
  catch { fail('Adresse du site web invalide.'); }
}
function date(value, label) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) fail(`${label} invalide.`);
  return value;
}
function idList(value, allowed, label) {
  if (!Array.isArray(value)) return [];
  const set = new Set(allowed);
  const out = [...new Set(value.map(String))];
  const bad = out.find(v => !set.has(v));
  if (bad) fail(`${label} inconnu : ${bad}`);
  return out;
}
function stringList(value, label, { maxItems = 12, maxLength = 60 } = {}) {
  if (!Array.isArray(value)) return [];
  const out = [...new Set(value.map(v => text(v, label, { max: maxLength })).filter(Boolean))];
  if (out.length > maxItems) fail(`${label} : ${maxItems} éléments maximum.`);
  return out;
}
/* Horaires : 7 jours (0 = dimanche), chaque jour = liste de plages [HH:MM, HH:MM]. */
function hours(value) {
  if (value == null) return null;
  if (!Array.isArray(value) || value.length !== 7) fail('Horaires invalides.');
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  return value.map(day => {
    if (!Array.isArray(day) || day.length > 4) fail('Horaires invalides (4 plages maximum par jour).');
    return day.map(range => {
      if (!Array.isArray(range) || range.length !== 2 || !time.test(range[0]) || !time.test(range[1])) fail('Heure invalide dans les horaires (format HH:MM).');
      if (range[0] === range[1]) fail('Une plage horaire ne peut pas commencer et finir à la même heure.');
      return [range[0], range[1]];
    }).sort((a, b) => a[0].localeCompare(b[0]));
  });
}
function slug(value, label) {
  const v = text(value, label, { max: 40, required: true }).toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(v)) fail(`${label} : lettres minuscules, chiffres et tirets uniquement.`);
  return v;
}

module.exports = { text, number, bool, email, color, url, date, idList, stringList, hours, slug, fail };
