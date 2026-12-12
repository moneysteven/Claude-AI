"use strict";
/*
  StreetLight Bar & Grill: website + dashboard server.

    npm install
    cp .env.example .env     (set ADMIN_PASSWORD and SESSION_SECRET)
    npm start

  Website:   http://localhost:4000
  Dashboard: http://localhost:4000/admin
*/
const path = require("path");
try { require("dotenv").config({ path: path.join(__dirname, ".env") }); } catch (e) { /* dotenv is optional */ }

const crypto = require("crypto");
const express = require("express");
const cookieSession = require("cookie-session");
const store = require("./lib/store");
const { SECTIONS, OCCASIONS, EVENT_TYPES, sanitizeSection, str, email: cleanEmail, date: cleanDate, time: cleanTime } = require("./lib/content");
const notify = require("./lib/notify");
const whatsapp = require("./lib/whatsapp");
const H = require("./public/js/hours");

const PORT = Number(process.env.PORT) || 4000;
const PROD = process.env.NODE_ENV === "production";

let ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
if (!ADMIN_PASSWORD) {
  ADMIN_PASSWORD = crypto.randomBytes(9).toString("base64url");
  console.warn("\n  No ADMIN_PASSWORD in .env, so here is a temporary one for this run: " + ADMIN_PASSWORD + "\n");
}
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

const app = express();
app.disable("x-powered-by");
if (PROD) app.set("trust proxy", 1);

app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join("; ")
  });
  next();
});
app.use(express.json({ limit: "400kb" }));
app.use(cookieSession({
  name: "sl_session",
  keys: [SESSION_SECRET],
  httpOnly: true,
  sameSite: "strict",
  secure: PROD,
  maxAge: 12 * 60 * 60 * 1000
}));

/* ---------- Helpers ---------- */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function limiter(max, windowMs) {
  const hits = new Map();
  setInterval(() => { const t = Date.now(); hits.forEach((h, k) => { if (t > h.reset) hits.delete(k); }); }, windowMs).unref();
  return (req, res, next) => {
    const t = Date.now(), key = req.ip;
    let h = hits.get(key);
    if (!h || t > h.reset) { h = { n: 0, reset: t + windowMs }; hits.set(key, h); }
    if (++h.n > max) return res.status(429).json({ error: "Too many attempts. Please wait a little and try again." });
    next();
  };
}

function publicSite() {
  const c = store.getContent();
  return Object.assign({}, c, {
    booking: Object.assign({}, c.booking, { endpoint: "/api/bookings" }),
    order: { endpoint: "/api/orders", whatsapp: (c.order && c.order.whatsapp) || "" },
    eventRequests: { endpoint: "/api/event-requests" },
    newsletter: { endpoint: "/api/subscribe" }
  });
}

// Shared by the public form and the dashboard. The public form is held to
// real opening hours; staff can enter anything sensible.
function checkBooking(b, opts) {
  b = b || {};
  const site = store.getContent();
  const now = H.venueNow(site.timeZone);
  const max = (site.booking && site.booking.maxGuests) || 10;
  const date = cleanDate(b.date), time = cleanTime(b.time);
  if (!date) return { error: "Choose a date." };
  if (!time) return { error: "Choose a time." };
  if (opts.public) {
    const bk = site.booking || {};
    const lead = bk.leadDays == null ? 1 : Math.min(14, Math.max(0, Number(bk.leadDays) || 0));
    const last = H.addDays(now.date, bk.daysAhead || 60);
    if (date < H.addDays(now.date, lead)) return { error: lead === 1 ? "Tables are booked at least a day ahead. For today, please call us." : "Tables are booked at least " + lead + " days ahead. Please call us for sooner." };
    if (date > last) return { error: "Choose a date within the next " + (bk.daysAhead || 60) + " days." };
    if (H.slotsFor(site, date, now).indexOf(time) === -1) return { error: "That time isn’t available any more. Please choose another." };
  }
  const g = String(b.guests || "").trim();
  let guests;
  if (/^\d{1,3}$/.test(g) && Number(g) >= 1 && Number(g) <= (opts.public ? max : 500)) guests = String(Number(g));
  else if (/^\d{1,3}\+$/.test(g)) guests = g;
  else return { error: "Choose how many guests." };
  const name = str(b.name, 80);
  if (!name) return { error: "Add the name for the booking." };
  const phone = str(b.phone, 25);
  if (phone.replace(/\D/g, "").length < 7 || /[^\d+()\-.\s]/.test(phone)) return { error: "Add a phone number we can reach you on." };
  const email = b.email ? cleanEmail(b.email) : "";
  if (b.email && !email) return { error: "That email address doesn’t look right." };
  const occasion = OCCASIONS.includes(b.occasion) ? b.occasion : "";
  return { value: { date, time, guests, name, phone, email, occasion, notes: str(b.notes, 500) } };
}

