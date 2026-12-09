const express = require("express");
const db = require("../lib/db");
const auth = require("../lib/auth");
const config = require("../lib/config");
const metrics = require("../lib/metrics");
const models = require("../lib/models");
const time = require("../lib/time");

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

const manage = auth.requirePermission("team.manage");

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
  if (!existingId && password.length < 8) return "Set a starting password of at least 8 characters.";
  if (existingId && password && password.length < 8) return "A new password needs at least 8 characters.";
  return null;
}

router.post("/", manage, (req, res) => {
  const fields = memberFields(req.body);
  const password = String(req.body.password || "");
  const error = validateMember(fields, password);
  if (error) return res.status(400).render("team/form", { title: "Add team member", member: { ...fields, active: true }, error });
  const member = db.users.insert({ ...fields, active: true, passwordHash: auth.hashPassword(password), sessionVersion: 1 });
  req.flash("success", `${member.name} can now sign in with ${member.email} and the password you set.`);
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
    error = "This is the only active administrator. Make someone else an administrator first.";
  }
  if (error) return res.status(400).render("team/form", { title: `Edit ${m.name}`, member: { ...m, ...fields, active }, error });

  const changes = { ...fields, active };
  if (password || !active) changes.sessionVersion = (m.sessionVersion || 1) + 1; // signs them out everywhere
  if (password) changes.passwordHash = auth.hashPassword(password);
  db.users.update(m.id, changes);
  if (m.id === req.user.id && changes.sessionVersion && active) req.session.sv = changes.sessionVersion;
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
  req.flash("success", `Moved to ${to.name}: ${n.customers} accounts, ${n.leads} leads, ${n.deals} open deals, ${n.tasks} follow-ups.`);
  res.redirect(`/team/${req.member.id}`);
});

module.exports = router;
