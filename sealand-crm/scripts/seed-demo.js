// Fills an empty CRM with made-up sample data (fictional businesses, 555
// phone numbers, example.com emails) so the team can try every screen.
//
//   npm run seed-demo
//
// By default it also adds a made-up sales team (a manager and three reps).
// To use your own team instead, put them in a CSV file (name,email,role,
// title, as for npm run add-people) and run:
//
//   DEMO_TEAM=people.csv npm run seed-demo
//
// Everyone it adds can sign in with the password "demo-password".
//
// Run it while the CRM server is stopped, then start the server: a running
// server keeps its own copy of the data in memory and would not see (and
// could later overwrite) what this script writes.
//
// It refuses to run if the CRM already has customers. To go back to an empty
// CRM afterwards, stop the server, delete the files in the data folder and
// start it again (the owner account is recreated from .env).

require("dotenv").config();
const db = require("../lib/db");
const auth = require("../lib/auth");
const config = require("../lib/config");
const time = require("../lib/time");
const audit = require("../lib/audit");

if (db.customers.all().length > 0) {
  console.error("The CRM already has customers, so no sample data was added (it only seeds an empty CRM).");
  process.exit(1);
}

// Repeatable pseudo-random numbers so every demo looks the same.
let seed = 20261209;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (a, b) => Math.round(a + rand() * (b - a));
const today = time.today();
const dayAgo = (n) => time.addDays(today, -n);
const iso = (day, hour = 10) => new Date(`${day}T${String(hour).padStart(2, "0")}:${String(between(0, 59)).padStart(2, "0")}:00-05:00`).toISOString();

auth.ensureInitialAdmin();
const DEMO_PASSWORD = "demo-password";
const people = [
  { name: "Marcus Reid", title: "Sales Manager", role: "manager", monthlyTarget: 0 },
  { name: "Andre Campbell", title: "Sales Representative – Kingston & St Andrew", role: "rep", monthlyTarget: 1200000 },
  { name: "Kerry-Ann Brown", title: "Sales Representative – North Coast", role: "rep", monthlyTarget: 1500000 },
  { name: "Shanice Williams", title: "Sales Representative – South & West", role: "rep", monthlyTarget: 900000 },
];
function teamFromFile(file) {
  let list;
  try {
    list = require("../lib/peoplefile").read(file);
  } catch (err) {
    console.error(`Couldn't read DEMO_TEAM ${file}: ${err.message}`);
    process.exit(1);
  }
  list.problems.forEach((p) => console.warn(p));
  return list.people.map((p) => {
    const existing = auth.findUserByEmail(p.email);
    if (existing) return db.users.update(existing.id, { title: p.title || existing.title });
    return db.users.insert({ name: p.name, email: p.email, title: p.title, role: p.role, monthlyTarget: 0, phone: p.phone, active: true, passwordHash: auth.hashPassword(DEMO_PASSWORD), sessionVersion: 1, hireDate: dayAgo(between(200, 900)), createdAt: iso(dayAgo(400)) });
  });
}
const team = process.env.DEMO_TEAM
  ? teamFromFile(process.env.DEMO_TEAM)
  : people.map((p, i) => {
      const email = `${p.name.split(" ")[0].toLowerCase().replace(/[^a-z]/g, "")}@sealand.example`;
      return (
        auth.findUserByEmail(email) ||
        db.users.insert({ ...p, email, phone: `876-555-0${110 + i * 20 + between(0, 9)}`, active: true, passwordHash: auth.hashPassword(DEMO_PASSWORD), sessionVersion: 1, hireDate: dayAgo(between(200, 900)), createdAt: iso(dayAgo(400)) })
      );
    });
if (!team.length) {
  console.error("The DEMO_TEAM file has nobody in it.");
  process.exit(1);
}
// Accounts go to the sales reps; a team with none shares them out among everyone.
const reps = team.filter((u) => u.role === "rep").length ? team.filter((u) => u.role === "rep") : team;
const manager = team.find((u) => u.role === "manager") || team.find((u) => u.role === "admin") || team[0];

