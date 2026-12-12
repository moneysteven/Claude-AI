const express = require("express");
const auth = require("../lib/auth");
const db = require("../lib/db");
const view = require("../lib/view");
const totp = require("../lib/totp");
const audit = require("../lib/audit");
const settings = require("../lib/settings");
const config = require("../lib/config");
const { str } = require("../lib/models");

const router = express.Router();

const PENDING_MS = 5 * 60 * 1000; // time allowed to enter the code after the password
const CODE_TRIES = 5; // wrong codes before starting over

function safeNext(value) {
  const v = String(value || "");
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/";
}

function renderLogin(res, status, opts) {
  res.status(status).render("login", {
    title: "Sign in",
    step: "password",
    error: null,
    email: "",
    next: "/",
    recovery: false,
    noUsers: db.users.all().length === 0,
    ...opts,
  });
}

// ---------- step 1: email and password ----------

router.get("/login", (req, res) => {
  if (req.user) return res.redirect("/");
  renderLogin(res, 200, { next: safeNext(req.query.next) });
});

router.post("/login", (req, res) => {
  const email = str(req.body.email, 200);
  const next = safeNext(req.body.next);
  const fail = (error) => renderLogin(res, 401, { error, email, next });

  if (auth.isThrottled(req, email)) {
    audit.log(req, "login.blocked", null, `Too many attempts for ${email}`, { as: auth.findUserByEmail(email) });
    return fail("Too many attempts. Wait 15 minutes and try again.");
  }
  const user = auth.authenticate(email, String(req.body.password || ""));
  if (!user) {
    auth.recordFailure(req, email);
    audit.log(req, "login.failed", null, `Wrong email or password for ${email || "(blank)"}`, { as: auth.findUserByEmail(email) });
    return fail("That email and password don't match an active account.");
  }
  if (!user.active) return fail("This account has been deactivated. Ask the owner if you need access again.");
  if (user.pausedAt) {
    audit.log(req, "login.blocked", null, "Account is paused", { as: user });
    return fail("This account is paused for security. Ask the owner to unpause it.");
  }

  if (auth.has2fa(user)) {
    // The password is right; the code comes next. Nothing is accessible yet.
    req.session = { pending: { uid: user.id, sv: user.sessionVersion || 1, at: Date.now(), tries: 0, next } };
    return res.redirect("/login/code");
  }
  auth.clearFailures(req, email);
  auth.signIn(req, user);
  audit.log(req, "login.ok", null, settings.get().require2fa ? "Password only, then sent to set up two-step verification" : "Password only", { as: user });
  res.redirect(next);
});

// ---------- step 2: the 6-digit code (or a recovery code) ----------

function pendingUser(req) {
  const p = req.session && req.session.pending;
  if (!p || Date.now() - p.at > PENDING_MS) return null;
  const user = db.users.get(p.uid);
  if (!user || !user.active || user.pausedAt || (user.sessionVersion || 1) !== p.sv || !auth.has2fa(user)) return null;
  return { user, pending: p };
}

router.get("/login/code", (req, res) => {
  const found = pendingUser(req);
  if (!found) {
    req.session = null;
    return res.redirect("/login");
  }
  renderLogin(res, 200, { step: "code", email: found.user.email, recovery: req.query.recovery === "1" });
});

router.post("/login/code", (req, res) => {
  const found = pendingUser(req);
  if (!found) {
    req.session = { flash: { type: "info", text: "That took too long. Enter your password again." } };
    return res.redirect("/login");
  }
  const { user, pending } = found;
  const useRecovery = req.body.mode === "recovery";
  const fail = (error) => renderLogin(res, 401, { step: "code", email: user.email, recovery: useRecovery, error });

  if (auth.isThrottled(req, user.email)) {
    req.session = null;
    audit.log(req, "login.blocked", null, "Too many wrong codes", { as: user });
    return renderLogin(res, 429, { error: "Too many attempts. Wait 15 minutes and try again.", email: user.email });
  }

  const tf = user.twoFactor;
  let ok = false;
  let notice = null;
  if (useRecovery) {
    const i = totp.matchRecovery(tf.recovery, req.body.code);
    if (i >= 0) {
      const recovery = tf.recovery.map((r, j) => (j === i ? { ...r, usedAt: new Date().toISOString() } : r));
      db.users.update(user.id, { twoFactor: { ...tf, recovery } });
      ok = true;
      const left = recovery.filter((r) => !r.usedAt).length;
      notice = {
        type: left <= 3 ? "error" : "info",
        text: `You signed in with a recovery code; ${left} left. If you've lost your phone, set up two-step verification again under My account.`,
      };
    }
  } else {
    const step = totp.verify(tf.secret, req.body.code, tf.lastStep);
    if (step !== null) {
      db.users.update(user.id, { twoFactor: { ...tf, lastStep: step } });
      ok = true;
    }
  }

  if (!ok) {
    auth.recordFailure(req, user.email);
    audit.log(req, "login.code_failed", null, useRecovery ? "Wrong recovery code" : "Wrong authenticator code", { as: user });
    pending.tries = (pending.tries || 0) + 1;
    if (pending.tries >= CODE_TRIES) {
      req.session = { flash: { type: "error", text: "Too many wrong codes. Enter your password again." } };
      return res.redirect("/login");
    }
    req.session.pending = pending;
    return fail(
      useRecovery
        ? "That recovery code isn't right or was already used."
        : "That code isn't right. Check the app shows Sealand Foods CRM and type the code it shows now."
    );
  }

  auth.clearFailures(req, user.email);
  auth.signIn(req, db.users.get(user.id), { withCode: true });
  if (notice) req.session.flash = notice;
  audit.log(req, useRecovery ? "login.recovery_code" : "login.ok", null, useRecovery ? "Password and a recovery code" : "Password and authenticator code", { as: user });
  res.redirect(safeNext(pending.next));
});

