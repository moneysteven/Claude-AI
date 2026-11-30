// Owner (CEO) dashboard: money, orders, prices and stock, staff accounts, activity.
const express = require('express');
const auth = require('../lib/auth');
const orders = require('../lib/orders');
const catalog = require('../lib/catalog');
const staffLib = require('../lib/staff');
const { jmToday, jmDayStartIso, addDays, when, displayPhone } = require('../lib/util');

const router = express.Router();
const ownerOnly = auth.requirePerm('accounts'); // the owner
const fin = auth.requirePerm('finance');

const flash = (req, type, text) => { req.session.flash = { type, text }; };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ['pending', 'paid', 'ready', 'collected', 'refunded', 'cancelled', 'expired'];

// ---- overview
router.get('/', fin, (req, res) => res.redirect('/staff/finance'));

// ---- orders, with totals for the chosen dates, and a spreadsheet download
function orderFilters(q) {
  const today = jmToday();
  const range = ['today', '7', '30', 'all', 'custom'].includes(q.range) ? q.range : '30';
  let from = '', to = '';
  if (range === 'today') { from = today; to = today; }
  else if (range === '7') { from = addDays(today, -6); to = today; }
  else if (range === '30') { from = addDays(today, -29); to = today; }
  else if (range === 'custom') {
    from = DAY.test(q.from || '') ? q.from : addDays(today, -29);
    to = DAY.test(q.to || '') ? q.to : today;
    if (to < from) [from, to] = [to, from];
  }
  const status = STATUSES.includes(q.status) ? q.status : q.status === 'money' ? 'money' : '';
  return { range, from, to, status, q: String(q.q || '').trim().slice(0, 60) };
}

function queryOrders(db, f) {
  const statuses = f.status === 'money' ? orders.REVENUE : f.status ? [f.status] : null;
  return orders.listOrders(db, {
    statuses,
    q: f.q,
    from: f.from ? jmDayStartIso(f.from) : null,
    to: f.to ? jmDayStartIso(addDays(f.to, 1)) : null,
    limit: 5000,
  });
}

const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formulas
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

router.get('/orders', fin, (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const f = orderFilters(req.query);
  const list = queryOrders(db, f);

  if (req.query.format === 'csv') {
    const head = ['Order', 'Status', 'Placed (Jamaica time)', 'Paid (Jamaica time)', 'Customer', 'Phone', 'Email', 'Items', `Total (${cfg.currency})`, 'Payment by', 'Payment reference', 'Bagged by', 'Handed over by', 'Handed over at', 'Note'];
    const rows = list.map((o) => {
      const items = orders.getItems(db, o.id).map((i) => `${i.qty} x ${i.name} (${i.level})`).join('; ');
      return [o.number, o.status, when(o.created_at), when(o.paid_at), o.customer_name, displayPhone(o.customer_phone), o.customer_email, items,
        (o.total_cents / 100).toFixed(2), o.provider, o.provider_ref, o.ready_by || '', o.collected_by || '', when(o.collected_at), o.note];
    });
    const csv = '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
    const name = `possessions-orders-${f.from || 'all'}${f.to && f.to !== f.from ? `-to-${f.to}` : ''}.csv`;
    return res.type('text/csv').set('Content-Disposition', `attachment; filename="${name}"`).send(csv);
  }

  const sum = (st) => list.filter((o) => st.includes(o.status)).reduce((a, o) => ({ n: a.n + 1, cents: a.cents + o.total_cents }), { n: 0, cents: 0 });
  const totals = {
    received: sum(orders.REVENUE),
    waiting: sum(['paid', 'ready']),
    refunded: sum(['refunded']),
    unpaid: sum(['pending', 'cancelled', 'expired']),
  };
  const { tabs } = require('./_util');
  const secTabs = tabs(req, [['/staff/finance', 'Overview'], ['/staff/finance/transactions', 'Transactions'], ['/owner/orders', 'Orders'], ['/staff/finance/expenses', 'Expenses'], ['/staff/finance/invoices', 'Invoices'], ['/staff/finance/cash', 'Cash-up & payouts'], ['/staff/finance/reports', 'Reports']]);
  res.render('owner/orders', { title: 'Orders & money', f, list: list.slice(0, 500), more: list.length > 500, totals, STATUSES, tabs: secTabs });
});

// order detail is the same screen staff use, with owner actions added
router.get('/orders/:id', fin, (req, res) => res.redirect(`/staff/orders/${encodeURIComponent(req.params.id)}`));

