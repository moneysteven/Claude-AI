// Numbers for the dashboard and reports: customer purchase history and
// retention, sales performance per representative, pipeline totals.
//
// A "purchase" is any day a customer bought from Sealand: an invoice or
// sales receipt (imported from QuickBooks or logged in the CRM), or a deal
// marked Won. Revenue figures come from invoices/sales only, so won deals
// that are later invoiced in QuickBooks are never counted twice.

const db = require("./db");
const config = require("./config");
const access = require("./access");
const time = require("./time");

const RETENTION_STATUSES = [
  { key: "new", label: "New", icon: "✦", tone: "good" },
  { key: "active", label: "Active", icon: "✓", tone: "good" },
  { key: "at-risk", label: "At risk", icon: "!", tone: "warning" },
  { key: "lapsed", label: "Lapsed", icon: "✕", tone: "critical" },
  { key: "prospect", label: "No purchases yet", icon: "○", tone: "neutral" },
];

function retentionStatus(st, ref) {
  if (!st.lastPurchase) return "prospect";
  if (st.daysSince > config.RETENTION_LAPSED_DAYS) return "lapsed";
  if (st.daysSince > config.RETENTION_ACTIVE_DAYS) return "at-risk";
  if (time.daysBetween(st.firstPurchase, ref) <= config.NEW_CUSTOMER_DAYS) return "new";
  return "active";
}

function emptyStats() {
  return {
    revenue: 0,
    revenue90: 0,
    saleCount: 0,
    wonValue: 0,
    wonCount: 0,
    openDeals: 0,
    openValue: 0,
    dateSet: new Set(),
  };
}

// Purchase history and retention status for every customer, keyed by id.
function customerStats(ref = time.today()) {
  const map = new Map();
  const get = (id) => {
    if (!map.has(id)) map.set(id, emptyStats());
    return map.get(id);
  };
  const from90 = time.addDays(ref, -89);

  for (const s of db.sales.all()) {
    if (!s.customerId) continue;
    const st = get(s.customerId);
    st.revenue += s.amount;
    st.saleCount++;
    if (s.date >= from90 && s.date <= ref) st.revenue90 += s.amount;
    if (s.amount > 0) st.dateSet.add(s.date);
  }
  for (const d of db.deals.all()) {
    if (!d.customerId) continue;
    const st = get(d.customerId);
    if (d.stage === "won" && d.closedAt) {
      st.wonValue += d.value;
      st.wonCount++;
      st.dateSet.add(time.localDate(d.closedAt));
    } else if (config.stage(d.stage).open) {
      st.openDeals++;
      st.openValue += d.value;
    }
  }

  for (const c of db.customers.all()) {
    const st = get(c.id);
    const dates = [...st.dateSet].filter((x) => x && x <= ref).sort();
    delete st.dateSet;
    st.purchaseDates = dates;
    st.purchaseCount = dates.length;
    st.firstPurchase = dates[0] || "";
    st.lastPurchase = dates[dates.length - 1] || "";
    st.daysSince = st.lastPurchase ? time.daysBetween(st.lastPurchase, ref) : null;
    // A usual reorder rhythm needs at least three purchase days to be meaningful.
    st.avgInterval = dates.length >= 3 ? Math.max(1, Math.round(time.daysBetween(dates[0], dates[dates.length - 1]) / (dates.length - 1))) : null;
    st.status = retentionStatus(st, ref);
    st.overdueReorder =
      st.avgInterval !== null && st.daysSince > Math.max(Math.round(st.avgInterval * 1.5), st.avgInterval + 3);
  }
  for (const [id, st] of map) if (st.dateSet) map.delete(id); // sales/deals for deleted customers
  return map;
}

// "Due to reorder": a regular buyer who is well past their usual rhythm and
// hasn't lapsed yet (Active, New or At risk). The dashboard and the retention
// report both use this, so their counts always agree.
function isDueToReorder(st) {
  return Boolean(st && st.overdueReorder && ["new", "active", "at-risk"].includes(st.status));
}

function retentionMeta(key) {
  return RETENTION_STATUSES.find((s) => s.key === key) || RETENTION_STATUSES[4];
}

// ---------- retention report ----------

