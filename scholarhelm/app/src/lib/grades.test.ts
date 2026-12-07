import { describe, expect, it } from 'vitest';
import { letterFor, scaleError } from './grades';
import { gradeText } from '../screens/grades/Marks';

const DEMO = [
  { min_percent: 80, letter: 'A', label: null }, { min_percent: 70, letter: 'B', label: null },
  { min_percent: 60, letter: 'C', label: null }, { min_percent: 50, letter: 'D', label: null },
  { min_percent: 0, letter: 'U', label: null },
];

describe('letter grades', () => {
  it('finds the band a percentage reaches', () => {
    expect(letterFor(85, DEMO)?.letter).toBe('A');
    expect(letterFor(80, DEMO)?.letter).toBe('A');
    expect(letterFor(79.5, DEMO)?.letter).toBe('B');
    expect(letterFor(0, DEMO)?.letter).toBe('U');
  });
  it('works whatever order the bands come in', () => {
    expect(letterFor(65, [...DEMO].reverse())?.letter).toBe('C');
  });
  it('gives nothing with no scale or no mark', () => {
    expect(letterFor(90, [])).toBeNull();
    expect(letterFor(null, DEMO)).toBeNull();
  });
  it('shows "85% · A", with the default scale until the school sets its own', () => {
    expect(gradeText(85, DEMO)).toBe('85% · A');
    expect(gradeText(85, undefined)).toBe('85% · A');
    expect(gradeText(65, [])).toBe('65% · C');
    expect(gradeText(65, [{ min_percent: 60, letter: 'P', label: null }, { min_percent: 0, letter: 'F', label: null }])).toBe('65% · P');
    expect(gradeText(null, DEMO)).toBe('');
  });
});

describe('checking a scale before saving', () => {
  const row = (min_percent: string, letter: string) => ({ min_percent, letter });
  it('accepts a good scale, and an empty one (percentages only)', () => {
    expect(scaleError([row('80', 'a'), row('0', 'U')])).toBeNull();
    expect(scaleError([])).toBeNull();
  });
  it('needs a grade starting at 0%', () => {
    expect(scaleError([row('50', 'P')])).toMatch(/0%/);
  });
  it('refuses repeats, bad letters and percentages out of range', () => {
    expect(scaleError([row('0', 'F'), row('50', 'f')])).toMatch(/twice/);
    expect(scaleError([row('0', 'F'), row('0', 'E')])).toMatch(/Two grades/);
    expect(scaleError([row('0', 'F'), row('120', 'A')])).toMatch(/0 to 100/);
    expect(scaleError([row('0', 'FAIL')])).toMatch(/letter/);
    expect(scaleError([row('0', 'B+')])).toBeNull();
  });
});
