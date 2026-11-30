// SQLite storage (Node's built-in node:sqlite, no native build step).
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { AsyncLocalStorage } = require('node:async_hooks');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS products (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  subject     TEXT NOT NULL DEFAULT '',
  level       TEXT NOT NULL DEFAULT 'All levels',
  price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  qty         INTEGER NOT NULL DEFAULT 0,
  active      INTEGER NOT NULL DEFAULT 1,
  sample      INTEGER NOT NULL DEFAULT 0,
  sort        INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id             TEXT PRIMARY KEY,
  number         INTEGER NOT NULL UNIQUE,
  code           TEXT NOT NULL UNIQUE,
  token          TEXT NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('pending','paid','ready','collected','cancelled','expired','refunded')),
  customer_name  TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  total_cents    INTEGER NOT NULL,
  currency       TEXT NOT NULL,
  provider       TEXT NOT NULL,
  provider_ref   TEXT NOT NULL DEFAULT '',
  stock_reserved INTEGER NOT NULL DEFAULT 0,
  attention      TEXT NOT NULL DEFAULT '',
  note           TEXT NOT NULL DEFAULT '',
  created_at     TEXT NOT NULL,
  paid_at        TEXT,
  ready_at       TEXT,
  ready_by       TEXT,
  collected_at   TEXT,
  collected_by   TEXT,
  closed_at      TEXT,
  closed_by      TEXT
);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS orders_paid_at ON orders(paid_at);

