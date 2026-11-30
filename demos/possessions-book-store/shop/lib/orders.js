// Orders: checkout -> payment -> ready -> collected.
//
// Rules that keep money and stock right:
// - prices and totals are always taken from the database, never from the browser
// - stock is held (taken off the shelf count) the moment an order is created, and
//   given back if the customer doesn't pay within RESERVATION_MINUTES
// - "paid" can arrive more than once (redirect + webhook); only the first one counts
// - goods are handed over only when the secret pickup code matches
const crypto = require('node:crypto');
const { tx: rawTx, logEvent, logMove } = require('./db');
const bus = require('./bus');
// every change to orders is announced to the live staff screens (after it is saved)
function tx(db, fn) { const r = rawTx(db, fn); setImmediate(() => bus.emit('orders')); return r; }
const { now, newPickupCode, normalizeCode, randomToken, jmToday, jmDayStartIso, money } = require('./util');
const { getProduct } = require('./catalog');
const customers = require('./customers');

class OrderError extends Error {
  constructor(message, details) { super(message); this.details = details; }
}

const OPEN = ['paid', 'ready'];
const REVENUE = ['paid', 'ready', 'collected'];

const getOrder = (db, id) => db.prepare('SELECT * FROM orders WHERE id = ?').get(String(id));
const getItems = (db, id) => db.prepare(`SELECT i.*, COALESCE(p.image, '') AS image, COALESCE(p.image_match, 'none') AS image_match, COALESCE(p.subject, '') AS subject
  FROM order_items i LEFT JOIN products p ON p.id = i.product_id WHERE i.order_id = ? ORDER BY i.rowid`).all(String(id));
const findByCode = (db, code) => {
  const c = normalizeCode(code);
  return c ? db.prepare('SELECT * FROM orders WHERE code = ?').get(c) : undefined;
};
const findByNumber = (db, n) => db.prepare('SELECT * FROM orders WHERE number = ?').get(Number(n));

// Turns [{id, qty}] from the browser into priced lines. Throws OrderError on anything wrong.
function priceLines(db, lines, cfg) {
  const merged = new Map();
  for (const l of lines || []) {
    const id = String(l.id || '');
    const qty = Number(l.qty);
    if (!id) continue;
    if (!Number.isInteger(qty) || qty < 1 || qty > cfg.maxQtyPerItem) throw new OrderError(`Quantities must be between 1 and ${cfg.maxQtyPerItem}.`);
    merged.set(id, (merged.get(id) || 0) + qty);
  }
  if (!merged.size) throw new OrderError('Your order is empty.');
  if (merged.size > 60) throw new OrderError('That is too many different items for one online order.');
  const items = [];
  const problems = [];
  for (const [id, qty] of merged) {
    const p = getProduct(db, id);
    if (!p || !p.active) { problems.push({ id, reason: 'not available' }); continue; }
    if (p.price_cents <= 0) { problems.push({ id, name: p.name, reason: 'not priced yet' }); continue; }
    if (p.counted !== 1) { problems.push({ id, name: p.name, reason: 'not available online yet (ask in store)' }); continue; }
    if (qty > p.qty) { problems.push({ id, name: p.name, reason: p.qty > 0 ? `only ${p.qty} left` : 'out of stock', available: p.qty }); }
    items.push({ product: p, qty, unit: p.price_cents, line: p.price_cents * qty });
  }
  if (problems.length) throw new OrderError('Some items are not available in that quantity.', problems);
  const total = items.reduce((s, i) => s + i.line, 0);
  return { items, total };
}

