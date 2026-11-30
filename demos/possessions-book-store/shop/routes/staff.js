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
// where each person starts: their own home
const homeFor = (u) => require('../lib/roles').landing(u);
const safeNext = (n) => (typeof n === 'string' && /^\/(staff|owner)(\/|$|\?)/.test(n) && !n.startsWith('//') ? n : '');

// ---- Sign in: the shop's one shared email plus each person's own password. The password says who
// it is; signing in also clocks in. (Form problems re-show the page with status 200, so the browser
// console stays clean; the wording says what went wrong.)
const YEAR = 365 * 24 * 3600 * 1000;
const cookieOpts = (req, maxAge = YEAR) => ({ httpOnly: true, sameSite: 'lax', secure: !!req.app.locals.cfg.production, maxAge, path: '/' });
// this device's id, for the 5-try lockout (made on the first visit to Sign in)
function deviceId(req, res) {
  let id = auth.readCookie(req, 'pbs_dev');
  if (!id || !/^[A-Za-z0-9_-]{16,40}$/.test(id)) {
    id = crypto.randomBytes(16).toString('base64url');
    res.cookie('pbs_dev', id, cookieOpts(req));
  }
  return id;
}
const MSG = {
  empty: 'Enter the shop email and your password.',
  wrong: 'That password didn’t match. Please try again.',
  email: 'That isn’t the shop email. Please check it and try again.',
  locked: 'Too many tries. Please wait 5 minutes.',
  twice: 'Please ask the owner to reset your sign-in.',
  expired: 'This setup link has expired. Please ask the owner for a new one.',
  short: 'Use at least 8 characters.',
  inUse: 'Please choose a different password.',
  mismatch: 'Those passwords didn’t match. Please try again.',
};
const wantsJson = (req) => /application\/json/.test(req.get('accept') || '');
function renderSignin(req, res, { msg = '', email, wait = 0, note = '' } = {}) {
  if (req.method === 'POST' && wantsJson(req)) return res.json({ ok: false, msg, wait: Math.ceil(wait / 1000) });
  const remembered = auth.readCookie(req, 'pbs_email') || '';
  const quiet = req.method === 'GET' && (req.query.switched === '1' || req.query.out === 'idle');
  res.render('staff/signin', {
    quiet,
    title: 'Sign in', msg, note, wait: Math.ceil(wait / 1000),
    email: email != null ? email : remembered, remember: !!remembered,
    // never offer to save the password on the shared counter tablet (only on a device marked personal)
    personal: auth.readCookie(req, 'pbs_shared') === '0',
    next: safeNext(req.query.next || req.body && req.body.next),
  });
}
router.get('/signin', (req, res) => {
  if (req.user) return res.redirect(homeFor(req.user));
  const wait = auth.lockLeft(auth.tryKeys(deviceId(req, res), req.ip));
  const note = req.query.out === 'idle' ? 'Signed out after 5 minutes without use. Sign in again to carry on.' : '';
  renderSignin(req, res, { wait, msg: wait ? MSG.locked : '', note });
});
router.post('/signin', async (req, res) => {
  const { db } = req.app.locals;
  const email = String(req.body.email || '').trim().toLowerCase().slice(0, 120);
  const password = String(req.body.password || '').slice(0, 200);
  const keys = auth.tryKeys(deviceId(req, res), req.ip);
  const again = (msg, wait = 0) => renderSignin(req, res, { msg, email, wait });
  if (!email || !password) return again(MSG.empty); // no lookup
  const left = auth.lockLeft(keys);
  if (left) return again(MSG.locked, left);
  const miss = (msg) => { const locked = auth.noteWrong(keys); return locked ? again(MSG.locked, locked) : again(msg); };
  if (email !== auth.signinEmail(db)) return miss(MSG.email);
  const hits = await auth.findByPassword(db, password); // every active hash is tested
  if (!hits.length) return miss(MSG.wrong);
  if (hits.length > 1) {
    logEvent(db, { type: 'signin.duplicate', detail: `One password matched ${hits.length} people (${hits.map((u) => u.name).join(', ')}). Nobody was signed in.` });
    return again(MSG.twice);
  }
  auth.clearWrong(keys);
  let u = hits[0];
  if (auth.isLegacyHash(u.pass_hash)) { // an older scrypt hash: keep the same password, stored as bcrypt from now on
    db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(auth.hashPassword(password), u.id);
    u = auth.getUser(db, u.id);
  }
  if (req.body.remember === '1') res.cookie('pbs_email', email, cookieOpts(req));
  else res.clearCookie('pbs_email', { path: '/' });
  // the first counter person to sign in on an unmarked device makes it the shared counter tablet
  if (auth.readCookie(req, 'pbs_shared') == null && require('../lib/roles').homeKind(u) === 'counter') res.cookie('pbs_shared', '1', cookieOpts(req));
  const next = safeNext(req.body.next);
  auth.startSession(req, u);
  if (next) req.session.next = next;
  const { already } = staff.clockIn(db, u);
  logEvent(db, { type: 'user.login', user: u.name, userId: u.id });
  const to = `/staff/welcome${already ? '?back=1' : ''}`;
  if (wantsJson(req)) return res.json({ ok: true, to });
  res.redirect(303, to);
});

