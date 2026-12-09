// Watches for someone opening an unusual number of client records, the
// typical sign of an employee copying the customer list before leaving.
//
// Every customer or lead page opened is written to the security log. When a
// person opens more than Settings → "alert after" records within an hour,
// the owner gets an alert on the Security page and dashboard (and by email
// if email is set up), and, if the owner chose so, that person's account is
// paused until the owner unpauses it. Owners themselves are never paused.

const db = require("./db");
const audit = require("./audit");
const settings = require("./settings");

const HOUR = 60 * 60 * 1000;
const recent = new Map(); // userId -> { times: [ms], alertedAt: ms }

let notifyOwners = null; // set by reminders.js when email is configured

function setNotifier(fn) {
  notifyOwners = fn;
}

function recordView(req, kind, record) {
  const user = req.user;
  if (!user || !record) return;
  audit.log(req, "record.viewed", { kind, id: record.id, label: record.name || record.title || "" });

  const limit = Number(settings.get().viewAlertPerHour) || 0;
  if (!limit || user.role === "admin") return;
  const now = Date.now();
  const entry = recent.get(user.id) || { times: [], alertedAt: 0 };
  entry.times = entry.times.filter((t) => now - t.at < HOUR);
  // Count distinct records: reopening the same customer all day is normal.
  if (!entry.times.some((t) => t.key === `${kind}:${record.id}`)) entry.times.push({ at: now, key: `${kind}:${record.id}` });
  recent.set(user.id, entry);

  if (entry.times.length > limit && now - entry.alertedAt > HOUR) {
    entry.alertedAt = now;
    const pause = Boolean(settings.get().pauseOnAlert);
    audit.log(req, "alert.bulk_views", { kind: "user", id: user.id, label: user.name },
      `${entry.times.length} different client records opened within an hour${pause ? "; account paused" : ""}`);
    if (pause) {
      db.users.update(user.id, { pausedAt: new Date().toISOString(), pausedReason: "Opened an unusual number of client records", sessionVersion: (user.sessionVersion || 1) + 1 });
      audit.log(req, "user.paused", { kind: "user", id: user.id, label: user.name }, "Paused automatically by the unusual-activity alert");
    }
    if (notifyOwners) {
      notifyOwners(
        `Security alert: ${user.name} opened ${entry.times.length} client records in an hour`,
        `${user.name} (${user.email}) opened ${entry.times.length} different customer or lead records within the last hour.` +
          (pause ? " Their account has been paused; unpause it from the Team page if this was expected." : " Check the Security page in the CRM if this wasn't expected.")
      ).catch((err) => console.error("[guard] Could not email the alert:", err.message));
    }
    return { alerted: true, paused: pause };
  }
  return null;
}

module.exports = { recordView, setNotifier };
