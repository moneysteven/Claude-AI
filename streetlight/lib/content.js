"use strict";
/*
  Cleans everything the dashboard sends before it is saved, so the website
  only ever receives well-formed content of a sensible size.
*/

const TAGS = ["V", "VG", "GF", "H"];
const OCCASIONS = ["", "Birthday", "Anniversary", "Date night", "Business", "Private event"];
// The kinds of event someone can ask about on the website.
const EVENT_TYPES = ["Birthday", "Anniversary", "Wedding", "Work event", "Family gathering", "Other"];
const SECTIONS = ["menu", "bar", "plates", "hours", "closedDates", "notice", "goldenHour", "contact", "booking", "festive"];

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const str = (v, max = 300) =>
  String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
const num = (v, max = 10000000) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0;
};
const bool = (v) => v === true;
const time = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : null);
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null);
const months = (a) => (Array.isArray(a) ? [...new Set(a.map(Number).filter((m) => m >= 1 && m <= 12))] : []);
const list = (a, max, fn) => (Array.isArray(a) ? a.slice(0, max).map(fn).filter(Boolean) : []);
// A dish photo's name in public/assets/img, such as "oxtail".
const photo = (v) => (/^[a-z0-9-]{1,40}$/.test(String(v || "")) ? String(v) : "");
const url = (v) => {
  const s = str(v, 300);
  return /^https:\/\/[^\s<>"']+$/i.test(s) ? s : "";
};
const email = (v) => {
  const s = str(v, 120).toLowerCase();
  return /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(s) ? s : "";
};

function item(it) {
  if (!isObj(it)) return null;
  const name = str(it.name, 80);
  if (!name) return null;
  const out = {
    name,
    desc: str(it.desc, 240),
    price: num(it.price),
    tags: Array.isArray(it.tags) ? [...new Set(it.tags.filter((t) => TAGS.includes(t)))] : [],
    fav: bool(it.fav),
    soldOut: bool(it.soldOut)
  };
  if (it.from === true) out.from = true;
  const season = months(it.season);
  if (season.length && season.length < 12) {
    out.season = season;
    const note = str(it.offSeasonNote, 40);
    if (note) out.offSeasonNote = note;
  }
  return out;
}

// The menu and the bar are both lists of titled sections of items.
function sections(v) {
  const used = new Set();
  return list(v, 16, (c, i) => {
    if (!isObj(c)) return null;
    const title = str(c.title, 40);
    if (!title) return null;
    let id = str(c.id, 40).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") || "section-" + (i + 1);
    while (used.has(id)) id += "-2";
    used.add(id);
    return { id, title, note: str(c.note, 200), items: list(c.items, 80, item) };
  });
}

// Before the bar had sections it had three fixed lists. Saved content in
// that shape becomes three sections.
const OLD_BAR = [["cocktails", "Cocktails", ""], ["rum", "Rum shelf", "Per ounce"], ["more", "Beer and more", ""]];
const barSections = (v) =>
  OLD_BAR.filter(([k]) => Array.isArray(v[k]) && v[k].length).map(([id, title, note]) => ({ id, title, note, items: v[id] }));

const sanitizers = {
  menu(v) {
    if (!Array.isArray(v)) return { error: "The menu must be a list of sections." };
    return { value: sections(v) };
  },
  bar(v) {
    if (isObj(v)) v = barSections(v);
    if (!Array.isArray(v)) return { error: "The bar must be a list of sections." };
    return { value: sections(v) };
  },
  // The plates people can order, served every day. The old seven nightly specials
  // (with a "night" line each) clean up into the same shape.
  plates(v) {
    if (!Array.isArray(v)) return { error: "Plates must be a list." };
    const value = list(v, 30, (d) => {
      if (!isObj(d)) return null;
      const dish = str(d.dish, 80);
      if (!dish) return null;
      const out = { dish, desc: str(d.desc, 240), price: num(d.price), photo: photo(d.photo), soldOut: bool(d.soldOut) };
      const season = months(d.season);
      if (season.length && season.length < 12 && isObj(d.offSeason) && str(d.offSeason.dish, 80)) {
        out.season = season;
        out.offSeason = { dish: str(d.offSeason.dish, 80), desc: str(d.offSeason.desc, 240), price: num(d.offSeason.price), photo: photo(d.offSeason.photo) };
      }
      return out;
    });
    return { value };
  },
  hours(v) {
    if (!Array.isArray(v) || v.length !== 7) return { error: "Hours need all seven days." };
    const value = v.map((d) => {
      if (!isObj(d) || d.closed) return null;
      const open = time(d.open), close = time(d.close), kitchen = time(d.kitchen);
      if (!open || !close) return null;
      return { open, close, kitchen: kitchen || close };
    });
    return { value };
  },
  closedDates(v) {
    const seen = new Set();
    const value = list(v, 120, (c) => {
      if (!isObj(c)) return null;
      const d = date(c.date);
      if (!d || seen.has(d)) return null;
      seen.add(d);
      return { date: d, note: str(c.note, 80) };
    }).sort((a, b) => a.date.localeCompare(b.date));
    return { value };
  },
  notice(v) {
    v = isObj(v) ? v : {};
    return { value: { text: str(v.text, 200), until: date(v.until) || "" } };
  },
  goldenHour(v) {
    v = isObj(v) ? v : {};
    const days = Array.isArray(v.days) ? [...new Set(v.days.map(Number).filter((d) => d >= 0 && d <= 6))].sort() : [];
    return { value: { days, time: str(v.time, 30), text: str(v.text, 200) } };
  },
  contact(v) {
    v = isObj(v) ? v : {};
    return {
      value: {
        street: str(v.street, 80),
        area: str(v.area, 80),
        country: str(v.country, 60),
        mapsUrl: url(v.mapsUrl),
        mapsQuery: str(v.mapsQuery, 160),
        phone: str(v.phone, 25).replace(/[^\d+]/g, ""),
        phoneDisplay: str(v.phoneDisplay, 30),
        whatsapp: str(v.whatsapp, 20).replace(/\D/g, ""),
        email: email(v.email),
        eventsEmail: email(v.eventsEmail),
        parking: str(v.parking, 200),
        social: list(v.social, 8, (s) => (isObj(s) && str(s.label, 30) && url(s.url) ? { label: str(s.label, 30), url: url(s.url) } : null))
      }
    };
  },
  festive(v) {
    v = isObj(v) ? v : {};
    const seen = new Set();
    const dates = list(v.dates, 12, (d) => {
      if (!isObj(d)) return null;
      const day = date(d.date), title = str(d.title, 60);
      if (!day || !title || seen.has(day)) return null;
      seen.add(day);
      return { date: day, title, text: str(d.text, 160) };
    }).sort((a, b) => a.date.localeCompare(b.date));
    return {
      value: {
        mode: ["auto", "on", "off"].includes(v.mode) ? v.mode : "auto",
        title: str(v.title, 80),
        text: str(v.text, 300),
        dates
      }
    };
  },
  booking(v) {
    v = isObj(v) ? v : {};
    const slot = [15, 30, 60].includes(Number(v.slotMinutes)) ? Number(v.slotMinutes) : 30;
    return {
      value: {
        slotMinutes: slot,
        lastSlot: time(v.lastSlot) || "22:00",
        maxGuests: Math.min(30, Math.max(1, num(v.maxGuests) || 10)),
        daysAhead: Math.min(365, Math.max(7, num(v.daysAhead) || 60))
      }
    };
  }
};

function sanitizeSection(section, value) {
  if (!SECTIONS.includes(section)) return { error: "Unknown section." };
  return sanitizers[section](value);
}

module.exports = { SECTIONS, OCCASIONS, EVENT_TYPES, TAGS, sanitizeSection, str, email, date, time };