function ownerAction(fn, okText) {
  return (req, res) => {
    const { db } = req.app.locals;
    const o = orders.getOrder(db, req.params.id);
    if (!o) return res.status(404).render('message', { title: 'Order not found', message: 'That order doesn’t exist.', back: '/owner/orders' });
    try {
      fn(db, o, req);
      flash(req, 'ok', okText(o));
    } catch (err) {
      if (!(err instanceof orders.OrderError)) throw err;
      flash(req, 'error', err.message);
    }
    res.redirect(303, `/staff/orders/${o.id}`);
  };
}
router.post('/orders/:id/refund', ownerOnly, ownerAction((db, o, req) => {
  const note = String(req.body.note || '').trim();
  if (note.length < 3) throw new orders.OrderError('Write the reason for the refund (and the refund reference, if you have it).');
  if (req.body.confirm !== 'yes') throw new orders.OrderError('Tick the box to confirm you have refunded the money in the payment account.');
  orders.markRefunded(db, o.id, req.user.name, note);
}, (o) => `Order #${o.number} recorded as refunded. Its items are back in stock.`));
router.post('/orders/:id/cancel', ownerOnly, ownerAction((db, o, req) => {
  if (o.status !== 'pending') throw new orders.OrderError('Only orders that are still waiting for payment can be cancelled.');
  orders.cancelUnpaid(db, o.id, { user: req.user.name, reason: 'Cancelled by the owner' });
}, (o) => `Order #${o.number} cancelled. Its items are back in stock.`));
router.post('/orders/:id/handover', ownerOnly, ownerAction((db, o, req) => {
  orders.ownerHandover(db, o.id, req.user.name, req.body.note);
}, (o) => `Order #${o.number} handed over without the code. Your note is saved.`));
router.post('/orders/:id/clear', ownerOnly, ownerAction((db, o, req) => {
  orders.clearAttention(db, o.id, req.user.name, req.body.note);
}, (o) => `Warning cleared on order #${o.number}. Staff can hand it over with the pickup code.`));

// ---- products: prices and what's on sale
router.get('/products', ownerOnly, (req, res) => {
  const { db, cfg } = req.app.locals;
  const held = orders.heldOnShelf(db);
  const rows = catalog.listProducts(db, { includeInactive: true }).map((p) => ({ ...p, held: held.get(p.id) || 0, status: catalog.stockStatus(p.qty, cfg.lowStockThreshold) }));
  res.render('owner/products', { title: 'Products & prices', rows });
});
const productForm = (res, { product = null, form = {}, errors = [] } = {}) => res.render('owner/product', {
  title: product ? `Edit ${product.name}` : 'Add a product', product, form, errors, CATEGORIES: catalog.CATEGORIES, LEVELS: catalog.SITE_LEVELS,
});
router.get('/products/new', ownerOnly, (req, res) => productForm(res, { form: { active: 1, level: 'All levels', qty: 0 } }));
router.post('/products', ownerOnly, (req, res) => {
  const { db } = req.app.locals;
  const { data, errors } = catalog.readProductForm(req.body);
  if (errors) { res.status(400); return productForm(res, { form: req.body, errors }); }
  catalog.createProduct(db, data, req.user.name);
  flash(req, 'ok', `Added ${data.name}. It shows on the website now${data.active ? '' : ' (hidden until you switch it on)'}.`);
  res.redirect(303, '/owner/products');
});
router.get('/products/:id', ownerOnly, (req, res) => {
  const { db } = req.app.locals;
  const p = catalog.getProduct(db, req.params.id);
  if (!p) return res.status(404).render('message', { title: 'Product not found', message: 'That product doesn’t exist.', back: '/owner/products' });
  productForm(res, { product: p, form: { ...p, price: (p.price_cents / 100).toFixed(2) } });
});
router.post('/products/:id', ownerOnly, (req, res) => {
  const { db } = req.app.locals;
  const p = catalog.getProduct(db, req.params.id);
  if (!p) return res.status(404).render('message', { title: 'Product not found', message: 'That product doesn’t exist.', back: '/owner/products' });
  const { data, errors } = catalog.readProductForm(req.body);
  if (errors) { res.status(400); return productForm(res, { product: p, form: req.body, errors }); }
  catalog.updateProduct(db, p.id, data, req.user.name);
  flash(req, 'ok', `Saved ${data.name}.`);
  res.redirect(303, '/owner/products');
});

