import { describe, expect, it } from 'vitest';
import { percentOf, scoreError } from '../grades/Classes';
import { bySubject } from '../grades/Marks';
import { dueLabel } from '../learning/Homework';
import { isoWeekday, weekDates } from '../learning/Timetable';
import { isNowJm } from '../home/rows';
import { exceptionsFrom } from '../attendance/data';

describe('gradebook checks', () => {
  it('validates typed scores', () => {
    expect(scoreError('', 20)).toBeNull();
    expect(scoreError('17', 20)).toBeNull();
    expect(scoreError('17.5', 20)).toBeNull();
    expect(scoreError('21', 20)).toBe('0 to 20');
    expect(scoreError('-1', 20)).toBe('0 to 20');
    expect(scoreError('abc', 20)).toBe('Numbers only');
    expect(scoreError('1.234', 20)).toBe('At most 2 decimal places');
  });
  it('turns scores into percentages', () => {
    expect(percentOf(17, 20)).toBe(85);
    expect(percentOf(null, 20)).toBeNull();
  });
  it('groups marks by subject', () => {
    const mk = (subject: string, at: string) => ({ student_id: 's', school_id: 'x', score: 1, comment: null,
      assessments: { title: at, kind: 'test', max_score: 10, created_at: at, class_subjects: { subjects: { name: subject } } } });
    const g = bySubject([mk('Maths', '2026-11-01'), mk('English', '2026-11-02'), mk('Maths', '2026-12-01')]);
    expect(g.map(([s]) => s)).toEqual(['English', 'Maths']);
    expect(g[1]?.[1][0]?.assessments?.created_at).toBe('2026-12-01');
  });
});

describe('homework and timetable', () => {
  it('says when homework is due', () => {
    expect(dueLabel('2026-12-06', '2026-12-07')).toBe('Overdue');
    expect(dueLabel('2026-12-07', '2026-12-07')).toBe('Due today');
    expect(dueLabel('2026-12-08', '2026-12-07')).toBe('Due tomorrow');
    expect(dueLabel('2026-12-10', '2026-12-07')).toBe('Due Thursday 10 December 2026');
  });
  it('knows the weekday', () => {
    expect(isoWeekday('2026-12-07')).toBe(1);
    expect(isoWeekday('2026-12-13')).toBe(7);
  });
  it('day strip: Monday to Friday of this week, or the coming week at the weekend', () => {
    expect(weekDates('2026-12-16')).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
    expect(weekDates('2026-12-14')[0]).toBe('2026-12-14');
    expect(weekDates('2026-12-19')[0]).toBe('2026-12-21');
    expect(weekDates('2026-12-20')[4]).toBe('2026-12-25');
  });
  it('marks the lesson on now (Jamaica time)', () => {
    const at = new Date('2026-12-14T13:10:00Z'); // 8:10 am in Jamaica
    expect(isNowJm('08:00:00', '08:45:00', at)).toBe(true);
    expect(isNowJm('08:45:00', '09:30:00', at)).toBe(false);
  });
});

describe('register', () => {
  it('sends only pupils who are not present', () => {
    expect(exceptionsFrom({ a: 'present', b: 'absent', c: 'late' })).toEqual([
      { student_id: 'b', status: 'absent' }, { student_id: 'c', status: 'late' },
    ]);
  });
});

import { hoursText } from '../messages/Messages';
describe('messaging hours', () => {
  it('describes the school hours in words', () => {
    expect(hoursText({ messaging_opens: '07:30:00', messaging_closes: '16:30:00', messaging_weekdays: [1, 2, 3, 4, 5] }))
      .toBe('Mon to Fri, 7:30 am to 4:30 pm');
    expect(hoursText({ messaging_opens: '08:00', messaging_closes: '12:00', messaging_weekdays: [1, 3] })).toBe('Mon, Wed, 8:00 am to 12:00 pm');
    expect(hoursText({ messaging_opens: null, messaging_closes: null, messaging_weekdays: [] })).toBe('Messaging is switched off at this school.');
  });
});

import { groupByStop } from '../bus/Roster';
import { isPermanent } from '../../lib/outbox';
describe('bus', () => {
  it('groups riders by stop', () => {
    const r = (id: string, seq: number) => ({ student_id: id, first_name: id, stop_seq: seq, stop_name: `S${seq}`, emergency_phone: null, last_event: null });
    const g = groupByStop([r('a', 1), r('b', 2), r('c', 1)]);
    expect(g.get(1)?.map((x) => x.student_id)).toEqual(['a', 'c']);
  });
  it('keeps retrying network failures but not refusals', () => {
    expect(isPermanent({ code: 'PT403' })).toBe(true);
    expect(isPermanent({ code: 'PT429' })).toBe(false);
    expect(isPermanent({ message: 'Failed to fetch' })).toBe(false);
    expect(isPermanent(null)).toBe(false);
  });
});
