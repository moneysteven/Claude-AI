/**
 * Live open/closed status (brief 3.11), always computed in America/New_York, never the visitor's
 * zone. Pure: pass a Date in, get { open, label, nextChange } out. Tested in tests/hours.test.js.
 */
export const STORE_TIME_ZONE = 'America/New_York';

/**
 * Hours by weekday, 0 = Sunday, null = closed.
 * Monday to Friday 7:30 am–4:30 pm, Saturday 7:30 am–12:00 pm, Sunday closed.
 * [Owner to confirm Sunday and holiday hours, and seasonal hour changes.]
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

/** Extra closed dates as 'YYYY-MM-DD' (New York). Empty until the owner supplies holiday hours. */
export const CLOSURES = [];

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const formatters = new Map();

function formatter(timeZone) {
  if (!formatters.has(timeZone)) {
    formatters.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    }));
  }
  return formatters.get(timeZone);
}

/** Wall-clock parts of `date` in `timeZone`. */
export function zonedParts(date, timeZone = STORE_TIME_ZONE) {
  const p = {};
  for (const part of formatter(timeZone).formatToParts(date)) p[part.type] = part.value;
  return {
    year: Number(p.year), month: Number(p.month), day: Number(p.day),
    weekday: SHORT_DAYS.indexOf(p.weekday), hour: Number(p.hour) % 24, minute: Number(p.minute),
  };
}

/** The instant at which the wall clock in `timeZone` reads the given date and time. */
export function zonedTime({ year, month, day, hour, minute }, timeZone = STORE_TIME_ZONE) {
  const wanted = Date.UTC(year, month - 1, day, hour, minute);
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const p = zonedParts(new Date(guess), timeZone);
    const diff = wanted - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    if (diff === 0) break;
    guess += diff;
  }
  return new Date(guess);
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** '16:30' -> '4:30', '07:30' -> '7:30', '12:00' -> 'noon' (the brief's label style). */
export function spokenTime(hhmm) {
  if (hhmm === '12:00') return 'noon';
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')}`;
}

/** Calendar date `offset` days after a New York date (no clock maths). */
function shiftDate({ year, month, day }, offset) {
  const d = new Date(Date.UTC(year, month - 1, day + offset));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}
const iso = ({ year, month, day }) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/**
 * Status at `date`.
 *   open on a weekday        "Open now · until 4:30"
 *   open on Saturday         "Open now · until noon"
 *   closed, opens today      "Opens today at 7:30"
 *   closed, opens tomorrow   "Opens tomorrow at 7:30"
 *   Saturday afternoon/Sunday "Opens Monday at 7:30"
 * @returns {{ open: boolean, label: string, nextChange: Date }}
 */
export function getStatus(date = new Date(), { hours = HOURS, closures = CLOSURES, timeZone = STORE_TIME_ZONE } = {}) {
  const now = zonedParts(date, timeZone);
  const minutes = now.hour * 60 + now.minute;
  const closed = new Set(closures);
  const slotFor = (offset) => {
    const d = shiftDate(now, offset);
    return closed.has(iso(d)) ? null : hours[(now.weekday + offset) % 7];
  };
  const at = (offset, hhmm) => {
    const d = shiftDate(now, offset);
    const [hour, minute] = hhmm.split(':').map(Number);
    return zonedTime({ ...d, hour, minute }, timeZone);
  };

  const today = slotFor(0);
  if (today && minutes >= toMinutes(today[0]) && minutes < toMinutes(today[1])) {
    return { open: true, label: `Open now · until ${spokenTime(today[1])}`, nextChange: at(0, today[1]) };
  }
  for (let offset = 0; offset <= 21; offset++) {
    const slot = slotFor(offset);
    if (!slot || (offset === 0 && minutes >= toMinutes(slot[0]))) continue;
    const weekday = (now.weekday + offset) % 7;
    let when;
    if (offset === 0) when = 'today';
    else if (weekday === 1 && (now.weekday === 6 || now.weekday === 0)) when = 'Monday'; // the weekend
    else if (offset === 1) when = 'tomorrow';
    else when = WEEKDAYS[weekday];
    return { open: false, label: `Opens ${when} at ${spokenTime(slot[0])}`, nextChange: at(offset, slot[0]) };
  }
  return { open: false, label: '', nextChange: new Date(date.getTime() + 864e5) };
}
