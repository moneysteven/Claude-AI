// Staff dashboard: see paid orders, bag them, hand them over with the pickup code.
const crypto = require('node:crypto');
const express = require('express');
const auth = require('../lib/auth');
const orders = require('../lib/orders');
const catalog = require('../lib/catalog');
const mail = require('../lib/mail');
const { receiptPdf } = require('../lib/receipts');
const { normalizeCode, waLink, clock } = require('../lib/util');
const { logEvent } = require('../lib/db');
const staff = require('../lib/staff');
const announce = require('../lib/announce');
const bus = require('../lib/bus');

const router = express.Router();
const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const flash = (req, type, text) => { req.session.flash = { type, text }; };
const safeNext = (n) => (typeof n === 'string' && /^\/(staff|owner)(\/|$|\?)/.test(n) && !n.startsWith('//') ? n : '');

// ---- sign in / out
router.get('/login', (req, res) => {
  if (req.user) return res.redirect(require('../lib/roles').landing(req.user));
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
  res.redirect(303, next || require('../lib/roles').landing(u));
});

router.post('/logout', (req, res) => {
  req.session = null;
  res.redirect(303, '/staff/clock');
});

// ---- the clock-in kiosk: the staff entry point (the owner's password sign-in stays at /staff/login)
function kioskTiles(db) {
  return staff.kioskStaff(db).map((u) => {
    const sh = staff.openShift(db, u.id);
    return { staff_no: u.staff_no, name: u.name, first: staff.firstName(u.name), initials: staff.initials(u.name), demo: /\(demo\)/i.test(u.name), since: sh ? clock(sh.clock_in) : '' };
  });
}
router.get('/clock', (req, res) => {
  const { db } = req.app.locals;
  const out = req.query.out ? auth.getUser(db, req.query.out) : null;
  const last = out ? db.prepare('SELECT * FROM shifts WHERE user_id = ? AND clock_out IS NOT NULL ORDER BY id DESC LIMIT 1').get(out.id) : null;
  res.render('staff/kiosk', {
    title: 'Clock in', tiles: kioskTiles(db), next: safeNext(req.query.next), error: '',
    bye: out && last ? `Clocked out, ${staff.firstName(out.name)}, at ${clock(last.clock_out)}. See you next time.` : '',
  });
});
router.post('/clock', (req, res) => {
  const { db } = req.app.locals;
  const json = /json/.test(req.get('accept') || '');
  const no = String(req.body.staff_no || '').replace(/\D/g, '').slice(0, 6);
  const r = staff.checkPin(db, no, String(req.body.pin || '').slice(0, 8));
  if (!r.user) {
    const msg = r.error === 'locked' ? `Too many wrong PINs. Try again in ${r.wait} seconds.` : 'That PIN didn’t match. Try again.';
    // the kiosk's own script reads the answer (no error status, so the browser console stays clean)
    if (json) return res.json({ ok: false, error: r.error, message: msg, wait: r.wait || 0 });
    return res.status(401).render('staff/kiosk', { title: 'Clock in', tiles: kioskTiles(db), next: '', error: msg, bye: '' });
  }
  auth.startSession(req, r.user);
  const { already } = staff.clockIn(db, r.user);
  logEvent(db, { type: 'user.login', user: r.user.name, detail: 'kiosk' });
  const to = `/staff/welcome${already ? '?back=1' : ''}`;
  if (json) return res.json({ ok: true, redirect: to });
  res.redirect(303, to);
});

// everything below needs a signed-in staff member or owner
router.use(auth.requireRole('staff', 'owner'));

// where each person starts: their own home
const homeFor = (u) => require('../lib/roles').landing(u);

// ---- welcome moment after the PIN, then into the dashboard
router.get('/welcome', (req, res) => {
  const { db } = req.app.locals;
  const sh = staff.openShift(db, req.user.id);
  res.render('staff/welcome', { title: 'Welcome', first: staff.firstName(req.user.name), since: sh ? clock(sh.clock_in) : '', back: req.query.back === '1', to: homeFor(req.user) });
});

