// Date helpers. Every "which day is it" question is answered in the
// business's own timezone (STORE_TIMEZONE), so a follow-up due "today" means
// today in Jamaica even when the server runs on UTC.
//
// Calendar days are passed around as "YYYY-MM-DD" strings, which compare and
// sort correctly as plain strings.

const { TIMEZONE } = require("./config");

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

function parts(date) {
  const out = {};
  for (const p of partsFormatter.formatToParts(date)) out[p.type] = p.value;
  return out;
}

// The local calendar day of an instant (Date, ISO string or epoch ms).
function localDate(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const p = parts(d);
  return `${p.year}-${p.month}-${p.day}`;
}

function localHour(value = new Date()) {
  return Number(parts(value instanceof Date ? value : new Date(value)).hour);
}

function today() {
  return localDate(new Date());
}

const DAY_MS = 86400000;

function toUtcNoon(day) {
  return Date.parse(`${day}T12:00:00Z`);
}

function isDay(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toUtcNoon(value));
}

function addDays(day, n) {
  return new Date(toUtcNoon(day) + n * DAY_MS).toISOString().slice(0, 10);
}

function addMonths(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1, 12));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0, 12)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

// Whole days from a to b (positive when b is later).
function daysBetween(a, b) {
  return Math.round((toUtcNoon(b) - toUtcNoon(a)) / DAY_MS);
}

function monthKey(day) {
  return day.slice(0, 7);
}

function startOfMonth(day) {
  return `${day.slice(0, 7)}-01`;
}

function endOfMonth(day) {
  return addDays(addMonths(startOfMonth(day), 1), -1);
}

function daysInMonth(day) {
  return Number(endOfMonth(day).slice(8, 10));
}

// The last `count` month keys ending with the month of `day`, oldest first.
function lastMonths(day, count) {
  const keys = [];
  for (let i = count - 1; i >= 0; i--) keys.push(monthKey(addMonths(startOfMonth(day), -i)));
  return keys;
}

const monthLabelFormatter = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const monthYearFormatter = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

function monthLabel(key, withYear = false) {
  const d = new Date(`${key}-01T12:00:00Z`);
  return (withYear ? monthYearFormatter : monthLabelFormatter).format(d);
}

// Reporting periods offered in report filters.
const PERIODS = [
  { key: "this-month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "this-quarter", label: "This quarter" },
  { key: "last-quarter", label: "Last quarter" },
  { key: "this-year", label: "This year" },
  { key: "last-year", label: "Last year" },
  { key: "last-90", label: "Last 90 days" },
  { key: "custom", label: "Custom dates" },
];

function quarterStart(day) {
  const [y, m] = day.split("-").map(Number);
  const qm = Math.floor((m - 1) / 3) * 3 + 1;
  return `${y}-${String(qm).padStart(2, "0")}-01`;
}

function resolvePeriod(key, from, to, ref = today()) {
  const year = ref.slice(0, 4);
  switch (key) {
    case "last-month": {
      const s = addMonths(startOfMonth(ref), -1);
      return { key, from: s, to: endOfMonth(s) };
    }
    case "this-quarter": {
      const s = quarterStart(ref);
      return { key, from: s, to: addDays(addMonths(s, 3), -1) };
    }
    case "last-quarter": {
      const s = addMonths(quarterStart(ref), -3);
      return { key, from: s, to: addDays(addMonths(s, 3), -1) };
    }
    case "this-year":
      return { key, from: `${year}-01-01`, to: `${year}-12-31` };
    case "last-year": {
      const y = Number(year) - 1;
      return { key, from: `${y}-01-01`, to: `${y}-12-31` };
    }
    case "last-90":
      return { key, from: addDays(ref, -89), to: ref };
    case "custom":
      if (isDay(from) && isDay(to) && from <= to) return { key, from, to };
      return resolvePeriod("this-month", null, null, ref);
    default:
      return { key: "this-month", from: startOfMonth(ref), to: endOfMonth(ref) };
  }
}

// How many months' worth of a monthly target a period covers: each calendar
// month touched contributes the share of its days that fall in the period.
function monthsCovered(from, to) {
  let total = 0;
  let cursor = startOfMonth(from);
  while (cursor <= to) {
    const mStart = cursor < from ? from : cursor;
    const mEnd = endOfMonth(cursor) > to ? to : endOfMonth(cursor);
    total += (daysBetween(mStart, mEnd) + 1) / daysInMonth(cursor);
    cursor = addMonths(cursor, 1);
  }
  return total;
}

const dayFormatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dayShortFormatter = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: TIMEZONE,
});

// Format a calendar day or an ISO timestamp for display.
function fmtDate(value, { short = false } = {}) {
  if (!value) return "";
  const day = isDay(value) ? value : localDate(value);
  if (!day) return "";
  const d = new Date(toUtcNoon(day));
  return short && day.slice(0, 4) === today().slice(0, 4) ? dayShortFormatter.format(d) : dayFormatter.format(d);
}

function fmtDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : dateTimeFormatter.format(d);
}

// "today", "yesterday", "in 3 days", "12 days ago"
function relativeDay(day, ref = today()) {
  if (!day) return "";
  const diff = daysBetween(ref, isDay(day) ? day : localDate(day));
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}

// Value for an <input type="datetime-local"> showing local time now.
function localDateTimeInput(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const o = {};
  for (const x of p) o[x.type] = x.value;
  return `${o.year}-${o.month}-${o.day}T${o.hour}:${o.minute}`;
}

// Turn a datetime-local value (entered in business time) back into an ISO
// instant. Works out the timezone offset for that moment so daylight-saving
// zones are handled too.
function fromLocalDateTimeInput(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value || "");
  if (!m) return null;
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const shown = localDateTimeInput(new Date(asUtc));
  const sm = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(shown);
  const shownUtc = Date.UTC(+sm[1], +sm[2] - 1, +sm[3], +sm[4], +sm[5]);
  const offset = shownUtc - asUtc;
  return new Date(asUtc - offset).toISOString();
}

module.exports = {
  localDate,
  localHour,
  today,
  isDay,
  addDays,
  addMonths,
  daysBetween,
  monthKey,
  startOfMonth,
  endOfMonth,
  lastMonths,
  monthLabel,
  PERIODS,
  resolvePeriod,
  monthsCovered,
  fmtDate,
  fmtDateTime,
  relativeDay,
  localDateTimeInput,
  fromLocalDateTimeInput,
};