const customers = [
  ["Coral Cove Restaurant", "Restaurant", "Kingston", ["Shrimp", "Fish", "Lobster"], 7, [45000, 90000]],
  ["Seabreeze Hotel & Spa", "Hotel / Resort", "Montego Bay", ["Shrimp", "Fish", "Lobster", "Vegetables", "Fruits"], 7, [180000, 320000]],
  ["Island Fresh Supermarket", "Supermarket / Retail", "Spanish Town", ["Fish", "Vegetables", "Ground provisions"], 14, [120000, 220000]],
  ["Harbour View Caterers", "Caterer", "Kingston", ["Shrimp", "Fish", "Herbs & seasonings"], 21, [60000, 140000]],
  ["Golden Hibiscus Resort", "Hotel / Resort", "Negril", ["Lobster", "Shrimp", "Fruits", "Vegetables"], 10, [220000, 400000]],
  ["Mango Tree Café", "Restaurant", "Ocho Rios", ["Fish", "Vegetables", "Fruits"], 14, [25000, 55000]],
  ["Riverside Basic School", "Institution (school, hospital)", "May Pen", ["Fish", "Vegetables", "Ground provisions"], 30, [30000, 60000]],
  ["Northshore Fish Fry", "Restaurant", "Port Antonio", ["Fish", "Conch", "Crab"], 7, [35000, 70000]],
  ["Hilltop Hospital Kitchen", "Institution (school, hospital)", "Mandeville", ["Fish", "Vegetables", "Ground provisions"], 14, [90000, 150000]],
  ["Sunrise Wholesale Ltd", "Wholesaler / Distributor", "Kingston", ["Shrimp", "Fish", "Other seafood"], 14, [350000, 600000]],
  ["Bayside Grill & Bar", "Restaurant", "Montego Bay", ["Shrimp", "Lobster", "Conch"], 10, [40000, 85000]],
  ["Palm Grove Bistro", "Restaurant", "Kingston", ["Fish", "Shrimp", "Herbs & seasonings"], 14, [30000, 60000]],
  ["Blue Waters Villas", "Hotel / Resort", "Ocho Rios", ["Lobster", "Fish", "Fruits"], 21, [80000, 160000]],
  ["Family Choice Mini-Mart", "Supermarket / Retail", "Savanna-la-Mar", ["Fish", "Ground provisions"], 21, [40000, 75000]],
  ["Treasure Reef Seafood Export", "Export buyer", "Kingston", ["Conch", "Lobster"], 45, [900000, 1600000]],
  ["Chef Nadine's Kitchen", "Caterer", "Portmore", ["Shrimp", "Fish", "Vegetables"], 21, [35000, 80000]],
  ["Ridge View Guest House", "Hotel / Resort", "Mandeville", ["Fish", "Vegetables", "Fruits"], 14, [30000, 65000]],
  ["Coastline Supermarket", "Supermarket / Retail", "Falmouth", ["Fish", "Shrimp", "Vegetables"], 14, [110000, 190000]],
  ["Yardie Wings & Things", "Restaurant", "Spanish Town", ["Shrimp", "Fish"], 10, [20000, 45000]],
  ["St. Bess Seafood Shack", "Restaurant", "Black River", ["Crab", "Shrimp", "Fish"], 7, [25000, 50000]],
  ["Garden Fresh Distributors", "Wholesaler / Distributor", "May Pen", ["Vegetables", "Fruits", "Ground provisions"], 14, [200000, 380000]],
  ["Ocean Pearl Restaurant", "Restaurant", "Negril", ["Lobster", "Shrimp", "Fish"], 10, [50000, 110000]],
  ["Mrs. Gordon (private events)", "Individual", "Kingston", ["Shrimp", "Lobster"], 60, [15000, 40000]],
  ["Highgate Primary School", "Institution (school, hospital)", "St. Mary", ["Fish", "Ground provisions", "Vegetables"], 30, [25000, 50000]],
];

// How each customer's buying has gone: most steady, some slipping or gone,
// a few brand new, two never bought.
const patterns = ["steady", "steady", "steady", "slipping", "steady", "steady", "steady", "lapsed", "steady", "steady", "late", "steady", "atrisk", "steady", "steady", "new", "lapsed", "steady", "atrisk", "late", "steady", "new", "none", "none"];
let invoiceNo = 4100;
const sales = [];