function retentionReport({ ownerId = "", segment = "" } = {}, ref = time.today()) {
  const stats = customerStats(ref);
  const customers = db.customers
    .all()
    .filter((c) => (!ownerId || c.ownerId === ownerId) && (!segment || c.segment === segment));
  const rows = customers.map((c) => ({ customer: c, stats: stats.get(c.id) }));

  const counts = Object.fromEntries(RETENTION_STATUSES.map((s) => [s.key, 0]));
  for (const r of rows) counts[r.stats.status]++;

  const buyers = rows.filter((r) => r.stats.purchaseCount >= 1);
  const repeaters = buyers.filter((r) => r.stats.purchaseCount >= 2);

  // 90-day retention: of the customers who bought 91-180 days ago, how many
  // have bought again in the last 90 days?
  const prevFrom = time.addDays(ref, -179);
  const prevTo = time.addDays(ref, -90);
  const curFrom = time.addDays(ref, -89);
  const base = rows.filter((r) => r.stats.purchaseDates.some((d) => d >= prevFrom && d <= prevTo));
  const retained = base.filter((r) => r.stats.purchaseDates.some((d) => d >= curFrom && d <= ref));

  // Customers buying each month, split into first-time and returning.
  const months = time.lastMonths(ref, 12).map((key) => {
    let fresh = 0;
    let returning = 0;
    for (const r of buyers) {
      if (!r.stats.purchaseDates.some((d) => time.monthKey(d) === key)) continue;
      if (time.monthKey(r.stats.firstPurchase) === key) fresh++;
      else returning++;
    }
    return { key, label: time.monthLabel(key), labelLong: time.monthLabel(key, true), new: fresh, returning };
  });

  const segments = config.SEGMENTS.map((name) => {
    const seg = rows.filter((r) => r.customer.segment === name);
    const active = seg.filter((r) => r.stats.status === "active" || r.stats.status === "new").length;
    const buying = seg.filter((r) => r.stats.purchaseCount > 0).length;
    return {
      name,
      total: seg.length,
      active,
      atRisk: seg.filter((r) => r.stats.status === "at-risk").length,
      lapsed: seg.filter((r) => r.stats.status === "lapsed").length,
      activeShare: buying ? active / buying : null,
      revenue90: seg.reduce((sum, r) => sum + r.stats.revenue90, 0),
    };
  }).filter((s) => s.total > 0);

  const byValue = (a, b) => b.stats.revenue + b.stats.wonValue - (a.stats.revenue + a.stats.wonValue);
  return {
    total: rows.length,
    counts,
    buyers: buyers.length,
    repeatRate: buyers.length ? repeaters.length / buyers.length : null,
    retention90: { base: base.length, retained: retained.length, rate: base.length ? retained.length / base.length : null },
    months,
    segments,
    dueToReorder: rows.filter((r) => isDueToReorder(r.stats)).sort(byValue),
    // Customers to call: at risk, due to reorder, or both (counted once).
    needAttention: rows.filter((r) => r.stats.status === "at-risk" || isDueToReorder(r.stats)).length,
    atRisk: rows.filter((r) => r.stats.status === "at-risk").sort(byValue),
    lapsed: rows.filter((r) => r.stats.status === "lapsed").sort(byValue),
  };
}

// ---------- sales performance ----------

function inRange(day, from, to) {
  return Boolean(day) && day >= from && day <= to;
}

function closedDay(deal) {
  return deal.closedAt ? time.localDate(deal.closedAt) : "";
}

