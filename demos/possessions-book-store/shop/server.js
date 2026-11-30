// Possessions Book Store: website + online ordering + staff and owner dashboards.
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cookieSession = require('cookie-session');

const defaultCfg = require('./lib/config');
const { openDb } = require('./lib/db');
const auth = require('./lib/auth');
const orders = require('./lib/orders');
const util = require('./lib/util');
const { STATUS_LINE } = require('./lib/receipts');
const { icon, STATUS_ICON } = require('./lib/icons');
const covers = require('./lib/covers');
const roles = require('./lib/roles');
const list = require('./lib/list');
const { navBadges } = require('./lib/badges');

const STATUS_LABEL = {
  pending: 'Not paid yet', paid: 'New', preparing: 'Preparing', ready: 'Ready for pickup', collected: 'Handed over',
  cancelled: 'Cancelled', expired: 'Expired, not paid', refunded: 'Refunded',
};

// what customers see (staff wording like "To prepare" means nothing to them)
const CUSTOMER_STATUS = {
  pending: 'Waiting for payment', paid: 'Paid · being packed', ready: 'Ready to collect', collected: 'Collected',
  cancelled: 'Cancelled', expired: 'Not paid', refunded: 'Refunded',
};

const EVENT_LABEL = {
  'order.created': 'Order placed online', 'order.paid': 'Payment received', 'order.preparing': 'Started preparing', 'order.ready': 'Ready for pickup',
  'reorder.added': 'Added to the reorder list', 'reorder.removed': 'Taken off the reorder list',
  'order.collected': 'Handed over', 'order.cancelled': 'Cancelled', 'order.expired': 'Expired, not paid',
  'order.refunded': 'Refund recorded', 'order.cleared': 'Warning cleared', 'pickup.wrong_code': 'Wrong pickup code entered',
  'pickup.unknown_code': 'Unknown pickup code entered', 'stock.counted': 'Stock counted', 'product.created': 'Product added',
  'product.updated': 'Product changed', 'user.created': 'Account created', 'user.password': 'Password changed',
  'user.enabled': 'Switched on', 'user.disabled': 'Deactivated', 'user.login': 'Signed in',
  'user.pin': 'Kiosk PIN set', 'kiosk.locked': 'Kiosk locked after wrong PINs', 'shift.in': 'Clocked in', 'shift.out': 'Clocked out',
  'user.setup_code': 'Setup code given', 'user.reset': 'Sign-in reset', 'user.setup_done': 'Set up their sign-in', 'user.renamed': 'Changed their name', 'user.role': 'Role changed',
  'session.switch': 'Switched person', 'session.idle': 'Signed out after 5 minutes without use', 'signin.duplicate': 'Sign-in refused: the password matched two people',
  'settings.signin_email': 'Sign-in email changed',
  'break.start': 'Break started', 'break.end': 'Break ended', 'note.created': 'Announcement posted', 'note.updated': 'Announcement edited', 'note.deleted': 'Announcement deleted',
};

