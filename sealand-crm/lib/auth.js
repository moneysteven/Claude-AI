// Logins, roles and permissions.
//
// Roles:
//   admin   - everything, including adding/removing team members
//   manager - every customer, lead and deal; team-wide reports; imports/exports
//   rep     - the shared customer database, plus their own leads, deals and
//             follow-ups; sees their own performance figures

const crypto = require("crypto");
const db = require("./db");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || typeof password !== "string") return false;
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = crypto.scryptSync(password, salt, expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

// Used when the email isn't found, so a wrong email takes as long as a wrong
// password and response timing doesn't reveal which addresses exist.
const DUMMY_HASH = hashPassword(crypto.randomBytes(12).toString("hex"));

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function findUserByEmail(email) {
  const e = normalizeEmail(email);
  return e ? db.users.find((u) => normalizeEmail(u.email) === e) : null;
}

function authenticate(email, password) {
  const user = findUserByEmail(email);
  const ok = verifyPassword(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok || !user.active) return null;
  return user;
}

// Creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD when the
// CRM starts with nobody in it.
function ensureInitialAdmin() {
  if (db.users.all().length > 0) return null;
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn("[auth] No users yet. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env and restart to create the first administrator.");
    return null;
  }
  const user = db.users.insert({
    name: process.env.ADMIN_NAME || "Administrator",
    email,
    phone: "",
    title: "Administrator",
    role: "admin",
    active: true,
    monthlyTarget: 0,
    passwordHash: hashPassword(password),
    sessionVersion: 1,
  });
  console.log(`[auth] Created the first administrator account: ${email}`);
  if (password === "change-me-now") {
    console.warn("[auth] That account is using the example password. Log in and change it under My account.");
  }
  return user;
}

const PERMISSIONS = {
  "team.manage": ["admin"],
  "records.editAll": ["admin", "manager"],
  "records.delete": ["admin", "manager"],
  "reports.team": ["admin", "manager"],
  "data.importExport": ["admin", "manager"],
};

function can(user, permission) {
  return Boolean(user && PERMISSIONS[permission] && PERMISSIONS[permission].includes(user.role));
}

// Reps may edit what is theirs; leads nobody has picked up yet are fair game
// for anyone. Customers are a shared database everyone can update.
function canEdit(user, kind, record) {
  if (!user || !record) return false;
  if (can(user, "records.editAll")) return true;
  if (kind === "customer") return true;
  if (kind === "lead") return !record.ownerId || record.ownerId === user.id;
  if (kind === "task") return record.assignedTo === user.id || record.createdBy === user.id;
  if (kind === "activity") return record.userId === user.id;
  return record.ownerId === user.id;
}

// --- Login throttling. Per account and address: 8 failed attempts in 15
// minutes. Per address overall: 40, so one person mistyping can't lock out an
// office that shares one internet connection, but password guessing across
// many accounts is still slowed down.
const failures = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const LIMITS = { account: 8, address: 40 };

function keys(req, email) {
  const ip = req.ip || "unknown";
  return { account: `${ip}|${normalizeEmail(email)}`, address: ip };
}

function count(key) {
  const entry = failures.get(key);
  if (!entry) return 0;
  if (Date.now() - entry.first > WINDOW_MS) {
    failures.delete(key);
    return 0;
  }
  return entry.count;
}

function bump(key) {
  const entry = failures.get(key);
  if (!entry || Date.now() - entry.first > WINDOW_MS) failures.set(key, { count: 1, first: Date.now() });
  else entry.count++;
}

function isThrottled(req, email) {
  const k = keys(req, email);
  return count(k.account) >= LIMITS.account || count(k.address) >= LIMITS.address;
}

function recordFailure(req, email) {
  const k = keys(req, email);
  bump(k.account);
  bump(k.address);
}

function clearFailures(req, email) {
  failures.delete(keys(req, email).account);
}

function signIn(req, user) {
  req.session.uid = user.id;
  req.session.sv = user.sessionVersion || 1;
  db.users.update(user.id, { lastLoginAt: new Date().toISOString() });
}

function signOut(req) {
  req.session = null;
}

// Loads the logged-in user on every request. A deactivated account, or one
// whose password was reset since this login, is signed out immediately.
function loadUser(req, res, next) {
  const uid = req.session && req.session.uid;
  if (uid) {
    const user = db.users.get(uid);
    if (user && user.active && (user.sessionVersion || 1) === req.session.sv) {
      req.user = user;
    } else {
      req.session = null;
    }
  }
  res.locals.currentUser = req.user || null;
  next();
}

function requireLogin(req, res, next) {
  if (req.user) return next();
  const back = req.method === "GET" ? `?next=${encodeURIComponent(req.originalUrl)}` : "";
  res.redirect(`/login${back}`);
}

function requirePermission(permission) {
  return (req, res, next) => {
    if (can(req.user, permission)) return next();
    res.status(403).render("error", {
      title: "Not allowed",
      message: "Your role doesn't have access to this page. Ask an administrator if you need it.",
    });
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  normalizeEmail,
  findUserByEmail,
  authenticate,
  ensureInitialAdmin,
  can,
  canEdit,
  isThrottled,
  recordFailure,
  clearFailures,
  signIn,
  signOut,
  loadUser,
  requireLogin,
  requirePermission,
};
