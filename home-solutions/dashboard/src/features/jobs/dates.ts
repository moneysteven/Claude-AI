import { formatDay, jamaicaDateKey } from "@/lib/format";

/** A DB `date` ("2026-12-05") is a Jamaica calendar day: anchor it at noon Jamaica time before formatting. */
export const dayDate = (key: string) => new Date(`${key}T12:00:00-05:00`);
export const dayLabel = (key: string) => formatDay(dayDate(key));

const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Monday..Sunday of the current Jamaica week, as date keys. */
export function thisWeek(): { from: string; to: string } {
  const today = jamaicaDateKey();
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  const from = addDays(today, -((dow + 6) % 7));
  return { from, to: addDays(from, 6) };
}

/** "Today", "Tomorrow", "Yesterday" or the weekday date. */
export function relDay(key: string, lower = false): string {
  const today = jamaicaDateKey();
  const w = (s: string) => (lower ? s.toLowerCase() : s);
  if (key === today) return w("Today");
  if (key === addDays(today, 1)) return w("Tomorrow");
  if (key === addDays(today, -1)) return w("Yesterday");
  return dayLabel(key);
}

export const isPast = (key: string) => key < jamaicaDateKey();
