// Staff dashboard: see paid orders, bag them, hand them over with the pickup code.
const crypto = require('node:crypto');
const express = require('express');
const auth = require('../lib/auth');
const orders = require('../lib/orders');
const catalog = require('../lib/catalog');
const mail = require('../lib/mail');
const { receiptPdf } = require('../lib/receipts');
const { normalizeCode, waLink } = require('../lib/util');
const { logEvent } = require('../lib/db');

const router = express.Router();
const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const flash = (req, type, text) => { req.session.flash = { type, text }; };
const safeNext = (n) => (typeof n === 'string' && /^\/(staff|owner)(\/|$|\?)/.test(n) && !n.startsWith('//') ? n : '');

// ---- sign in / out
router.get('/login', (req, res) => {
  if (req.user) return res.redirect(req.user.role === 'owner' ? '/owner' : '/staff');
  res.render('staff/login', { title: 'Staff sign in', error: '', username: '', next: safeNext(req.query.next) });
});

router.post('/login', (req, res) => {
  const { db } = req.app.locals;
  const username = String(req.body.username || '').trim().toLowerCase().slice(0, 40);
  const next = safeNext(req.body.next);
  const key = `${req.ip}|${username}`;
  const fail = (msg) => res.status(401).render('staff/login', { title: 'Staff sign in', error: msg, username, next });
  if (auth.loginBlocked(key)) return fail('Too many tries. Wait 15 minutes, or ask the owner to reset your password.');
  const u = auth.findUser(db, username);
  if (!u || !u.active || !auth.verifyPassword(req.body.password, u.pass_hash)) {
    auth.noteFailure(key);
    return fail('That username and password don’t match.');
  }
  auth.clearFailures(key);
  auth.startSession(req, u);
  logEvent(db, { type: 'user.login', user: u.name });
  res.redirect(303, next || (u.role === 'owner' ? '/owner' : '/staff'));
});

router.post('/logout', (req, res) => {
  req.session = null;
  res.redirect(303, '/staff/login');
});

// everything below needs a signed-in staff member or owner
router.use(auth.requireRole('staff', 'owner'));

// ---- the board
function boardSignature(b) {
  const parts = [...b.toPrepare, ...b.ready].map((o) => `${o.id}:${o.status}:${o.attention ? 1 : 0}`);
  parts.push(`c${b.collected.length}`);
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 16);
}

router.get('/', (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const b = orders.board(db);
  res.render('staff/board', { title: 'Orders', b, sig: boardSignature(b) });
});

router.get('/board.json', (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const b = orders.board(db);
  res.set('Cache-Control', 'no-store').json({ sig: boardSignature(b), toPrepare: b.toPrepare.length, ready: b.ready.length, newest: b.toPrepare.length ? b.toPrepare[b.toPrepare.length - 1].number : null });
});

// ---- pickup: type the code or scan the QR on the customer's receipt
router.get('/pickup', (req, res) => {
  const { db } = req.app.locals;
  const raw = String(req.query.code || '').slice(0, 20);
  if (!raw) return res.render('staff/pickup', { title: 'Pickup', code: '', error: '' });
  const code = normalizeCode(raw);
  const o = code ? orders.findByCode(db, code) : null;
  if (!o) {
    logEvent(db, { type: 'pickup.unknown_code', user: req.user.name, detail: `code entered: ${raw}` });
    return res.status(404).render('staff/pickup', {
      title: 'Pickup', code: raw,
      error: code ? 'No order has that pickup code. Check each letter with the customer, or search by their name or phone number.' : 'A pickup code is 6 letters and numbers, like ABC-123.',
    });
  }
  res.redirect(303, `/staff/orders/${o.id}?code=${encodeURIComponent(code)}`);
});

// ---- find an order by number, name, phone or code
router.get('/find', (req, res) => {
  const { db } = req.app.locals;
  const q = String(req.query.q || '').trim().slice(0, 60);
  const list = q ? orders.listOrders(db, { q, limit: 50 }) : [];
  res.render('staff/find', { title: 'Find an order', q, list });
});

// ---- one order
function loadOrder(req, res) {
  const { db } = req.app.locals;
  const o = orders.getOrder(db, req.params.id);
  if (!o) { res.status(404).render('message', { title: 'Order not found', message: 'That order doesn’t exist.', back: '/staff' }); return null; }
  return o;
}

router.get('/orders/:id', (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  const code = normalizeCode(req.query.code);
  const items = orders.getItems(db, o.id);
  const readyText = `Hello ${o.customer_name}, your order #${o.number} from ${cfg.shop.name} is packed and ready for pickup. Please bring your pickup code (it is on your receipt): ${mail.receiptLink(cfg, o)}\n${cfg.shop.directions}.`;
  res.render('staff/order', {
    title: `Order #${o.number}`, order: o, items, events: orders.eventsFor(db, o.id),
    // a code that came from the QR / pickup screen and matches this order
    verifiedCode: code && code === o.code ? code : '',
    waReady: waLink(o.customer_phone, readyText),
    waCall: waLink(o.customer_phone, `Hello ${o.customer_name}, this is ${cfg.shop.name} about your order #${o.number}.`),
  });
});

