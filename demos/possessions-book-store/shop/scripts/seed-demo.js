// Fills the database from the shop's inventory research (../src/data/possessions-inventory.json).
//
//   npm run import:inventory          real use: every researched item, NO prices, NOT counted.
//                                     The website says "Ask us" for each one until the owner
//                                     sets a price and a count (Owner → Prices, or Stock count).
//   npm run seed:demo                 demo only: the same items, with SAMPLE prices and counts on
//                                     the confirmed ones (marked "(demo)" for the owner), and
//                                     demo staff, each with their own demo password.
//   npm run seed:demo -- --orders     demo only: also about 40 fictional orders over 30 days.
//
// It never overwrites products that already exist. Demo prices and orders are refused in production.
const path = require('node:path');
const cfg = require('../lib/config');
const { openDb, tx } = require('../lib/db');
const auth = require('../lib/auth');
const staff = require('../lib/staff');
const orders = require('../lib/orders');
const { now } = require('../lib/util');

const args = process.argv.slice(2);
const demo = args.includes('--demo');
if (demo && cfg.production) { console.error('Refusing to add sample prices in production. Use npm run import:inventory.'); process.exit(1); }

const db = openDb(cfg.dbPath);
auth.ensureOwner(db, cfg);

// ---- products: every researched item (the old made-up samples are left out)
const inv = require(path.join(cfg.root, '..', 'src', 'data', 'possessions-inventory.json'));
const real = inv.items.filter((it) => !it.sample);
// SAMPLE prices for the demo only, in cents. Not the shop's prices.
const samplePrice = (it) => {
  const lv = it.level;
  if (it.category === 'School Textbooks') return /CAPE/.test(lv) ? 650000 : /CSEC/.test(lv) ? 480000 : /Secondary|7–9/.test(lv) ? 360000 : /Infant/.test(lv) ? 180000 : 290000;
  if (it.category === 'Workbooks') return /CSEC/.test(lv) ? 220000 : /Infant/.test(lv) ? 120000 : 160000;
  if (it.category === 'Literature & Set Texts') return 150000;
  if (it.category === 'Dictionaries & Atlases') return 350000;
  if (it.category === 'Stationery') return 35000;
  if (it.category === 'Art & Craft Supplies') return 45000;
  return 100000;
};
const sampleQty = (i) => [12, 8, 15, 2, 20, 6, 10, 3, 9, 14][i % 10];

let added = 0;
tx(db, () => {
  const ins = db.prepare(`INSERT OR IGNORE INTO products (id, name, category, subject, level, author, isbn, image, image_match, confidence, source,
    price_cents, qty, active, sample, counted, sort, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`);
  real.forEach((it, i) => {
    const priced = demo && it.confidence === 'confirmed';
    const r = ins.run(it.id, it.item, it.category, it.subject || '', it.level, it.author || '', it.isbn || '', it.image || '', it.image_match || 'none',
      it.confidence || 'confirmed', it.source || '', priced ? samplePrice(it) : 0, priced ? sampleQty(i) : 0, priced ? 1 : 0, priced ? 1 : 0, i + 1, now());
    added += r.changes;
  });
});
console.log(`Products: added ${added} of ${real.length} researched items${demo ? ' (confirmed ones with SAMPLE prices and counts)' : ' (no prices, not counted yet)'}.`);

// ---- demo staff (development only)
// [Owner to fill in: bookstore email, real staff names and roles]. These are DEMO people, labelled
// "(demo)", each with their own demo password for trying the app (stored only as bcrypt hashes).
// Everyone signs in with the shop email and their own password; the greeting drops "(demo)".
// Real people get a one-time setup code from More > Staff and choose their own name and password.
// The role accounts are named after their job, not invented people.
const DEMO_STAFF = [
  { username: 'keisha', name: 'Keisha (demo)', duty: 'cashier', password: 'keisha-demo' },
  { username: 'andre', name: 'Andre (demo)', duty: 'fulfillment', password: 'andre-demo' },
  { username: 'tanisha', name: 'Tanisha (demo)', duty: 'inventory', password: 'tanisha-demo' },
  { username: 'manager', name: 'Manager (demo)', duty: 'manager', password: 'manager-demo' },
  { username: 'buyer', name: 'Buyer (demo)', duty: 'purchasing', password: 'buyer-demo' },
  { username: 'support', name: 'Support (demo)', duty: 'service', password: 'support-demo' },
  { username: 'accounts', name: 'Accounts (demo)', duty: 'finance', password: 'accounts-demo' },
  { username: 'hrdesk', name: 'HR (demo)', duty: 'hr', password: 'hrdesk-demo' },
];
// older demo databases: everyone shared one password, and the owner had the development one
const OLD_SHARED = ['staff-demo-pass', 'change-me-now-please'];
const needsDemoPassword = (u) => !u.pass_hash || OLD_SHARED.some((pw) => auth.verifyPassword(pw, u.pass_hash));
if (demo) {
  if (!auth.signinEmail(db)) auth.setSetting(db, 'signin_email', cfg.staffSigninEmail || auth.DEMO_EMAIL, 'setup');
  const owner = db.prepare("SELECT * FROM users WHERE role = 'owner' ORDER BY id LIMIT 1").get();
  if (owner && needsDemoPassword(owner)) db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(auth.hashPassword('owner-demo'), owner.id);
  for (const d of DEMO_STAFF) {
    if (!auth.findUser(db, d.username)) auth.createUser(db, { username: d.username, name: d.name, role: 'staff', duty: d.duty, password: d.password }, 'setup');
    const u = auth.findUser(db, d.username);
    db.prepare('UPDATE users SET duty = ? WHERE id = ?').run(d.duty, u.id);
    if (needsDemoPassword(u)) db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(auth.hashPassword(d.password), u.id);
  }
  console.log(`Demo sign-in: shop email ${auth.signinEmail(db)}, with each person's own demo password: owner-demo, keisha-demo (counter), andre-demo (counter), tanisha-demo (stock), manager-demo, buyer-demo, support-demo, accounts-demo, hrdesk-demo.`);
}
const STAFF_NAME = 'Keisha (demo)';

