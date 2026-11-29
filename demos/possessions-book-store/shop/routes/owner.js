// Owner (CEO) dashboard: money, orders, prices and stock, staff accounts, activity.
const express = require('express');
const auth = require('../lib/auth');
const orders = require('../lib/orders');
const catalog = require('../lib/catalog');
const metrics = require('../lib/metrics');
const { dailyChart } = require('../lib/chart');
const staffLib = require('../lib/staff');
const { jmToday, jmDayStartIso, addDays, when, displayPhone } = require('../lib/util');

const router = express.Router();
router.use(auth.requireRole('owner'));

const flash = (req, type, text) => { req.session.flash = { type, text }; };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ['pending', 'paid', 'ready', 'collected', 'refunded', 'cancelled', 'expired'];

// ---- overview
router.get('/', (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const m = metrics.overview(db, cfg);
  res.render('owner/overview', { title: 'Overview', m, chart: dailyChart(m.daily) });
});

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

router.get('/orders', (req, res) => {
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
  res.render('owner/orders', { title: 'Orders & money', f, list: list.slice(0, 500), more: list.length > 500, totals, STATUSES });
});

// order detail is the same screen staff use, with owner actions added
router.get('/orders/:id', (req, res) => res.redirect(`/staff/orders/${encodeURIComponent(req.params.id)}`));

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
router.post('/orders/:id/refund', ownerAction((db, o, req) => {
  const note = String(req.body.note || '').trim();
  if (note.length < 3) throw new orders.OrderError('Write the reason for the refund (and the refund reference, if you have it).');
  if (req.body.confirm !== 'yes') throw new orders.OrderError('Tick the box to confirm you have refunded the money in the payment account.');
  orders.markRefunded(db, o.id, req.user.name, note);
}, (o) => `Order #${o.number} recorded as refunded. Its items are back in stock.`));
router.post('/orders/:id/cancel', ownerAction((db, o, req) => {
  if (o.status !== 'pending') throw new orders.OrderError('Only orders that are still waiting for payment can be cancelled.');
  orders.cancelUnpaid(db, o.id, { user: req.user.name, reason: 'Cancelled by the owner' });
}, (o) => `Order #${o.number} cancelled. Its items are back in stock.`));
router.post('/orders/:id/handover', ownerAction((db, o, req) => {
  orders.ownerHandover(db, o.id, req.user.name, req.body.note);
}, (o) => `Order #${o.number} handed over without the code. Your note is saved.`));
router.post('/orders/:id/clear', ownerAction((db, o, req) => {
  orders.clearAttention(db, o.id, req.user.name, req.body.note);
}, (o) => `Warning cleared on order #${o.number}. Staff can hand it over with the pickup code.`));

// ---- products: prices and what's on sale
router.get('/products', (req, res) => {
  const { db, cfg } = req.app.locals;
  const held = orders.heldOnShelf(db);
  const rows = catalog.listProducts(db, { includeInactive: true }).map((p) => ({ ...p, held: held.get(p.id) || 0, status: catalog.stockStatus(p.qty, cfg.lowStockThreshold) }));
  res.render('owner/products', { title: 'Products & prices', rows });
});
const productForm = (res, { product = null, form = {}, errors = [] } = {}) => res.render('owner/product', {
  title: product ? `Edit ${product.name}` : 'Add a product', product, form, errors, CATEGORIES: catalog.CATEGORIES, LEVELS: catalog.SITE_LEVELS,
});
router.get('/products/new', (req, res) => productForm(res, { form: { active: 1, level: 'All levels', qty: 0 } }));
router.post('/products', (req, res) => {
  const { db } = req.app.locals;
  const { data, errors } = catalog.readProductForm(req.body);
  if (errors) { res.status(400); return productForm(res, { form: req.body, errors }); }
  catalog.createProduct(db, data, req.user.name);
  flash(req, 'ok', `Added ${data.name}. It shows on the website now${data.active ? '' : ' (hidden until you switch it on)'}.`);
  res.redirect(303, '/owner/products');
});
router.get('/products/:id', (req, res) => {
  const { db } = req.app.locals;
  const p = catalog.getProduct(db, req.params.id);
  if (!p) return res.status(404).render('message', { title: 'Product not found', message: 'That product doesn’t exist.', back: '/owner/products' });
  productForm(res, { product: p, form: { ...p, price: (p.price_cents / 100).toFixed(2) } });
});
router.post('/products/:id', (req, res) => {
  const { db } = req.app.locals;
  const p = catalog.getProduct(db, req.params.id);
  if (!p) return res.status(404).render('message', { title: 'Product not found', message: 'That product doesn’t exist.', back: '/owner/products' });
  const { data, errors } = catalog.readProductForm(req.body);
  if (errors) { res.status(400); return productForm(res, { product: p, form: req.body, errors }); }
  catalog.updateProduct(db, p.id, data, req.user.name);
  flash(req, 'ok', `Saved ${data.name}.`);
  res.redirect(303, '/owner/products');
});

