// Sign-in, sessions, roles and permissions.
//
// Roles:
//   admin   - the owner: everything, including the team, security settings,
//             data downloads and the security log
//   manager - every customer, lead and deal; team-wide reports; QuickBooks
//             imports; downloads and deleting only if the owner allows it
//   rep     - their own customers, leads, deals and follow-ups (or the whole
//             customer list if the owner allows it); their own performance
//
// Signing in takes a password and, with two-step verification, a 6-digit
// code from an authenticator app (see routes/auth.js and lib/totp.js).

const crypto = require("crypto");
const db = require("./db");
const settings = require("./settings");
const audit = require("./audit");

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

// Returns the user only when the password is right. Whether the account is
// active or paused is checked afterwards, so those messages are only ever
// shown to someone who knows the password.
function authenticate(email, password) {
  const user = findUserByEmail(email);
  const ok = verifyPassword(password, user ? user.passwordHash : DUMMY_HASH);
  return user && ok ? user : null;
}

// Basic password rules for new passwords.
const COMMON = new Set(["password", "password1", "password123", "1234567890", "12345678910", "qwertyuiop", "iloveyou12", "sealandfoods", "sealand123", "welcome123", "changeme123", "letmein123", "jamaica123", "admin12345"]);
function passwordProblem(password, user = {}) {
  const p = String(password || "");
  if (p.length < 10) return "Use at least 10 characters for the password.";
  if (p.length > 200) return "That password is too long.";
  const lower = p.toLowerCase();
  if (COMMON.has(lower) || /^(.)\1+$/.test(p)) return "That password is too easy to guess. Try a short sentence or three random words.";
  const emailName = normalizeEmail(user.email).split("@")[0];
  if (emailName.length >= 4 && lower.includes(emailName)) return "Don't use your email address in your password.";
  return null;
}

function has2fa(user) {
  return Boolean(user && user.twoFactor && user.twoFactor.enabledAt);
}

// Creates the owner account from ADMIN_EMAIL / ADMIN_PASSWORD when the
// CRM starts with nobody in it.
function ensureInitialAdmin() {
  if (db.users.all().length > 0) return null;
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn("[auth] No users yet. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env and restart to create the owner account.");
    return null;
  }
  const user = db.users.insert({
    name: process.env.ADMIN_NAME || "Owner",
    email,
    phone: "",
    role: "admin",
    active: true,
    monthlyTarget: 0,
    title: "Owner",
    passwordHash: hashPassword(password),
    sessionVersion: 1,
  });
  console.log(`[auth] Created the owner account: ${email}`);
  if (password === "change-me-now") {
    console.warn("[auth] That account is using the example password. Log in and change it under My account.");
  } else if (passwordProblem(password, user)) {
    console.warn(`[auth] The ADMIN_PASSWORD in .env is weak (${passwordProblem(password, user)}) Log in and change it under My account.`);
  }
  return user;
}

// Some permissions follow the owner's choices in Settings.
const PERMISSIONS = {
  "team.manage": () => ["admin"],
  "settings.manage": () => ["admin"],
  "security.view": () => ["admin"],
  "records.editAll": () => ["admin", "operations", "manager"],
  "reports.team": () => ["admin", "operations", "manager"],
  "data.import": () => ["admin", "manager"],
  "data.export": () => (settings.get().exportRoles === "managers" ? ["admin", "manager"] : ["admin"]),
  "records.delete": () => (settings.get().deleteRoles === "owner" ? ["admin"] : ["admin", "operations", "manager"]),
};

