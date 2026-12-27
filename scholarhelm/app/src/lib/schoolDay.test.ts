// Checkpoint 3: the School Day Arc maths and the choice of registration state.
import { describe, expect, it } from 'vitest';
import {
  arcFraction, arcPath, arcPoint, busWords, chordWidth, clock, clockAt, dayState, dayWindow, initialsOf, jmMinutes, minutesOf,
  type FamilyDay,
} from './schoolDay';

// Jamaica is UTC-5 all year (no summer time).
const at = (hhmm: string, date = '2026-12-16') => new Date(`${date}T${hhmm}:00-05:00`);

const LESSONS = [
  { starts_at: '07:48:00', ends_at: '08:30:00', subject: 'English', room: 'Room 4' },
  { starts_at: '10:00:00', ends_at: '10:45:00', subject: 'Mathematics', room: 'Room 12' },
  { starts_at: '14:30:00', ends_at: '15:15:00', subject: 'Chemistry', room: null },
];

function day(over: Partial<FamilyDay> = {}): FamilyDay {
  return {
    date: '2026-12-16',
    student: { id: 's1', first_name: 'Jayden', last_name: 'Reid', class: '10A', grade: 10, school: 'Little London High', school_code: 'LLH' },
    school_day: true, reason: null, reason_name: null, next_school_day: '2026-12-17',
    lessons: LESSONS, mark: null, note: null, bus: null, ...over,
  };
}

describe('school day › arc maths', () => {
  it('reads times and Jamaica minutes', () => {
    expect(minutesOf('07:48:00')).toBe(468);
    expect(minutesOf('15:15')).toBe(915);
    expect(jmMinutes(at('10:15'))).toBe(615);
    expect(clock(615)).toBe('10:15 AM');
    expect(clock(915)).toBe('3:15 PM');
    expect(clock(720)).toBe('12:00 PM');
    expect(clock(5)).toBe('12:05 AM');
    expect(clockAt('2026-12-16T13:05:00Z')).toBe('8:05 AM');
  });

  it('the day runs from the first lesson to the last, from the timetable', () => {
    expect(dayWindow(LESSONS)).toEqual({ start: 468, end: 915 });
    expect(dayWindow([])).toBeNull();
  });

  it('puts the orb at the start, the middle, the end, and clamps outside the day', () => {
    expect(arcFraction(468, 468, 915)).toBe(0);
    expect(arcFraction(691.5, 468, 915)).toBeCloseTo(0.5);
    expect(arcFraction(915, 468, 915)).toBe(1);
    expect(arcFraction(300, 468, 915)).toBe(0); // before school
    expect(arcFraction(1200, 468, 915)).toBe(1); // after dismissal
    expect(arcFraction(500, 600, 600)).toBe(0); // no length: never divides by zero
  });

  it('draws a semicircle over the top: left end, top, right end', () => {
    const l = arcPoint(0, 100, 100, 80);
    const top = arcPoint(0.5, 100, 100, 80);
    const r = arcPoint(1, 100, 100, 80);
    expect(l.x).toBeCloseTo(20); expect(l.y).toBeCloseTo(100);
    expect(top.x).toBeCloseTo(100); expect(top.y).toBeCloseTo(20);
    expect(r.x).toBeCloseTo(180); expect(r.y).toBeCloseTo(100);
    expect(arcPoint(-1, 100, 100, 80)).toEqual(arcPoint(0, 100, 100, 80));
    expect(arcPath(0, 1, 100, 100, 80)).toBe('M 20.00 100.00 A 80 80 0 0 1 180.00 100.00');
  });

  it('the widest line inside the arc narrows towards the top', () => {
    expect(chordWidth(0, 150, 8)).toBeCloseTo(284);
    expect(chordWidth(100, 150, 8)).toBeLessThan(chordWidth(50, 150, 8));
    expect(chordWidth(200, 150, 8)).toBe(0);
  });
});

