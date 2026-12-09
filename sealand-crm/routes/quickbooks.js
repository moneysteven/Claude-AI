// Connecting QuickBooks Online and looking after the automatic sync.
// Connecting and disconnecting are for owners only (with a fresh "confirm
// it's you"); owners and sales managers can sync, retry and approve.

const crypto = require("crypto");
const express = require("express");
const auth = require("../lib/auth");
const audit = require("../lib/audit");
const db = require("../lib/db");
const client = require("../lib/qbo/client");
const sync = require("../lib/qbo/sync");

const router = express.Router();
const owner = [auth.requirePermission("settings.manage"), auth.requireRecentAuth];
const staff = auth.requirePermission("data.import");

function redirectUri(req) {
  return process.env.QBO_REDIRECT_URI || `${req.protocol}://${req.get("host")}/quickbooks/callback`;
}

const LABELS = { customer: "customer", deal: "won deal", sale: "sale" };
const TABLES = { customer: db.customers, deal: db.deals, sale: db.sales };

function describe(kind, id) {
  const r = TABLES[kind] && TABLES[kind].get(id);
  if (!r) return null;
  if (kind === "sale") {
    const c = db.customers.get(r.customerId);
    return { kind, id, label: `Sale ${r.number || ""} for ${c ? c.name : "a customer"}`.replace(/\s+/g, " ") };
  }
  return { kind, id, label: r.name || r.title || id };
}

router.get("/connect", owner, (req, res) => {
  if (!client.configured()) {
    req.flash("error", "QuickBooks isn't set up on the server yet: QBO_CLIENT_ID and QBO_CLIENT_SECRET are missing. See the README.");
    return res.redirect("/data");
  }
  req.session.qboState = crypto.randomBytes(16).toString("hex");
  res.redirect(client.authorizeUrl(redirectUri(req), req.session.qboState));
});

router.get("/callback", auth.requirePermission("settings.manage"), async (req, res, next) => {
  const expected = req.session.qboState;
  delete req.session.qboState;
  if (req.query.error) {
    req.flash("info", "QuickBooks wasn't connected (the request was cancelled in QuickBooks).");
    return res.redirect("/data");
  }
  if (!expected || typeof req.query.state !== "string" || req.query.state !== expected || !req.query.code || !req.query.realmId) {
    req.flash("error", "That QuickBooks connection link wasn't valid or has expired. Start again with “Connect QuickBooks”.");
    return res.redirect("/data");
  }
  try {
    await client.exchangeCode(String(req.query.code), redirectUri(req), String(req.query.realmId));
    const companyName = await client.companyName();
    client.save({ connectedAt: new Date().toISOString(), connectedBy: req.user.id, companyName, lastError: "", lastPullAt: "", reconnectWarnedAt: "" });
    audit.log(req, "qbo.connected", { kind: "quickbooks", id: String(req.query.realmId), label: companyName || "QuickBooks company" });
    // The first pull can take a minute for a busy company: it runs in the background.
    sync.pull({ full: true }).catch((err) => console.error("[qbo] first pull:", err.message));
    req.flash("success", `Connected to ${companyName || "QuickBooks"}. Your customers and the last 12 months of invoices are coming in now; refresh this page in a minute.`);
    res.redirect("/data");
  } catch (err) {
    console.error("[qbo] connect:", err.message);
    req.flash("error", `QuickBooks didn't accept the connection: ${err.message}`);
    res.redirect("/data");
  }
});

router.post("/disconnect", owner, async (req, res, next) => {
  try {
    const name = client.state().companyName;
    await client.disconnect();
    audit.log(req, "qbo.disconnected", { kind: "quickbooks", id: "", label: name || "QuickBooks company" });
    req.flash("success", "QuickBooks is disconnected. Nothing more is sent or received until an owner connects it again. Records already in the CRM stay.");
    res.redirect("/data");
  } catch (err) {
    next(err);
  }
});

router.post("/sync", staff, async (req, res) => {
  if (!client.connected()) {
    req.flash("error", "QuickBooks isn't connected.");
    return res.redirect("/data");
  }
  try {
    const { pulled, pushed } = await sync.syncNow();
    const parts = [];
    if (pulled) {
      parts.push(`${pulled.salesCreated} new invoice${pulled.salesCreated === 1 ? "" : "s"} and ${pulled.customersCreated} new customer${pulled.customersCreated === 1 ? "" : "s"} from QuickBooks`);
      if (pulled.salesUpdated) parts.push(`${pulled.salesUpdated} updated`);
    }
    if (pushed && pushed.sent) parts.push(`${pushed.sent} sent to QuickBooks`);
    req.flash("success", parts.length ? `Synced: ${parts.join(", ")}.` : "Synced. Everything was already up to date.");
  } catch (err) {
    req.flash("error", `The sync stopped: ${err.message}`);
  }
  res.redirect("/data");
});

router.post("/send-customers", owner, (req, res) => {
  const n = sync.sendExistingCustomers();
  audit.log(req, "qbo.customers_sent", null, `${n} customers queued`);
  req.flash("success", n ? `Sending ${n} customer${n === 1 ? "" : "s"} to QuickBooks. Ones QuickBooks already has under the same name are linked, not duplicated.` : "Every customer is already in QuickBooks.");
  res.redirect("/data");
});

function kindAndId(req) {
  const kind = String(req.params.kind);
  return TABLES[kind] ? describe(kind, req.params.id) : null;
}

router.post("/:kind/:id/retry", staff, (req, res) => {
  const item = kindAndId(req);
  if (item && sync.retry(item.kind, item.id)) req.flash("success", `Trying the ${LABELS[item.kind]} again.`);
  res.redirect("/data#qbo-attention");
});

router.post("/:kind/:id/approve", staff, (req, res) => {
  const item = kindAndId(req);
  if (item && sync.retry(item.kind, item.id)) {
    audit.log(req, "qbo.approved", { kind: item.kind, id: item.id, label: item.label });
    req.flash("success", `Approved: the ${LABELS[item.kind]} is on its way to QuickBooks.`);
  }
  res.redirect("/data#qbo-attention");
});

router.post("/:kind/:id/skip", staff, (req, res) => {
  const item = kindAndId(req);
  if (item && sync.skip(item.kind, item.id)) {
    audit.log(req, "qbo.not_sent", { kind: item.kind, id: item.id, label: item.label });
    req.flash("success", `The ${LABELS[item.kind]} won't be sent to QuickBooks.`);
  }
  res.redirect("/data#qbo-attention");
});

module.exports = router;