router.post("/logout", (req, res) => {
  if (req.user) audit.log(req, "logout");
  auth.signOut(req);
  res.redirect("/login");
});

// ---------- confirm it's you (before sensitive owner actions) ----------

router.get("/confirm", auth.requireLogin, view.locals, (req, res) => {
  const next = safeNext(req.query.next);
  if (auth.recentlyConfirmed(req)) return res.redirect(next);
  res.render("confirm", { title: "Confirm it's you", next, error: null, withCode: auth.has2fa(req.user) });
});

router.post("/confirm", auth.requireLogin, view.locals, (req, res) => {
  const next = safeNext(req.body.next);
  const user = req.user;
  const withCode = auth.has2fa(user);
  const fail = (error) => res.status(401).render("confirm", { title: "Confirm it's you", next, error, withCode });
  if (auth.isThrottled(req, user.email)) return fail("Too many attempts. Wait 15 minutes and try again.");

  let ok = false;
  if (withCode) {
    const step = totp.verify(user.twoFactor.secret, req.body.code, user.twoFactor.lastStep);
    if (step !== null) {
      db.users.update(user.id, { twoFactor: { ...user.twoFactor, lastStep: step } });
      ok = true;
    }
  } else {
    ok = auth.verifyPassword(String(req.body.password || ""), user.passwordHash);
  }
  if (!ok) {
    auth.recordFailure(req, user.email);
    audit.log(req, "login.code_failed", null, "Failed to confirm identity before a sensitive change");
    return fail(withCode ? "That code isn't right. Type the code your authenticator app shows now." : "That password isn't right.");
  }
  auth.clearFailures(req, user.email);
  req.session.confirmedAt = Date.now();
  res.redirect(next);
});

// ---------- My account ----------

router.use("/account", auth.requireLogin, view.locals);

function accountPage(req, res, status, error) {
  const user = req.user;
  res.status(status).render("account", {
    title: "My account",
    error,
    twoFactorOn: auth.has2fa(user),
    twoFactorSince: auth.has2fa(user) ? user.twoFactor.enabledAt : "",
    required: settings.get().require2fa,
    recoveryLeft: auth.has2fa(user) ? user.twoFactor.recovery.filter((r) => !r.usedAt).length : 0,
    signins: audit.read({ days: 30, userId: user.id, group: "signin", limit: 12 }),
    auditMeta: audit.meta,
  });
}

router.get("/account", (req, res) => accountPage(req, res, 200, null));

// First sign-in with a temporary password the owner set: choose your own.
function passwordPage(req, res, status, error) {
  res.status(status).render("twostep/password", { title: "Choose your password", error });
}

router.get("/account/password", (req, res) => {
  if (!req.user.mustChangePassword) return res.redirect("/account");
  passwordPage(req, res, 200, null);
});

router.post("/account/password", (req, res) => {
  const user = req.user;
  if (!user.mustChangePassword) return res.redirect("/account");
  const password = String(req.body.newPassword || "");
  if (auth.verifyPassword(password, user.passwordHash)) return passwordPage(req, res, 400, "Choose a new password, not the temporary one you were given.");
  const problem = auth.passwordProblem(password, user);
  if (problem) return passwordPage(req, res, 400, problem);
  if (password !== String(req.body.confirmPassword || "")) return passwordPage(req, res, 400, "The two passwords don't match.");
  const sessionVersion = (user.sessionVersion || 1) + 1;
  db.users.update(user.id, { passwordHash: auth.hashPassword(password), mustChangePassword: false, sessionVersion });
  req.session.sv = sessionVersion; // anyone else who signed in with the temporary password is signed out
  audit.log(req, "password.changed", null, "Replaced the temporary password");
  req.flash("success", "Your password is saved.");
  res.redirect("/");
});

