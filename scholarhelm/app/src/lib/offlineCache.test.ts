import { beforeEach, describe, expect, it } from 'vitest';
import { clearCache, isNetworkError, readCache, setCacheUser, wipeSavedCopies, writeCache } from './offlineCache';
import { setSharedDevice } from './sharedDevice';
import { savedCopyText } from '../design/states';

const cacheKeys = () => Object.keys(localStorage).filter((k) => k.startsWith('scholarhelm-cache:'));

describe('saved copies for offline use', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    setCacheUser(null);
    await wipeSavedCopies();
  });

  it('keeps nothing when nobody is signed in', async () => {
    await writeCache('home_family', '{}', { a: 1 });
    expect(localStorage.length).toBe(0);
  });

  it('keeps and returns the last answer for the signed-in person', async () => {
    setCacheUser('u1');
    await writeCache('home_family', '{}', { a: 1 }, 1000);
    expect(await readCache('home_family', '{}', 2000)).toEqual({ at: 1000, data: { a: 1 } });
  });

  it('stores it encrypted: no names, ids or screen names readable on the device', async () => {
    setCacheUser('u1');
    await writeCache('home_family', '{"p_student_id":"stu-42"}', { first_name: 'Demo Kimani', phone: '876-555-0101' });
    const dump = JSON.stringify(localStorage);
    for (const plain of ['Demo Kimani', '876-555-0101', 'stu-42', 'home_family']) expect(dump).not.toContain(plain);
    expect(cacheKeys()).toHaveLength(1);
  });

  it('cannot read a copy once the key is deleted (sign-out)', async () => {
    setCacheUser('u1');
    await writeCache('home_family', '{}', { a: 1 });
    const left = { ...localStorage };
    await wipeSavedCopies();
    expect(cacheKeys()).toHaveLength(0);
    // Even if someone had copied the encrypted text before sign-out, it is now useless.
    for (const [k, v] of Object.entries(left)) localStorage.setItem(k, v);
    setCacheUser('u1');
    expect(await readCache('home_family', '{}')).toBeNull();
  });

  it('rejects a copy that was tampered with', async () => {
    setCacheUser('u1');
    await writeCache('home_family', '{}', { a: 1 });
    const k = cacheKeys()[0]!;
    const e = JSON.parse(localStorage.getItem(k)!) as { at: number; v: string };
    localStorage.setItem(k, JSON.stringify({ ...e, v: e.v.slice(0, -4) + 'AAAA' }));
    expect(await readCache('home_family', '{}')).toBeNull();
  });

  it('keeps nothing on a shared computer', async () => {
    setSharedDevice(true);
    setCacheUser('u1');
    await writeCache('home_family', '{}', { a: 1 });
    expect(cacheKeys()).toHaveLength(0);
    expect(await readCache('home_family', '{}')).toBeNull();
    setSharedDevice(false);
  });

  it('never keeps school-wide lists, money or alerts', async () => {
    setCacheUser('u1');
    for (const fn of ['admin_alerts', 'people_directory', 'fee_overview', 'ministry_attendance']) await writeCache(fn, '{}', [1]);
    expect(localStorage.length).toBe(0);
  });

  it('wipes copies when someone else signs in, or on sign-out', async () => {
    setCacheUser('u1');
    await writeCache('home_family', '{}', { a: 1 });
    setCacheUser('u2');
    expect(await readCache('home_family', '{}')).toBeNull();
    await writeCache('home_family', '{}', { b: 2 });
    clearCache();
    expect(await readCache('home_family', '{}')).toBeNull();
  });

  it('keeps the same person\'s copies when the app is reopened', async () => {
    setCacheUser('u1');
    await writeCache('home_family', '{}', { a: 1 });
    setCacheUser(null);
    setCacheUser('u1');
    expect((await readCache('home_family', '{}'))?.data).toEqual({ a: 1 });
  });

  it('drops copies older than 7 days, for every role', async () => {
    setCacheUser('u1');
    await writeCache('home_teacher', '{}', { a: 1 }, 0);
    expect(await readCache('home_teacher', '{}', 8 * 24 * 3600 * 1000)).toBeNull();
  });

  it('keeps at most 60 copies, newest first', async () => {
    setCacheUser('u1');
    for (let i = 0; i < 70; i++) await writeCache('fee_statement', `{"i":${i}}`, i, 1000 + i);
    expect(cacheKeys()).toHaveLength(60);
    expect((await readCache('fee_statement', '{"i":69}', 2000))?.data).toBe(69);
    expect(await readCache('fee_statement', '{"i":0}', 2000)).toBeNull();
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

describe('shared computer sign-in', () => {
  it('keeps the sign-in for this tab only, and clears any device copy', async () => {
    const { authStorage } = await import('./sharedDevice');
    localStorage.setItem('scholarhelm-auth', 'old');
    setSharedDevice(true);
    authStorage.setItem('scholarhelm-auth', 'tab-only');
    expect(sessionStorage.getItem('scholarhelm-auth')).toBe('tab-only');
    expect(localStorage.getItem('scholarhelm-auth')).toBeNull();
    expect(authStorage.getItem('scholarhelm-auth')).toBe('tab-only');
    authStorage.removeItem('scholarhelm-auth');
    expect(sessionStorage.getItem('scholarhelm-auth')).toBeNull();
    setSharedDevice(false);
    authStorage.setItem('scholarhelm-auth', 'device');
    expect(localStorage.getItem('scholarhelm-auth')).toBe('device');
  });
});