// ---- home: the greeting and this person's own cards
router.get('/home', (req, res) => {
  const roles = require('../lib/roles');
  const land = roles.landing(req.user);
  if (land !== '/staff/home') return res.redirect(land); // the cashier starts at the checkout, fulfillment at the orders
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const ws = require('../lib/workspace');
  const stockLib = require('../lib/stock');
  const finance = require('../lib/finance');
  const purchasing = require('../lib/purchasing');
  const role = roles.roleOf(req.user);
  const { jmToday, addDays, jmDayStartIso } = require('../lib/util');
  const today = jmToday();
  const has = (r) => r.includes(role);
  res.render('staff/home', {
    title: 'Home', role,
    tasks: ws.tasks(db, cfg, req.user),
    numbers: ws.numbers(db, cfg, req.user),
    chart: has(['owner', 'finance']) ? require('../lib/chart').dailyChart(finance.series(db, addDays(today, -29), today)) : null,
    ledger: has(['owner', 'finance']) ? ws.recentLedger(db, 8) : [],
    low: has(['owner', 'manager', 'inventory', 'purchasing']) ? purchasing.reorder(db, cfg).slice(0, 6) : [],
    kinds: has(['owner']) ? finance.byCategory(db, today.slice(0, 8) + '01', today) : [],
    month: has(['owner']) ? finance.summary(db, today.slice(0, 8) + '01', today) : null,
    team: has(['owner', 'manager', 'hr']) ? ws.staffToday(db) : null,
    moves: has(['inventory']) ? stockLib.recent(db, { limit: 8 }).rows : [],
    losses: has(['inventory']) ? stockLib.lossesSince(db, jmDayStartIso(today.slice(0, 8) + '01')) : null,
    pos: has(['purchasing']) ? purchasing.listPos(db, { status: 'open', limit: 6 }).rows : [],
    cases: has(['service']) ? require('../lib/cases').list(db, { status: 'active', limit: 6 }).rows : [],
    recentCustomers: has(['service']) ? db.prepare('SELECT * FROM customers ORDER BY updated_at DESC LIMIT 6').all() : [],
    returnsRecent: has(['service', 'manager']) ? require('../lib/returns').list(db, { limit: 5 }).rows : [],
    leaveSoon: has(['hr']) ? require('../lib/people').listLeave(db, { status: 'upcoming', limit: 6 }) : [],
    bills: has(['finance']) ? finance.listInvoices(db, { status: 'unpaid', limit: 5 }).rows : [],
    mine: staff.myShift(db, req.user),
    notes: announce.list(db, req.user.id).slice(0, 3),
    unread: announce.unreadCount(db, req.user.id),
    PO_STATUS: purchasing.STATUS, PO_BADGE: purchasing.BADGE, CASE_STATUS: require('../lib/cases').STATUS,
  });
});

// ---- search across what this person may see
router.get('/search', (req, res) => {
  const { db } = req.app.locals;
  const roles = require('../lib/roles');
  const q = String(req.query.q || '').trim().slice(0, 60);
  const can = (p) => roles.can(req.user, p);
  const r = {};
  if (q) {
    if (can('find')) r.orders = orders.listOrders(db, { q, limit: 8 });
    if (can('customers')) r.customers = require('../lib/customers').lookup(db, q, 8);
    if (can('inventory') || can('checkout')) r.items = require('../lib/stock').search(db, q, { limit: 8 });
    if (can('purchasing')) r.suppliers = require('../lib/purchasing').listSuppliers(db, { q }).slice(0, 6);
    if (can('people')) r.staff = require('../lib/people').directory(db, { q }).slice(0, 6);
    // one exact hit on an order number goes straight to it
    if (r.orders && r.orders.length === 1 && /^#?\d{4,}$/.test(q) && !(r.items || []).length) return res.redirect(`/staff/orders/${r.orders[0].id}`);
  }
  res.render('staff/search', { title: q ? `Search: ${q}` : 'Search', q, r, total: Object.values(r).reduce((a, x) => a + x.length, 0) });
});

// ---- my shift: clock in/out and breaks
router.get('/shift', (req, res) => {
  const { db, cfg } = req.app.locals;
  const people = require('../lib/people');
  res.render('staff/shift', {
    title: 'My shift', mine: staff.myShift(db, req.user), shiftHours: cfg.shiftHours,
    schedule: people.mySchedule(db, req.user.id, require('../lib/util').jmToday()), fmtTime: people.fmtTime,
    myLeave: people.listLeave(db, { userId: req.user.id, limit: 10 }), LEAVE_KINDS: people.LEAVE_KINDS, LEAVE_STATUS: people.LEAVE_STATUS,
  });
});
router.post('/shift', (req, res) => {
  const { db } = req.app.locals;
  try {
    const a = req.body.action;
    if (a === 'in') { staff.clockIn(db, req.user); flash(req, 'ok', `Clocked in at ${clock(new Date().toISOString())}.`); }
    else if (a === 'break') { staff.startBreak(db, req.user); flash(req, 'ok', `Break started at ${clock(new Date().toISOString())}.`); }
    else if (a === 'back') { staff.endBreak(db, req.user); flash(req, 'ok', `Welcome back. Break ended at ${clock(new Date().toISOString())}.`); }
    else if (a === 'out') {
      staff.clockOut(db, req.user);
      const id = req.user.id;
      req.session = null; // clocking out also signs out of this device
      return res.redirect(303, `/staff/clock?out=${id}`);
    }
  } catch (err) {
    flash(req, 'error', err.message);
  }
  res.redirect(303, req.body.back && safeNext(req.body.back) ? req.body.back : '/staff/shift');
});

router.post('/shift/leave', (req, res) => {
  const { db } = req.app.locals;
  try { require('../lib/people').requestLeave(db, req.user, req.body); flash(req, 'ok', 'Request sent. You’ll see the answer here.'); } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, '/staff/shift#leave');
});
router.post('/shift/leave/:id/cancel', (req, res) => {
  const { db } = req.app.locals;
  try { require('../lib/people').cancelLeave(db, req.params.id, req.user); flash(req, 'ok', 'Request withdrawn.'); } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, '/staff/shift#leave');
});

