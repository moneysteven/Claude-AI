// Purchasing: suppliers, purchase orders (draft → waiting for approval → approved → sent →
// received), and what to reorder. Deliveries are received in Inventory (lib/stock.js).
const { tx, logEvent } = require('./db');
const { now, clean, money, normalizePhone, validEmail } = require('./util');
const stock = require('./stock');
const roles = require('./roles');

const STATUS = {
  draft: 'Draft', submitted: 'Waiting for approval', approved: 'Approved', sent: 'Ordered', partial: 'Part received', received: 'Received', cancelled: 'Cancelled',
};
const BADGE = { draft: 'plain', submitted: 'warn', approved: 'info', sent: 'info', partial: 'warn', received: 'ok', cancelled: 'plain' };

// ---- suppliers
const getSupplier = (db, id) => db.prepare('SELECT * FROM suppliers WHERE id = ?').get(Number(id));
function readSupplier(body) {
  const errors = {};
  const name = clean(body.name, 100);
  const rawPhone = clean(body.phone, 30);
  const phone = rawPhone ? normalizePhone(rawPhone) || rawPhone.replace(/[^\d+]/g, '') : '';
  const email = clean(body.email, 120).toLowerCase();
  if (!name) errors.name = 'Enter the supplier’s name.';
  if (email && !validEmail(email)) errors.email = 'Enter an email address like orders@example.com.';
  return { data: { name, contact: clean(body.contact, 80), phone, email, address: clean(body.address, 200), notes: clean(body.notes, 1000) }, errors };
}
function saveSupplier(db, id, d, user) {
  return tx(db, () => {
    if (id) {
      db.prepare('UPDATE suppliers SET name = ?, contact = ?, phone = ?, email = ?, address = ?, notes = ?, updated_at = ? WHERE id = ?').run(d.name, d.contact, d.phone, d.email, d.address, d.notes, now(), Number(id));
      logEvent(db, { type: 'supplier.updated', user, detail: d.name });
      return Number(id);
    }
    const r = db.prepare('INSERT INTO suppliers (name, contact, phone, email, address, notes, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)').run(d.name, d.contact, d.phone, d.email, d.address, d.notes, now(), now());
    logEvent(db, { type: 'supplier.created', user, detail: d.name });
    return Number(r.lastInsertRowid);
  });
}
function setSupplierActive(db, id, active, user) {
  const s = getSupplier(db, id);
  if (!s) throw new Error('That supplier no longer exists.');
  db.prepare('UPDATE suppliers SET active = ?, updated_at = ? WHERE id = ?').run(active ? 1 : 0, now(), s.id);
  logEvent(db, { type: active ? 'supplier.enabled' : 'supplier.archived', user, detail: s.name });
}
function listSuppliers(db, { q = '', includeArchived = false } = {}) {
  const s = clean(q, 60);
  const where = [includeArchived ? '1' : 's.active = 1'];
  const args = [];
  if (s) { where.push('(s.name LIKE ? OR s.contact LIKE ? OR s.email LIKE ?)'); args.push(`%${s}%`, `%${s}%`, `%${s}%`); }
  return db.prepare(`SELECT s.*,
      (SELECT COUNT(*) FROM purchase_orders p WHERE p.supplier_id = s.id AND p.status IN ('submitted','approved','sent','partial')) AS open_pos,
      (SELECT MAX(created_at) FROM purchase_orders p WHERE p.supplier_id = s.id) AS last_po,
      (SELECT COUNT(*) FROM products x WHERE x.supplier_id = s.id) AS items
    FROM suppliers s WHERE ${where.join(' AND ')} ORDER BY s.active DESC, s.name COLLATE NOCASE`).all(...args);
}

// ---- purchase orders
const getPo = (db, id) => db.prepare('SELECT p.*, s.name AS supplier_name, s.phone AS supplier_phone, s.email AS supplier_email FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id WHERE p.id = ?').get(Number(id));
const linesOf = (db, id) => db.prepare(`SELECT l.*, x.qty AS on_shelf, x.image, x.image_match, x.level, x.category FROM po_lines l LEFT JOIN products x ON x.id = l.product_id WHERE l.po_id = ? ORDER BY l.id`).all(Number(id));
const totalOf = (lines) => lines.reduce((a, l) => a + l.qty * l.unit_cost_cents, 0);

