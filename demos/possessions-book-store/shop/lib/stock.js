// Stock: every change to a shelf count is a "move" with who, when and why, so the
// history of any item can be read back (deliveries, sales, returns, damage, counts).
const { tx, logEvent } = require('./db');
const { now, clean, jmDayStartIso } = require('./util');

const REASONS = { damaged: 'Damaged', missing: 'Missing', found: 'Found', correction: 'Count correction', other: 'Other' };
const MOVE_LABEL = {
  received: 'Delivery received', adjusted: 'Adjusted', counted: 'Counted', sold: 'Sold in store', online: 'Sold online',
  returned: 'Returned to shelf', 'returned-damaged': 'Returned damaged', 'online-back': 'Online order released',
};

const getProduct = (db, id) => db.prepare('SELECT * FROM products WHERE id = ?').get(String(id));

// ISBNs and barcodes compared as plain digits (an ISBN-10 may end in X)
const codeOf = (s) => String(s || '').replace(/\([^)]*\)/g, ' ').split(/[,;/]|\s{2,}/)[0].toUpperCase().replace(/[^0-9X]/g, '');

// Record a move and change the count. Call inside a transaction.
function move(db, { productId, change, kind, reason = '', note = '', ref = '', user = '' }) {
  const p = getProduct(db, productId);
  if (!p) throw new Error('That item no longer exists.');
  const after = p.qty + change;
  db.prepare('UPDATE products SET qty = ?, updated_at = ? WHERE id = ?').run(Math.max(0, after), now(), p.id);
  db.prepare('INSERT INTO stock_moves (at, product_id, change, kind, reason, note, ref, user_name, qty_after) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(now(), p.id, change, kind, reason, clean(note, 300), clean(ref, 60), user, Math.max(0, after));
  return { before: p.qty, after: Math.max(0, after), short: after < 0 ? -after : 0, product: p };
}

// ---- find items: by typed words, or by a scanned ISBN or barcode
function findByCode(db, code) {
  const c = codeOf(code);
  if (c.length < 6) return null;
  const rows = db.prepare("SELECT * FROM products WHERE isbn <> '' OR barcode <> ''").all();
  return rows.find((p) => codeOf(p.barcode) === c || codeOf(p.isbn) === c) || null;
}
function search(db, q, { limit = 20, activeOnly = false } = {}) {
  const s = String(q || '').trim();
  if (!s) return [];
  const exact = findByCode(db, s);
  const words = s.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  const where = words.map(() => "(LOWER(name) LIKE ? OR LOWER(author) LIKE ? OR LOWER(subject) LIKE ? OR LOWER(level) LIKE ? OR LOWER(category) LIKE ? OR isbn LIKE ? OR barcode LIKE ?)");
  const args = words.flatMap((w) => { const l = `%${w}%`; return [l, l, l, l, l, l, l]; });
  const rows = db.prepare(`SELECT * FROM products WHERE ${activeOnly ? 'active = 1 AND ' : ''}${where.join(' AND ')}
    ORDER BY (LOWER(name) LIKE ?) DESC, name LIMIT ?`).all(...args, `${words[0]}%`, limit);
  if (exact && !rows.some((r) => r.id === exact.id)) rows.unshift(exact);
  else if (exact) rows.sort((a, b) => (a.id === exact.id ? -1 : b.id === exact.id ? 1 : 0));
  return rows;
}

// ---- deliveries in: with or without a purchase order
function receive(db, { lines, supplierId = null, poId = null, note = '', user }) {
  const clean_ = (lines || []).map((l) => ({ productId: String(l.productId || ''), qty: Number(l.qty), cost: l.cost == null || l.cost === '' ? null : Number(l.cost), poLineId: l.poLineId ? Number(l.poLineId) : null }))
    .filter((l) => l.productId && l.qty !== 0);
  if (!clean_.length) throw new Error('Enter how many of at least one item arrived.');
  for (const l of clean_) {
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 99999) throw new Error('Quantities received are whole numbers from 1 to 99999.');
    if (l.cost !== null && (!Number.isInteger(l.cost) || l.cost < 0)) throw new Error('Check the cost prices.');
  }
  return tx(db, () => {
    let po = null;
    if (poId) {
      po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(Number(poId));
      if (!po) throw new Error('That purchase order no longer exists.');
      if (!['approved', 'sent', 'partial'].includes(po.status)) throw new Error('Only approved or sent purchase orders can be received against.');
    }
    const ref = po ? `PO ${po.number}` : '';
    const names = [];
    for (const l of clean_) {
      if (po) {
        const pl = db.prepare('SELECT * FROM po_lines WHERE id = ? AND po_id = ?').get(l.poLineId, po.id);
        if (!pl) throw new Error('That line isn’t on this purchase order.');
        db.prepare('UPDATE po_lines SET received = received + ? WHERE id = ?').run(l.qty, pl.id);
        if (l.cost === null) l.cost = pl.unit_cost_cents || null;
      }
      const m = move(db, { productId: l.productId, change: l.qty, kind: 'received', note, ref, user });
      if (l.cost !== null) db.prepare('UPDATE products SET cost_cents = ? WHERE id = ?').run(l.cost, l.productId);
      if (supplierId || (po && po.supplier_id)) db.prepare('UPDATE products SET supplier_id = COALESCE(supplier_id, ?) WHERE id = ?').run(Number(supplierId || po.supplier_id), l.productId);
      names.push(`${l.qty} × ${m.product.name}`);
    }
    if (po) {
      const left = db.prepare('SELECT COALESCE(SUM(MAX(qty - received, 0)), 0) AS n FROM po_lines WHERE po_id = ?').get(po.id).n;
      db.prepare('UPDATE purchase_orders SET status = ?, received_at = CASE WHEN ? = 0 THEN ? ELSE received_at END WHERE id = ?')
        .run(left === 0 ? 'received' : 'partial', left, now(), po.id);
    }
    logEvent(db, { type: 'stock.received', user, detail: `${ref ? ref + ': ' : ''}${names.join(', ')}${note ? ` (${clean(note, 120)})` : ''}` });
    return clean_.reduce((a, l) => a + l.qty, 0);
  });
}

