import { describe, expect, it } from 'vitest';
import { dayKeyJm, formatDate, formatDateLong, formatDateTime, formatMoney, formatReference, formatTime } from './format';

describe('design v2 formats', () => {
  it('writes dates as DD Month YYYY in Jamaica time', () => {
    expect(formatDate('2026-12-08')).toBe('8 December 2026');
    expect(formatDateLong('2026-12-08')).toBe('Tuesday 8 December 2026');
    // 11:30 pm in Jamaica is already the next day in UTC.
    expect(formatDate(new Date('2026-12-09T04:30:00Z'))).toBe('8 December 2026');
  });

  it('writes times in 12-hour form with am or pm', () => {
    expect(formatTime('15:23')).toBe('3:23 pm');
    expect(formatTime('00:05')).toBe('12:05 am');
    expect(formatDateTime(new Date('2026-12-08T20:23:00Z'))).toBe('8 December 2026, 3:23 pm');
  });

  it('writes money as J$12,500.00', () => {
    expect(formatMoney(12500)).toBe('J$12,500.00');
  });

  it('gives the Jamaica day, not the UTC day, late in the evening', () => {
    const lateEvening = new Date('2026-12-09T01:00:00Z'); // 8 pm on 8 December in Jamaica
    expect(lateEvening.toISOString().slice(0, 10)).toBe('2026-12-09');
    expect(dayKeyJm(lateEvening)).toBe('2026-12-08');
  });

  it('makes reference numbers like SH-2027-T1-000123', () => {
    expect(formatReference(2027, 1, 123)).toBe('SH-2027-T1-000123');
  });
});