function checkContact(b) {
  const name = str(b.name, 80);
  if (!name) return { error: "Add your name." };
  const phone = str(b.phone, 25);
  if (phone.replace(/\D/g, "").length < 7 || /[^\d+()\-.\s]/.test(phone)) return { error: "Add a phone number we can reach you on." };
  const email = b.email ? cleanEmail(b.email) : "";
  if (b.email && !email) return { error: "That email address doesn’t look right." };
  return { value: { name, phone, email } };
}

// The plates on offer today: out of season, a plate shows its stand-in instead.
function platesOn(site, month) {
  return (site.plates || []).map((p) => (p.offSeason && !H.inSeason(p, month) ? Object.assign({ soldOut: p.soldOut }, p.offSeason) : p));
}

// An order is a number of plates of each dish, to eat in (on a plate) or take out (in a box),
// at a time we're open.
function checkOrder(b) {
  b = b || {};
  const site = store.getContent();
  const now = H.venueNow(site.timeZone);
  const how = ["dine-in", "take-out"].includes(b.how) ? b.how : "";
  if (!how) return { error: "Choose dine in or take out." };
  const date = cleanDate(b.date), time = cleanTime(b.time);
  if (!date) return { error: "Choose a day." };
  if (!time) return { error: "Choose a time." };
  const ahead = (site.booking && site.booking.daysAhead) || 60;
  if (date < now.date || date > H.addDays(now.date, ahead)) return { error: "Choose a day within the next " + ahead + " days." };
  if (H.slotsFor(site, date, now).indexOf(time) === -1) return { error: "That time isn’t available any more. Please choose another." };
  const onOffer = platesOn(site, Number(date.slice(5, 7)));
  const counts = new Map();
  for (const it of Array.isArray(b.items) ? b.items.slice(0, 40) : []) {
    const p = onOffer.find((x) => x.dish === str(it && it.dish, 80));
    const n = Number(it && it.plates);
    if (!p) return { error: "One of those dishes isn’t on offer that day. Please check your order." };
    if (p.soldOut) return { error: p.dish + " is sold out for now. Please take it off your order." };
    if (!Number.isInteger(n) || n < 1 || n > 200) return { error: "Choose between 1 and 200 plates of each dish." };
    counts.set(p.dish, Math.min(200, (counts.get(p.dish) || 0) + n));
  }
  if (!counts.size) return { error: "Add at least one plate." };
  const items = [...counts].map(([dish, plates]) => {
    const p = onOffer.find((x) => x.dish === dish);
    return { dish, plates, price: p.price || 0 };
  });
  const total = items.reduce((a, i) => a + i.plates, 0);
  if (total > 500) return { error: "For more than 500 plates, please call us." };
  const who = checkContact(b);
  if (who.error) return who;
  return { value: Object.assign({ how, date, time, items, plates: total, notes: str(b.notes, 500) }, who.value) };
}

// A request for a private event: what it is, roughly when, and for how many.
function checkEventRequest(b) {
  b = b || {};
  const site = store.getContent();
  const now = H.venueNow(site.timeZone);
  const type = EVENT_TYPES.includes(b.type) ? b.type : "";
  if (!type) return { error: "Choose the kind of event." };
  const date = b.date ? cleanDate(b.date) : "";
  if (b.date && (!date || date < now.date)) return { error: "Choose a date from today on, or leave it blank." };
  const g = Number(b.guests);
  if (!Number.isInteger(g) || g < 1 || g > 1000) return { error: "Add roughly how many guests." };
  const who = checkContact(b);
  if (who.error) return who;
  return { value: Object.assign({ type, date, guests: g, message: str(b.message, 1000) }, who.value) };
}

/* ---------- Public ---------- */
// The website reads its content from this script, so dashboard edits are live at once.
app.get("/js/site-data.js", (req, res) => {
  res.type("application/javascript").set("Cache-Control", "no-store");
  res.send("window.SITE = " + JSON.stringify(publicSite()) + ";\n");
});
app.get("/api/site", (req, res) => res.set("Cache-Control", "no-store").json(publicSite()));

