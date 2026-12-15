// Settings the owner manages without a developer: security rules, sales
// rules and the lists offered in forms. Owner only, and changes need a
// fresh "confirm it's you".

const express = require("express");
const auth = require("../lib/auth");
const db = require("../lib/db");
const audit = require("../lib/audit");
const settings = require("../lib/settings");
const qboSync = require("../lib/qbo/sync");
const ai = require("../lib/ai/claude");
const backup = require("../lib/backup");
const time = require("../lib/time");

const router = express.Router();
router.use(auth.requirePermission("settings.manage"), (req, res, next) => {
  res.locals.nav = "settings";
  next();
});

const LIST_LABELS = {
  segments: "Customer types",
  interests: "Products",
  leadSources: "Lead sources",
  dealTypes: "Deal types",
  lostReasons: "Reasons deals are lost",
};

const FIELD_LABELS = {
  require2fa: "Two-step verification required",
  repAccess: "What sales reps can see",
  exportRoles: "Who can download data",
  deleteRoles: "Who can delete records",
  idleMinutes: "Sign out after inactivity",
  viewAlertPerHour: "Unusual-activity alert",
  pauseOnAlert: "Pause accounts on alert",
  retentionActiveDays: "Active customer window",
  retentionLapsedDays: "Lapsed customer window",
  targetBasis: "What targets measure",
  qboPushCustomers: "Send customers to QuickBooks",
  qboOnWon: "Won deals in QuickBooks",
  qboPushSales: "Send recorded sales to QuickBooks",
  qboSendRoles: "Whose documents go straight to QuickBooks",
  qboItemId: "Default QuickBooks product/service",
  aiEnabled: "AI assistant",
  aiDailyLimit: "Assistant messages per person per day",
  ...LIST_LABELS,
};

function people() {
  const users = db.users.all().filter((u) => u.active);
  return { total: users.length, with2fa: users.filter((u) => auth.has2fa(u)).length, without: users.filter((u) => !auth.has2fa(u)) };
}

function page(res, status, error, values) {
  res.status(status).render("settings", {
    title: "Settings",
    s: values || settings.get(),
    error,
    listLabels: LIST_LABELS,
    people: people(),
    qboItems: qboSync.items(),
    qboConnected: qboSync.linked(),
    aiReady: ai.configured(),
  });
}

router.get("/", auth.requireRecentAuth, (req, res) => page(res, 200, null));

function int(value, min, max, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function lines(text) {
  const seen = new Set();
  return String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim().slice(0, 80))
    .filter((l) => l && !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase()))
    .slice(0, 60);
}

router.post("/", auth.requireRecentAuth, (req, res) => {
  const b = req.body;
  const current = settings.get();
  const next = {
    require2fa: b.require2fa === "1",
    repAccess: b.repAccess === "all" ? "all" : "own",
    exportRoles: b.exportRoles === "managers" ? "managers" : "owner",
    deleteRoles: b.deleteRoles === "owner" ? "owner" : "managers",
    idleMinutes: int(b.idleMinutes, 5, 720, current.idleMinutes),
    viewAlertPerHour: int(b.viewAlertPerHour, 0, 1000, current.viewAlertPerHour),
    pauseOnAlert: b.pauseOnAlert === "1",
    retentionActiveDays: int(b.retentionActiveDays, 7, 365, current.retentionActiveDays),
    retentionLapsedDays: int(b.retentionLapsedDays, 8, 730, current.retentionLapsedDays),
    targetBasis: b.targetBasis === "sales" ? "sales" : "won",
    qboPushCustomers: b.qboPushCustomers === "1",
    qboOnWon: ["estimate", "invoice", "none"].includes(b.qboOnWon) ? b.qboOnWon : current.qboOnWon,
    qboPushSales: b.qboPushSales === "1",
    qboSendRoles: ["everyone", "managers", "owner"].includes(b.qboSendRoles) ? b.qboSendRoles : current.qboSendRoles,
    qboItemId: qboSync.items().some((i) => i.id === b.qboItemId) ? b.qboItemId : "",
    aiEnabled: b.aiEnabled === "1",
    aiDailyLimit: int(b.aiDailyLimit, 0, 1000, current.aiDailyLimit),
  };
  for (const key of settings.LISTS) next[key] = lines(b[key]);

  const empty = settings.LISTS.find((key) => next[key].length === 0);
  if (empty) return page(res, 400, `“${LIST_LABELS[empty]}” needs at least one choice.`, { ...current, ...next });
  if (next.retentionLapsedDays <= next.retentionActiveDays) {
    return page(res, 400, "A customer must count as lapsed later than they stop counting as active: make the lapsed number bigger.", { ...current, ...next });
  }

  const changed = Object.keys(next).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(current[k]));
  if (!changed.length) {
    req.flash("info", "Nothing changed.");
    return res.redirect("/settings");
  }
  settings.update(next);
  audit.log(req, "settings.changed", null, changed.map((k) => `${FIELD_LABELS[k] || k}: ${describe(k, next[k])}`).join("; "));
  req.flash("success", "Settings saved. They apply straight away for everyone.");
  res.redirect("/settings");
});

function describe(key, value) {
  if (Array.isArray(value)) return `${value.length} choices`;
  if (typeof value === "boolean") return value ? "on" : "off";
  return String(value);
}

// Everything in the data folder as one .zip file, for keeping somewhere safe
// or moving to another server (scripts/restore-backup.js puts it back).
router.get("/backup.zip", auth.requireRecentAuth, async (req, res, next) => {
  const name = `sealand-crm-backup-${time.today()}.zip`;
  audit.log(req, "data.backup", { kind: "file", id: name, label: name });
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
  res.setHeader("Cache-Control", "no-store");
  try {
    await backup.writeZip(db.DATA_DIR, res);
    res.end();
  } catch (err) {
    if (!res.headersSent) return next(err);
    console.error("[backup]", err);
    res.destroy(err);
  }
});

// Ends every session except the owner's current one: for a lost laptop or a
// suspected break-in.
router.post("/sign-out-everyone", auth.requireRecentAuth, (req, res) => {
  for (const u of db.users.all()) {
    const sessionVersion = (u.sessionVersion || 1) + 1;
    db.users.update(u.id, { sessionVersion });
    if (u.id === req.user.id) req.session.sv = sessionVersion;
  }
  audit.log(req, "signout.everyone", null, "Every other session was ended");
  req.flash("success", "Everyone else has been signed out on every device. They'll need their password and code to get back in.");
  res.redirect("/settings");
});

module.exports = router;