function can(user, permission) {
  if (permission === "data.page") return can(user, "data.import") || can(user, "data.export");
  const roles = PERMISSIONS[permission];
  return Boolean(user && roles && roles().includes(user.role));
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

// ---------- sessions ----------
//
// The session cookie is signed (it can't be forged or edited) and expires
// after a working day. On top of that the server checks, on every request:
// the account is still active and not paused; its password, two-step
// verification or role hasn't been reset since (sessionVersion); the sign-in
// isn't older than 12 hours; and the person hasn't been idle longer than the
// owner's limit.

const MAX_SESSION_MS = 12 * 60 * 60 * 1000;
const CONFIRM_MS = 15 * 60 * 1000;

function signIn(req, user, { withCode = false } = {}) {
  const now = Date.now();
  req.session = {
    uid: user.id,
    sv: user.sessionVersion || 1,
    iat: now,
    seen: now,
    mfa: withCode,
    confirmedAt: now, // just proved who they are
    flash: req.session && req.session.flash,
  };
  db.users.update(user.id, { lastLoginAt: new Date(now).toISOString() });
}

function signOut(req) {
  req.session = null;
}

function loadUser(req, res, next) {
  const s = req.session || {};
  const uid = s.uid;
  if (uid) {
    const user = db.users.get(uid);
    const now = Date.now();
    const idleMs = (Number(settings.get().idleMinutes) || 60) * 60 * 1000;
    const valid =
      user &&
      user.active &&
      !user.pausedAt &&
      (user.sessionVersion || 1) === s.sv &&
      s.iat && now - s.iat < MAX_SESSION_MS &&
      // Someone who has two-step verification must have used it this session.
      (!has2fa(user) || s.mfa);
    if (valid && now - (s.seen || 0) > idleMs) {
      audit.log(req, "session.expired", null, `No activity for ${Math.round((now - s.seen) / 60000)} minutes`, { as: user });
      req.session = { flash: { type: "info", text: "You were signed out after a period without activity. Sign in again to continue." } };
    } else if (valid) {
      req.user = user;
      if (now - (s.seen || 0) > 60 * 1000) req.session.seen = now; // refresh at most once a minute
      req.needsPasswordChange = Boolean(user.mustChangePassword);
      req.needs2faSetup = settings.get().require2fa && !has2fa(user);
    } else {
      req.session = null;
    }
  }
  res.locals.currentUser = req.user || null;
  next();
}

// Pages anyone signed in may use before finishing two-step setup.
const SETUP_PATHS = ["/account/two-step"];
// Someone given a temporary password replaces it here before anything else.
const PASSWORD_PATH = "/account/password";

function requireLogin(req, res, next) {
  if (!req.user) {
    const back = req.method === "GET" ? `?next=${encodeURIComponent(req.originalUrl)}` : "";
    return res.redirect(`/login${back}`);
  }
  const fullPath = (req.baseUrl || "") + req.path;
  if (req.needsPasswordChange) {
    return fullPath === PASSWORD_PATH ? next() : res.redirect(PASSWORD_PATH);
  }
  if (req.needs2faSetup && !SETUP_PATHS.some((p) => fullPath.startsWith(p))) {
    return res.redirect("/account/two-step/setup");
  }
  next();
}

function requirePermission(permission) {
  return (req, res, next) => {
    if (can(req.user, permission)) return next();
    res.status(403).render("error", {
      title: "Not allowed",
      message: "Your role doesn't have access to this page. Ask the owner if you need it.",
    });
  };
}

// Sensitive owner actions (security settings, team changes, downloads) need
// the person to have proved who they are within the last 15 minutes: a
// laptop left signed in can't be used to change them.
function recentlyConfirmed(req) {
  return Boolean(req.session && req.session.confirmedAt && Date.now() - req.session.confirmedAt < CONFIRM_MS);
}

function requireRecentAuth(req, res, next) {
  if (recentlyConfirmed(req)) return next();
  if (req.method === "GET") return res.redirect(`/confirm?next=${encodeURIComponent(req.originalUrl)}`);
  req.flash("info", "For your security, confirm it's you, then make the change again.");
  const back = String(req.get("referer") || "");
  let path = "/";
  try {
    const u = new URL(back);
    if (u.host === req.get("host")) path = u.pathname + u.search;
  } catch {
    // no usable referer
  }
  res.redirect(`/confirm?next=${encodeURIComponent(path)}`);
}

module.exports = {
  hashPassword,
  verifyPassword,
  passwordProblem,
  has2fa,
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
  recentlyConfirmed,
  requireRecentAuth,
};
