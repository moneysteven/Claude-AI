import { describe, expect, it } from 'vitest';
import { audienceText } from '../alerts/Broadcast';
import { balanceText } from '../fees/Fees';
import { adminLink } from '../account/Notifications';
import { personDetail } from '../people/People';
import { localNow } from '../welfare/Welfare';
import { allowedPaths } from '../../lib/nav';

describe('emergency broadcast', () => {
  it('names who receives it in plain words', () => {
    expect(audienceText(true, true)).toBe('parents and staff');
    expect(audienceText(true, false)).toBe('parents');
    expect(audienceText(false, true)).toBe('staff');
    expect(audienceText(false, false)).toBe('nobody');
  });
});

describe('fees', () => {
  it('describes the balance', () => {
    expect(balanceText(500)).toBe('J$500.00 to pay');
    expect(balanceText(0)).toBe('Paid in full');
    expect(balanceText(-200)).toBe('J$200.00 paid in advance');
  });
});

describe('alert links', () => {
  it('sends old /admin/... links to the Alerts tab', () => {
    expect(adminLink('/admin/privacy')).toBe('/alerts');
    expect(adminLink('/admin/moderation')).toBe('/alerts');
    expect(adminLink('/bus')).toBe('/bus');
  });
  it('lets every role open an emergency broadcast', () => {
    for (const r of ['student', 'parent', 'teacher', 'school_admin'] as const) {
      expect(allowedPaths(r)).toContain('/broadcast');
    }
  });
  it('keeps the office pages for the right roles', () => {
    expect(allowedPaths('parent')).toContain('/fees');
    expect(allowedPaths('student')).not.toContain('/fees');
    expect(allowedPaths('ministry_viewer')).not.toContain('/welfare');
    expect(allowedPaths('teacher')).not.toContain('/people');
    expect(allowedPaths('school_admin')).toContain('/alerts');
  });
});

describe('people directory', () => {
  it('writes a short detail line for each kind', () => {
    expect(personDetail('students', { id: '1', name: 'Brown, Ann', detail: '7A · DHS-0001', extra: '2' })).toBe('7A · DHS-0001 · 2 parents linked');
    expect(personDetail('students', { id: '1', name: 'X', detail: '7A · DHS-0002', extra: '0' })).toBe('7A · DHS-0002 · no parent linked');
    expect(personDetail('parents', { id: '1', name: 'X', detail: 'Ann Brown', extra: '+18765550101' })).toBe('Parent of Ann Brown · +18765550101');
    expect(personDetail('staff', { id: '1', name: 'X', detail: 'Teacher', extra: null })).toBe('Teacher');
  });
});

describe('welfare form', () => {
  it('fills "when" with the local date and time', () => {
    expect(localNow(new Date(2026, 11, 7, 9, 5))).toBe('2026-12-07T09:05');
  });
});
