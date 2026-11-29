// Numbers for the owner (CEO) dashboard. Days are Jamaica calendar days.
const { jmToday, jmDayStartIso, addDays, jmDay } = require('./util');
const { REVENUE } = require('./orders');

const inList = REVENUE.map(() => '?').join(',');

function revenueBetween(db, fromIso, toIso) {
  return db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(total_cents), 0) AS cents FROM orders
    WHERE status IN (${inList}) AND paid_at >= ? AND paid_at < ?`).get(...REVENUE, fromIso, toIso);
}

function overview(db, cfg) {
  const today = jmToday();
  const tomorrowStart = jmDayStartIso(addDays(today, 1));
  const span = (days) => revenueBetween(db, jmDayStartIso(addDays(today, -(days - 1))), tomorrowStart);

  const todayRev = span(1);
  const week = span(7);
  const month = span(30);
  const prevMonth = revenueBetween(db, jmDayStartIso(addDays(today, -59)), jmDayStartIso(addDays(today, -29)));

  const awaiting = db.prepare("SELECT status, COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents FROM orders WHERE status IN ('paid','ready') GROUP BY status").all();
  const toPrepare = awaiting.find((a) => a.status === 'paid') || { n: 0, cents: 0 };
  const ready = awaiting.find((a) => a.status === 'ready') || { n: 0, cents: 0 };
  const collectedToday = db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'collected' AND collected_at >= ?").get(jmDayStartIso(today)).n;

  // daily revenue, last 30 days
  const from30 = jmDayStartIso(addDays(today, -29));
  const rows = db.prepare(`SELECT paid_at, total_cents FROM orders WHERE status IN (${inList}) AND paid_at >= ? AND paid_at < ?`).all(...REVENUE, from30, tomorrowStart);
  const byDay = new Map();
  for (let i = 29; i >= 0; i--) byDay.set(addDays(today, -i), { cents: 0, orders: 0 });
  for (const r of rows) { const d = byDay.get(jmDay(r.paid_at)); if (d) { d.cents += r.total_cents; d.orders++; } }
  const daily = [...byDay].map(([day, v]) => ({ day, ...v }));

  const byCategory = db.prepare(`SELECT i.category, SUM(i.qty) AS qty, SUM(i.line_cents) AS cents FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.status IN (${inList}) AND o.paid_at >= ? GROUP BY i.category ORDER BY cents DESC`).all(...REVENUE, from30);
  const topItems = db.prepare(`SELECT i.name, i.level, SUM(i.qty) AS qty, SUM(i.line_cents) AS cents FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.status IN (${inList}) AND o.paid_at >= ? GROUP BY i.product_id ORDER BY qty DESC, cents DESC LIMIT 8`).all(...REVENUE, from30);
  const lowStock = db.prepare('SELECT * FROM products WHERE active = 1 AND counted = 1 AND qty <= ? ORDER BY qty, name LIMIT 20').all(cfg.lowStockThreshold);
  const oldUncollected = db.prepare("SELECT * FROM orders WHERE status IN ('paid','ready') AND paid_at < ? ORDER BY paid_at LIMIT 20")
    .all(new Date(Date.now() - 7 * 86400000).toISOString());
  const attention = db.prepare("SELECT * FROM orders WHERE attention <> '' AND status IN ('paid','ready') ORDER BY paid_at").all();
  const refunded30 = db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents FROM orders WHERE status = 'refunded' AND closed_at >= ?").get(from30);
  const activity = db.prepare("SELECT * FROM events WHERE type <> 'user.login' ORDER BY id DESC LIMIT 12").all();

  return {
    today: todayRev, week, month, prevMonth,
    avgOrder: month.orders ? Math.round(month.cents / month.orders) : 0,
    toPrepare, ready, collectedToday, daily, byCategory, topItems, lowStock, oldUncollected, attention, refunded30, activity,
  };
}

module.exports = { overview, revenueBetween };

// ---- the owner's home cards (all from real order data, nothing estimated)
function ownerHome(db, categories = []) {
  const { jmToday: today0, jmDayStartIso: start, addDays: add } = require('./util');
  const today = today0();
  const t0 = start(today), t1 = start(add(today, 1));
  const one = (sql, ...a) => db.prepare(sql).get(...a);
  const paidToday = one(`SELECT COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents FROM orders WHERE status IN ('paid','ready','collected') AND paid_at >= ? AND paid_at < ?`, t0, t1);
  const days = [];
  for (let i = 13; i >= 0; i--) days.push(add(today, -i));
  const rows = db.prepare(`SELECT paid_at FROM orders WHERE status IN ('paid','ready','collected','refunded') AND paid_at >= ?`).all(start(days[0]));
  const count = new Map(days.map((d) => [d, 0]));
  const { jmDay } = require('./util');
  rows.forEach((r) => { const d = jmDay(r.paid_at); if (count.has(d)) count.set(d, count.get(d) + 1); });
  const byCat = db.prepare(`SELECT i.category, SUM(i.qty) AS qty FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.status IN ('paid','ready','collected') AND o.paid_at >= ? GROUP BY i.category`).all(start(add(today, -29)));
  const order = categories.length ? categories : byCat.map((c) => c.category);
  return {
    ordersToday: paidToday.n,
    paidTodayCents: paidToday.cents,
    waiting: one("SELECT COUNT(*) AS n FROM orders WHERE status = 'ready'").n,
    toPrepare: one("SELECT COUNT(*) AS n FROM orders WHERE status = 'paid'").n,
    handedToday: one("SELECT COUNT(*) AS n FROM orders WHERE status = 'collected' AND collected_at >= ? AND collected_at < ?", t0, t1).n,
    days: days.map((d) => ({ day: d, n: count.get(d) })),
    byCategory: order.map((c) => ({ category: c, qty: (byCat.find((x) => x.category === c) || {}).qty || 0 })).filter((c) => c.qty > 0),
    lowStock: db.prepare('SELECT * FROM products WHERE active = 1 AND counted = 1 ORDER BY qty, name LIMIT 6').all(),
  };
}
module.exports.ownerHome = ownerHome;
