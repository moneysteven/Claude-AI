// Working-time age of a quote (DASHBOARD-BRIEF §4: "amber after 4 working hours, red after 1 working day").
// Working hours come from settings.hours ({"mon":["09:00","17:00"], …, "sun":null}), America/Jamaica.
// Jamaica keeps UTC-5 all year (no daylight saving), so a fixed offset is exact.
import { useEffect, useState } from "react";

export type Hours = Partial<Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", [string, string] | null>>;
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const JM_OFFSET_MS = -5 * 3600_000;

const toMin = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return (h ?? 0) * 60 + (m ?? 0); };

/** Parse settings.hours defensively (anything malformed counts as closed). */
export function parseHours(v: unknown): Hours {
  const out: Hours = {};
  if (!v || typeof v !== "object") return out;
  for (const d of DAYS) {
    const x = (v as Record<string, unknown>)[d];
    if (Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "string" && /^\d{1,2}:\d{2}$/.test(x[0]) && /^\d{1,2}:\d{2}$/.test(x[1])) out[d] = [x[0], x[1]];
    else out[d] = null;
  }
  return out;
}

/** Length of one working day in minutes: the longest open day in settings.hours (Mon–Fri 9–5 ⇒ 480). */
export function workingDayMinutes(hours: Hours): number {
  let max = 0;
  for (const d of DAYS) { const x = hours[d]; if (x) max = Math.max(max, toMin(x[1]) - toMin(x[0])); }
  return max;
}

/** Working minutes between two instants, counting only the opening hours of each Jamaica day. */
export function workingMinutesBetween(from: Date, to: Date, hours: Hours): number {
  if (!(to > from)) return 0;
  // Jamaica "wall clock" in ms (treat as UTC for day arithmetic)
  const a = from.getTime() + JM_OFFSET_MS, b = to.getTime() + JM_OFFSET_MS;
  const DAY = 86_400_000;
  let total = 0;
  for (let dayStart = Math.floor(a / DAY) * DAY; dayStart < b; dayStart += DAY) {
    const dow = DAYS[new Date(dayStart).getUTCDay()]!;
    const span = hours[dow];
    if (!span) continue;
    const open = dayStart + toMin(span[0]) * 60_000, close = dayStart + toMin(span[1]) * 60_000;
    const s = Math.max(open, a), e = Math.min(close, b);
    if (e > s) total += (e - s) / 60_000;
  }
  return Math.floor(total);
}

export type AgeTone = "ok" | "amber" | "red";

/** amber ≥ 4 working hours, red ≥ 1 working day. */
export function ageTone(minutes: number, hours: Hours): AgeTone {
  const day = workingDayMinutes(hours) || 480;
  if (minutes >= day) return "red";
  if (minutes >= 240) return "amber";
  return "ok";
}

/** "35m", "3h 20m", "1d 2h" (working time; 1d = one working day). */
export function formatWorkingAge(minutes: number, hours: Hours): string {
  const day = workingDayMinutes(hours) || 480;
  if (minutes < 60) return `${minutes}m`;
  if (minutes < day) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  const d = Math.floor(minutes / day), rest = Math.floor((minutes % day) / 60);
  return rest ? `${d}d ${rest}h` : `${d}d`;
}

/** Re-render every `ms` (the age timers tick once a minute). */
export function useNow(ms = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), ms); return () => window.clearInterval(t); }, [ms]);
  return now;
}
