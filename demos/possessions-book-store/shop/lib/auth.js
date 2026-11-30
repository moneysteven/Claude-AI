// Staff sign-in: one shared shop email plus each person's own password, one-time setup codes,
// sessions, roles, CSRF protection and the 5-try lockout.
//
// The password is what identifies the person, so passwords are unique among active staff
// (checked when they are chosen) and only ever stored as bcrypt hashes. Older scrypt hashes
// (from before this change) still verify, and are upgraded to bcrypt at the next sign-in.
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { logEvent, tx, actor } = require('./db');
const { now, clean } = require('./util');

// ---- password hashes
const ROUNDS = Math.min(14, Math.max(4, Number(process.env.BCRYPT_ROUNDS) || 10));
const hashPassword = (pw) => bcrypt.hashSync(String(pw), ROUNDS);
const isLegacyHash = (h) => String(h || '').startsWith('scrypt$');
function verifyScrypt(pw, stored) {
  try {
    const [, n, r, p, salt, hash] = String(stored).split('$');
    const expected = Buffer.from(hash, 'base64');
    const got = crypto.scryptSync(String(pw), Buffer.from(salt, 'base64'), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
    return crypto.timingSafeEqual(expected, got);
  } catch {
    return false;
  }
}
function verifyPassword(pw, stored) {
  stored = String(stored || '');
  if (stored.startsWith('$2')) { try { return bcrypt.compareSync(String(pw), stored); } catch { return false; } }
  if (isLegacyHash(stored)) return verifyScrypt(pw, stored);
  return false; // no password set (waiting for first-time setup, or reset)
}
// the same, without holding up other requests while bcrypt works
async function verifyPasswordAsync(pw, stored) {
  stored = String(stored || '');
  if (stored.startsWith('$2')) { try { return await bcrypt.compare(String(pw), stored); } catch { return false; } }
  return verifyPassword(pw, stored);
}
const MIN_LEN = 8;
function passwordProblem(pw) {
  pw = String(pw || '');
  if (pw.length < MIN_LEN) return 'Use at least 8 characters.';
  if (Buffer.byteLength(pw) > 72) return 'Use 72 characters or fewer.'; // bcrypt reads only the first 72 bytes
  return '';
}

// ---- users
const getUser = (db, id) => db.prepare('SELECT * FROM users WHERE id = ?').get(Number(id));
const findUser = (db, username) => db.prepare('SELECT * FROM users WHERE username = ?').get(String(username || '').trim());
// the Staff page: sign-in state, never a hash
const listUsers = (db) => db.prepare(`SELECT u.id, u.username, u.name, u.role, u.active, u.created_at, u.staff_no, u.duty, u.phone, u.email, u.can_return, u.started_on,
    u.pass_hash <> '' AS has_password,
    (SELECT MAX(c.expires_at) FROM setup_codes c WHERE c.user_id = u.id AND c.used_at IS NULL AND c.expires_at > ?) AS setup_until
  FROM users u ORDER BY u.active DESC, u.role DESC, u.name`).all(now());

// an internal, never-shown account key (people sign in with the shop email and their password)
function freeUsername(db, name) {
  const base = String(name || '').toLowerCase().replace(/\(demo\)/g, '').normalize('NFKD').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 30) || 'staff';
  let u = base.length >= 3 ? base : `staff.${base}`;
  for (let i = 2; findUser(db, u); i++) u = `${base}.${i}`;
  return u;
}

