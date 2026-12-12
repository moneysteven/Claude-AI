// Business vocabulary and fixed choices for Sealand Foods.
//
// The lists the owner can change (customer types, products, lead sources,
// deal types, lost reasons), the retention days and the target basis live
// in Settings inside the CRM: see lib/settings.js for their defaults. They
// are read through this module, so the rest of the app uses config.SEGMENTS
// and friends without caring where the values come from.

const settings = require("./settings");

const COMPANY_NAME = process.env.COMPANY_NAME || "Sealand Foods International Co. Ltd.";
const CURRENCY = process.env.CURRENCY || "JMD";
const TIMEZONE = process.env.STORE_TIMEZONE || "America/Jamaica";

// A customer whose first purchase falls inside this window counts as "New".
const NEW_CUSTOMER_DAYS = 30;

const LEAD_STATUSES = [
  { key: "new", label: "New" },
  { key: "contacted", label: "Contacted" },
  { key: "qualified", label: "Qualified" },
  { key: "unqualified", label: "Not a fit" },
  { key: "converted", label: "Converted" },
];

// Sales pipeline. Probability feeds the weighted forecast.
const DEAL_STAGES = [
  { key: "new", label: "New opportunity", probability: 10, open: true },
  { key: "qualified", label: "Qualified", probability: 25, open: true },
  { key: "samples", label: "Samples sent", probability: 40, open: true },
  { key: "quote", label: "Quote sent", probability: 60, open: true },
  { key: "negotiation", label: "Negotiation", probability: 80, open: true },
  { key: "won", label: "Won", probability: 100, open: false },
  { key: "lost", label: "Lost", probability: 0, open: false },
];

const ACTIVITY_TYPES = [
  { key: "call", label: "Call" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "email", label: "Email" },
  { key: "sms", label: "SMS" },
  { key: "meeting", label: "Meeting" },
  { key: "visit", label: "Site visit" },
  { key: "note", label: "Note" },
];

const TASK_REPEATS = [
  { key: "none", label: "Does not repeat" },
  { key: "weekly", label: "Every week", days: 7 },
  { key: "biweekly", label: "Every 2 weeks", days: 14 },
  { key: "monthly", label: "Every month" },
];

// The "admin" role is the owner: full control, including QuickBooks, the team,
// security settings, data downloads and the security log. There can be more
// than one. "operations" runs the day-to-day without the accounting side.
const ROLES = [
  { key: "admin", label: "Owner (full access)", description: "Everything, including QuickBooks and the accounting options, the team, settings, data downloads and the security log." },
  { key: "operations", label: "Operations", description: "Runs the day-to-day: sees and can change every customer, lead, deal, follow-up and conversation, and sees team reports. No QuickBooks or accounting options, data downloads, or team, settings and security pages." },
  { key: "manager", label: "Sales manager", description: "All customers, leads and deals, team reports and QuickBooks imports. Downloads and deleting only if the owner allows it." },
  { key: "rep", label: "Sales representative", description: "Works their own customers, leads, deals and follow-ups (or the whole customer list, if the owner allows it); sees their own performance." },
];

function label(list, key) {
  const item = list.find((x) => x.key === key);
  return item ? item.label : key;
}

function stage(key) {
  return DEAL_STAGES.find((s) => s.key === key) || DEAL_STAGES[0];
}

module.exports = {
  COMPANY_NAME,
  CURRENCY,
  TIMEZONE,
  NEW_CUSTOMER_DAYS,
  LEAD_STATUSES,
  DEAL_STAGES,
  OPEN_STAGES: DEAL_STAGES.filter((s) => s.open),
  ACTIVITY_TYPES,
  TASK_REPEATS,
  ROLES,
  label,
  stage,
};

// Owner-editable values, read fresh each time.
Object.defineProperties(module.exports, {
  SEGMENTS: { enumerable: true, get: () => settings.get().segments },
  INTERESTS: { enumerable: true, get: () => settings.get().interests },
  LEAD_SOURCES: { enumerable: true, get: () => settings.get().leadSources },
  DEAL_TYPES: { enumerable: true, get: () => settings.get().dealTypes },
  LOST_REASONS: { enumerable: true, get: () => settings.get().lostReasons },
  RETENTION_ACTIVE_DAYS: { enumerable: true, get: () => settings.get().retentionActiveDays },
  RETENTION_LAPSED_DAYS: {
    enumerable: true,
    get: () => Math.max(settings.get().retentionActiveDays + 1, settings.get().retentionLapsedDays),
  },
  TARGET_BASIS: { enumerable: true, get: () => settings.get().targetBasis },
});