// ---- adjustments: damage, losses, finds and corrections, always with a reason
function adjust(db, { productId, change, reason, note = '', user }) {
  change = Number(change);
  if (!Number.isInteger(change) || change === 0 || Math.abs(change) > 99999) throw new Error('Enter how many to add (for example 2) or take off (for example -2).');
  if (!REASONS[reason]) throw new Error('Choose a reason.');
  if (reason === 'other' && clean(note).length < 3) throw new Error('Write what happened when the reason is Other.');
  if ((reason === 'damaged' || reason === 'missing') && change > 0) change = -change; // damaged and missing always come off
  if (reason === 'found' && change < 0) change = -change;
  return tx(db, () => {
    const p = getProduct(db, productId);
    if (!p) throw new Error('That item no longer exists.');
    if (p.qty + change < 0) throw new Error(`Only ${p.qty} of these are on record, so you can take off at most ${p.qty}. Count the shelf if the number is wrong.`);
    const m = move(db, { productId, change, kind: 'adjusted', reason, note, user });
    logEvent(db, { type: 'stock.adjusted', user, detail: `${p.name}: ${change > 0 ? '+' : ''}${change} (${REASONS[reason]}${note ? `: ${clean(note, 120)}` : ''}); ${m.before} → ${m.after}` });
    return m;
  });
}

// ---- reading it back
const history = (db, productId, limit = 50) => db.prepare('SELECT * FROM stock_moves WHERE product_id = ? ORDER BY id DESC LIMIT ?').all(String(productId), limit);
function recent(db, { kinds = null, reasons = null, sinceIso = null, limit = 50, offset = 0 } = {}) {
  const where = [], args = [];
  if (kinds) { where.push(`m.kind IN (${kinds.map(() => '?').join(',')})`); args.push(...kinds); }
  if (reasons) { where.push(`m.reason IN (${reasons.map(() => '?').join(',')})`); args.push(...reasons); }
  if (sinceIso) { where.push('m.at >= ?'); args.push(sinceIso); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const total = db.prepare(`SELECT COUNT(*) AS n FROM stock_moves m ${w}`).get(...args).n;
  const rows = db.prepare(`SELECT m.*, p.name, p.level, p.image, p.image_match, p.category FROM stock_moves m LEFT JOIN products p ON p.id = m.product_id ${w} ORDER BY m.id DESC LIMIT ? OFFSET ?`).all(...args, limit, offset);
  return { total, rows };
}
// units sold since a time (online and in store), per product
function soldSince(db, sinceIso) {
  const rows = db.prepare(`SELECT i.product_id, SUM(i.qty) AS qty FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.status IN ('paid','ready','collected') AND o.paid_at >= ? GROUP BY i.product_id`).all(sinceIso);
  return new Map(rows.map((r) => [r.product_id, r.qty]));
}
// units on purchase orders that haven't arrived yet, per product
function onOrder(db) {
  const rows = db.prepare(`SELECT l.product_id, SUM(MAX(l.qty - l.received, 0)) AS qty FROM po_lines l JOIN purchase_orders p ON p.id = l.po_id
    WHERE p.status IN ('submitted','approved','sent','partial') GROUP BY l.product_id`).all();
  return new Map(rows.map((r) => [r.product_id, r.qty]));
}
const lowLine = (p, cfg) => (p.reorder_point != null ? p.reorder_point : cfg.lowStockThreshold);
function summary(db, cfg) {
  const all = db.prepare('SELECT qty, counted, reorder_point, active FROM products').all();
  const counted = all.filter((p) => p.counted === 1);
  return {
    items: all.length,
    units: counted.reduce((a, p) => a + p.qty, 0),
    low: counted.filter((p) => p.qty > 0 && p.qty <= lowLine(p, cfg)).length,
    out: counted.filter((p) => p.qty <= 0).length,
    notCounted: all.length - counted.length,
  };
}
// damaged and missing stock since a time: adjustments, and returns that couldn't go back on the shelf
function lossesSince(db, sinceIso) {
  const adj = db.prepare(`SELECT reason, COUNT(*) AS n, COALESCE(SUM(-change), 0) AS units FROM stock_moves
    WHERE at >= ? AND kind = 'adjusted' AND reason IN ('damaged','missing') GROUP BY reason`).all(sinceIso);
  const ret = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(ri.qty), 0) AS units FROM return_items ri JOIN returns r ON r.id = ri.return_id
    WHERE r.status = 'done' AND ri.restock = 0 AND r.decided_at >= ?`).get(sinceIso);
  const pick = (r) => adj.find((a) => a.reason === r) || { n: 0, units: 0 };
  return { damaged: pick('damaged'), missing: pick('missing'), returnedDamaged: ret };
}

module.exports = { REASONS, MOVE_LABEL, codeOf, move, findByCode, search, receive, adjust, history, recent, soldSince, onOrder, lowLine, summary, lossesSince, jmDayStartIso };