app.post("/api/bookings", limiter(8, 60 * 60 * 1000), (req, res) => {
  if (req.body && req.body.company) return res.status(201).json({ ok: true }); // a bot filled the hidden field
  const r = checkBooking(req.body, { public: true });
  if (r.error) return res.status(400).json({ error: r.error });
  const booking = store.addBooking(Object.assign(r.value, { status: "pending", source: "Website" }));
  notify.newBooking(booking, store.getContent()).catch((e) => console.warn("Booking email failed:", e.message));
  res.status(201).json({ ok: true, id: booking.id });
});

app.post("/api/orders", limiter(8, 60 * 60 * 1000), (req, res) => {
  if (req.body && req.body.company) return res.status(201).json({ ok: true }); // a bot filled the hidden field
  const r = checkOrder(req.body);
  if (r.error) return res.status(400).json({ error: r.error });
  const order = store.orders.add(Object.assign(r.value, { status: "new" }));
  notify.newOrder(order, store.getContent()).catch((e) => console.warn("Order email failed:", e.message));
  // The restaurant gets the order on WhatsApp from the server, so the customer never leaves the website.
  whatsapp.newOrder(order, store.getContent()).catch((e) => console.warn("Order WhatsApp failed:", e.message));
  res.status(201).json({ ok: true, id: order.id });
});

app.post("/api/event-requests", limiter(6, 60 * 60 * 1000), (req, res) => {
  if (req.body && req.body.company) return res.status(201).json({ ok: true });
  const r = checkEventRequest(req.body);
  if (r.error) return res.status(400).json({ error: r.error });
  const ev = store.eventRequests.add(Object.assign(r.value, { status: "new" }));
  notify.newEventRequest(ev, store.getContent()).catch((e) => console.warn("Event request email failed:", e.message));
  res.status(201).json({ ok: true, id: ev.id });
});

