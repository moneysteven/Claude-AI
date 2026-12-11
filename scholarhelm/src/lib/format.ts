/**
 * House style (Part 1):
 *  - "Thursday 10 December 2026"; "10 December 2026" when a date stands alone;
 *    never month first, never drop the year when a date stands alone.
 *  - "7:44 am", always Jamaica time (America/Jamaica, UTC-5, no daylight saving).
 *  - "J$20,000".
 */

export const JAMAICA_TZ = 'America/Jamaica';

type Parts = { weekday: string; day: string; month: string; year: string; hour: string; minute: string; dayPeriod: string };

const partsFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: JAMAICA_TZ,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

function parts(d: Date): Parts {
  const out: Record<string, string> = {};
  for (const p of partsFormat.formatToParts(d)) out[p.type] = p.value;
  return out as unknown as Parts;
}

/** "7:44 am" */
export function formatTime(d: Date): string {
  const p = parts(d);
  return `${p.hour}:${p.minute} ${p.dayPeriod.toLowerCase().replace(/\./g, '')}`;
}

/** "Thursday 10 December 2026" */
export function formatDateLong(d: Date): string {
  const p = parts(d);
  return `${p.weekday} ${p.day} ${p.month} ${p.year}`;
}

/** "10 December 2026" (a date standing alone always keeps its year). */
export function formatDate(d: Date): string {
  const p = parts(d);
  return `${p.day} ${p.month} ${p.year}`;
}

/**
 * "Thursday 10 December": only inside a sentence or an eyebrow, where the
 * weekday makes the date clear and it falls in the current school term.
 */
export function formatDayMonth(d: Date): string {
  const p = parts(d);
  return `${p.weekday} ${p.day} ${p.month}`;
}

const weekdayShort = new Intl.DateTimeFormat('en-GB', { timeZone: JAMAICA_TZ, weekday: 'short' });

/** Weekday short label for charts: "Mon". */
export function formatWeekdayShort(d: Date): string {
  return weekdayShort.format(d);
}

/** Hour of the day in Jamaica (0–23). */
export function jamaicaHour(d: Date): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: JAMAICA_TZ, hour: 'numeric', hour12: false }).format(d)) % 24;
}

/** True on Saturday or Sunday in Jamaica. */
export function isWeekend(d: Date): boolean {
  const w = weekdayShort.format(d);
  return w === 'Sat' || w === 'Sun';
}

/** "J$20,000" or "J$1,250.50". Amounts are held in cents so sums stay exact. */
export function formatMoney(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100);
  const rest = abs % 100;
  const whole = dollars.toLocaleString('en-GB');
  return `${sign}J$${whole}${rest ? '.' + String(rest).padStart(2, '0') : ''}`;
}

/** Correct plurals: plural(1, 'student') → "1 student"; plural(2, 'student') → "2 students". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "Good morning" before noon, "Good afternoon" before 6 pm, then "Good evening". */
export function greeting(d: Date): string {
  const h = jamaicaHour(d);
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

/** Whole minutes from a to b, rounded up so "6 min" never undersells the wait. */
export function minutesBetween(a: Date, b: Date): number {
  return Math.max(0, Math.ceil((b.getTime() - a.getTime()) / 60000));
}

/** A whole-number percentage, 0 when there is nothing to count. */
export function percent(n: number, of: number): number {
  return of === 0 ? 0 : Math.round((n / of) * 100);
}

/** A Jamaica wall-clock time on a date, as a real instant (Jamaica is UTC-5 all year). */
export function jamaicaTime(isoDate: string, hhmm: string): Date {
  return new Date(`${isoDate}T${hhmm}:00-05:00`);
}

/** Initials for an avatar: "Kemar Campbell" → "KC". */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase())
    .slice(0, 2)
    .join('');
}

/** "Kerry-Ann Brown" → "Kerry-Ann B." (first name plus last initial). */
export function firstNameLastInitial(name: string): string {
  const [first, ...rest] = name.split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]!.toUpperCase()}.` : (first ?? '');
}

/** "Kemar" → "Kemar’s". */
export function possessive(name: string): string {
  return `${name}’s`;
}