// ---- announcements: everyone reads; the owner writes, edits and deletes
router.get('/announcements', (req, res) => {
  const { db } = req.app.locals;
  const notes = announce.list(db, req.user.id);
  announce.markAllRead(db, req.user.id); // shown now, so read (the dots show on this visit)
  const edit = require('../lib/roles').can(req.user, 'announce.write') && req.query.edit ? notes.find((n) => String(n.id) === String(req.query.edit)) : null;
  res.render('staff/announcements', { title: 'Announcements', notes, edit, error: '' });
});
const ownerOnly = auth.requirePerm('announce.write');
router.post('/announcements', ownerOnly, (req, res) => {
  const { db } = req.app.locals;
  try { announce.create(db, req.body, req.user.name); flash(req, 'ok', 'Announcement posted.'); } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, '/staff/announcements');
});
router.post('/announcements/:id', ownerOnly, (req, res) => {
  const { db } = req.app.locals;
  try { announce.update(db, req.params.id, req.body, req.user.name); flash(req, 'ok', 'Announcement saved. It shows as new again.'); } catch (err) { flash(req, 'error', err.message); }
  res.redirect(303, '/staff/announcements');
});
router.post('/announcements/:id/delete', ownerOnly, (req, res) => {
  const { db } = req.app.locals;
  announce.remove(db, req.params.id, req.user.name);
  flash(req, 'ok', 'Announcement deleted.');
  res.redirect(303, '/staff/announcements');
});

router.get('/more', (req, res) => res.redirect(require('../lib/roles').landing(req.user))); // the old phone menu page

// ---- live updates: a paid website order reaches the Orders screen at once (Server-Sent Events)
router.get('/stream', auth.requirePerm('orders', 'pickup'), (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  let pending = null;
  const send = () => {
    if (pending) return; // several changes at once become one message
    pending = setTimeout(() => { pending = null; res.write(`event: orders\ndata: ${Date.now()}\n\n`); }, 150);
  };
  bus.on('orders', send);
  const beat = setInterval(() => res.write(': still here\n\n'), 25000);
  req.on('close', () => { bus.off('orders', send); clearInterval(beat); clearTimeout(pending); });
});

// ---- the board
function boardSignature(b) {
  const parts = [...b.toPrepare, ...b.ready].map((o) => `${o.id}:${o.status}:${o.attention ? 1 : 0}`);
  parts.push(`c${b.collected.length}`);
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 16);
}

router.get('/', auth.requirePerm('orders'), (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const b = orders.board(db);
  // ?partial=lists: just the three lists, for the live refresh
  if (req.query.partial === 'lists') return res.set('Cache-Control', 'no-store').render('staff/_lists', { b, sig: boardSignature(b) });
  res.render('staff/board', { title: 'Orders', b, sig: boardSignature(b), openId: String(req.query.open || '').slice(0, 64) });
});

router.get('/board.json', auth.requirePerm('orders', 'pickup'), (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const b = orders.board(db);
  res.set('Cache-Control', 'no-store').json({ sig: boardSignature(b), toPrepare: b.toPrepare.length, ready: b.ready.length, collected: b.collected.length, newest: b.toPrepare.length ? b.toPrepare[b.toPrepare.length - 1].number : null, at: new Date().toISOString() });
});

