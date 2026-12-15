// Services & billing: the outside services the CRM uses in the background,
// what each costs, what it sees and where the owners pay for it, plus any
// other bills the owners want reminding about (web address, support plan,
// internet...). Owners keep the account, next payment date and notes here,
// and get a reminder before each payment is due: a week ahead for monthly
// bills, a month and a week ahead for yearly ones.
//
// The AI account is prepaid: owners record the credit they bought, and the
// CRM subtracts its own estimate of what the assistant has used since, to
// warn them before the credit runs low or reaches its expiry date.

const db = require("./db");
const time = require("./time");
const config = require("./config");
const settings = require("./settings");
const usage = require("./ai/usage");

const REPEATS = [
  { value: "monthly", label: "Every month" },
  { value: "yearly", label: "Every year" },
  { value: "none", label: "Once" },
];
const SOON_DAYS = 7;
const YEARLY_SOON_DAYS = 30;
// Anthropic's prepaid credit expires a year after it's bought.
const CREDIT_MONTHS = 12;
const CREDIT_WARN_DAYS = 30;
const FIELDS = ["account", "link", "nextDue", "repeat", "amount", "notes"];

const CONSOLE_BILLING = "https://platform.claude.com/settings/billing";

function store() {
  const s = db.meta.get("billing") || {};
  return { services: s.services || {}, extra: s.extra || [], notified: s.notified || {}, credit: s.credit || null };
}

function hostingTerm() {
  return String(process.env.HOSTING_TERM || "").toLowerCase() === "yearly" ? "yearly" : "monthly";
}

function save(s) {
  db.meta.set("billing", s);
}

// Only http(s) links, so nothing typed here can run as a script.
function cleanLink(value) {
  const v = String(value || "").trim();
  if (!v) return "";
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(v) ? v : `https://${v}`);
    return ["http:", "https:"].includes(u.protocol) ? u.toString().slice(0, 500) : null;
  } catch {
    return null;
  }
}

// Checks a form's fields; returns { values } or { error }.
function clean(body, { needName = false } = {}) {
  const values = {
    account: String(body.account || "").trim().slice(0, 200),
    amount: String(body.amount || "").trim().slice(0, 100),
    notes: String(body.notes || "").trim().slice(0, 1000),
    repeat: REPEATS.some((r) => r.value === body.repeat) ? body.repeat : "monthly",
    nextDue: String(body.nextDue || "").trim(),
  };
  if (values.nextDue && !time.isDay(values.nextDue)) return { error: "The next payment date isn't a date." };
  const link = cleanLink(body.link);
  if (link === null) return { error: "The billing page link should be a web address starting with https://." };
  values.link = link;
  if (needName) {
    values.name = String(body.name || "").trim().slice(0, 100);
    values.payTo = String(body.payTo || "").trim().slice(0, 100);
    if (!values.name) return { error: "Give the bill a name, for example “Web address renewal”." };
  }
  return { values };
}

// ---------- the services the CRM itself uses ----------

function emailProvider() {
  const host = String(process.env.SMTP_HOST || "").toLowerCase();
  if (!host) return null;
  if (/gmail|google/.test(host)) {
    return { name: "Gmail (Google)", cost: "Free with a Gmail account. A paid Google Workspace account is billed by Google.", link: "", linkLabel: "" };
  }
  if (/office365|outlook|microsoft|live\.com|hotmail/.test(host)) {
    return { name: "Microsoft 365 / Outlook", cost: "Part of your Microsoft 365 or Outlook account. Billed by Microsoft.", link: "https://admin.microsoft.com", linkLabel: "Open the Microsoft 365 admin centre" };
  }
  return { name: process.env.SMTP_HOST, cost: "Whatever your email provider charges for the mailbox the CRM sends from.", link: "", linkLabel: "" };
}

