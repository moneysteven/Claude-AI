// Finance: overview, every money movement, expenses, supplier invoices, cash-up and card payouts, reports.
const express = require('express');
const auth = require('../lib/auth');
const roles = require('../lib/roles');
const finance = require('../lib/finance');
const purchasing = require('../lib/purchasing');
const { dailyChart } = require('../lib/chart');
const { sortSpec, pageSpec } = require('../lib/list');
const { jmToday, addDays, parseMoney, when, money } = require('../lib/util');
const { flash, notFound, tabs, sendCsv, asArray } = require('./_util');

const router = express.Router();
const fin = auth.requirePerm('finance');
const secTabs = (req) => roles.can(req.user, 'finance') ? tabs(req, [
  ['/staff/finance', 'Overview'], ['/staff/finance/transactions', 'Transactions'], ['/owner/orders', 'Orders'], ['/staff/finance/expenses', 'Expenses'],
  ['/staff/finance/invoices', 'Invoices'], ['/staff/finance/cash', 'Cash-up & payouts'], ['/staff/finance/reports', 'Reports'],
]) : tabs(req, [['/staff/finance/cash', 'Cash-up & payouts']]);

// ---- overview
router.get('/', fin, (req, res) => {
  const { db } = req.app.locals;
  const per = finance.period(req.query);
  const span = Math.round((Date.parse(per.to) - Date.parse(per.from)) / 86400000) + 1;
  const prev = finance.summary(db, addDays(per.from, -span), addDays(per.from, -1));
  res.render('finance/overview', {
    title: 'Finance', tabs: secTabs(req), per, PERIODS: finance.PERIODS,
    sum: finance.summary(db, per.from, per.to), prev,
    chart: dailyChart(finance.series(db, per.from, per.to)),
    bills: finance.invoiceTotals(db),
    unmatched: finance.unmatchedCard(db).length,
    cashToday: finance.cashFor(db, jmToday()),
    lastCashup: finance.recentCashups(db, 1)[0] || null,
  });
});

// ---- everything that moved money
router.get('/transactions', fin, (req, res) => {
  const { db } = req.app.locals;
  const per = finance.period(req.query);
  const type = ['sale', 'store', 'online', 'refund', 'return', 'expense'].includes(req.query.type) ? req.query.type : '';
  const q = String(req.query.q || '').trim().slice(0, 60);
  const sort = sortSpec(req.query, finance.LEDGER_SORT, '-at');
  if (req.query.format === 'csv') {
    const all = finance.ledger(db, { from: per.from, to: per.to, type, q, sort, limit: 100000 });
    return sendCsv(res, `possessions-transactions-${per.from}-to-${per.to}.csv`, [['When (Jamaica time)', 'Type', 'Number', 'Who / what', 'Where / how', 'Amount (JMD)'],
      ...all.rows.map((r) => [when(r.at), r.type, r.number, r.who, r.type === 'expense' ? r.payment_method : r.channel === 'store' ? `Counter ${r.payment_method}` : 'Online', (r.amount / 100).toFixed(2)])]);
  }
  const total = finance.ledger(db, { from: per.from, to: per.to, type, q, sort, limit: 0 });
  const p = pageSpec(req.query, total.total, 50);
  res.render('finance/transactions', { title: 'Transactions', tabs: secTabs(req), per, PERIODS: finance.PERIODS, type, q, sort, p, net: total.net, rows: finance.ledger(db, { from: per.from, to: per.to, type, q, sort, limit: p.per, offset: p.offset }).rows });
});