// ---- pickup: type the code or scan the QR on the customer's receipt
router.get('/pickup', auth.requirePerm('pickup'), (req, res) => {
  const { db } = req.app.locals;
  const raw = String(req.query.code || '').slice(0, 20);
  // just handed over from this screen
  const done = req.query.done ? orders.getOrder(db, req.query.done) : null;
  if (!raw) return res.render('staff/pickup', { title: 'Pickup', code: '', error: '', match: null, items: [], done: done && done.status === 'collected' ? done : null });
  const code = normalizeCode(raw);
  const o = code ? orders.findByCode(db, code) : null;
  if (!o) {
    logEvent(db, { type: 'pickup.unknown_code', user: req.user.name, detail: `code entered: ${raw}` });
    return res.render('staff/pickup', {
      title: 'Pickup', code: raw, match: null, items: [], done: null,
      error: code ? 'No order has that code. Check it with the customer and try again.' : 'A pickup code is 6 letters and numbers, like ABC-123.',
    });
  }
  res.render('staff/pickup', { title: 'Pickup', code, error: '', match: o, items: orders.getItems(db, o.id), done: null });
});

// ---- find an order by number, name, phone or code
router.get('/find', auth.requirePerm('find'), (req, res) => {
  const { db } = req.app.locals;
  const q = String(req.query.q || '').trim().slice(0, 60);
  const list = q ? orders.listOrders(db, { q, limit: 50 }) : [];
  // search as you type swaps just the results
  if (req.query.partial === '1') return res.set('Cache-Control', 'no-store').render('staff/_results', { q, list });
  res.render('staff/find', { title: 'Find', q, list });
});

// ---- one order
function loadOrder(req, res) {
  const { db } = req.app.locals;
  const o = orders.getOrder(db, req.params.id);
  if (!o) { res.status(404).render('message', { title: 'Order not found', message: 'That order doesn’t exist.', back: '/staff' }); return null; }
  return o;
}

const SEE_ORDERS = ['orders', 'pickup', 'find', 'customers', 'returns', 'finance'];
router.get('/orders/:id', auth.requirePerm(...SEE_ORDERS), (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  const code = normalizeCode(req.query.code);
  const items = orders.getItems(db, o.id);
  const readyText = `Hello ${o.customer_name}, your order #${o.number} from ${cfg.shop.name} is packed and ready for pickup. Please bring your pickup code (it is on your receipt): ${mail.receiptLink(cfg, o)}\n${cfg.shop.directions}.`;
  // ?panel=1: the order on its own, for the slide-in panel on the Orders screen
  res.render(req.query.panel === '1' ? 'staff/_order' : 'staff/order', {
    title: `Order #${o.number}`, order: o, items, events: orders.eventsFor(db, o.id), panel: req.query.panel === '1',
    // a code that came from the QR / pickup screen and matches this order
    verifiedCode: code && code === o.code ? code : '',
    waReady: waLink(o.customer_phone, readyText),
    waCall: waLink(o.customer_phone, `Hello ${o.customer_name}, this is ${cfg.shop.name} about your order #${o.number}.`),
  });
});

// After an action, go back to where it was started: the Orders board (panel open),
// the Pickup screen, or the order page.
function afterAction(req, o, fallback) {
  if (req.body.from === 'board') return `/staff?open=${encodeURIComponent(o.id)}`;
  if (req.body.from === 'pickup') return `/staff/pickup?code=${encodeURIComponent(o.code)}`;
  return fallback;
}

// Bagged: every item must be ticked
router.post('/orders/:id/ready', auth.requirePerm('orders'), async (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  const items = orders.getItems(db, o.id);
  const ticked = new Set(asArray(req.body.packed).map(String));
  // keep a scanned pickup code on the page so the hand-over can follow straight away
  const back = afterAction(req, o, `/staff/orders/${o.id}${normalizeCode(req.body.code) === o.code ? `?code=${encodeURIComponent(o.code)}` : ''}`);
  if (items.some((_, i) => !ticked.has(String(i)))) {
    flash(req, 'error', 'Tick every item as it goes in the bag, then mark the order as bagged.');
    return res.redirect(303, back);
  }
  try {
    const updated = orders.markReady(db, o.id, req.user.name);
    flash(req, 'ok', `Order ${o.number} is bagged. Print the bag label, then let ${o.customer_name.split(' ')[0]} know.`);
    mail.sendReady(cfg, updated).catch((e) => console.error('[mail] ready:', e.message));
  } catch (err) {
    if (!(err instanceof orders.OrderError)) throw err;
    flash(req, 'error', err.message);
  }
  res.redirect(303, back);
});

