// Calendar date maths on Jamaica business dates ("YYYY-MM-DD" keys). Keys are plain calendar
// dates (no time zone), so all arithmetic is done in UTC to avoid the browser's own zone.
// "Today" always comes from jamaicaDateKey() (America/Jamaica), never the device clock's zone.
import { jamaicaDateKey } from "@/lib/format";

const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isDateKey = (s: string | null | undefined): s is string => !!s && KEY_RE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

const toUTC = (key: string) => new Date(`${key}T00:00:00Z`);
const fromUTC = (d: Date) => d.toISOString().slice(0, 10);

export const todayKey = () => jamaicaDateKey();
export function addDays(key: string, n: number): string {
  const d = toUTC(key);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUTC(d);
}
/** ISO weekday: 1 = Monday … 7 = Sunday */
export const isoDow = (key: string) => ((toUTC(key).getUTCDay() + 6) % 7) + 1;
export const isSunday = (key: string) => isoDow(key) === 7;
export const isPast = (key: string) => key < todayKey();

/** Minutes since midnight, Jamaica time. */
export function jamaicaMinutes(now: Date = new Date()): number {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/Jamaica", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}
const toMin = (hhmm: string) => { const [h = 0, m = 0] = hhmm.split(":").map(Number); return h * 60 + m; };
/** The morning slot ends at noon; the afternoon slot (and a whole day) at closing time. */
export const MORNING_ENDS = "12:00";

/**
 * True when a calendar slot can no longer take a visit: any earlier day, or today once that slot is
 * over (morning after 12:00, afternoon / whole day after `closes`, the day's closing time, default 17:00).
 */
export function isSlotOver(key: string, slot: Slot | null, closes: string | null = "17:00", now: Date = new Date()): boolean {
  const today = jamaicaDateKey(now);
  if (key !== today) return key < today;
  const end = slot === "morning" ? MORNING_ENDS : closes ?? "17:00";
  return jamaicaMinutes(now) >= toMin(end);
}
/** Monday of the key's week (a Sunday belongs to the week that just ended, so its Monday is 6 days back). */
export const weekStart = (key: string) => addDays(key, 1 - isoDow(key));
/** Mon–Sat of the key's week (visits are never on Sundays). */
export const weekDays = (key: string) => Array.from({ length: 6 }, (_, i) => addDays(weekStart(key), i));
/** A Sunday moves to the Monday after (business days only). */
export const businessDay = (key: string) => (isSunday(key) ? addDays(key, 1) : key);

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-JM", { timeZone: "UTC", ...opts });
const fDow = fmt({ weekday: "short" });
const fDay = fmt({ weekday: "short", day: "numeric", month: "short" });
const fLong = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fMonth = fmt({ day: "numeric", month: "short" });
const fMonthYear = fmt({ day: "numeric", month: "short", year: "numeric" });

export const dowLabel = (key: string) => fDow.format(toUTC(key));
export const dayNum = (key: string) => toUTC(key).getUTCDate();
/** "Mon, 7 Dec" */
export const dayLabel = (key: string) => fDay.format(toUTC(key));
/** "Monday, 7 December 2026" */
export const longDayLabel = (key: string) => fLong.format(toUTC(key));
/** "7–12 Dec 2026" */
export function weekLabel(key: string): string {
  const days = weekDays(key);
  const a = days[0]!, b = days[5]!;
  return `${fMonth.format(toUTC(a))} – ${fMonthYear.format(toUTC(b))}`;
}
/** "Today", "Tomorrow", or "Mon, 7 Dec" */
export function relativeDayLabel(key: string): string {
  const t = todayKey();
  if (key === t) return "Today";
  if (key === addDays(t, 1)) return "Tomorrow";
  if (key === addDays(t, -1)) return "Yesterday";
  return dayLabel(key);
}

export const SLOTS = ["morning", "afternoon"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_LABEL: Record<Slot, string> = { morning: "Morning", afternoon: "Afternoon" };

/** key + n calendar months (Postgres semantics: 31 Aug + 6 months = 28/29 Feb). */
export function addMonths(key: string, n: number): string {
  const d = toUTC(key);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return fromUTC(d);
}

/** Same messages the website uses. The database repeats these rules (app.visit_date_problem) and also
 *  refuses any day the branch is closed by its opening hours, with "We don't do visits on <Day>s…". */
export function dateProblem(key: string | null | undefined): string | null {
  if (!isDateKey(key)) return "Please fill in a preferred date.";
  if (isPast(key)) return "Please choose today or a later date.";
  if (key > addMonths(todayKey(), 6)) return "Please choose a date in the next 6 months.";
  if (isSunday(key)) return "We don't do visits on Sundays, please pick another day.";
  return null;
}
