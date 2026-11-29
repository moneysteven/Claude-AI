// Demo data for the wider shop (development only, called by seed-demo.js --orders):
// counter sales, returns, suppliers and purchase orders, invoices, expenses, cash-ups,
// card payouts, inquiries, the schedule and time off. Everything is fictional and marked
// "(demo)" where people will read it. Supplier names say "Demo supplier"; amounts are samples.
const auth = require('../lib/auth');
const pos = require('../lib/pos');
const returns = require('../lib/returns');
const stock = require('../lib/stock');
const purchasing = require('../lib/purchasing');
const finance = require('../lib/finance');
const people = require('../lib/people');
const cases = require('../lib/cases');
const customers = require('../lib/customers');
const staffLib = require('../lib/staff');
const { jmToday, jmDayStartIso, addDays } = require('../lib/util');

const H = 3600000;
const iso = (ms) => new Date(ms).toISOString();
// a time on a Jamaica day: hours after midnight
const at = (day, hours) => Date.parse(jmDayStartIso(day)) + hours * H;

// ---- counter sales over the last 30 days (most cash, some card, a few with a customer record)
function storeSales(db, cfg, { rnd, pick, products }) {
  const today = jmToday();
  const custs = db.prepare('SELECT id FROM customers ORDER BY id LIMIT 12').all();
  let made = 0;
  for (let d = 29; d >= 0; d--) {
    const n = d === 0 ? 2 : 1 + Math.floor(rnd() * 2);
    for (let k = 0; k < n; k++) {
      const day = addDays(today, -d);
      const when = at(day, 9.5 + rnd() * 7);
      if (when > Date.now() - 20 * 60000) continue;
      const lines = [{ id: pick(products).id, qty: 1 }];
      if (rnd() < 0.45) lines.push({ id: pick(products).id, qty: rnd() < 0.8 ? 1 : 2 });
      const method = rnd() < 0.68 ? 'Cash' : 'Card';
      const customerId = rnd() < 0.3 && custs.length ? pick(custs).id : null;
      const priced = pos.priceCart(db, lines);
      const tendered = method === 'Cash' ? Math.ceil(priced.total / 100000) * 100000 : null;
      const cashier = rnd() < 0.7 ? 'Keisha (demo)' : 'Manager (demo)';
      const s = pos.createSale(db, cfg, { lines, method, tenderedCents: tendered, customerId, user: cashier });
      db.prepare('UPDATE orders SET created_at = ?, paid_at = ?, ready_at = ?, collected_at = ? WHERE id = ?').run(iso(when), iso(when), iso(when), iso(when), s.id);
      db.prepare("UPDATE events SET at = ? WHERE order_id = ? AND type IN ('sale.store','stock.recount')").run(iso(when), s.id);
      db.prepare("UPDATE stock_moves SET at = ? WHERE ref = ? AND kind = 'sold'").run(iso(when), `#${s.number}`);
      made++;
    }
  }
  // online holds and releases happen at the order's own time
  db.exec(`UPDATE stock_moves SET at = COALESCE((SELECT o.created_at FROM orders o WHERE '#' || o.number = stock_moves.ref AND stock_moves.kind = 'online'),
    (SELECT o.closed_at FROM orders o WHERE '#' || o.number = stock_moves.ref AND stock_moves.kind = 'online-back'), at) WHERE kind IN ('online','online-back')`);
  console.log(`Added ${made} demo counter sales.`);
}

