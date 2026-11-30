// Store operations: counter sales, returns, stock, purchasing, money, people, inquiries.
process.env.BCRYPT_ROUNDS = process.env.BCRYPT_ROUNDS || '4'; // quick hashes for tests
const test = require('node:test');
const assert = require('node:assert/strict');
const baseCfg = require('../lib/config');
const { openDb } = require('../lib/db');
const auth = require('../lib/auth');
const catalog = require('../lib/catalog');
const orders = require('../lib/orders');
const pos = require('../lib/pos');
const returns = require('../lib/returns');
const stock = require('../lib/stock');
const purchasing = require('../lib/purchasing');
const finance = require('../lib/finance');
const people = require('../lib/people');
const cases = require('../lib/cases');
const customers = require('../lib/customers');
const roles = require('../lib/roles');
const { jmToday, addDays } = require('../lib/util');

const cfg = { ...baseCfg, paymentProvider: 'test', storePaymentMethods: ['Cash', 'Card'], lowStockThreshold: 3 };

function setup() {
  const db = openDb(':memory:');
  auth.createUser(db, { username: 'owner', name: 'Owner', role: 'owner', password: 'owner-password-1' });
  for (const [u, duty] of [['cash', 'cashier'], ['mgr', 'manager'], ['buy', 'purchasing'], ['svc', 'service']]) {
    auth.createUser(db, { username: u, name: u.toUpperCase(), role: 'staff', password: 'staff-password-1' });
    db.prepare('UPDATE users SET duty = ? WHERE username = ?').run(duty, u);
  }
  const id = catalog.createProduct(db, { name: 'Sunsong 1', category: 'Literature & Set Texts', subject: 'English', level: 'Grades 7–9', isbn: '978-0-17-566411-4', price_cents: 150000, qty: 5, active: 1 }, 'test');
  const id2 = catalog.createProduct(db, { name: 'Pencil', category: 'Stationery', subject: '', level: 'All levels', price_cents: 5000, qty: 1, active: 1 }, 'test');
  const user = (u) => auth.findUser(db, u);
  return { db, id, id2, user };
}

test('roles: each role sees only its own tools; the owner sees everything', () => {
  const { user } = setup();
  assert.equal(roles.roleOf(user('cash')), 'cashier');
  assert.ok(roles.can(user('cash'), 'checkout'));
  assert.ok(!roles.can(user('cash'), 'finance'));
  assert.ok(!roles.can(user('cash'), 'returns.process'));
  assert.ok(roles.can(user('mgr'), 'purchasing.approve'));
  assert.ok(!roles.can(user('buy'), 'purchasing.approve'));
  assert.ok(roles.can(user('owner'), 'accounts'));
  assert.equal(roles.landing(user('cash')), '/staff/home');
  assert.deepEqual(roles.navFor(user('cash')).map((i) => i.label), ['Orders', 'Sell', 'Look up', 'My shift'], 'the counter menu');
  assert.ok(roles.navFor(user('cash')).every((i) => !['finance', 'people', 'purchasing', 'accounts', 'money', 'team'].includes(i.key)));
  assert.ok(roles.moreFor(user('cash')).every((i) => !['/staff/finance', '/staff/people', '/owner/staff'].includes(i.href)), 'More holds only what the counter may open');
  // every role: at most 5 places in the menu
  for (const u of ['owner', 'mgr', 'cash', 'buy']) assert.ok(roles.navFor(user(u)).length <= 5, u);
  assert.equal(roles.roleOf({ role: 'staff', duty: 'counter' }), 'fulfillment'); // older accounts keep what they could do
});

test('counter sale: prices from the database, stock down, change worked out, receipt data', () => {
  const { db, id, id2 } = setup();
  assert.throws(() => pos.createSale(db, cfg, { lines: [], method: 'Cash', user: 'CASH' }), /cart is empty/);
  assert.throws(() => pos.createSale(db, cfg, { lines: [{ id, qty: 1 }], method: 'Cheque', user: 'CASH' }), /how the customer paid/);
  assert.throws(() => pos.createSale(db, cfg, { lines: [{ id, qty: 1 }], method: 'Cash', tenderedCents: 100, user: 'CASH' }), /at least/);
  const s = pos.createSale(db, cfg, { lines: [{ id, qty: 2, price: 1 }], method: 'Cash', tenderedCents: 400000, user: 'CASH' });
  assert.equal(s.total, 300000);
  assert.equal(s.change, 100000);
  assert.equal(catalog.getProduct(db, id).qty, 3);
  const o = orders.getOrder(db, s.id);
  assert.equal(o.channel, 'store');
  assert.equal(o.status, 'collected');
  // selling more than the count says: allowed (it's in the customer's hand), and the item is flagged for a recount
  const s2 = pos.createSale(db, cfg, { lines: [{ id: id2, qty: 2 }], method: 'Card', user: 'CASH' });
  assert.deepEqual(s2.short, ['Pencil']);
  assert.equal(catalog.getProduct(db, id2).qty, 0);
  assert.equal(catalog.getProduct(db, id2).counted, 0);
  // the scanned ISBN finds the book, with or without dashes
  assert.equal(stock.findByCode(db, '9780175664114').id, id);
});

