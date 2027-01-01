// The student's homework, PEP, CSEC and CAPE, and SBA tracker (Stage 1, Checkpoint 3, item 5;
// Friday 1 January 2027): one status per piece of work, and countdowns to exams and SBA stages.
export type TrackStatus = 'assigned' | 'dueSoon' | 'submitted' | 'graded' | 'overdue';

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Graded beats submitted; submitted beats late; due today, tomorrow or the day after is "due soon". */
export function trackStatus(due: string, today: string, submitted: boolean, graded: boolean): TrackStatus {
  if (graded) return 'graded';
  if (submitted) return 'submitted';
  if (due < today) return 'overdue';
  if (due <= addDays(today, 2)) return 'dueSoon';
  return 'assigned';
}

/** Whole days from today to a date (0 today, negative when past). */
export function daysUntil(day: string, today: string): number {
  return Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
}

export interface Milestone { key: string; kind: 'exam' | 'sba'; title: string; detail: string | null; on: string }

/** Upcoming exams and SBA stages, soonest first, today and later only, at most `max`. */
export function upcomingMilestones(items: Milestone[], today: string, max = 6): Milestone[] {
  return items.filter((m) => m.on >= today).sort((a, b) => a.on.localeCompare(b.on) || a.title.localeCompare(b.title)).slice(0, max);
}