// add a person. Without a password they set their own with a one-time setup code.
function createUser(db, { username, name, role, password, duty }, by = '') {
  name = clean(name, 60);
  if (!name) throw new Error('Enter the person’s name.');
  if (!['staff', 'owner'].includes(role)) throw new Error('Choose a role.');
  if (username) {
    username = clean(username, 40).toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new Error('Usernames are 3–40 letters, numbers, dots, dashes or underscores.');
    if (findUser(db, username)) throw new Error('That username is already taken.');
  } else username = freeUsername(db, name);
  let hash = '';
  if (password != null && password !== '') {
    const prob = passwordProblem(password);
    if (prob) throw new Error(prob);
    hash = hashPassword(password);
  }
  const r = db.prepare('INSERT INTO users (username, name, role, pass_hash, active, created_at) VALUES (?, ?, ?, ?, 1, ?)').run(username, name, role, hash, now());
  const id = Number(r.lastInsertRowid);
  if (duty) db.prepare('UPDATE users SET duty = ? WHERE id = ?').run(duty, id);
  logEvent(db, { type: 'user.created', user: by, detail: `${name} as ${role === 'owner' ? 'owner' : require('./roles').roleLabel({ role, duty })}` });
  return getUser(db, id);
}
function setPassword(db, id, password, by = '') {
  const prob = passwordProblem(password);
  if (prob) throw new Error(prob);
  const u = getUser(db, id);
  if (!u) throw new Error('User not found');
  db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hashPassword(password), u.id);
  logEvent(db, { type: 'user.password', user: by, detail: `Password changed for ${u.name}` });
}
function setName(db, id, name, by = '') {
  const u = getUser(db, id);
  name = clean(name, 60);
  if (!name) throw new Error('Enter the name you want to be called.');
  if (!u || name === u.name) return;
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, u.id);
  logEvent(db, { type: 'user.renamed', user: by || name, userId: u.id, detail: `${u.name} is now called ${name}` });
}
function setActive(db, id, active, by = '') {
  const u = getUser(db, id);
  if (!u) throw new Error('User not found');
  if (!active && u.role === 'owner' && db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'owner' AND active = 1").get().n <= 1) {
    throw new Error('You can’t switch off the last owner account.');
  }
  db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, u.id);
  if (!active) db.prepare('UPDATE setup_codes SET expires_at = ? WHERE user_id = ? AND used_at IS NULL AND expires_at > ?').run(now(), u.id, now());
  logEvent(db, { type: active ? 'user.enabled' : 'user.disabled', user: by, detail: u.name });
}

// ---- who is this password? (the shop email is shared, so the password identifies the person)
// Tests the password against EVERY active hash, never stopping early, so the time taken
// doesn't hint at who matched. Returns all matches (more than one must never be signed in).
async function findByPassword(db, password, { exceptId = null } = {}) {
  const rows = db.prepare("SELECT * FROM users WHERE active = 1 AND pass_hash <> ''").all().filter((u) => u.id !== exceptId);
  const hits = await Promise.all(rows.map((u) => verifyPasswordAsync(password, u.pass_hash)));
  return rows.filter((u, i) => hits[i]);
}
// a new password must not already belong to another active person
const passwordInUse = async (db, password, exceptId) => (await findByPassword(db, password, { exceptId })).length > 0;

// ---- the shop sign-in email (a setting the owner can change; first set from STAFF_SIGNIN_EMAIL)
const getSetting = (db, key) => { const r = db.prepare('SELECT value FROM settings WHERE key = ?').get(key); return r ? r.value : ''; };
function setSetting(db, key, value, by = '') {
  db.prepare('INSERT INTO settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by')
    .run(key, String(value), now(), by);
}
const DEMO_EMAIL = 'shop@example.com'; // a reserved example address, only for trying the app
const signinEmail = (db) => getSetting(db, 'signin_email');
const validEmail = (e) => /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i.test(String(e || ''));
function setSigninEmail(db, email, by = '') {
  email = String(email || '').trim().toLowerCase().slice(0, 120);
  if (!validEmail(email)) throw new Error('Enter an email address, for example name@gmail.com.');
  setSetting(db, 'signin_email', email, by);
  logEvent(db, { type: 'settings.signin_email', user: by, detail: `Sign-in email changed to ${email}` });
}

// First run: the owner account (OWNER_PASSWORD) and the sign-in email (STAFF_SIGNIN_EMAIL).
function ensureOwner(db, cfg) {
  if (!signinEmail(db)) {
    let email = cfg.staffSigninEmail;
    if (!email) {
      if (cfg.production) throw new Error('Set STAFF_SIGNIN_EMAIL: the one shop email every staff member signs in with.');
      email = DEMO_EMAIL;
      console.warn(`[auth] No STAFF_SIGNIN_EMAIL set: staff sign in with the example email "${email}" for now. Set the real shop email before going live.`);
    }
    setSetting(db, 'signin_email', email, 'setup');
  }
  if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) return;
  let { username, password, name } = cfg.owner;
  if (!password) {
    if (cfg.production) throw new Error('Set OWNER_PASSWORD to create the owner account on first run.');
    password = 'change-me-now-please';
    console.warn(`[auth] No OWNER_PASSWORD set: created a development owner with the password "${password}". Change it on My profile before going live.`);
  }
  createUser(db, { username: username || 'owner', name: name || 'Owner', role: 'owner', password }, 'setup');
}