// ---- expenses
router.get('/expenses', fin, (req, res) => {
  const { db } = req.app.locals;
  const per = finance.period({ period: 'month', ...req.query });
  const category = String(req.query.category || '').slice(0, 40);
  const q = String(req.query.q || '').trim().slice(0, 60);
  const sort = sortSpec(req.query, finance.EXP_SORT, '-date');
  const all = finance.listExpenses(db, { from: per.from, to: per.to, category, q, sort, limit: 0 });
  const p = pageSpec(req.query, all.total, 25);
  if (req.query.format === 'csv') {
    const rows = finance.listExpenses(db, { from: per.from, to: per.to, category, q, sort, limit: 100000 }).rows;
    return sendCsv(res, `possessions-expenses-${per.from}-to-${per.to}.csv`, [['Date', 'Category', 'Description', 'Paid to', 'How paid', 'Reference', 'Amount (JMD)', 'Recorded by'], ...rows.map((e) => [e.spent_on, e.category, e.description, e.paid_to, e.method, e.ref, (e.amount_cents / 100).toFixed(2), e.created_by])]);
  }
  res.render('finance/expenses', { title: 'Expenses', tabs: secTabs(req), per, PERIODS: finance.PERIODS, category, q, sort, p, totalCents: all.cents, categories: finance.expenseCategories(db), rows: finance.listExpenses(db, { from: per.from, to: per.to, category, q, sort, limit: p.per, offset: p.offset }).rows });
});
const expForm = (req, res, { e = null, form = {}, errors = {} } = {}) => res.render('finance/expense-form', { title: e ? 'Edit expense' : 'Add an expense', e, form, errors, categories: finance.expenseCategories(req.app.locals.db), methods: finance.PAY_METHODS, today: jmToday() });
router.get('/expenses/new', fin, (req, res) => expForm(req, res, { form: { spent_on: jmToday(), method: 'Cash' } }));
router.post('/expenses', fin, (req, res) => {
  const { db } = req.app.locals;
  const { data, errors } = finance.readExpense(req.body);
  if (Object.keys(errors).length) return expForm(req, res.status(400), { form: req.body, errors });
  finance.saveExpense(db, null, data, req.user.name);
  flash(req, 'ok', `Expense saved: ${data.description}, ${money(data.amount)}.`);
  res.redirect(303, req.body.again === '1' ? '/staff/finance/expenses/new' : '/staff/finance/expenses');
});
router.get('/expenses/:id/edit', fin, (req, res) => {
  const { db } = req.app.locals;
  const e = db.prepare('SELECT * FROM expenses WHERE id = ?').get(Number(req.params.id));
  if (!e) return notFound(res, 'Expense', '/staff/finance/expenses');
  expForm(req, res, { e, form: { spent_on: e.spent_on, amount: (e.amount_cents / 100).toFixed(2), category: e.category, description: e.description, method: e.method, paid_to: e.paid_to, ref: e.ref } });
});
router.post('/expenses/:id', fin, (req, res) => {
  const { db } = req.app.locals;
  const e = db.prepare('SELECT * FROM expenses WHERE id = ?').get(Number(req.params.id));
  if (!e) return notFound(res, 'Expense', '/staff/finance/expenses');
  const { data, errors } = finance.readExpense(req.body);
  if (Object.keys(errors).length) return expForm(req, res.status(400), { e, form: req.body, errors });
  finance.saveExpense(db, e.id, data, req.user.name);
  flash(req, 'ok', 'Expense saved.');
  res.redirect(303, '/staff/finance/expenses');
});
router.post('/expenses/:id/delete', fin, (req, res) => {
  const { db } = req.app.locals;
  try { finance.deleteExpense(db, req.params.id, req.user.name); flash(req, 'ok', 'Expense deleted. It stays in the activity log.'); } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, '/staff/finance/expenses');
});

// ---- supplier invoices
router.get('/invoices', fin, (req, res) => {
  const { db } = req.app.locals;
  const status = ['unpaid', 'overdue', 'paid', 'all'].includes(req.query.status) ? req.query.status : 'unpaid';
  const q = String(req.query.q || '').trim().slice(0, 60);
  const all = finance.listInvoices(db, { status, q, limit: 0 });
  const p = pageSpec(req.query, all.total, 25);
  res.render('finance/invoices', { title: 'Invoices', tabs: secTabs(req), status, q, p, totalCents: all.cents, totals: finance.invoiceTotals(db), methods: finance.PAY_METHODS, today: jmToday(), rows: finance.listInvoices(db, { status, q, limit: p.per, offset: p.offset }).rows });
});
const invForm = (req, res, { form = {}, errors = {} } = {}) => res.render('finance/invoice-form', { title: 'Add a supplier invoice', form, errors, suppliers: purchasing.listSuppliers(req.app.locals.db) });
router.get('/invoices/new', fin, (req, res) => invForm(req, res, { form: { supplier_id: req.query.supplier || '', po: req.query.po || '', issued_on: jmToday() } }));
router.post('/invoices', fin, (req, res) => {
  const { db } = req.app.locals;
  const { data, errors } = finance.readInvoice(db, req.body);
  if (Object.keys(errors).length) return invForm(req, res.status(400), { form: req.body, errors });
  try { finance.addInvoice(db, data, req.user.name); } catch (err) { return invForm(req, res.status(400), { form: req.body, errors: { ref: err.message } }); }
  flash(req, 'ok', `Invoice ${data.ref} saved${data.due ? `, due ${data.due}` : ''}.`);
  res.redirect(303, '/staff/finance/invoices');
});
router.post('/invoices/:id/pay', fin, (req, res) => {
  const { db } = req.app.locals;
  try { finance.payInvoice(db, req.params.id, { paidOn: req.body.paid_on, method: req.body.method }, req.user.name); flash(req, 'ok', 'Invoice marked as paid.'); } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, `/staff/finance/invoices${req.body.status ? '?status=' + encodeURIComponent(req.body.status) : ''}`);
});