// Retired sign-in screens (the name-tile kiosk with staff ID and PIN, and the username sign-in).
// Their data (users.staff_no, users.pin_hash, users.username) is kept; the screens now lead to Sign in.
const toSignin = (req) => `/staff/signin${safeNext(req.query.next) ? '?next=' + encodeURIComponent(safeNext(req.query.next)) : ''}`;
router.get('/clock', (req, res) => res.redirect(toSignin(req)));
router.get('/login', (req, res) => res.redirect(toSignin(req)));
router.post('/clock', (req, res) => (/json/.test(req.get('accept') || '') ? res.json({ ok: false, retired: true, redirect: '/staff/signin' }) : res.redirect(303, '/staff/signin')));
router.post('/login', (req, res) => res.redirect(303, '/staff/signin'));

// Switch person: signs this person out of the device at once, without clocking out
function signOut(req, res, reason) {
  const { db } = req.app.locals;
  if (req.user) {
    logEvent(db, { type: reason === 'idle' ? 'session.idle' : 'session.switch', user: req.user.name, userId: req.user.id, detail: reason === 'idle' ? 'Signed out after 5 minutes without use (still on shift)' : 'Switched person (still on shift)' });
  }
  req.session = null;
  res.redirect(303, reason === 'idle' ? '/staff/signin?out=idle' : '/staff/signin?switched=1');
}
router.post('/switch', (req, res) => signOut(req, res, req.body.reason === 'idle' ? 'idle' : 'switch'));
router.post('/logout', (req, res) => signOut(req, res, 'switch'));