// ---- one-time setup codes: the owner adds a person, the person chooses their own name and password
const SETUP_HOURS = 48;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
const codeHash = (c) => sha('code:' + normCode(c));
const tokenHash = (t) => sha('token:' + String(t || '').slice(0, 100));
function newCode() {
  let s = '';
  while (s.length < 8) { const b = crypto.randomBytes(1)[0]; if (b < 248) s += ALPHABET[b % 31]; } // 248 = 8 × 31, so no letter is likelier
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}
// issue a fresh code and link for one person (any older unused one stops working)
function issueSetup(db, userId, by = '') {
  const u = getUser(db, userId);
  if (!u) throw new Error('That person isn’t on the staff list.');
  if (!u.active) throw new Error(`${u.name} is switched off. Switch them on first.`);
  const code = newCode();
  const token = crypto.randomBytes(24).toString('base64url');
  const t = now();
  const expires = new Date(Date.now() + SETUP_HOURS * 3600000).toISOString();
  tx(db, () => {
    db.prepare('UPDATE setup_codes SET expires_at = ? WHERE user_id = ? AND used_at IS NULL AND expires_at > ?').run(t, u.id, t);
    db.prepare('INSERT INTO setup_codes (user_id, code_hash, token_hash, created_at, created_by, expires_at) VALUES (?, ?, ?, ?, ?, ?)').run(u.id, codeHash(code), tokenHash(token), t, by, expires);
    logEvent(db, { type: 'user.setup_code', user: by, detail: `Setup code for ${u.name}, works once until ${expires}` });
  });
  return { code, token, expiresAt: expires, user: u };
}
// reset: the old password stops working at once and a new setup code is issued
function resetSignin(db, userId, by = '') {
  const u = getUser(db, userId);
  if (!u) throw new Error('That person isn’t on the staff list.');
  db.prepare("UPDATE users SET pass_hash = '' WHERE id = ?").run(u.id);
  logEvent(db, { type: 'user.reset', user: by, detail: `Sign-in reset for ${u.name}` });
  return issueSetup(db, u.id, by);
}
// -> { row, user } when the code or link works; { expired: true } when it was used, replaced or ran out; null when unknown
function findSetup(db, { code, token, id }) {
  let row = null;
  if (id) row = db.prepare('SELECT * FROM setup_codes WHERE id = ?').get(Number(id));
  else if (token) row = db.prepare('SELECT * FROM setup_codes WHERE token_hash = ?').get(tokenHash(token));
  else if (normCode(code).length === 8) row = db.prepare('SELECT * FROM setup_codes WHERE code_hash = ? ORDER BY id DESC LIMIT 1').get(codeHash(code));
  if (!row) return null;
  const u = getUser(db, row.user_id);
  if (row.used_at || row.expires_at <= now() || !u || !u.active) return { expired: true };
  return { row, user: u };
}
// the person chose their name and password: store only the hash, and the code is used up
function completeSetup(db, setupId, { name, password }) {
  return tx(db, () => {
    const found = findSetup(db, { id: setupId });
    if (!found || found.expired) throw Object.assign(new Error('This setup link has expired. Please ask the owner for a new one.'), { expired: true });
    const { row, user } = found;
    const t = now();
    db.prepare('UPDATE setup_codes SET used_at = ? WHERE id = ?').run(t, row.id);
    db.prepare('UPDATE setup_codes SET expires_at = ? WHERE user_id = ? AND used_at IS NULL AND expires_at > ?').run(t, user.id, t);
    db.prepare('UPDATE users SET name = ?, pass_hash = ? WHERE id = ?').run(clean(name, 60), hashPassword(password), user.id);
    logEvent(db, { type: 'user.setup_done', user: clean(name, 60), userId: user.id, detail: name !== user.name ? `Chose to be called ${clean(name, 60)} (was ${user.name})` : '' });
    return getUser(db, user.id);
  });
}

// ---- 5 wrong tries on a device lock sign-in there for 5 minutes (in memory).
// A device is the pbs_dev cookie; a looser cap per network address stops someone clearing cookies.
const LOCK_TRIES = 5, LOCK_MS = 5 * 60000, IP_TRIES = 20;
const tries = new Map();
function lockLeft(keys) {
  let left = 0;
  for (const k of keys) {
    const t = tries.get(k.key);
    if (!t) continue;
    if (t.until && t.until > Date.now()) left = Math.max(left, t.until - Date.now());
    else if (t.until || Date.now() - t.first > LOCK_MS) tries.delete(k.key);
  }
  return left;
}
// count a wrong try; returns the lock time left (ms) when this try locked the device
function noteWrong(keys) {
  let locked = 0;
  for (const k of keys) {
    let t = tries.get(k.key);
    if (!t || Date.now() - t.first > LOCK_MS) { t = { count: 0, first: Date.now(), until: 0 }; tries.set(k.key, t); }
    t.count += 1;
    if (t.count >= k.max) { t.until = Date.now() + LOCK_MS; locked = LOCK_MS; }
  }
  return locked;
}
const clearWrong = (keys) => keys.forEach((k) => { if (k.max === LOCK_TRIES) tries.delete(k.key); });
const tryKeys = (deviceId, ip) => [{ key: `dev:${deviceId || 'ip:' + ip}`, max: LOCK_TRIES }, { key: `ip:${ip}`, max: IP_TRIES }];

