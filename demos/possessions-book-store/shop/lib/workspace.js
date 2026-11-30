// Each role's home: what needs doing now, a few numbers that matter to that job, and
// the way into the tool. Everything comes from the shop's own records.
const roles = require('./roles');
const { jmToday, jmDayStartIso, addDays, money } = require('./util');
const stock = require('./stock');
const purchasing = require('./purchasing');
const finance = require('./finance');
const people = require('./people');
const staffLib = require('./staff');
const orders = require('./orders');

const one = (db, sql, ...a) => db.prepare(sql).get(...a);
const n = (db, sql, ...a) => one(db, sql, ...a).n;

// things waiting for someone to act; each knows which permission it needs
function tasks(db, cfg, user) {
  const can = (p) => roles.can(user, p);
  const role = roles.roleOf(user);
  const today = jmToday();
  const t0 = jmDayStartIso(today);
  const out = [];
  const add = (perm, cond, task) => { if ((!perm || can(perm)) && cond) out.push(task); };

  const flagged = db.prepare("SELECT * FROM orders WHERE attention <> '' AND status IN ('paid','ready') ORDER BY paid_at").all();
  add('products', flagged.length, { decision: true, tone: 'danger', icon: 'alert', title: `${flagged.length === 1 ? 'An online order needs' : flagged.length + ' online orders need'} you to check ${flagged.length === 1 ? 'it' : 'them'}`, meta: flagged.map((o) => `#${o.number} ${o.customer_name}`).join(', '), href: `/staff/orders/${flagged[0] && flagged[0].id}`, action: 'Check' });
  const poWait = n(db, "SELECT COUNT(*) AS n FROM purchase_orders WHERE status = 'submitted'");
  add('purchasing.approve', poWait, { decision: true, tone: 'warn', icon: 'truck', title: `${poWait} purchase ${poWait === 1 ? 'order' : 'orders'} to approve`, href: '/staff/purchasing?status=submitted', action: 'Review' });
  const retWait = n(db, "SELECT COUNT(*) AS n FROM returns WHERE status = 'requested'");
  add('returns.process', retWait, { decision: true, tone: 'warn', icon: 'undo', title: `${retWait} ${retWait === 1 ? 'return' : 'returns'} waiting for approval`, meta: 'The customer is waiting for their refund', href: '/staff/returns?status=requested', action: 'Review' });
  const leaveWait = n(db, "SELECT COUNT(*) AS n FROM leave_requests WHERE status = 'pending'");
  add('leave.approve', leaveWait, { decision: true, tone: 'warn', icon: 'calendar', title: `${leaveWait} time-off ${leaveWait === 1 ? 'request' : 'requests'} to answer`, href: '/staff/people/leave', action: 'Answer' });
  const prep = db.prepare("SELECT * FROM orders WHERE status = 'paid' ORDER BY paid_at").all();
  add('orders', prep.length && role !== 'fulfillment', { tone: 'info', icon: 'bag', title: `${prep.length} online ${prep.length === 1 ? 'order' : 'orders'} to bag`, meta: `Oldest paid ${require('./util').relLower(prep[0] && prep[0].paid_at)}`, href: '/staff', action: 'Open orders' });
  const oldReady = n(db, "SELECT COUNT(*) AS n FROM orders WHERE status = 'ready' AND ready_at < ?", new Date(Date.now() - 3 * 86400000).toISOString());
  add('orders', oldReady, { tone: 'info', icon: 'hand', title: `${oldReady} bagged ${oldReady === 1 ? 'order has' : 'orders have'} waited more than 3 days for pickup`, meta: 'Worth a WhatsApp to the customer', href: '/staff', action: 'See them' });
  const recount = db.prepare("SELECT DISTINCT p.id, p.name FROM products p JOIN stock_moves m ON m.product_id = p.id WHERE p.counted = 0 AND m.kind = 'sold' AND m.at >= ?").all(new Date(Date.now() - 14 * 86400000).toISOString());
  add('stock.edit', recount.length, { tone: 'warn', icon: 'box', title: `${recount.length} ${recount.length === 1 ? 'item sold' : 'items sold'} more than the count showed`, meta: `Count again: ${recount.slice(0, 3).map((r) => r.name).join(', ')}${recount.length > 3 ? '…' : ''}`, href: '/staff/stock', action: 'Count' });
  const expected = db.prepare("SELECT p.*, s.name AS supplier_name FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id WHERE p.status IN ('sent','partial') ORDER BY COALESCE(p.expected_on, '9999')").all();
  add('stock.edit', expected.length && role === 'inventory', { tone: 'info', icon: 'truck', title: `${expected.length} ${expected.length === 1 ? 'delivery' : 'deliveries'} expected`, meta: expected.slice(0, 3).map((p) => `PO ${p.number} ${p.supplier_name}${p.expected_on ? ' (' + p.expected_on + ')' : ''}`).join(', '), href: '/staff/inventory/receive', action: 'Receive' });
  const late = expected.filter((p) => p.expected_on && p.expected_on < today);
  add('purchasing', late.length, { decision: true, tone: 'warn', icon: 'truck', title: `${late.length} ${late.length === 1 ? 'delivery is' : 'deliveries are'} late`, meta: late.map((p) => `PO ${p.number} ${p.supplier_name}, due ${p.expected_on}`).join('; '), href: `/staff/purchasing/${late[0] && late[0].id}`, action: 'Chase' });
  const back = n(db, "SELECT COUNT(*) AS n FROM purchase_orders WHERE status = 'draft' AND decision_note <> ''");
  add('purchasing', back && role === 'purchasing', { tone: 'warn', icon: 'edit', title: `${back} purchase ${back === 1 ? 'order was' : 'orders were'} sent back for changes`, href: '/staff/purchasing?status=draft', action: 'Fix' });
  const approved = n(db, "SELECT COUNT(*) AS n FROM purchase_orders WHERE status = 'approved'");
  add('purchasing', approved && role !== 'owner', { tone: 'info', icon: 'truck', title: `${approved} approved ${approved === 1 ? 'order' : 'orders'} to send to the supplier`, href: '/staff/purchasing?status=open', action: 'Send' });
  const reorder = purchasing.reorder(db, cfg).length;
  add('purchasing', reorder && role === 'purchasing', { tone: 'info', icon: 'box', title: `${reorder} ${reorder === 1 ? 'item needs' : 'items need'} reordering`, href: '/staff/purchasing/reorder', action: 'Reorder' });
  const myCases = n(db, "SELECT COUNT(*) AS n FROM cases WHERE status = 'open' AND (assigned_to = ? OR assigned_to IS NULL)", user.id);
  add('cases', myCases && ['service', 'manager'].includes(role), { tone: 'info', icon: 'inbox', title: `${myCases} open ${myCases === 1 ? 'inquiry' : 'inquiries'} for you or nobody yet`, href: '/staff/inquiries?mine=1', action: 'Open' });
  const bills = finance.invoiceTotals(db);
  add('finance', bills.overdue.n, { decision: true, tone: 'danger', icon: 'file', title: `${bills.overdue.n} supplier ${bills.overdue.n === 1 ? 'invoice is' : 'invoices are'} overdue`, meta: money(bills.overdue.cents), href: '/staff/finance/invoices?status=overdue', action: 'Pay' });
  add('finance', bills.dueSoon.n && role === 'finance', { tone: 'warn', icon: 'calendar', title: `${bills.dueSoon.n} ${bills.dueSoon.n === 1 ? 'invoice' : 'invoices'} due within 7 days`, meta: money(bills.dueSoon.cents), href: '/staff/finance/invoices', action: 'View' });
  const cash = finance.cashFor(db, today);
  add('cashup', cash.sales.n && !cash.saved && ['manager', 'finance', 'owner'].includes(role), { tone: 'info', icon: 'wallet', title: 'Cash up the drawer at closing', meta: `${cash.sales.n} cash ${cash.sales.n === 1 ? 'sale' : 'sales'} today`, href: '/staff/finance/cash', action: 'Cash up' });
  const off = db.prepare('SELECT * FROM cash_ups WHERE day >= ? AND counted_cents <> expected_cents ORDER BY day DESC').all(addDays(today, -6));
  add('finance', off.length, { decision: true, tone: 'warn', icon: 'wallet', title: `The cash drawer didn’t match on ${off.length} ${off.length === 1 ? 'day' : 'days'} this week`, meta: off.map((c) => `${c.day}: ${c.counted_cents > c.expected_cents ? 'over' : 'short'} ${money(Math.abs(c.counted_cents - c.expected_cents))}`).join(', '), href: `/staff/finance/cash?day=${off[0] && off[0].day}`, action: 'See' });
  if (role === 'hr') for (const t of people.hrTasks(db)) if (!t.ownerOnly && !/time-off/.test(t.title)) out.push(t);
  return out;
}