function aiService() {
  const s = settings.get();
  const key = Boolean(process.env.ANTHROPIC_API_KEY);
  const problem = usage.problem();
  const thisMonth = usage.month(time.monthKey(time.today())) || null;
  const lastMonth = usage.month(time.monthKey(time.addMonths(time.today(), -1))) || null;
  const status = !key
    ? { tone: "neutral", text: "Not set up" }
    : problem
      ? { tone: "critical", text: "Needs topping up" }
      : !s.aiEnabled
        ? { tone: "neutral", text: "Turned off in Settings" }
        : { tone: "good", text: "Working" };
  return {
    key: "ai",
    name: "AI assistant and photo reading",
    provider: "Anthropic (Claude)",
    icon: "sparkle",
    status,
    paid: true,
    cost: "Prepaid, with no monthly charge. You buy credit in US dollars up front (a year's worth at once, if you like), and each question or photo uses a little of it. Credit expires a year after it's bought.",
    sees: "The question typed, any photo or PDF attached, and the CRM records needed to answer (for example a customer's name, recent sales and follow-ups), only for the person asking. Anthropic doesn't use this to train its AI.",
    where: "Claude Console (platform.claude.com) → Settings → Billing → Buy credits. To pay once a year, buy the year's credit there, leave auto-reload off, and record it below: the CRM warns the owners before it runs low or expires. (With auto-reload on, it never runs out, but the card is charged whenever the credit gets low.)",
    ifUnpaid: "Only the assistant and photo reading pause. Everything else in the CRM keeps working and nothing is lost; the assistant starts again as soon as there's credit.",
    defaultLink: CONSOLE_BILLING,
    linkLabel: "Open the Claude Console billing page",
    problem,
    thisMonth,
    lastMonth,
    dailyLimit: Number(s.aiDailyLimit) || 0,
    configured: key,
    credit: creditStatus(),
    defaultRepeat: "yearly",
  };
}

function quickbooksService() {
  const sync = require("./qbo/sync");
  const desktop = require("./qbd/state");
  const mode = sync.mode();
  const d = desktop.state();
  if (mode === "desktop") {
    const sameComputer = /^http:\/\/(localhost|127\.0\.0\.1)/.test(d.appUrl || "");
    return {
      key: "quickbooks",
      name: "QuickBooks",
      provider: "Intuit",
      icon: "data",
      status: { tone: "good", text: "Desktop, connected" },
      paid: false,
      cost: `${d.productName || "QuickBooks Desktop"} is already paid for. Web Connector, which links it to the CRM, is free from Intuit. The connection adds nothing to your bill.`,
      sees: `Customers and sales only (customers, products, invoices, sales receipts and payments). The CRM never sees bank, payroll, expenses or tax data.${sameComputer ? " The two talk on the same computer, so this information doesn't leave your server." : " It travels between the two computers over a secure (https) connection."}`,
      where: "QuickBooks Desktop licences, upgrades and support plans are billed by Intuit, in its Customer Account Management Portal (camps.intuit.com). QuickBooks 2015 no longer gets updates from Intuit, so an upgrade would be a new purchase or subscription.",
      ifUnpaid: "There's no bill for the connection. The CRM keeps working whatever happens with QuickBooks; only the sync waits.",
      defaultLink: "https://camps.intuit.com",
      linkLabel: "Open Intuit's account portal",
    };
  }
  if (mode === "online") {
    return {
      key: "quickbooks",
      name: "QuickBooks",
      provider: "Intuit",
      icon: "data",
      status: { tone: "good", text: "Online, connected" },
      paid: true,
      cost: "QuickBooks Online is a monthly subscription billed by Intuit. The connection to the CRM adds nothing to it.",
      sees: "Customers and sales only (customers, products, invoices, sales receipts and payments). The CRM never sees bank, payroll, expenses or tax data.",
      where: "In QuickBooks Online: ⚙ (top right) → Subscriptions and billing.",
      ifUnpaid: "Intuit locks QuickBooks Online, so the sync stops. The CRM itself keeps working.",
      defaultLink: "https://qbo.intuit.com",
      linkLabel: "Open QuickBooks Online",
    };
  }
  return {
    key: "quickbooks",
    name: "QuickBooks",
    provider: "Intuit",
    icon: "data",
    status: { tone: "neutral", text: "Not connected" },
    paid: false,
    cost: "Nothing extra. The automatic connection is free once it's set up (on the QuickBooks & data page); until then, files can be moved by hand.",
    sees: "Nothing yet.",
    where: "QuickBooks itself is billed by Intuit (camps.intuit.com for QuickBooks Desktop).",
    ifUnpaid: "Nothing: there's no bill for the connection.",
    defaultLink: "https://camps.intuit.com",
    linkLabel: "Open Intuit's account portal",
  };
}

function emailService() {
  const p = emailProvider();
  return {
    key: "email",
    name: "Reminder and alert emails",
    provider: p ? p.name : "",
    icon: "mail",
    status: p ? { tone: "good", text: "Sending" } : { tone: "neutral", text: "Not set up" },
    paid: false,
    cost: p ? p.cost : "Nothing. Until an email account is set up for the CRM to send from (a free Gmail account works), reminders and alerts show in the CRM only.",
    sees: "The emails it sends: each person's follow-ups (with customer names) and alerts for the owners.",
    where: p ? (p.link ? "Billed by Microsoft, in the Microsoft 365 admin centre → Billing." : "Nothing to pay for a free Gmail account.") : "Set up by whoever runs the server, in the CRM's settings file.",
    ifUnpaid: "Reminder and alert emails stop. Reminders still show inside the CRM, and everything else keeps working.",
    defaultLink: p ? p.link : "",
    linkLabel: p ? p.linkLabel : "",
  };
}