// kept for older callers (the retired username sign-in)
const loginBlocked = (key) => lockLeft([{ key }]) > 0;
const noteFailure = (key) => noteWrong([{ key, max: 6 }]);
const clearFailures = (key) => tries.delete(key);

// ---- cookies this app reads (no cookie library needed)
function readCookie(req, name) {
  const all = String(req.headers.cookie || '');
  for (const part of all.split(/;\s*/)) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i) === name) { try { return decodeURIComponent(part.slice(i + 1)); } catch { return ''; } }
  }
  return undefined;
}
// The shared counter tablet: set on My profile, or automatically the first time a counter person
// signs in on a device nobody has marked. It signs out after 5 minutes without use.
const SHARED_IDLE_MS = 5 * 60000;
function isSharedDevice(req, user) {
  const c = readCookie(req, 'pbs_shared');
  if (c === '1') return true;
  if (c === '0') return false;
  return !!user && require('./roles').homeKind(user) === 'counter';
}

// ---- middleware
function loadUser(db) {
  return (req, res, next) => {
    const s = req.session;
    let user = null;
    if (s && s.uid) {
      const u = getUser(db, s.uid);
      // a password change or reset, or a switched-off account, ends existing sessions
      if (u && u.active && u.pass_hash && s.pv === u.pass_hash.slice(-12)) user = u;
      else req.session = null;
      // the shared counter tablet: a backstop when the page wasn't open to sign out by itself
      if (user && isSharedDevice(req, user) && s.seen && Date.now() - s.seen > SHARED_IDLE_MS + 60000) {
        logEvent(db, { type: 'session.idle', user: user.name, userId: user.id, detail: 'Signed out after 5 minutes without use (shared counter tablet)' });
        user = null;
        req.session = null;
        req.idleOut = true;
      }
      if (user && (!s.seen || Date.now() - s.seen > 30000)) s.seen = Date.now();
    }
    req.user = user;
    res.locals.user = user;
    res.locals.sharedDevice = isSharedDevice(req, user);
    actor.run({ uid: user ? user.id : null }, next);
  };
}
function startSession(req, user) {
  req.session = { uid: user.id, pv: user.pass_hash.slice(-12), csrf: crypto.randomBytes(24).toString('base64url'), at: Date.now(), seen: Date.now() };
  const store = actor.getStore();
  if (store) store.uid = user.id;
}
const signinUrl = (req) => `/staff/signin${req.idleOut ? '?out=idle&' : '?'}next=${encodeURIComponent(req.originalUrl)}`;
// a permission from lib/roles.js (the owner has them all)
const requirePerm = (...perms) => (req, res, next) => {
  if (!req.user) return res.redirect(signinUrl(req));
  const roles = require('./roles');
  if (!perms.some((p) => roles.can(req.user, p))) return res.status(403).render('message', { title: 'Not part of your work', message: 'This page isn’t part of your role. If you need it, ask the owner or manager.', back: roles.landing(req.user) });
  next();
};
const requireRole = (...roles) => (req, res, next) => {
  // everyone comes in through the Sign in screen (shop email and their own password)
  if (!req.user) return res.redirect(signinUrl(req));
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
  hashPassword, verifyPassword, verifyPasswordAsync, isLegacyHash, passwordProblem, MIN_LEN,
  getUser, findUser, listUsers, createUser, setPassword, setName, setActive, findByPassword, passwordInUse,
  getSetting, setSetting, signinEmail, setSigninEmail, validEmail, DEMO_EMAIL, ensureOwner,
  SETUP_HOURS, issueSetup, resetSignin, findSetup, completeSetup, normCode,
  LOCK_TRIES, LOCK_MS, lockLeft, noteWrong, clearWrong, tryKeys, loginBlocked, noteFailure, clearFailures,
  readCookie, isSharedDevice, SHARED_IDLE_MS, loadUser, startSession, requireRole, requirePerm, csrf,
};
