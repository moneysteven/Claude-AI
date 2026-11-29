// Customers: one record per person (matched by phone), built from online orders and
// counter sales. Customer service keeps notes here.
const { tx, logEvent } = require('./db');
const { now, clean, normalizePhone, validEmail } = require('./util');

const get = (db, id) => db.prepare('SELECT * FROM customers WHERE id = ?').get(Number(id));
const byPhone = (db, phone) => (phone ? db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone) : undefined);

// find or create by phone; keeps the newest name and email. Call inside a transaction.
function upsert(db, { name, phone, email = '' }) {
  const p = normalizePhone(phone) || '';
  const n = clean(name, 80);
  if (!n) throw new Error('Enter the customer’s name.');
  const c = byPhone(db, p);
  if (c) {
    db.prepare("UPDATE customers SET name = ?, email = CASE WHEN ? <> '' THEN ? ELSE email END, updated_at = ? WHERE id = ?").run(n, email, email, now(), c.id);
    return c.id;
  }
  const r = db.prepare("INSERT INTO customers (name, phone, email, notes, created_at, updated_at) VALUES (?, ?, ?, '', ?, ?)").run(n, p, email, now(), now());
  return Number(r.lastInsertRowid);
}

function readForm(body) {
  const name = clean(body.name, 80);
  const rawPhone = clean(body.phone, 30);
  const phone = rawPhone ? normalizePhone(rawPhone) : '';
  const email = clean(body.email, 120).toLowerCase();
  const errors = {};
  if (!name) errors.name = 'Enter the customer’s name.';
  if (rawPhone && !phone) errors.phone = 'Enter a Jamaican number like 876 555 0123.';
  if (email && !validEmail(email)) errors.email = 'Enter an email address like name@example.com.';
  return { data: { name, phone: phone || '', email, notes: clean(body.notes, 1000) }, errors };
}

function create(db, data, user) {
  return tx(db, () => {
    if (data.phone && byPhone(db, data.phone)) throw new Error('A customer with that phone number already exists. Search for them instead.');
    const r = db.prepare('INSERT INTO customers (name, phone, email, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(data.name, data.phone, data.email, data.notes || '', now(), now());
    logEvent(db, { type: 'customer.created', user, detail: data.name });
    return Number(r.lastInsertRowid);
  });
}
function update(db, id, data, user) {
  return tx(db, () => {
    const c = get(db, id);
    if (!c) throw new Error('That customer no longer exists.');
    const other = data.phone && byPhone(db, data.phone);
    if (other && other.id !== c.id) throw new Error('Another customer already has that phone number.');
    db.prepare('UPDATE customers SET name = ?, phone = ?, email = ?, notes = ?, updated_at = ? WHERE id = ?').run(data.name, data.phone, data.email, data.notes, now(), c.id);
    db.prepare('UPDATE orders SET customer_name = ? WHERE customer_id = ? AND channel = \'store\'').run(data.name, c.id);
    logEvent(db, { type: 'customer.updated', user, detail: data.name });
  });
}

// quick lookup for the checkout and forms
function lookup(db, q, limit = 8) {
  const s = clean(q, 60);
  if (!s) return [];
  const digits = s.replace(/\D/g, '');
  return db.prepare(`SELECT * FROM customers WHERE name LIKE ? OR (? <> '' AND phone LIKE ?) OR email LIKE ? ORDER BY updated_at DESC LIMIT ?`)
    .all(`%${s}%`, digits, `%${digits}%`, `%${s}%`, limit);
}

const STATS = `(SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id AND o.status IN ('paid','ready','collected')) AS orders,
  (SELECT COALESCE(SUM(o.total_cents), 0) FROM orders o WHERE o.customer_id = c.id AND o.status IN ('paid','ready','collected')) AS spent,
  (SELECT MAX(o.paid_at) FROM orders o WHERE o.customer_id = c.id AND o.paid_at IS NOT NULL) AS last_at,
  (SELECT COUNT(*) FROM cases k WHERE k.customer_id = c.id AND k.status <> 'resolved') AS open_cases`;
const SORTS = { name: 'c.name COLLATE NOCASE', last: 'last_at', spent: 'spent', orders: 'orders' };

function list(db, { q = '', sort, limit = 25, offset = 0 }) {
  const s = clean(q, 60);
  const digits = s.replace(/\D/g, '');
  const where = s ? "WHERE c.name LIKE ? OR c.email LIKE ? OR (? <> '' AND c.phone LIKE ?)" : '';
  const args = s ? [`%${s}%`, `%${s}%`, digits, `%${digits}%`] : [];
  const total = db.prepare(`SELECT COUNT(*) AS n FROM customers c ${where}`).get(...args).n;
  const rows = db.prepare(`SELECT c.*, ${STATS} FROM customers c ${where} ORDER BY ${sort.sql} NULLS LAST, c.id DESC LIMIT ? OFFSET ?`).all(...args, limit, offset);
  return { total, rows };
}

function profile(db, id) {
  const c = db.prepare(`SELECT c.*, ${STATS} FROM customers c WHERE c.id = ?`).get(Number(id));
  if (!c) return null;
  return {
    customer: c,
    orders: db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 50').all(c.id),
    returns: db.prepare('SELECT r.*, o.number AS order_number FROM returns r JOIN orders o ON o.id = r.order_id WHERE o.customer_id = ? ORDER BY r.id DESC').all(c.id),
    cases: db.prepare('SELECT * FROM cases WHERE customer_id = ? ORDER BY id DESC').all(c.id),
  };
}

module.exports = { get, byPhone, upsert, readForm, create, update, lookup, list, profile, SORTS };