function serverService() {
  const site = String(process.env.SITE_URL || "");
  let host = "";
  try {
    host = site ? new URL(site).hostname : "";
  } catch {
    host = "";
  }
  const ownName = host && !/^(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)$/.test(host) && !/\.(onrender\.com|railway\.app|fly\.dev|trycloudflare\.com)$/.test(host);
  const hosted = process.env.HOSTING_PROVIDER || "";
  if (hosted) {
    const yearly = hostingTerm() === "yearly";
    const copies = [
      /render/i.test(hosted) ? `${hosted} keeps a copy of the disk every day.` : "",
      process.env.BACKUP_DIR ? "The server also saves a full backup every night and keeps the last 30." : "",
    ].filter(Boolean).join(" ");
    return {
      key: "server",
      name: "Server (hosting)",
      provider: hosted,
      icon: "shield",
      status: { tone: "good", text: "Running" },
      paid: true,
      essential: true,
      cost: yearly
        ? `Paid to ${hosted} once a year, in advance, for the server and the disk that holds the CRM's data. There's no monthly charge.${ownName ? ` The web address ${host} is renewed each year too, with the company it was bought from.` : ""}`
        : `A monthly bill from ${hosted} for the server and the disk that holds the CRM's data, charged to the card on the ${hosted} account. There's no setup fee.${ownName ? ` The web address ${host} is renewed separately each year with the company it was bought from.` : ""}`,
      sees: `Everything in the CRM is stored on this server's disk.${copies ? ` ${copies}` : ""} Owners can also download a full backup under Settings.`,
      where: yearly
        ? `${hosted} account → Billing. Put the renewal date below so the owners are reminded a month and a week ahead. Turn on auto-renewal with a card that will still be valid on that date, or pay the renewal yourself before it; and add a second owner to the ${hosted} account if it allows.`
        : `${hosted} dashboard → Billing. Keep a card on file that won't expire soon, and add a second owner to the ${hosted} account so someone else can pay if needed.`,
      ifUnpaid: yearly
        ? `This is the one bill that keeps the CRM running. If the yearly renewal isn't paid, ${hosted} switches the server off and the CRM stops for everyone until it is. Never let it lapse.`
        : `This is the one bill that keeps the CRM running. If it goes unpaid, ${hosted} switches the CRM off for everyone until it's paid. Never let it lapse.`,
      defaultRepeat: hostingTerm(),
      defaultLink: process.env.HOSTING_BILLING_URL || "",
      linkLabel: `Open the ${hosted} billing page`,
    };
  }
  return {
    key: "server",
    name: "Server, internet and web address",
    provider: "Your own server",
    icon: "shield",
    status: { tone: "good", text: "Running" },
    paid: false,
    essential: true,
    cost: `No hosting bill: the CRM runs on ${config.COMPANY_NAME.replace(/ Co\. Ltd\.?$/, "")}'s own server. What it costs is the server's power and the office internet, which you already pay.${ownName ? ` The web address ${host} has to be renewed each year with the company it was bought from.` : ""}`,
    sees: "Everything in the CRM is stored on this server, in its data folder. Back that folder up regularly; owners can also download a full backup under Settings.",
    where: ownName ? "Add the web address renewal below as its own bill, with its yearly date, so you get a reminder." : "Nothing to pay here. If staff reach the CRM from outside the office through Cloudflare, its free plan is enough.",
    ifUnpaid: "If the server is switched off or loses its internet connection, nobody can open the CRM until it's back. Nothing is lost.",
    defaultLink: "",
    linkLabel: "",
  };
}

// Each service with what the owners saved for it.
function services() {
  const saved = store().services;
  return [aiService(), quickbooksService(), emailService(), serverService()].map((s) => {
    const own = saved[s.key] || {};
    const link = own.link || s.defaultLink || "";
    return { ...s, saved: own, link, linkLabel: own.link ? "Open the billing page" : s.linkLabel || (link ? "Open the billing page" : "") };
  });
}

function extras() {
  return store().extra;
}

// ---------- changes ----------

function updateService(key, values, by) {
  const s = store();
  s.services[key] = { ...pick(values), updatedAt: new Date().toISOString(), updatedBy: by };
  save(s);
}

