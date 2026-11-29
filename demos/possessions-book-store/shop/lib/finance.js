// Money: sales (online and at the counter), refunds, expenses, supplier invoices, the daily
// cash-up and card payouts. Amounts are integer cents; days are Jamaica calendar days.
const { tx, logEvent } = require('./db');
const { now, clean, money, parseMoney, jmToday, jmDayStartIso, addDays, jmDay } = require('./util');

const SALE = "('paid','ready','collected','refunded')"; // money that came in (a refund goes out again later)
// common kinds of shop spending, offered as suggestions (any text is allowed)
const EXPENSE_SUGGESTIONS = ['Rent', 'Electricity', 'Water', 'Internet and phone', 'Wages', 'Stock and supplies', 'Packaging', 'Transport', 'Repairs', 'Bank and card fees', 'Taxes', 'Other'];
const PAY_METHODS = ['Cash', 'Bank transfer', 'Cheque', 'Card'];

const range = (from, to) => ({ fromIso: jmDayStartIso(from), toIso: jmDayStartIso(addDays(to, 1)) });
const channelLabel = (o) => (o.channel === 'store' ? `Counter · ${o.payment_method || 'Cash'}` : o.provider === 'test' ? 'Online · test payment' : o.provider === 'demo' ? 'Online · demo payment' : 'Online · card');

