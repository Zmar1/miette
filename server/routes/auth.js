/* Connexion, inscription des restaurateurs, profil et mot de passe. */
const express = require('express');
const { db, getSettings, logActivity } = require('../db');
const { hashPassword, verifyPassword, passwordProblem, createSession, destroySession, requireAuth, loginThrottle, publicUser, HttpError } = require('../auth');
const { DEMO_ACCOUNTS } = require('../seed');
const v = require('../validate');

const router = express.Router();

router.get('/config', (_req, res) => {
  const settings = getSettings();
  const demoAccounts = [];
  if (settings.demo) {
    const admin = db.prepare('SELECT must_change_password FROM users WHERE email = ?').get(DEMO_ACCOUNTS.admin.email);
    if (admin?.must_change_password && DEMO_ACCOUNTS.admin.password) demoAccounts.push({ role: 'admin', ...DEMO_ACCOUNTS.admin });
    if (db.prepare('SELECT 1 FROM users WHERE email = ? AND active = 1').get(DEMO_ACCOUNTS.pro.email)) demoAccounts.push({ role: 'pro', ...DEMO_ACCOUNTS.pro });
  }
  res.json({ demo: !!settings.demo, allowRegistration: !!settings.allowRegistration, demoAccounts });
});

router.post('/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const throttle = loginThrottle(`${req.ip}|${email}`);
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) { throttle.fail(); throw new HttpError(401, 'E-mail ou mot de passe incorrect.'); }
  if (!user.active) throw new HttpError(403, 'Ce compte est désactivé. Contactez l’équipe miette.');
  throttle.success();
  createSession(req, res, user.id);
  res.json({ user: publicUser(user) });
});

router.post('/logout', (req, res) => { destroySession(req, res); res.json({ ok: true }); });

router.post('/register', (req, res) => {
  if (!getSettings().allowRegistration) throw new HttpError(403, 'Les inscriptions sont fermées pour le moment.');
  const body = req.body || {};
  const name = v.text(body.name, 'Votre nom', { max: 80, required: true });
  const email = v.email(body.email);
  const phone = v.text(body.phone, 'Le téléphone', { max: 30 });
  const problem = passwordProblem(body.password);
  if (problem) throw new HttpError(400, problem);
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'Un compte existe déjà avec cet e-mail. Connectez-vous.');
  const id = Number(db.prepare("INSERT INTO users (email, name, phone, role, password_hash) VALUES (?, ?, ?, 'pro', ?)").run(email, name, phone, hashPassword(body.password)).lastInsertRowid);
  logActivity(id, 'Inscription restaurateur', email);
  createSession(req, res, id);
  res.status(201).json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)) });
});

router.get('/me', requireAuth, (req, res) => {
  const restaurants = db.prepare(`SELECT r.id, r.name, r.status, r.emoji, r.city_id AS cityId FROM restaurants r WHERE r.owner_id = ? ORDER BY r.name`).all(req.user.id);
  const claims = db.prepare(`SELECT s.id, s.status, s.created_at AS createdAt, r.name FROM submissions s LEFT JOIN restaurants r ON r.id = s.restaurant_id
    WHERE s.type = 'claim' AND s.user_id = ? ORDER BY s.id DESC LIMIT 5`).all(req.user.id);
  res.json({ user: publicUser(req.user), restaurants, claims });
});

router.put('/me', requireAuth, (req, res) => {
  const name = v.text(req.body?.name, 'Le nom', { max: 80, required: true });
  const email = v.email(req.body?.email);
  const phone = v.text(req.body?.phone, 'Le téléphone', { max: 30 });
  if (db.prepare('SELECT 1 FROM users WHERE email = ? AND id <> ?').get(email, req.user.id)) throw new HttpError(409, 'Cet e-mail est déjà utilisé.');
  db.prepare('UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ?').run(name, email, phone, req.user.id);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

router.put('/password', requireAuth, (req, res) => {
  const { current, next } = req.body || {};
  if (!verifyPassword(String(current || ''), req.user.password_hash)) throw new HttpError(400, 'Mot de passe actuel incorrect.');
  const problem = passwordProblem(next);
  if (problem) throw new HttpError(400, problem);
  if (current === next) throw new HttpError(400, 'Choisissez un mot de passe différent de l’actuel.');
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(hashPassword(next), req.user.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user.id);
  createSession(req, res, req.user.id);
  logActivity(req.user.id, 'Mot de passe modifié');
  res.json({ ok: true });
});

module.exports = router;
