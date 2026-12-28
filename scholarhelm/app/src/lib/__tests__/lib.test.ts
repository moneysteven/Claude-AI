import { describe, expect, it } from 'vitest';
import { formatDay, formatMoney, formatPercent, formatTime, greeting, relativeTime, todayJm } from '../format';
import { checkPassword } from '../password';
import { oauthReturnError } from '../../auth/oauthReturn';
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
    expect(checkPassword('short1').ok).toBe(false);
    expect(checkPassword('onlyletterslong').ok).toBe(false);
  });
  it('accepts a long password with letters and numbers', () => {
    const r = checkPassword('mango tree 2027 river');
    expect(r.ok).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(2);
  });
  it('marks down passwords containing the person’s own name', () => {
    const plain = checkPassword('Kemarstudent2027!');
    const named = checkPassword('Kemarstudent2027!', { names: ['Kemar'] });
    expect(named.score).toBeLessThan(plain.score);
  });
});

// Owner, 27 December 2026: the student-number sign-in (a hidden address
// built from the school code and student number) was replaced by Google,
// Apple and email for every role. These check the new return from Google
// or Apple: an address the school has not added gets a plain message.
describe('sign-in with Google or Apple', () => {
  it('says nothing when the return is clean', () => {
    expect(oauthReturnError('', '', 'google')).toBeNull();
    expect(oauthReturnError('?code=abc', '', 'google')).toBeNull();
  });
  it('explains an unknown Google account or Apple ID in plain words', () => {
    expect(oauthReturnError('?error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed+for+this+instance', '', 'google'))
      .toBe("This Google account isn't linked to a school account yet. Ask your school to add this email.");
    expect(oauthReturnError('', '#error=server_error&error_description=This+account+is+not+linked+to+a+school+account+yet.', 'apple'))
      .toBe("This Apple ID isn't linked to a school account yet. Ask your school to add this email.");
  });
  it('tells an old student-number account to use an email', () => {
    expect(oauthReturnError('?error=server_error&error_description=Students+now+sign+in+with+an+email.', '', 'google'))
      .toMatch(/Students now sign in with an email/);
  });
  it('falls back to a general message', () => {
    expect(oauthReturnError('?error=server_error&error_description=Something+else', '', null)).toBe('That sign-in did not work. Use email for now.');
  });
});

describe('navigation', () => {
  const roles: Role[] = ['student', 'parent', 'teacher', 'school_admin', 'ministry_viewer'];
  // Checkpoint 4: the Bus Driver role is gone (GPS trackers replace it).
  it('has no Bus Driver role any more', () => {
    expect(Object.keys(NAV)).not.toContain('driver');
  });
  it('gives every role at most 5 tabs, starting with Today', () => {
    for (const r of roles) {
      expect(NAV[r].length).toBeLessThanOrEqual(5);
      expect(NAV[r][0]?.to).toBe('/today');
    }
  });
  it('keeps roles out of each other’s pages', () => {
    expect(allowedPaths('student')).not.toContain('/register');
    expect(allowedPaths('parent')).not.toContain('/ministry/attendance');
    expect(allowedPaths('student')).not.toContain('/messages');
    expect(allowedPaths('ministry_viewer')).not.toContain('/people');
    expect(allowedPaths('teacher')).toContain('/register');
  });
  it('highlights the tab for pages under it', () => {
    expect(isActive('/register', '/register/abc')).toBe(true);
    expect(isActive('/register', '/registers')).toBe(false);
  });
});
