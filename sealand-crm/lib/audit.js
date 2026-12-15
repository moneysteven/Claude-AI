// Security log: who signed in, who opened which client records, who
// downloaded or imported data, who changed security settings or the team.
// Only the owner can read it (Security page).
//
// Entries are appended to one file per month (audit-2026-12.jsonl in the
// data folder) and never rewritten, so logging is cheap and nothing in the
// CRM can edit history.

const fs = require("fs");
const path = require("path");
const db = require("./db");

const ACTIONS = {
  "login.ok": { label: "Signed in", group: "signin" },
  "login.failed": { label: "Failed sign-in", group: "signin", tone: "warning" },
  "login.code_failed": { label: "Wrong verification code", group: "signin", tone: "warning" },
  "login.blocked": { label: "Sign-in blocked", group: "signin", tone: "critical" },
  "login.recovery_code": { label: "Signed in with a recovery code", group: "signin", tone: "warning" },
  logout: { label: "Signed out", group: "signin" },
  "session.expired": { label: "Signed out after inactivity", group: "signin" },
  "2fa.enabled": { label: "Turned on two-step verification", group: "security" },
  "2fa.disabled": { label: "Turned off two-step verification", group: "security", tone: "warning" },
  "2fa.reset": { label: "Reset two-step verification", group: "security", tone: "warning" },
  "2fa.recovery_regenerated": { label: "Made new recovery codes", group: "security" },
  "password.changed": { label: "Changed password", group: "security" },
  "settings.changed": { label: "Changed settings", group: "security" },
  "signout.everyone": { label: "Signed everyone out", group: "security", tone: "warning" },
  "user.created": { label: "Added a team member", group: "team" },
  "user.updated": { label: "Changed a team member", group: "team" },
  "user.deactivated": { label: "Deactivated a team member", group: "team", tone: "warning" },
  "user.reactivated": { label: "Reactivated a team member", group: "team" },
  "user.paused": { label: "Account paused", group: "team", tone: "critical" },
  "user.unpaused": { label: "Account unpaused", group: "team" },
  "user.signed_out": { label: "Signed a team member out", group: "team" },
  "user.reassigned": { label: "Handed over a team member's work", group: "team" },
  "data.export": { label: "Downloaded data", group: "data", tone: "warning" },
  "data.backup": { label: "Downloaded a full backup", group: "data", tone: "warning" },
  "data.import": { label: "Imported from QuickBooks", group: "data" },
  "data.import_undone": { label: "Undid an import", group: "data" },
  "record.deleted": { label: "Deleted a record", group: "data", tone: "warning" },
  "qbo.connected": { label: "Connected QuickBooks", group: "data" },
  "qbo.disconnected": { label: "Disconnected QuickBooks", group: "data", tone: "warning" },
  "qbo.approved": { label: "Approved a document for QuickBooks", group: "data" },
  "qbo.not_sent": { label: "Chose not to send a record to QuickBooks", group: "data" },
  "qbo.customers_sent": { label: "Sent existing customers to QuickBooks", group: "data" },
  "billing.updated": { label: "Changed billing details", group: "data" },
  "billing.added": { label: "Added a bill", group: "data" },
  "billing.removed": { label: "Removed a bill", group: "data" },
  "billing.paid": { label: "Marked a bill as paid", group: "data" },
  "billing.credit": { label: "Recorded AI credit", group: "data" },
  "qbd.setup": { label: "Set up the QuickBooks Desktop connection", group: "data" },
  "qbd.password": { label: "Made a new Web Connector password", group: "security", tone: "warning" },
  "qbd.address": { label: "Changed the Web Connector address", group: "data" },
  "qbd.off": { label: "Turned off the QuickBooks Desktop connection", group: "data", tone: "warning" },
  "qbd.auth_failed": { label: "Wrong Web Connector password", group: "signin", tone: "warning" },
  "ai.action": { label: "Saved a change suggested by the assistant", group: "assistant" },
  "record.viewed": { label: "Opened a client record", group: "views" },
  "alert.bulk_views": { label: "Unusual activity: many client records opened", group: "alerts", tone: "critical" },
};

const GROUPS = [
  { key: "signin", label: "Sign-ins" },
  { key: "security", label: "Security changes" },
  { key: "team", label: "Team changes" },
  { key: "data", label: "Downloads, imports and deletions" },
  { key: "views", label: "Client records opened" },
  { key: "assistant", label: "Assistant actions" },
  { key: "alerts", label: "Alerts" },
];

function fileFor(date) {
  return path.join(db.DATA_DIR, `audit-${date.toISOString().slice(0, 7)}.jsonl`);
}

function clientOf(req) {
  if (!req) return { ip: "", device: "" };
  const ua = String(req.get("user-agent") || "");
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : ua ? "Other browser" : "";
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return { ip: req.ip || "", device: [browser, os].filter(Boolean).join(" on ") };
}

// log(req, "record.viewed", { kind: "customer", id, label }, "optional detail")
// The person is the signed-in user, or `as` for events before sign-in.
function log(req, action, target = null, detail = "", { as = null, at = null } = {}) {
  const user = as || (req && req.user) || null;
  const entry = {
    at: at || new Date().toISOString(),
    action,
    userId: user ? user.id : "",
    userName: user ? user.name : "",
    role: user ? user.role : "",
    target: target || null,
    detail: String(detail || "").slice(0, 500),
    ...clientOf(req),
  };
  try {
    fs.appendFileSync(fileFor(new Date(entry.at)), JSON.stringify(entry) + "\n");
    if ((ACTIONS[action] || {}).group === "alerts") alertCache.at = 0;
  } catch (err) {
    console.error("[audit] Could not write the security log:", err.message);
  }
  return entry;
}

// Entries newest first, from the monthly files that overlap the window.
function read({ days = 30, userId = "", group = "", action = "", limit = 1000 } = {}) {
  const since = new Date(Date.now() - days * 86400000);
  const months = [];
  for (let d = new Date(); ; d = new Date(d.getFullYear(), d.getMonth() - 1, 15)) {
    months.push(d);
    if (d.getFullYear() < since.getFullYear() || (d.getFullYear() === since.getFullYear() && d.getMonth() <= since.getMonth())) break;
    if (months.length > 40) break;
  }
  const out = [];
  for (const m of months) {
    let text = "";
    try {
      text = fs.readFileSync(fileFor(m), "utf8");
    } catch {
      continue;
    }
    for (const line of text.split("\n")) {
      if (!line) continue;
      let e;
      try {
        e = JSON.parse(line);
      } catch {
        continue;
      }
      if (new Date(e.at) < since) continue;
      if (userId && e.userId !== userId) continue;
      if (action && e.action !== action) continue;
      if (group && (ACTIONS[e.action] || {}).group !== group) continue;
      out.push(e);
    }
  }
  out.sort((a, b) => b.at.localeCompare(a.at));
  return out.slice(0, limit);
}

// Alerts in the last 7 days, for the owner's menu badge. Cached for a
// minute so the log files aren't read on every page.
let alertCache = { at: 0, count: 0 };
function recentAlertCount() {
  if (Date.now() - alertCache.at > 60 * 1000) {
    alertCache = { at: Date.now(), count: read({ days: 7, group: "alerts" }).length };
  }
  return alertCache.count;
}

function meta(action) {
  return ACTIONS[action] || { label: action, group: "" };
}

module.exports = { log, read, meta, recentAlertCount, ACTIONS, GROUPS };
