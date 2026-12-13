// Dates in a business's own time zone (PHASE-1-BRIEF.md §3). "Today" is the date on the business's wall clock, which
// is not the server's and not UTC; days are not always 24 hours long (daylight saving), so day boundaries are found
// from the time zone's real offset at that moment. Shared by the browser and the server.
const fmtCache = new Map();
function parts(timeZone, date) {
  let f = fmtCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    fmtCache.set(timeZone, f);
  }
  const o = {};
  for (const p of f.formatToParts(date)) if (p.type !== 'literal') o[p.type] = Number(p.value);
  return o;
}

const pad = (n, w = 2) => String(n).padStart(w, '0');
const ymd = (y, m, d) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;

// The business's date at that moment: "2026-03-08".
export function businessToday(timeZone, now = new Date()) {
  const p = parts(timeZone, now);
  return ymd(p.year, p.month, p.day);
}

// The business's wall-clock time at that moment: { hour, minute }.
export function businessClock(timeZone, now = new Date()) {
  const p = parts(timeZone, now);
  return { hour: p.hour, minute: p.minute };
}

// Minutes the zone is ahead of UTC at that moment (-300 for New York in winter, -240 in summer).
export function zoneOffsetMinutes(timeZone, date) {
  const p = parts(timeZone, date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

// The moment a business day starts (local midnight, or the first moment after it on a day that skips midnight).
export function startOfBusinessDay(dateText, timeZone) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
  if (!m) throw new RangeError('expected YYYY-MM-DD');
  const guessUtc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // Two passes settle the offset even when it changes near midnight.
  let t = guessUtc - zoneOffsetMinutes(timeZone, new Date(guessUtc)) * 60000;
  t = guessUtc - zoneOffsetMinutes(timeZone, new Date(t)) * 60000;
  if (businessToday(timeZone, new Date(t)) !== dateText) t += 3600000;   // midnight did not exist that day
  return new Date(t);
}

export function addDays(dateText, n) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
  if (!m) throw new RangeError('expected YYYY-MM-DD');
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n));
  return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

// Hours in that business day (23, 24 or 25).
export function businessDayHours(dateText, timeZone) {
  return (startOfBusinessDay(addDays(dateText, 1), timeZone) - startOfBusinessDay(dateText, timeZone)) / 3600000;
}

// "Saturday 14 March, 9:14 am" style text in the business's zone, in the person's language.
export function formatDateTime(date, timeZone, locale = 'en') {
  return new Intl.DateTimeFormat(locale, { timeZone, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(date);
}

export function formatDate(date, timeZone, locale = 'en') {
  return new Intl.DateTimeFormat(locale, { timeZone, day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}