// ---- first-time setup (and after a reset): a one-time link or code from the owner
function renderSetup(req, res, mode, extra = {}) {
  const { db } = req.app.locals;
  if (req.method === 'POST' && wantsJson(req)) return res.json({ ok: false, msg: extra.msg || '', field: extra.field || '', expired: mode === 'expired' });
  res.render('staff/setup', { title: 'Set up your sign-in', mode, msg: '', code: '', name: '', field: '', signinEmail: auth.signinEmail(db), ...extra });
}
// the setup the person is in the middle of (kept in their session after the code or link checked out)
function currentSetup(req) {
  const id = req.session && req.session.setup;
  if (!id) return null;
  const found = auth.findSetup(req.app.locals.db, { id });
  return found && found.row ? found : null;
}
router.get('/setup', (req, res) => {
  deviceId(req, res);
  const found = currentSetup(req);
  if (found) return renderSetup(req, res, 'form', { name: found.user.name });
  renderSetup(req, res, 'code');
});
router.get('/setup/:token', (req, res) => {
  const { db } = req.app.locals;
  deviceId(req, res);
  const found = auth.findSetup(db, { token: req.params.token });
  if (!found || found.expired) return renderSetup(req, res, 'expired', { msg: MSG.expired });
  req.session = { setup: found.row.id };
  res.redirect(303, '/staff/setup');
});
router.post('/setup/code', (req, res) => {
  const { db } = req.app.locals;
  const keys = auth.tryKeys(deviceId(req, res), req.ip);
  const code = String(req.body.code || '').slice(0, 20);
  const left = auth.lockLeft(keys);
  if (left) return renderSetup(req, res, 'code', { msg: MSG.locked, code });
  if (!auth.normCode(code)) return renderSetup(req, res, 'code', { msg: 'Enter the setup code the owner gave you.', code });
  const found = auth.findSetup(db, { code });
  if (!found) {
    const locked = auth.noteWrong(keys);
    return renderSetup(req, res, 'code', { msg: locked ? MSG.locked : 'That code didn’t match. Please check it and try again.', code });
  }
  if (found.expired) return renderSetup(req, res, 'expired', { msg: MSG.expired });
  auth.clearWrong(keys);
  req.session = { setup: found.row.id };
  res.redirect(303, '/staff/setup');
});
router.post('/setup', async (req, res) => {
  const { db } = req.app.locals;
  const found = currentSetup(req);
  if (!found) return renderSetup(req, res, 'expired', { msg: MSG.expired });
  const name = String(req.body.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const password = String(req.body.password || '');
  const again = (msg, field) => renderSetup(req, res, 'form', { msg, field, name });
  if (!name) return again('Enter the name you want to be called.', 'name');
  const prob = auth.passwordProblem(password);
  if (prob) return again(prob, 'password');
  if (password !== String(req.body.password2 || '')) return again(MSG.mismatch, 'password2');
  if (await auth.passwordInUse(db, password, found.user.id)) return again(MSG.inUse, 'password'); // neutral: never says whose
  let u;
  try {
    u = auth.completeSetup(db, found.row.id, { name, password });
  } catch (err) {
    if (err.expired) return renderSetup(req, res, 'expired', { msg: MSG.expired });
    throw err;
  }
  auth.startSession(req, u);
  const { already } = staff.clockIn(db, u);
  logEvent(db, { type: 'user.login', user: u.name, userId: u.id, detail: 'first-time setup' });
  const to = `/staff/welcome${already ? '?back=1' : ''}`;
  if (wantsJson(req)) return res.json({ ok: true, to });
  res.redirect(303, to);
});

// the goodbye after clocking out (the session is already closed; it only carries their name)
router.get('/bye', (req, res) => {
  const first = (req.session && req.session.bye) || '';
  req.session = null;
  res.render('staff/bye', { title: 'See you next time', first });
});

// everything below needs a signed-in staff member or owner
router.use(auth.requireRole('staff', 'owner'));


// ---- the welcome moment after signing in, then into their Home (or the page they asked for)
router.get('/welcome', (req, res) => {
  const { db } = req.app.locals;
  const sh = staff.openShift(db, req.user.id);
  const to = safeNext(req.session.next) || homeFor(req.user);
  delete req.session.next;
  res.render('staff/welcome', { title: 'Welcome', first: staff.callName(req.user.name), since: sh ? clock(sh.clock_in) : '', back: req.query.back === '1', to });
});
// keeps a shared-tablet session alive while a sale is in progress (see ui.js)
router.get('/ping', (req, res) => res.status(204).end());

// ---- home: the greeting and this person's own cards (at most three)
router.get('/home', (req, res) => {
  const { db, cfg } = req.app.locals;
  const h = require('../lib/home').forUser(db, cfg, req.user);
  const view = { counter: 'staff/home-counter', stock: 'staff/home-stock' }[h.kind] || 'staff/home';
  const demo = !!db.prepare("SELECT 1 FROM products WHERE sample = 1 LIMIT 1").get();
  res.render(view, { title: h.kind === 'owner' || h.kind === 'manager' ? 'Today' : 'Home', h, demo, sig: h.board ? boardSignature(h.board) : '', openId: String(req.query.open || '').slice(0, 64), methods: cfg.storePaymentMethods });
});

// ---- look up a book: cover, level, how many are in, where it lives (everyone)
const lookupRows = (db, q, limit = 20) => {
  const covers = require('../lib/covers');
  const held = orders.heldOnShelf(db);
  return require('../lib/stock').search(db, q, { limit, activeOnly: true }).map((p) => ({
    id: p.id, name: p.name, author: p.author, level: p.level, category: p.category, isbn: p.isbn, counted: p.counted === 1,
    qty: Math.max(0, p.qty + (held.get(p.id) || 0)), img: covers.coverSrc(p) || '', color: covers.thumb(p).color, cls: covers.thumb(p).cls, shelf: '',
  }));
};
router.get('/lookup', auth.requirePerm('lookup'), (req, res) => {
  const { db } = req.app.locals;
  const q = String(req.query.q || '').trim().slice(0, 60);
  res.render('staff/lookup', { title: 'Look up', q, rows: q ? lookupRows(db, q, 30) : [] });
});
router.get('/lookup.json', auth.requirePerm('lookup'), (req, res) => {
  const { db } = req.app.locals;
  const q = String(req.query.q || '').trim().slice(0, 60);
  res.set('Cache-Control', 'no-store').json(q ? lookupRows(db, q, 8) : []);
});

// ---- the search dialog (⌘K): books, orders and customers this person may see
router.get('/search.json', (req, res) => {
  const { db } = req.app.locals;
  const roles = require('../lib/roles');
  const q = String(req.query.q || '').trim().slice(0, 60);
  const out = { q, books: [], orders: [], customers: [] };
  if (q) {
    if (roles.can(req.user, 'lookup')) out.books = lookupRows(db, q, 5);
    if (roles.can(req.user, 'find')) out.orders = orders.listOrders(db, { q, limit: 5 }).map((o) => ({ id: o.id, number: o.number, name: o.customer_name, status: o.status, preparing: !!o.preparing_at, channel: o.channel, when: require('../lib/util').rel(o.paid_at || o.created_at) }));
    if (roles.can(req.user, 'customers')) out.customers = require('../lib/customers').lookup(db, q, 5).map((c) => ({ id: c.id, name: c.name, phone: require('../lib/util').displayPhone(c.phone) }));
  }
  res.set('Cache-Control', 'no-store').json(out);
});

// ---- Team: who's in, this week's hours, time off, notes from the last shifts, a note to everyone
router.get('/team', auth.requirePerm('people'), (req, res) => {
  const { db, cfg } = req.app.locals;
  const people = require('../lib/people');
  const { tabs } = require('./_util');
  res.render('staff/team', {
    title: 'Team', team: require('../lib/home').today(db, cfg).team, ts: staff.timesheet(db),
    leave: people.listLeave(db, { status: 'pending', limit: 20 }), daysOff: people.daysOff, LEAVE_KINDS: people.LEAVE_KINDS,
    notes: staff.handovers(db, new Date(Date.now() - 3 * 86400000).toISOString(), 6),
    tabs: tabs(req, [['/staff/team', 'Team'], ['/staff/people/schedule', 'Schedule'], ['/staff/people/attendance', 'Attendance'], ['/staff/people/leave', 'Time off'], ['/staff/people', 'Directory']]),
  });
});

// ---- More: everything this person may open that isn't in their menu
router.get('/more', (req, res) => res.render('staff/more', { title: 'More', places: require('../lib/roles').moreFor(req.user) }));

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
      const { parseMoney } = require('../lib/util');
      const raw = String(req.body.drawer || '').trim();
      const drawer = raw === '' ? null : parseMoney(raw);
      if (raw !== '' && drawer === null) throw new Error('Check the cash counted (for example 12500).');
      staff.clockOut(db, req.user, { note: req.body.note, drawerCents: drawer });
      const first = staff.callName(req.user.name);
      req.session = { bye: first }; // clocking out also signs out of this device
      return res.redirect(303, '/staff/bye');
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
  const parts = [...b.toPrepare, ...b.ready].map((o) => `${o.id}:${o.status}:${o.preparing_at ? 1 : 0}:${o.attention ? 1 : 0}`);
  parts.push(`c${b.collected.length}`);
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 16);
}

