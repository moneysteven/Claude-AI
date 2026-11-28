import { describe, it, expect, beforeAll } from 'vitest';
import { getSeason } from '../src/js/season.js';

// Instants in UTC. New York midnight is 05:00Z in winter (EST) and 04:00Z in summer (EDT).
const at = (iso) => getSeason(new Date(iso));

beforeAll(() => {
  process.env.TZ = 'Pacific/Auckland'; // the visitor's zone must not matter
});

describe('Christmas trees: Nov 15 – Dec 24', () => {
  it('starts at New York midnight on Nov 15', () => {
    expect(at('2026-11-15T04:59:00Z')).toBe('fall'); // Nov 14, 11:59 pm EST
    expect(at('2026-11-15T05:00:00Z')).toBe('christmas'); // Nov 15, 12:00 am EST
  });

  it('runs through the end of Dec 24, then hides', () => {
    expect(at('2026-12-25T04:59:00Z')).toBe('christmas'); // Dec 24, 11:59 pm EST
    expect(at('2026-12-25T05:00:00Z')).toBe(null); // Dec 25, 12:00 am EST
  });

  it('is showing on the day this site was built (Nov 28, 2026)', () => {
    expect(at('2026-11-28T15:00:00Z')).toBe('christmas');
  });
});

describe('Fall: Sep 1 – Nov 14', () => {
  it('starts Sep 1 in New York', () => {
    expect(at('2026-09-01T03:59:00Z')).toBe('summer'); // Aug 31, 11:59 pm EDT
    expect(at('2026-09-01T04:00:00Z')).toBe('fall'); // Sep 1, 12:00 am EDT
  });
  it('covers the DST change on Nov 1', () => {
    expect(at('2026-11-01T05:30:00Z')).toBe('fall'); // Nov 1, 1:30 am EST (after fall-back)
  });
});

describe('Summer: Apr 1 – Aug 31', () => {
  it('starts Apr 1 in New York', () => {
    expect(at('2026-04-01T03:59:00Z')).toBe(null); // Mar 31, 11:59 pm EDT
    expect(at('2026-04-01T04:00:00Z')).toBe('summer'); // Apr 1, 12:00 am EDT
  });
});

describe('hidden months', () => {
  it('shows nothing from Dec 25 through Mar 31', () => {
    for (const iso of ['2026-12-31T12:00:00Z', '2027-01-15T12:00:00Z', '2027-02-28T12:00:00Z', '2027-03-15T12:00:00Z']) {
      expect(at(iso)).toBe(null);
    }
  });
});

describe('inlined copy', () => {
  it('works from its own source text, as the build inlines it', () => {
    const inlined = new Function(`return (${getSeason.toString()})`)();
    for (const iso of ['2026-11-15T05:00:00Z', '2026-12-25T05:00:00Z', '2026-09-01T04:00:00Z', '2026-06-01T12:00:00Z']) {
      expect(inlined(new Date(iso))).toBe(getSeason(new Date(iso)));
    }
  });
});
