/** House style: dates, times, money and plurals (Part 1 and Part 5). */
import { describe, expect, it } from 'vitest';
import { firstNameLastInitial, formatDate, formatDateLong, formatDayMonth, formatMoney, formatTime, greeting, initials, jamaicaTime, minutesBetween, percent, plural, possessive } from '../../src/lib/format';

const noon = (d: string) => jamaicaTime(d, '12:00');

describe('dates', () => {
  it('writes "Thursday 10 December 2026" with the weekday first and the year', () => {
    expect(formatDateLong(noon('2026-12-10'))).toBe('Thursday 10 December 2026');
  });
  it('writes a date that stands alone as "10 December 2026"', () => {
    expect(formatDate(noon('2026-12-10'))).toBe('10 December 2026');
  });
  it('knows 12 December 2026 is a Saturday and 11 December is a Friday', () => {
    expect(formatDateLong(noon('2026-12-12'))).toBe('Saturday 12 December 2026');
    expect(formatDayMonth(noon('2026-12-11'))).toBe('Friday 11 December');
  });
  it('uses Jamaica time, not the computer’s', () => {
    // 04:30 UTC on 11 December is still 10 December in Jamaica (UTC-5).
    expect(formatDateLong(new Date('2026-12-11T04:30:00Z'))).toBe('Thursday 10 December 2026');
  });
});

describe('times', () => {
  it('writes "7:44 am" and "3:15 pm"', () => {
    expect(formatTime(jamaicaTime('2026-12-10', '07:44'))).toBe('7:44 am');
    expect(formatTime(jamaicaTime('2026-12-10', '15:15'))).toBe('3:15 pm');
    expect(formatTime(jamaicaTime('2026-12-10', '12:00'))).toBe('12:00 pm');
  });
  it('rounds waiting time up, never down', () => {
    expect(minutesBetween(jamaicaTime('2026-12-10', '07:08'), new Date('2026-12-10T07:13:30-05:00'))).toBe(6);
  });
  it('greets by Jamaica time', () => {
    expect(greeting(jamaicaTime('2026-12-10', '10:50'))).toBe('Good morning');
    expect(greeting(jamaicaTime('2026-12-10', '13:00'))).toBe('Good afternoon');
    expect(greeting(jamaicaTime('2026-12-10', '19:00'))).toBe('Good evening');
  });
});

describe('money, counts and names', () => {
  it('writes "J$20,000"', () => {
    expect(formatMoney(2_000_000)).toBe('J$20,000');
    expect(formatMoney(2_000_050)).toBe('J$20,000.50');
  });
  it('uses correct plurals', () => {
    expect(plural(1, 'student')).toBe('1 student');
    expect(plural(2, 'student')).toBe('2 students');
    expect(plural(0, 'lesson')).toBe('0 lessons');
  });
  it('rounds percentages and never divides by zero', () => {
    expect(percent(48, 50)).toBe(96);
    expect(percent(387, 412)).toBe(94);
    expect(percent(0, 0)).toBe(0);
  });
  it('shortens names the house way', () => {
    expect(initials('Kemar Campbell')).toBe('KC');
    expect(firstNameLastInitial('Kerry-Ann Brown')).toBe('Kerry-Ann B.');
    expect(possessive('Kemar')).toBe('Kemar’s');
  });
});