// Bagged: every item must be ticked
router.post('/orders/:id/ready', async (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  const items = orders.getItems(db, o.id);
  const ticked = new Set(asArray(req.body.packed).map(String));
  // keep a scanned pickup code on the page so the hand-over can follow straight away
  const back = `/staff/orders/${o.id}${normalizeCode(req.body.code) === o.code ? `?code=${encodeURIComponent(o.code)}` : ''}`;
  if (items.some((_, i) => !ticked.has(String(i)))) {
    flash(req, 'error', 'Tick every item as you put it in the bag, then press “Bagged and ready”.');
    return res.redirect(303, back);
  }
  try {
    const updated = orders.markReady(db, o.id, req.user.name);
    flash(req, 'ok', `Order #${o.number} is ready. Print the bag label, then let the customer know.`);
    mail.sendReady(cfg, updated).catch((e) => console.error('[mail] ready:', e.message));
  } catch (err) {
    if (!(err instanceof orders.OrderError)) throw err;
    flash(req, 'error', err.message);
  }
  res.redirect(303, back);
});

// Hand-over: right code + every item checked + receipt given
router.post('/orders/:id/collect', (req, res) => {
  const { db } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  const items = orders.getItems(db, o.id);
  const ticked = new Set(asArray(req.body.check).map(String));
  const code = String(req.body.code || '').slice(0, 20);
  const back = `/staff/orders/${o.id}${normalizeCode(code) === o.code ? `?code=${encodeURIComponent(o.code)}` : ''}`;
  if (items.some((_, i) => !ticked.has(String(i)))) {
    flash(req, 'error', 'Check every item with the customer before handing over.');
    return res.redirect(303, back);
  }
  if (req.body.receipt !== 'yes') {
    flash(req, 'error', 'Give the customer their receipt and tick “Receipt given”.');
    return res.redirect(303, back);
  }
  try {
    orders.collect(db, o.id, code, req.user.name);
    flash(req, 'ok', `Order #${o.number} handed over to ${o.customer_name}. All done.`);
    res.redirect(303, `/staff/orders/${o.id}`);
  } catch (err) {
    if (!(err instanceof orders.OrderError)) throw err;
    flash(req, 'error', err.message);
    res.redirect(303, back);
  }
});

// ---- printing: receipt for the customer, label for the bag
router.get('/orders/:id/receipt', (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  if (o.status === 'pending') return res.status(409).render('message', { title: 'Not paid', message: 'This order hasn’t been paid, so there is no receipt.', back: `/staff/orders/${o.id}` });
  res.render('print/receipt', { title: `Receipt #${o.number}`, order: o, items: orders.getItems(db, o.id), qr: '', cfg });
});
router.get('/orders/:id/receipt.pdf', async (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  if (o.status === 'pending') return res.status(409).send('Not paid');
  const pdf = await receiptPdf(cfg, o, orders.getItems(db, o.id));
  res.type('pdf').set('Content-Disposition', `inline; filename="receipt-${o.number}.pdf"`).send(pdf);
});
router.get('/orders/:id/label', (req, res) => {
  const { db } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  res.render('print/label', { title: `Bag label #${o.number}`, order: o, items: orders.getItems(db, o.id) });
});

// ---- stock count
router.get('/stock', (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const held = orders.heldOnShelf(db);
  const rows = catalog.listProducts(db).map((p) => ({ ...p, held: held.get(p.id) || 0, status: catalog.stockStatus(p.qty, cfg.lowStockThreshold) }));
  res.render('staff/stock', { title: 'Stock count', rows, q: String(req.query.q || '').slice(0, 60) });
});
router.post('/stock/:id', (req, res) => {
  const { db } = req.app.locals;
  const held = orders.heldOnShelf(db).get(req.params.id) || 0;
  const counted = Number(String(req.body.counted || '').trim());
  try {
    const p = catalog.getProduct(db, req.params.id);
    const changed = catalog.setShelfCount(db, req.params.id, counted, held, req.user.name);
    flash(req, 'ok', changed ? `Saved: ${p.name} — ${counted} on the shelf.` : `No change for ${p.name}.`);
  } catch (err) {
    flash(req, 'error', err.message);
  }
  res.redirect(303, `/staff/stock#p-${encodeURIComponent(req.params.id)}`);
});

// ---- my account
router.get('/account', (req, res) => res.render('staff/account', { title: 'My account', error: '' }));
router.post('/account', (req, res) => {
  const { db } = req.app.locals;
  const fail = (m) => res.status(400).render('staff/account', { title: 'My account', error: m });
  if (!auth.verifyPassword(req.body.current, req.user.pass_hash)) return fail('Your current password isn’t right.');
  if (req.body.password !== req.body.password2) return fail('The two new passwords don’t match.');
  try {
    auth.setPassword(db, req.user.id, req.body.password, req.user.name);
  } catch (err) {
    return fail(err.message);
  }
  auth.startSession(req, auth.getUser(db, req.user.id));
  flash(req, 'ok', 'Password changed.');
  res.redirect(303, '/staff');
});

module.exports = router;
