// The rules that keep money, stock and hand-overs right.
process.env.BCRYPT_ROUNDS = process.env.BCRYPT_ROUNDS || '4'; // quick hashes for tests
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret-test-secret-test-secret';
const test = require('node:test');
const assert = require('node:assert/strict');
const baseCfg = require('../lib/config');
const { openDb } = require('../lib/db');
const orders = require('../lib/orders');
const catalog = require('../lib/catalog');
const { normalizeCode, normalizePhone, parseMoney, money } = require('../lib/util');

const cfg = { ...baseCfg, paymentProvider: 'test', reservationMinutes: 30, maxQtyPerItem: 20, currency: 'JMD' };

function fresh() {
  const db = openDb(':memory:');
  catalog.createProduct(db, { name: 'Maths textbook', category: 'School Textbooks', subject: 'Mathematics', level: 'Grades 7–9', price_cents: 250000, qty: 5, active: 1 }, 'test');
  catalog.createProduct(db, { name: 'Exercise book', category: 'Stationery', subject: 'Everyday', level: 'All levels', price_cents: 25000, qty: 40, active: 1 }, 'test');
  const [maths, ex] = catalog.listProducts(db);
  return { db, maths, ex };
}
const customer = { name: 'Test Parent', phone: '18765550100', email: '' };
const qtyOf = (db, id) => catalog.getProduct(db, id).qty;

test('prices come from the database and stock is held at checkout', () => {
  const { db, maths, ex } = fresh();
  const o = orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 2, price: 1 }, { id: ex.id, qty: 3 }], customer });
  assert.equal(o.total_cents, 2 * 250000 + 3 * 25000);
  assert.equal(o.status, 'pending');
  assert.equal(qtyOf(db, maths.id), 3);
  assert.equal(qtyOf(db, ex.id), 37);
  assert.match(o.code, /^[A-Z2-9]{3}-[A-Z2-9]{3}$/);
});

test('cannot order more than is on the shelf, or unknown items', () => {
  const { db, maths } = fresh();
  assert.throws(() => orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 6 }], customer }), orders.OrderError);
  assert.throws(() => orders.createOrder(db, cfg, { lines: [{ id: 'nope', qty: 1 }], customer }), orders.OrderError);
  assert.throws(() => orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 0 }], customer }), orders.OrderError);
  assert.throws(() => orders.createOrder(db, cfg, { lines: [], customer }), orders.OrderError);
  assert.equal(qtyOf(db, maths.id), 5, 'nothing held after a failed checkout');
});

test('payment counts once, however many notifications arrive', () => {
  const { db, maths } = fresh();
  const o = orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 1 }], customer });
  const a = orders.markPaid(db, o.id, { providerRef: 'R1', amountCents: o.total_cents });
  const b = orders.markPaid(db, o.id, { providerRef: 'R1', amountCents: o.total_cents });
  assert.equal(a.first, true);
  assert.equal(b.first, false);
  assert.equal(a.order.status, 'paid');
  assert.equal(qtyOf(db, maths.id), 4, 'stock taken only once');
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM events WHERE type = 'order.paid'").get().n, 1);
});

test('unpaid orders expire and give their stock back', () => {
  const { db, maths } = fresh();
  const o = orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 2 }], customer });
  db.prepare('UPDATE orders SET created_at = ? WHERE id = ?').run(new Date(Date.now() - 31 * 60000).toISOString(), o.id);
  assert.equal(orders.expireStale(db, cfg), 1);
  assert.equal(orders.getOrder(db, o.id).status, 'expired');
  assert.equal(qtyOf(db, maths.id), 5);
});

test('paid after expiry: takes the stock again, or flags the order when it is gone', () => {
  const { db, maths } = fresh();
  const o = orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 2 }], customer });
  db.prepare('UPDATE orders SET created_at = ? WHERE id = ?').run(new Date(Date.now() - 31 * 60000).toISOString(), o.id);
  orders.expireStale(db, cfg);
  orders.markPaid(db, o.id, { amountCents: o.total_cents });
  assert.equal(qtyOf(db, maths.id), 3);
  assert.equal(orders.getOrder(db, o.id).attention, '');

  const o2 = orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 3 }], customer });
  db.prepare('UPDATE orders SET created_at = ? WHERE id = ?').run(new Date(Date.now() - 31 * 60000).toISOString(), o2.id);
  orders.expireStale(db, cfg);
  orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 3 }], customer }); // someone else buys them
  orders.markPaid(db, o2.id, { amountCents: o2.total_cents });
  const flagged = orders.getOrder(db, o2.id);
  assert.match(flagged.attention, /Not enough stock/);
  assert.throws(() => orders.collect(db, o2.id, flagged.code, 'Staff'), /owner/);
});