app.post("/api/subscribe", limiter(10, 60 * 60 * 1000), (req, res) => {
  const email = cleanEmail(req.body && req.body.email);
  if (!email || !EMAIL.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  store.addSubscriber(email);
  res.json({ ok: true });
});

/* ---------- Dashboard sign-in ---------- */
const hash = (s) => crypto.createHash("sha256").update(String(s)).digest();
app.post("/api/admin/login", limiter(10, 15 * 60 * 1000), (req, res) => {
  const ok = crypto.timingSafeEqual(hash(req.body && req.body.password), hash(ADMIN_PASSWORD));
  if (!ok) return res.status(401).json({ error: "That password isn’t right." });
  req.session.admin = true;
  res.json({ ok: true });
});
app.post("/api/admin/logout", (req, res) => { req.session = null; res.json({ ok: true }); });
app.get("/api/admin/me", (req, res) => {
  const signedIn = !!(req.session && req.session.admin);
  res.json(signedIn ? { signedIn, whatsappAlerts: whatsapp.enabled() } : { signedIn });
});

app.use("/api/admin", (req, res, next) => {
  if (!(req.session && req.session.admin)) return res.status(401).json({ error: "Please sign in." });
  if (req.method !== "GET" && !req.is("application/json")) return res.status(415).json({ error: "Expected JSON." });
  res.set("Cache-Control", "no-store");
  next();
});

/* ---------- Dashboard: content ---------- */
app.get("/api/admin/content", (req, res) => res.json(store.getContent()));
app.put("/api/admin/content/:section", (req, res) => {
  const section = req.params.section;
  if (!SECTIONS.includes(section)) return res.status(404).json({ error: "Unknown section." });
  const r = sanitizeSection(section, req.body && req.body.value);
  if (r.error) return res.status(400).json({ error: r.error });
  store.setSection(section, r.value);
  res.json({ ok: true, value: r.value });
});

/* ---------- Dashboard: bookings ---------- */
const STATUSES = ["pending", "confirmed", "seated", "declined", "cancelled", "no-show"];
const SOURCES = ["Website", "Phone", "WhatsApp", "Walk-in", "Email"];

app.get("/api/admin/bookings", (req, res) => res.json(store.listBookings()));
app.post("/api/admin/bookings", (req, res) => {
  const r = checkBooking(req.body, { public: false });
  if (r.error) return res.status(400).json({ error: r.error });
  const source = SOURCES.includes(req.body.source) ? req.body.source : "Phone";
  const status = STATUSES.includes(req.body.status) ? req.body.status : "confirmed";
  res.status(201).json(store.addBooking(Object.assign(r.value, { status, source, staffNote: str(req.body.staffNote, 300), table: str(req.body.table, 20) })));
});
app.patch("/api/admin/bookings/:id", (req, res) => {
  const cur = store.getBooking(req.params.id);
  if (!cur) return res.status(404).json({ error: "That booking no longer exists." });
  const b = req.body || {};
  const patch = {};
  if ("status" in b) { if (!STATUSES.includes(b.status)) return res.status(400).json({ error: "Unknown status." }); patch.status = b.status; }
  if ("staffNote" in b) patch.staffNote = str(b.staffNote, 300);
  if ("table" in b) patch.table = str(b.table, 20);
  if (["date", "time", "guests", "name", "phone", "email", "occasion", "notes"].some((k) => k in b)) {
    const r = checkBooking(Object.assign({}, cur, b), { public: false });
    if (r.error) return res.status(400).json({ error: r.error });
    Object.assign(patch, r.value);
  }
  res.json(store.updateBooking(cur.id, patch));
});
app.delete("/api/admin/bookings/:id", (req, res) => {
  if (!store.deleteBooking(req.params.id)) return res.status(404).json({ error: "That booking no longer exists." });
  res.json({ ok: true });
});

/* ---------- Dashboard: orders and event requests ---------- */
// Both are lists the team works through: change the status, add a note, or delete.
function recordRoutes(path, rows, statuses, gone, sort) {
  app.get("/api/admin/" + path, (req, res) => res.json(rows.list().sort(sort)));
  app.patch("/api/admin/" + path + "/:id", (req, res) => {
    if (!rows.get(req.params.id)) return res.status(404).json({ error: gone });
    const b = req.body || {}, patch = {};
    if ("status" in b) { if (!statuses.includes(b.status)) return res.status(400).json({ error: "Unknown status." }); patch.status = b.status; }
    if ("staffNote" in b) patch.staffNote = str(b.staffNote, 300);
    res.json(rows.update(req.params.id, patch));
  });
  app.delete("/api/admin/" + path + "/:id", (req, res) => {
    if (!rows.remove(req.params.id)) return res.status(404).json({ error: gone });
    res.json({ ok: true });
  });
}
recordRoutes("orders", store.orders, ["new", "confirmed", "ready", "collected", "cancelled"], "That order no longer exists.",
  (a, b) => (a.date + a.time).localeCompare(b.date + b.time));
recordRoutes("event-requests", store.eventRequests, ["new", "contacted", "booked", "declined"], "That request no longer exists.",
  (a, b) => b.createdAt.localeCompare(a.createdAt));

/* ---------- Dashboard: subscribers ---------- */
app.get("/api/admin/subscribers", (req, res) => res.json(store.listSubscribers()));
app.get("/api/admin/subscribers.csv", (req, res) => {
  const rows = [["email", "joined"]].concat(store.listSubscribers().map((s) => [s.email, s.createdAt.slice(0, 10)]));
  const csv = rows.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&") + '"').join(",")).join("\r\n");
  res.type("text/csv").attachment("streetlight-subscribers.csv").send(csv);
});
app.delete("/api/admin/subscribers/:email", (req, res) => {
  store.removeSubscriber(String(req.params.email).toLowerCase());
  res.json({ ok: true });
});

app.use("/api", (req, res) => res.status(404).json({ error: "Not found." }));

/* ---------- Static files ---------- */
app.use(express.static(path.join(__dirname, "public"), {
  setHeaders(res, file) {
    if (/\.(webp|jpg|png|svg)$/.test(file)) res.set("Cache-Control", "public, max-age=604800");
  }
}));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, "public", "404.html")));

app.listen(PORT, () => {
  console.log("StreetLight is running.");
  console.log("  Website:   http://localhost:" + PORT);
  console.log("  Dashboard: http://localhost:" + PORT + "/admin");
  console.log("  Data:      " + store.dir);
  console.log("  Order WhatsApp alerts: " + (whatsapp.enabled() ? "on (" + whatsapp.provider() + ")" : "off (see README, Order alerts on WhatsApp)"));
});