// ---- fictional orders (development only)
if (args.includes('--orders')) {
  if (cfg.production || !demo) { console.error('Sample orders are for the demo only: npm run seed:demo -- --orders'); process.exit(1); }
  if (db.prepare('SELECT COUNT(*) AS n FROM orders').get().n > 0) {
    console.log('Orders already exist: no sample orders added.');
  } else {
    const products = db.prepare('SELECT * FROM products WHERE active = 1 AND counted = 1 AND price_cents > 0').all();
    const start = new Map(products.map((p) => [p.id, p.qty]));
    db.exec('UPDATE products SET qty = 999 WHERE counted = 1 AND price_cents > 0'); // room for the history; counts are put back below
    // common Jamaican names; clearly fictional customers with 876-555 numbers
    const FIRST = ['Keisha', 'Andre', 'Tanisha', 'Marlon', 'Shanice', 'Damion', 'Kimberley', 'Rohan', 'Tamara', 'Odane', 'Sherika', 'Kemar', 'Latoya', 'Jermaine', 'Simone', 'Dwayne', 'Natalee', 'Ricardo', 'Annmarie', 'Garfield'];
    const LAST = ['Brown', 'Campbell', 'Williams', 'Reid', 'Gordon', 'Thompson', 'Clarke', 'Morgan', 'Grant', 'Bailey', 'Francis', 'Lewis', 'Henry', 'Edwards', 'Stewart'];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const H = 3600000;
    const plan = [];
    for (let d = 29; d >= 0; d--) {
      const n = d === 0 ? 3 : Math.floor(rnd() * 3) + (d % 7 === 1 ? 1 : 0); // Mondays a bit busier
      for (let k = 0; k < n; k++) plan.push(d);
    }
    let i = 0;
    for (const d of plan) {
      i++;
      const lines = [];
      const count = 1 + Math.floor(rnd() * 3);
      for (let j = 0; j < count; j++) lines.push({ id: pick(products).id, qty: rnd() < 0.8 ? 1 : 2 });
      const created = Date.now() - d * 24 * H - (2 + rnd() * 6) * H;
      const o = orders.createOrder(db, cfg, { lines, customer: { name: `${FIRST[i % FIRST.length]} ${pick(LAST)}`, phone: `1876555${String(100 + i).padStart(4, '0')}`, email: '' } });
      const at = (ms) => new Date(ms).toISOString();
      let status;
      if (d === 0 && i === plan.length) status = 'pending';
      else if (d <= 1) status = rnd() < 0.5 ? 'paid' : 'ready';
      else if (d === 12) status = 'refunded';
      else if (d === 20 && rnd() < 0.5) status = 'expired';
      else status = d <= 3 && rnd() < 0.4 ? 'ready' : 'collected';
      if (status === 'expired') { db.prepare("UPDATE orders SET status = 'expired', stock_reserved = 0, created_at = ?, closed_at = ? WHERE id = ?").run(at(created), at(created + H / 2), o.id); continue; }
      if (status === 'pending') { db.prepare('UPDATE orders SET created_at = ? WHERE id = ?').run(at(Date.now() - 5 * 60000), o.id); continue; }
      orders.markPaid(db, o.id, { providerRef: `DEMO-${o.number}`, amountCents: o.total_cents, source: 'demo' });
      const paid = created + 4 * 60000;
      db.prepare('UPDATE orders SET created_at = ?, paid_at = ?, provider = ? WHERE id = ?').run(at(created), at(paid), 'demo', o.id);
      if (status === 'refunded') { orders.markRefunded(db, o.id, 'Owner', 'Customer changed their mind (demo)'); db.prepare('UPDATE orders SET closed_at = ? WHERE id = ?').run(at(paid + 26 * H), o.id); continue; }
      if (status === 'paid') continue;
      orders.markReady(db, o.id, STAFF_NAME);
      db.prepare('UPDATE orders SET ready_at = ? WHERE id = ?').run(at(paid + 40 * 60000), o.id);
      if (status === 'collected') {
        orders.collect(db, o.id, o.code, i % 3 ? STAFF_NAME : 'Andre (demo)');
        db.prepare('UPDATE orders SET collected_at = ? WHERE id = ?').run(at(paid + (3 + rnd() * 40) * H), o.id);
      }
    }
    const ops = require('./seed-ops');
    ops.storeSales(db, cfg, { rnd, pick, products, staffName: STAFF_NAME });
    // events get the same (backdated) times as their orders
    db.exec(`UPDATE events SET at = (SELECT CASE events.type
        WHEN 'order.created' THEN o.created_at WHEN 'order.paid' THEN o.paid_at WHEN 'order.ready' THEN o.ready_at
        WHEN 'order.collected' THEN o.collected_at WHEN 'order.refunded' THEN o.closed_at ELSE events.at END
      FROM orders o WHERE o.id = events.order_id) WHERE order_id IS NOT NULL`);
    // shelf counts back to the sample numbers, minus what open orders hold
    const held = orders.heldOnShelf(db);
    const bagged = new Map(db.prepare("SELECT i.product_id, SUM(i.qty) AS q FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.status = 'ready' GROUP BY i.product_id").all().map((r) => [r.product_id, r.q]));
    for (const p of products) {
      const q = Math.max(0, start.get(p.id) - (held.get(p.id) || 0) - (bagged.get(p.id) || 0));
      db.prepare('UPDATE products SET qty = ? WHERE id = ?').run(q, p.id);
    }
    console.log(`Added ${plan.length} fictional demo orders.`);

    // demo shifts this week (Monday to yesterday) so Timesheets and My shift have something to show
    const { jmToday, jmDayStartIso } = require('../lib/util');
    const days = staff.weekDays(jmToday()).filter((d) => d < jmToday());
    const people = DEMO_STAFF.slice(0, 5).map((d) => auth.findUser(db, d.username));
    days.forEach((d, k) => people.forEach((u, j) => {
      if ((k + j) % 4 === 3) return; // a day off now and then
      const base = Date.parse(jmDayStartIso(d));
      const inAt = base + (8 * 60 + 2 + j * 11 + k * 3) * 60000;
      const outAt = inAt + (7.5 + ((j + k) % 3) * 0.5) * 3600000;
      const r = db.prepare('INSERT INTO shifts (user_id, clock_in, clock_out) VALUES (?, ?, ?)').run(u.id, new Date(inAt).toISOString(), new Date(outAt).toISOString());
      const br = inAt + 4 * 3600000;
      db.prepare('INSERT INTO breaks (shift_id, start_at, end_at) VALUES (?, ?, ?)').run(r.lastInsertRowid, new Date(br).toISOString(), new Date(br + 45 * 60000).toISOString());
    }));
    // Keisha (demo) is on shift now, since this morning
    const k = people[0];
    if (!staff.openShift(db, k.id)) db.prepare('INSERT INTO shifts (user_id, clock_in) VALUES (?, ?)').run(k.id, new Date(Date.parse(jmDayStartIso(jmToday())) + (8 * 60 + 2) * 60000 < Date.now() ? Date.parse(jmDayStartIso(jmToday())) + (8 * 60 + 2) * 60000 : Date.now() - 3600000).toISOString());
    // one demo announcement (no invented shop policy in it)
    if (!db.prepare('SELECT COUNT(*) AS n FROM announcements').get().n) {
      const t = new Date().toISOString();
      db.prepare('INSERT INTO announcements (title, body, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
        .run('Welcome to the new staff screen (demo)', 'This is a demo announcement. The owner can post notes for the team here, and edit or delete them. [Owner to fill in: your first message to the team]', 'Owner', t, t);
    }
    console.log('Added demo shifts for this week and one demo announcement.');
    ops.everythingElse(db, cfg, { DEMO_STAFF });
    // one paid order already being prepared, so all three order columns have something in them
    const prep = db.prepare("SELECT id FROM orders WHERE status = 'paid' AND channel = 'online' ORDER BY paid_at LIMIT 1").get();
    if (prep) db.prepare("UPDATE orders SET preparing_at = ?, preparing_by = 'Andre (demo)' WHERE id = ?").run(new Date(Date.now() - 6 * 60000).toISOString(), prep.id);
  }
}
console.log(`Database: ${cfg.dbPath}`);
