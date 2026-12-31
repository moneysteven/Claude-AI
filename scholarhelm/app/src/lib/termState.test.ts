import { describe, expect, it } from 'vitest';
import { isNoSchool, noSchoolWords, registerReminder, type TermState } from './termState';

// Stage 1 Checkpoint 1, item 2: one shared School Calendar / Term State for every Home screen.
const schoolDay: TermState = { date: '2027-01-13', school_day: true, reason: null, reason_name: null, next_school_day: null };
const between: TermState = { date: '2026-12-31', school_day: false, reason: 'term_break', reason_name: null, next_school_day: '2027-01-06' };
const holiday: TermState = { date: '2026-12-25', school_day: false, reason: 'holiday', reason_name: 'Christmas Day', next_school_day: '2027-01-06' };
const weekend: TermState = { date: '2027-01-09', school_day: false, reason: 'weekend', reason_name: null, next_school_day: '2027-01-11' };
const GRADE_WORDS = /\b(Good|Watch|Support)\b/;

describe('termState', () => {
  it('a school day has no "no school" words, and unknown counts as a school day', () => {
    expect(noSchoolWords(schoolDay)).toBeNull();
    expect(noSchoolWords(null)).toBeNull();
    expect(isNoSchool(schoolDay)).toBe(false);
    expect(isNoSchool(undefined)).toBe(false);
  });
  it('between terms: "No school today", why, and the day school is back', () => {
    const w = noSchoolWords(between)!;
    expect(isNoSchool(between)).toBe(true);
    expect(w.headline).toBe('No school today');
    expect(w.why).toBe('Between terms');
    expect(w.back).toMatch(/^Back on Wednesday 6 January 2027$/);
  });
  it('a named holiday keeps its name; the weekend says so', () => {
    expect(noSchoolWords(holiday)!.why).toBe('Christmas Day');
    expect(noSchoolWords(weekend)!.why).toBe("It's the weekend");
    expect(noSchoolWords({ ...holiday, next_school_day: null })!.back).toBe('');
  });
  it('register reminders are neutral words, never the grade words', () => {
    expect(registerReminder(schoolDay, false)).toBe('Not taken yet');
    expect(registerReminder(schoolDay, true)).toBe('Done');
    expect(registerReminder(between, false)).toBe('No school today');
    for (const s of [registerReminder(schoolDay, false), registerReminder(schoolDay, true), registerReminder(between, false)]) {
      expect(s).not.toMatch(GRADE_WORDS);
    }
  });
});
