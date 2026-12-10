import { describe, expect, it } from 'vitest';
import { formatDay, formatMoney, formatPercent, formatTime, greeting, relativeTime, todayJm } from '../format';
import { checkPassword } from '../password';
import { isStudentEmail, studentSignInEmail } from '../studentEmail';
import { idleState, WARNING_MS } from '../idle';
import { allowedPaths, isActive, NAV } from '../nav';
import type { Role } from '../types';

describe('format', () => {
  it('uses Jamaica time for today (UTC-5, no daylight saving)', () => {
    expect(todayJm(new Date('2026-12-08T03:00:00Z'))).toBe('2026-12-07');
    expect(todayJm(new Date('2026-12-08T06:00:00Z'))).toBe('2026-12-08');
  });
  it('formats days, times, money and percentages', () => {
    expect(formatDay('2026-12-07')).toBe('Monday 7 December 2026');
    expect(formatTime('07:42:00')).toBe('7:42 am');
    expect(formatTime('12:05')).toBe('12:05 pm');
    expect(formatTime('00:10')).toBe('12:10 am');
    expect(formatTime('2026-12-07T18:30:00Z')).toBe('1:30 pm');
    expect(formatMoney(6000)).toBe('J$6,000.00');
    expect(formatPercent(92.94)).toBe('92.9%');
    expect(formatPercent(80)).toBe('80%');
    expect(formatPercent(null)).toBe('No data yet');
  });
  it('greets by Jamaica time', () => {
    expect(greeting(new Date('2026-12-07T13:00:00Z'))).toBe('Good morning');
    expect(greeting(new Date('2026-12-07T19:00:00Z'))).toBe('Good afternoon');
    expect(greeting(new Date('2026-12-08T01:00:00Z'))).toBe('Good evening');
  });
  it('describes how long ago', () => {
    const now = new Date('2026-12-07T15:00:00Z');
    expect(relativeTime('2026-12-07T14:59:30Z', now)).toBe('Just now');
    expect(relativeTime('2026-12-07T14:30:00Z', now)).toBe('30 min ago');
    expect(relativeTime('2026-12-07T14:00:00Z', now)).toBe('1 hour ago');
    expect(relativeTime('2026-12-06T12:00:00Z', now)).toBe('Yesterday');
    expect(relativeTime('2026-12-01T15:00:00Z', now)).toBe('Tuesday 1 December 2026');
  });
});

describe('password', () => {
  it('refuses short or simple passwords', () => {
    expect(checkPassword('short1', []).ok).toBe(false);
    expect(checkPassword('onlyletterslong', []).ok).toBe(false);
  });
  it('accepts a long password with letters and numbers', () => {
    const r = checkPassword('mango tree 2027 river', []);
    expect(r.ok).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(2);
  });
  it('marks down passwords containing the person’s own name', () => {
    const plain = checkPassword('Kemarstudent2027!', []);
    const named = checkPassword('Kemarstudent2027!', ['Kemar']);
    expect(named.score).toBeLessThan(plain.score);
  });
});

describe('student sign-in address', () => {
  it('builds the hidden address from school code and student number', () => {
    expect(studentSignInEmail(' dhs ', 'dhs-0001')).toBe('dhs-0001@dhs.students.scholarhelm.invalid');
    expect(isStudentEmail('dhs-0001@dhs.students.scholarhelm.invalid')).toBe(true);
    expect(isStudentEmail('demo.parent@demohigh.example')).toBe(false);
  });
  it('rejects nonsense', () => {
    expect(studentSignInEmail('', '123')).toBeNull();
    expect(studentSignInEmail('DHS', '1')).toBeNull();
  });
});

describe('idle timeout', () => {
  const start = 1_000_000;
  it('warns in the last minute and expires at the limit', () => {
    expect(idleState(start, start + 28 * 60_000, 30)).toMatchObject({ warning: false, expired: false });
    expect(idleState(start, start + 30 * 60_000 - WARNING_MS + 1, 30)).toMatchObject({ warning: true, expired: false });
    expect(idleState(start, start + 30 * 60_000, 30)).toMatchObject({ warning: false, expired: true });
  });
  it('never warns for longer than half of a very short limit', () => {
    expect(idleState(start, start + 10_000, 1).warning).toBe(false);
    expect(idleState(start, start + 31_000, 1).warning).toBe(true);
  });
});

describe('navigation', () => {
  const roles: Role[] = ['student', 'parent', 'teacher', 'school_admin', 'driver', 'ministry_viewer'];
  it('gives every role at most 5 tabs, starting with Today', () => {
    for (const r of roles) {
      expect(NAV[r].length).toBeLessThanOrEqual(5);
      expect(NAV[r][0]?.to).toBe('/today');
    }
  });
  it('keeps roles out of each other’s pages', () => {
    expect(allowedPaths('student')).not.toContain('/register');
    expect(allowedPaths('parent')).not.toContain('/ministry/attendance');
    expect(allowedPaths('driver')).not.toContain('/messages');
    expect(allowedPaths('ministry_viewer')).not.toContain('/people');
    expect(allowedPaths('teacher')).toContain('/register');
  });
  it('highlights the tab for pages under it', () => {
    expect(isActive('/register', '/register/abc')).toBe(true);
    expect(isActive('/register', '/registers')).toBe(false);
  });
});
