// Helpers available inside every page template.

const config = require("./config");
const time = require("./time");
const db = require("./db");
const auth = require("./auth");
const metrics = require("./metrics");
const { keep } = require("./models");
const audit = require("./audit");
const billing = require("./billing");
const settings = require("./settings");
const qboSync = require("./qbo/sync");
const aiClaude = require("./ai/claude");

function money(n, { cents = false } = {}) {
  const v = Number(n) || 0;
  const digits = cents || !Number.isInteger(v) ? 2 : 0;
  const sign = v < 0 ? "-" : "";
  return `${sign}${config.CURRENCY} $${Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

// Short form for tight spaces: JMD $1.2M, JMD $350K.
function moneyShort(n) {
  const v = Number(n) || 0;
  const a = Math.abs(v);
  let body;
  if (a >= 1e6) body = `${+(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}M`;
  else if (a >= 1e4) body = `${+(a / 1e3).toFixed(0)}K`;
  else body = Math.round(a).toLocaleString("en-US");
  return `${v < 0 ? "-" : ""}${config.CURRENCY} $${body}`;
}

function pct(x) {
  return x === null || x === undefined || !Number.isFinite(x) ? "—" : `${Math.round(x * 100)}%`;
}

function initials(name) {
  return String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

// WhatsApp needs the full international number. Seven digits are treated as a
// local Jamaican number (876 area code) and ten digits as North American
// Numbering Plan (country code 1); anything longer is used as typed.
function whatsappLink(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 7) digits = `1876${digits}`;
  else if (digits.length === 10) digits = `1${digits}`;
  return `https://wa.me/${digits}`;
}

function telLink(phone) {
  const v = String(phone || "").replace(/[^\d+]/g, "");
  return v ? `tel:${v}` : "";
}

// Builds a query string from the current filters plus overrides.
function qs(base, overrides = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...overrides })) {
    if (v !== undefined && v !== null && v !== "") params.set(k, v);
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  pipeline: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  chart: '<line x1="6" y1="20" x2="6" y2="14"/><line x1="12" y1="20" x2="12" y2="9"/><line x1="18" y1="20" x2="18" y2="4"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  team: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  data: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
  search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>',
  whatsapp: '<path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.6z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-.8.8a4 4 0 0 1-2-2l.8-.8-1-2z"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
  send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
};

function icon(name, size = 18) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

// Status labels always carry a symbol and words, never colour alone.
function retentionPill(key) {
  const m = metrics.retentionMeta(key);
  return `<span class="pill tone-${m.tone}"><span aria-hidden="true">${m.icon}</span> ${m.label}</span>`;
}

function stagePill(key) {
  const s = config.stage(key);
  const tone = key === "won" ? "good" : key === "lost" ? "critical" : "info";
  return `<span class="pill tone-${tone} stage-${key}">${key === "won" ? '<span aria-hidden="true">✓</span> ' : key === "lost" ? '<span aria-hidden="true">✕</span> ' : ""}${s.label}</span>`;
}

function leadPill(key) {
  const tone = { new: "info", contacted: "info", qualified: "good", unqualified: "neutral", converted: "good" }[key] || "neutral";
  return `<span class="pill tone-${tone}">${config.label(config.LEAD_STATUSES, key)}</span>`;
}

// Where a record stands with QuickBooks, as a small label.
function qboChip(record) {
  const q = record && record.qbo;
  if (!q || !q.status || q.status === "skipped") return "";
  const map = {
    synced: ["good", "✓", q.type ? `In QuickBooks${q.docNumber ? ` (${q.type} ${q.docNumber})` : ""}` : "In QuickBooks"],
    queued: ["info", "↻", "Sending to QuickBooks"],
    approval: ["warning", "…", "Waiting for approval"],
    failed: ["critical", "!", "Not sent to QuickBooks"],
  };
  const m = map[q.status];
  if (!m) return "";
  const title = q.status === "failed" && q.error ? ` title="${String(q.error).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])}"` : "";
  return `<span class="pill small tone-${m[0]} qbo-status"${title}><span aria-hidden="true">${m[1]}</span> ${m[2]}</span>`;
}

function locals(req, res, next) {
  const user = req.user;
  const billingNote = user && auth.can(user, "settings.manage") ? billing.attention() : null;
  Object.assign(res.locals, {
    config,
    time,
    money,
    moneyShort,
    pct,
    initials,
    whatsappLink,
    telLink,
    qs,
    icon,
    retentionPill,
    stagePill,
    leadPill,
    fmtDate: time.fmtDate,
    fmtDateTime: time.fmtDateTime,
    relativeDay: time.relativeDay,
    today: time.today(),
    stageLabel: (k) => config.stage(k).label,
    leadStatusLabel: (k) => config.label(config.LEAD_STATUSES, k),
    activityLabel: (k) => (k === "system" ? "Update" : config.label(config.ACTIVITY_TYPES, k)),
    roleLabel: (k) => config.label(config.ROLES, k),
    repeatLabel: (k) => config.label(config.TASK_REPEATS, k),
    retention: metrics.retentionMeta,
    keep,
    userName: (id) => {
      const u = db.users.get(id);
      return u ? u.name : "Unassigned";
    },
    getUser: (id) => db.users.get(id),
    getCustomer: (id) => db.customers.get(id),
    getLead: (id) => db.leads.get(id),
    getDeal: (id) => db.deals.get(id),
    can: (perm) => auth.can(user, perm),
    canEdit: (kind, record) => auth.canEdit(user, kind, record),
    currentPath: req.path,
    nav: "",
    dueBadge: user ? metrics.dueTaskCount(user.id) : 0,
    securityBadge: auth.can(user, "security.view") ? audit.recentAlertCount() : 0,
    billingNote: billingNote,
    billingBadge: billingNote ? billingNote.count : 0,
    // Choices that only tell access levels apart show once someone has less than full access.
    limitedAccess: db.users.all().some((u) => u.active && u.role !== "admin"),
    setupOnly: Boolean(req.needs2faSetup || req.needsPasswordChange),
    setupStep: req.needsPasswordChange ? "password" : "two-step",
    qboConnected: qboSync.linked(),
    qboSettings: settings.get(),
    assistantOn: aiClaude.configured() && Boolean(settings.get().aiEnabled),
    qboChip,
  });
  next();
}

module.exports = { locals, money, moneyShort, pct };