function everythingElse(db, cfg) {
  const today = jmToday();
  const user = (u) => auth.findUser(db, u);
  const owner = db.prepare("SELECT * FROM users WHERE role = 'owner' ORDER BY id LIMIT 1").get();
  const mgr = user('manager'), buyer = user('buyer'), support = user('support'), keisha = user('keisha'), andre = user('andre'), tanisha = user('tanisha');

  // the shelf counts were put back after the sales history: start each counted item's history
  // with one opening count, and keep the history's changes without misleading running totals
  db.exec('UPDATE stock_moves SET qty_after = NULL');
  const opening = iso(at(addDays(today, -31), 8.5));
  for (const p of db.prepare('SELECT id, qty FROM products WHERE counted = 1').all()) {
    db.prepare("INSERT INTO stock_moves (at, product_id, change, kind, reason, note, ref, user_name, qty_after) VALUES (?, ?, 0, 'counted', '', 'Opening count (demo)', '', 'Owner', NULL)").run(opening, p.id);
  }

  // ---- returns: one back on the shelf, one damaged, one waiting for the manager
  const sales = db.prepare("SELECT * FROM orders WHERE channel = 'store' AND status = 'collected' ORDER BY paid_at").all();
  const r1 = returns.create(db, cfg, { orderId: sales[3].id, lines: [{ line: 0, qty: 1, restock: true }], reason: 'Bought the wrong grade (demo)', method: sales[3].payment_method, user: 'Manager (demo)', canProcess: true });
  const r2 = returns.create(db, cfg, { orderId: sales[9].id, lines: [{ line: 0, qty: 1, restock: false }], reason: 'Pages missing in the middle (demo)', method: 'Cash', user: 'Manager (demo)', canProcess: true });
  const recentSale = sales[sales.length - 2];
  const r3 = returns.create(db, cfg, { orderId: recentSale.id, lines: [{ line: 0, qty: 1, restock: true }], reason: 'School list changed (demo)', method: recentSale.payment_method, user: 'Keisha (demo)', canProcess: false });
  for (const [r, sale, days] of [[r1, sales[3], 2], [r2, sales[9], 1], [r3, recentSale, 0]]) {
    const t = Math.min(Date.now() - 30 * 60000, Date.parse(sale.paid_at) + days * 24 * H + 2 * H);
    db.prepare('UPDATE returns SET requested_at = ?, decided_at = CASE WHEN decided_at IS NULL THEN NULL ELSE ? END WHERE id = ?').run(iso(t), iso(t), r.id);
    db.prepare("UPDATE stock_moves SET at = ? WHERE ref = ?").run(iso(t), `Return ${r.number}`);
  }

  // ---- suppliers (clearly demo names) and who usually supplies what
  const sup = {};
  for (const [k, name, contact] of [['text', 'Demo supplier: school textbooks', 'Sales desk (demo)'], ['lit', 'Demo supplier: literature and readers', ''], ['stat', 'Demo supplier: stationery and art', 'Orders (demo)']]) {
    sup[k] = purchasing.saveSupplier(db, null, { name, contact, phone: '', email: '', address: '', notes: 'Demo record. [Owner to fill in: the shop’s real suppliers, contacts and terms]' }, 'Buyer (demo)');
  }
  db.prepare("UPDATE products SET supplier_id = ? WHERE category IN ('School Textbooks','Workbooks','Dictionaries & Atlases')").run(sup.text);
  db.prepare("UPDATE products SET supplier_id = ? WHERE category IN ('Literature & Set Texts','Storybooks & Reading')").run(sup.lit);
  db.prepare("UPDATE products SET supplier_id = ? WHERE category IN ('Stationery','Art & Craft Supplies','Office Supplies')").run(sup.stat);
  // demo costs: 70% of the sample price (not the shop's real costs)
  db.exec('UPDATE products SET cost_cents = CAST(price_cents * 0.7 AS INTEGER) WHERE sample = 1 AND price_cents > 0');
  // a reorder level and quantity on a few items, so Reorder has something to show
  db.exec("UPDATE products SET reorder_point = 4, reorder_qty = 10 WHERE counted = 1 AND price_cents > 0 AND rowid % 9 = 0");

  // ---- purchase orders at every stage
  const pickItems = (supplier, n, offset = 0) => db.prepare('SELECT * FROM products WHERE supplier_id = ? AND counted = 1 AND price_cents > 0 ORDER BY name LIMIT ? OFFSET ?').all(supplier, n, offset);
  const linesFrom = (items, qty) => items.map((p, i) => ({ productId: p.id, name: p.name, qty: qty[i % qty.length], cost: p.cost_cents || 0 }));
  const back = (poId, fields) => { const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', '); db.prepare(`UPDATE purchase_orders SET ${sets} WHERE id = ?`).run(...Object.values(fields), poId); };
  // 1. received last month, with its invoice paid
  const p1 = purchasing.savePo(db, null, { supplierId: sup.text, lines: linesFrom(pickItems(sup.text, 3), [10, 6, 8]), expectedOn: addDays(today, -24), note: '' }, 'Buyer (demo)');
  purchasing.transition(db, p1, 'submit', buyer); purchasing.transition(db, p1, 'approve', owner); purchasing.transition(db, p1, 'sent', buyer);
  stock.receive(db, { poId: p1, lines: purchasing.linesOf(db, p1).map((l) => ({ productId: l.product_id, qty: l.qty, poLineId: l.id })), note: 'Delivery note 1001 (demo)', user: 'Tanisha (demo)' });
  back(p1, { created_at: iso(at(addDays(today, -30), 10)), submitted_at: iso(at(addDays(today, -30), 10.2)), approved_at: iso(at(addDays(today, -30), 14)), sent_at: iso(at(addDays(today, -29), 9)), received_at: iso(at(addDays(today, -23), 11)) });
  db.prepare("UPDATE stock_moves SET at = ? WHERE ref = ? AND kind = 'received'").run(iso(at(addDays(today, -23), 11)), `PO ${purchasing.getPo(db, p1).number}`);
  const p1Total = purchasing.totalOf(purchasing.linesOf(db, p1));
  // 2. part received
  const p2 = purchasing.savePo(db, null, { supplierId: sup.lit, lines: linesFrom(pickItems(sup.lit, 2), [12, 8]), expectedOn: addDays(today, -3), note: 'Second line to follow (demo)' }, 'Buyer (demo)');
  purchasing.transition(db, p2, 'submit', buyer); purchasing.transition(db, p2, 'approve', mgr); purchasing.transition(db, p2, 'sent', buyer);
  const l2 = purchasing.linesOf(db, p2)[0];
  stock.receive(db, { poId: p2, lines: [{ productId: l2.product_id, qty: l2.qty, poLineId: l2.id }], note: '', user: 'Tanisha (demo)' });
  back(p2, { created_at: iso(at(addDays(today, -9), 10)), submitted_at: iso(at(addDays(today, -9), 10.5)), approved_at: iso(at(addDays(today, -9), 15)), sent_at: iso(at(addDays(today, -8), 9)) });
  // 3. ordered, arriving soon
  const p3 = purchasing.savePo(db, null, { supplierId: sup.stat, lines: linesFrom(pickItems(sup.stat, 3), [24, 12, 30]), expectedOn: addDays(today, 3), note: '' }, 'Buyer (demo)');
  purchasing.transition(db, p3, 'submit', buyer); purchasing.transition(db, p3, 'approve', mgr); purchasing.transition(db, p3, 'sent', buyer);
  back(p3, { created_at: iso(at(addDays(today, -4), 11)), submitted_at: iso(at(addDays(today, -4), 11.2)), approved_at: iso(at(addDays(today, -3), 9)), sent_at: iso(at(addDays(today, -3), 10)) });
  // 4. waiting for approval
  const p4 = purchasing.savePo(db, null, { supplierId: sup.text, lines: linesFrom(pickItems(sup.text, 2, 5), [10, 15]), expectedOn: '', note: 'For the new term (demo)' }, 'Buyer (demo)');
  purchasing.transition(db, p4, 'submit', buyer);
  back(p4, { created_at: iso(Date.now() - 26 * H), submitted_at: iso(Date.now() - 25 * H) });
  // 5. sent back for changes
  const p5 = purchasing.savePo(db, null, { supplierId: sup.lit, lines: linesFrom(pickItems(sup.lit, 1, 3), [40]), expectedOn: '', note: '' }, 'Buyer (demo)');
  purchasing.transition(db, p5, 'submit', buyer); purchasing.transition(db, p5, 'decline', mgr, '40 is more than a term sells. Try 15. (demo)');
  back(p5, { created_at: iso(Date.now() - 50 * H) });

  // ---- supplier invoices: one paid, one due soon, one overdue
  const inv = (supplierId, poId, ref, issued, due, amount, paidOn) => {
    const id = finance.addInvoice(db, { supplierId, poId, ref, issued, due, amount, note: 'Demo invoice' }, 'Accounts (demo)');
    if (paidOn) finance.payInvoice(db, id, { paidOn, method: 'Bank transfer' }, 'Accounts (demo)');
  };
  inv(sup.text, p1, 'INV-DEMO-1001', addDays(today, -23), addDays(today, -9), p1Total || 500000, addDays(today, -10));
  inv(sup.lit, p2, 'INV-DEMO-2001', addDays(today, -7), addDays(today, 5), purchasing.totalOf(purchasing.linesOf(db, p2)) || 300000, null);
  inv(sup.stat, null, 'INV-DEMO-3001', addDays(today, -40), addDays(today, -6), 1850000, null);

  // ---- expenses (sample amounts, marked demo)
  const exp = [
    [-27, 'Electricity', 'Electricity bill (demo)', 3850000, 'Bank transfer', 'Power company'],
    [-25, 'Internet and phone', 'Internet and phone (demo)', 1200000, 'Bank transfer', ''],
    [-18, 'Transport', 'Taxi for a supplier pickup (demo)', 250000, 'Cash', ''],
    [-12, 'Packaging', 'Paper bags and tape (demo)', 480000, 'Cash', ''],
    [-6, 'Repairs', 'Shelf bracket repair (demo)', 650000, 'Cash', ''],
    [-2, 'Bank and card fees', 'Card machine fees (demo)', 310000, 'Bank transfer', ''],
  ];
  for (const [d, category, description, amount, method, paidTo] of exp) {
    finance.saveExpense(db, null, { spentOn: addDays(today, d), category, description, amount, method, paidTo, ref: '' }, 'Accounts (demo)');
  }

  // ---- cash-ups for the last few days (one day short), float is a sample
  for (let d = 5; d >= 1; d--) {
    const day = addDays(today, -d);
    const c = finance.cashFor(db, day);
    const float = 500000;
    finance.saveCashup(db, { day, floatCents: float, countedCents: float + c.net - (d === 3 ? 50000 : 0), note: d === 3 ? 'Short J$500, not found yet (demo)' : '' }, 'Manager (demo)');
    db.prepare('UPDATE cash_ups SET at = ? WHERE day = ?').run(iso(at(day, 17.5)), day);
  }

  // ---- one card payout for the oldest card payments
  const card = finance.unmatchedCard(db).filter((o) => o.paid_at < jmDayStartIso(addDays(today, -14)));
  if (card.length) {
    const covered = card.reduce((a, o) => a + o.total_cents, 0);
    finance.addPayout(db, { receivedOn: addDays(today, -12), amount: covered - Math.round(covered * 0.035), reference: 'PAYOUT-DEMO-1', note: 'Demo payout', orderIds: card.map((o) => o.id) }, 'Accounts (demo)');
  }

  // ---- inquiries
  const someone = (i) => db.prepare('SELECT id FROM customers ORDER BY id LIMIT 1 OFFSET ?').get(i);
  const mk = (data, ago, by) => { const id = cases.create(db, data, by); db.prepare('UPDATE cases SET created_at = ?, updated_at = ? WHERE id = ?').run(iso(Date.now() - ago * H), iso(Date.now() - ago * H), id); db.prepare('UPDATE case_notes SET at = ? WHERE case_id = ?').run(iso(Date.now() - ago * H), id); return id; };
  mk({ kind: 'request', subject: 'Grade 5 science workbook, two copies (demo)', details: 'Customer called. Wants two copies before the new term. (demo)', customerId: someone(2).id, orderId: null, assignedTo: null }, 5, 'Keisha (demo)');
  const c2 = mk({ kind: 'complaint', subject: 'Online order bagged with the wrong edition (demo)', details: 'Says the bag had the second edition, not the third. (demo)', customerId: someone(4).id, orderId: null, assignedTo: support.id }, 20, 'Support (demo)');
  cases.addNote(db, c2, 'Checked the shelf: third edition is in stock. Asked the customer to bring the book in. (demo)', 'Support (demo)');
  const c3 = mk({ kind: 'inquiry', subject: 'Do you laminate school projects? (demo)', details: 'Asked on WhatsApp. (demo)', customerId: someone(6).id, orderId: null, assignedTo: support.id }, 30, 'Support (demo)');
  cases.update(db, c3, { status: 'waiting' }, 'Support (demo)');
  const c4 = mk({ kind: 'request', subject: 'CSEC English A past papers (demo)', details: '', customerId: someone(8).id, orderId: null, assignedTo: support.id }, 120, 'Support (demo)');
  cases.update(db, c4, { status: 'resolved', resolution: 'In stock again; customer collected on Saturday. (demo)' }, 'Support (demo)');

  // ---- stock adjustments this month
  const any = db.prepare('SELECT id FROM products WHERE counted = 1 AND qty >= 3 ORDER BY name LIMIT 4').all();
  if (any.length >= 3) {
    stock.adjust(db, { productId: any[0].id, change: -1, reason: 'damaged', note: 'Cover torn when unpacking (demo)', user: 'Tanisha (demo)' });
    stock.adjust(db, { productId: any[1].id, change: -1, reason: 'missing', note: 'Not on the shelf at the count (demo)', user: 'Tanisha (demo)' });
    stock.adjust(db, { productId: any[2].id, change: 1, reason: 'found', note: 'Was in the back room (demo)', user: 'Tanisha (demo)' });
  }

  // ---- this week's schedule (next week left empty for HR to plan), and time off
  const week = staffLib.weekDays(today);
  const plan = [[keisha, '08:30', '17:00', [0, 1, 2, 3, 4, 5]], [andre, '09:00', '17:30', [0, 1, 2, 4, 5]], [tanisha, '08:00', '16:30', [0, 1, 3, 4]], [mgr, '08:30', '17:30', [0, 1, 2, 3, 4]], [buyer, '09:00', '13:00', [1, 3]], [support, '10:00', '18:00', [0, 2, 4, 5]]];
  for (const [u, s, e, days] of plan) for (const i of days) people.saveSlot(db, null, { userId: u.id, day: week[i], start: s, end: e, note: '' }, 'HR (demo)');
  people.requestLeave(db, andre, { kind: 'vacation', from_day: addDays(today, 18), to_day: addDays(today, 22), note: 'Family trip (demo)' });
  people.requestLeave(db, tanisha, { kind: 'personal', from_day: addDays(today, 9), to_day: addDays(today, 10), note: '' });
  people.decideLeave(db, people.listLeave(db, { status: 'pending' }).find((l) => l.user_id === tanisha.id).id, true, '', 'HR (demo)');
  // contact details for most of the team (fictional 876-555 numbers)
  [[keisha, '18765550201'], [andre, '18765550202'], [mgr, '18765550204'], [buyer, '18765550205'], [support, '18765550206']].forEach(([u, ph]) => db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(ph, u.id));
  db.prepare('UPDATE users SET can_return = 1 WHERE id = ?').run(support.id);
  console.log('Added demo suppliers, purchase orders, invoices, expenses, cash-ups, a payout, returns, inquiries, a schedule and time off.');
}

module.exports = { storeSales, everythingElse };
