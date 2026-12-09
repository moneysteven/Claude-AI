// A small file-backed data store: one JSON file per collection in DATA_DIR.
//
// Each collection is loaded once and kept in memory; every change is written
// straight back to disk (to a temporary file first, then renamed over the
// old one, so a crash mid-write can never leave a half-written file).
// Node runs this code on a single thread, so two requests can't interleave
// inside one write.
//
// This comfortably handles a sales team's worth of customers and history.
// If Sealand ever outgrows it, only this file needs replacing with a real
// database: the rest of the app only uses the functions exported here.
//
// Arrays returned by all() are the live cache: treat them as read-only and
// change records only through insert/update/remove.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// A relative DATA_DIR is taken from the app folder, whatever folder the
// server happens to be started from.
const DATA_DIR = path.resolve(__dirname, "..", process.env.DATA_DIR || "data");
fs.mkdirSync(DATA_DIR, { recursive: true });

function filePath(name) {
  return path.join(DATA_DIR, `${name}.json`);
}

function readFile(name, fallback) {
  try {
    const raw = fs.readFileSync(filePath(name), "utf8");
    return raw.trim() ? JSON.parse(raw) : fallback;
  } catch (err) {
    if (err.code === "ENOENT") return fallback;
    throw new Error(`Could not read ${filePath(name)}: ${err.message}`);
  }
}

function writeFile(name, data) {
  const target = filePath(name);
  const tmp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, target);
}

function newId(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

const collections = new Map();

function collection(name, prefix) {
  if (collections.has(name)) return collections.get(name);

  let rows = null;
  let byId = null;

  function load() {
    if (!rows) {
      rows = readFile(name, []);
      byId = new Map(rows.map((r) => [r.id, r]));
    }
  }

  function save() {
    writeFile(name, rows);
  }

  const api = {
    all() {
      load();
      return rows;
    },
    get(id) {
      load();
      return (id && byId.get(id)) || null;
    },
    find(predicate) {
      load();
      return rows.find(predicate) || null;
    },
    filter(predicate) {
      load();
      return rows.filter(predicate);
    },
    insert(data) {
      load();
      const now = new Date().toISOString();
      const row = { id: newId(prefix), createdAt: now, updatedAt: now, ...data };
      rows.push(row);
      byId.set(row.id, row);
      save();
      return row;
    },
    insertMany(list) {
      load();
      const now = new Date().toISOString();
      const created = list.map((data) => ({ id: newId(prefix), createdAt: now, updatedAt: now, ...data }));
      for (const row of created) {
        rows.push(row);
        byId.set(row.id, row);
      }
      if (created.length) save();
      return created;
    },
    update(id, changes) {
      load();
      const row = byId.get(id);
      if (!row) return null;
      Object.assign(row, changes, { id, updatedAt: new Date().toISOString() });
      save();
      return row;
    },
    // Bookkeeping changes (such as QuickBooks sync status) that shouldn't
    // count as someone editing the record: updatedAt stays as it was.
    patch(id, changes) {
      load();
      const row = byId.get(id);
      if (!row) return null;
      Object.assign(row, changes, { id });
      save();
      return row;
    },
    // Apply changes (an object, or a function of the row returning one) to
    // every matching row, then write once. Returns how many rows changed.
    updateWhere(predicate, changes) {
      load();
      const now = new Date().toISOString();
      let count = 0;
      for (const row of rows) {
        if (predicate(row)) {
          Object.assign(row, typeof changes === "function" ? changes(row) : changes, { updatedAt: now });
          count++;
        }
      }
      if (count) save();
      return count;
    },
    remove(id) {
      load();
      if (!byId.has(id)) return false;
      rows = rows.filter((r) => r.id !== id);
      byId.delete(id);
      save();
      return true;
    },
    removeWhere(predicate) {
      load();
      const before = rows.length;
      rows = rows.filter((r) => !predicate(r));
      if (rows.length !== before) {
        byId = new Map(rows.map((r) => [r.id, r]));
        save();
      }
      return before - rows.length;
    },
  };

  collections.set(name, api);
  return api;
}

// Small key/value settings file (e.g. when the last reminder email went out).
const meta = {
  get(key) {
    return readFile("meta", {})[key];
  },
  set(key, value) {
    const data = readFile("meta", {});
    data[key] = value;
    writeFile("meta", data);
  },
};

module.exports = {
  DATA_DIR,
  users: collection("users", "USR"),
  customers: collection("customers", "CUS"),
  leads: collection("leads", "LEAD"),
  deals: collection("deals", "DEAL"),
  activities: collection("activities", "ACT"),
  tasks: collection("tasks", "TASK"),
  sales: collection("sales", "SALE"),
  aiChats: collection("ai_chats", "CHAT"),
  aiActions: collection("ai_actions", "CARD"),
  meta,
};
