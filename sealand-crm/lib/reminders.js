// Daily follow-up reminder emails. Once a day, after REMINDER_HOUR in the
// business's timezone, everyone with follow-ups due today or overdue gets one
// email listing them. Without SMTP settings this stays off and reminders
// only appear inside the CRM (dashboard, Follow-ups page, the nav badge).

const nodemailer = require("nodemailer");
const db = require("./db");
const time = require("./time");
const config = require("./config");
const guard = require("./guard");

const REMINDER_HOUR = Number.isFinite(Number(process.env.REMINDER_HOUR)) ? Number(process.env.REMINDER_HOUR) : 7;

function isConfigured() {
  return Boolean(process.env.SMTP_HOST);
}

function transporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
}

function relatedName(task) {
  const c = task.customerId && db.customers.get(task.customerId);
  if (c) return c.name;
  const l = task.leadId && db.leads.get(task.leadId);
  if (l) return `${l.name} (lead)`;
  return "";
}

function digestFor(user, ref) {
  const due = db.tasks
    .all()
    .filter((t) => !t.done && t.assignedTo === user.id && t.dueDate <= ref)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  if (!due.length) return null;
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  const lines = due.map((t) => {
    const when = t.dueDate < ref ? `OVERDUE since ${time.fmtDate(t.dueDate)}` : "Due today";
    const who = relatedName(t);
    return `- ${t.title}${who ? ` — ${who}` : ""} (${when}${t.priority === "high" ? ", high priority" : ""})`;
  });
  const overdue = due.filter((t) => t.dueDate < ref).length;
  return {
    to: user.email,
    subject: `${due.length} follow-up${due.length === 1 ? "" : "s"} due${overdue ? ` (${overdue} overdue)` : ""} — ${config.COMPANY_NAME} CRM`,
    text: [
      `Good morning ${user.name.split(" ")[0]},`,
      "",
      "These follow-ups are due today or overdue:",
      "",
      ...lines,
      "",
      site ? `Open your follow-ups: ${site}/tasks` : "Open the CRM to see your follow-ups.",
    ].join("\n"),
  };
}

async function sendDigests(ref = time.today()) {
  if (!isConfigured()) return { sent: 0, skipped: true };
  const mailer = transporter();
  const from = process.env.REMINDER_FROM_EMAIL || process.env.SMTP_USER;
  let sent = 0;
  const failed = [];
  for (const user of db.users.all().filter((u) => u.active && u.email)) {
    const message = digestFor(user, ref);
    if (!message) continue;
    try {
      await mailer.sendMail({ from, ...message });
      sent++;
    } catch (err) {
      failed.push(user.email);
      console.error(`[reminders] could not email ${user.email}: ${err.message}`);
    }
  }
  return { sent, failed };
}

// Security alerts (see guard.js) go to every active owner by email, when
// email is set up. Without it they still show on the Security page.
// page: where the email points, { path, label } (the Security page by default).
async function notifyOwners(subject, text, page = { path: "/security", label: "Security page" }) {
  if (!isConfigured()) return { sent: 0, skipped: true };
  const owners = db.users.all().filter((u) => u.active && u.role === "admin" && u.email);
  if (!owners.length) return { sent: 0 };
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  await transporter().sendMail({
    from: process.env.REMINDER_FROM_EMAIL || process.env.SMTP_USER,
    to: owners.map((u) => u.email).join(", "),
    subject: `${subject} — ${config.COMPANY_NAME} CRM`,
    text: `${text}\n\n${site ? `${page.label}: ${site}${page.path}` : `Open ${page.label} in the CRM for details.`}`,
  });
  return { sent: owners.length };
}
guard.setNotifier(notifyOwners);

let running = false;
async function tick() {
  if (running || !isConfigured()) return;
  const ref = time.today();
  if (time.localHour() < REMINDER_HOUR || db.meta.get("lastReminderDay") === ref) return;
  running = true;
  try {
    db.meta.set("lastReminderDay", ref);
    const { sent } = await sendDigests(ref);
    console.log(`[reminders] daily follow-up emails sent: ${sent}`);
  } catch (err) {
    console.error("[reminders] daily run failed:", err.message);
  } finally {
    running = false;
  }
}

function start() {
  if (!isConfigured()) {
    console.log("[reminders] SMTP not configured: follow-up reminders show in the CRM only.");
    return;
  }
  setTimeout(tick, 20 * 1000).unref();
  setInterval(tick, 10 * 60 * 1000).unref();
}

module.exports = { start, sendDigests, notifyOwners, isConfigured, REMINDER_HOUR };
