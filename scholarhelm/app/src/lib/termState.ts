// One shared School Calendar / Term State for every Home screen (owner's all-in-one prompt,
// Stage 1 Checkpoint 1, item 2; Thursday 31 December 2026).
//
// The server decides whether a day is a school day at the school (public.school_day, and the
// same rule inside public.family_day for the parent's Home): the weekend, a public holiday, a
// school holiday on the school's calendar, or between terms. Every Home screen (parent, student,
// teacher, admin) and the Register read it here and word it the same way, so a holiday never
// shows a live class, an untaken register or a register reminder.
//
// Register reminders never use the grade words (Good, Watch, Support) or the grade colours:
// they are neutral words in the neutral colour (registerReminder below).
import { formatDay } from './format';
import { t } from './i18n';

export type NoSchoolReason = 'weekend' | 'holiday' | 'term_break';

/** Today at the school, as the server says (the same fields as public.family_day). */
export interface TermState {
  date: string;
  school_day: boolean;
  reason: NoSchoolReason | null;
  reason_name: string | null;
  next_school_day: string | null;
}

/** The words for a day with no school: "No school today", why, and when school is back. */
export interface NoSchoolWords { headline: string; why: string; back: string }

/** How a day with no school is worded on every Home screen and the Register. Null on a school day. */
export function noSchoolWords(day: TermState | null | undefined): NoSchoolWords | null {
  if (!day || day.school_day) return null;
  const why = day.reason === 'weekend' ? t('day.weekend') : day.reason === 'term_break' ? t('day.termBreak') : (day.reason_name ?? t('day.head.noSchool'));
  return {
    headline: t('day.head.noSchool'),
    why,
    back: day.next_school_day ? t('day.backOn', { date: formatDay(day.next_school_day) }) : '',
  };
}

/** True only when the server has said today is not a school day (unknown counts as a school day, as before). */
export function isNoSchool(day: TermState | null | undefined): boolean {
  return !!day && !day.school_day;
}

/**
 * The register reminder, in neutral words (never Good, Watch or Support): "Not taken yet", or on a
 * day with no school "No school today".
 */
export function registerReminder(day: TermState | null | undefined, taken: boolean): string {
  if (isNoSchool(day)) return t('day.head.noSchool');
  return taken ? t('pill.done') : t('term.notTakenYet');
}
