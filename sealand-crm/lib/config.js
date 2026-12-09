// Business vocabulary for Sealand Foods. Edit these lists to change the
// choices offered in forms; existing records keep whatever value they had.

const COMPANY_NAME = process.env.COMPANY_NAME || "Sealand Foods International Co. Ltd.";
const CURRENCY = process.env.CURRENCY || "JMD";
const TIMEZONE = process.env.STORE_TIMEZONE || "America/Jamaica";

const RETENTION_ACTIVE_DAYS = Number(process.env.RETENTION_ACTIVE_DAYS) || 45;
const RETENTION_LAPSED_DAYS = Math.max(
  RETENTION_ACTIVE_DAYS + 1,
  Number(process.env.RETENTION_LAPSED_DAYS) || 90
);
// A customer whose first purchase falls inside this window counts as "New".
const NEW_CUSTOMER_DAYS = 30;

const TARGET_BASIS = (process.env.TARGET_BASIS || "won").toLowerCase() === "sales" ? "sales" : "won";

// Who the customer is. Drives filters and the retention-by-segment table.
const SEGMENTS = [
  "Restaurant",
  "Hotel / Resort",
  "Supermarket / Retail",
  "Wholesaler / Distributor",
  "Caterer",
  "Institution (school, hospital)",
  "Export buyer",
  "Individual",
  "Other",
];

// What they buy from the ocean and the land.
const INTERESTS = [
  "Shrimp",
  "Fish",
  "Lobster",
  "Conch",
  "Crab",
  "Other seafood",
  "Vegetables",
  "Fruits",
  "Ground provisions",
  "Herbs & seasonings",
];

const LEAD_SOURCES = [
  "Referral",
  "Walk-in",
  "Phone inquiry",
  "Website",
  "Social media",
  "Trade show / expo",
  "Cold outreach",
  "Existing customer",
  "Other",
];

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

const DEAL_TYPES = ["One-time order", "Recurring supply", "Contract / tender"];

const LOST_REASONS = [
  "Price",
  "Quality",
  "Chose a competitor",
  "Supply / availability",
  "Delivery terms",
  "No response",
  "Other",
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

const ROLES = [
  { key: "admin", label: "Administrator", description: "Everything, including managing the team." },
  { key: "manager", label: "Sales manager", description: "All customers, leads and deals, team reports, imports and exports." },
  { key: "rep", label: "Sales representative", description: "Shared customer database; edits their own leads, deals and follow-ups; sees their own performance." },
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
  RETENTION_ACTIVE_DAYS,
  RETENTION_LAPSED_DAYS,
  NEW_CUSTOMER_DAYS,
  TARGET_BASIS,
  SEGMENTS,
  INTERESTS,
  LEAD_SOURCES,
  LEAD_STATUSES,
  DEAL_STAGES,
  OPEN_STAGES: DEAL_STAGES.filter((s) => s.open),
  DEAL_TYPES,
  LOST_REASONS,
  ACTIVITY_TYPES,
  TASK_REPEATS,
  ROLES,
  label,
  stage,
};
