// What each Home shows: at most three cards, in the order the work happens, and one clear
// next step on each. Everything comes from the shop's own records.
const roles = require('./roles');
const orders = require('./orders');
const staffLib = require('./staff');
const announce = require('./announce');
const finance = require('./finance');
const purchasing = require('./purchasing');
const ws = require('./workspace');
const { weekLine } = require('./chart');
const { jmToday, jmDayStartIso, addDays, clock, now } = require('./util');

const REORDER_NOTE = 'Reorder list'; // drafts made from the reorder list carry this note

// greeting by Jamaica time: morning before 12, afternoon 12 to 4:59, evening from 5
function greeting(d = new Date()) {
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Jamaica', hour: 'numeric', hourCycle: 'h23' }).format(d));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
const longDate = (d = new Date()) => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Jamaica', weekday: 'long', day: 'numeric', month: 'long' }).format(d).replace(',', '');

// "It's closing time" once the owner's closing time has passed (only if they set one)
function closingNow(cfg, d = new Date()) {
  if (!cfg.closingTime) return false;
  const hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Jamaica', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
  return hm >= cfg.closingTime;
}

// the quiet lines under the cards: one unread announcement, one note from the last shift
function quietLines(db, user) {
  const unread = announce.list(db, user.id).find((n) => !n.seen);
  const since = new Date(Date.now() - 18 * 3600000).toISOString();
  const note = staffLib.handovers(db, since, 5).find((h) => h.user_id !== user.id && h.handover_note);
  return { unread: unread || null, note: note || null };
}

// ---- the reorder list: draft purchase orders made from it, one per supplier
function reorderList(db) {
  const drafts = db.prepare(`SELECT p.*, s.name AS supplier_name FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id
    WHERE p.status = 'draft' AND p.note = ? ORDER BY s.name`).all(REORDER_NOTE);
  return drafts.map((po) => ({ ...po, lines: purchasing.linesOf(db, po.id) })).filter((po) => po.lines.length);
}
function inReorderList(db) {
  return new Set(db.prepare(`SELECT l.product_id FROM po_lines l JOIN purchase_orders p ON p.id = l.po_id WHERE p.status = 'draft' AND p.note = ?`).all(REORDER_NOTE).map((r) => r.product_id));
}
const running = (db, cfg) => { const listed = inReorderList(db); return purchasing.reorder(db, cfg).map((p) => ({ ...p, listed: listed.has(p.id) })); };
// deliveries coming: approved, ordered or partly received, the latest first in line
function deliveries(db) {
  const today = jmToday();
  return db.prepare(`SELECT p.*, s.name AS supplier_name,
      (SELECT COALESCE(SUM(qty), 0) FROM po_lines WHERE po_id = p.id) AS units,
      (SELECT COALESCE(SUM(received), 0) FROM po_lines WHERE po_id = p.id) AS received_units
    FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id WHERE p.status IN ('approved','sent','partial')
    ORDER BY COALESCE(p.expected_on, '9999'), p.number`).all().map((p) => ({ ...p, late: !!(p.expected_on && p.expected_on < today), dueToday: p.expected_on === today }));
}

// ---- the owner's three numbers and this week
function today(db, cfg) {
  const t0 = jmDayStartIso(jmToday());
  const s = finance.summary(db, jmToday(), jmToday());
  const b = orders.board(db);
  const team = staffLib.onTheClock(db).map((x) => ({ ...x, first: staffLib.firstName(x.name), initials: staffLib.initials(x.name), since: clock(x.clock_in) }));
  return { sales: s, t0, waiting: { fresh: b.fresh.length, preparing: b.preparing.length, ready: b.ready.length, total: b.toPrepare.length + b.ready.length }, team };
}
function week(db) {
  const to = jmToday(), from = addDays(to, -6);
  const days = finance.daily(db, from, to);
  const best = finance.bestSellers(db, from, to, 5).map((r) => {
    const p = db.prepare('SELECT image, image_match, subject, category, level FROM products WHERE id = ?').get(r.product_id) || {};
    return { ...r, ...p, name: r.name };
  });
  return { chart: weekLine(days), best, from, to };
}

// the owner's decisions only, oldest problem first
const needs = (db, cfg, user) => ws.tasks(db, cfg, user).filter((t) => t.decision);

function forUser(db, cfg, user) {
  const kind = roles.homeKind(user);
  const can = (p) => roles.can(user, p);
  const mine = staffLib.openShift(db, user.id);
  const base = {
    kind, hello: greeting(), date: longDate(), since: mine ? clock(mine.clock_in) : '',
    closing: !!mine && closingNow(cfg), ...quietLines(db, user),
  };
  if (kind === 'counter') {
    orders.expireStale(db, cfg);
    return { ...base, board: orders.board(db) };
  }
  if (kind === 'stock') return { ...base, low: running(db, cfg).slice(0, 6), deliveries: deliveries(db).slice(0, 4), list: reorderList(db), suppliers: purchasing.listSuppliers(db) };
  if (kind === 'owner' || kind === 'manager') return { ...base, today: today(db, cfg), needs: needs(db, cfg, user), week: week(db) };
  if (kind === 'finance') {
    const month = finance.summary(db, jmToday().slice(0, 8) + '01', jmToday());
    return { ...base, today: today(db, cfg), month, bills: finance.invoiceTotals(db), needs: ws.tasks(db, cfg, user), week: week(db) };
  }
  if (kind === 'purchasing') return { ...base, needs: ws.tasks(db, cfg, user), low: running(db, cfg).slice(0, 6), pos: purchasing.listPos(db, { status: 'open', limit: 5 }).rows, suppliers: purchasing.listSuppliers(db) };
  if (kind === 'service') {
    const cases = require('./cases');
    return { ...base, needs: ws.tasks(db, cfg, user), cases: cases.list(db, { status: 'active', limit: 5 }).rows, CASE_STATUS: cases.STATUS };
  }
  if (kind === 'hr') {
    const people = require('./people');
    const ts = staffLib.timesheet(db);
    return { ...base, needs: [...ws.tasks(db, cfg, user), ...people.hrTasks(db).filter((t) => !t.ownerOnly && !/time-off/.test(t.title))].slice(0, 8), team: today(db, cfg).team, hours: ts };
  }
  return base;
}

module.exports = { forUser, greeting, longDate, closingNow, reorderList, inReorderList, running, deliveries, today, week, needs, REORDER_NOTE };
