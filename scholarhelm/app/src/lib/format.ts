// Dates, times and money in the house style: "Mon 7 Dec", "7:42 am",
// "J$6,000.00". All times are shown in Jamaica time.
const TZ = 'America/Jamaica';

/** Today's date in Jamaica as YYYY-MM-DD. */
export function todayJm(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** "Mon 7 Dec" from a YYYY-MM-DD date or a timestamp. */
export function formatDay(value: string | Date): string {
  const d = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00-05:00`) : new Date(value);
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('weekday')} ${get('day')} ${get('month')}`;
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

/** "2 hours ago", "Yesterday", or a day. */
export function relativeTime(value: string | Date, now: Date = new Date()): string {
  const diff = (now.getTime() - new Date(value).getTime()) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hour${Math.floor(diff / 3600) === 1 ? '' : 's'} ago`;
  if (diff < 172800) return 'Yesterday';
  return formatDay(value instanceof Date ? value : value);
}

/* ---------- Design v2 formats (design polish v2) ---------- */

function toDate(value: string | Date): Date {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00-05:00`) : new Date(value);
}

/** "8 December 2026" (DD Month YYYY), in Jamaica time. */
export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' }).format(toDate(value));
}

/** "Tuesday 8 December 2026", in Jamaica time. */
export function formatDateLong(value: string | Date): string {
  const d = toDate(value);
  const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long' }).format(d);
  return `${weekday} ${formatDate(d)}`;
}

/** "8 December 2026, 3:23 pm", in Jamaica time. */
export function formatDateTime(value: string | Date): string {
  return `${formatDate(value)}, ${formatTime(value)}`;
}

/** The Jamaica calendar day (YYYY-MM-DD) of any moment. Use instead of toISOString().slice(0, 10), which gives the UTC day. */
export function dayKeyJm(value: Date): string {
  return todayJm(value);
}

/** "SH-2027-T1-000123": the reference number printed on report cards and letters. */
export function formatReference(year: number, term: 1 | 2 | 3, serial: number): string {
  return `SH-${year}-T${term}-${String(serial).padStart(6, '0')}`;
}
