// Helm AI chat, Part 1 (Friday 1 January 2027): "Suggestion chips above the composer on an empty chat,
// tuned to the role and time of day." The questions are the ones Helm AI already answers for each role
// (SUGGESTED in helm.ts), put in a different order for the morning, the afternoon and the evening
// (Jamaica time), with the current screen's own questions first. No new kind of question is added.
import type { StringKey } from '../../lib/i18n';
import { SUGGESTED, type HelmRole } from '../helm';

export type DayPart = 'morning' | 'afternoon' | 'evening';

/** Morning until 12:00, afternoon until 17:00, evening after (minutes after midnight in Jamaica). */
export function dayPart(minutes: number): DayPart {
  return minutes < 12 * 60 ? 'morning' : minutes < 17 * 60 ? 'afternoon' : 'evening';
}

const ORDER: Record<HelmRole, Record<DayPart, StringKey[]>> = {
  parent: {
    morning: ['s3.q.brief', 'helm.q.parent.bus', 'helm.q.parent.timetable', 'helm.q.parent.homework'],
    afternoon: ['helm.q.parent.homework', 'helm.q.parent.summary', 'helm.q.parent.explain', 'helm.q.parent.draft'],
    evening: ['helm.q.parent.homework', 'helm.q.parent.timetable', 'helm.q.parent.summary', 'helm.q.parent.draft'],
  },
  student: {
    morning: ['s3.q.brief', 'helm.q.student.timetable', 'helm.q.student.due', 'helm.q.student.quiz'],
    afternoon: ['helm.q.student.due', 'helm.q.student.tutor', 'helm.q.student.quiz', 'helm.q.student.timetable'],
    evening: ['helm.q.student.due', 'helm.q.student.quiz', 'helm.q.student.tutor', 'helm.q.student.timetable'],
  },
  teacher: {
    morning: ['s3.q.brief', 'helm.q.teacher.absent', 'helm.q.teacher.note', 'helm.q.teacher.below'],
    afternoon: ['helm.q.teacher.below', 'helm.q.teacher.comment', 'helm.q.teacher.note', 'helm.q.teacher.quiz'],
    evening: ['helm.q.teacher.comment', 'helm.q.teacher.quiz', 'helm.q.teacher.below', 'helm.q.teacher.note'],
  },
  school_admin: {
    morning: ['s3.q.brief', 'helm.q.admin.today', 'helm.q.admin.bus', 'helm.q.admin.warning'],
    afternoon: ['helm.q.admin.today', 'helm.q.admin.warning', 'helm.q.admin.trend', 'helm.q.admin.bus'],
    evening: ['helm.q.admin.trend', 'helm.q.admin.warning', 'helm.q.admin.today', 'helm.q.admin.bus'],
  },
};

/** The chips for this role, screen and time: the screen's questions, then the time's, then the rest; at most 6. */
export function suggestionChips(role: HelmRole, minutes: number, screenKeys: StringKey[]): StringKey[] {
  return [...new Set([...screenKeys, ...ORDER[role][dayPart(minutes)], ...SUGGESTED[role]])].slice(0, 6);
}