function createOrder(db, cfg, { lines, customer }) {
  return tx(db, () => {
    const { items, total } = priceLines(db, lines, cfg);
    // hold the stock
    for (const i of items) {
      const r = db.prepare('UPDATE products SET qty = qty - ?, updated_at = ? WHERE id = ? AND qty >= ?').run(i.qty, now(), i.product.id, i.qty);
      if (r.changes !== 1) throw new OrderError('Some items are not available in that quantity.', [{ id: i.product.id, name: i.product.name, reason: 'just sold out' }]);
    }
    const holdRef = `#${(db.prepare('SELECT MAX(number) AS n FROM orders').get().n || 1000) + 1}`;
    for (const i of items) logMove(db, i.product.id, -i.qty, 'online', { ref: holdRef });
    const id = crypto.randomUUID();
    const number = (db.prepare('SELECT MAX(number) AS n FROM orders').get().n || 1000) + 1;
    let code = newPickupCode();
    while (db.prepare('SELECT 1 FROM orders WHERE code = ?').get(code)) code = newPickupCode();
    db.prepare(`INSERT INTO orders (id, number, code, token, status, customer_name, customer_phone, customer_email, total_cents, currency, provider, stock_reserved, created_at)
      VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, 1, ?)`)
      .run(id, number, code, randomToken(), customer.name, customer.phone, customer.email || '', total, cfg.currency, cfg.paymentProvider, now());
    const ins = db.prepare('INSERT INTO order_items (order_id, product_id, name, category, level, unit_cents, qty, line_cents) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const i of items) ins.run(id, i.product.id, i.product.name, i.product.category, i.product.level, i.unit, i.qty, i.line);
    if (customer.phone) db.prepare('UPDATE orders SET customer_id = ? WHERE id = ?').run(customers.upsert(db, customer), id);
    logEvent(db, { type: 'order.created', orderId: id, user: customer.name, detail: `#${number}, ${money(total, cfg.currency)}` });
    return getOrder(db, id);
  });
}

function restock(db, orderId) {
  const o = getOrder(db, orderId);
  for (const i of getItems(db, orderId)) {
    db.prepare('UPDATE products SET qty = qty + ?, updated_at = ? WHERE id = ?').run(i.qty, now(), i.product_id);
    logMove(db, i.product_id, i.qty, 'online-back', { ref: o ? `#${o.number}` : '' });
  }
}

// Unpaid orders older than the hold time give their stock back.
function expireStale(db, cfg) {
  const cutoff = new Date(Date.now() - cfg.reservationMinutes * 60000).toISOString();
  const stale = db.prepare("SELECT id, number FROM orders WHERE status = 'pending' AND created_at < ?").all(cutoff);
  for (const o of stale) {
    tx(db, () => {
      const cur = getOrder(db, o.id);
      if (cur.status !== 'pending') return;
      if (cur.stock_reserved) restock(db, o.id);
      db.prepare("UPDATE orders SET status = 'expired', stock_reserved = 0, closed_at = ? WHERE id = ?").run(now(), o.id);
      logEvent(db, { type: 'order.expired', orderId: o.id, detail: `#${o.number} not paid within ${cfg.reservationMinutes} min` });
    });
  }
  return stale.length;
}

// Customer gave up / payment failed.
function cancelUnpaid(db, orderId, { user = '', reason = 'Payment cancelled' } = {}) {
  return tx(db, () => {
    const o = getOrder(db, orderId);
    if (!o || o.status !== 'pending') return o;
    if (o.stock_reserved) restock(db, orderId);
    db.prepare("UPDATE orders SET status = 'cancelled', stock_reserved = 0, closed_at = ?, closed_by = ? WHERE id = ?").run(now(), user, orderId);
    logEvent(db, { type: 'order.cancelled', orderId, user, detail: `#${o.number}: ${reason}` });
    return getOrder(db, orderId);
  });
}

// Money received. Safe to call any number of times. Returns { order, first }.
function markPaid(db, orderId, { providerRef = '', amountCents = null, source = '' } = {}) {
  return tx(db, () => {
    const o = getOrder(db, orderId);
    if (!o) throw new OrderError('Unknown order');
    if (['paid', 'ready', 'collected', 'refunded'].includes(o.status)) return { order: o, first: false };
    let attention = '';
    if (amountCents !== null && amountCents !== o.total_cents) {
      attention = `Amount received (${money(amountCents, o.currency)}) does not match the order total (${money(o.total_cents, o.currency)}). Check the payment before handing over.`;
    }
    let reserved = o.stock_reserved;
    if (!reserved) {
      // paid after the hold ran out: take the stock again if it's still there
      const items = getItems(db, orderId);
      const short = items.filter((i) => { const p = getProduct(db, i.product_id); return !p || p.qty < i.qty; });
      if (short.length) {
        attention = [attention, `Paid after the order expired. Not enough stock now for: ${short.map((i) => i.name).join(', ')}. Contact the customer.`].filter(Boolean).join(' ');
      } else {
        for (const i of items) { db.prepare('UPDATE products SET qty = qty - ?, updated_at = ? WHERE id = ?').run(i.qty, now(), i.product_id); logMove(db, i.product_id, -i.qty, 'online', { ref: `#${o.number}` }); }
        reserved = 1;
      }
    }
    db.prepare("UPDATE orders SET status = 'paid', paid_at = ?, provider_ref = ?, stock_reserved = ?, attention = ?, closed_at = NULL WHERE id = ?")
      .run(now(), String(providerRef).slice(0, 120), reserved, attention, orderId);
    logEvent(db, { type: 'order.paid', orderId, detail: `#${o.number}, ${money(o.total_cents, o.currency)} via ${source || o.provider}${providerRef ? `, ref ${providerRef}` : ''}` });
    return { order: getOrder(db, orderId), first: true };
  });
}

// Someone has started bagging it: the order moves from New to Preparing (status stays 'paid').
function startPreparing(db, orderId, user) {
  return tx(db, () => {
    const o = getOrder(db, orderId);
    if (!o) throw new OrderError('Unknown order');
    if (o.status !== 'paid') throw new OrderError(o.status === 'ready' ? 'This order is already ready for pickup.' : `This order is ${o.status}, so it can't be prepared.`);
    if (o.preparing_at) return o;
    db.prepare('UPDATE orders SET preparing_at = ?, preparing_by = ? WHERE id = ?').run(now(), user, orderId);
    logEvent(db, { type: 'order.preparing', orderId, user, detail: `#${o.number}` });
    return getOrder(db, orderId);
  });
}

function markReady(db, orderId, user) {
  return tx(db, () => {
    const o = getOrder(db, orderId);
    if (!o) throw new OrderError('Unknown order');
    if (o.status !== 'paid') throw new OrderError(o.status === 'ready' ? 'This order is already marked ready.' : `This order is ${o.status}, so it can't be marked ready.`);
    db.prepare("UPDATE orders SET status = 'ready', ready_at = ?, ready_by = ? WHERE id = ?").run(now(), user, orderId);
    logEvent(db, { type: 'order.ready', orderId, user, detail: `#${o.number}` });
    return getOrder(db, orderId);
  });
}

// Hand-over at the counter: only with the right pickup code, and never while an
// order is flagged for the owner to check (wrong amount, stock problem).
function collect(db, orderId, code, user) {
  // a wrong code is refused and kept in the history (outside the transaction, so it isn't rolled back)
  const pre = getOrder(db, orderId);
  if (pre && OPEN.includes(pre.status) && !pre.attention && normalizeCode(code) !== pre.code) {
    logEvent(db, { type: 'pickup.wrong_code', orderId, user, detail: `#${pre.number} code entered: ${String(code).slice(0, 12)}` });
    throw new OrderError("That pickup code doesn't match this order. Ask the customer to show the code from their receipt.");
  }
  return tx(db, () => {
    const o = getOrder(db, orderId);
    if (!o) throw new OrderError('Unknown order');
    if (o.status === 'collected') throw new OrderError(`Already collected${o.collected_by ? ` (handed over by ${o.collected_by}, ${o.collected_at.slice(0, 10)})` : ''}. Do not hand over again.`);
    if (!OPEN.includes(o.status)) throw new OrderError(`This order is ${o.status}. Do not hand over these goods.`);
    if (o.attention) throw new OrderError('This order is flagged for the owner to check. Do not hand over until the owner clears it.');
    if (normalizeCode(code) !== o.code) throw new OrderError("That pickup code doesn't match this order. Ask the customer to show the code from their receipt.");
    db.prepare("UPDATE orders SET status = 'collected', collected_at = ?, collected_by = ?, stock_reserved = 0 WHERE id = ?").run(now(), user, orderId);
    logEvent(db, { type: 'order.collected', orderId, user, detail: `#${o.number}` });
    return getOrder(db, orderId);
  });
}

// Owner only: hand over without the code (customer lost it), after checking ID. Reason is logged.
function ownerHandover(db, orderId, user, note) {
  note = String(note || '').trim().slice(0, 300);
  if (note.length < 5) throw new OrderError('Write how you checked who the customer is (for example: "Checked ID, name matches").');
  return tx(db, () => {
    const o = getOrder(db, orderId);
    if (!o) throw new OrderError('Unknown order');
    if (o.status === 'collected') throw new OrderError('Already collected. Do not hand over again.');
    if (!OPEN.includes(o.status)) throw new OrderError(`This order is ${o.status}. Do not hand over these goods.`);
    if (o.attention) throw new OrderError('Clear the warning on this order first.');
    db.prepare("UPDATE orders SET status = 'collected', collected_at = ?, collected_by = ?, stock_reserved = 0, note = ? WHERE id = ?").run(now(), user, note, orderId);
    logEvent(db, { type: 'order.collected', orderId, user, detail: `#${o.number} without code (owner): ${note}` });
    return getOrder(db, orderId);
  });
}

// Owner only: the problem on a flagged order has been sorted out.
function clearAttention(db, orderId, user, note) {
  note = String(note || '').trim().slice(0, 300);
  if (note.length < 3) throw new OrderError('Write what you checked or fixed.');
  return tx(db, () => {
    const o = getOrder(db, orderId);
    if (!o) throw new OrderError('Unknown order');
    if (!o.attention) return o;
    let reserved = o.stock_reserved;
    if (!reserved && OPEN.includes(o.status)) {
      // stock was short when this was paid: take it now if it's there, otherwise keep the flag
      const items = getItems(db, orderId);
      const short = items.filter((i) => { const p = getProduct(db, i.product_id); return !p || p.qty < i.qty; });
      if (short.length) throw new OrderError(`Still not enough stock for: ${short.map((i) => i.name).join(', ')}. Update the stock count first, or refund the order.`);
      for (const i of items) { db.prepare('UPDATE products SET qty = qty - ?, updated_at = ? WHERE id = ?').run(i.qty, now(), i.product_id); logMove(db, i.product_id, -i.qty, 'online', { ref: `#${o.number}`, user }); }
      reserved = 1;
    }
    db.prepare("UPDATE orders SET attention = '', stock_reserved = ?, note = ? WHERE id = ?").run(reserved, note, orderId);
    logEvent(db, { type: 'order.cleared', orderId, user, detail: `#${o.number}: ${note}` });
    return getOrder(db, orderId);
  });
}

// Units of each product taken off the online count but still physically on the shelf
// (orders not yet bagged). Used so a shelf count doesn't double-count or lose them.
function heldOnShelf(db) {
  const rows = db.prepare(`SELECT i.product_id, SUM(i.qty) AS qty FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.status IN ('pending', 'paid') AND o.stock_reserved = 1 GROUP BY i.product_id`).all();
  return new Map(rows.map((r) => [r.product_id, r.qty]));
}

// Everything the staff board shows, oldest first so nobody waits longest.
function board(db) {
  const withItems = (list) => list.map((o) => ({ ...o, items: getItems(db, o.id) }));
  const todayStartIso = jmDayStartIso(jmToday());
  const toPrepare = withItems(db.prepare("SELECT * FROM orders WHERE status = 'paid' ORDER BY paid_at").all());
  return {
    toPrepare,
    fresh: toPrepare.filter((o) => !o.preparing_at), // New
    preparing: toPrepare.filter((o) => o.preparing_at),
    ready: withItems(db.prepare("SELECT * FROM orders WHERE status = 'ready' ORDER BY ready_at").all()),
    collected: db.prepare("SELECT * FROM orders WHERE status = 'collected' AND channel = 'online' AND collected_at >= ? ORDER BY collected_at DESC").all(todayStartIso),
    awaitingPayment: db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'pending'").get().n,
    pending: db.prepare("SELECT * FROM orders WHERE status = 'pending' ORDER BY created_at").all(),
  };
}

// Owner only. Record that the money was refunded (the refund itself is done in the payment provider).
function markRefunded(db, orderId, user, note) {
  return tx(db, () => {
    const o = getOrder(db, orderId);
    if (!o) throw new OrderError('Unknown order');
    if (!OPEN.includes(o.status)) throw new OrderError(`Only paid orders that haven't been collected can be refunded here (this one is ${o.status}).`);
    if (o.stock_reserved) restock(db, orderId);
    db.prepare("UPDATE orders SET status = 'refunded', stock_reserved = 0, closed_at = ?, closed_by = ?, note = ? WHERE id = ?").run(now(), user, String(note || '').slice(0, 300), orderId);
    logEvent(db, { type: 'order.refunded', orderId, user, detail: `#${o.number}, ${money(o.total_cents, o.currency)}${note ? `: ${note}` : ''}` });
    return getOrder(db, orderId);
  });
}

function listOrders(db, { statuses, q, from, to, limit = 200 } = {}) {
  const where = [];
  const args = [];
  if (statuses && statuses.length) { where.push(`status IN (${statuses.map(() => '?').join(',')})`); args.push(...statuses); }
  if (from) { where.push('created_at >= ?'); args.push(from); }
  if (to) { where.push('created_at < ?'); args.push(to); }
  if (q) {
    const like = `%${String(q).trim()}%`;
    const code = normalizeCode(q);
    where.push('(customer_name LIKE ? OR customer_phone LIKE ? OR customer_email LIKE ? OR CAST(number AS TEXT) = ? OR code = ?)');
    args.push(like, `%${String(q).replace(/\D/g, '') || '~'}%`, like, String(q).replace(/^#/, '').trim(), code || '~');
  }
  const sql = `SELECT * FROM orders ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT ${Math.min(Number(limit) || 200, 5000)}`;
  return db.prepare(sql).all(...args);
}

const eventsFor = (db, orderId) => db.prepare('SELECT * FROM events WHERE order_id = ? ORDER BY id').all(orderId);

module.exports = {
  OrderError, OPEN, REVENUE, getOrder, getItems, findByCode, findByNumber, priceLines, createOrder, expireStale,
  cancelUnpaid, markPaid, startPreparing, markReady, collect, ownerHandover, clearAttention, markRefunded, listOrders, eventsFor, heldOnShelf, board,
};
