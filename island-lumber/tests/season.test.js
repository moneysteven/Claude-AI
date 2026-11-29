import { describe, it, expect } from 'vitest';
import { getSeason } from '../src/js/season.js';

// Noon in New York on the given date (EST or EDT handled by using an explicit offset per month).
const at = (iso, offset = '-05:00') => new Date(`${iso}T12:00:00${offset}`);

describe('season by New York date', () => {
  it('trees: Nov 15 to Dec 24 inclusive', () => {
    expect(getSeason(at('2026-11-14'))).toBe('fall');
    expect(getSeason(at('2026-11-15'))).toBe('trees');
    expect(getSeason(at('2026-11-28'))).toBe('trees');
    expect(getSeason(at('2026-12-24'))).toBe('trees');
    expect(getSeason(at('2026-12-25'))).toBe(null);
  });
  it('fall: Sep 1 to Nov 14 inclusive', () => {
    expect(getSeason(at('2026-08-31', '-04:00'))).toBe('summer');
    expect(getSeason(at('2026-09-01', '-04:00'))).toBe('fall');
    expect(getSeason(at('2026-11-14'))).toBe('fall');
  });
  it('summer: Apr 1 to Aug 31 inclusive', () => {
    expect(getSeason(at('2026-03-31', '-04:00'))).toBe(null);
    expect(getSeason(at('2026-04-01', '-04:00'))).toBe('summer');
    expect(getSeason(at('2026-08-31', '-04:00'))).toBe('summer');
  });
  it('hidden in January to March and after Christmas Eve', () => {
    expect(getSeason(at('2026-01-10'))).toBe(null);
    expect(getSeason(at('2026-02-28'))).toBe(null);
    expect(getSeason(at('2026-12-31'))).toBe(null);
  });
  it('uses the store calendar, not the visitor’s', () => {
    // 11:30 pm on Nov 14 in New York is already Nov 15 in London.
    expect(getSeason(new Date('2026-11-15T04:30:00Z'))).toBe('fall');
    // 00:30 on Nov 15 in New York.
    expect(getSeason(new Date('2026-11-15T05:30:00Z'))).toBe('trees');
    // Christmas Eve, 11 pm New York = Christmas morning UTC.
    expect(getSeason(new Date('2026-12-25T04:00:00Z'))).toBe('trees');
  });
});

describe('?season= preview', () => {
  it('forces any season', () => {
    expect(getSeason(at('2026-01-10'), '?season=trees')).toBe('trees');
    expect(getSeason(at('2026-11-28'), '?review=1&season=summer')).toBe('summer');
    expect(getSeason(at('2026-11-28'), '?season=fall&x=1')).toBe('fall');
  });
  it('ignores unknown values', () => {
    expect(getSeason(at('2026-11-28'), '?season=winter')).toBe('trees');
    expect(getSeason(at('2026-11-28'), '?season=treesx')).toBe('trees');
  });
});