CREATE TABLE IF NOT EXISTS order_items (
  order_id   TEXT NOT NULL REFERENCES orders(id),
  product_id TEXT NOT NULL,
  name       TEXT NOT NULL,
  category   TEXT NOT NULL,
  level      TEXT NOT NULL DEFAULT '',
  unit_cents INTEGER NOT NULL,
  qty        INTEGER NOT NULL CHECK (qty > 0),
  line_cents INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS users (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  username   TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name       TEXT NOT NULL,
  role       TEXT NOT NULL CHECK (role IN ('staff','owner')),
  pass_hash  TEXT NOT NULL,
  active     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  at        TEXT NOT NULL,
  user_name TEXT NOT NULL DEFAULT '',
  order_id  TEXT,
  type      TEXT NOT NULL,
  detail    TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS events_order ON events(order_id);
`;

// columns added after the first version: added to older databases on start
const PRODUCT_COLUMNS = {
  author: "TEXT NOT NULL DEFAULT ''",
  isbn: "TEXT NOT NULL DEFAULT ''",
  image: "TEXT NOT NULL DEFAULT ''",
  image_match: "TEXT NOT NULL DEFAULT 'none'",
  confidence: "TEXT NOT NULL DEFAULT 'confirmed'", // from the inventory research: confirmed / likely / unverified
  source: "TEXT NOT NULL DEFAULT ''",
  counted: 'INTEGER NOT NULL DEFAULT 1', // 0 = nobody has counted it yet: the website says "Ask us" and it can't be ordered online
};

// staff clock-in, breaks and owner announcements (added with the staff kiosk)
const SCHEMA_2 = `
CREATE TABLE IF NOT EXISTS shifts (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   INTEGER NOT NULL REFERENCES users(id),
  clock_in  TEXT NOT NULL,
  clock_out TEXT
);
CREATE INDEX IF NOT EXISTS shifts_user ON shifts(user_id, clock_in);
CREATE TABLE IF NOT EXISTS breaks (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  shift_id  INTEGER NOT NULL REFERENCES shifts(id),
  start_at  TEXT NOT NULL,
  end_at    TEXT
);
CREATE INDEX IF NOT EXISTS breaks_shift ON breaks(shift_id);
CREATE TABLE IF NOT EXISTS announcements (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS announcement_reads (
  announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id         INTEGER NOT NULL REFERENCES users(id),
  read_at         TEXT NOT NULL,
  PRIMARY KEY (announcement_id, user_id)
);
`;
const USER_COLUMNS = {
  staff_no: 'INTEGER', // the number staff type on the kiosk (unique when set)
  pin_hash: "TEXT NOT NULL DEFAULT ''",
  duty: "TEXT NOT NULL DEFAULT 'counter'", // counter (orders and pickup) or stock
};

// the wider shop: in-store sales, customers, stock movements, purchasing, money, people
const SCHEMA_3 = `
CREATE TABLE IF NOT EXISTS customers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL DEFAULT '',
  email      TEXT NOT NULL DEFAULT '',
  notes      TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS customers_phone ON customers(phone) WHERE phone <> '';

CREATE TABLE IF NOT EXISTS returns (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  number        INTEGER NOT NULL UNIQUE,
  order_id      TEXT NOT NULL REFERENCES orders(id),
  status        TEXT NOT NULL CHECK (status IN ('requested','done','declined')),
  reason        TEXT NOT NULL,
  refund_method TEXT NOT NULL,
  total_cents   INTEGER NOT NULL,
  requested_by  TEXT NOT NULL,
  requested_at  TEXT NOT NULL,
  decided_by    TEXT,
  decided_at    TEXT,
  decision_note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS returns_order ON returns(order_id);
CREATE TABLE IF NOT EXISTS return_items (
  return_id  INTEGER NOT NULL REFERENCES returns(id),
  line       INTEGER NOT NULL,
  product_id TEXT NOT NULL,
  name       TEXT NOT NULL,
  qty        INTEGER NOT NULL CHECK (qty > 0),
  unit_cents INTEGER NOT NULL,
  restock    INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS return_items_return ON return_items(return_id);

CREATE TABLE IF NOT EXISTS stock_moves (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  at         TEXT NOT NULL,
  product_id TEXT NOT NULL,
  change     INTEGER NOT NULL,
  kind       TEXT NOT NULL,
  reason     TEXT NOT NULL DEFAULT '',
  note       TEXT NOT NULL DEFAULT '',
  ref        TEXT NOT NULL DEFAULT '',
  user_name  TEXT NOT NULL DEFAULT '',
  qty_after  INTEGER
);
CREATE INDEX IF NOT EXISTS stock_moves_product ON stock_moves(product_id, at);
CREATE INDEX IF NOT EXISTS stock_moves_at ON stock_moves(at);

CREATE TABLE IF NOT EXISTS suppliers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  contact    TEXT NOT NULL DEFAULT '',
  phone      TEXT NOT NULL DEFAULT '',
  email      TEXT NOT NULL DEFAULT '',
  address    TEXT NOT NULL DEFAULT '',
  notes      TEXT NOT NULL DEFAULT '',
  active     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  number        INTEGER NOT NULL UNIQUE,
  supplier_id   INTEGER NOT NULL REFERENCES suppliers(id),
  status        TEXT NOT NULL CHECK (status IN ('draft','submitted','approved','sent','partial','received','cancelled')),
  note          TEXT NOT NULL DEFAULT '',
  expected_on   TEXT,
  created_by    TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  submitted_at  TEXT,
  approved_by   TEXT,
  approved_at   TEXT,
  sent_at       TEXT,
  received_at   TEXT,
  closed_at     TEXT,
  decision_note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS po_lines (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  po_id           INTEGER NOT NULL REFERENCES purchase_orders(id),
  product_id      TEXT NOT NULL,
  name            TEXT NOT NULL,
  qty             INTEGER NOT NULL CHECK (qty > 0),
  received        INTEGER NOT NULL DEFAULT 0,
  unit_cost_cents INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost_cents >= 0)
);
CREATE INDEX IF NOT EXISTS po_lines_po ON po_lines(po_id);

CREATE TABLE IF NOT EXISTS invoices (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  supplier_id  INTEGER NOT NULL REFERENCES suppliers(id),
  po_id        INTEGER REFERENCES purchase_orders(id),
  ref          TEXT NOT NULL,
  issued_on    TEXT NOT NULL,
  due_on       TEXT,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  status       TEXT NOT NULL CHECK (status IN ('unpaid','paid')),
  paid_on      TEXT,
  paid_method  TEXT NOT NULL DEFAULT '',
  note         TEXT NOT NULL DEFAULT '',
  created_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS expenses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  spent_on     TEXT NOT NULL,
  category     TEXT NOT NULL,
  description  TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  method       TEXT NOT NULL,
  paid_to      TEXT NOT NULL DEFAULT '',
  ref          TEXT NOT NULL DEFAULT '',
  created_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cash_ups (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  day            TEXT NOT NULL UNIQUE,
  float_cents    INTEGER NOT NULL,
  expected_cents INTEGER NOT NULL,
  counted_cents  INTEGER NOT NULL,
  note           TEXT NOT NULL DEFAULT '',
  by_name        TEXT NOT NULL,
  at             TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS payouts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  received_on  TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  reference    TEXT NOT NULL DEFAULT '',
  note         TEXT NOT NULL DEFAULT '',
  created_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cases (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  number      INTEGER NOT NULL UNIQUE,
  kind        TEXT NOT NULL CHECK (kind IN ('inquiry','complaint','request')),
  subject     TEXT NOT NULL,
  customer_id INTEGER REFERENCES customers(id),
  order_id    TEXT REFERENCES orders(id),
  status      TEXT NOT NULL CHECK (status IN ('open','waiting','resolved')),
  assigned_to INTEGER REFERENCES users(id),
  created_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  resolved_at TEXT,
  resolution  TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS case_notes (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id INTEGER NOT NULL REFERENCES cases(id),
  at      TEXT NOT NULL,
  by_name TEXT NOT NULL,
  body    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS case_notes_case ON case_notes(case_id);

CREATE TABLE IF NOT EXISTS leave_requests (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id),
  kind          TEXT NOT NULL CHECK (kind IN ('vacation','sick','personal','other')),
  from_day      TEXT NOT NULL,
  to_day        TEXT NOT NULL,
  note          TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL CHECK (status IN ('pending','approved','declined','cancelled')),
  decided_by    TEXT,
  decided_at    TEXT,
  decision_note TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS schedule (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  day        TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time   TEXT NOT NULL,
  note       TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS schedule_day ON schedule(day, user_id);
`;
const ORDER_COLUMNS = {
  channel: "TEXT NOT NULL DEFAULT 'online'", // online or store (a sale at the counter)
  payment_method: "TEXT NOT NULL DEFAULT ''", // store sales: cash, card, ...
  customer_id: 'INTEGER',
  tendered_cents: 'INTEGER', // cash handed over, for the change on the receipt
  payout_id: 'INTEGER', // the card payout this payment arrived in
  preparing_at: 'TEXT', // someone started bagging it (still status 'paid'; older orders without it count as New)
  preparing_by: 'TEXT',
};
// the end of a shift: a note for the next shift or the owner, and the cash counted in the drawer
const SHIFT_COLUMNS = {
  handover_note: "TEXT NOT NULL DEFAULT ''",
  drawer_cents: 'INTEGER',
};
const PRODUCT_COLUMNS_3 = {
  barcode: "TEXT NOT NULL DEFAULT ''", // a barcode that isn't an ISBN (stationery, gifts)
  reorder_point: 'INTEGER', // order more when this many or fewer are left (blank: the shop-wide low-stock number)
  reorder_qty: 'INTEGER', // how many to order each time (blank: not set yet)
  supplier_id: 'INTEGER', // the usual supplier
  cost_cents: 'INTEGER', // what the shop last paid for one
};
const USER_COLUMNS_3 = {
  phone: "TEXT NOT NULL DEFAULT ''",
  email: "TEXT NOT NULL DEFAULT ''",
  can_return: 'INTEGER NOT NULL DEFAULT 0', // may refund returns without a manager
  started_on: "TEXT NOT NULL DEFAULT ''",
};
// sign-in (one shop email, each person's own password): one-time setup codes and shop settings.
// Codes and link tokens are stored only as SHA-256 hashes; each works once and expires.
const SCHEMA_SIGNIN = `
CREATE TABLE IF NOT EXISTS setup_codes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  code_hash  TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  used_at    TEXT
);
CREATE INDEX IF NOT EXISTS setup_codes_code ON setup_codes(code_hash);
CREATE INDEX IF NOT EXISTS setup_codes_token ON setup_codes(token_hash);
CREATE INDEX IF NOT EXISTS setup_codes_user ON setup_codes(user_id);
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL DEFAULT '',
  updated_at TEXT,
  updated_by TEXT NOT NULL DEFAULT ''
);
`;
// every logged action keeps the stable staff id (the name can change later)
const EVENT_COLUMNS = { user_id: 'INTEGER' };

const addColumns = (db, table, cols) => {
  const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
  for (const [col, def] of Object.entries(cols)) if (!have.has(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
};

// one-off tidying of older databases: old job names, and a customer record for every online customer
function migrate3(db) {
  db.exec(`UPDATE users SET duty = 'fulfillment' WHERE duty = 'counter'; UPDATE users SET duty = 'inventory' WHERE duty = 'stock';`);
  const loose = db.prepare("SELECT id, customer_name, customer_phone, customer_email, created_at FROM orders WHERE customer_id IS NULL AND customer_phone <> '' ORDER BY created_at").all();
  if (!loose.length) return;
  const find = db.prepare('SELECT id FROM customers WHERE phone = ?');
  const add = db.prepare("INSERT INTO customers (name, phone, email, notes, created_at, updated_at) VALUES (?, ?, ?, '', ?, ?)");
  const link = db.prepare('UPDATE orders SET customer_id = ? WHERE id = ?');
  const upd = db.prepare("UPDATE customers SET name = ?, email = CASE WHEN ? <> '' THEN ? ELSE email END, updated_at = ? WHERE id = ?");
  db.exec('BEGIN');
  try {
    for (const o of loose) {
      let c = find.get(o.customer_phone);
      if (!c) { const r = add.run(o.customer_name, o.customer_phone, o.customer_email || '', o.created_at, o.created_at); c = { id: Number(r.lastInsertRowid) }; }
      else upd.run(o.customer_name, o.customer_email || '', o.customer_email || '', o.created_at, c.id);
      link.run(c.id, o.id);
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  const have = new Set(db.prepare('PRAGMA table_info(products)').all().map((c) => c.name));
  for (const [col, def] of Object.entries(PRODUCT_COLUMNS)) if (!have.has(col)) db.exec(`ALTER TABLE products ADD COLUMN ${col} ${def}`);
  const haveU = new Set(db.prepare('PRAGMA table_info(users)').all().map((c) => c.name));
  for (const [col, def] of Object.entries(USER_COLUMNS)) if (!haveU.has(col)) db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_staff_no ON users(staff_no) WHERE staff_no IS NOT NULL');
  db.exec(SCHEMA_2);
  db.exec(SCHEMA_3);
  addColumns(db, 'orders', ORDER_COLUMNS);
  addColumns(db, 'products', PRODUCT_COLUMNS_3);
  addColumns(db, 'users', USER_COLUMNS_3);
  addColumns(db, 'shifts', SHIFT_COLUMNS);
  db.exec(SCHEMA_SIGNIN);
  addColumns(db, 'events', EVENT_COLUMNS);
  db.exec('CREATE INDEX IF NOT EXISTS events_user ON events(user_id)');
  db.exec('CREATE INDEX IF NOT EXISTS orders_channel ON orders(channel, paid_at)');
  db.exec('CREATE INDEX IF NOT EXISTS orders_customer ON orders(customer_id)');
  migrate3(db);
  return db;
}

// Run fn inside one write transaction; roll back on any error.
function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// who is acting in this request (set once the person is signed in), so every event carries their id
const actor = new AsyncLocalStorage();
function logEvent(db, { type, orderId = null, user = '', detail = '', userId }) {
  const store = actor.getStore();
  const uid = userId !== undefined ? userId : store && store.uid ? store.uid : null;
  db.prepare('INSERT INTO events (at, user_name, order_id, type, detail, user_id) VALUES (?, ?, ?, ?, ?, ?)')
    .run(new Date().toISOString(), user, orderId, type, detail, uid == null ? null : Number(uid));
}

// a stock move that has already been applied to products.qty (for the item's history)
function logMove(db, productId, change, kind, { ref = '', user = '', note = '', reason = '' } = {}) {
  const p = db.prepare('SELECT qty FROM products WHERE id = ?').get(String(productId));
  db.prepare('INSERT INTO stock_moves (at, product_id, change, kind, reason, note, ref, user_name, qty_after) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(new Date().toISOString(), String(productId), change, kind, reason, note, ref, user, p ? p.qty : null);
}

module.exports = { openDb, tx, logEvent, logMove, actor };