customers.forEach(([name, segment, city, interests, cadence, [lo, hi]], i) => {
  const owner = i % 7 === 6 ? null : reps[i % reps.length];
  const pattern = patterns[i];
  const startAgo = pattern === "new" ? between(10, 25) : between(240, 365);
  const stopAgo = { lapsed: between(110, 200), atrisk: between(50, 80), slipping: between(18, 30), late: Math.round(cadence * 2.2) }[pattern] || between(0, Math.min(5, cadence));
  const c = db.customers.insert({
    name,
    contactName: pick(["Tanya", "Dwayne", "Marsha", "Ricardo", "Simone", "Courtney", "Damion", "Latoya", "Patrick", "Nicole"]) + " " + pick(["Thompson", "Johnson", "Clarke", "Morgan", "Henry", "Gordon", "Lewis", "Stewart", "Grant"]),
    contactTitle: segment === "Hotel / Resort" ? "Executive Chef" : segment.startsWith("Super") || segment.startsWith("Whole") ? "Purchasing Manager" : segment.startsWith("Institution") ? "Kitchen Supervisor" : "Owner",
    email: `orders${i + 1}@${name.toLowerCase().replace(/[^a-z]+/g, "").slice(0, 14)}.example.com`,
    phone: `876-555-${String(1100 + i * 7).padStart(4, "0")}`,
    altPhone: "",
    address: `${between(1, 120)} ${pick(["Harbour", "Main", "Ocean", "King", "Church", "Market", "Beach"])} ${pick(["Street", "Road", "Drive"])}`,
    city,
    country: "Jamaica",
    segment,
    interests,
    tags: [cadence <= 7 ? "weekly order" : cadence <= 14 ? "fortnightly order" : "occasional", ...(rand() < 0.3 ? ["cash on delivery"] : [])],
    ownerId: owner ? owner.id : "",
    quickbooksName: pattern === "none" ? "" : name,
    notes: rand() < 0.5 ? `Prefers delivery ${pick(["Tuesday", "Thursday", "Friday"])} mornings before 10am.` : "",
    source: pattern === "none" ? "manual" : "quickbooks",
    createdBy: manager.id,
    createdAt: iso(dayAgo(startAgo + 5)),
  });
  if (pattern !== "none") {
    for (let ago = startAgo; ago >= stopAgo; ago -= Math.max(3, cadence + between(-2, 3))) {
      sales.push({
        customerId: c.id,
        date: dayAgo(ago),
        amount: between(lo, hi),
        number: String(invoiceNo++),
        txnType: "Invoice",
        memo: interests.slice(0, 2).join(", "),
        repId: c.ownerId,
        source: "quickbooks",
        importBatch: "IMP-DEMO",
        createdBy: manager.id,
        createdAt: iso(today, 8),
      });
    }
  }
});
db.sales.insertMany(sales.sort((a, b) => a.date.localeCompare(b.date)));
const allCustomers = db.customers.all();

// Pipeline deals: some open, plus a year of won and lost history.
const dealIdeas = [
  ["Weekly shrimp & snapper supply", "Recurring supply", ["Shrimp", "Fish"]],
  ["Lobster season contract", "Contract / tender", ["Lobster"]],
  ["Christmas function seafood order", "One-time order", ["Shrimp", "Fish", "Lobster"]],
  ["Fresh produce listing", "Recurring supply", ["Vegetables", "Fruits"]],
  ["School feeding programme tender", "Contract / tender", ["Fish", "Ground provisions"]],
  ["Conch export shipment", "One-time order", ["Conch"]],
  ["Hotel buffet supply – peak season", "Recurring supply", ["Shrimp", "Fish", "Fruits"]],
  ["Ground provisions monthly order", "Recurring supply", ["Ground provisions"]],
];
const lostReasons = config.LOST_REASONS;
for (let i = 0; i < 34; i++) {
  const c = pick(allCustomers);
  const [title, dealType, interests] = pick(dealIdeas);
  const owner = c.ownerId ? db.users.get(c.ownerId) : pick(reps);
  const r = rand();
  let stage;
  if (i < 14) stage = pick(["new", "qualified", "samples", "quote", "negotiation", "quote", "samples"]);
  else stage = r < 0.62 ? "won" : "lost";
  const createdAgo = stage === "won" || stage === "lost" ? between(10, 340) : between(3, 60);
  const closedAgo = Math.max(0, createdAgo - between(7, 45));
  const value = between(8, 90) * 10000;
  const createdAt = iso(dayAgo(createdAgo));
  const closedAt = stage === "won" || stage === "lost" ? iso(dayAgo(closedAgo), 15) : "";
  const deal = db.deals.insert({
    title,
    customerId: c.id,
    leadId: "",
    value,
    stage,
    dealType,
    interests,
    expectedClose: stage === "won" || stage === "lost" ? "" : time.addDays(today, between(-10, 40)),
    ownerId: owner.id,
    notes: "",
    stageChangedAt: closedAt || iso(dayAgo(between(0, createdAgo))),
    closedAt,
    lostReason: stage === "lost" ? pick(lostReasons) : "",
    createdBy: owner.id,
    createdAt,
    updatedAt: closedAt || createdAt,
  });
  db.activities.insert({ type: "system", direction: "", summary: `Deal opened: ${title}`, occurredAt: createdAt, userId: owner.id, system: true, customerId: c.id, leadId: "", dealId: deal.id, createdAt });
  if (closedAt) {
    db.activities.insert({ type: "system", direction: "", summary: `Stage changed: Negotiation → ${stage === "won" ? "Won" : "Lost"}`, occurredAt: closedAt, userId: owner.id, system: true, customerId: c.id, leadId: "", dealId: deal.id, createdAt: closedAt });
  }
}

