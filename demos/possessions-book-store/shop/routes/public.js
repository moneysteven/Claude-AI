// Customer side: the website (with live stock), checkout, payment, order + receipt pages.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const catalog = require('../lib/catalog');
const orders = require('../lib/orders');
const { getProvider } = require('../lib/payments');
const { receiptPdf, qrSvg } = require('../lib/receipts');
const mail = require('../lib/mail');
const { normalizePhone, validEmail, clean } = require('../lib/util');

const router = express.Router();

// ---- the website, with the live stock list (and prices) swapped into the page
const DATA_RE = /(<script type="application\/json" id="stock-data">)([\s\S]*?)(<\/script>)/;
let siteHtml = null;
let siteBase = {};
let siteMtime = 0;
function sitePage(cfg) {
  const file = path.join(cfg.siteDir, 'index.html');
  const m = fs.statSync(file).mtimeMs;
  if (!siteHtml || m !== siteMtime) {
    siteHtml = fs.readFileSync(file, 'utf8');
    siteMtime = m;
    // categories, services, sources and levels come from the built page; items come from the database
    try {
      const { items, ...rest } = JSON.parse((DATA_RE.exec(siteHtml) || [])[2] || '{}');
      siteBase = rest;
    } catch { siteBase = {}; }
  }
  return siteHtml;
}
router.get(['/', '/index.html'], (req, res) => {
  if (req.path === '/index.html') return res.redirect(301, '/');
  const { db, cfg } = req.app.locals;
  const html = sitePage(cfg);
  const json = JSON.stringify(catalog.siteStock(db, cfg, siteBase)).replace(/</g, '\\u003c');
  res.set('Cache-Control', 'no-store').type('html').send(html.replace(DATA_RE, (m, a, b, c) => a + json + c));
});
router.get('/api/stock', (req, res) => {
  const { db, cfg } = req.app.locals;
  sitePage(cfg);
  res.set('Cache-Control', 'no-store').json(catalog.siteStock(db, cfg, siteBase));
});

// ---- checkout
function checkoutLines(db, cfg, ids, qtys) {
  // rows for the checkout page: every requested product with what can be ordered
  const seen = new Set();
  const rows = [];
  ids.forEach((id, i) => {
    id = String(id || '').slice(0, 100);
    if (!id || seen.has(id)) return;
    seen.add(id);
    const p = catalog.getProduct(db, id);
    if (!p || !p.active) return;
    const max = Math.max(0, Math.min(p.qty, cfg.maxQtyPerItem));
    const wanted = qtys ? Number(qtys[i]) : 1;
    rows.push({ p, max, qty: Number.isInteger(wanted) ? Math.min(Math.max(wanted, 0), max) : Math.min(1, max), priced: p.price_cents > 0 });
  });
  return rows.slice(0, 60);
}
const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

router.get('/checkout', (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const ids = String(req.query.items || '').split(',').filter(Boolean).slice(0, 60);
  const rows = checkoutLines(db, cfg, ids);
  res.render('checkout', { title: 'Checkout', rows, form: {}, errors: [] });
});

// simple per-visitor limit so nobody can tie up the shelves with unpaid orders
const recent = new Map();
function tooMany(ip) {
  const list = (recent.get(ip) || []).filter((t) => Date.now() - t < 3600000);
  recent.set(ip, list);
  if (list.length >= 15) return true;
  list.push(Date.now());
  return false;
}

