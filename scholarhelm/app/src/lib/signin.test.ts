// Sign-in v2: device names, the words for each phone, and the encrypted
// saved sign-in while Face ID or fingerprint unlock is on.
import { afterEach, describe, expect, it } from 'vitest';
import { deviceName } from './deviceName';
import { forgetKey, hasKey, seal, unlockKind, unlockWord, unseal } from './unlock';
import { AUTH_KEY, authStorage, hasLockedSession } from './sharedDevice';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const PIXEL = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';

describe('devices › readable names', () => {
  it('names the device and browser, nothing else', () => {
    expect(deviceName(IPHONE)).toBe('iPhone, Safari');
    expect(deviceName(PIXEL)).toBe('Android phone, Chrome');
    expect(deviceName(WINDOWS)).toBe('Windows computer, Edge');
    expect(deviceName(IPAD_DESKTOP)).toBe('Mac, Safari');
    expect(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1')).toBe('iPhone, Chrome');
    expect(deviceName('Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36')).toBe('Android phone, Samsung Internet');
    expect(deviceName(null)).toBe('Unknown device');
    expect(deviceName('curl/8.0')).toBe('Other device');
  });
});

describe('unlock › wording', () => {
  it('Face ID on iPhone and iPad, fingerprint on Android, Touch ID on a Mac, otherwise the screen lock', () => {
    expect(unlockWord(unlockKind(IPHONE, 5))).toBe('Face ID');
    expect(unlockWord(unlockKind(IPAD_DESKTOP, 5))).toBe('Face ID'); // iPad asking for the desktop site
    expect(unlockWord(unlockKind(PIXEL, 5))).toBe('fingerprint');
    expect(unlockWord(unlockKind(IPAD_DESKTOP, 0))).toBe('Touch ID');
    expect(unlockWord(unlockKind(WINDOWS, 0))).toBe("your device's screen lock");
  });
});

describe('unlock › the saved sign-in is kept encrypted', () => {
  afterEach(() => {
    localStorage.clear();
    forgetKey();
  });

  it('cannot be read without the key from the server', async () => {
    // Without the key, nothing is sealed.
    expect(await seal('x')).toBeNull();
    // A sealed copy, as the app writes it while unlock is on.
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const raw = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('raw', key))));
    const { __useKeyForTests } = await import('./unlock');
    await __useKeyForTests(raw);
    const secret = JSON.stringify({ access_token: 'a', refresh_token: 'demo-refresh-token' });
    const sealed = (await seal(secret))!;
    expect(sealed.startsWith('unlock:')).toBe(true);
    expect(sealed).not.toContain('demo-refresh-token');
    expect(await unseal(sealed)).toBe(secret);
    localStorage.setItem(AUTH_KEY, sealed);
    // The app is opened again: the key is gone (it is only ever in memory).
    forgetKey();
    expect(hasKey()).toBe(false);
    expect(hasLockedSession()).toBe(true);
    expect(await authStorage.getItem(AUTH_KEY)).toBeNull();
    // After the phone and the server said yes.
    await __useKeyForTests(raw);
    expect(await authStorage.getItem(AUTH_KEY)).toBe(secret);
    expect(hasLockedSession()).toBe(false);
  });
});