// Leads at different points.
const leadNames = [
  ["Turtle Bay Beach Club", "Hotel / Resort", "Negril", "Trade show / expo"],
  ["Jerk Hut Express", "Restaurant", "Kingston", "Walk-in"],
  ["Kingston Fine Foods", "Supermarket / Retail", "Kingston", "Referral"],
  ["Westmoreland High School", "Institution (school, hospital)", "Savanna-la-Mar", "Cold outreach"],
  ["Cove Island Charters", "Caterer", "Montego Bay", "Social media"],
  ["Spice Route Kitchen", "Restaurant", "Ocho Rios", "Website"],
  ["Atlantic Seafood Buyers (Miami)", "Export buyer", "Miami", "Trade show / expo"],
  ["Brown's Wholesale", "Wholesaler / Distributor", "Mandeville", "Referral"],
  ["Sandy Bank Restaurant", "Restaurant", "Treasure Beach", "Phone inquiry"],
  ["Luxe Villas Concierge", "Hotel / Resort", "Ocho Rios", "Social media"],
  ["Mother's Kitchen Caterers", "Caterer", "Spanish Town", "Walk-in"],
  ["Paradise Plaza Supermarket", "Supermarket / Retail", "Montego Bay", "Cold outreach"],
];
const statuses = ["new", "new", "contacted", "contacted", "qualified", "qualified", "unqualified", "new", "contacted", "qualified", "converted", "new"];
leadNames.forEach(([name, segment, city, source], i) => {
  const owner = i % 5 === 0 ? null : reps[i % reps.length];
  const createdAgo = between(1, 75);
  const lead = db.leads.insert({
    name,
    contactName: pick(["Rohan", "Kimberly", "Omar", "Sasha", "Delroy", "Tamara"]) + " " + pick(["Bailey", "Powell", "Reid", "Francis", "Wright"]),
    email: `info@${name.toLowerCase().replace(/[^a-z]+/g, "").slice(0, 14)}.example.com`,
    phone: `876-555-${String(2200 + i * 13).padStart(4, "0")}`,
    city,
    segment,
    interests: pick([["Shrimp", "Fish"], ["Lobster", "Conch"], ["Vegetables", "Fruits"], ["Fish", "Ground provisions"]]),
    source,
    estimatedValue: between(5, 60) * 10000,
    ownerId: owner ? owner.id : "",
    notes: "",
    status: statuses[i] === "converted" ? "qualified" : statuses[i],
    customerId: "",
    convertedAt: "",
    createdBy: (owner || manager).id,
    createdAt: iso(dayAgo(createdAgo)),
  });
  if (statuses[i] !== "new") {
    db.activities.insert({
      type: pick(["call", "whatsapp", "visit"]),
      direction: "outbound",
      summary: pick(["Introduced Sealand and sent our price list.", "Spoke with the owner; interested in a trial order next month.", "Dropped off samples of shrimp and snapper.", "Asked for a quote for weekly deliveries."]),
      occurredAt: iso(dayAgo(Math.max(0, createdAgo - between(1, 10)))),
      userId: (owner || manager).id,
      system: false,
      customerId: "",
      leadId: lead.id,
      dealId: "",
    });
  }
});

// Communication history on customers.
const notes = [
  ["call", "outbound", "Took this week's order. Asked if we can deliver before 9am Friday."],
  ["whatsapp", "inbound", "Sent photos of today's catch; they want 20 lb of snapper."],
  ["visit", "outbound", "Visited the kitchen, met the new chef. Happy with quality, wants better pricing on shrimp."],
  ["email", "outbound", "Sent updated price list for the season."],
  ["call", "inbound", "Complaint: one box of shrimp arrived soft. Credited and replaced next day."],
  ["meeting", "outbound", "Reviewed the year with the purchasing manager; open to adding fresh produce."],
  ["whatsapp", "outbound", "Reminder about Thursday cut-off for weekend orders."],
];
allCustomers.forEach((c) => {
  const n = between(1, 5);
  for (let k = 0; k < n; k++) {
    const [type, direction, summary] = pick(notes);
    db.activities.insert({
      type,
      direction,
      summary,
      occurredAt: iso(dayAgo(between(0, 120)), between(8, 17)),
      userId: c.ownerId || manager.id,
      system: false,
      customerId: c.id,
      leadId: "",
      dealId: "",
    });
  }
});

