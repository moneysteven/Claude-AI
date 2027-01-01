import { describe, expect, it } from 'vitest';
import { daysUntil, trackStatus, upcomingMilestones } from './tracker';

describe('tracker › homework status', () => {
  const today = '2027-01-11';
  it('graded beats everything', () => expect(trackStatus('2027-01-01', today, true, true)).toBe('graded'));
  it('submitted beats overdue', () => expect(trackStatus('2027-01-01', today, true, false)).toBe('submitted'));
  it('past and not handed in is overdue', () => expect(trackStatus('2027-01-10', today, false, false)).toBe('overdue'));
  it('today to two days ahead is due soon', () => {
    expect(trackStatus('2027-01-11', today, false, false)).toBe('dueSoon');
    expect(trackStatus('2027-01-13', today, false, false)).toBe('dueSoon');
  });
  it('later is assigned', () => expect(trackStatus('2027-01-14', today, false, false)).toBe('assigned'));
});

describe('tracker › countdowns', () => {
  it('counts whole days', () => {
    expect(daysUntil('2027-01-11', '2027-01-11')).toBe(0);
    expect(daysUntil('2027-03-22', '2027-01-11')).toBe(70);
    expect(daysUntil('2027-01-10', '2027-01-11')).toBe(-1);
  });
  it('keeps only what is coming, soonest first', () => {
    const list = upcomingMilestones([
      { key: 'a', kind: 'exam', title: 'Later exam', detail: null, on: '2027-03-22' },
      { key: 'b', kind: 'sba', title: 'Past stage', detail: null, on: '2027-01-02' },
      { key: 'c', kind: 'sba', title: 'Draft', detail: null, on: '2027-01-20' },
    ], '2027-01-11');
    expect(list.map((m) => m.key)).toEqual(['c', 'a']);
  });
});