// ---- More > Staff (was Staff accounts): add a person (name and role) with a one-time setup code,
// reset a sign-in, deactivate, and the shop sign-in email. The owner never chooses or sees a password.
const renderStaff = (req, res, extra = {}, status = 200) => res.status(status).render('owner/staff', {
  title: 'Staff', users: auth.listUsers(req.app.locals.db), signinEmail: auth.signinEmail(req.app.locals.db), form: {}, error: '', ...extra,
});
// the code and link, shown once (only their hashes are stored)
const showCode = (req, res, s, reset = false) => res.render('owner/setup-code', {
  title: 'Setup code', person: staffLib.callName(s.user.name), code: s.code, expiresAt: s.expiresAt, reset,
  link: `${req.app.locals.cfg.siteUrl}/staff/setup/${s.token}`,
});
router.get('/staff', ownerOnly, (req, res) => renderStaff(req, res));
router.post('/staff', ownerOnly, (req, res) => {
  const { db } = req.app.locals;
  const job = req.body.job === 'owner' || staffLib.DUTIES.includes(req.body.job) ? req.body.job : '';
  let s;
  try {
    if (!job) throw new Error('Choose their role.');
    const u = auth.createUser(db, { name: req.body.name, role: job === 'owner' ? 'owner' : 'staff', duty: job === 'owner' ? 'manager' : job }, req.user.name);
    db.prepare('UPDATE users SET can_return = ? WHERE id = ?').run(req.body.can_return === '1' ? 1 : 0, u.id);
    s = auth.issueSetup(db, u.id, req.user.name);
  } catch (err) {
    return renderStaff(req, res, { form: req.body, error: err.message }, 400);
  }
  showCode(req, res, s);
});
// role and returns permission
router.post('/staff/:uid/role', ownerOnly, (req, res) => {
  const { db } = req.app.locals;
  try {
    const u = auth.getUser(db, req.params.uid);
    if (!u) throw new Error('That person is no longer on the list.');
    if (u.role === 'owner') throw new Error('Owner accounts always have every permission.');
    if (!staffLib.DUTIES.includes(req.body.job)) throw new Error('Choose a role.');
    db.prepare('UPDATE users SET duty = ?, can_return = ? WHERE id = ?').run(req.body.job, req.body.can_return === '1' ? 1 : 0, u.id);
    require('../lib/db').logEvent(db, { type: 'user.role', user: req.user.name, detail: `${u.name}: ${require('../lib/roles').roleLabel({ role: 'staff', duty: req.body.job })}${req.body.can_return === '1' ? ', can process returns' : ''}` });
    flash(req, 'ok', `${u.name}’s role saved. Their menu changes the next time they open a page.`);
  } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, '/owner/staff');
});
// a new one-time setup code (someone who hasn't set up yet, or whose code ran out)
router.post('/staff/:uid/setup', ownerOnly, (req, res) => {
  try { showCode(req, res, auth.issueSetup(req.app.locals.db, req.params.uid, req.user.name)); } catch (err) { flash(req, 'error', err.message); res.redirect(303, '/owner/staff'); }
});
// reset: their password stops working now, and they choose a new one with a new setup code
function resetRoute(req, res) {
  try {
    if (Number(req.params.uid) === req.user.id) throw new Error('Change your own password on My profile.');
    showCode(req, res, auth.resetSignin(req.app.locals.db, req.params.uid, req.user.name), true);
  } catch (err) { flash(req, 'error', err.message); res.redirect(303, '/owner/staff'); }
}
router.post('/staff/:uid/reset', ownerOnly, resetRoute);
// retired: the owner used to type a password for someone; now that is a reset with a setup code
router.post('/staff/:uid/password', ownerOnly, resetRoute);
// retired: kiosk staff IDs and PINs (the data stays; nothing signs in with it)
router.post('/staff/:uid/kiosk', ownerOnly, (req, res) => {
  flash(req, 'error', 'PINs are retired. Everyone signs in with the shop email and their own password.');
  res.redirect(303, '/owner/staff');
});
router.post('/staff/:uid/active', ownerOnly, (req, res) => {
  const { db } = req.app.locals;
  try {
    if (Number(req.params.uid) === req.user.id) throw new Error('You can’t deactivate yourself.');
    auth.setActive(db, req.params.uid, req.body.active === '1', req.user.name);
    flash(req, 'ok', req.body.active === '1' ? 'Switched back on. Their own password works again.' : 'Deactivated. Their password no longer signs in. Their past clock-ins and actions stay in the log.');
  } catch (err) {
    flash(req, 'error', err.message);
  }
  res.redirect(303, '/owner/staff');
});
router.post('/staff/email', ownerOnly, (req, res) => {
  try {
    auth.setSigninEmail(req.app.locals.db, req.body.email, req.user.name);
    flash(req, 'ok', 'Sign-in email saved. Everyone uses it from their next sign-in.');
  } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, '/owner/staff');
});

// ---- timesheets: hours per person per day for one week, with a spreadsheet
router.get('/timesheets', (req, res) => { const q = new URLSearchParams(req.query).toString(); res.redirect(301, `/staff/people/attendance${q ? '?' + q : ''}`); });

// ---- activity log: who did what, when
router.get('/activity', auth.requirePerm('activity'), (req, res) => {
  const { db } = req.app.locals;
  const page = Math.max(1, Math.min(500, Number(req.query.page) || 1));
  const per = 60;
  // "who" is the person's current display name (by their stable id), or the name saved at the time
  const events = db.prepare(`SELECT e.*, o.number, u.name AS who_now FROM events e LEFT JOIN orders o ON o.id = e.order_id LEFT JOIN users u ON u.id = e.user_id ORDER BY e.id DESC LIMIT ${per + 1} OFFSET ${(page - 1) * per}`).all();
  res.render('owner/activity', { title: 'Activity', events: events.slice(0, per), page, more: events.length > per });
});

module.exports = router;
