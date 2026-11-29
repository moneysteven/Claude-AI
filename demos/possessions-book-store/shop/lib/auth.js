// Staff / owner accounts, sessions, roles, CSRF protection and login throttling.
const crypto = require('node:crypto');
const { logEvent } = require('./db');
const { now, clean } = require('./util');

// ---- passwords (scrypt, per-user salt)
const N = 16384, R = 8, P = 1, KEYLEN = 32;
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(pw), salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${hash.toString('base64')}`;
}
function verifyPassword(pw, stored) {
  try {
    const [, n, r, p, salt, hash] = String(stored).split('$');
    const expected = Buffer.from(hash, 'base64');
    const got = crypto.scryptSync(String(pw), Buffer.from(salt, 'base64'), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
    return crypto.timingSafeEqual(expected, got);
  } catch {
    return false;
  }
}
const passwordProblem = (pw) => (String(pw || '').length < 10 ? 'Use at least 10 characters for the password.' : '');

// ---- users
const getUser = (db, id) => db.prepare('SELECT * FROM users WHERE id = ?').get(Number(id));
const findUser = (db, username) => db.prepare('SELECT * FROM users WHERE username = ?').get(String(username || '').trim());
const listUsers = (db) => db.prepare('SELECT id, username, name, role, active, created_at, staff_no, duty, phone, email, can_return, started_on, pin_hash <> \'\' AS has_pin FROM users ORDER BY role DESC, name').all();

function createUser(db, { username, name, role, password }, by = '') {
  username = clean(username, 40).toLowerCase();
  name = clean(name, 60);
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new Error('Usernames are 3–40 letters, numbers, dots, dashes or underscores.');
  if (!name) throw new Error('Enter the person’s name.');
  if (!['staff', 'owner'].includes(role)) throw new Error('Choose a role.');
  const prob = passwordProblem(password);
  if (prob) throw new Error(prob);
  if (findUser(db, username)) throw new Error('That username is already taken.');
  db.prepare('INSERT INTO users (username, name, role, pass_hash, active, created_at) VALUES (?, ?, ?, ?, 1, ?)').run(username, name, role, hashPassword(password), now());
  logEvent(db, { type: 'user.created', user: by, detail: `${name} (${username}) as ${role}` });
}
function setPassword(db, id, password, by = '') {
  const prob = passwordProblem(password);
  if (prob) throw new Error(prob);
  const u = getUser(db, id);
  if (!u) throw new Error('User not found');
  db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hashPassword(password), u.id);
  logEvent(db, { type: 'user.password', user: by, detail: `Password changed for ${u.name} (${u.username})` });
}
function setActive(db, id, active, by = '') {
  const u = getUser(db, id);
  if (!u) throw new Error('User not found');
  if (!active && u.role === 'owner' && db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'owner' AND active = 1").get().n <= 1) {
    throw new Error('You can’t switch off the last owner account.');
  }
  db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, u.id);
  logEvent(db, { type: active ? 'user.enabled' : 'user.disabled', user: by, detail: `${u.name} (${u.username})` });
}

// First run: create the owner account from OWNER_USERNAME / OWNER_PASSWORD.
function ensureOwner(db, cfg) {
  if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) return;
  let { username, password, name } = cfg.owner;
  if (!username || !password) {
    if (cfg.production) throw new Error('Set OWNER_USERNAME and OWNER_PASSWORD to create the owner account on first run.');
    username = 'owner';
    password = 'change-me-now-please';
    console.warn(`[auth] No OWNER_USERNAME/OWNER_PASSWORD set: created a development owner login "${username}" / "${password}". Change it before going live.`);
  }
  createUser(db, { username, name: name || 'Owner', role: 'owner', password }, 'setup');
}

// ---- login throttling (per IP + username, in memory)
const attempts = new Map();
const WINDOW_MS = 15 * 60000, MAX_TRIES = 6;
function loginBlocked(key) {
  const a = attempts.get(key);
  return a && a.count >= MAX_TRIES && Date.now() - a.first < WINDOW_MS;
}
function noteFailure(key) {
  const a = attempts.get(key);
  if (!a || Date.now() - a.first > WINDOW_MS) attempts.set(key, { count: 1, first: Date.now() });
  else a.count++;
}
const clearFailures = (key) => attempts.delete(key);

// ---- middleware
function loadUser(db) {
  return (req, res, next) => {
    const s = req.session;
    let user = null;
    if (s && s.uid) {
      const u = getUser(db, s.uid);
      // a password change or disabled account ends existing sessions
      if (u && u.active && s.pv === u.pass_hash.slice(-12)) user = u;
      else req.session = null;
    }
    req.user = user;
    res.locals.user = user;
    next();
  };
}
function startSession(req, user) {
  req.session = { uid: user.id, pv: user.pass_hash.slice(-12), csrf: crypto.randomBytes(24).toString('base64url'), at: Date.now() };
}
// a permission from lib/roles.js (the owner has them all)
const requirePerm = (...perms) => (req, res, next) => {
  if (!req.user) return res.redirect(`/staff/clock?next=${encodeURIComponent(req.originalUrl)}`);
  const roles = require('./roles');
  if (!perms.some((p) => roles.can(req.user, p))) return res.status(403).render('message', { title: 'Not part of your work', message: 'This page isn’t part of your role. If you need it, ask the owner or manager.', back: roles.landing(req.user) });
  next();
};
const requireRole = (...roles) => (req, res, next) => {
  // staff come in through the clock-in kiosk (the owner can still use the password sign-in)
  if (!req.user) return res.redirect(`/staff/clock?next=${encodeURIComponent(req.originalUrl)}`);
  if (!roles.includes(req.user.role)) return res.status(403).render('message', { title: 'Not allowed', message: 'Your account can’t open this page.', back: '/staff' });
  next();
};

// CSRF: every form carries a per-session token
function csrf(req, res, next) {
  if (!req.session) req.session = {};
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('base64url');
  res.locals.csrf = req.session.csrf;
  if (req.method === 'POST') {
    const sent = String((req.body && req.body._csrf) || req.get('x-csrf-token') || '');
    const ok = sent.length === req.session.csrf.length && crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(req.session.csrf));
    if (!ok) return res.status(403).render('message', { title: 'Please try again', message: 'This form expired. Go back, refresh the page and try again.', back: req.get('referer') && req.get('referer').startsWith('/') ? req.get('referer') : '/' });
  }
  next();
}

module.exports = {
  hashPassword, verifyPassword, passwordProblem, getUser, findUser, listUsers, createUser, setPassword, setActive,
  ensureOwner, loginBlocked, noteFailure, clearFailures, loadUser, startSession, requireRole, requirePerm, csrf,
};