describe('school day › registration states', () => {
  it('Present / On time: green, the register time, "Safe in class" and the lesson now', () => {
    const s = dayState(day({ mark: { status: 'present', minutes_late: null, register_at: '2026-12-16T12:48:00Z', marked_at: '2026-12-16T12:48:00Z' } }), at('10:15'));
    expect(s.kind).toBe('present');
    expect(s.tone).toBe('present');
    expect(s.pill).toBe('Present · On time');
    expect(s.pillTime).toBe('7:48 AM');
    expect(s.headline).toBe('Safe in class');
    expect(s.line1).toBe('Mathematics\u00a0·\u00a0Room\u00a012');
    expect(s.line2).toBe('All clear today');
    expect(s.fillTone).toBe('present');
    expect(s.fill).toBeCloseTo((615 - 468) / (915 - 468));
    expect(s.orb).toBeCloseTo(s.fill);
    expect(s.orbLabel).toBe('10:15 AM');
  });

  it('between lessons it names the next one', () => {
    const s = dayState(day({ mark: { status: 'present', minutes_late: null, register_at: null, marked_at: null } }), at('09:00'));
    expect(s.line1).toBe('Next: Mathematics at 10:00 AM');
    expect(s.pillTime).toBeNull(); // no time recorded: none shown, none invented
  });

  it('Late: orange, the minutes late and when the mark was saved', () => {
    const s = dayState(day({ mark: { status: 'late', minutes_late: 12, register_at: '2026-12-16T12:48:00Z', marked_at: '2026-12-16T13:02:00Z' } }), at('10:15'));
    expect(s.kind).toBe('late');
    expect(s.tone).toBe('late');
    expect(s.pill).toBe('Late · 12 min');
    expect(s.pillTime).toBe('8:02 AM');
    expect(s.pillTimeLabel).toBe('Marked late at 8:02 AM');
    expect(s.headline).toBe('Arrived late');
    expect(s.line2).toBe('Marked 12 minutes late at registration');
    expect(s.fillTone).toBe('late');
  });

  it('Absent: red, no fill, and the absence note link', () => {
    const s = dayState(day({ mark: { status: 'absent', minutes_late: null, register_at: '2026-12-16T12:48:00Z', marked_at: null } }), at('10:15'));
    expect(s.kind).toBe('absent');
    expect(s.tone).toBe('absent');
    expect(s.pill).toBe('Absent');
    expect(s.headline).toBe('Not in school today');
    expect(s.action).toBe('absence-note');
    expect(s.fill).toBe(0);
  });

  it('an excused absence is calm and neutral', () => {
    const s = dayState(day({ mark: { status: 'excused', minutes_late: null, register_at: null, marked_at: null } }), at('10:15'));
    expect(s.kind).toBe('excused');
    expect(s.tone).toBe('neutral');
  });

  it('before school: neutral, the orb at sunrise, the first lesson', () => {
    const s = dayState(day(), at('06:50'));
    expect(s.kind).toBe('before');
    expect(s.tone).toBe('neutral');
    expect(s.pillTime).toBe('7:48 AM');
    expect(s.headline).toBe('Not at school yet');
    expect(s.line1).toBe('First: English at 7:48 AM');
    expect(s.orb).toBe(0);
    expect(s.orbLabel).toBeNull();
  });

  it('school has started but the register is not in yet: neutral', () => {
    const s = dayState(day(), at('08:10'));
    expect(s.kind).toBe('waiting');
    expect(s.tone).toBe('neutral');
    expect(s.headline).toBe('School has started');
    expect(s.line1).toBe('English\u00a0·\u00a0Room\u00a04');
    expect(s.fill).toBe(0);
  });

  it("after dismissal (checked out): neutral pill, today's mark as a word and colour", () => {
    const s = dayState(day({ mark: { status: 'late', minutes_late: 5, register_at: null, marked_at: null } }), at('16:00'));
    expect(s.kind).toBe('after');
    expect(s.tone).toBe('neutral');
    expect(s.headline).toBe("School's out");
    expect(s.line1).toBe('Dismissed at 3:15 PM');
    expect(s.line2).toBe('Late today, 5 min');
    expect(s.line2Tone).toBe('late');
    expect(s.orb).toBe(1);
    expect(s.fill).toBe(1);
    const none = dayState(day(), at('16:00'));
    expect(none.line2).toBe('No register today');
    expect(none.fill).toBe(0);
  });

  it('no school today: weekend, holiday and between terms, with the next school day', () => {
    const weekend = dayState(day({ school_day: false, reason: 'weekend', lessons: [], next_school_day: '2026-12-21' }), at('10:15', '2026-12-19'));
    expect(weekend.kind).toBe('no_school');
    expect(weekend.headline).toBe('No school today');
    expect(weekend.line1).toBe("It's the weekend");
    expect(weekend.line2).toBe('Back on Monday 21 December 2026');
    expect(weekend.window).toBeNull();
    expect(weekend.orb).toBeNull();
    const holiday = dayState(day({ school_day: false, reason: 'holiday', reason_name: 'Christmas Day', lessons: [] }), at('10:15', '2026-12-25'));
    expect(holiday.line1).toBe('Christmas Day');
    const brk = dayState(day({ school_day: false, reason: 'term_break', lessons: [], next_school_day: null }), at('10:15', '2026-12-28'));
    expect(brk.line1).toBe('Between terms');
    expect(brk.line2).toBe('');
    // A register on a day that is not a school day does not turn it into one.
    expect(dayState(day({ school_day: false, reason: 'weekend', mark: { status: 'present', minutes_late: null, register_at: null, marked_at: null } }), at('10:15')).kind).toBe('no_school');
  });

  it('a school day with no timetable: calm, no times; a register still shows', () => {
    const s = dayState(day({ lessons: [] }), at('10:15'));
    expect(s.kind).toBe('unknown');
    expect(s.window).toBeNull();
    expect(s.orb).toBeNull();
    const marked = dayState(day({ lessons: [], mark: { status: 'present', minutes_late: null, register_at: null, marked_at: null } }), at('10:15'));
    expect(marked.kind).toBe('present');
    expect(marked.orb).toBeNull();
    expect(marked.line1).toBe('');
  });
});

describe('school day › bus strip and initials', () => {
  const bus = { bus: 'Bus 9', route: 'Little London', direction: 'from_school' as const, departs: '15:15:00', trip_status: null, delay_minutes: null };
  it('never says "On time" without a live trip', () => {
    expect(busWords(bus)).toEqual({ departs: 'Departs 3:15 PM', status: null, tone: 'neutral' });
    expect(busWords({ ...bus, trip_status: 'active' }).status).toBe('On time');
    expect(busWords({ ...bus, trip_status: 'active', delay_minutes: 7 }).status).toBe('About 7 min late');
    expect(busWords({ ...bus, trip_status: 'cancelled' }).status).toBe('Cancelled today');
    expect(busWords({ ...bus, departs: null }).departs).toBeNull();
  });
  it('initials', () => {
    expect(initialsOf('Jayden', 'Reid')).toBe('JR');
  });
});
