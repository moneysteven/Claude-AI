// The owner's security overview: alerts, who has two-step verification,
// and the full security log with filters.

const express = require("express");
const auth = require("../lib/auth");
const db = require("../lib/db");
const audit = require("../lib/audit");
const settings = require("../lib/settings");

const router = express.Router();
router.use(auth.requirePermission("security.view"), (req, res, next) => {
  res.locals.nav = "security";
  next();
});

const SHOW = [100, 500, 2000];

const PERIODS = [
  { key: "1", label: "Last 24 hours" },
  { key: "7", label: "Last 7 days" },
  { key: "30", label: "Last 30 days" },
  { key: "90", label: "Last 90 days" },
];

router.get("/", (req, res) => {
  const f = {
    days: PERIODS.some((p) => p.key === req.query.days) ? req.query.days : "7",
    user: db.users.get(req.query.user) ? req.query.user : "",
    // "" (the default) leaves out the many "opened a client record" lines;
    // "all" includes them.
    group: req.query.group === "all" || audit.GROUPS.some((g) => g.key === req.query.group) ? req.query.group : "",
  };
  const show = SHOW.includes(Number(req.query.show)) ? Number(req.query.show) : SHOW[0];
  const entries = audit
    .read({ days: Number(f.days), userId: f.user, group: f.group === "all" ? "" : f.group, limit: 100000 })
    .filter((e) => f.group || audit.meta(e.action).group !== "views");
  const week = audit.read({ days: 7, limit: 100000 });
  const count = (fn) => week.filter(fn).length;

  const users = db.users.all().slice().sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  // Records opened per person in the last 7 days, to spot unusual browsing.
  const views = new Map();
  for (const e of week) if (e.action === "record.viewed") views.set(e.userId, (views.get(e.userId) || 0) + 1);

  res.render("security/index", {
    title: "Security",
    f,
    periods: PERIODS,
    groups: audit.GROUPS,
    entries: entries.slice(0, show),
    totalEntries: entries.length,
    moreLink: entries.length > show && show < SHOW[SHOW.length - 1] ? SHOW[SHOW.indexOf(show) + 1] : null,
    alerts: week.filter((e) => e.action === "alert.bulk_views"),
    summary: {
      failed: count((e) => ["login.failed", "login.code_failed", "login.blocked"].includes(e.action)),
      exports: count((e) => e.action === "data.export"),
      signins: count((e) => e.action === "login.ok" || e.action === "login.recovery_code"),
    },
    users,
    views,
    has2fa: auth.has2fa,
    s: settings.get(),
    auditMeta: audit.meta,
  });
});

module.exports = router;