// lines from a form: product_id[], qty[], cost[] (cost in J$, may be blank)
function readLines(db, body) {
  const ids = [].concat(body.product_id || []);
  const qtys = [].concat(body.qty || []);
  const costs = [].concat(body.cost || []);
  const out = [];
  const { parseMoney } = require('./util');
  ids.forEach((id, i) => {
    if (!id) return;
    const p = db.prepare('SELECT id, name FROM products WHERE id = ?').get(String(id));
    if (!p) throw new Error('One of the items no longer exists.');
    const qty = Number(qtys[i]);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99999) throw new Error(`Enter how many of ${p.name} to order (a whole number).`);
    const raw = String(costs[i] || '').trim();
    const cost = raw === '' ? 0 : parseMoney(raw);
    if (cost === null) throw new Error(`Check the cost for ${p.name} (for example 1850 or 1850.00).`);
    out.push({ productId: p.id, name: p.name, qty, cost });
  });
  return out;
}

function savePo(db, id, { supplierId, lines, expectedOn, note }, user) {
  if (!getSupplier(db, supplierId)) throw new Error('Choose a supplier.');
  if (!lines.length) throw new Error('Add at least one item to the order.');
  if (expectedOn && !/^\d{4}-\d{2}-\d{2}$/.test(expectedOn)) throw new Error('Check the expected date.');
  return tx(db, () => {
    let poId = Number(id) || null;
    if (poId) {
      const po = getPo(db, poId);
      if (!po || po.status !== 'draft') throw new Error('Only drafts can be changed. Send it back to draft first.');
      db.prepare('UPDATE purchase_orders SET supplier_id = ?, expected_on = ?, note = ? WHERE id = ?').run(Number(supplierId), expectedOn || null, clean(note, 500), poId);
      db.prepare('DELETE FROM po_lines WHERE po_id = ?').run(poId);
    } else {
      const number = (db.prepare('SELECT MAX(number) AS n FROM purchase_orders').get().n || 1000) + 1;
      const r = db.prepare(`INSERT INTO purchase_orders (number, supplier_id, status, note, expected_on, created_by, created_at) VALUES (?, ?, 'draft', ?, ?, ?, ?)`)
        .run(number, Number(supplierId), clean(note, 500), expectedOn || null, user, now());
      poId = Number(r.lastInsertRowid);
      logEvent(db, { type: 'po.created', user, detail: `PO ${number}` });
    }
    const ins = db.prepare('INSERT INTO po_lines (po_id, product_id, name, qty, unit_cost_cents) VALUES (?, ?, ?, ?, ?)');
    for (const l of lines) ins.run(poId, l.productId, l.name, l.qty, l.cost);
    return poId;
  });
}

// status changes; approvers (owner, manager) approve their own orders on submit
function transition(db, id, action, user, note = '') {
  return tx(db, () => {
    const po = getPo(db, id);
    if (!po) throw new Error('That purchase order no longer exists.');
    const lines = linesOf(db, po.id);
    const t = now();
    const set = (status, extra = '', args = []) => db.prepare(`UPDATE purchase_orders SET status = ?${extra} WHERE id = ?`).run(status, ...args, po.id);
    const ev = (type, detail) => logEvent(db, { type, user: user.name, detail: `PO ${po.number} (${po.supplier_name}, ${money(totalOf(lines))})${detail ? `: ${detail}` : ''}` });
    if (action === 'submit') {
      if (po.status !== 'draft') throw new Error('Only drafts can be sent for approval.');
      if (!lines.length) throw new Error('Add at least one item first.');
      if (roles.can(user, 'purchasing.approve')) { set('approved', ', submitted_at = ?, approved_by = ?, approved_at = ?', [t, user.name, t]); ev('po.approved', 'approved by the person who wrote it'); }
      else { set('submitted', ', submitted_at = ?', [t]); ev('po.submitted'); }
    } else if (action === 'approve' || action === 'decline') {
      if (!roles.can(user, 'purchasing.approve')) throw new Error('Only the owner or the manager can approve purchase orders.');
      if (po.status !== 'submitted') throw new Error('This purchase order isn’t waiting for approval.');
      if (action === 'approve') { set('approved', ', approved_by = ?, approved_at = ?, decision_note = ?', [user.name, t, clean(note, 300)]); ev('po.approved', clean(note, 120)); }
      else {
        if (clean(note).length < 3) throw new Error('Write what needs changing, so purchasing can fix it.');
        set('draft', ', decision_note = ?', [clean(note, 300)]); ev('po.declined', clean(note, 120));
      }
    } else if (action === 'sent') {
      if (po.status !== 'approved') throw new Error('Only approved purchase orders can be marked as ordered.');
      set('sent', ', sent_at = ?', [t]); ev('po.sent');
    } else if (action === 'redraft') {
      if (!['submitted', 'approved'].includes(po.status)) throw new Error('Only orders not yet sent can go back to draft.');
      set('draft', ', approved_by = NULL, approved_at = NULL'); ev('po.redraft');
    } else if (action === 'cancel') {
      if (['received', 'cancelled'].includes(po.status)) throw new Error('This purchase order is already closed.');
      if (lines.some((l) => l.received > 0)) {
        set('received', ', closed_at = ?, decision_note = ?', [t, `Closed with items still missing: ${clean(note, 200) || 'no note'}`]); ev('po.closed', 'closed with items still missing');
      } else { set('cancelled', ', closed_at = ?, decision_note = ?', [t, clean(note, 300)]); ev('po.cancelled', clean(note, 120)); }
    } else throw new Error('Unknown action.');
    return getPo(db, po.id);
  });
}