function addExtra(values, by) {
  const s = store();
  const item = { id: `BILL-${Date.now().toString(36).toUpperCase()}`, name: values.name, payTo: values.payTo, ...pick(values), updatedAt: new Date().toISOString(), updatedBy: by };
  s.extra.push(item);
  save(s);
  return item;
}

function updateExtra(id, values, by) {
  const s = store();
  const i = s.extra.findIndex((e) => e.id === id);
  if (i < 0) return null;
  s.extra[i] = { ...s.extra[i], name: values.name, payTo: values.payTo, ...pick(values), updatedAt: new Date().toISOString(), updatedBy: by };
  save(s);
  return s.extra[i];
}

function removeExtra(id) {
  const s = store();
  const item = s.extra.find((e) => e.id === id);
  if (!item) return null;
  s.extra = s.extra.filter((e) => e.id !== id);
  save(s);
  return item;
}

// "Paid": moves the next payment date on by a month or a year (or clears it).
function markPaid(key, by) {
  const s = store();
  const item = s.services[key] || s.extra.find((e) => e.id === key);
  if (!item || !item.nextDue) return null;
  const was = item.nextDue;
  item.nextDue = item.repeat === "yearly" ? time.addMonths(was, 12) : item.repeat === "none" ? "" : time.addMonths(was, 1);
  item.lastPaid = { due: was, at: new Date().toISOString(), by };
  save(s);
  return { was, next: item.nextDue };
}

function pick(values) {
  const out = {};
  for (const f of FIELDS) out[f] = values[f] || "";
  if (!out.repeat) out.repeat = "monthly";
  return out;
}

// ---------- what needs attention ----------