router.post('/checkout', async (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const ids = asArray(req.body.id);
  const qtys = asArray(req.body.qty);
  const rows = checkoutLines(db, cfg, ids, qtys);
  const form = { name: clean(req.body.name, 60), phone: clean(req.body.phone, 30), email: clean(req.body.email, 120).toLowerCase() };
  const errors = [];
  if (form.name.length < 2) errors.push('Enter your name.');
  const phone = normalizePhone(form.phone);
  if (!phone) errors.push('Enter a Jamaican phone number, for example 876 555 1234.');
  if (form.email && !validEmail(form.email)) errors.push('Check your email address (or leave it empty).');
  // exactly what the customer asked for: never quietly change a quantity
  const lines = [];
  let badQty = false;
  ids.forEach((id, i) => {
    const q = Number(qtys[i]);
    if (!Number.isInteger(q) || q < 0 || q > cfg.maxQtyPerItem) badQty = true;
    else if (q > 0) lines.push({ id: String(id).slice(0, 100), qty: q });
  });
  if (badQty) errors.push(`Quantities must be whole numbers from 0 to ${cfg.maxQtyPerItem}.`);
  else if (!lines.length) errors.push('Choose at least one item.');
  if (!errors.length && tooMany(req.ip)) errors.push('Too many orders from this device in the last hour. Please call the shop.');
  if (errors.length) return res.status(400).render('checkout', { title: 'Checkout', rows, form, errors });

  let order;
  try {
    order = orders.createOrder(db, cfg, { lines, customer: { name: form.name, phone, email: form.email } });
  } catch (err) {
    if (!(err instanceof orders.OrderError)) throw err;
    const msg = [err.message, ...(err.details || []).filter((d) => d.name).map((d) => `${d.name}: ${d.reason}`)];
    return res.status(409).render('checkout', { title: 'Checkout', rows: checkoutLines(db, cfg, ids, qtys), form, errors: msg });
  }
  try {
    const { redirect } = await getProvider(cfg.paymentProvider).start(cfg, order);
    res.redirect(303, redirect);
  } catch (err) {
    console.error('[checkout] payment start failed:', err.message);
    orders.cancelUnpaid(db, order.id, { reason: 'Payment page could not be opened' });
    res.status(502).render('checkout', { title: 'Checkout', rows: checkoutLines(db, cfg, ids, qtys), form, errors: ['We couldn’t open the payment page just now. Nothing was charged. Please try again in a minute.'] });
  }
});

// ---- order access: the link carries a secret token, order ids alone aren't enough
function orderFor(req) {
  const { db } = req.app.locals;
  const o = orders.getOrder(db, req.params.id);
  const t = String(req.query.t || req.body?.t || '');
  if (!o || t.length !== o.token.length || !crypto.timingSafeEqual(Buffer.from(t), Buffer.from(o.token))) return null;
  return o;
}
const notFound = (res) => res.status(404).render('message', { title: 'Order not found', message: 'Check the link from your receipt, or call the shop.', back: '/' });

async function afterPaid(cfg, db, result) {
  if (!result.first) return;
  try { await mail.sendPaid(cfg, result.order, orders.getItems(db, result.order.id)); } catch (e) { console.error('[mail] paid:', e.message); }
}

// ---- test payment page (only exists in test mode)
router.get('/pay/test/:id', (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = orderFor(req);
  if (!o || o.provider !== 'test') return notFound(res);
  if (o.status !== 'pending') return res.redirect(`/order/${o.id}?t=${o.token}`);
  res.render('test-pay', { title: 'Test payment', order: o, items: orders.getItems(db, o.id), cfg });
});
router.post('/pay/test/:id', async (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = orderFor(req);
  if (!o || o.provider !== 'test' || cfg.paymentProvider !== 'test') return notFound(res);
  if (req.body.action === 'pay') {
    const result = orders.markPaid(db, o.id, { providerRef: `TEST-${o.number}`, amountCents: o.total_cents, source: 'test' });
    await afterPaid(cfg, db, result);
  } else {
    orders.cancelUnpaid(db, o.id, { reason: 'Customer cancelled on the payment page' });
  }
  res.redirect(303, `/order/${o.id}?t=${o.token}`);
});

// ---- order status / confirmation / receipt
router.get('/order/:id', async (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = orderFor(req);
  if (!o) return notFound(res);
  const items = orders.getItems(db, o.id);
  const qr = ['paid', 'ready'].includes(o.status) ? await qrSvg(cfg, o) : '';
  if (o.status === 'pending') res.set('Refresh', '8'); // updates by itself once the payment lands
  res.render('order', { title: `Order #${o.number}`, order: o, items, qr });
});
router.get('/order/:id/receipt.pdf', async (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = orderFor(req);
  if (!o || o.status === 'pending') return notFound(res);
  const pdf = await receiptPdf(cfg, o, orders.getItems(db, o.id));
  res.type('pdf').set('Content-Disposition', `inline; filename="receipt-${o.number}.pdf"`).send(pdf);
});

module.exports = router;
module.exports.afterPaid = afterPaid;
