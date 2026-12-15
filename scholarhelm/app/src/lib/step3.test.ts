// Unit tests for the app side of step 3 (docs/PHASES.md, "Locks and keys").
import { describe, expect, it } from 'vitest';
import { commonPasswords, core, isCommon, passwordRefusal, quickRefusal } from './password';
import { waitAfter, MAX_WAIT_MS, recordRight, recordWrong, waitLeft } from './tries';
import { FRESH_MS, isFresh, lastProofAt } from './reauth';
import { easyPin } from './pin';
import { isComputer } from './device';
import { awayAtStart } from './idle';
import { ttRules } from './trustedTypes';

const token = (claims: Record<string, unknown>) =>
  `x.${btoa(JSON.stringify(claims)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}.y`;

describe('password rules', () => {
  it('needs at least 15 characters with letters and numbers', () => {
    expect(quickRefusal('mango river 202')).toBe(null);
    expect(quickRefusal('mango river 20')).toBe('short');
    expect(quickRefusal('mango river tree')).toBe('letters_digits');
  });
  it('bundles the 10,000 most common passwords', async () => {
    const list = await commonPasswords();
    expect(list.size).toBe(10_000);
    expect(list.has('password')).toBe(true);
    expect(list.has('qwerty')).toBe(true);
  });
  it('refuses a common password with numbers added ("password1234567")', async () => {
    expect(core('password1234567')).toBe('password');
    expect(await passwordRefusal('password1234567')).toBe('common');
    expect(await passwordRefusal('Qwerty123456789!')).toBe('common');
    expect(await passwordRefusal('iloveyouiloveyou1')).toBe('common');
    expect(isCommon('mango river 2027 tree', await commonPasswords())).toBe(false);
    expect(await passwordRefusal('mango river 2027 tree')).toBe(null);
  });
  it('refuses the person\'s own name, the school\'s name and the school\'s code', async () => {
    expect(await passwordRefusal('Marcia-loves-2027-rain', { names: ['Marcia', 'Demofamily'] })).toBe('name');
    expect(await passwordRefusal('DemoHigh-forever-2027', { school: ['Demo High School', 'DHS'] })).toBe('school');
    expect(await passwordRefusal('green-dhs-river-2027', { school: ['Demo High School', 'DHS'] })).toBe('school');
    // "High" and "School" alone are common words, not the school's name.
    expect(await passwordRefusal('school bus at 2027 noon', { school: ['Demo High School', 'DHS'] })).toBe(null);
  });
  it('refuses passwords made of very few characters', () => {
    expect(quickRefusal('1111111111aaaaa')).toBe('simple');
  });
});

describe('growing delays after wrong passwords', () => {
  it('waits 1, 2, 4, 8 seconds and so on, up to 15 minutes', () => {
    expect([0, 1, 2, 3, 4, 5].map(waitAfter)).toEqual([0, 0, 1000, 2000, 4000, 8000]);
    expect(waitAfter(40)).toBe(MAX_WAIT_MS);
  });
  it('counts per address and clears on the right password', async () => {
    const who = 'unit.test@example.invalid';
    await recordRight(who);
    const t0 = 1_000_000_000_000;
    await recordWrong(who, t0);
    expect(await waitLeft(who, t0)).toBe(0);
    await recordWrong(who, t0);
    expect(await waitLeft(who, t0)).toBe(1000);
    await recordWrong(who, t0);
    expect(await waitLeft(who, t0 + 500)).toBe(1500);
    await recordRight(who);
    expect(await waitLeft(who, t0)).toBe(0);
  });
});

describe('fresh code', () => {
  it('reads the latest proof from the token', () => {
    expect(lastProofAt(token({ amr: [{ method: 'password', timestamp: 100 }, { method: 'totp', timestamp: 200 }] }))).toBe(200_000);
    expect(lastProofAt('nonsense')).toBe(null);
  });
  it('counts a proof under 5 minutes old as fresh', () => {
    const now = 1_800_000_000_000;
    const at = (ms: number) => token({ amr: [{ method: 'password', timestamp: Math.floor((now - ms) / 1000) }] });
    expect(isFresh(at(60_000), now)).toBe(true);
    expect(isFresh(at(FRESH_MS + 1000), now)).toBe(false);
    expect(isFresh(null, now)).toBe(false);
  });
});

describe('pin › easy pins refused (app check)', () => {
  it('refuses repeats, runs and common PINs', () => {
    for (const p of ['123456', '654321', '111111', '121212', '112233', '123123', '000000', '12345', 'abcdef']) expect(easyPin(p), p).toBe(true);
    for (const p of ['482915', '730264', '591738']) expect(easyPin(p), p).toBe(false);
  });
});

describe('computer or phone', () => {
  it('treats phones and tablets as phones', () => {
    expect(isComputer('Mozilla/5.0 (Linux; Android 14; Pixel 7) Mobile Safari')).toBe(false);
    expect(isComputer('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(false);
  });
});

describe('time away', () => {
  const now = 1_800_000_000_000;
  it('counts from the later of last activity and last sign-in', () => {
    expect(awayAtStart(5 * 60_000, null, now, now - 6 * 60_000)).toBe(true);
    expect(awayAtStart(5 * 60_000, now - 60_000, now, now - 6 * 60_000)).toBe(false);
    expect(awayAtStart(5 * 60_000, null, now, 0)).toBe(false);
    expect(awayAtStart(7 * 24 * 60 * 60_000, null, now, now - 8 * 24 * 60 * 60_000)).toBe(true);
  });
});

describe('trusted types default policy', () => {
  it('refuses HTML and script strings, and scripts from other sites', () => {
    expect(() => ttRules.createHTML('<b>hi</b>')).toThrow(TypeError);
    expect(() => ttRules.createScript('alert(1)')).toThrow(TypeError);
    expect(() => ttRules.createScriptURL('https://evil.example/x.js')).toThrow(TypeError);
    expect(ttRules.createScriptURL('/sw.js')).toBe(`${location.origin}/sw.js`);
  });
});