test('wrong amount paid: flagged, staff cannot hand over until the owner clears it', () => {
  const { db, maths } = fresh();
  const o = orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 1 }], customer });
  orders.markPaid(db, o.id, { amountCents: 100 });
  orders.markReady(db, o.id, 'Staff');
  assert.throws(() => orders.collect(db, o.id, o.code, 'Staff'), /owner/);
  assert.throws(() => orders.clearAttention(db, o.id, 'Owner', ''), orders.OrderError);
  orders.clearAttention(db, o.id, 'Owner', 'Checked the payment account: full amount received');
  assert.equal(orders.collect(db, o.id, o.code, 'Staff').status, 'collected');
});

test('hand-over needs the right code and happens only once', () => {
  const { db, maths } = fresh();
  const o = orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 1 }], customer });
  assert.throws(() => orders.collect(db, o.id, o.code, 'Staff'), /pending/, 'not paid: no hand-over');
  orders.markPaid(db, o.id, { amountCents: o.total_cents });
  assert.throws(() => orders.collect(db, o.id, 'AAA-AAA', 'Staff'), /doesn't match/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM events WHERE type = 'pickup.wrong_code'").get().n, 1);
  const typed = o.code.toLowerCase().replace('-', ' ');
  const done = orders.collect(db, o.id, typed, 'Staff');
  assert.equal(done.status, 'collected');
  assert.equal(done.collected_by, 'Staff');
  assert.throws(() => orders.collect(db, o.id, o.code, 'Staff'), /Already collected/);
  assert.throws(() => orders.markReady(db, o.id, 'Staff'), orders.OrderError);
});

test('owner hand-over without a code needs a written reason', () => {
  const { db, maths } = fresh();
  const o = orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 1 }], customer });
  orders.markPaid(db, o.id, { amountCents: o.total_cents });
  assert.throws(() => orders.ownerHandover(db, o.id, 'Owner', 'ok'), orders.OrderError);
  const done = orders.ownerHandover(db, o.id, 'Owner', 'Checked ID, name matches');
  assert.equal(done.status, 'collected');
  assert.equal(done.note, 'Checked ID, name matches');
});

test('refund puts the items back and can’t happen after collection', () => {
  const { db, maths } = fresh();
  const o = orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 2 }], customer });
  orders.markPaid(db, o.id, { amountCents: o.total_cents });
  orders.markRefunded(db, o.id, 'Owner', 'Changed mind');
  assert.equal(orders.getOrder(db, o.id).status, 'refunded');
  assert.equal(qtyOf(db, maths.id), 5);
  assert.equal(orders.markPaid(db, o.id, {}).first, false, 'a late payment notice does not reopen it');
});

test('shelf count keeps units that are set aside for orders', () => {
  const { db, maths } = fresh();
  orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 2 }], customer }); // 2 held, still on the shelf
  const held = orders.heldOnShelf(db).get(maths.id);
  assert.equal(held, 2);
  catalog.setShelfCount(db, maths.id, 6, held, 'Staff'); // staff count 6 on the shelf
  assert.equal(qtyOf(db, maths.id), 4, 'website sells 4, the other 2 belong to the order');
  assert.throws(() => catalog.setShelfCount(db, maths.id, 1, held, 'Staff'), /set aside/);
});

test('helpers: codes, phones, money', () => {
  assert.equal(normalizeCode('abc 234'), 'ABC-234');
  assert.equal(normalizeCode('ab0-234'), '', 'no guessing look-alike characters');
  assert.equal(normalizePhone('876-555-0100'), '18765550100');
  assert.equal(normalizePhone('555 0100'), '18765550100');
  assert.equal(normalizePhone('12'), null);
  assert.equal(parseMoney('J$1,250.50'), 125050);
  assert.equal(parseMoney('abc'), null);
  assert.equal(money(125050), 'J$1,250.50');
});

test('items nobody has counted yet say "Ask us" and cannot be ordered online', () => {
  const { db, maths } = fresh();
  db.prepare('UPDATE products SET counted = 0 WHERE id = ?').run(maths.id);
  const site = catalog.siteStock(db, cfg, { categories: [] });
  const row = site.items.find((i) => i.id === maths.id);
  assert.equal(row.status, 'ask');
  assert.equal(row.price, 0, 'no price shown until counted');
  assert.throws(() => orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 1 }], customer }), orders.OrderError);
  catalog.setShelfCount(db, maths.id, 5, 0, 'Andrea'); // counting it makes it orderable
  assert.equal(catalog.siteStock(db, cfg).items.find((i) => i.id === maths.id).status, 'in');
  assert.equal(orders.createOrder(db, cfg, { lines: [{ id: maths.id, qty: 1 }], customer }).status, 'pending');
});