router.get('/', auth.requirePerm('orders'), (req, res) => {
  const { db, cfg } = req.app.locals;
  orders.expireStale(db, cfg);
  const b = orders.board(db);
  // ?partial=lists: just the three lists, for the live refresh
  if (req.query.partial === 'lists') return res.set('Cache-Control', 'no-store').render('staff/_lists', { b, sig: boardSignature(b), from: req.query.from === 'home' ? 'home' : 'board', hlevel: req.query.from === 'home' ? 'h3' : 'h2' });
  res.render('staff/board', { title: 'Orders', b, sig: boardSignature(b), openId: String(req.query.open || '').slice(0, 64), from: 'board' });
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
    fromCtx: req.query.panel === '1' ? (req.query.from === 'home' ? 'home' : 'board') : '',
    // a code that came from the QR / pickup screen and matches this order
    verifiedCode: code && code === o.code ? code : '',
    waReady: waLink(o.customer_phone, readyText),
    waCall: waLink(o.customer_phone, `Hello ${o.customer_name}, this is ${cfg.shop.name} about your order #${o.number}.`),
  });
});

// After an action, go back to where it was started: the Orders board (panel open),
// the Pickup screen, or the order page.
const wantsJsonReq = (req) => /json/.test(req.get('accept') || '');
function afterAction(req, o, fallback) {
  if (req.body.from === 'board') return `/staff?open=${encodeURIComponent(o.id)}`;
  if (req.body.from === 'home') return `/staff/home?open=${encodeURIComponent(o.id)}`;
  if (req.body.from === 'pickup') return `/staff/pickup?code=${encodeURIComponent(o.code)}`;
  return fallback;
}

