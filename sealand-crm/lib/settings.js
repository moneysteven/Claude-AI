// Settings the owner changes in the CRM itself (Settings page), so nobody
// has to edit files or call a developer. Stored in the data folder; anything
// never changed falls back to the defaults below (some of which come from
// .env, for the first run).

const db = require("./db");

const envNumber = (name, fallback) => Number(process.env[name]) || fallback;

const DEFAULTS = {
  // ---- Lists offered in forms. Existing records keep values later removed.
  segments: [
    "Restaurant",
    "Hotel / Resort",
    "Supermarket / Retail",
    "Wholesaler / Distributor",
    "Caterer",
    "Institution (school, hospital)",
    "Export buyer",
    "Individual",
    "Other",
  ],
  interests: [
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
  ],
  leadSources: [
    "Referral",
    "Walk-in",
    "Phone inquiry",
    "Website",
    "Social media",
    "Trade show / expo",
    "Cold outreach",
    "Existing customer",
    "Other",
  ],
  dealTypes: ["One-time order", "Recurring supply", "Contract / tender"],
  lostReasons: ["Price", "Quality", "Chose a competitor", "Supply / availability", "Delivery terms", "No response", "Other"],

  // ---- Sales rules
  retentionActiveDays: envNumber("RETENTION_ACTIVE_DAYS", 45),
  retentionLapsedDays: envNumber("RETENTION_LAPSED_DAYS", 90),
  targetBasis: (process.env.TARGET_BASIS || "won").toLowerCase() === "sales" ? "sales" : "won",

  // ---- Security
  require2fa: true, // everyone must use two-step verification
  repAccess: "own", // "own": reps see only their own customers, leads and deals; "all": everything
  exportRoles: "owner", // who can download data: "owner" or "managers" (owner + sales managers)
  deleteRoles: "managers", // who can delete records: "owner" or "managers"
  idleMinutes: 60, // sign out after this long without activity
  viewAlertPerHour: 40, // alert the owner when someone opens more client records than this in an hour (0 = off)
  pauseOnAlert: false, // also pause that person's account until the owner unpauses it

  // ---- QuickBooks Online (when connected)
  qboPushCustomers: true, // customers added or edited in the CRM go to QuickBooks
  qboOnWon: "estimate", // a deal marked Won becomes: "estimate", "invoice" or "none"
  qboPushSales: true, // sales recorded in the CRM become QuickBooks invoices
  qboSendRoles: "everyone", // whose documents go straight to QuickBooks: "everyone", "managers" or "owner" (others wait for approval)
  qboItemId: "", // QuickBooks product/service for lines that don't name one of yours

  // ---- AI assistant
  aiEnabled: true,
  aiDailyLimit: 80, // messages per person per day (0 = no limit)
};

const LISTS = ["segments", "interests", "leadSources", "dealTypes", "lostReasons"];

let cache = null;

function get() {
  if (!cache) cache = Object.freeze({ ...DEFAULTS, ...(db.meta.get("settings") || {}) });
  return cache;
}

// Saves only values that differ from the defaults, so improving a default
// later reaches everyone who never changed it.
function update(changes) {
  const stored = { ...(db.meta.get("settings") || {}) };
  for (const [key, value] of Object.entries(changes)) {
    if (!(key in DEFAULTS)) continue;
    if (JSON.stringify(value) === JSON.stringify(DEFAULTS[key])) delete stored[key];
    else stored[key] = value;
  }
  db.meta.set("settings", stored);
  cache = null;
  return get();
}

module.exports = { DEFAULTS, LISTS, get, update };
