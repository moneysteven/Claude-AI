// Dates, times and money in the house style: "Monday 7 December 2026", "7:42 am",
// "J$6,000.00". All dates and times are shown in Jamaica time.
const TZ = 'America/Jamaica';

/** Today's date in Jamaica as YYYY-MM-DD. */
export function todayJm(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function toDate(value: string | Date): Date {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00-05:00`) : new Date(value);
}

/** "Monday 7 December 2026" (weekday, DD Month YYYY, Jamaica time) from a YYYY-MM-DD date or a timestamp. */
export function formatDay(value: string | Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(toDate(value));
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('weekday')} ${get('day')} ${get('month')} ${get('year')}`;
}

/** "7:42 am" from a timestamp or an "HH:MM[:SS]" time of day. */
export function formatTime(value: string | Date): string {
  let h: number;
  let m: number;
  if (typeof value === 'string' && /^\d{2}:\d{2}/.test(value)) {
    h = Number(value.slice(0, 2));
    m = Number(value.slice(3, 5));
  } else {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(value));
    h = Number(parts.find((p) => p.type === 'hour')?.value);
    m = Number(parts.find((p) => p.type === 'minute')?.value);
  }
  const suffix = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** "J$6,000.00" */
export function formatMoney(amount: number): string {
  return `J$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "92.9%" or "No data yet". */
export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'No data yet';
  return `${Number(value).toFixed(1).replace(/\.0$/, '')}%`;
}

/** "Good morning" / "Good afternoon" / "Good evening", by Jamaica time. */
export function greeting(now: Date = new Date()): string {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(now));
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** "2 hours ago", "Yesterday", or the date ("Tuesday 1 December 2026"). */
export function relativeTime(value: string | Date, now: Date = new Date()): string {
  const diff = (now.getTime() - new Date(value).getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hour${Math.floor(diff / 3600) === 1 ? '' : 's'} ago`;
  if (diff < 172800) return 'Yesterday';
  return formatDay(value instanceof Date ? value : value);
}

/** "Overdue", "Due today", "Due tomorrow" or "Due Thursday 10 December 2026". */
/**
 * How pressing a piece of homework is, for its colour (28 December 2026): done (green), late (red),
 * soon (due today or tomorrow: orange) or later (no colour). The solid status colours only.
 */
export type DueTone = 'done' | 'late' | 'soon' | 'later';
export function dueTone(due: string, today: string, done: boolean): DueTone {
  if (done) return 'done';
  if (due < today) return 'late';
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return due <= tomorrow.toISOString().slice(0, 10) ? 'soon' : 'later';
}

export function dueLabel(due: string, today: string): string {
  if (due < today) return 'Overdue';
  if (due === today) return 'Due today';
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  if (due === tomorrow.toISOString().slice(0, 10)) return 'Due tomorrow';
  return `Due ${formatDay(due)}`;
}
