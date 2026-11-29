// SQLite storage (Node's built-in node:sqlite, no native build step).
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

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

function logEvent(db, { type, orderId = null, user = '', detail = '' }) {
  db.prepare('INSERT INTO events (at, user_name, order_id, type, detail) VALUES (?, ?, ?, ?, ?)')
    .run(new Date().toISOString(), user, orderId, type, detail);
}

module.exports = { openDb, tx, logEvent };
