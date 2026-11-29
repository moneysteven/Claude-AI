// Counter sales (the cashier's checkout). A sale is stored as an order with channel 'store',
// already paid and handed over, so money reports and receipts cover both kinds of sale.
// Prices always come from the database; the browser only sends item ids and quantities.
const crypto = require('node:crypto');
const { tx: rawTx, logEvent } = require('./db');
const bus = require('./bus');
const { now, money, newPickupCode, randomToken, clean } = require('./util');
const stock = require('./stock');
const customers = require('./customers');

class SaleError extends Error {}
const tx = (db, fn) => { const r = rawTx(db, fn); setImmediate(() => bus.emit('orders')); return r; };

// [{id, qty}] -> priced lines (throws SaleError)
function priceCart(db, lines) {
  const merged = new Map();
  for (const l of lines || []) {
    const id = String(l.id || '');
    const qty = Number(l.qty);
    if (!id) continue;
    if (!Number.isInteger(qty) || qty < 1 || qty > 999) throw new SaleError('Quantities are whole numbers from 1 to 999.');
    merged.set(id, (merged.get(id) || 0) + qty);
  }
  if (!merged.size) throw new SaleError('The cart is empty. Scan or search for an item first.');
  const items = [];
  for (const [id, qty] of merged) {
    const p = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!p) throw new SaleError('One of the items no longer exists. Remove it and scan it again.');
    if (p.price_cents <= 0) throw new SaleError(`${p.name} has no price yet. Ask the owner to set it in Products & prices.`);
    items.push({ product: p, qty, unit: p.price_cents, line: p.price_cents * qty });
  }
  return { items, total: items.reduce((a, i) => a + i.line, 0) };
}

function createSale(db, cfg, { lines, method, tenderedCents = null, customerId = null, user }) {
  if (!cfg.storePaymentMethods.includes(method)) throw new SaleError('Choose how the customer paid.');
  return tx(db, () => {
    const { items, total } = priceCart(db, lines);
    const cash = /^cash$/i.test(method);
    let tendered = null;
    if (cash && tenderedCents != null) {
      if (!Number.isInteger(tenderedCents) || tenderedCents < total) throw new SaleError(`The cash given must be at least ${money(total, cfg.currency)}.`);
      tendered = tenderedCents;
    }
    let cust = null;
    if (customerId) { cust = customers.get(db, customerId); if (!cust) throw new SaleError('That customer record no longer exists.'); }
    const id = crypto.randomUUID();
    const number = (db.prepare('SELECT MAX(number) AS n FROM orders').get().n || 1000) + 1;
    let code = newPickupCode();
    while (db.prepare('SELECT 1 FROM orders WHERE code = ?').get(code)) code = newPickupCode();
    const t = now();
    db.prepare(`INSERT INTO orders (id, number, code, token, status, customer_name, customer_phone, customer_email, total_cents, currency, provider, provider_ref,
        stock_reserved, created_at, paid_at, ready_at, ready_by, collected_at, collected_by, channel, payment_method, customer_id, tendered_cents)
      VALUES (?, ?, ?, ?, 'collected', ?, ?, ?, ?, ?, 'store', '', 0, ?, ?, ?, ?, ?, ?, 'store', ?, ?, ?)`)
      .run(id, number, code, randomToken(), cust ? cust.name : 'Walk-in customer', cust ? cust.phone : '', cust ? cust.email : '', total, cfg.currency,
        t, t, t, user, t, user, method, cust ? cust.id : null, tendered);
    const ins = db.prepare('INSERT INTO order_items (order_id, product_id, name, category, level, unit_cents, qty, line_cents) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    const short = [];
    for (const i of items) {
      ins.run(id, i.product.id, i.product.name, i.product.category, i.product.level, i.unit, i.qty, i.line);
      const m = stock.move(db, { productId: i.product.id, change: -i.qty, kind: 'sold', ref: `#${number}`, user });
      if (m.short) {
        // sold more than the count said: the count is wrong, so ask for a recount
        db.prepare('UPDATE products SET counted = 0 WHERE id = ?').run(i.product.id);
        short.push(i.product.name);
      }
    }
    logEvent(db, { type: 'sale.store', orderId: id, user, detail: `#${number}, ${money(total, cfg.currency)} ${method.toLowerCase()}${cust ? `, ${cust.name}` : ''}` });
    if (short.length) logEvent(db, { type: 'stock.recount', orderId: id, user, detail: `Sold more than the count showed: ${short.join(', ')}. Count these again.` });
    return { id, number, total, change: tendered != null ? tendered - total : null, short };
  });
}

// the cashier's own sales today (newest first)
const mineToday = (db, user, sinceIso) => db.prepare("SELECT * FROM orders WHERE channel = 'store' AND collected_by = ? AND paid_at >= ? ORDER BY paid_at DESC").all(user, sinceIso);
function todayTotals(db, sinceIso) {
  return db.prepare(`SELECT payment_method AS method, COUNT(*) AS n, COALESCE(SUM(total_cents), 0) AS cents FROM orders
    WHERE channel = 'store' AND status IN ('collected','ready','paid') AND paid_at >= ? GROUP BY payment_method`).all(sinceIso);
}

module.exports = { SaleError, priceCart, createSale, mineToday, todayTotals, clean };
