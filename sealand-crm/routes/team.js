const express = require("express");
const db = require("../lib/db");
const auth = require("../lib/auth");
const config = require("../lib/config");
const metrics = require("../lib/metrics");
const models = require("../lib/models");
const time = require("../lib/time");
const audit = require("../lib/audit");
const settings = require("../lib/settings");

const router = express.Router();
router.use((req, res, next) => {
  res.locals.nav = "team";
  next();
});

function load(req, res, next) {
  const member = db.users.get(req.params.id);
  if (!member) return next("route");
  req.member = member;
  next();
}

// Changing the team is owner-only and needs a recent "confirm it's you".
const manage = [auth.requirePermission("team.manage"), auth.requireRecentAuth];

function activeAdmins(exceptId) {
  return db.users.all().filter((u) => u.active && u.role === "admin" && u.id !== exceptId).length;
}

router.get("/", (req, res) => {
  const month = time.resolvePeriod("this-month");
  const report = metrics.salesReport({ from: month.from, to: month.to });
  const byId = new Map(report.rows.map((r) => [r.id, r]));
  const ref = time.today();
  const showInactive = req.query.inactive === "1";
  const members = db.users
    .all()
    .filter((u) => showInactive || u.active)
    .slice()
    .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name))
    .map((u) => ({
      user: u,
      perf: byId.get(u.id) || null,
      accounts: db.customers.all().filter((c) => c.ownerId === u.id).length,
      overdue: db.tasks.all().filter((t) => !t.done && t.assignedTo === u.id && t.dueDate < ref).length,
    }));
  res.render("team/index", {
    title: "Team",
    members,
    showInactive,
    inactiveCount: db.users.all().filter((u) => !u.active).length,
    seeStats: auth.can(req.user, "reports.team"),
  });
});

router.get("/new", manage, (req, res) => {
  res.render("team/form", { title: "Add team member", member: { role: "rep", active: true, monthlyTarget: 0 }, error: null });
});

function memberFields(body) {
  return {
    name: models.str(body.name, 120),
    email: auth.normalizeEmail(body.email),
    phone: models.str(body.phone, 50),
    title: models.str(body.title, 100),
    role: models.oneOf(body.role, config.ROLES, "rep"),
    monthlyTarget: Math.max(0, models.money(body.monthlyTarget)),
    hireDate: models.day(body.hireDate),
  };
}

function validateMember(fields, password, existingId) {
  if (!fields.name) return "Enter their name.";
  if (!models.emailLike(fields.email)) return "Enter a valid email address: it's what they sign in with.";
  const other = auth.findUserByEmail(fields.email);
  if (other && other.id !== existingId) return "Someone on the team already uses that email.";
  if (!existingId || password) return auth.passwordProblem(password, fields);
  return null;
}

router.post("/", manage, (req, res) => {
  const fields = memberFields(req.body);
  const password = String(req.body.password || "");
  const error = validateMember(fields, password);
  if (error) return res.status(400).render("team/form", { title: "Add team member", member: { ...fields, active: true }, error });
  const mustChangePassword = req.body.mustChangePassword === "1";
  const member = db.users.insert({ ...fields, active: true, passwordHash: auth.hashPassword(password), sessionVersion: 1, mustChangePassword });
  audit.log(req, "user.created", { kind: "user", id: member.id, label: member.name }, `Role: ${config.label(config.ROLES, member.role)}`);
  req.flash("success", `${member.name} can now sign in with ${member.email} and the password you set.${mustChangePassword ? " They'll choose their own password the first time." : ""}${settings.get().require2fa ? " They'll set up two-step verification the first time." : ""}`);
  res.redirect(`/team/${member.id}`);
});

router.get("/:id", load, (req, res) => {
  if (req.member.id !== req.user.id && !auth.can(req.user, "reports.team")) {
    return res.status(403).render("error", { title: "Not allowed", message: "You can see your own profile and performance, but not other people's." });
  }
  const m = req.member;
  const month = time.resolvePeriod("this-month");
  const year = time.resolvePeriod("this-year");
  const stats = metrics.customerStats();
  const accounts = db.customers.all().filter((c) => c.ownerId === m.id).map((c) => ({ customer: c, stats: stats.get(c.id) }));
  res.render("team/show", {
    title: m.name,
    member: m,
    monthPerf: metrics.salesReport({ from: month.from, to: month.to, repIds: [m.id] }).rows[0] || null,
    yearPerf: metrics.salesReport({ from: year.from, to: year.to, repIds: [m.id] }).rows[0] || null,
    accounts,
    watchList: accounts.filter((a) => a.stats.status === "at-risk" || a.stats.status === "lapsed" || a.stats.overdueReorder).sort((a, b) => b.stats.revenue - a.stats.revenue).slice(0, 10),
    openDeals: db.deals.filter((d) => d.ownerId === m.id && config.stage(d.stage).open).sort((a, b) => (a.expectedClose || "9999").localeCompare(b.expectedClose || "9999")),
    recent: db.activities.filter((a) => a.userId === m.id && !a.system).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, 15),
    others: models.activeUsers().filter((u) => u.id !== m.id),
  });
});

router.get("/:id/edit", manage, load, (req, res) => {
  res.render("team/form", { title: `Edit ${req.member.name}`, member: req.member, error: null });
});