function listPos(db, { status = '', q = '', limit = 25, offset = 0 } = {}) {
  const where = [], args = [];
  const groups = { open: ['submitted', 'approved', 'sent', 'partial'], history: ['received', 'cancelled'] };
  if (groups[status]) { where.push(`p.status IN (${groups[status].map(() => '?').join(',')})`); args.push(...groups[status]); }
  else if (STATUS[status]) { where.push('p.status = ?'); args.push(status); }
  const s = clean(q, 60);
  if (s) { where.push('(s.name LIKE ? OR CAST(p.number AS TEXT) = ?)'); args.push(`%${s}%`, s.replace(/\D/g, '')); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const total = db.prepare(`SELECT COUNT(*) AS n FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id ${w}`).get(...args).n;
  const rows = db.prepare(`SELECT p.*, s.name AS supplier_name,
      (SELECT COALESCE(SUM(qty * unit_cost_cents), 0) FROM po_lines WHERE po_id = p.id) AS total_cents,
      (SELECT COALESCE(SUM(qty), 0) FROM po_lines WHERE po_id = p.id) AS units,
      (SELECT COALESCE(SUM(received), 0) FROM po_lines WHERE po_id = p.id) AS received_units
    FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id ${w}
    ORDER BY CASE p.status WHEN 'submitted' THEN 0 WHEN 'draft' THEN 1 WHEN 'approved' THEN 2 WHEN 'sent' THEN 3 WHEN 'partial' THEN 4 ELSE 5 END, p.id DESC LIMIT ? OFFSET ?`).all(...args, limit, offset);
  return { total, rows };
}
const counts = (db) => Object.fromEntries(db.prepare('SELECT status, COUNT(*) AS n FROM purchase_orders GROUP BY status').all().map((r) => [r.status, r.n]));

// items at or below their reorder level, with recent sales and what's already on order
function reorder(db, cfg) {
  const sold = stock.soldSince(db, new Date(Date.now() - 30 * 86400000).toISOString());
  const coming = stock.onOrder(db);
  return db.prepare(`SELECT p.*, s.name AS supplier_name FROM products p LEFT JOIN suppliers s ON s.id = p.supplier_id
      WHERE p.active = 1 AND p.counted = 1 AND p.qty <= COALESCE(p.reorder_point, ?) ORDER BY p.qty, p.name`).all(cfg.lowStockThreshold)
    .map((p) => ({ ...p, sold30: sold.get(p.id) || 0, onOrder: coming.get(p.id) || 0, level: p.reorder_point != null ? p.reorder_point : cfg.lowStockThreshold }))
    .filter((p) => p.qty + p.onOrder <= p.level);
}

// reorder level, order quantity and usual supplier for one item
function setReorder(db, productId, { point, qty, supplierId }, user) {
  const p = db.prepare('SELECT * FROM products WHERE id = ?').get(String(productId));
  if (!p) throw new Error('That item no longer exists.');
  const num = (v, label) => { if (v === '' || v == null) return null; const n = Number(v); if (!Number.isInteger(n) || n < 0 || n > 99999) throw new Error(`${label} is a whole number, or leave it blank.`); return n; };
  const point_ = num(point, 'The reorder level');
  const qty_ = num(qty, 'The order quantity');
  const sup = supplierId ? Number(supplierId) : null;
  if (sup && !getSupplier(db, sup)) throw new Error('Choose a supplier from the list.');
  db.prepare('UPDATE products SET reorder_point = ?, reorder_qty = ?, supplier_id = ?, updated_at = ? WHERE id = ?').run(point_, qty_, sup, now(), p.id);
  logEvent(db, { type: 'product.reorder', user, detail: `${p.name}: reorder at ${point_ ?? 'shop default'}, order ${qty_ ?? 'not set'}` });
}

// ---- the reorder list: one draft purchase order per supplier, marked with this note
const REORDER_NOTE = 'Reorder list';
function addToReorder(db, { productId, supplierId, qty }, userName) {
  const p = db.prepare('SELECT * FROM products WHERE id = ?').get(String(productId));
  if (!p) throw new Error('That item no longer exists.');
  const sup = Number(supplierId || p.supplier_id || 0);
  if (!sup || !getSupplier(db, sup)) throw new Error(`Choose who supplies ${p.name}.`);
  const n = Number(qty || p.reorder_qty || 1);
  if (!Number.isInteger(n) || n < 1 || n > 9999) throw new Error('Order a whole number, from 1 to 9999.');
  return tx(db, () => {
    const on = db.prepare(`SELECT l.id FROM po_lines l JOIN purchase_orders o ON o.id = l.po_id WHERE o.status = 'draft' AND o.note = ? AND l.product_id = ?`).get(REORDER_NOTE, p.id);
    if (on) return { already: true, name: p.name };
    let po = db.prepare("SELECT * FROM purchase_orders WHERE status = 'draft' AND note = ? AND supplier_id = ? ORDER BY id LIMIT 1").get(REORDER_NOTE, sup);
    if (!po) {
      const number = (db.prepare('SELECT MAX(number) AS n FROM purchase_orders').get().n || 1000) + 1;
      const r = db.prepare(`INSERT INTO purchase_orders (number, supplier_id, status, note, created_by, created_at) VALUES (?, ?, 'draft', ?, ?, ?)`).run(number, sup, REORDER_NOTE, userName, now());
      po = { id: Number(r.lastInsertRowid), number };
      logEvent(db, { type: 'po.created', user: userName, detail: `PO ${number} (reorder list)` });
    }
    db.prepare('INSERT INTO po_lines (po_id, product_id, name, qty, unit_cost_cents) VALUES (?, ?, ?, ?, ?)').run(po.id, p.id, p.name, n, p.cost_cents || 0);
    if (!p.supplier_id) db.prepare('UPDATE products SET supplier_id = ? WHERE id = ?').run(sup, p.id);
    logEvent(db, { type: 'reorder.added', user: userName, detail: `${n} × ${p.name} on PO ${po.number}` });
    return { already: false, name: p.name, qty: n };
  });
}
const reorderLine = (db, lineId) => db.prepare(`SELECT l.*, o.status, o.note, o.number FROM po_lines l JOIN purchase_orders o ON o.id = l.po_id WHERE l.id = ?`).get(Number(lineId));
function setReorderQty(db, lineId, qty, userName) {
  const l = reorderLine(db, lineId);
  if (!l || l.status !== 'draft' || l.note !== REORDER_NOTE) throw new Error('That line is no longer on the reorder list.');
  const n = Number(qty);
  if (!Number.isInteger(n) || n < 1 || n > 9999) throw new Error('Order a whole number, from 1 to 9999.');
  db.prepare('UPDATE po_lines SET qty = ? WHERE id = ?').run(n, l.id);
  return n;
}
function removeFromReorder(db, lineId, userName) {
  const l = reorderLine(db, lineId);
  if (!l || l.status !== 'draft' || l.note !== REORDER_NOTE) return;
  return tx(db, () => {
    db.prepare('DELETE FROM po_lines WHERE id = ?').run(l.id);
    if (!db.prepare('SELECT 1 FROM po_lines WHERE po_id = ?').get(l.po_id)) db.prepare("UPDATE purchase_orders SET status = 'cancelled', closed_at = ?, decision_note = 'Emptied from the reorder list' WHERE id = ?").run(now(), l.po_id);
    logEvent(db, { type: 'reorder.removed', user: userName, detail: `${l.name} off PO ${l.number}` });
  });
}
// send every reorder-list draft to the owner (the owner's and manager's own are approved at once)
function sendReorder(db, user) {
  const drafts = db.prepare("SELECT id FROM purchase_orders WHERE status = 'draft' AND note = ? ORDER BY id").all(REORDER_NOTE);
  if (!drafts.length) throw new Error('The reorder list is empty.');
  for (const d of drafts) transition(db, d.id, 'submit', user);
  return drafts.length;
}

module.exports = { REORDER_NOTE, addToReorder, setReorderQty, removeFromReorder, sendReorder, STATUS, BADGE, getSupplier, readSupplier, saveSupplier, setSupplierActive, listSuppliers, getPo, linesOf, totalOf, readLines, savePo, transition, listPos, counts, reorder, setReorder };
