// The life pass (owner, 28 December 2026): homework colours and subject tiles.
import { describe, expect, it } from 'vitest';
import { dueTone } from './format';
import { subjectHue } from './subjects';

describe('dueTone', () => {
  const today = '2026-12-28';
  it('is green once done, whatever the date', () => {
    expect(dueTone('2026-12-20', today, true)).toBe('done');
    expect(dueTone('2027-01-05', today, true)).toBe('done');
  });
  it('is red when late and not done', () => expect(dueTone('2026-12-27', today, false)).toBe('late'));
  it('is orange when due today or tomorrow', () => {
    expect(dueTone('2026-12-28', today, false)).toBe('soon');
    expect(dueTone('2026-12-29', today, false)).toBe('soon');
  });
  it('has no colour further out, across a month and a year end', () => {
    expect(dueTone('2026-12-30', today, false)).toBe('later');
    expect(dueTone('2027-01-02', '2026-12-31', false)).toBe('later');
    expect(dueTone('2027-01-01', '2026-12-31', false)).toBe('soon');
  });
});

describe('subjectHue', () => {
  it('gives each subject family its own quiet colour', () => {
    expect(subjectHue('Mathematics')).toBe('marks');
    expect(subjectHue('English Language')).toBe('messages');
    expect(subjectHue('Spanish')).toBe('messages');
    expect(subjectHue('Integrated Science')).toBe('attendance');
    expect(subjectHue('Social Studies')).toBe('calendar');
    expect(subjectHue('Information Technology')).toBe('learning');
    expect(subjectHue('Physical Education')).toBe('learning');
  });
});

describe('dayPart', () => {
  it('follows the day in Jamaica', async () => {
    const { dayPart } = await import('./life');
    expect(dayPart(4 * 60 + 59)).toBe('evening');
    expect(dayPart(5 * 60)).toBe('morning');
    expect(dayPart(10 * 60 + 59)).toBe('morning');
    expect(dayPart(11 * 60)).toBe('midday');
    expect(dayPart(14 * 60)).toBe('afternoon');
    expect(dayPart(17 * 60 + 29)).toBe('afternoon');
    expect(dayPart(17 * 60 + 30)).toBe('evening');
    expect(dayPart(23 * 60 + 59)).toBe('evening');
  });
});