// numbers per role
function numbers(db, cfg, user) {
  const role = roles.roleOf(user);
  const today = jmToday();
  const t0 = jmDayStartIso(today);
  const sold = (fromIso) => one(db, "SELECT COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents FROM orders WHERE status IN ('paid','ready','collected','refunded') AND paid_at >= ?", fromIso);
  const todayS = sold(t0);
  const monthStart = today.slice(0, 8) + '01';
  const monthS = sold(jmDayStartIso(monthStart));
  const toPrep = n(db, "SELECT COUNT(*) AS n FROM orders WHERE status = 'paid'");
  const ready = n(db, "SELECT COUNT(*) AS n FROM orders WHERE status = 'ready'");
  const sum = stock.summary(db, cfg);
  const inNow = staffLib.onTheClock(db).length;
  const k = (label, value, sub, href, attn) => ({ label, value, sub, href, attn });
  const salesToday = k('Sales today', money(todayS.cents), `${todayS.n} ${todayS.n === 1 ? 'sale' : 'sales'}, online and at the counter`, roles.can(user, 'finance') ? '/staff/finance?period=today' : null);
  if (role === 'owner') {
    const lastMonth = addDays(monthStart, -1);
    const prevSame = one(db, "SELECT COALESCE(SUM(total_cents), 0) AS cents FROM orders WHERE status IN ('paid','ready','collected','refunded') AND paid_at >= ? AND paid_at < ?", jmDayStartIso(lastMonth.slice(0, 8) + '01'), jmDayStartIso(addDays(lastMonth.slice(0, 8) + '01', Number(today.slice(8, 10))))).cents;
    const d = prevSame > 0 ? Math.round(((monthS.cents - prevSame) / prevSame) * 100) : null;
    return [salesToday, k('Sales this month', money(monthS.cents), d === null ? `${monthS.n} sales` : `${d > 0 ? '+' : ''}${d}% on the same days last month`, '/staff/finance?period=month'),
      k('Online orders waiting', String(toPrep + ready), `${toPrep} to bag · ${ready} for pickup`, '/staff', toPrep > 0), k('Running low or out', String(sum.low + sum.out), `${sum.out} out of stock`, '/staff/inventory?show=low', sum.out > 0)];
  }
  if (role === 'manager') return [salesToday, k('To bag', String(toPrep), 'Paid online orders', '/staff', toPrep > 0), k('Waiting for pickup', String(ready), 'Bagged and paid', '/staff/pickup'), k('Staff in now', String(inNow), 'Clocked in at the kiosk', '/staff/people')];
  if (role === 'inventory') return [k('Items', String(sum.items), `${sum.units} units counted`, '/staff/inventory'), k('Running low', String(sum.low), 'At or below the reorder level', '/staff/inventory?show=low', sum.low > 0), k('Out of stock', String(sum.out), 'None on the shelf', '/staff/inventory?show=out', sum.out > 0), k('Not counted yet', String(sum.notCounted), 'Count them to sell them online', '/staff/inventory?show=uncounted')];
  if (role === 'purchasing') {
    const c = purchasing.counts(db);
    return [k('Open orders', String((c.submitted || 0) + (c.approved || 0) + (c.sent || 0) + (c.partial || 0)), 'Not fully received yet', '/staff/purchasing'), k('Waiting for approval', String(c.submitted || 0), 'With the owner or manager', '/staff/purchasing?status=submitted'), k('Drafts', String(c.draft || 0), 'Not sent for approval yet', '/staff/purchasing?status=draft'), k('Items to reorder', String(purchasing.reorder(db, cfg).length), 'At or below the reorder level', '/staff/purchasing/reorder')];
  }
  if (role === 'service') {
    const open = n(db, "SELECT COUNT(*) AS n FROM cases WHERE status = 'open'");
    const waiting = n(db, "SELECT COUNT(*) AS n FROM cases WHERE status = 'waiting'");
    const solved = n(db, "SELECT COUNT(*) AS n FROM cases WHERE status = 'resolved' AND resolved_at >= ?", jmDayStartIso(addDays(today, -6)));
    const rets = n(db, 'SELECT COUNT(*) AS n FROM returns WHERE requested_at >= ?', jmDayStartIso(addDays(today, -6)));
    return [k('Open inquiries', String(open), 'Need a reply or action', '/staff/inquiries?status=open', open > 0), k('Waiting on customer', String(waiting), 'Follow up if it goes quiet', '/staff/inquiries?status=waiting'), k('Resolved, 7 days', String(solved), 'Inquiries closed', '/staff/inquiries?status=resolved'), k('Returns, 7 days', String(rets), 'Started at the counter or by you', '/staff/returns')];
  }
  if (role === 'finance') {
    const per = finance.summary(db, monthStart, today);
    const bills = finance.invoiceTotals(db);
    return [salesToday, k('Sales this month', money(per.sales.cents), `${per.sales.n} sales`, '/staff/finance?period=month'), k('Expenses this month', money(per.expenses.cents), `${per.expenses.n} recorded`, '/staff/finance/expenses'), k('Unpaid invoices', money(bills.unpaid.cents), `${bills.overdue.n} overdue`, '/staff/finance/invoices', bills.overdue.n > 0)];
  }
  if (role === 'hr') {
    const active = n(db, 'SELECT COUNT(*) AS n FROM users WHERE active = 1');
    const away = n(db, "SELECT COUNT(*) AS n FROM leave_requests WHERE status = 'approved' AND from_day <= ? AND to_day >= ?", today, today);
    const pend = n(db, "SELECT COUNT(*) AS n FROM leave_requests WHERE status = 'pending'");
    return [k('Staff', String(active), 'With an active account', '/staff/people'), k('In now', String(inNow), 'Clocked in at the kiosk', '/staff/people/attendance'), k('Away today', String(away), 'Approved time off', '/staff/people/leave'), k('Requests waiting', String(pend), 'Time off to answer', '/staff/people/leave', pend > 0)];
  }
  return [salesToday];
}

// today's people: who is in, who is planned but not in yet
function staffToday(db) {
  const today = jmToday();
  const inNow = staffLib.onTheClock(db);
  const planned = db.prepare('SELECT s.*, u.name FROM schedule s JOIN users u ON u.id = s.user_id WHERE s.day = ? ORDER BY s.start_time').all(today);
  const away = db.prepare("SELECT l.*, u.name FROM leave_requests l JOIN users u ON u.id = l.user_id WHERE l.status = 'approved' AND l.from_day <= ? AND l.to_day >= ?").all(today, today);
  return { inNow, notIn: planned.filter((p) => !inNow.some((x) => x.user_id === p.user_id)), away };
}

function recentLedger(db, limit = 8) {
  const today = jmToday();
  return finance.ledger(db, { from: addDays(today, -30), to: today, sort: { sql: 'at DESC' }, limit }).rows;
}

module.exports = { tasks, numbers, staffToday, recentLedger };
