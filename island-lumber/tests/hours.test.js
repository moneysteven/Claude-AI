import { describe, it, expect } from 'vitest';
import { getStatus, zonedTime, spokenTime } from '../src/js/hours.js';

// New York wall time -> instant. 2026: DST starts Sun 8 March, ends Sun 1 November.
const ny = (iso) => {
  const [d, t] = iso.split(' ');
  const [year, month, day] = d.split('-').map(Number);
  const [hour, minute] = t.split(':').map(Number);
  return zonedTime({ year, month, day, hour, minute });
};
const label = (iso) => getStatus(ny(iso)).label;

describe('weekday hours (7:30 to 4:30)', () => {
  it('is closed one minute before opening, and opens today', () => {
    expect(label('2026-11-25 07:29')).toBe('Opens today at 7:30'); // Wednesday
    expect(getStatus(ny('2026-11-25 07:29')).open).toBe(false);
  });
  it('opens at 7:30 exactly', () => {
    const s = getStatus(ny('2026-11-25 07:30'));
    expect(s.open).toBe(true);
    expect(s.label).toBe('Open now · until 4:30');
    expect(s.nextChange.getTime()).toBe(ny('2026-11-25 16:30').getTime());
  });
  it('is open at 4:29 and closed at 4:30', () => {
    expect(label('2026-11-25 16:29')).toBe('Open now · until 4:30');
    expect(label('2026-11-25 16:30')).toBe('Opens tomorrow at 7:30');
  });
  it('after closing on Friday, opens tomorrow (Saturday)', () => {
    const s = getStatus(ny('2026-11-27 18:00'));
    expect(s.label).toBe('Opens tomorrow at 7:30');
    expect(s.nextChange.getTime()).toBe(ny('2026-11-28 07:30').getTime());
  });
  it('after midnight on a weekday, opens today', () => {
    expect(label('2026-11-24 00:05')).toBe('Opens today at 7:30');
  });
});

describe('Saturday (7:30 to noon)', () => {
  it('is open until noon', () => {
    expect(label('2026-11-28 07:30')).toBe('Open now · until noon');
    expect(label('2026-11-28 11:59')).toBe('Open now · until noon');
  });
  it('before opening, opens today', () => {
    expect(label('2026-11-28 06:00')).toBe('Opens today at 7:30');
  });
  it('from noon, opens Monday', () => {
    const s = getStatus(ny('2026-11-28 12:00'));
    expect(s.open).toBe(false);
    expect(s.label).toBe('Opens Monday at 7:30');
    expect(s.nextChange.getTime()).toBe(ny('2026-11-30 07:30').getTime());
  });
});

describe('Sunday (closed)', () => {
  it('says Monday, not tomorrow, all day', () => {
    expect(label('2026-11-29 00:01')).toBe('Opens Monday at 7:30');
    expect(label('2026-11-29 10:00')).toBe('Opens Monday at 7:30');
    expect(label('2026-11-29 23:59')).toBe('Opens Monday at 7:30');
  });
});

describe('daylight saving changes', () => {
  it('spring forward Sunday (8 March 2026): Monday 7:30 is EDT (11:30 UTC)', () => {
    const s = getStatus(new Date('2026-03-08T15:00:00Z')); // 11:00 EDT, Sunday
    expect(s.label).toBe('Opens Monday at 7:30');
    expect(s.nextChange.toISOString()).toBe('2026-03-09T11:30:00.000Z');
  });
  it('fall back Sunday (1 November 2026): Monday 7:30 is EST (12:30 UTC)', () => {
    const s = getStatus(new Date('2026-11-01T05:30:00Z')); // 1:30 EDT, the first of the two 1:30s
    expect(s.label).toBe('Opens Monday at 7:30');
    expect(s.nextChange.toISOString()).toBe('2026-11-02T12:30:00.000Z');
  });
  it('the Saturday before spring forward still closes at noon EST', () => {
    expect(getStatus(new Date('2026-03-07T16:59:00Z')).label).toBe('Open now · until noon'); // 11:59 EST
    expect(getStatus(new Date('2026-03-07T17:00:00Z')).label).toBe('Opens Monday at 7:30'); // 12:00 EST
  });
});

describe('visitors in other time zones see New York hours', () => {
  it('Kingston, Jamaica (UTC-5, no DST): 4:00 pm there is 5:00 pm in New York in July', () => {
    const s = getStatus(new Date('2026-07-15T16:00:00-05:00'));
    expect(s.open).toBe(false);
    expect(s.label).toBe('Opens tomorrow at 7:30');
  });
  it('Kingston in winter: same clock as New York', () => {
    expect(getStatus(new Date('2026-11-25T16:29:00-05:00')).label).toBe('Open now · until 4:30');
  });
  it('London: 1:00 pm BST is 8:00 am in New York, so it is open', () => {
    expect(getStatus(new Date('2026-07-15T13:00:00+01:00')).label).toBe('Open now · until 4:30');
  });
  it('London: 9:00 am GMT on a Monday is 4:00 am in New York, so it opens today', () => {
    expect(getStatus(new Date('2026-11-30T09:00:00Z')).label).toBe('Opens today at 7:30');
  });
});

describe('closures and formatting', () => {
  it('a listed closure on a weekday moves the next opening', () => {
    const s = getStatus(ny('2026-12-24 17:00'), { closures: ['2026-12-25'] });
    expect(s.label).toBe('Opens Saturday at 7:30');
  });
  it('speaks times the way the brief writes them', () => {
    expect(spokenTime('16:30')).toBe('4:30');
    expect(spokenTime('07:30')).toBe('7:30');
    expect(spokenTime('12:00')).toBe('noon');
  });
});
