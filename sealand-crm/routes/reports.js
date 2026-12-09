const express = require("express");
const access = require("../lib/access");
const db = require("../lib/db");
const auth = require("../lib/auth");
const config = require("../lib/config");
const metrics = require("../lib/metrics");
const models = require("../lib/models");
const time = require("../lib/time");
const charts = require("../lib/charts");
const view = require("../lib/view");

const router = express.Router();
router.use((req, res, next) => {
  res.locals.nav = "reports";
  next();
});

// Chart colours: the brand blue for single-series charts; blue + orange
// (validated colour-blind-safe pair) for new vs returning customers.
const SERIES_1 = "#257de0";
const SERIES_2 = "#f47230";

router.get("/", (req, res) => res.redirect("/reports/sales"));

router.get("/sales", (req, res) => {
  const teamView = auth.can(req.user, "reports.team");
  const period = time.resolvePeriod(req.query.period, req.query.from, req.query.to);
  let rep = teamView ? String(req.query.rep || "") : req.user.id;
  if (rep && !db.users.get(rep)) rep = "";
  const report = metrics.salesReport({ from: period.from, to: period.to, repIds: rep ? [rep] : null });

  const wonChart = charts.columns({
    points: report.monthly.map((m) => ({ label: m.label, labelLong: m.labelLong, values: [m.won] })),
    series: [{ name: "Won deals", color: SERIES_1 }],
    format: view.moneyShort,
    ariaLabel: "Value of deals won per month, last 12 months",
    width: 520,
  });
  const hasSales = report.monthly.some((m) => m.sales !== 0) || db.sales.all().length > 0;
  const salesChart = hasSales
    ? charts.columns({
        points: report.monthly.map((m) => ({ label: m.label, labelLong: m.labelLong, values: [m.sales] })),
        series: [{ name: "Invoiced sales", color: SERIES_1 }],
        format: view.moneyShort,
        ariaLabel: "Invoiced sales per month, last 12 months",
        width: 520,
      })
    : null;

  res.render("reports/sales", {
    title: "Sales performance",
    report,
    period,
    rep,
    teamView,
    users: db.users.all().slice().sort((a, b) => a.name.localeCompare(b.name)),
    wonChart,
    salesChart,
    targetBasis: config.TARGET_BASIS,
  });
});

router.get("/retention", (req, res) => {
  const teamView = auth.can(req.user, "reports.team");
  const f = {
    owner: String(req.query.owner || ""),
    segment: config.SEGMENTS.includes(req.query.segment) ? req.query.segment : "",
  };
  // Reps limited to their own accounts only ever see those.
  const ownerId = access.restricted(req.user) || f.owner === "me" ? req.user.id : db.users.get(f.owner) ? f.owner : "";
  const report = metrics.retentionReport({ ownerId, segment: f.segment });
  const chart = charts.columns({
    points: report.months.map((m) => ({ label: m.label, labelLong: m.labelLong, values: [m.returning, m.new] })),
    series: [
      { name: "Returning customers", color: SERIES_1 },
      { name: "First-time customers", color: SERIES_2 },
    ],
    format: (n) => Math.round(n).toLocaleString("en-US"),
    ariaLabel: "Customers buying each month, returning and first-time, last 12 months",
    width: 1080,
    height: 260,
  });
  // Most recent conversation logged with each customer.
  const lastContact = new Map();
  for (const a of db.activities.all()) {
    if (a.system || !a.customerId) continue;
    const prev = lastContact.get(a.customerId);
    if (!prev || a.occurredAt > prev) lastContact.set(a.customerId, a.occurredAt);
  }
  res.render("reports/retention", {
    title: "Customer retention",
    report,
    lastContact,
    f,
    teamView,
    chart,
    users: models.activeUsers(),
    colors: { returning: SERIES_1, fresh: SERIES_2 },
  });
});

module.exports = router;