// ---- one list of everything that moved money in or out
function ledgerSql(where) {
  return `SELECT * FROM (
    SELECT 'sale' AS type, o.id AS ref_id, o.number, o.paid_at AS at, o.channel, o.payment_method, o.provider, o.customer_name AS who, o.total_cents AS amount FROM orders o WHERE o.status IN ${SALE} AND o.paid_at IS NOT NULL
    UNION ALL
    SELECT 'refund', o.id, o.number, o.closed_at, o.channel, o.payment_method, o.provider, o.customer_name, -o.total_cents FROM orders o WHERE o.status = 'refunded' AND o.closed_at IS NOT NULL
    UNION ALL
    SELECT 'return', o.id, r.number, r.decided_at, o.channel, r.refund_method, o.provider, o.customer_name, -r.total_cents FROM returns r JOIN orders o ON o.id = r.order_id WHERE r.status = 'done'
    UNION ALL
    SELECT 'expense', CAST(e.id AS TEXT), e.id, e.spent_on || 'T17:00:00.000Z', '', e.method, '', e.description, -e.amount_cents FROM expenses e
  ) t ${where}`;
}
const LEDGER_SORT = { at: 'at', amount: 'amount', who: 'who COLLATE NOCASE' };
function ledger(db, { from, to, type = '', q = '', sort, limit = 50, offset = 0 }) {
  const { fromIso, toIso } = range(from, to);
  const where = ['at >= ?', 'at < ?'], args = [fromIso, toIso];
  if (['sale', 'refund', 'return', 'expense'].includes(type)) { where.push('type = ?'); args.push(type); }
  if (type === 'store' || type === 'online') { where.push("type = 'sale' AND channel = ?"); args.push(type); }
  const s = clean(q, 60);
  if (s) { where.push('(who LIKE ? OR CAST(number AS TEXT) = ?)'); args.push(`%${s}%`, s.replace(/\D/g, '')); }
  const sql = ledgerSql('WHERE ' + where.join(' AND '));
  const total = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(amount), 0) AS net FROM (${sql})`).get(...args);
  const rows = db.prepare(`${sql} ORDER BY ${sort ? sort.sql : 'at DESC'} LIMIT ? OFFSET ?`).all(...args, limit, offset);
  return { total: total.n, net: total.net, rows };
}

// ---- totals for a period
function summary(db, from, to) {
  const { fromIso, toIso } = range(from, to);
  const one = (sql, ...a) => db.prepare(sql).get(...a);
  const byChannel = db.prepare(`SELECT channel, COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents FROM orders WHERE status IN ${SALE} AND paid_at >= ? AND paid_at < ? GROUP BY channel`).all(fromIso, toIso);
  const byMethod = db.prepare(`SELECT CASE WHEN channel = 'store' THEN payment_method ELSE 'Online' END AS method, COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents
    FROM orders WHERE status IN ${SALE} AND paid_at >= ? AND paid_at < ? GROUP BY 1 ORDER BY cents DESC`).all(fromIso, toIso);
  const ch = (c) => byChannel.find((x) => x.channel === c) || { n: 0, cents: 0 };
  const sales = { n: ch('store').n + ch('online').n, cents: ch('store').cents + ch('online').cents };
  const refunds = one("SELECT COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents FROM orders WHERE status = 'refunded' AND closed_at >= ? AND closed_at < ?", fromIso, toIso);
  const returns = one("SELECT COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents FROM returns WHERE status = 'done' AND decided_at >= ? AND decided_at < ?", fromIso, toIso);
  const expenses = one('SELECT COUNT(*) AS n, COALESCE(SUM(amount_cents), 0) AS cents FROM expenses WHERE spent_on >= ? AND spent_on <= ?', from, to);
  const expByCat = db.prepare('SELECT category, COUNT(*) AS n, SUM(amount_cents) AS cents FROM expenses WHERE spent_on >= ? AND spent_on <= ? GROUP BY category ORDER BY cents DESC').all(from, to);
  const moneyBack = refunds.cents + returns.cents;
  return { from, to, store: ch('store'), online: ch('online'), sales, refunds, returns, moneyBack, expenses, expByCat, byMethod, net: sales.cents - moneyBack - expenses.cents };
}

// daily sales split by channel, for the chart
function daily(db, from, to) {
  const { fromIso, toIso } = range(from, to);
  const rows = db.prepare(`SELECT paid_at, channel, total_cents FROM orders WHERE status IN ${SALE} AND paid_at >= ? AND paid_at < ?`).all(fromIso, toIso);
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push({ day: d, store: 0, online: 0, orders: 0 });
  const by = new Map(days.map((d) => [d.day, d]));
  for (const r of rows) { const d = by.get(jmDay(r.paid_at)); if (d) { d[r.channel === 'store' ? 'store' : 'online'] += r.total_cents; d.orders++; } }
  return days.map((d) => ({ ...d, cents: d.store + d.online }));
}

// the chart's columns: days for up to two months, months for longer
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function series(db, from, to) {
  const days = daily(db, from, to);
  if (days.length <= 62) return days;
  const by = new Map();
  for (const d of days) {
    const k = d.day.slice(0, 7);
    if (!by.has(k)) by.set(k, { day: k + '-01', month: true, short: MONTHS[Number(k.slice(5, 7)) - 1], label: `${MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`, store: 0, online: 0, orders: 0, cents: 0 });
    const m = by.get(k);
    m.store += d.store; m.online += d.online; m.orders += d.orders; m.cents += d.cents;
  }
  return [...by.values()];
}

// ---- expenses
function readExpense(body) {
  const errors = {};
  const spentOn = /^\d{4}-\d{2}-\d{2}$/.test(body.spent_on || '') ? body.spent_on : '';
  const amount = parseMoney(body.amount);
  const category = clean(body.category, 40);
  const description = clean(body.description, 160);
  const method = clean(body.method, 30);
  if (!spentOn) errors.spent_on = 'Enter the date it was paid.';
  else if (spentOn > jmToday()) errors.spent_on = 'The date can’t be in the future.';
  if (!amount) errors.amount = 'Enter the amount, for example 4500 or 4500.00.';
  if (!category) errors.category = 'Choose or type a category.';
  if (description.length < 2) errors.description = 'Write what it was for.';
  if (!method) errors.method = 'Choose how it was paid.';
  return { data: { spentOn, amount, category, description, method, paidTo: clean(body.paid_to, 80), ref: clean(body.ref, 60) }, errors };
}
function saveExpense(db, id, d, user) {
  return tx(db, () => {
    if (id) {
      db.prepare('UPDATE expenses SET spent_on = ?, category = ?, description = ?, amount_cents = ?, method = ?, paid_to = ?, ref = ? WHERE id = ?').run(d.spentOn, d.category, d.description, d.amount, d.method, d.paidTo, d.ref, Number(id));
      logEvent(db, { type: 'expense.updated', user, detail: `${d.description}, ${money(d.amount)}` });
      return Number(id);
    }
    const r = db.prepare('INSERT INTO expenses (spent_on, category, description, amount_cents, method, paid_to, ref, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(d.spentOn, d.category, d.description, d.amount, d.method, d.paidTo, d.ref, user, now());
    logEvent(db, { type: 'expense.created', user, detail: `${d.description}, ${money(d.amount)} (${d.category})` });
    return Number(r.lastInsertRowid);
  });
}
function deleteExpense(db, id, user) {
  const e = db.prepare('SELECT * FROM expenses WHERE id = ?').get(Number(id));
  if (!e) throw new Error('That expense no longer exists.');
  db.prepare('DELETE FROM expenses WHERE id = ?').run(e.id);
  logEvent(db, { type: 'expense.deleted', user, detail: `${e.description}, ${money(e.amount_cents)} on ${e.spent_on}` });
}
const EXP_SORT = { date: 'spent_on', amount: 'amount_cents', category: 'category COLLATE NOCASE' };
function listExpenses(db, { from, to, category = '', q = '', sort, limit = 25, offset = 0 }) {
  const where = ['spent_on >= ?', 'spent_on <= ?'], args = [from, to];
  if (category) { where.push('category = ?'); args.push(category); }
  const s = clean(q, 60);
  if (s) { where.push('(description LIKE ? OR paid_to LIKE ? OR ref LIKE ?)'); args.push(`%${s}%`, `%${s}%`, `%${s}%`); }
  const w = 'WHERE ' + where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(amount_cents), 0) AS cents FROM expenses ${w}`).get(...args);
  const rows = db.prepare(`SELECT * FROM expenses ${w} ORDER BY ${sort.sql}, id DESC LIMIT ? OFFSET ?`).all(...args, limit, offset);
  return { total: total.n, cents: total.cents, rows };
}
const expenseCategories = (db) => [...new Set([...EXPENSE_SUGGESTIONS, ...db.prepare('SELECT DISTINCT category FROM expenses ORDER BY category').all().map((r) => r.category)])];

