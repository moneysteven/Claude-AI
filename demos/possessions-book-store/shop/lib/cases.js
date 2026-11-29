// Customer inquiries, complaints and book requests: who asked, what about, who's on it, what was done.
const { tx, logEvent } = require('./db');
const { now, clean } = require('./util');

const KINDS = { inquiry: 'Inquiry', complaint: 'Complaint', request: 'Book request' };
const STATUS = { open: 'Open', waiting: 'Waiting on customer', resolved: 'Resolved' };

const get = (db, id) => db.prepare(`SELECT k.*, c.name AS customer_name, c.phone AS customer_phone, o.number AS order_number, u.name AS assignee
  FROM cases k LEFT JOIN customers c ON c.id = k.customer_id LEFT JOIN orders o ON o.id = k.order_id LEFT JOIN users u ON u.id = k.assigned_to WHERE k.id = ?`).get(Number(id));
const notes = (db, id) => db.prepare('SELECT * FROM case_notes WHERE case_id = ? ORDER BY id').all(Number(id));

function readForm(db, body) {
  const errors = {};
  const kind = KINDS[body.kind] ? body.kind : '';
  const subject = clean(body.subject, 120);
  const details = clean(body.details, 2000);
  if (!kind) errors.kind = 'Choose what kind of contact this is.';
  if (subject.length < 3) errors.subject = 'Write a short subject, for example “Grade 4 maths book not in stock”.';
  let orderId = null;
  const num = String(body.order || '').replace(/[^0-9]/g, '');
  if (num) {
    const o = db.prepare('SELECT id, customer_id FROM orders WHERE number = ?').get(Number(num));
    if (!o) errors.order = 'No sale or order has that number.';
    else orderId = o.id;
  }
  const customerId = Number(body.customer_id) || null;
  const assignedTo = Number(body.assigned_to) || null;
  return { data: { kind, subject, details, orderId, customerId, assignedTo }, errors };
}

function create(db, data, user) {
  return tx(db, () => {
    const number = (db.prepare('SELECT MAX(number) AS n FROM cases').get().n || 0) + 1;
    let customerId = data.customerId;
    if (!customerId && data.orderId) customerId = (db.prepare('SELECT customer_id FROM orders WHERE id = ?').get(data.orderId) || {}).customer_id || null;
    const t = now();
    const r = db.prepare(`INSERT INTO cases (number, kind, subject, customer_id, order_id, status, assigned_to, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)`).run(number, data.kind, data.subject, customerId, data.orderId, data.assignedTo, user, t, t);
    const id = Number(r.lastInsertRowid);
    if (data.details) db.prepare('INSERT INTO case_notes (case_id, at, by_name, body) VALUES (?, ?, ?, ?)').run(id, t, user, data.details);
    logEvent(db, { type: 'case.created', orderId: data.orderId, user, detail: `${KINDS[data.kind]} ${number}: ${data.subject}` });
    return id;
  });
}

function addNote(db, id, body, user) {
  body = clean(body, 2000);
  if (body.length < 2) throw new Error('Write the note first.');
  return tx(db, () => {
    const k = get(db, id);
    if (!k) throw new Error('That inquiry no longer exists.');
    db.prepare('INSERT INTO case_notes (case_id, at, by_name, body) VALUES (?, ?, ?, ?)').run(k.id, now(), user, body);
    db.prepare('UPDATE cases SET updated_at = ? WHERE id = ?').run(now(), k.id);
  });
}

function update(db, id, { status, assignedTo, resolution }, user) {
  return tx(db, () => {
    const k = get(db, id);
    if (!k) throw new Error('That inquiry no longer exists.');
    if (status && !STATUS[status]) throw new Error('Choose a status.');
    const res = clean(resolution, 1000);
    if (status === 'resolved' && k.status !== 'resolved' && res.length < 3) throw new Error('Write how it was resolved, so anyone can see what the customer was told.');
    const next = status || k.status;
    db.prepare(`UPDATE cases SET status = ?, assigned_to = ?, resolution = CASE WHEN ? <> '' THEN ? ELSE resolution END,
      resolved_at = CASE WHEN ? = 'resolved' THEN COALESCE(resolved_at, ?) ELSE NULL END, updated_at = ? WHERE id = ?`)
      .run(next, assignedTo === undefined ? k.assigned_to : assignedTo, res, res, next, now(), now(), k.id);
    if (next !== k.status) {
      db.prepare('INSERT INTO case_notes (case_id, at, by_name, body) VALUES (?, ?, ?, ?)').run(k.id, now(), user, `Status: ${STATUS[k.status]} → ${STATUS[next]}${res ? `. ${res}` : ''}`);
      logEvent(db, { type: next === 'resolved' ? 'case.resolved' : 'case.updated', orderId: k.order_id, user, detail: `${KINDS[k.kind]} ${k.number}: ${STATUS[next]}` });
    }
  });
}

function list(db, { status = 'active', kind = '', mine = null, q = '', limit = 25, offset = 0 } = {}) {
  const where = [], args = [];
  if (status === 'active') where.push("k.status <> 'resolved'");
  else if (STATUS[status]) { where.push('k.status = ?'); args.push(status); }
  if (KINDS[kind]) { where.push('k.kind = ?'); args.push(kind); }
  if (mine) { where.push('(k.assigned_to = ? OR k.assigned_to IS NULL)'); args.push(mine); }
  const s = clean(q, 60);
  if (s) { where.push('(k.subject LIKE ? OR c.name LIKE ? OR CAST(k.number AS TEXT) = ?)'); args.push(`%${s}%`, `%${s}%`, s.replace(/\D/g, '')); }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const from = 'FROM cases k LEFT JOIN customers c ON c.id = k.customer_id LEFT JOIN users u ON u.id = k.assigned_to LEFT JOIN orders o ON o.id = k.order_id';
  const total = db.prepare(`SELECT COUNT(*) AS n ${from} ${w}`).get(...args).n;
  const rows = db.prepare(`SELECT k.*, c.name AS customer_name, u.name AS assignee, o.number AS order_number ${from} ${w}
    ORDER BY CASE k.status WHEN 'open' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END, k.updated_at DESC LIMIT ? OFFSET ?`).all(...args, limit, offset);
  return { total, rows };
}

module.exports = { KINDS, STATUS, get, notes, readForm, create, addNote, update, list };