// Follow-ups for everyone: some overdue, some today, some coming up.
const taskIdeas = ["Call for this week's order", "Send price list", "Check on last delivery", "Chase quote decision", "Book tasting with chef", "Confirm Christmas order quantities"];
[...new Set(reps.concat(manager))].forEach((u) => {
  const mine = allCustomers.filter((c) => c.ownerId === u.id);
  for (let k = 0; k < 6; k++) {
    const c = mine.length ? pick(mine) : pick(allCustomers);
    db.tasks.insert({
      title: pick(taskIdeas),
      notes: "",
      dueDate: time.addDays(today, between(-4, 12)),
      priority: rand() < 0.2 ? "high" : "normal",
      repeat: k === 0 ? "weekly" : "none",
      assignedTo: u.id,
      customerId: c.id,
      leadId: "",
      dealId: "",
      done: false,
      completedAt: "",
      completedBy: "",
      createdBy: u.id,
    });
  }
});

// A week of sample security-log entries, so the owner's Security page shows
// what it records: sign-ins, client records opened, a download, a mistyped
// password and one unusual-activity alert.
const owner = db.users.all().find((u) => u.role === "admin");
const devices = {
  phone: "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36",
  laptop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
};
const fakeReq = (kind, ip) => ({ ip, get: (h) => (h.toLowerCase() === "user-agent" ? devices[kind] : "") });
const at = (daysAgo, hour) => iso(dayAgo(daysAgo), hour);
const lastLogin = new Map();
const logAs = (user, daysAgo, hour, action, target, detail, kind = "phone") => {
  const entry = audit.log(fakeReq(kind, `192.0.2.${10 + team.indexOf(user) + 1}`), action, target, detail, { as: user, at: at(daysAgo, hour) });
  if (action === "login.ok" && entry.at > (lastLogin.get(user.id) || "")) lastLogin.set(user.id, entry.at);
};
const visible = (u) => allCustomers.filter((c) => c.ownerId === u.id);
const sampleLog = [];
for (let d = 6; d >= 1; d--) {
  if (owner) sampleLog.push(() => logAs(owner, d, 8, "login.ok", null, "", "laptop"));
  team.filter((u) => !owner || u.id !== owner.id).forEach((u) => {
    if (u.role === "rep" && d % 3 === 0) return;
    sampleLog.push(() => logAs(u, d, between(7, 9), "login.ok", null, "", u.role === "manager" ? "laptop" : "phone"));
    const mine = u.role === "rep" ? visible(u) : allCustomers;
    for (let k = 0; k < between(2, 5); k++) {
      const c = pick(mine.length ? mine : allCustomers);
      sampleLog.push(() => logAs(u, d, between(9, 16), "record.viewed", { kind: "customer", id: c.id, label: c.name }));
    }
  });
}
{
  const mistyped = team[team.length - 1];
  sampleLog.push(() => audit.log(fakeReq("phone", "198.51.100.23"), "login.failed", null, "Wrong password", { as: mistyped, at: at(4, 7) }));
  // Only people with limited access set off the unusual-activity alert.
  const watched = team.filter((u) => u.role !== "admin").pop();
  if (watched) sampleLog.push(() => logAs(watched, 3, 15, "alert.bulk_views", { kind: "user", id: watched.id, label: watched.name }, "43 different client records opened within an hour"));
}
if (owner) sampleLog.push(() => logAs(owner, 2, 17, "data.export", { kind: "file", id: "sealand-customers.csv", label: "sealand-customers.csv" }, `${allCustomers.length} rows`, "laptop"));
sampleLog.forEach((write) => write());
for (const [id, lastLoginAt] of lastLogin) db.users.update(id, { lastLoginAt });

console.log(`Sample data added: ${allCustomers.length} customers, ${sales.length} invoices, ${db.deals.all().length} deals, ${db.leads.all().length} leads.`);
console.log(`Sample team logins (password "${DEMO_PASSWORD}"): ${team.map((u) => u.email).join(", ")}`);
console.log("Now start the CRM with npm start (or restart it if it was already running).");