// ---- staff accounts
router.get('/staff', (req, res) => {
  const { db } = req.app.locals;
  res.render('owner/staff', { title: 'Staff accounts', users: auth.listUsers(db), form: {}, error: '' });
});
router.post('/staff', (req, res) => {
  const { db } = req.app.locals;
  try {
    auth.createUser(db, { username: req.body.username, name: req.body.name, role: req.body.role === 'owner' ? 'owner' : 'staff', password: req.body.password }, req.user.name);
    const u = auth.findUser(db, req.body.username);
    db.prepare('UPDATE users SET duty = ? WHERE id = ?').run(staffLib.DUTIES.includes(req.body.duty) ? req.body.duty : 'counter', u.id);
    if (req.body.staff_no || req.body.pin) staffLib.setPin(db, u.id, req.body.pin, req.body.staff_no, req.user.name);
  } catch (err) {
    return res.status(400).render('owner/staff', { title: 'Staff accounts', users: auth.listUsers(db), form: req.body, error: err.message });
  }
  flash(req, 'ok', `Account created for ${req.body.name}. Give them their username and password in person.`);
  res.redirect(303, '/owner/staff');
});
router.post('/staff/:uid/password', (req, res) => {
  const { db } = req.app.locals;
  try {
    auth.setPassword(db, req.params.uid, req.body.password, req.user.name);
    if (Number(req.params.uid) === req.user.id) auth.startSession(req, auth.getUser(db, req.user.id));
    flash(req, 'ok', 'Password changed. They are signed out everywhere and use the new password from now on.');
  } catch (err) {
    flash(req, 'error', err.message);
  }
  res.redirect(303, '/owner/staff');
});
router.post('/staff/:uid/kiosk', (req, res) => {
  const { db } = req.app.locals;
  try {
    staffLib.setPin(db, req.params.uid, req.body.pin, req.body.staff_no, req.user.name);
    if (staffLib.DUTIES.includes(req.body.duty)) db.prepare('UPDATE users SET duty = ? WHERE id = ?').run(req.body.duty, Number(req.params.uid));
    flash(req, 'ok', 'Kiosk ID and PIN saved. Give the PIN to that person in private.');
  } catch (err) {
    flash(req, 'error', err.message);
  }
  res.redirect(303, '/owner/staff');
});
router.post('/staff/:uid/active', (req, res) => {
  const { db } = req.app.locals;
  try {
    if (Number(req.params.uid) === req.user.id) throw new Error('You can’t switch off your own account.');
    auth.setActive(db, req.params.uid, req.body.active === '1', req.user.name);
    flash(req, 'ok', req.body.active === '1' ? 'Account switched on.' : 'Account switched off. That person is signed out and can’t sign in.');
  } catch (err) {
    flash(req, 'error', err.message);
  }
  res.redirect(303, '/owner/staff');
});

// ---- timesheets: hours per person per day for one week, with a spreadsheet
router.get('/timesheets', (req, res) => {
  const { db } = req.app.locals;
  const week = DAY.test(req.query.week || '') ? req.query.week : jmToday();
  const ts = staffLib.timesheet(db, week);
  if (req.query.format === 'csv') {
    const h = (x) => x.toFixed(2);
    const head = ['Staff', 'Staff ID', ...ts.days, 'Total hours'];
    const rows = ts.rows.map((r) => [r.name, r.staff_no || '', ...r.hours.map(h), h(r.total)]);
    const shiftsHead = ['', '', '', '', '', '', '', '', '', ''];
    const detail = [['Staff', 'Clocked in (Jamaica time)', 'Clocked out (Jamaica time)', 'Breaks']].concat(ts.rows.flatMap((r) => r.shifts.map((s) => [r.name, when(s.clock_in), s.clock_out ? when(s.clock_out) : 'On shift', s.breaks.map((b) => `${when(b.start_at)} to ${b.end_at ? when(b.end_at) : 'now'}`).join('; ')])));
    const csv = '\ufeff' + [head, ...rows, shiftsHead, ...detail].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
    return res.type('text/csv').set('Content-Disposition', `attachment; filename="possessions-timesheet-${ts.days[0]}.csv"`).send(csv);
  }
  res.render('owner/timesheets', { title: 'Timesheets', ts, week, prev: addDays(ts.days[0], -7), next: addDays(ts.days[0], 7), isThisWeek: ts.days.includes(jmToday()) });
});

// ---- activity log: who did what, when
router.get('/activity', (req, res) => {
  const { db } = req.app.locals;
  const page = Math.max(1, Math.min(500, Number(req.query.page) || 1));
  const per = 60;
  const events = db.prepare(`SELECT e.*, o.number FROM events e LEFT JOIN orders o ON o.id = e.order_id ORDER BY e.id DESC LIMIT ${per + 1} OFFSET ${(page - 1) * per}`).all();
  res.render('owner/activity', { title: 'Activity', events: events.slice(0, per), page, more: events.length > per });
});

module.exports = router;