router.post("/account", (req, res) => {
  const user = req.user;
  const name = str(req.body.name, 120);
  const phone = str(req.body.phone, 50);
  const newPassword = String(req.body.newPassword || "");
  if (!name) return accountPage(req, res, 400, "Your name can't be empty.");
  const changes = { name, phone };

  if (newPassword) {
    if (auth.isThrottled(req, user.email)) return accountPage(req, res, 429, "Too many attempts. Wait 15 minutes and try again.");
    if (!auth.verifyPassword(String(req.body.currentPassword || ""), user.passwordHash)) {
      auth.recordFailure(req, user.email);
      return accountPage(req, res, 400, "Your current password isn't right, so the password wasn't changed.");
    }
    const problem = auth.passwordProblem(newPassword, user);
    if (problem) return accountPage(req, res, 400, problem);
    if (newPassword !== String(req.body.confirmPassword || "")) return accountPage(req, res, 400, "The two new passwords don't match.");
    changes.passwordHash = auth.hashPassword(newPassword);
    changes.sessionVersion = (user.sessionVersion || 1) + 1;
  }

  db.users.update(user.id, changes);
  if (changes.sessionVersion) {
    req.session.sv = changes.sessionVersion; // stay signed in here, sign out everywhere else
    audit.log(req, "password.changed", null, "Other devices were signed out");
  }
  req.flash("success", newPassword ? "Details and password updated. Any other devices were signed out." : "Details updated.");
  res.redirect("/account");
});

// ---------- two-step verification setup ----------

const ISSUER = `${config.COMPANY_NAME.split(" International")[0]} CRM`;

async function setupPage(req, res, status, error) {
  if (!req.session.setupSecret) req.session.setupSecret = totp.generateSecret();
  const secret = req.session.setupSecret;
  res.status(status).render("twostep/setup", {
    title: "Set up two-step verification",
    qr: await totp.qrSvg(totp.otpauthUrl(secret, req.user.email, ISSUER)),
    secretGrouped: totp.groupSecret(secret),
    issuer: ISSUER,
    error,
    forced: Boolean(req.needs2faSetup),
    replacing: auth.has2fa(req.user),
  });
}

// Moving to a new phone replaces the current app: that needs a fresh confirmation.
function confirmIfReplacing(req, res, next) {
  if (auth.has2fa(req.user) && !auth.recentlyConfirmed(req)) {
    return res.redirect(`/confirm?next=${encodeURIComponent("/account/two-step/setup")}`);
  }
  next();
}

router.get("/account/two-step/setup", confirmIfReplacing, (req, res, next) => {
  setupPage(req, res, 200, null).catch(next);
});

router.post("/account/two-step/setup", confirmIfReplacing, async (req, res, next) => {
  try {
    const secret = req.session.setupSecret;
    if (!secret) return res.redirect("/account/two-step/setup");
    const step = totp.verify(secret, req.body.code);
    if (step === null) {
      return setupPage(req, res, 400, "That code didn't match. Make sure you scanned the code on this page, then type the 6 digits the app shows now.");
    }
    const { codes, stored } = totp.newRecoveryCodes();
    const replacing = auth.has2fa(req.user);
    const sessionVersion = (req.user.sessionVersion || 1) + 1;
    db.users.update(req.user.id, {
      twoFactor: { secret, enabledAt: new Date().toISOString(), lastStep: step, recovery: stored },
      sessionVersion,
    });
    delete req.session.setupSecret;
    req.session.sv = sessionVersion; // other devices must sign in again
    req.session.mfa = true;
    req.session.confirmedAt = Date.now();
    req.user = db.users.get(req.user.id);
    res.locals.currentUser = req.user;
    audit.log(req, "2fa.enabled", null, replacing ? "Moved to a new authenticator app" : "");
    res.render("twostep/recovery", { title: "Save your recovery codes", codes, justEnabled: true });
  } catch (err) {
    next(err);
  }
});

router.post("/account/two-step/recovery", auth.requireRecentAuth, (req, res) => {
  if (!auth.has2fa(req.user)) return res.redirect("/account");
  const { codes, stored } = totp.newRecoveryCodes();
  db.users.update(req.user.id, { twoFactor: { ...req.user.twoFactor, recovery: stored } });
  audit.log(req, "2fa.recovery_regenerated", null, "The old recovery codes no longer work");
  res.render("twostep/recovery", { title: "Your new recovery codes", codes, justEnabled: false });
});

router.post("/account/two-step/disable", auth.requireRecentAuth, (req, res) => {
  if (settings.get().require2fa) {
    req.flash("error", "The owner requires two-step verification for everyone, so it can't be turned off.");
    return res.redirect("/account");
  }
  const sessionVersion = (req.user.sessionVersion || 1) + 1;
  db.users.update(req.user.id, { twoFactor: null, sessionVersion });
  req.session.sv = sessionVersion;
  req.session.mfa = false;
  audit.log(req, "2fa.disabled");
  req.flash("success", "Two-step verification is off. Your account is protected by your password only.");
  res.redirect("/account");
});

module.exports = router;
