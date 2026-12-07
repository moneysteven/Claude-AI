import { beforeEach, describe, expect, it } from 'vitest';
import { clearCache, isNetworkError, readCache, setCacheUser, writeCache } from './offlineCache';
import { savedCopyText } from '../design/states';

describe('saved copies for offline use', () => {
  beforeEach(() => {
    localStorage.clear();
    setCacheUser(null);
    clearCache();
  });

  it('keeps nothing when nobody is signed in', () => {
    writeCache('home_family', '{}', { a: 1 });
    expect(localStorage.length).toBe(0);
  });

  it('keeps and returns the last answer for the signed-in person', () => {
    setCacheUser('u1');
    writeCache('home_family', '{}', { a: 1 }, 1000);
    expect(readCache('home_family', '{}', 2000)).toEqual({ at: 1000, data: { a: 1 } });
  });

  it('never keeps school-wide lists, money or alerts', () => {
    setCacheUser('u1');
    for (const fn of ['admin_alerts', 'people_directory', 'fee_overview', 'ministry_attendance']) writeCache(fn, '{}', [1]);
    expect(localStorage.length).toBe(0);
  });

  it('wipes copies when someone else signs in, or on sign-out', () => {
    setCacheUser('u1');
    writeCache('home_family', '{}', { a: 1 });
    setCacheUser('u2');
    expect(readCache('home_family', '{}')).toBeNull();
    writeCache('home_family', '{}', { b: 2 });
    clearCache();
    expect(readCache('home_family', '{}')).toBeNull();
  });

  it('keeps the same person\'s copies when the app is reopened', () => {
    setCacheUser('u1');
    writeCache('home_family', '{}', { a: 1 });
    setCacheUser(null);
    setCacheUser('u1');
    expect(readCache('home_family', '{}')?.data).toEqual({ a: 1 });
  });

  it('drops copies older than 7 days', () => {
    setCacheUser('u1');
    writeCache('home_student', '{}', { a: 1 }, 0);
    expect(readCache('home_student', '{}', 8 * 24 * 3600 * 1000)).toBeNull();
  });

  it('keeps at most 60 copies, newest first', () => {
    setCacheUser('u1');
    for (let i = 0; i < 70; i++) writeCache('fee_statement', `{"i":${i}}`, i, 1000 + i);
    expect(Object.keys(localStorage).filter((k) => k.startsWith('scholarhelm-cache:')).length).toBe(60);
    expect(readCache('fee_statement', '{"i":69}', 2000)?.data).toBe(69);
    expect(readCache('fee_statement', '{"i":0}', 2000)).toBeNull();
  });

  it('tells a lost connection from a refusal', () => {
    expect(isNetworkError('TypeError: Failed to fetch')).toBe(true);
    expect(isNetworkError('not_allowed')).toBe(false);
  });

  it('says when the copy was saved', () => {
    const at = Date.UTC(2026, 11, 7, 14, 14); // 9:14 am in Jamaica
    expect(savedCopyText(at, at + 60_000)).toBe('Saved copy from 9:14 am. It may be out of date.');
  });
});