function createApp({ db, cfg = defaultCfg }) {
  const app = express();
  app.locals.db = db;
  app.locals.cfg = cfg;
  // the website's category list (for the owner's donut), read once from the built page
  try {
    const html = fs.readFileSync(path.join(cfg.siteDir, 'index.html'), 'utf8');
    const m = /<script type="application\/json" id="stock-data">([\s\S]*?)<\/script>/.exec(html);
    app.locals.siteCategories = m ? (JSON.parse(m[1]).categories || []) : [];
  } catch { app.locals.siteCategories = []; }
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.disable('x-powered-by');
  if (cfg.trustProxy) app.set('trust proxy', 1);

  // security headers (the website itself embeds a Google map, dashboards embed nothing)
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (/^\/(staff|owner|checkout|pay|order)/.test(req.path)) {
      res.set('X-Frame-Options', 'DENY');
      res.set('Cache-Control', 'no-store');
    }
    next();
  });

  // payment notifications need the raw body to check signatures, so they come first
  app.use('/webhooks', express.raw({ type: '*/*', limit: '100kb' }), require('./routes/webhooks'));

  app.use(express.urlencoded({ extended: false, limit: '64kb', parameterLimit: 400 }));
  app.use(cookieSession({
    name: 'pbs_session',
    keys: [cfg.sessionSecret],
    httpOnly: true,
    sameSite: 'lax',
    secure: cfg.production,
    maxAge: 12 * 60 * 60 * 1000,
  }));
  app.use(auth.loadUser(db));
  app.use((req, res, next) => {
    // the signed-in person's first name, initials, shift and unread notes (for the header and nav)
    res.locals.navBadges = null;
    if (req.user) {
      const staffLib = require('./lib/staff');
      const unread = require('./lib/announce').unreadCount(db, req.user.id);
      res.locals.me = {
        first: staffLib.callName(req.user.name), initials: staffLib.initials(req.user.name), role: roles.roleOf(req.user),
        shift: staffLib.openShift(db, req.user.id) || null,
        unread,
      };
      // for the clock-out sheet: today's hours and breaks so far
      if (res.locals.me.shift && req.method === 'GET') res.locals.me.today = staffLib.todaySoFar(db, req.user);
      if (/^\/(staff|owner)/.test(req.path) && req.method === 'GET') res.locals.navBadges = navBadges(db, req.user, unread);
    } else res.locals.me = null;
    Object.assign(res.locals, {
      cfg, shop: cfg.shop, money: (c) => util.money(c, cfg.currency), dayLabel: util.dayLabel, when: util.when, ago: util.ago, rel: util.rel, relLower: util.relLower, clock: util.clock, pl: util.pl,
      displayPhone: util.displayPhone, STATUS_LABEL, CUSTOMER_STATUS, STATUS_LINE, EVENT_LABEL, icon, STATUS_ICON, coverSrc: covers.coverSrc, coverThumb: covers.thumb,
      // "Primary (Grades 1–6)": the bracket never breaks across lines
      lvl: (l) => String(l || '').replace(/\(([^)]*)\)/, (m) => m.replace(/ /g, '\u00a0').replace(/[–-]/g, '$&\u2060')),
      testMode: cfg.paymentProvider === 'test', path: req.path, query: req.query,
      can: roles.can, roleOf: roles.roleOf, roleLabel: roles.roleLabel, homeKind: roles.homeKind, landing: roles.landing, navFor: roles.navFor, moreFor: roles.moreFor, quickFor: roles.quickFor, navKeyFor: roles.navKeyFor, tabsFor: roles.tabsFor, ROLES: roles.ROLES,
      navHere: req.user ? roles.navKeyFor(req.path.replace(/(.)\/+$/, '$1'), req.user) : '',
      statusKey: (o) => (o.status === 'paid' && o.preparing_at ? 'preparing' : o.status),
      duration: util.duration, isDemo: (p) => p && p.sample === 1,
      qsWith: list.qsWith, sortHead: list.sortHead,
      csvLink: (p, q, over = {}) => { const u = list.qsWith(p, q, over); return u + (u.includes('?') ? '&' : '?') + 'format=csv'; },
      searchHint: (u) => [roles.can(u, 'find') && 'orders', roles.can(u, 'customers') && 'customers', (roles.can(u, 'inventory') || roles.can(u, 'checkout')) && 'books', roles.can(u, 'purchasing') && 'suppliers', roles.can(u, 'people') && 'staff'].filter(Boolean).reduce((a, w, i, all) => a + (i === 0 ? '' : i === all.length - 1 ? ' or ' : ', ') + w, 'Search ') || 'Search',
    });
    next();
  });
  app.use(auth.csrf);
  // one-time messages after a form ("Saved", "Order #1042 handed over")
  app.use((req, res, next) => {
    res.locals.flash = req.session && req.session.flash ? req.session.flash : null;
    if (res.locals.flash) delete req.session.flash;
    next();
  });

  // dashboard styles/scripts, then the website's own files (fonts, images, 3D bundle)
  app.use('/shop-assets', express.static(path.join(__dirname, 'public'), { maxAge: cfg.production ? '1h' : 0 }));
  // the home page is served with live stock by routes/public.js, never as the raw file
  app.get('/index.html', (req, res) => res.redirect(301, '/'));
  app.use(express.static(cfg.siteDir, { index: false, maxAge: cfg.production ? '1d' : 0 }));

  app.use('/', require('./routes/public'));
  app.use('/staff/inventory', require('./routes/inventory'));
  const sales = require('./routes/sales');
  app.use('/staff/checkout', sales.checkout);
  app.use('/staff/returns', sales.returns);
  const cs = require('./routes/customers');
  app.use('/staff/customers', cs.customers);
  app.use('/staff/inquiries', cs.inquiries);
  app.use('/staff/purchasing', require('./routes/purchasing'));
  app.use('/staff/finance', require('./routes/finance'));
  app.use('/staff/people', require('./routes/people'));
  app.use('/staff', require('./routes/staff'));
  app.use('/owner', require('./routes/owner'));

  app.use((req, res) => res.status(404).render('message', { title: 'Page not found', message: 'That page doesn’t exist.', back: '/' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error('[error]', req.method, req.originalUrl, err);
    res.status(500).render('message', { title: 'Something went wrong', message: 'Please try again. If it keeps happening, call the shop.', back: '/' });
  });
  return app;
}

if (require.main === module) {
  const cfg = defaultCfg;
  if (!fs.existsSync(path.join(cfg.siteDir, 'index.html'))) {
    console.error(`[start] Website files not found in ${cfg.siteDir}. Build the site first (npm run build in the folder above).`);
    process.exit(1);
  }
  const db = openDb(cfg.dbPath);
  auth.ensureOwner(db, cfg);
  const app = createApp({ db, cfg });
  // give unpaid orders' stock back on time even when nobody is browsing
  setInterval(() => { try { orders.expireStale(db, cfg); } catch (e) { console.error('[expire]', e); } }, 60 * 1000).unref();
  app.listen(cfg.port, () => {
    console.log(`Possessions shop running at ${cfg.siteUrl}`);
    console.log(`Payments: ${cfg.paymentProvider}${cfg.paymentProvider === 'test' ? ' (TEST MODE, no real money)' : ''}`);
    console.log(`Staff: ${cfg.siteUrl}/staff   Owner: ${cfg.siteUrl}/owner`);
  });
}

module.exports = { createApp, STATUS_LABEL };