// Hand-over: right code + every item checked + receipt given
router.post('/orders/:id/collect', auth.requirePerm('pickup'), (req, res) => {
  const { db } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  const items = orders.getItems(db, o.id);
  const ticked = new Set(asArray(req.body.check).map(String));
  const code = String(req.body.code || '').slice(0, 20);
  const back = afterAction(req, o, `/staff/orders/${o.id}${normalizeCode(code) === o.code ? `?code=${encodeURIComponent(o.code)}` : ''}`);
  if (items.some((_, i) => !ticked.has(String(i)))) {
    flash(req, 'error', 'Check every item with the customer before handing over.');
    return res.redirect(303, back);
  }
  if (req.body.receipt !== 'yes') {
    flash(req, 'error', 'Give the customer their receipt and tick “Receipt given”.');
    return res.redirect(303, back);
  }
  try {
    const done = orders.collect(db, o.id, code, req.user.name);
    if (req.body.from === 'pickup') return res.redirect(303, `/staff/pickup?done=${encodeURIComponent(o.id)}`);
    flash(req, 'ok', `Handed over to ${o.customer_name.split(' ')[0]} at ${clock(done.collected_at)}.`);
    res.redirect(303, req.body.from === 'board' ? `/staff?open=${encodeURIComponent(o.id)}` : `/staff/orders/${o.id}`);
  } catch (err) {
    if (!(err instanceof orders.OrderError)) throw err;
    flash(req, 'error', err.message);
    res.redirect(303, back);
  }
});

// ---- printing: receipt for the customer, label for the bag
router.get('/orders/:id/receipt', auth.requirePerm(...SEE_ORDERS, 'checkout'), (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  if (o.status === 'pending') return res.status(409).render('message', { title: 'Not paid', message: 'This order hasn’t been paid, so there is no receipt.', back: `/staff/orders/${o.id}` });
  res.render('print/receipt', { title: `Receipt #${o.number}`, order: o, items: orders.getItems(db, o.id), qr: '', cfg });
});
router.get('/orders/:id/receipt.pdf', auth.requirePerm(...SEE_ORDERS, 'checkout'), async (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  if (o.status === 'pending') return res.status(409).send('Not paid');
  const pdf = await receiptPdf(cfg, o, orders.getItems(db, o.id));
  res.type('pdf').set('Content-Disposition', `inline; filename="receipt-${o.number}.pdf"`).send(pdf);
});
router.get('/orders/:id/label', auth.requirePerm('orders', 'pickup'), (req, res) => {
  const { db } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  res.render('print/label', { title: `Bag label #${o.number}`, order: o, items: orders.getItems(db, o.id) });
});

// ---- stock count
router.get('/stock', auth.requirePerm('stock.edit'), (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const held = orders.heldOnShelf(db);
  let rows = catalog.listProducts(db).map((p) => ({ ...p, held: held.get(p.id) || 0, status: catalog.stockStatus(p.qty, cfg.lowStockThreshold) }));
  // the owner sees the lowest counts first (items not counted yet go last)
  if (req.user.role === 'owner') rows = rows.slice().sort((a, b) => (b.counted - a.counted) || (a.qty - b.qty) || a.name.localeCompare(b.name));
  const { tabs } = require('./_util');
  res.render('staff/stock', { title: 'Stock count', rows, q: String(req.query.q || '').slice(0, 60),
    tabs: tabs(req, [['/staff/inventory', 'Items'], ['/staff/inventory/receive', 'Receive'], ['/staff/stock', 'Count'], ['/staff/inventory/adjust', 'Adjust'], ['/staff/inventory/losses', 'Damaged & missing']]) });
});
router.post('/stock/:id', auth.requirePerm('stock.edit'), (req, res) => {
  const { db } = req.app.locals;
  const held = orders.heldOnShelf(db).get(req.params.id) || 0;
  const counted = Number(String(req.body.counted || '').trim());
  const wantsJson = /json/.test(req.get('accept') || '');
  try {
    const p = catalog.getProduct(db, req.params.id);
    const changed = catalog.setShelfCount(db, req.params.id, counted, held, req.user.name);
    const after = catalog.getProduct(db, req.params.id);
    if (wantsJson) return res.json({ ok: true, changed, qty: after.qty, held });
    flash(req, 'ok', changed ? `Saved: ${p.name}, ${counted} on the shelf.` : `No change for ${p.name}.`);
  } catch (err) {
    if (wantsJson) return res.status(400).json({ ok: false, error: err.message });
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
  res.redirect(303, '/staff/account');
});

module.exports = router;
