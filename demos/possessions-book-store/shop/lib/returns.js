// Returns after a sale (in store or online, once handed over). Staff allowed to refund do it
// straight away; anyone else's return waits for a manager. Items in good condition go back
// on the shelf; damaged ones are recorded but not counted as stock.
const { tx: rawTx, logEvent } = require('./db');
const bus = require('./bus');
const { now, money, clean } = require('./util');
const stock = require('./stock');

class ReturnError extends Error {}
const tx = (db, fn) => { const r = rawTx(db, fn); setImmediate(() => bus.emit('orders')); return r; };
const STATUS = { requested: 'Waiting for approval', done: 'Refunded', declined: 'Declined' };

const get = (db, id) => db.prepare('SELECT r.*, o.number AS order_number, o.channel, o.customer_name, o.customer_id, o.payment_method AS paid_with, o.provider FROM returns r JOIN orders o ON o.id = r.order_id WHERE r.id = ?').get(Number(id));
const itemsOf = (db, id) => db.prepare('SELECT * FROM return_items WHERE return_id = ? ORDER BY line').all(Number(id));

// what can still be returned from an order, line by line
function returnable(db, orderId) {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(String(orderId));
  if (!o) return null;
  const lines = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY rowid').all(o.id);
  const used = db.prepare(`SELECT ri.line, SUM(ri.qty) AS qty FROM return_items ri JOIN returns r ON r.id = ri.return_id
    WHERE r.order_id = ? AND r.status IN ('requested','done') GROUP BY ri.line`).all(o.id);
  const usedBy = new Map(used.map((u) => [u.line, u.qty]));
  return { order: o, lines: lines.map((l, i) => ({ ...l, line: i, returned: usedBy.get(i) || 0, left: l.qty - (usedBy.get(i) || 0) })) };
}

function apply(db, r, user) {
  for (const it of itemsOf(db, r.id)) {
    if (it.restock) stock.move(db, { productId: it.product_id, change: it.qty, kind: 'returned', ref: `Return ${r.number}`, user });
    else db.prepare('INSERT INTO stock_moves (at, product_id, change, kind, reason, note, ref, user_name, qty_after) VALUES (?, ?, 0, ?, ?, ?, ?, ?, (SELECT qty FROM products WHERE id = ?))')
      .run(now(), it.product_id, 'returned-damaged', 'damaged', `${it.qty} returned damaged, not put back on the shelf`, `Return ${r.number}`, user, it.product_id);
  }
}

function create(db, cfg, { orderId, lines, reason, method, user, canProcess }) {
  reason = clean(reason, 300);
  if (reason.length < 3) throw new ReturnError('Write why the customer is returning the items.');
  if (!method) throw new ReturnError('Choose how the money goes back to the customer.');
  return tx(db, () => {
    const info = returnable(db, orderId);
    if (!info) throw new ReturnError('That sale no longer exists.');
    if (info.order.status !== 'collected') throw new ReturnError(info.order.status === 'paid' || info.order.status === 'ready'
      ? 'This online order hasn’t been handed over yet. The owner can refund it from the order instead.'
      : `This order is ${info.order.status}, so nothing can be returned.`);
    const picked = [];
    for (const l of lines || []) {
      const qty = Number(l.qty);
      if (!qty) continue;
      const src = info.lines[Number(l.line)];
      if (!src) throw new ReturnError('One of the lines isn’t on this sale.');
      if (!Number.isInteger(qty) || qty < 0) throw new ReturnError('Quantities are whole numbers.');
      if (qty > src.left) throw new ReturnError(`Only ${src.left} of ${src.name} can still be returned.`);
      picked.push({ ...src, qty, restock: l.restock === false || l.restock === '0' ? 0 : 1 });
    }
    if (!picked.length) throw new ReturnError('Choose at least one item and how many are coming back.');
    const total = picked.reduce((a, p) => a + p.qty * p.unit_cents, 0);
    const number = (db.prepare('SELECT MAX(number) AS n FROM returns').get().n || 0) + 1;
    const status = canProcess ? 'done' : 'requested';
    const t = now();
    const r = db.prepare(`INSERT INTO returns (number, order_id, status, reason, refund_method, total_cents, requested_by, requested_at, decided_by, decided_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(number, info.order.id, status, reason, clean(method, 40), total, user, t, canProcess ? user : null, canProcess ? t : null);
    const id = Number(r.lastInsertRowid);
    const ins = db.prepare('INSERT INTO return_items (return_id, line, product_id, name, qty, unit_cents, restock) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const p of picked) ins.run(id, p.line, p.product_id, p.name, p.qty, p.unit_cents, p.restock);
    const ret = get(db, id);
    if (canProcess) apply(db, ret, user);
    logEvent(db, { type: canProcess ? 'return.done' : 'return.requested', orderId: info.order.id, user, detail: `Return ${number} on #${info.order.number}, ${money(total, cfg.currency)} by ${method}: ${reason}` });
    return ret;
  });
}

function decide(db, cfg, id, approve, note, user) {
  note = clean(note, 300);
  if (!approve && note.length < 3) throw new ReturnError('Write why the return is declined, so the team can tell the customer.');
  return tx(db, () => {
    const r = get(db, id);
    if (!r) throw new ReturnError('That return no longer exists.');
    if (r.status !== 'requested') throw new ReturnError('This return has already been dealt with.');
    if (approve) {
      // the sale might have had other returns since this was asked for
      const info = returnable(db, r.order_id);
      for (const it of itemsOf(db, r.id)) {
        const src = info.lines[it.line];
        if (src.left < 0) throw new ReturnError(`More of ${it.name} would be returned than were sold. Decline this one.`);
      }
    }
    db.prepare('UPDATE returns SET status = ?, decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?').run(approve ? 'done' : 'declined', user, now(), note, r.id);
    if (approve) apply(db, r, user);
    logEvent(db, { type: approve ? 'return.done' : 'return.declined', orderId: r.order_id, user, detail: `Return ${r.number} on #${r.order_number}, ${money(r.total_cents, cfg.currency)}${note ? `: ${note}` : ''}` });
    return get(db, r.id);
  });
}

function list(db, { status = '', limit = 25, offset = 0 } = {}) {
  const where = status ? 'WHERE r.status = ?' : '';
  const args = status ? [status] : [];
  const total = db.prepare(`SELECT COUNT(*) AS n FROM returns r ${where}`).get(...args).n;
  const rows = db.prepare(`SELECT r.*, o.number AS order_number, o.channel, o.customer_name, o.customer_id FROM returns r JOIN orders o ON o.id = r.order_id ${where}
    ORDER BY CASE r.status WHEN 'requested' THEN 0 ELSE 1 END, r.id DESC LIMIT ? OFFSET ?`).all(...args, limit, offset);
  return { total, rows };
}

module.exports = { ReturnError, STATUS, get, itemsOf, returnable, create, decide, list };
