const express = require("express");
const db = require("../lib/db");
const auth = require("../lib/auth");
const config = require("../lib/config");
const csv = require("../lib/csv");
const metrics = require("../lib/metrics");
const models = require("../lib/models");
const quickbooks = require("../lib/quickbooks");
const time = require("../lib/time");

const router = express.Router();
router.use(auth.requirePermission("data.importExport"), (req, res, next) => {
  res.locals.nav = "data";
  next();
});

function batches() {
  const map = new Map();
  for (const s of db.sales.all()) {
    if (!s.importBatch) continue;
    const b = map.get(s.importBatch) || { id: s.importBatch, count: 0, total: 0, at: s.createdAt, by: s.createdBy, from: s.date, to: s.date };
    b.count++;
    b.total += s.amount;
    if (s.date < b.from) b.from = s.date;
    if (s.date > b.to) b.to = s.date;
    map.set(s.importBatch, b);
  }
  return [...map.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 10);
}

router.get("/", (req, res) => {
  res.render("data/index", {
    title: "QuickBooks & data",
    users: models.activeUsers(),
    batches: batches(),
    counts: {
      customers: db.customers.all().length,
      notInQuickBooks: db.customers.all().filter((c) => !c.quickbooksName).length,
      sales: db.sales.all().length,
    },
  });
});

router.post("/import/customers", (req, res) => {
  const text = String(req.body.csvText || "");
  if (!text.trim()) {
    req.flash("error", "Choose the CSV file exported from QuickBooks first.");
    return res.redirect("/data");
  }
  const result = quickbooks.importCustomers(text, req.user, { ownerId: req.body.ownerId });
  res.render("data/result", { title: "Customer import", kind: "customers", result });
});

router.post("/import/sales", (req, res) => {
  const text = String(req.body.csvText || "");
  if (!text.trim()) {
    req.flash("error", "Choose the CSV file exported from QuickBooks first.");
    return res.redirect("/data");
  }
  const result = quickbooks.importSales(text, req.user, {
    dateFormat: req.body.dateFormat,
    createMissing: req.body.createMissing === "1",
  });
  res.render("data/result", { title: "Sales import", kind: "sales", result });
});

router.post("/imports/:batch/delete", (req, res) => {
  const n = db.sales.removeWhere((s) => s.importBatch === req.params.batch);
  req.flash("success", `Removed ${n} imported sales. You can import the file again.`);
  res.redirect("/data");
});

function send(res, filename, body) {
  res.set({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
  });
  res.send(`﻿${body}`); // BOM so Excel reads accents correctly
}

const stamp = () => time.today();

router.get("/export/customers-quickbooks.csv", (req, res) => {
  const list = db.customers.all().filter((c) => req.query.onlyNew !== "1" || !c.quickbooksName);
  send(res, `sealand-customers-for-quickbooks-${stamp()}.csv`, quickbooks.customersCsvForQuickBooks(list));
});

router.get("/export/customers.csv", (req, res) => {
  const stats = metrics.customerStats();
  const header = ["ID", "Name", "Contact", "Contact title", "Email", "Phone", "Other phone", "Address", "City", "Country", "Segment", "Interests", "Tags", "Account rep", "QuickBooks name", "Status", "Last purchase", "Purchases", "Invoiced revenue", "Won deals value", "Created"];
  const rows = db.customers.all().map((c) => {
    const st = stats.get(c.id);
    return [c.id, c.name, c.contactName, c.contactTitle, c.email, c.phone, c.altPhone, c.address, c.city, c.country, c.segment, (c.interests || []).join("; "), (c.tags || []).join("; "), models.userName(c.ownerId), c.quickbooksName, metrics.retentionMeta(st.status).label, st.lastPurchase, st.purchaseCount, st.revenue, st.wonValue, time.localDate(c.createdAt)];
  });
  send(res, `sealand-customers-${stamp()}.csv`, csv.stringify(header, rows));
});

router.get("/export/leads.csv", (req, res) => {
  const header = ["ID", "Name", "Contact", "Email", "Phone", "City", "Segment", "Interests", "Source", "Status", "Est. monthly value", "Owner", "Created", "Converted"];
  const rows = db.leads.all().map((l) => [l.id, l.name, l.contactName, l.email, l.phone, l.city, l.segment, (l.interests || []).join("; "), l.source, config.label(config.LEAD_STATUSES, l.status), l.estimatedValue, models.userName(l.ownerId), time.localDate(l.createdAt), l.convertedAt ? time.localDate(l.convertedAt) : ""]);
  send(res, `sealand-leads-${stamp()}.csv`, csv.stringify(header, rows));
});

router.get("/export/deals.csv", (req, res) => {
  const header = ["ID", "Deal", "Customer", "Lead", "Value", "Stage", "Type", "Expected close", "Closed", "Lost reason", "Owner", "Created"];
  const rows = db.deals.all().map((d) => {
    const c = db.customers.get(d.customerId);
    const l = db.leads.get(d.leadId);
    return [d.id, d.title, c ? c.name : "", l ? l.name : "", d.value, config.stage(d.stage).label, d.dealType, d.expectedClose, d.closedAt ? time.localDate(d.closedAt) : "", d.lostReason, models.userName(d.ownerId), time.localDate(d.createdAt)];
  });
  send(res, `sealand-deals-${stamp()}.csv`, csv.stringify(header, rows));
});

router.get("/export/activities.csv", (req, res) => {
  const header = ["When", "Type", "Direction", "Summary", "Logged by", "Customer", "Lead", "Deal"];
  const rows = db.activities
    .all()
    .slice()
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .map((a) => [time.fmtDateTime(a.occurredAt), a.type === "system" ? "Update" : config.label(config.ACTIVITY_TYPES, a.type), a.direction, a.summary, models.userName(a.userId), (db.customers.get(a.customerId) || {}).name || "", (db.leads.get(a.leadId) || {}).name || "", (db.deals.get(a.dealId) || {}).title || ""]);
  send(res, `sealand-communication-history-${stamp()}.csv`, csv.stringify(header, rows));
});

module.exports = router;
