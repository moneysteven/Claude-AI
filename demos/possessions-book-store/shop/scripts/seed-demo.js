// Fills an empty database with the website's sample stock list, SAMPLE prices and
// quantities, and a demo staff login, so the dashboards can be tried straight away.
//
//   npm run seed:demo                 products + demo staff login
//   npm run seed:demo -- --orders     also ~40 SAMPLE orders over the last 30 days
//
// Every product it adds is marked "Sample" in the owner dashboard until the owner
// saves the real price and quantity. Sample orders are never created in production.
const path = require('node:path');
const cfg = require('../lib/config');
const { openDb, tx } = require('../lib/db');
const auth = require('../lib/auth');
const orders = require('../lib/orders');
const { now, slug } = require('../lib/util');

const args = process.argv.slice(2);
const db = openDb(cfg.dbPath);
auth.ensureOwner(db, cfg);

// ---- products (from the website's stock list) with SAMPLE prices, in cents
const stock = require(path.join(cfg.root, '..', 'src', 'data', 'stock.json'));
const SAMPLE_PRICE = (it) => {
  if (it.category === 'School Textbooks') return /CSEC/.test(it.level) ? 480000 : /7–9/.test(it.level) ? 390000 : 290000;
  if (it.category === 'Workbooks') return /CSEC/.test(it.level) ? 220000 : 160000;
  return { 'Exercise books': 25000, 'Pencils, pens and erasers': 35000, 'Geometry set': 65000, 'Rulers and protractors': 30000, 'Notebook or journal': 120000, 'Gift for a young reader': 150000 }[it.item] || 50000;
};
const SAMPLE_QTY = { in: 14, low: 2, out: 0 };

if (db.prepare('SELECT COUNT(*) AS n FROM products').get().n === 0) {
  tx(db, () => {
    stock.items.forEach((it, i) => {
      db.prepare(`INSERT INTO products (id, name, category, subject, level, price_cents, qty, active, sample, sort, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`)
        .run(slug(`${it.item}-${it.level}`), it.item, it.category, it.subject, it.level, SAMPLE_PRICE(it), SAMPLE_QTY[it.status] ?? 10, i + 1, now());
    });
  });
  console.log(`Added ${stock.items.length} products with SAMPLE prices and quantities. Set the real ones in Owner → Prices.`);
} else {
  console.log('Products already exist: left them as they are.');
}

// ---- demo staff login (development only)
if (!cfg.production && !auth.findUser(db, 'staff')) {
  auth.createUser(db, { username: 'staff', name: 'Demo Staff', role: 'staff', password: 'staff-demo-pass' }, 'setup');
  console.log('Demo staff login: staff / staff-demo-pass');
}

// ---- sample orders (development only)
if (args.includes('--orders')) {
  if (cfg.production) { console.error('Refusing to create sample orders in production.'); process.exit(1); }
  if (db.prepare('SELECT COUNT(*) AS n FROM orders').get().n > 0) {
    console.log('Orders already exist: no sample orders added.');
  } else {
    const products = db.prepare('SELECT * FROM products WHERE active = 1 AND price_cents > 0').all();
    const start = new Map(products.map((p) => [p.id, p.qty]));
    db.exec('UPDATE products SET qty = 999'); // room for the history; real counts are put back below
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
      const o = orders.createOrder(db, cfg, { lines, customer: { name: `Sample Parent ${i}`, phone: `1876555${String(1000 + i).slice(-4)}`, email: '' } });
      const at = (ms) => new Date(ms).toISOString();
      let status;
      if (d === 0 && i === plan.length) status = 'pending';
      else if (d <= 1) status = rnd() < 0.5 ? 'paid' : 'ready';
      else if (d === 12) status = 'refunded';
      else if (d === 20 && rnd() < 0.5) status = 'expired';
      else status = d <= 3 && rnd() < 0.4 ? 'ready' : 'collected';
      if (status === 'expired') { db.prepare("UPDATE orders SET status = 'expired', stock_reserved = 0, created_at = ?, closed_at = ? WHERE id = ?").run(at(created), at(created + H / 2), o.id); continue; }
      if (status === 'pending') { db.prepare('UPDATE orders SET created_at = ? WHERE id = ?').run(at(Date.now() - 5 * 60000), o.id); continue; }
      orders.markPaid(db, o.id, { providerRef: `SAMPLE-${o.number}`, amountCents: o.total_cents, source: 'sample' });
      const paid = created + 4 * 60000;
      db.prepare('UPDATE orders SET created_at = ?, paid_at = ?, provider = ? WHERE id = ?').run(at(created), at(paid), 'sample', o.id);
      if (status === 'refunded') { orders.markRefunded(db, o.id, 'Owner', 'Sample refund: customer changed their mind'); db.prepare('UPDATE orders SET closed_at = ? WHERE id = ?').run(at(paid + 26 * H), o.id); continue; }
      if (status === 'paid') continue;
      orders.markReady(db, o.id, 'Demo Staff');
      db.prepare('UPDATE orders SET ready_at = ? WHERE id = ?').run(at(paid + 40 * 60000), o.id);
      if (status === 'collected') {
        orders.collect(db, o.id, o.code, 'Demo Staff');
        db.prepare('UPDATE orders SET collected_at = ? WHERE id = ?').run(at(paid + (3 + rnd() * 40) * H), o.id);
      }
    }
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
    db.exec("UPDATE products SET qty = 0 WHERE qty = 999");
    console.log(`Added ${plan.length} SAMPLE orders (customers named "Sample Parent").`);
  }
}
console.log(`Database: ${cfg.dbPath}`);