function salesReport({ from, to, repIds = null }, ref = time.today()) {
  const include = (id) => !repIds || repIds.includes(id);
  const deals = db.deals.all();
  const sales = db.sales.all();
  const leads = db.leads.all();
  const activities = db.activities.all();
  const months = time.monthsCovered(from, to);

  const people = db.users
    .all()
    .filter((u) => include(u.id))
    .filter((u) => u.active || deals.some((d) => d.ownerId === u.id && inRange(closedDay(d), from, to)) || sales.some((s) => s.repId === u.id && inRange(s.date, from, to)));

  const rowFor = (id, user) => {
    const won = deals.filter((d) => d.ownerId === id && d.stage === "won" && inRange(closedDay(d), from, to));
    const lost = deals.filter((d) => d.ownerId === id && d.stage === "lost" && inRange(closedDay(d), from, to));
    const open = deals.filter((d) => d.ownerId === id && config.stage(d.stage).open);
    const wonValue = won.reduce((s, d) => s + d.value, 0);
    const salesValue = sales.filter((s) => s.repId === id && inRange(s.date, from, to)).reduce((s, x) => s + x.amount, 0);
    const cycles = won.map((d) => time.daysBetween(time.localDate(d.createdAt), closedDay(d))).filter((n) => n >= 0);
    const target = user ? (user.monthlyTarget || 0) * months : 0;
    const achieved = config.TARGET_BASIS === "sales" ? salesValue : wonValue;
    return {
      id,
      user,
      name: user ? user.name : "Not assigned to anyone",
      target,
      achieved,
      attainment: target > 0 ? achieved / target : null,
      wonValue,
      wonCount: won.length,
      lostCount: lost.length,
      winRate: won.length + lost.length ? won.length / (won.length + lost.length) : null,
      avgDeal: won.length ? wonValue / won.length : null,
      avgCycle: cycles.length ? Math.round(cycles.reduce((a, b) => a + b, 0) / cycles.length) : null,
      salesValue,
      openCount: open.length,
      openValue: open.reduce((s, d) => s + d.value, 0),
      weighted: open.reduce((s, d) => s + (d.value * config.stage(d.stage).probability) / 100, 0),
      activities: activities.filter((a) => !a.system && a.userId === id && inRange(time.localDate(a.occurredAt), from, to)).length,
      leadsNew: leads.filter((l) => l.ownerId === id && inRange(time.localDate(l.createdAt), from, to)).length,
      leadsConverted: leads.filter((l) => l.ownerId === id && l.convertedAt && inRange(time.localDate(l.convertedAt), from, to)).length,
    };
  };

  // Everyone on a target or with something to show; managers and admins who
  // don't sell are left out of the leaderboard.
  const hasFigures = (r) => r.target || r.wonCount || r.lostCount || r.salesValue || r.openCount || r.activities || r.leadsNew;
  const rows = people
    .map((u) => rowFor(u.id, u))
    .filter((r) => repIds || r.user.role === "rep" || hasFigures(r))
    .sort((a, b) => b.achieved - a.achieved || a.name.localeCompare(b.name));
  if (!repIds) {
    const orphan = rowFor("", null);
    if (orphan.wonCount || orphan.salesValue || orphan.openCount) rows.push(orphan);
  }

  const sum = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
  const totals = {
    target: sum("target"),
    achieved: sum("achieved"),
    wonValue: sum("wonValue"),
    wonCount: sum("wonCount"),
    lostCount: sum("lostCount"),
    salesValue: sum("salesValue"),
    openCount: sum("openCount"),
    openValue: sum("openValue"),
    weighted: sum("weighted"),
    activities: sum("activities"),
    leadsNew: sum("leadsNew"),
    leadsConverted: sum("leadsConverted"),
  };
  totals.attainment = totals.target > 0 ? totals.achieved / totals.target : null;
  totals.winRate = totals.wonCount + totals.lostCount ? totals.wonCount / (totals.wonCount + totals.lostCount) : null;
  totals.avgDeal = totals.wonCount ? totals.wonValue / totals.wonCount : null;

  const scoped = (ownerId) => (repIds ? repIds.includes(ownerId) : true);

  // Twelve months ending with the report's last month.
  const monthly = time.lastMonths(to, 12).map((key) => ({
    key,
    label: time.monthLabel(key),
    labelLong: time.monthLabel(key, true),
    won: deals.filter((d) => scoped(d.ownerId) && d.stage === "won" && closedDay(d) && time.monthKey(closedDay(d)) === key).reduce((s, d) => s + d.value, 0),
    sales: sales.filter((s) => scoped(s.repId) && time.monthKey(s.date) === key).reduce((s, x) => s + x.amount, 0),
  }));

  const pipeline = config.OPEN_STAGES.map((st) => {
    const ds = deals.filter((d) => d.stage === st.key && scoped(d.ownerId));
    const value = ds.reduce((s, d) => s + d.value, 0);
    return { key: st.key, label: st.label, probability: st.probability, count: ds.length, value, weighted: (value * st.probability) / 100 };
  });

  const periodLeads = leads.filter((l) => scoped(l.ownerId) && inRange(time.localDate(l.createdAt), from, to));
  const sources = config.LEAD_SOURCES.map((source) => {
    const ls = periodLeads.filter((l) => l.source === source);
    const converted = ls.filter((l) => l.status === "converted").length;
    const leadIds = new Set(ls.map((l) => l.id));
    const wonValue = deals.filter((d) => d.stage === "won" && leadIds.has(d.leadId)).reduce((s, d) => s + d.value, 0);
    return { source, count: ls.length, converted, rate: ls.length ? converted / ls.length : null, wonValue };
  }).filter((s) => s.count > 0);

  const lostDeals = deals.filter((d) => d.stage === "lost" && scoped(d.ownerId) && inRange(closedDay(d), from, to));
  const lostReasons = [...config.LOST_REASONS, ""].map((reason) => {
    const ds = lostDeals.filter((d) => (d.lostReason || "") === reason);
    return { reason: reason || "No reason given", count: ds.length, value: ds.reduce((s, d) => s + d.value, 0) };
  }).filter((r) => r.count > 0).sort((a, b) => b.count - a.count);

  return { from, to, rows, totals, monthly, pipeline, sources, lostReasons };
}