// ---- cash-up and card payouts (the manager can do the cash-up too)
router.get('/cash', auth.requirePerm('cashup', 'finance'), (req, res) => {
  const { db } = req.app.locals;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.day || '') && req.query.day <= jmToday() ? req.query.day : jmToday();
  res.render('finance/cash', {
    title: 'Cash-up', tabs: secTabs(req), day, today: jmToday(), cash: finance.cashFor(db, day), recent: finance.recentCashups(db, 14),
    canPayouts: roles.can(req.user, 'finance'),
    unmatched: roles.can(req.user, 'finance') ? finance.unmatchedCard(db) : [],
    payouts: roles.can(req.user, 'finance') ? finance.listPayouts(db) : [],
  });
});
router.post('/cash', auth.requirePerm('cashup', 'finance'), (req, res) => {
  const { db } = req.app.locals;
  try {
    const r = finance.saveCashup(db, { day: req.body.day, floatCents: parseMoney(req.body.float || '0'), countedCents: parseMoney(req.body.counted), note: req.body.note }, req.user.name);
    flash(req, r.diff === 0 ? 'ok' : 'error', r.diff === 0 ? 'Cash-up saved. The drawer matches exactly.' : `Cash-up saved. The drawer is ${r.diff > 0 ? 'over' : 'short'} by ${money(Math.abs(r.diff))}. Add a note saying why, if you know.`);
  } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, `/staff/finance/cash?day=${encodeURIComponent(req.body.day || '')}`);
});
router.post('/payouts', fin, (req, res) => {
  const { db } = req.app.locals;
  try {
    const r = finance.addPayout(db, { receivedOn: req.body.received_on, amount: parseMoney(req.body.amount), reference: req.body.reference, note: req.body.note, orderIds: asArray(req.body.order) }, req.user.name);
    flash(req, 'ok', `Payout saved. It covers ${money(r.covered)} of payments; ${money(r.fees)} difference (usually the provider’s fees).`);
  } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, '/staff/finance/cash#payouts');
});

// ---- reports
router.get('/reports', fin, (req, res) => {
  const { db } = req.app.locals;
  const per = finance.period(req.query);
  const sum = finance.summary(db, per.from, per.to);
  const days = finance.daily(db, per.from, per.to);
  const items = finance.bestSellers(db, per.from, per.to, 200);
  const kinds = finance.byCategory(db, per.from, per.to);
  const r = req.query.report;
  const name = (k) => `possessions-${k}-${per.from}-to-${per.to}.csv`;
  const c = (v) => (v / 100).toFixed(2);
  if (req.query.format === 'csv') {
    if (r === 'daily') return sendCsv(res, name('sales-by-day'), [['Day', 'Counter (JMD)', 'Online (JMD)', 'Total (JMD)', 'Sales'], ...days.map((d) => [d.day, c(d.store), c(d.online), c(d.cents), d.orders])]);
    if (r === 'items') return sendCsv(res, name('best-sellers'), [['Item', 'Level', 'Kind', 'Units sold', 'Sales (JMD)'], ...items.map((i) => [i.name, i.level, i.category, i.qty, c(i.cents)])]);
    if (r === 'kinds') return sendCsv(res, name('sales-by-kind'), [['Kind', 'Units sold', 'Sales (JMD)'], ...kinds.map((k) => [k.category, k.qty, c(k.cents)])]);
    if (r === 'expenses') return sendCsv(res, name('expenses-by-category'), [['Category', 'Count', 'Total (JMD)'], ...sum.expByCat.map((e) => [e.category, e.n, c(e.cents)])]);
    if (r === 'summary') return sendCsv(res, name('summary'), [['Line', 'Amount (JMD)'], ['Sales at the counter', c(sum.store.cents)], ['Sales online', c(sum.online.cents)], ['Refunds and returns', c(-sum.moneyBack)], ['Expenses', c(-sum.expenses.cents)], ['Net', c(sum.net)]]);
  }
  res.render('finance/reports', { title: 'Reports', tabs: secTabs(req), per, PERIODS: finance.PERIODS, sum, items: items.slice(0, 15), kinds, stockValue: finance.stockValue(db) });
});

module.exports = router;
