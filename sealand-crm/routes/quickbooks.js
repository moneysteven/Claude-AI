// Connecting QuickBooks (Online, or Desktop through Web Connector) and
// looking after the automatic sync. Connecting, disconnecting and Web
// Connector passwords are for owners only (with a fresh "confirm it's you");
// owners and sales managers can sync, retry and approve.

const crypto = require("crypto");
const express = require("express");
const auth = require("../lib/auth");
const audit = require("../lib/audit");
const db = require("../lib/db");
const client = require("../lib/qbo/client");
const sync = require("../lib/qbo/sync");
const desktop = require("../lib/qbd/state");

const router = express.Router();
router.use((req, res, next) => {
  res.locals.nav = "data";
  next();
});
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
  if (desktop.enabled()) {
    req.flash("error", "The CRM is linked to QuickBooks Desktop. Turn that off first (under “Web Connector file, password and address”).");
    return res.redirect("/data");
  }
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
  if (sync.mode() === "desktop") {
    req.flash("info", "QuickBooks Desktop updates through Web Connector every 5 minutes while the QuickBooks computer is on. To update straight away, click Update Selected in Web Connector on that computer.");
    return res.redirect("/data");
  }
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
  if (!sync.linked()) {
    req.flash("error", "QuickBooks isn't connected.");
    return res.redirect("/data");
  }
  const n = sync.sendExistingCustomers();
  audit.log(req, "qbo.customers_sent", null, `${n} customers queued`);
  req.flash("success", n ? `Sending ${n} customer${n === 1 ? "" : "s"} to QuickBooks. Ones QuickBooks already has under the same name are linked, not duplicated.` : "Every customer is already in QuickBooks.");
  res.redirect("/data");
});

// ---------- QuickBooks Desktop (Web Connector) ----------

function passwordPage(req, res, password, fresh) {
  res.render("data/qbd-password", {
    title: "Connect QuickBooks Desktop",
    password,
    fresh,
    username: desktop.state().username || desktop.USERNAME,
    appName: desktop.appName(),
  });
}

router.post("/desktop/setup", owner, (req, res) => {
  if (client.connected()) {
    req.flash("error", "QuickBooks Online is connected. Disconnect it first: the CRM links to one QuickBooks at a time.");
    return res.redirect("/data");
  }
  const checked = desktop.checkAppUrl(req.body.appUrl);
  if (checked.error) {
    req.flash("error", checked.error);
    return res.redirect("/data#quickbooks-desktop");
  }
  const password = desktop.setUp({ appUrl: checked.url, by: req.user.id });
  audit.log(req, "qbd.setup", { kind: "quickbooks", id: "desktop", label: "QuickBooks Desktop" }, checked.url);
  passwordPage(req, res, password, true);
});

router.post("/desktop/password", owner, (req, res) => {
  if (!desktop.enabled()) return res.redirect("/data");
  const password = desktop.setPassword();
  audit.log(req, "qbd.password", { kind: "quickbooks", id: "desktop", label: "QuickBooks Desktop" });
  passwordPage(req, res, password, false);
});

router.get("/desktop/qwc", owner, (req, res) => {
  if (!desktop.enabled()) return res.redirect("/data");
  const name = desktop.appName().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "crm";
  res.set("Content-Disposition", `attachment; filename="${name}.qwc"`);
  res.type("application/xml").send(desktop.qwc());
});

router.post("/desktop/address", owner, (req, res) => {
  if (!desktop.enabled()) return res.redirect("/data");
  const checked = desktop.checkAppUrl(req.body.appUrl);
  if (checked.error) {
    req.flash("error", checked.error);
    return res.redirect("/data#quickbooks-desktop");
  }
  if (checked.url !== desktop.state().appUrl) {
    desktop.save({ appUrl: checked.url });
    audit.log(req, "qbd.address", { kind: "quickbooks", id: "desktop", label: "QuickBooks Desktop" }, checked.url);
    req.flash("success", "Address saved. Download the Web Connector file again, remove the old entry in Web Connector and add the new file.");
  } else {
    req.flash("info", "Nothing changed.");
  }
  res.redirect("/data#quickbooks-desktop");
});

router.post("/desktop/off", owner, (req, res) => {
  if (desktop.enabled()) {
    desktop.turnOff();
    require("../lib/qbd/soap")._sessions.clear();
    audit.log(req, "qbd.off", { kind: "quickbooks", id: "desktop", label: "QuickBooks Desktop" });
  }
  req.flash("success", "The QuickBooks Desktop connection is off. Web Connector is refused until an owner sets it up again. Records already in the CRM stay. You can remove the CRM from Web Connector on the QuickBooks computer.");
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