// ---- supplier invoices (bills to pay)
function readInvoice(db, body) {
  const errors = {};
  const supplierId = Number(body.supplier_id) || 0;
  const ref = clean(body.ref, 60);
  const issued = /^\d{4}-\d{2}-\d{2}$/.test(body.issued_on || '') ? body.issued_on : '';
  const due = /^\d{4}-\d{2}-\d{2}$/.test(body.due_on || '') ? body.due_on : '';
  const amount = parseMoney(body.amount);
  let poId = null;
  if (!supplierId || !db.prepare('SELECT 1 FROM suppliers WHERE id = ?').get(supplierId)) errors.supplier_id = 'Choose the supplier.';
  if (!ref) errors.ref = 'Enter the supplier’s invoice number.';
  if (!issued) errors.issued_on = 'Enter the invoice date.';
  if (due && issued && due < issued) errors.due_on = 'The due date can’t be before the invoice date.';
  if (!amount) errors.amount = 'Enter the amount, for example 125000.';
  const poNum = String(body.po || '').replace(/\D/g, '');
  if (poNum) {
    const po = db.prepare('SELECT id, supplier_id FROM purchase_orders WHERE number = ?').get(Number(poNum));
    if (!po) errors.po = 'No purchase order has that number.';
    else if (supplierId && po.supplier_id !== supplierId) errors.po = 'That purchase order is for a different supplier.';
    else poId = po.id;
  }
  return { data: { supplierId, ref, issued, due: due || null, amount, poId, note: clean(body.note, 300) }, errors };
}
function addInvoice(db, d, user) {
  const dup = db.prepare('SELECT 1 FROM invoices WHERE supplier_id = ? AND ref = ?').get(d.supplierId, d.ref);
  if (dup) throw new Error('This supplier invoice number is already recorded.');
  const r = db.prepare("INSERT INTO invoices (supplier_id, po_id, ref, issued_on, due_on, amount_cents, status, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, 'unpaid', ?, ?, ?)")
    .run(d.supplierId, d.poId, d.ref, d.issued, d.due, d.amount, d.note, user, now());
  logEvent(db, { type: 'invoice.added', user, detail: `Invoice ${d.ref}, ${money(d.amount)}` });
  return Number(r.lastInsertRowid);
}
function payInvoice(db, id, { paidOn, method }, user) {
  const inv = db.prepare('SELECT i.*, s.name AS supplier_name FROM invoices i JOIN suppliers s ON s.id = i.supplier_id WHERE i.id = ?').get(Number(id));
  if (!inv) throw new Error('That invoice no longer exists.');
  if (inv.status === 'paid') throw new Error('This invoice is already marked as paid.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn || '')) throw new Error('Enter the date it was paid.');
  if (!method) throw new Error('Choose how it was paid.');
  db.prepare("UPDATE invoices SET status = 'paid', paid_on = ?, paid_method = ? WHERE id = ?").run(paidOn, clean(method, 30), inv.id);
  logEvent(db, { type: 'invoice.paid', user, detail: `${inv.supplier_name} invoice ${inv.ref}, ${money(inv.amount_cents)} by ${method}` });
}
function listInvoices(db, { status = 'unpaid', q = '', limit = 25, offset = 0 }) {
  const today = jmToday();
  const where = [], args = [];
  if (status === 'unpaid') where.push("i.status = 'unpaid'");
  else if (status === 'overdue') { where.push("i.status = 'unpaid' AND i.due_on < ?"); args.push(today); }
  else if (status === 'paid') where.push("i.status = 'paid'");
  const s = clean(q, 60);
  if (s) { where.push('(s.name LIKE ? OR i.ref LIKE ?)'); args.push(`%${s}%`, `%${s}%`); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const from = 'FROM invoices i JOIN suppliers s ON s.id = i.supplier_id LEFT JOIN purchase_orders p ON p.id = i.po_id';
  const total = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(i.amount_cents), 0) AS cents ${from} ${w}`).get(...args);
  const rows = db.prepare(`SELECT i.*, s.name AS supplier_name, p.number AS po_number ${from} ${w}
    ORDER BY CASE WHEN i.status = 'unpaid' THEN 0 ELSE 1 END, COALESCE(i.due_on, i.issued_on) ${status === 'paid' ? 'DESC' : 'ASC'} LIMIT ? OFFSET ?`).all(...args, limit, offset);
  return { total: total.n, cents: total.cents, rows, today };
}
function invoiceTotals(db) {
  const today = jmToday();
  return {
    unpaid: db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(amount_cents), 0) AS cents FROM invoices WHERE status = 'unpaid'").get(),
    overdue: db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(amount_cents), 0) AS cents FROM invoices WHERE status = 'unpaid' AND due_on < ?").get(today),
    dueSoon: db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(amount_cents), 0) AS cents FROM invoices WHERE status = 'unpaid' AND due_on >= ? AND due_on <= ?").get(today, addDays(today, 7)),
  };
}

// ---- the daily cash-up: cash that should be in the drawer, against what was counted
function cashFor(db, day) {
  const { fromIso, toIso } = range(day, day);
  const sales = db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents FROM orders WHERE channel = 'store' AND LOWER(payment_method) = 'cash' AND status IN ('collected','refunded') AND paid_at >= ? AND paid_at < ?").get(fromIso, toIso);
  const back = db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents FROM returns WHERE status = 'done' AND LOWER(refund_method) = 'cash' AND decided_at >= ? AND decided_at < ?").get(fromIso, toIso);
  return { sales, back, net: sales.cents - back.cents, saved: db.prepare('SELECT * FROM cash_ups WHERE day = ?').get(day) || null };
}
function saveCashup(db, { day, floatCents, countedCents, note }, user) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '') || day > jmToday()) throw new Error('Choose the day you are cashing up.');
  if (floatCents === null || floatCents < 0) throw new Error('Enter the starting float (the cash in the drawer before the first sale), or 0.');
  if (countedCents === null || countedCents < 0) throw new Error('Enter the cash you counted in the drawer.');
  return tx(db, () => {
    const c = cashFor(db, day);
    const expected = floatCents + c.net;
    db.prepare(`INSERT INTO cash_ups (day, float_cents, expected_cents, counted_cents, note, by_name, at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(day) DO UPDATE SET float_cents = excluded.float_cents, expected_cents = excluded.expected_cents, counted_cents = excluded.counted_cents, note = excluded.note, by_name = excluded.by_name, at = excluded.at`)
      .run(day, floatCents, expected, countedCents, clean(note, 300), user, now());
    const diff = countedCents - expected;
    logEvent(db, { type: 'cashup.saved', user, detail: `${day}: expected ${money(expected)}, counted ${money(countedCents)}${diff ? `, ${diff > 0 ? 'over' : 'short'} by ${money(Math.abs(diff))}` : ', exact'}` });
    return { expected, diff };
  });
}
const recentCashups = (db, limit = 14) => db.prepare('SELECT * FROM cash_ups ORDER BY day DESC LIMIT ?').all(limit);

// ---- card payouts: match money arriving in the bank to the card payments it covers
function unmatchedCard(db, limit = 200) {
  return db.prepare(`SELECT * FROM orders WHERE payout_id IS NULL AND status IN ('paid','ready','collected') AND paid_at IS NOT NULL
    AND ((channel = 'online') OR (channel = 'store' AND LOWER(payment_method) = 'card')) ORDER BY paid_at LIMIT ?`).all(limit);
}
function addPayout(db, { receivedOn, amount, reference, note, orderIds }, user) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedOn || '')) throw new Error('Enter the date the money reached the bank.');
  if (!amount) throw new Error('Enter the amount that arrived.');
  const ids = [].concat(orderIds || []).map(String).filter(Boolean);
  if (!ids.length) throw new Error('Tick the card payments this payout covers.');
  return tx(db, () => {
    const r = db.prepare('INSERT INTO payouts (received_on, amount_cents, reference, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(receivedOn, amount, clean(reference, 80), clean(note, 300), user, now());
    const pid = Number(r.lastInsertRowid);
    let covered = 0;
    for (const id of ids) {
      const o = db.prepare('SELECT * FROM orders WHERE id = ? AND payout_id IS NULL').get(id);
      if (!o) throw new Error('One of the payments was already matched. Refresh and try again.');
      db.prepare('UPDATE orders SET payout_id = ? WHERE id = ?').run(pid, id);
      covered += o.total_cents;
    }
    logEvent(db, { type: 'payout.added', user, detail: `${money(amount)} on ${receivedOn} for ${ids.length} payments worth ${money(covered)} (difference ${money(covered - amount)})` });
    return { id: pid, covered, fees: covered - amount };
  });
}
const listPayouts = (db, limit = 20) => db.prepare(`SELECT p.*, (SELECT COUNT(*) FROM orders o WHERE o.payout_id = p.id) AS payments,
  (SELECT COALESCE(SUM(total_cents), 0) FROM orders o WHERE o.payout_id = p.id) AS covered FROM payouts p ORDER BY received_on DESC, id DESC LIMIT ?`).all(limit);

// ---- reports
function bestSellers(db, from, to, limit = 50) {
  const { fromIso, toIso } = range(from, to);
  return db.prepare(`SELECT i.product_id, i.name, i.level, i.category, SUM(i.qty) AS qty, SUM(i.line_cents) AS cents FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.status IN ('paid','ready','collected') AND o.paid_at >= ? AND o.paid_at < ? GROUP BY i.product_id ORDER BY qty DESC, cents DESC LIMIT ?`).all(fromIso, toIso, limit);
}
function byCategory(db, from, to) {
  const { fromIso, toIso } = range(from, to);
  return db.prepare(`SELECT i.category, SUM(i.qty) AS qty, SUM(i.line_cents) AS cents FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.status IN ('paid','ready','collected') AND o.paid_at >= ? AND o.paid_at < ? GROUP BY i.category ORDER BY cents DESC`).all(fromIso, toIso);
}
// stock value at cost where the cost is known, and at selling price
function stockValue(db) {
  return db.prepare(`SELECT COUNT(*) AS items, COALESCE(SUM(qty), 0) AS units, COALESCE(SUM(CASE WHEN cost_cents IS NOT NULL THEN qty * cost_cents END), 0) AS at_cost,
    COALESCE(SUM(qty * price_cents), 0) AS at_price, SUM(CASE WHEN cost_cents IS NULL AND qty > 0 THEN 1 ELSE 0 END) AS no_cost FROM products WHERE counted = 1 AND active = 1`).get();
}

// period presets used by every finance screen
function period(q) {
  const today = jmToday();
  const p = ['today', '7', '30', 'month', 'lastmonth', 'year', 'custom'].includes(q.period) ? q.period : '30';
  let from, to = today;
  if (p === 'today') from = today;
  else if (p === '7') from = addDays(today, -6);
  else if (p === 'month') from = today.slice(0, 8) + '01';
  else if (p === 'lastmonth') { const first = today.slice(0, 8) + '01'; to = addDays(first, -1); from = to.slice(0, 8) + '01'; }
  else if (p === 'year') from = today.slice(0, 5) + '01-01';
  else if (p === 'custom') {
    from = /^\d{4}-\d{2}-\d{2}$/.test(q.from || '') ? q.from : addDays(today, -29);
    to = /^\d{4}-\d{2}-\d{2}$/.test(q.to || '') ? q.to : today;
    if (to < from) [from, to] = [to, from];
  } else from = addDays(today, -29);
  return { period: p, from, to };
}
const PERIODS = [['today', 'Today'], ['7', '7 days'], ['30', '30 days'], ['month', 'This month'], ['lastmonth', 'Last month'], ['year', 'This year']];

module.exports = {
  EXPENSE_SUGGESTIONS, PAY_METHODS, PERIODS, channelLabel, ledger, LEDGER_SORT, summary, daily, readExpense, saveExpense, deleteExpense, listExpenses, EXP_SORT, expenseCategories,
  readInvoice, addInvoice, payInvoice, listInvoices, invoiceTotals, cashFor, saveCashup, recentCashups, unmatchedCard, addPayout, listPayouts,
  bestSellers, byCategory, stockValue, period, series,
};
