"use strict";
/*
  Tiny file-based storage: content.json (what the website shows),
  bookings.json, orders.json, events.json (event requests) and subscribers.json. Writes are atomic (temp file + rename),
  which is plenty for a single restaurant on one server.
*/
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const vm = require("vm");
const { SECTIONS, sanitizeSection } = require("./content");

const DIR = process.env.DATA_DIR || path.join(__dirname, "..", "data");
const SEED = path.join(__dirname, "..", "public", "js", "site-data.js");
fs.mkdirSync(DIR, { recursive: true });

function read(name, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(DIR, name), "utf8")); } catch (e) { return fallback; }
}
function write(name, data) {
  const file = path.join(DIR, name);
  const tmp = file + "." + process.pid + "." + Date.now() + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

// First run: start from the sample content in public/js/site-data.js.
function seedContent() {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(SEED, "utf8"), sandbox, { timeout: 1000 });
  const raw = JSON.parse(JSON.stringify(sandbox.window.SITE || {}));
  const out = { name: raw.name || "StreetLight Bar & Grill", timeZone: raw.timeZone || "America/Jamaica" };
  SECTIONS.forEach((s) => { out[s] = sanitizeSection(s, raw[s]).value; });
  return out;
}

let content = read("content.json", null);
if (!content) { content = seedContent(); write("content.json", content); }
else {
  // Sections added in a later version of the site start from the sample content.
  // The seven nightly specials became plates served every day, keeping any edits.
  const oldWeek = content.week !== undefined;
  if (oldWeek) {
    if (content.plates === undefined && Array.isArray(content.week)) content.plates = sanitizeSection("plates", content.week).value;
    delete content.week;
  }
  const missing = SECTIONS.filter((s) => content[s] === undefined);
  // The bar's old three fixed lists become sections.
  const oldBar = content.bar !== undefined && !Array.isArray(content.bar);
  if (oldBar) content.bar = sanitizeSection("bar", content.bar).value;
  if (missing.length) {
    const seed = seedContent();
    missing.forEach((s) => { content[s] = seed[s]; });
  }
  // The Christmas closing notice that came with the sample content was taken off the site.
  const oldNotice = content.notice && /^Closed Christmas Day and Boxing Day\./.test(content.notice.text || "");
  if (oldNotice) content.notice = { text: "", until: "" };
  // Online bookings start a day ahead unless the dashboard says otherwise.
  const noLead = content.booking && content.booking.leadDays === undefined;
  if (noLead) content.booking.leadDays = 1;
  if (missing.length || oldBar || oldWeek || oldNotice || noLead) write("content.json", content);
}
let bookings = read("bookings.json", []);
let subscribers = read("subscribers.json", []);

// Orders and event requests: a list of records saved to one file each.
function records(file) {
  let rows = read(file, []);
  return {
    list: () => rows.slice(),
    get: (id) => rows.find((r) => r.id === id),
    add(r) {
      const rec = Object.assign({ id: crypto.randomUUID(), createdAt: new Date().toISOString(), staffNote: "" }, r);
      rows.push(rec);
      write(file, rows);
      return rec;
    },
    update(id, patch) {
      const i = rows.findIndex((r) => r.id === id);
      if (i === -1) return null;
      rows[i] = Object.assign({}, rows[i], patch, { updatedAt: new Date().toISOString() });
      write(file, rows);
      return rows[i];
    },
    remove(id) {
      const n = rows.length;
      rows = rows.filter((r) => r.id !== id);
      if (rows.length !== n) write(file, rows);
      return rows.length !== n;
    }
  };
}

module.exports = {
  dir: DIR,
  orders: records("orders.json"),
  eventRequests: records("events.json"),
  getContent: () => content,
  setSection(section, value) {
    content = Object.assign({}, content, { [section]: value });
    write("content.json", content);
    return content;
  },

  listBookings: () => bookings.slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
  getBooking: (id) => bookings.find((b) => b.id === id),
  addBooking(b) {
    const rec = Object.assign({ id: crypto.randomUUID(), createdAt: new Date().toISOString(), staffNote: "", table: "" }, b);
    bookings.push(rec);
    write("bookings.json", bookings);
    return rec;
  },
  updateBooking(id, patch) {
    const i = bookings.findIndex((b) => b.id === id);
    if (i === -1) return null;
    bookings[i] = Object.assign({}, bookings[i], patch, { updatedAt: new Date().toISOString() });
    write("bookings.json", bookings);
    return bookings[i];
  },
  deleteBooking(id) {
    const n = bookings.length;
    bookings = bookings.filter((b) => b.id !== id);
    if (bookings.length !== n) write("bookings.json", bookings);
    return bookings.length !== n;
  },

  listSubscribers: () => subscribers.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  addSubscriber(email) {
    if (subscribers.some((s) => s.email === email)) return false;
    subscribers.push({ email, createdAt: new Date().toISOString() });
    write("subscribers.json", subscribers);
    return true;
  },
  removeSubscriber(email) {
    const n = subscribers.length;
    subscribers = subscribers.filter((s) => s.email !== email);
    if (subscribers.length !== n) write("subscribers.json", subscribers);
    return subscribers.length !== n;
  }
};
