import { beforeEach, describe, expect, it } from 'vitest';
import { checkQuickLock, clearQuickLock, pinProblem, quickLockOn, setQuickLock, triesLeft, waitAfter, waitSeconds } from './appLock';

describe('appLock › shared-phone quick lock', () => {
  beforeEach(() => { localStorage.clear(); });

  it('refuses weak or badly formed PINs', () => {
    expect(pinProblem('12')).toBe('format');
    expect(pinProblem('12a4')).toBe('format');
    expect(pinProblem('1111')).toBe('weak');
    expect(pinProblem('1234')).toBe('weak');
    expect(pinProblem('9876')).toBe('weak');
    expect(pinProblem('2580')).toBeNull();
  });

  it('never stores the PIN itself', async () => {
    await setQuickLock('2580');
    expect(quickLockOn()).toBe(true);
    const raw = localStorage.getItem('scholarhelm-quick-lock') ?? '';
    expect(raw).not.toContain('2580');
    expect(JSON.parse(raw)).toMatchObject({ v: 1 });
  });

  it('opens with the right PIN and counts wrong tries', async () => {
    await setQuickLock('2580');
    expect(await checkQuickLock('2580')).toEqual({ ok: true });
    const r = await checkQuickLock('0000');
    expect(r.ok).toBe(false);
    expect(triesLeft()).toBe(4);
  }, 20_000);

  it('makes people wait after five wrong tries, doubling', async () => {
    expect(waitAfter(4)).toBe(0);
    expect(waitAfter(5)).toBe(30_000);
    expect(waitAfter(6)).toBe(60_000);
    expect(waitAfter(20)).toBe(15 * 60_000);
    await setQuickLock('2580');
    const now = Date.now();
    for (let i = 0; i < 5; i++) await checkQuickLock('0000', now);
    expect(waitSeconds(now)).toBe(30);
    // Even the right PIN waits.
    expect((await checkQuickLock('2580', now)).ok).toBe(false);
    expect((await checkQuickLock('2580', now + 31_000)).ok).toBe(true);
  }, 30_000);

  it('turns off', async () => {
    await setQuickLock('2580');
    clearQuickLock();
    expect(quickLockOn()).toBe(false);
  });
});