// Payments due soon (within a week, or a month for yearly ones) or overdue,
// with the service's name.
function due(ref = time.today()) {
  const s = store();
  const names = { ai: "AI assistant (Claude Console)", quickbooks: "QuickBooks", email: "Email", server: "Server and web address" };
  const list = [];
  for (const [key, v] of Object.entries(s.services)) if (v && v.nextDue) list.push({ key, name: names[key] || key, nextDue: v.nextDue, amount: v.amount || "", repeat: v.repeat || "monthly" });
  for (const e of s.extra) if (e.nextDue) list.push({ key: e.id, name: e.name, nextDue: e.nextDue, amount: e.amount || "", repeat: e.repeat || "monthly" });
  return list
    .map((x) => ({ ...x, daysLeft: time.daysBetween(ref, x.nextDue) }))
    .filter((x) => x.daysLeft <= (x.repeat === "yearly" ? YEARLY_SOON_DAYS : SOON_DAYS))
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

// For the owners' menu badge and dashboard note.
function attention() {
  const items = due();
  const problem = usage.problem();
  const credit = creditStatus();
  const creditWarning = credit && credit.warning && !problem ? credit.warning : null;
  return { items, problem, creditWarning, count: items.length + (problem ? 1 : 0) + (creditWarning ? 1 : 0) };
}

// Emails the owners a week before a payment and again on the day, once each.
function checkDue() {
  const hour = time.localHour();
  if (hour < 8 || hour >= 18) return;
  const s = store();
  const send = [];
  for (const x of due()) {
    const stage = x.daysLeft <= 0 ? "due" : x.daysLeft <= SOON_DAYS ? "soon" : "month";
    const mark = `${x.key}|${x.nextDue}|${stage}`;
    if (s.notified[mark]) continue;
    s.notified[mark] = new Date().toISOString();
    send.push({ ...x, stage });
  }
  const credit = creditStatus();
  if (credit && credit.warning) {
    const mark = `credit|${credit.enteredAt}|${credit.warning.stage}`;
    if (!s.notified[mark]) {
      s.notified[mark] = new Date().toISOString();
      send.push({ credit: credit.warning });
    }
  }
  if (!send.length) return;
  // Forget reminders older than a year so the list stays short.
  const cutoff = Date.now() - 400 * 86400000;
  for (const [k, at] of Object.entries(s.notified)) if (Date.parse(at) < cutoff) delete s.notified[k];
  save(s);
  const lines = send.map((x) =>
    x.credit
      ? `- AI assistant credit: ${x.credit.text}`
      : `- ${x.name}${x.amount ? ` (${x.amount})` : ""}: ${x.daysLeft < 0 ? `was due ${time.fmtDate(x.nextDue)}` : x.daysLeft === 0 ? "due today" : `due ${time.fmtDate(x.nextDue)}`}`
  );
  const { notifyOwners } = require("./reminders");
  notifyOwners(
    send.length === 1 ? (send[0].credit ? "The AI assistant's credit needs attention" : `Payment due: ${send[0].name}`) : `${send.length} payments due`,
    `These payments for services the CRM uses are coming up:\n\n${lines.join("\n")}\n\nThe Services & billing page has the link to each billing page. After paying, press Paid there so the next date moves on.`,
    { path: "/billing", label: "Services & billing" }
  ).catch(() => {});
}

// ---------- the AI account's prepaid credit ----------

// Owners record the credit in the Claude Console now and when it was bought.
function cleanCredit(body, ref = time.today()) {
  const amount = Number(String(body.creditAmount || "").replace(/[$,\s]|US/gi, ""));
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Type the credit in US dollars, for example 200." };
  if (amount > 100000) return { error: "That's more credit than the CRM expects. Check the amount." };
  const boughtOn = String(body.creditBoughtOn || "").trim() || ref;
  if (!time.isDay(boughtOn)) return { error: "The date bought isn't a date." };
  if (boughtOn > ref) return { error: "The date bought can't be in the future." };
  if (boughtOn < time.addMonths(ref, -CREDIT_MONTHS)) return { error: "Credit bought more than a year ago has already expired." };
  return { values: { amount: Math.round(amount * 100) / 100, boughtOn } };
}

function setCredit(values, by) {
  const s = store();
  s.credit = {
    amount: values.amount,
    boughtOn: values.boughtOn,
    expiresOn: time.addMonths(values.boughtOn, CREDIT_MONTHS),
    spentAtEntry: usage.totalSpent(),
    enteredAt: new Date().toISOString(),
    enteredBy: by,
  };
  save(s);
  return s.credit;
}

function clearCredit() {
  const s = store();
  const had = s.credit;
  s.credit = null;
  save(s);
  return had;
}

// What's left, how long it lasts at the rate used so far, and the most
// pressing warning, if any.
function creditStatus(ref = time.today()) {
  const c = store().credit;
  if (!c) return null;
  const used = Math.max(0, Math.round((usage.totalSpent() - (Number(c.spentAtEntry) || 0)) * 100) / 100);
  const left = Math.max(0, Math.round((c.amount - used) * 100) / 100);
  const enteredDay = String(c.enteredAt || "").slice(0, 10) || c.boughtOn;
  const days = Math.max(0, time.daysBetween(enteredDay, ref));
  // Only guess a run-out date once there's a week of use to go on.
  const perDay = days >= 7 && used > 0 ? used / days : 0;
  const runsOutOn = perDay > 0 ? time.addDays(ref, Math.floor(left / perDay)) : "";
  const expiresIn = time.daysBetween(ref, c.expiresOn);
  const usd = (n) => `US$${n.toFixed(2)}`;
  let warning = null;
  if (expiresIn < 0) {
    warning = { stage: "expired", tone: "critical", text: `The credit bought on ${time.fmtDate(c.boughtOn)} expired on ${time.fmtDate(c.expiresOn)}. Buy next year's credit in the Claude Console, then record it here.` };
  } else if (left <= 0) {
    warning = { stage: "empty", tone: "critical", text: "By the CRM's count the credit is used up, so the assistant will pause. Buy more in the Claude Console, then record it here." };
  } else if (expiresIn <= CREDIT_WARN_DAYS) {
    warning = { stage: "expiring", tone: "warning", text: `The credit expires on ${time.fmtDate(c.expiresOn)}${left >= 1 ? `, with about ${usd(left)} unused` : ""}. Unused credit is lost then, so plan next year's purchase.` };
  } else if (left <= Math.max(10, c.amount * 0.15)) {
    warning = { stage: "low", tone: "warning", text: `Only about ${usd(left)} of credit is left. Buy more in the Claude Console before the assistant pauses.` };
  } else if (runsOutOn && runsOutOn < c.expiresOn && time.daysBetween(ref, runsOutOn) <= CREDIT_WARN_DAYS) {
    warning = { stage: "runout", tone: "warning", text: `At the rate it's being used, the credit runs out around ${time.fmtDate(runsOutOn)}, before it expires. Buy more in the Claude Console before then.` };
  }
  return { ...c, used, left, perDay, runsOutOn, expiresIn, warning };
}

function start() {
  const t = setInterval(checkDue, 60 * 60 * 1000);
  t.unref?.();
  setTimeout(checkDue, 15 * 1000).unref?.();
}

module.exports = { services, extras, clean, updateService, addExtra, updateExtra, removeExtra, markPaid, due, attention, checkDue, start, cleanCredit, setCredit, clearCredit, creditStatus, hostingTerm, REPEATS, SOON_DAYS, YEARLY_SOON_DAYS, CONSOLE_BILLING };
