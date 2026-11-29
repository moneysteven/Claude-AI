// The counter: checkout (sales in the shop) and returns.
const express = require('express');
const auth = require('../lib/auth');
const roles = require('../lib/roles');
const orders = require('../lib/orders');
const pos = require('../lib/pos');
const returns = require('../lib/returns');
const customers = require('../lib/customers');
const { pageSpec } = require('../lib/list');
const { jmToday, jmDayStartIso, money, parseMoney, clean } = require('../lib/util');
const { flash, asArray, notFound, tabs, wantsJson } = require('./_util');

const checkout = express.Router();
checkout.use(auth.requirePerm('checkout'));

checkout.get('/', (req, res) => {
  const { db, cfg } = req.app.locals;
  const since = jmDayStartIso(jmToday());
  const done = req.query.done ? orders.getOrder(db, req.query.done) : null;
  res.render('sales/checkout', {
    title: 'Checkout', wideContent: true,
    methods: cfg.storePaymentMethods,
    done: done && done.channel === 'store' ? { order: done, items: orders.getItems(db, done.id) } : null,
    mine: pos.mineToday(db, req.user.name, since).slice(0, 8),
    pickups: db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'ready'").get().n,
  });
});

// customers for the sale (lookup, or add a new one in a couple of fields)
checkout.get('/customers.json', (req, res) => {
  const { db } = req.app.locals;
  res.set('Cache-Control', 'no-store').json(customers.lookup(db, req.query.q).map((c) => ({ id: c.id, name: c.name, phone: c.phone ? require('../lib/util').displayPhone(c.phone) : '', email: c.email })));
});
checkout.post('/customers', (req, res) => {
  const { db } = req.app.locals;
  const { data, errors } = customers.readForm(req.body);
  const first = Object.values(errors)[0];
  if (first) return res.json({ ok: false, error: first });
  try {
    const id = customers.create(db, data, req.user.name);
    res.json({ ok: true, customer: { id, name: data.name, phone: data.phone ? require('../lib/util').displayPhone(data.phone) : '' } });
  } catch (err) { res.json({ ok: false, error: err.message }); }
});

checkout.post('/', (req, res) => {
  const { db, cfg } = req.app.locals;
  let lines = [];
  try { lines = JSON.parse(String(req.body.cart || '[]')); } catch { lines = []; }
  const tendered = String(req.body.tendered || '').trim() === '' ? null : parseMoney(req.body.tendered);
  try {
    if (String(req.body.tendered || '').trim() !== '' && tendered === null) throw new pos.SaleError('Enter the cash given as a number, for example 5000.');
    const sale = pos.createSale(db, cfg, { lines, method: String(req.body.method || ''), tenderedCents: tendered, customerId: Number(req.body.customer_id) || null, user: req.user.name });
    if (wantsJson(req)) return res.json({ ok: true, id: sale.id });
    res.redirect(303, `/staff/checkout?done=${encodeURIComponent(sale.id)}`);
  } catch (err) {
    if (!(err instanceof pos.SaleError)) throw err;
    if (wantsJson(req)) return res.json({ ok: false, error: err.message });
    flash(req, 'error', err.message);
    res.redirect(303, '/staff/checkout');
  }
});

// ---- returns
const ret = express.Router();
ret.use(auth.requirePerm('returns', 'returns.process'));
const retTabs = (req, waiting) => tabs(req, [['/staff/returns', 'All returns'], ['/staff/returns/new', 'Start a return']]).concat([]);

ret.get('/', (req, res) => {
  const { db } = req.app.locals;
  const status = ['requested', 'done', 'declined'].includes(req.query.status) ? req.query.status : '';
  const total = returns.list(db, { status, limit: 0 }).total;
  const p = pageSpec(req.query, total, 25);
  const waiting = returns.list(db, { status: 'requested', limit: 0 }).total;
  res.render('sales/returns', { title: 'Returns', tabs: retTabs(req, waiting), status, waiting, rows: returns.list(db, { status, limit: p.per, offset: p.offset }).rows, p, STATUS: returns.STATUS });
});

ret.get('/new', (req, res) => {
  const { db, cfg } = req.app.locals;
  const q = clean(req.query.q, 60);
  let info = null;
  if (req.query.order) {
    info = returns.returnable(db, req.query.order);
    if (!info) return notFound(res, 'Sale', '/staff/returns/new');
  }
  const found = q && !info ? orders.listOrders(db, { q, limit: 20 }).filter((o) => ['collected', 'paid', 'ready'].includes(o.status)) : [];
  if (found.length === 1 && found[0].status === 'collected' && /^#?\d+$/.test(q)) return res.redirect(`/staff/returns/new?order=${encodeURIComponent(found[0].id)}`);
  const methods = info ? (info.order.channel === 'online' ? ['Original card payment', ...cfg.storePaymentMethods] : cfg.storePaymentMethods) : [];
  res.render('sales/return-new', { title: 'Start a return', tabs: retTabs(req), q, found, info, methods, canProcess: roles.can(req.user, 'returns.process') });
});

ret.post('/', (req, res) => {
  const { db, cfg } = req.app.locals;
  const lines = asArray(req.body.line).map((line, i) => ({ line, qty: asArray(req.body.qty)[i], restock: asArray(req.body.restock)[i] !== '0' }));
  try {
    const r = returns.create(db, cfg, { orderId: req.body.order_id, lines, reason: req.body.reason, method: req.body.method, user: req.user.name, canProcess: roles.can(req.user, 'returns.process') });
    flash(req, 'ok', r.status === 'done'
      ? `Return ${r.number} done. Give back ${money(r.total_cents, cfg.currency)} by ${r.refund_method.toLowerCase()}.`
      : `Return ${r.number} sent to the manager for approval. Don’t give the money back yet.`);
    res.redirect(303, `/staff/returns/${r.id}`);
  } catch (err) {
    if (!(err instanceof returns.ReturnError)) throw err;
    flash(req, 'error', err.message);
    res.redirect(303, `/staff/returns/new?order=${encodeURIComponent(req.body.order_id || '')}`);
  }
});

ret.get('/:id', (req, res) => {
  const { db } = req.app.locals;
  const r = returns.get(db, req.params.id);
  if (!r) return notFound(res, 'Return', '/staff/returns');
  res.render('sales/return', { title: `Return ${r.number}`, r, items: returns.itemsOf(db, r.id), canProcess: roles.can(req.user, 'returns.process'), STATUS: returns.STATUS });
});

ret.post('/:id/decide', auth.requirePerm('returns.process'), (req, res) => {
  const { db, cfg } = req.app.locals;
  try {
    const r = returns.decide(db, cfg, req.params.id, req.body.decision === 'approve', req.body.note, req.user.name);
    flash(req, 'ok', r.status === 'done' ? `Return ${r.number} approved. Give back ${money(r.total_cents, cfg.currency)} by ${r.refund_method.toLowerCase()}.` : `Return ${r.number} declined.`);
  } catch (err) {
    if (!(err instanceof returns.ReturnError)) throw err;
    flash(req, 'error', err.message);
  }
  res.redirect(303, `/staff/returns/${encodeURIComponent(req.params.id)}`);
});

module.exports = { checkout, returns: ret };