router.post("/:id", manage, load, (req, res) => {
  const m = req.member;
  const fields = memberFields(req.body);
  const password = String(req.body.password || "");
  const active = req.body.active === "1";
  let error = validateMember(fields, password, m.id);
  if (!error && m.role === "admin" && m.active && (fields.role !== "admin" || !active) && activeAdmins(m.id) === 0) {
    error = "This is the only active owner. Make someone else an owner first.";
  }
  if (error) return res.status(400).render("team/form", { title: `Edit ${m.name}`, member: { ...m, ...fields, active }, error });

  const changes = { ...fields, active };
  if (password || !active) changes.sessionVersion = (m.sessionVersion || 1) + 1; // signs them out everywhere
  if (password) changes.passwordHash = auth.hashPassword(password);
  if (password) changes.mustChangePassword = req.body.mustChangePassword === "1";
  db.users.update(m.id, changes);
  if (m.id === req.user.id && changes.sessionVersion && active) req.session.sv = changes.sessionVersion;
  const target = { kind: "user", id: m.id, label: m.name };
  const what = [];
  if (fields.role !== m.role) what.push(`role ${config.label(config.ROLES, m.role)} → ${config.label(config.ROLES, fields.role)}`);
  if (fields.email !== m.email) what.push(`sign-in email changed`);
  if (password) what.push("password reset; signed out everywhere");
  if (fields.monthlyTarget !== m.monthlyTarget) what.push("target changed");
  if (!active && m.active) audit.log(req, "user.deactivated", target, "Signed out everywhere");
  else if (active && !m.active) audit.log(req, "user.reactivated", target);
  if (what.length) audit.log(req, "user.updated", target, what.join("; "));
  req.flash("success", !active && m.active ? `${m.name} is deactivated and signed out. Hand their work to someone below.` : "Saved.");
  res.redirect(`/team/${m.id}`);
});

router.post("/:id/reassign", manage, load, (req, res) => {
  const to = db.users.get(req.body.toUserId);
  if (!to || !to.active || to.id === req.member.id) {
    req.flash("error", "Choose an active team member to hand the work to.");
    return res.redirect(`/team/${req.member.id}`);
  }
  const n = models.reassignWork(req.member.id, to.id);
  audit.log(req, "user.reassigned", { kind: "user", id: req.member.id, label: req.member.name }, `To ${to.name}: ${n.customers} accounts, ${n.leads} leads, ${n.deals} deals, ${n.tasks} follow-ups`);
  req.flash("success", `Moved to ${to.name}: ${n.customers} accounts, ${n.leads} leads, ${n.deals} open deals, ${n.tasks} follow-ups.`);
  res.redirect(`/team/${req.member.id}`);
});

// ---------- security actions on one person ----------

function notSelf(req, res, next) {
  if (req.member.id !== req.user.id) return next();
  req.flash("error", "Use My account for your own sign-in settings.");
  res.redirect(`/team/${req.member.id}`);
}

// Lost phone: they set up two-step verification again at their next sign-in.
router.post("/:id/reset-2fa", manage, load, notSelf, (req, res) => {
  const m = req.member;
  db.users.update(m.id, { twoFactor: null, sessionVersion: (m.sessionVersion || 1) + 1 });
  audit.log(req, "2fa.reset", { kind: "user", id: m.id, label: m.name }, "Signed out everywhere; must set it up again at next sign-in");
  req.flash("success", `${m.name}'s two-step verification was reset and they were signed out. They'll scan a new code the next time they sign in.`);
  res.redirect(`/team/${m.id}`);
});

router.post("/:id/sign-out", manage, load, notSelf, (req, res) => {
  const m = req.member;
  db.users.update(m.id, { sessionVersion: (m.sessionVersion || 1) + 1 });
  audit.log(req, "user.signed_out", { kind: "user", id: m.id, label: m.name });
  req.flash("success", `${m.name} was signed out on every device.`);
  res.redirect(`/team/${m.id}`);
});

// Pausing locks someone out at once without deactivating them, e.g. while
// an alert is checked.
router.post("/:id/pause", manage, load, notSelf, (req, res) => {
  const m = req.member;
  if (m.role === "admin" && activeAdmins(m.id) === 0) {
    req.flash("error", "This is the only active owner, so they can't be paused.");
    return res.redirect(`/team/${m.id}`);
  }
  db.users.update(m.id, { pausedAt: new Date().toISOString(), pausedReason: "Paused by " + req.user.name, sessionVersion: (m.sessionVersion || 1) + 1 });
  audit.log(req, "user.paused", { kind: "user", id: m.id, label: m.name }, "Paused by an owner");
  req.flash("success", `${m.name} is paused and signed out. Unpause them here when you're ready.`);
  res.redirect(`/team/${m.id}`);
});

router.post("/:id/unpause", manage, load, (req, res) => {
  const m = req.member;
  db.users.update(m.id, { pausedAt: "", pausedReason: "" });
  audit.log(req, "user.unpaused", { kind: "user", id: m.id, label: m.name });
  req.flash("success", `${m.name} can sign in again.`);
  res.redirect(`/team/${m.id}`);
});

module.exports = router;