test('returns: limits, approval, back on the shelf or damaged, cash-up', () => {
  const { db, id } = setup();
  const s = pos.createSale(db, cfg, { lines: [{ id, qty: 2 }], method: 'Cash', user: 'CASH' });
  assert.throws(() => returns.create(db, cfg, { orderId: s.id, lines: [{ line: 0, qty: 3 }], reason: 'Wrong grade', method: 'Cash', user: 'CASH', canProcess: false }), /Only 2/);
  // a cashier without permission: a request, nothing moves yet
  const req = returns.create(db, cfg, { orderId: s.id, lines: [{ line: 0, qty: 1 }], reason: 'Wrong grade', method: 'Cash', user: 'CASH', canProcess: false });
  assert.equal(req.status, 'requested');
  assert.equal(catalog.getProduct(db, id).qty, 3);
  assert.throws(() => returns.create(db, cfg, { orderId: s.id, lines: [{ line: 0, qty: 2 }], reason: 'Again', method: 'Cash', user: 'CASH', canProcess: true }), /Only 1/);
  const done = returns.decide(db, cfg, req.id, true, '', 'MGR');
  assert.equal(done.status, 'done');
  assert.equal(catalog.getProduct(db, id).qty, 4);
  // a damaged return: refunded, but not back on the shelf
  returns.create(db, cfg, { orderId: s.id, lines: [{ line: 0, qty: 1, restock: '0' }], reason: 'Torn cover', method: 'Cash', user: 'MGR', canProcess: true });
  assert.equal(catalog.getProduct(db, id).qty, 4);
  assert.equal(stock.lossesSince(db, '2000-01-01').returnedDamaged.units, 1);
  // cash in the drawer: two sales minus two cash refunds
  const c = finance.cashFor(db, jmToday());
  assert.equal(c.net, 300000 - 300000);
  const saved = finance.saveCashup(db, { day: jmToday(), floatCents: 500000, countedCents: 495000, note: '' }, 'MGR');
  assert.equal(saved.diff, -5000);
});

test('stock: deliveries, adjustments with reasons, history', () => {
  const { db, id } = setup();
  assert.throws(() => stock.adjust(db, { productId: id, change: -9, reason: 'damaged', user: 'X' }), /at most 5/);
  assert.throws(() => stock.adjust(db, { productId: id, change: 1, reason: 'other', user: 'X' }), /Write what happened/);
  stock.adjust(db, { productId: id, change: 2, reason: 'damaged', note: 'Water', user: 'X' }); // damaged always comes off
  assert.equal(catalog.getProduct(db, id).qty, 3);
  stock.receive(db, { lines: [{ productId: id, qty: 10, cost: 90000 }], user: 'X' });
  assert.equal(catalog.getProduct(db, id).qty, 13);
  assert.equal(catalog.getProduct(db, id).cost_cents, 90000);
  assert.deepEqual(stock.history(db, id).map((m) => m.kind), ['received', 'adjusted']);
  assert.equal(stock.lossesSince(db, '2000-01-01').damaged.units, 2);
});