// New -> Preparing: someone has started bagging it
router.post('/orders/:id/prepare', auth.requirePerm('orders'), (req, res) => {
  const { db } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  try { orders.startPreparing(db, o.id, req.user.name); } catch (err) {
    if (!(err instanceof orders.OrderError)) throw err;
    if (wantsJsonReq(req)) return res.json({ ok: false, error: err.message });
    flash(req, 'error', err.message);
  }
  if (wantsJsonReq(req)) return res.json({ ok: true });
  res.redirect(303, afterAction(req, o, `/staff/orders/${o.id}`));
});

// "Check code": does the code the customer shows match this order? (nothing changes yet)
router.get('/orders/:id/check.json', auth.requirePerm('pickup'), (req, res) => {
  const { db } = req.app.locals;
  const o = orders.getOrder(db, req.params.id);
  const code = normalizeCode(req.query.code);
  if (!o) return res.json({ ok: false, error: 'That order no longer exists.' });
  if (!code) return res.json({ ok: false, error: 'A pickup code is 6 letters and numbers, like ABC-123.' });
  if (o.attention) return res.json({ ok: false, error: 'This order is flagged for the owner to check. Don’t hand it over yet.' });
  if (o.status !== 'ready' && o.status !== 'paid') return res.json({ ok: false, error: o.status === 'collected' ? 'Already handed over. Don’t hand it over again.' : `This order is ${o.status}. Don’t hand anything over.` });
  if (code !== o.code) {
    logEvent(db, { type: 'pickup.wrong_code', orderId: o.id, user: req.user.name, detail: `#${o.number} code entered: ${String(req.query.code).slice(0, 12)}` });
    return res.json({ ok: false, error: 'That code doesn’t match this order. Ask the customer to show the code from their receipt.' });
  }
  res.json({ ok: true, code });
});

// Bagged: every item must be ticked
router.post('/orders/:id/ready', auth.requirePerm('orders'), async (req, res) => {
  const { db, cfg } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  const items = orders.getItems(db, o.id);
  const ticked = new Set(asArray(req.body.packed).map(String));
  // keep a scanned pickup code on the page so the hand-over can follow straight away
  const back = afterAction(req, o, `/staff/orders/${o.id}${normalizeCode(req.body.code) === o.code ? `?code=${encodeURIComponent(o.code)}` : ''}`);
  const json = wantsJsonReq(req);
  if (items.some((_, i) => !ticked.has(String(i)))) {
    const m = 'Tick every item as it goes in the bag, then mark the order as bagged.';
    if (json) return res.json({ ok: false, error: m });
    flash(req, 'error', m);
    return res.redirect(303, back);
  }
  try {
    const updated = orders.markReady(db, o.id, req.user.name);
    const m = `Order ${o.number} is ready for pickup. ${o.customer_name.split(' ')[0]} gets a message if email is set up.`;
    mail.sendReady(cfg, updated).catch((e) => console.error('[mail] ready:', e.message));
    if (json) return res.json({ ok: true, message: m });
    flash(req, 'ok', m);
  } catch (err) {
    if (!(err instanceof orders.OrderError)) throw err;
    if (json) return res.json({ ok: false, error: err.message });
    flash(req, 'error', err.message);
  }
  res.redirect(303, back);
});

