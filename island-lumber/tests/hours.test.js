import { describe, it, expect, beforeAll } from 'vitest';
import { getStatus, formatTime, zonedParts, msUntilNextMinute } from '../src/js/hours.js';

// Every instant is written in UTC so the tests mean the same thing on any machine.
// New York is UTC-5 in winter (EST) and UTC-4 in summer (EDT).
// 2026: DST starts Sun Mar 8 at 2:00 am, ends Sun Nov 1 at 2:00 am.
const at = (iso) => new Date(iso);

beforeAll(() => {
  // Run in a zone far from New York to prove the visitor's clock is ignored.
  process.env.TZ = 'Asia/Tokyo';
  expect(new Date('2026-11-24T15:00:00Z').getHours()).toBe(0); // midnight in Tokyo
});

describe('weekday hours (Mon–Fri 7:30 am–4:30 pm)', () => {
  it('is open mid-morning on a Tuesday', () => {
    const s = getStatus(at('2026-11-24T15:00:00Z')); // Tue 10:00 EST
    expect(s.open).toBe(true);
    expect(s.label).toBe('Open now · until 4:30 pm');
  });

  it('opens at exactly 7:30 am, not a minute before', () => {
    expect(getStatus(at('2026-11-24T12:29:00Z')).label).toBe('Opens today 7:30 am'); // 7:29 EST
    expect(getStatus(at('2026-11-24T12:30:00Z')).open).toBe(true); // 7:30 EST
  });

  it('closes at exactly 4:30 pm and names the next day', () => {
    expect(getStatus(at('2026-11-24T21:29:00Z')).open).toBe(true); // 4:29 pm EST
    const s = getStatus(at('2026-11-24T21:30:00Z')); // 4:30 pm EST
    expect(s.open).toBe(false);
    expect(s.label).toBe('Opens Wednesday 7:30 am');
  });

  it('points Friday evening at Saturday morning', () => {
    expect(getStatus(at('2026-11-27T22:00:00Z')).label).toBe('Opens Saturday 7:30 am'); // Fri 5 pm EST
  });
});

describe('Saturday (7:30 am–12:00 pm)', () => {
  it('is open until noon', () => {
    const s = getStatus(at('2026-11-28T16:59:00Z')); // Sat 11:59 EST
    expect(s.open).toBe(true);
    expect(s.label).toBe('Open now · until 12:00 pm');
  });

  it('closes at noon and reopens Monday', () => {
    const s = getStatus(at('2026-11-28T17:00:00Z')); // Sat 12:00 EST
    expect(s.open).toBe(false);
    expect(s.label).toBe('Opens Monday 7:30 am');
  });
});

describe('Sunday (closed)', () => {
  it('is closed all day and reopens Monday', () => {
    for (const iso of ['2026-11-29T05:00:00Z', '2026-11-29T15:00:00Z', '2026-11-30T04:59:00Z']) {
      const s = getStatus(at(iso));
      expect(s.open).toBe(false);
      expect(s.label).toBe('Opens Monday 7:30 am');
    }
  });
});

describe('daylight saving time', () => {
  it('uses EST before the March change', () => {
    expect(getStatus(at('2026-03-06T12:29:00Z')).open).toBe(false); // Fri 7:29 EST
    expect(getStatus(at('2026-03-06T12:30:00Z')).open).toBe(true); // Fri 7:30 EST
  });

  it('reaches across the spring-forward Sunday', () => {
    expect(getStatus(at('2026-03-07T17:30:00Z')).label).toBe('Opens Monday 7:30 am'); // Sat 12:30 EST
    expect(getStatus(at('2026-03-08T07:30:00Z')).label).toBe('Opens Monday 7:30 am'); // Sun 3:30 EDT
  });

  it('uses EDT after the March change', () => {
    expect(getStatus(at('2026-03-09T11:29:00Z')).label).toBe('Opens today 7:30 am'); // Mon 7:29 EDT
    expect(getStatus(at('2026-03-09T11:30:00Z')).open).toBe(true); // Mon 7:30 EDT
    expect(getStatus(at('2026-03-09T20:30:00Z')).open).toBe(false); // Mon 4:30 pm EDT
  });

  it('uses EDT on the Saturday before fall-back and EST after it', () => {
    expect(getStatus(at('2026-10-31T15:59:00Z')).open).toBe(true); // Sat 11:59 EDT
    expect(getStatus(at('2026-10-31T16:00:00Z')).label).toBe('Opens Monday 7:30 am'); // Sat noon EDT
    expect(getStatus(at('2026-11-02T11:30:00Z')).label).toBe('Opens today 7:30 am'); // Mon 6:30 EST
    expect(getStatus(at('2026-11-02T12:30:00Z')).open).toBe(true); // Mon 7:30 EST
  });
});

describe('holiday closures (owner to supply dates)', () => {
  const closures = ['2026-12-25'];
  it('treats a listed date as closed', () => {
    const s = getStatus(at('2026-12-25T15:00:00Z'), { closures }); // Fri Dec 25, 10:00 EST
    expect(s.open).toBe(false);
    expect(s.label).toBe('Opens Saturday 7:30 am');
  });
  it('skips a closed date when naming the next opening', () => {
    expect(getStatus(at('2026-12-24T22:00:00Z'), { closures }).label).toBe('Opens Saturday 7:30 am'); // Thu 5 pm
  });
});

describe('helpers', () => {
  it('formats times the American way', () => {
    expect(formatTime('07:30')).toBe('7:30 am');
    expect(formatTime('12:00')).toBe('12:00 pm');
    expect(formatTime('16:30')).toBe('4:30 pm');
    expect(formatTime('00:05')).toBe('12:05 am');
  });

  it('switches weekday at New York midnight', () => {
    expect(zonedParts(at('2026-11-30T04:59:00Z')).weekday).toBe(0); // Sun 11:59 pm EST
    expect(zonedParts(at('2026-11-30T05:00:00Z'))).toMatchObject({ weekday: 1, hour: 0, minute: 0 });
  });

  it('waits until just past the next minute', () => {
    const ms = msUntilNextMinute(at('2026-11-24T15:00:30Z'));
    expect(ms).toBeGreaterThan(30_000);
    expect(ms).toBeLessThan(31_000);
  });
});