test('purchasing: draft, approval, ordered, received in parts', () => {
  const { db, id, user } = setup();
  const sup = purchasing.saveSupplier(db, null, { name: 'Demo supplier', contact: '', phone: '', email: '', address: '', notes: '' }, 'BUY');
  const poId = purchasing.savePo(db, null, { supplierId: sup, lines: [{ productId: id, name: 'Sunsong 1', qty: 10, cost: 90000 }], expectedOn: '', note: '' }, 'BUY');
  let po = purchasing.transition(db, poId, 'submit', user('buy'));
  assert.equal(po.status, 'submitted');
  assert.throws(() => purchasing.transition(db, poId, 'approve', user('buy')), /Only the owner or the manager/);
  assert.throws(() => purchasing.transition(db, poId, 'decline', user('mgr'), ''), /Write what needs changing/);
  po = purchasing.transition(db, poId, 'approve', user('mgr'));
  assert.equal(po.status, 'approved');
  po = purchasing.transition(db, poId, 'sent', user('buy'));
  const line = purchasing.linesOf(db, poId)[0];
  stock.receive(db, { poId, lines: [{ productId: id, qty: 4, poLineId: line.id }], user: 'INV' });
  assert.equal(purchasing.getPo(db, poId).status, 'partial');
  assert.equal(catalog.getProduct(db, id).cost_cents, 90000);
  stock.receive(db, { poId, lines: [{ productId: id, qty: 6, poLineId: line.id }], user: 'INV' });
  assert.equal(purchasing.getPo(db, poId).status, 'received');
  assert.equal(catalog.getProduct(db, id).qty, 15);
  // an approver's own order is approved when it's sent for approval
  const po2 = purchasing.savePo(db, null, { supplierId: sup, lines: [{ productId: id, name: 'Sunsong 1', qty: 1, cost: 0 }] }, 'MGR');
  assert.equal(purchasing.transition(db, po2, 'submit', user('mgr')).status, 'approved');
  // reorder: at or below the level, counting what's already on order
  purchasing.setReorder(db, id, { point: '20', qty: '10', supplierId: sup }, 'BUY');
  const sug = purchasing.reorder(db, cfg);
  assert.ok(sug.some((p) => p.id === id && p.onOrder === 1 && p.level === 20));
  assert.ok(sug.some((p) => p.name === 'Pencil')); // 1 left, at or below the shop-wide low-stock number
});

test('money: the ledger, expenses, invoices', () => {
  const { db, id } = setup();
  pos.createSale(db, cfg, { lines: [{ id, qty: 1 }], method: 'Card', user: 'CASH' });
  const today = jmToday();
  const { data, errors } = finance.readExpense({ spent_on: today, amount: '4500', category: 'Transport', description: 'Delivery taxi', method: 'Cash' });
  assert.deepEqual(errors, {});
  finance.saveExpense(db, null, data, 'FIN');
  const sum = finance.summary(db, addDays(today, -1), today);
  assert.equal(sum.store.cents, 150000);
  assert.equal(sum.expenses.cents, 450000);
  assert.equal(sum.net, 150000 - 450000);
  const l = finance.ledger(db, { from: today, to: today, sort: { sql: 'at DESC' } });
  assert.equal(l.total, 2);
  const sup = purchasing.saveSupplier(db, null, { name: 'S', contact: '', phone: '', email: '', address: '', notes: '' }, 'X');
  const inv = finance.readInvoice(db, { supplier_id: String(sup), ref: 'INV-9', issued_on: today, due_on: addDays(today, -1), amount: '1000' });
  assert.equal(inv.errors.due_on, 'The due date can’t be before the invoice date.');
  const inv2 = finance.readInvoice(db, { supplier_id: String(sup), ref: 'INV-9', issued_on: addDays(today, -40), due_on: addDays(today, -10), amount: '1000' });
  const invId = finance.addInvoice(db, inv2.data, 'FIN');
  assert.equal(finance.invoiceTotals(db).overdue.n, 1);
  assert.throws(() => finance.addInvoice(db, inv2.data, 'FIN'), /already recorded/);
  finance.payInvoice(db, invId, { paidOn: today, method: 'Bank transfer' }, 'FIN');
  assert.equal(finance.invoiceTotals(db).unpaid.n, 0);
});

test('people: schedule clashes, time off clears planned shifts', () => {
  const { db, user } = setup();
  const day = addDays(jmToday(), 3);
  const cash = user('cash');
  people.saveSlot(db, null, people.readSlot({ user_id: cash.id, day, start_time: '08:00', end_time: '16:00' }), 'MGR');
  assert.throws(() => people.saveSlot(db, null, people.readSlot({ user_id: cash.id, day, start_time: '15:00', end_time: '18:00' }), 'MGR'), /already has a shift/);
  assert.throws(() => people.readSlot({ user_id: cash.id, day, start_time: '10:00', end_time: '09:00' }), /end after it starts/);
  people.requestLeave(db, cash, { kind: 'vacation', from_day: day, to_day: day, note: '' });
  assert.throws(() => people.requestLeave(db, cash, { kind: 'sick', from_day: day, to_day: day }), /already asked/);
  const req = people.listLeave(db, { status: 'pending' })[0];
  assert.equal(people.decideLeave(db, req.id, true, '', 'MGR'), 1);
  assert.throws(() => people.saveSlot(db, null, people.readSlot({ user_id: cash.id, day, start_time: '08:00', end_time: '12:00' }), 'MGR'), /time off/);
});

