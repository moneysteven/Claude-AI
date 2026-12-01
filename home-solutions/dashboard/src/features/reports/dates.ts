// Date ranges for Reports. All keys are Jamaica business dates "YYYY-MM-DD" (America/Jamaica,
// never the browser's zone); arithmetic is done on UTC midnight so DST elsewhere cannot shift a day.
import { jamaicaDateKey } from "@/lib/format";

const toUtc = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1)); };
const toKey = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (key: string, n: number) => { const d = toUtc(key); d.setUTCDate(d.getUTCDate() + n); return toKey(d); };
export const daysBetween = (a: string, b: string) => Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / 86_400_000);
export const isDateKey = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(toUtc(v).getTime());

export type PresetId = "today" | "week" | "7d" | "month" | "30d" | "90d" | "year" | "custom";
export const PRESETS: Array<{ id: Exclude<PresetId, "custom">; label: string }> = [
  { id: "today", label: "Today" }, { id: "week", label: "This week" }, { id: "7d", label: "Last 7 days" },
  { id: "month", label: "This month" }, { id: "30d", label: "Last 30 days" }, { id: "90d", label: "Last 90 days" }, { id: "year", label: "This year" }
];

export function presetRange(id: Exclude<PresetId, "custom">, today = jamaicaDateKey()): { from: string; to: string } {
  const d = toUtc(today);
  switch (id) {
    case "today": return { from: today, to: today };
    case "week": { const dow = (d.getUTCDay() + 6) % 7; return { from: addDays(today, -dow), to: today }; } // Monday start
    case "7d": return { from: addDays(today, -6), to: today };
    case "month": return { from: `${today.slice(0, 7)}-01`, to: today };
    case "30d": return { from: addDays(today, -29), to: today };
    case "90d": return { from: addDays(today, -89), to: today };
    case "year": return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}

const fmt = new Intl.DateTimeFormat("en-JM", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const fmtShort = new Intl.DateTimeFormat("en-JM", { timeZone: "UTC", day: "numeric", month: "short" });
const fmtDow = new Intl.DateTimeFormat("en-JM", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" });
/** "1 Dec 2026" for a date key (no timezone shift). */
export const keyLabel = (key: string) => fmt.format(toUtc(key));
export const keyShort = (key: string) => fmtShort.format(toUtc(key));
export const keyDay = (key: string) => fmtDow.format(toUtc(key));
export const rangeLabel = (from: string, to: string) => (from === to ? keyLabel(from) : `${keyLabel(from)} – ${keyLabel(to)}`);

/** "2 h 15 min", "45 min", "3 days 4 h". */
export function minutesLabel(mins: number | null): string {
  if (mins === null || !Number.isFinite(mins)) return "—";
  const m = Math.round(mins);
  if (m < 60) return `${m} min`;
  if (m < 60 * 24) { const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} min` : `${h} h`; }
  const days = Math.floor(m / 1440), h = Math.round((m % 1440) / 60);
  return h ? `${days} ${days === 1 ? "day" : "days"} ${h} h` : `${days} ${days === 1 ? "day" : "days"}`;
}

export const pct = (part: number, whole: number): number | null => (whole > 0 ? (part / whole) * 100 : null);
export const pctLabel = (v: number | null) => (v === null ? "—" : `${v >= 10 || v === 0 ? Math.round(v) : v.toFixed(1)}%`);
