/**
 * Opening hours and the live open/closed status, always computed in America/New_York.
 * Pure functions: pass a Date in, get plain data out. Tested in tests/hours.test.js.
 */
export const STORE_TIME_ZONE = 'America/New_York';

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Hours by weekday, 0 = Sunday. null = closed.
 * Mon–Fri 7:30 am–4:30 pm, Sat 7:30 am–12:00 pm, Sun closed.
 * [Owner to confirm Sunday and holiday hours, and any seasonal changes.]
 */
export const HOURS = [
  null,
  ['07:30', '16:30'],
  ['07:30', '16:30'],
  ['07:30', '16:30'],
  ['07:30', '16:30'],
  ['07:30', '16:30'],
  ['07:30', '12:00'],
];

/**
 * Dates the store is closed even though the weekday has hours, as 'YYYY-MM-DD' in New York.
 * Empty until the owner supplies holiday hours.
 */
export const CLOSURES = [];

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const formatters = new Map();

function formatter(timeZone) {
  if (!formatters.has(timeZone)) {
    formatters.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      weekday: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    }));
  }
  return formatters.get(timeZone);
}

/** Wall-clock parts of `date` in the store's time zone. */
export function zonedParts(date, timeZone = STORE_TIME_ZONE) {
  const parts = {};
  for (const p of formatter(timeZone).formatToParts(date)) parts[p.type] = p.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: SHORT_DAYS.indexOf(parts.weekday),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
  };
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** '16:30' -> '4:30 pm', '12:00' -> '12:00 pm', '07:30' -> '7:30 am'. */
export function formatTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`;
}

/** Calendar date `offset` days after the given New York date, as 'YYYY-MM-DD' (no clock math). */
function isoDate({ year, month, day }, offset = 0) {
  const d = new Date(Date.UTC(year, month - 1, day + offset));
  return d.toISOString().slice(0, 10);
}

/**
 * Open/closed status at `date`.
 * @returns {{ open: boolean, weekday: number, label: string, closes?: string,
 *            opens?: { weekday: number, time: string, offset: number } }}
 * Labels: "Open now · until 4:30 pm", "Opens today 7:30 am", "Opens Monday 7:30 am".
 */
export function getStatus(date = new Date(), { hours = HOURS, closures = CLOSURES, timeZone = STORE_TIME_ZONE } = {}) {
  const now = zonedParts(date, timeZone);
  const minutes = now.hour * 60 + now.minute;
  const closed = new Set(closures);
  const today = closed.has(isoDate(now)) ? null : hours[now.weekday];

  if (today && minutes >= toMinutes(today[0]) && minutes < toMinutes(today[1])) {
    return { open: true, weekday: now.weekday, closes: today[1], label: `Open now · until ${formatTime(today[1])}` };
  }

  for (let offset = 0; offset <= 14; offset++) {
    const weekday = (now.weekday + offset) % 7;
    const slot = closed.has(isoDate(now, offset)) ? null : hours[weekday];
    if (!slot) continue;
    if (offset === 0 && minutes >= toMinutes(slot[0])) continue; // today's opening has passed
    const when = offset === 0 ? 'today' : WEEKDAYS[weekday];
    return {
      open: false,
      weekday: now.weekday,
      opens: { weekday, time: slot[0], offset },
      label: `Opens ${when} ${formatTime(slot[0])}`,
    };
  }
  return { open: false, weekday: now.weekday, label: 'Closed' };
}

/** Milliseconds until the next whole minute, so the status flips right on time. */
export function msUntilNextMinute(date = new Date()) {
  return 60_000 - (date.getTime() % 60_000) + 25;
}