test('customers and inquiries', () => {
  const { db } = setup();
  const cid = customers.create(db, { name: 'Tamara Brown', phone: '18765550142', email: '', notes: '' }, 'SVC');
  assert.throws(() => customers.create(db, { name: 'T B', phone: '18765550142', email: '', notes: '' }, 'SVC'), /already exists/);
  assert.equal(customers.lookup(db, '0142')[0].id, cid);
  const { data, errors } = cases.readForm(db, { kind: 'request', subject: 'Grade 4 maths book', details: 'Wants two copies', customer_id: String(cid) });
  assert.deepEqual(errors, {});
  const k = cases.create(db, data, 'SVC');
  assert.throws(() => cases.update(db, k, { status: 'resolved', resolution: '' }, 'SVC'), /how it was resolved/);
  cases.update(db, k, { status: 'resolved', resolution: 'Ordered from the supplier, customer called' }, 'SVC');
  assert.equal(cases.get(db, k).status, 'resolved');
  assert.equal(cases.notes(db, k).length, 2);
});

test('calm redesign: New, Preparing, Ready; the reorder list; the end of a shift', () => {
  const { db, id, user } = setup();
  const util = require('../lib/util');
  const staff = require('../lib/staff');
  const announce = require('../lib/announce');
  const home = require('../lib/home');
  // money and time read the calm way
  assert.equal(util.money(120000), 'J$1,200');
  assert.equal(util.money(125050), 'J$1,250.50');
  assert.equal(util.rel(new Date(Date.now() - 25 * 60000).toISOString()), '25 min ago');
  assert.equal(util.duration(7 * 3600000 + 48 * 60000), '7 h 48 min');

  // an online order: New until someone starts preparing it; older orders without the field stay New
  const o = orders.createOrder(db, cfg, { lines: [{ id, qty: 1 }], customer: { name: 'Natalee Francis', phone: '18765550190', email: '' } });
  orders.markPaid(db, o.id, { source: 'test' });
  let b = orders.board(db);
  assert.equal(b.fresh.length, 1);
  assert.equal(b.preparing.length, 0);
  orders.startPreparing(db, o.id, 'CASH');
  orders.startPreparing(db, o.id, 'MGR'); // a second press changes nothing
  b = orders.board(db);
  assert.equal(b.fresh.length, 0);
  assert.equal(b.preparing.length, 1);
  assert.equal(b.preparing[0].preparing_by, 'CASH');
  orders.markReady(db, o.id, 'CASH');
  assert.equal(orders.board(db).ready.length, 1);
  assert.throws(() => orders.startPreparing(db, o.id, 'CASH'), /already ready/);

  // the reorder list: one draft per supplier, no doubles, then off to the owner
  const sup = purchasing.saveSupplier(db, null, purchasing.readSupplier({ name: 'Demo supplier: test' }).data, 'test');
  assert.throws(() => purchasing.addToReorder(db, { productId: id }, 'BUY'), /Choose who supplies/);
  const r1 = purchasing.addToReorder(db, { productId: id, supplierId: sup, qty: 4 }, 'BUY');
  assert.equal(r1.already, false);
  assert.equal(purchasing.addToReorder(db, { productId: id, supplierId: sup }, 'BUY').already, true);
  const list = home.reorderList(db);
  assert.equal(list.length, 1);
  assert.equal(list[0].lines[0].qty, 4);
  purchasing.setReorderQty(db, list[0].lines[0].id, 6, 'BUY');
  assert.equal(purchasing.sendReorder(db, user('buy')), 1);
  assert.equal(purchasing.getPo(db, list[0].id).status, 'submitted', 'purchasing sends; the owner or manager approves');
  assert.equal(home.reorderList(db).length, 0);

  // clock out with a note and the drawer count; the next shift sees the note
  const cash = user('cash');
  staff.clockIn(db, cash);
  staff.clockOut(db, cash, { note: 'Till roll is running low', drawerCents: 1250000 });
  const notes = staff.handovers(db, new Date(Date.now() - 3600000).toISOString());
  assert.equal(notes[0].handover_note, 'Till roll is running low');
  assert.equal(notes[0].drawer_cents, 1250000);
  assert.equal(staff.openShift(db, cash.id), undefined);

  // an announcement can be one box: the first line becomes its heading
  announce.create(db, { body: 'Stocktake on Friday\nPlease stay 30 minutes after closing.' }, 'Owner');
  const a = announce.list(db, cash.id)[0];
  assert.equal(a.title, 'Stocktake on Friday');
  assert.equal(a.body, 'Please stay 30 minutes after closing.');
});
