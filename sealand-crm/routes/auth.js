const express = require("express");
const auth = require("../lib/auth");
const db = require("../lib/db");
const view = require("../lib/view");
const { str } = require("../lib/models");

const router = express.Router();

function safeNext(value) {
  const v = String(value || "");
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/";
}

router.get("/login", (req, res) => {
  if (req.user) return res.redirect("/");
  res.render("login", {
    title: "Sign in",
    error: null,
    email: "",
    next: safeNext(req.query.next),
    noUsers: db.users.all().length === 0,
  });
});

router.post("/login", (req, res) => {
  const email = str(req.body.email, 200);
  const next = safeNext(req.body.next);
  const fail = (error) =>
    res.status(401).render("login", { title: "Sign in", error, email, next, noUsers: db.users.all().length === 0 });

  if (auth.isThrottled(req, email)) return fail("Too many attempts. Wait 15 minutes and try again.");
  const user = auth.authenticate(email, String(req.body.password || ""));
  if (!user) {
    auth.recordFailure(req, email);
    return fail("That email and password don't match an active account.");
  }
  auth.clearFailures(req, email);
  auth.signIn(req, user);
  res.redirect(next);
});

router.post("/logout", (req, res) => {
  auth.signOut(req);
  res.redirect("/login");
});

// --- My account: anyone can update their own contact details and password.

router.get("/account", auth.requireLogin, view.locals, (req, res) => {
  res.render("account", { title: "My account", error: null });
});

router.post("/account", auth.requireLogin, view.locals, (req, res) => {
  const user = req.user;
  const name = str(req.body.name, 120);
  const phone = str(req.body.phone, 50);
  const newPassword = String(req.body.newPassword || "");
  const fail = (error) => res.status(400).render("account", { title: "My account", error });

  if (!name) return fail("Your name can't be empty.");
  const changes = { name, phone };

  if (newPassword) {
    if (!auth.verifyPassword(String(req.body.currentPassword || ""), user.passwordHash)) {
      return fail("Your current password isn't right, so the password wasn't changed.");
    }
    if (newPassword.length < 8) return fail("Choose a new password of at least 8 characters.");
    if (newPassword !== String(req.body.confirmPassword || "")) return fail("The two new passwords don't match.");
    changes.passwordHash = auth.hashPassword(newPassword);
    changes.sessionVersion = (user.sessionVersion || 1) + 1;
  }

  db.users.update(user.id, changes);
  if (changes.sessionVersion) req.session.sv = changes.sessionVersion; // stay signed in here, sign out elsewhere
  req.flash("success", newPassword ? "Details and password updated." : "Details updated.");
  res.redirect("/account");
});

module.exports = router;