// Hand-over: only with the customer's pickup code (each item was ticked when it was bagged)
router.post('/orders/:id/collect', auth.requirePerm('pickup'), (req, res) => {
  const { db } = req.app.locals;
  const o = loadOrder(req, res);
  if (!o) return;
  const code = String(req.body.code || '').slice(0, 20);
  const back = afterAction(req, o, `/staff/orders/${o.id}`);
  try {
    const done = orders.collect(db, o.id, code, req.user.name);
    if (wantsJsonReq(req)) return res.json({ ok: true, message: `Handed over at ${clock(done.collected_at)}.` });
    if (req.body.from === 'pickup') return res.redirect(303, `/staff/pickup?done=${encodeURIComponent(o.id)}`);
    flash(req, 'ok', `Handed over at ${clock(done.collected_at)}.`);
    res.redirect(303, req.body.from === 'board' ? '/staff' : req.body.from === 'home' ? '/staff/home' : `/staff/orders/${o.id}`);
  } catch (err) {
    if (!(err instanceof orders.OrderError)) throw err;
    if (wantsJsonReq(req)) return res.json({ ok: false, error: err.message });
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
  // ?show=low: only what is at or below its reorder level, lowest first (from Home's "See all")
  const low = req.query.show === 'low';
  if (low) rows = rows.filter((p) => p.counted === 1 && p.qty <= require('../lib/stock').lowLine(p, cfg)).sort((a, b) => (a.qty - b.qty) || a.name.localeCompare(b.name));
  const { tabs } = require('./_util');
  res.render('staff/stock', { title: 'Stock count', rows, low, q: String(req.query.q || '').slice(0, 60),
    tabs: tabs(req, [['/staff/stock', 'Count'], ['/staff/inventory', 'All items'], ['/staff/inventory/receive', 'Receive'], ['/staff/inventory/adjust', 'Adjust'], ['/staff/inventory/losses', 'Damaged & missing']]) });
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

// ---- My profile: the name they are called, their own password, and this device (was My account)
router.get('/account', (req, res) => res.redirect(301, '/staff/profile'));
router.post('/account', (req, res) => res.redirect(303, '/staff/profile'));
const renderProfile = (req, res, extra = {}) => (req.method === 'POST' && wantsJson(req) ? res.json({ ok: false, msg: extra.msg || '', field: extra.field || '' }) : res.render('staff/profile', {
  title: 'My profile', msg: '', field: '', name: req.user.name, signinEmail: auth.signinEmail(req.app.locals.db),
  sharedCookie: auth.readCookie(req, 'pbs_shared'), ...extra,
}));
router.get('/profile', (req, res) => renderProfile(req, res));
router.post('/profile', async (req, res) => {
  const { db } = req.app.locals;
  const name = String(req.body.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const current = String(req.body.current || ''), password = String(req.body.password || ''), password2 = String(req.body.password2 || '');
  const again = (msg, field) => renderProfile(req, res, { msg, field, name });
  if (!name) return again('Enter the name you want to be called.', 'name');
  const changing = current || password || password2;
  if (changing) {
    if (!current) return again('Enter your current password to change it.', 'current');
    if (!(await auth.verifyPasswordAsync(current, req.user.pass_hash))) return again('Your current password didn’t match. Please try again.', 'current');
    const prob = auth.passwordProblem(password);
    if (prob) return again(prob, 'password');
    if (password !== password2) return again(MSG.mismatch, 'password2');
    if (await auth.passwordInUse(db, password, req.user.id)) return again(MSG.inUse, 'password');
  }
  auth.setName(db, req.user.id, name, name);
  if (changing) {
    auth.setPassword(db, req.user.id, password, name);
    auth.startSession(req, auth.getUser(db, req.user.id)); // stay signed in here; other devices are signed out
  }
  // this device: the shared counter tablet (signs out after 5 minutes without use) or a personal device
  const want = req.body.shared === '1' ? '1' : '0';
  if (auth.readCookie(req, 'pbs_shared') !== want) res.cookie('pbs_shared', want, cookieOpts(req));
  if (wantsJson(req)) {
    const u = auth.getUser(db, req.user.id);
    return res.json({ ok: true, saved: changing ? 'Saved. Use your new password from now on.' : 'Saved', name: u.name, first: staff.callName(u.name), initials: staff.initials(u.name), shared: want === '1' });
  }
  flash(req, 'ok', changing ? 'Saved. Use your new password from now on.' : 'Saved.');
  res.redirect(303, '/staff/profile');
});

module.exports = router;
