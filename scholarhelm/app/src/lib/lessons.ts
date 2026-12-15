// Where the school day is now: the lesson on now, the next one, and how far
// through the current one we are. Times are "HH:MM[:SS]" in Jamaica.
export interface TimedLesson { starts_at: string; ends_at: string }

const TZ = 'America/Jamaica';

export function minutesOf(hhmm: string): number {
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
}

/** Minutes since midnight in Jamaica. */
export function nowMinutesJm(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  return Number(parts.find((p) => p.type === 'hour')?.value) * 60 + Number(parts.find((p) => p.type === 'minute')?.value);
}

export type LessonState = 'done' | 'now' | 'later';

export function lessonState(l: TimedLesson, nowMin: number, isToday: boolean): LessonState {
  if (!isToday) return 'later';
  if (nowMin >= minutesOf(l.ends_at)) return 'done';
  if (nowMin >= minutesOf(l.starts_at)) return 'now';
  return 'later';
}

/** The lesson on now (if any) and the next one after it. Lessons sorted by start. */
export function nowAndNext<T extends TimedLesson>(lessons: T[], nowMin: number): { now: T | null; next: T | null } {
  const now = lessons.find((l) => minutesOf(l.starts_at) <= nowMin && nowMin < minutesOf(l.ends_at)) ?? null;
  const next = lessons.find((l) => minutesOf(l.starts_at) > nowMin) ?? null;
  return { now, next };
}

/** 0 to 100: how far through the lesson. */
export function progressOf(l: TimedLesson, nowMin: number): number {
  const a = minutesOf(l.starts_at);
  const b = minutesOf(l.ends_at);
  return b > a ? Math.max(0, Math.min(100, ((nowMin - a) / (b - a)) * 100)) : 0;
}

export function minutesLeft(l: TimedLesson, nowMin: number): number {
  return Math.max(0, minutesOf(l.ends_at) - nowMin);
}