// ---------- dashboard ----------

function dashboard(user, scope, ref = time.today()) {
  const mine = scope === "me";
  const owned = (id) => !mine || id === user.id;
  const month = time.resolvePeriod("this-month", null, null, ref);

  const report = salesReport({ from: month.from, to: month.to, repIds: mine ? [user.id] : null }, ref);
  const target = mine
    ? (user.monthlyTarget || 0)
    : db.users.all().filter((u) => u.active).reduce((s, u) => s + (u.monthlyTarget || 0), 0);

  const openTasks = db.tasks.all().filter((t) => !t.done && owned(t.assignedTo));
  const stats = customerStats(ref);
  const accounts = db.customers.all().filter((c) => owned(c.ownerId));
  const atRisk = accounts.filter((c) => stats.get(c.id).status === "at-risk");
  const reorderAll = accounts
    .filter((c) => isDueToReorder(stats.get(c.id)))
    .map((c) => ({ customer: c, stats: stats.get(c.id) }))
    .sort((a, b) => b.stats.revenue - a.stats.revenue);
  const reorder = reorderAll.slice(0, 6);

  return {
    month,
    achieved: report.totals.achieved,
    wonValue: report.totals.wonValue,
    wonCount: report.totals.wonCount,
    salesValue: report.totals.salesValue,
    target,
    attainment: target > 0 ? report.totals.achieved / target : null,
    openCount: report.totals.openCount,
    openValue: report.totals.openValue,
    weighted: report.totals.weighted,
    pipeline: report.pipeline,
    overdue: openTasks.filter((t) => t.dueDate < ref).length,
    dueToday: openTasks.filter((t) => t.dueDate === ref).length,
    atRiskCount: atRisk.length,
    reorder,
    reorderCount: reorderAll.length,
    myTasks: db.tasks
      .all()
      .filter((t) => !t.done && t.assignedTo === user.id && t.dueDate <= ref)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || (b.priority === "high") - (a.priority === "high"))
      .slice(0, 10),
    upcoming: db.tasks
      .all()
      .filter((t) => !t.done && t.assignedTo === user.id && t.dueDate > ref)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5),
    recent: db.activities
      .all()
      .filter((a) => owned(a.userId))
      .slice()
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      .slice(0, 10),
    newLeads: db.leads
      .all()
      .filter((l) => l.status === "new" && (mine ? !l.ownerId || l.ownerId === user.id : true) && access.lead(user, l))
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6),
  };
}

// Follow-ups due today or overdue for one person (nav badge, reminder email).
function dueTaskCount(userId, ref = time.today()) {
  return db.tasks.all().filter((t) => !t.done && t.assignedTo === userId && t.dueDate <= ref).length;
}

module.exports = {
  RETENTION_STATUSES,
  retentionMeta,
  isDueToReorder,
  customerStats,
  retentionReport,
  salesReport,
  dashboard,
  dueTaskCount,
};
