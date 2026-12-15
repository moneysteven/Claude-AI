// Sign-in v2 (owner, 15 December 2026): stay signed in, the
// authenticator code only on a new device, Face ID or fingerprint to open
// the app, and Devices signed in. Server checks: supabase/tests/database/
// 21_signin_v2.test.sql and scripts/api-signin-test.mjs.
//
// Face ID and fingerprint: Chromium's virtual authenticator (DevTools
// WebAuthn domain) stands in for the phone's own check, with
// isUserVerified true (the person was recognised) or false (not). The
// passkey, the challenge, the signature and the server's check are all
// real. The device-profile runs ("iPhone 15", "Pixel 7") use a software
// passkey in the page instead (see SOFTWARE_PASSKEY): WebKit has no
// virtual authenticator, and WebKit itself could not be installed here,
// so the iPhone 15 profile runs in Chromium with the iPhone's screen,
// touch and browser name. A real iPhone and Android phone must still be
// checked by hand (docs/OWNER-SETUP-SIGNIN.md).
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type BrowserContext, type CDPSession, type Page } from '@playwright/test';
import { chooseRole, enterCode, getThrough, PASSWORD, signInWithEmail } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const env = Object.fromEntries(readFileSync(`${here}../.env.local`, 'utf8').split('\n')
  .map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter((m): m is RegExpMatchArray => m !== null).map((m) => [m[1], m[2]!.trim()]));
const API = (env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321').replace(/\/$/, '');
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
const PORT = Number(process.env.E2E_PORT ?? 4173);
// A passkey belongs to a domain name, never an IP address, so these tests use localhost.
const LOCAL = `http://localhost:${PORT}`;

const PARENT = 'demo.parent@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const inApp = (page: Page) => page.locator('[data-shell] #page-title');
const lockScreen = (page: Page) => page.locator('[data-unlock-screen]');

async function signOutHere(page: Page) {
  await page.goto('/more');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.waitForURL(/sign-in/);
}

/** Chromium's virtual platform authenticator: Face ID or fingerprint, simulated. */
async function virtualAuthenticator(page: Page): Promise<{ cdp: CDPSession; id: string; verified: (v: boolean) => Promise<void> }> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable', { enableUI: false });
  const { authenticatorId: id } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  return { cdp, id, verified: async (v) => { await cdp.send('WebAuthn.setUserVerified', { authenticatorId: id, isUserVerified: v }); } };
}

async function signInParentAt(page: Page, base = LOCAL) {
  await page.goto(`${base}/sign-in`);
  await chooseRole(page, 'Parent');
  if (!(await page.getByLabel('Email', { exact: true }).isVisible())) await page.getByRole('button', { name: 'Continue with Email' }).click();
  await page.getByLabel('Email', { exact: true }).fill(PARENT);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

/** Past the privacy notice and guide, but never answers the unlock question. */
async function throughToApp(page: Page) {
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15_000 });
  for (let i = 0; i < 8; i++) {
    if (await inApp(page).isVisible().catch(() => false)) return;
    const read = page.getByRole('button', { name: 'I have read this' });
    const skip = page.getByRole('button', { name: 'Skip the guide' });
    const which = await Promise.race([
      read.waitFor({ timeout: 8000 }).then(() => read),
      skip.waitFor({ timeout: 8000 }).then(() => skip),
      inApp(page).waitFor({ timeout: 8000 }).then(() => null),
    ]).catch(() => null);
    if (!which) return;
    await which.click().catch(() => undefined);
    await which.waitFor({ state: 'detached', timeout: 10_000 }).catch(() => undefined);
  }
}

const savedSignIn = (page: Page) => page.evaluate(() => localStorage.getItem('scholarhelm-auth') ?? '');

const DB = process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
// Other test files type the demo teacher's code many times, and each correct
// code trusts that browser, so the server's daily limits on trusting devices
// (10 per person, in the function and in the API guard) can be used up before these tests run. Local test database
// only: start these tests with those counters cleared for demo people.
const clearTrustLimit = () => sql(`delete from public.rate_limit_counters where bucket in ('remember_phone', 'fn_remember_this_phone', 'fn_use_remembered_phone')
  and subject in (select id::text from auth.users where email like 'demo.%@demohigh.example')`);

// The test session › stays signed in after a long time away (app) is in security.spec.ts.

// ===================================================================== mfa
test.describe('mfa', () => {
  test.beforeEach(() => { clearTrustLimit(); });
  test('code asked on new device only', async ({ browser }) => {
    test.setTimeout(240_000);
    const phone = await browser.newContext({ ...devices['Pixel 7'], baseURL: `http://127.0.0.1:${PORT}` });
    const page = await phone.newPage();
    // First sign-in on this phone: the code is asked.
    await signInWithEmail(page, TEACHER);
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible({ timeout: 15_000 });
    await getThrough(page);
    await expect(inApp(page)).toBeVisible();
    expect(await page.evaluate(() => new Promise<number>((ok) => {
      const r = indexedDB.open('scholarhelm-device');
      r.onsuccess = () => { const c = r.result.transaction('trusted').objectStore('trusted').count(); c.onsuccess = () => ok(c.result); };
      r.onerror = () => ok(0);
    }))).toBe(1);

    // Sign out and in again on the same phone: no code.
    await signOutHere(page);
    await signInWithEmail(page, TEACHER);
    await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15_000 });
    const code = page.getByLabel(/6-digit code/i);
    await Promise.race([inApp(page).waitFor({ timeout: 15_000 }), code.waitFor({ timeout: 15_000 })]);
    await expect(code).toHaveCount(0);
    await getThrough(page);
    await expect(inApp(page)).toBeVisible();

    // A new device (a fresh browser): the code is asked again.
    const other = await browser.newContext({ ...devices['Pixel 7'], baseURL: `http://127.0.0.1:${PORT}` });
    const page2 = await other.newPage();
    await signInWithEmail(page2, TEACHER);
    await expect(page2.getByLabel(/6-digit code/i)).toBeVisible({ timeout: 15_000 });
    await phone.close();
    await other.close();
  });

  test('trusted device recognised by server, not browser flag', async ({ browser }) => {
    test.setTimeout(240_000);
    const ctx = await browser.newContext({ ...devices['Pixel 7'], baseURL: `http://127.0.0.1:${PORT}` });
    const page = await ctx.newPage();
    await signInWithEmail(page, TEACHER);
    await getThrough(page);
    await signOutHere(page);
    // Swap the device's secret for a made-up one: the browser still "thinks" it is trusted.
    await page.evaluate(() => new Promise<void>((ok) => {
      const r = indexedDB.open('scholarhelm-device');
      r.onsuccess = () => {
        const store = r.result.transaction('trusted', 'readwrite').objectStore('trusted');
        const all = store.getAllKeys();
        all.onsuccess = () => {
          for (const k of all.result) store.put({ token: 'ab'.repeat(32), saved_at: new Date().toISOString() }, k);
          store.transaction.oncomplete = () => ok();
        };
      };
    }));
    await signInWithEmail(page, TEACHER);
    // The server does not recognise it, so the code is asked.
    await expect(page.getByLabel(/6-digit code/i)).toBeVisible({ timeout: 15_000 });
    await ctx.close();
  });
});

// ===================================================================== unlock (Chromium virtual authenticator)
test.describe('unlock', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'the virtual authenticator is Chromium only');

  test('turns on after first sign-in', async ({ page }) => {
    await virtualAuthenticator(page);
    await signInParentAt(page);
    await throughToApp(page);
    const offer = page.getByRole('dialog', { name: 'Use fingerprint to open ScholarHelm?' });
    await expect(offer).toBeVisible();
    await expect(offer.getByRole('button', { name: 'Not now' })).toBeVisible();
    await offer.getByRole('button', { name: 'Turn on' }).click();
    await expect(offer).toBeHidden();
    // From now on the saved sign-in is kept only encrypted.
    await expect.poll(() => savedSignIn(page)).toMatch(/^unlock:/);
    expect(await savedSignIn(page)).not.toContain('refresh_token');
  });

  test('not now is remembered', async ({ page }) => {
    await virtualAuthenticator(page);
    await signInParentAt(page);
    await throughToApp(page);
    await page.getByRole('dialog', { name: 'Use fingerprint to open ScholarHelm?' }).getByRole('button', { name: 'Not now' }).click();
    await page.reload();
    await expect(inApp(page)).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(page.getByRole('dialog', { name: /to open ScholarHelm\?/ })).toHaveCount(0);
  });

  test('opens with biometrics', async ({ page }) => {
    await virtualAuthenticator(page);
    await signInParentAt(page);
    await throughToApp(page);
    await page.getByRole('dialog', { name: /to open ScholarHelm\?/ }).getByRole('button', { name: 'Turn on' }).click();
    await expect.poll(() => savedSignIn(page)).toMatch(/^unlock:/);
    // The app is opened again: the phone checks the person, the server gives the key back, the app opens.
    await page.reload();
    await expect(inApp(page)).toBeVisible({ timeout: 20_000 });
    await expect(lockScreen(page)).toHaveCount(0);
  });

  test('three failures offer passcode or password', async ({ page }) => {
    const auth = await virtualAuthenticator(page);
    await signInParentAt(page);
    await throughToApp(page);
    await page.getByRole('dialog', { name: /to open ScholarHelm\?/ }).getByRole('button', { name: 'Turn on' }).click();
    await expect.poll(() => savedSignIn(page)).toMatch(/^unlock:/);
    await auth.verified(false); // the phone does not recognise the person
    await page.reload();
    await expect(lockScreen(page)).toBeVisible();
    await expect(page.locator('[data-shell]')).toHaveCount(0);
    const again = page.getByRole('button', { name: 'Open with fingerprint' });
    await expect(again).toBeEnabled();
    await again.click();
    await expect(again).toBeEnabled();
    await again.click();
    await expect(page.getByRole('button', { name: 'Use passcode' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in with password' })).toBeVisible();
    // "Use passcode": the phone's own prompt, which offers its passcode.
    await auth.verified(true);
    await page.getByRole('button', { name: 'Use passcode' }).click();
    await expect(inApp(page)).toBeVisible({ timeout: 20_000 });
  });

  test('sign in with password after failures', async ({ page }) => {
    const auth = await virtualAuthenticator(page);
    await signInParentAt(page);
    await throughToApp(page);
    await page.getByRole('dialog', { name: /to open ScholarHelm\?/ }).getByRole('button', { name: 'Turn on' }).click();
    await expect.poll(() => savedSignIn(page)).toMatch(/^unlock:/);
    await auth.verified(false);
    await page.reload();
    for (let i = 0; i < 2; i++) {
      const again = page.getByRole('button', { name: 'Open with fingerprint' });
      await expect(again).toBeEnabled();
      await again.click();
    }
    await page.getByRole('button', { name: 'Sign in with password' }).click();
    await page.waitForURL(/sign-in/);
    expect(await savedSignIn(page)).toBe('');
  });

  test('no platform authenticator opens app', async ({ page }) => {
    // No virtual authenticator: this browser cannot check a face or finger.
    await signInParentAt(page);
    await throughToApp(page);
    await page.waitForTimeout(1500);
    await expect(page.getByRole('dialog', { name: /to open ScholarHelm\?/ })).toHaveCount(0);
    await page.reload();
    await expect(inApp(page)).toBeVisible();
    await expect(lockScreen(page)).toHaveCount(0);
    await page.goto(`${LOCAL}/settings`);
    await expect(page.getByRole('switch', { name: /to open ScholarHelm/ })).toHaveCount(0);
  });

  test('settings switch turns it off', async ({ page }) => {
    await virtualAuthenticator(page);
    await signInParentAt(page);
    await throughToApp(page);
    await page.getByRole('dialog', { name: /to open ScholarHelm\?/ }).getByRole('button', { name: 'Turn on' }).click();
    await expect.poll(() => savedSignIn(page)).toMatch(/^unlock:/);
    await page.goto(`${LOCAL}/settings`);
    await expect(lockScreen(page)).toBeVisible();
    await expect(inApp(page)).toBeVisible({ timeout: 20_000 });
    const sw = page.getByRole('switch', { name: 'Use fingerprint to open ScholarHelm' });
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await expect.poll(() => savedSignIn(page)).toContain('refresh_token');
    await page.reload();
    await expect(inApp(page)).toBeVisible();
    await expect(lockScreen(page)).toHaveCount(0);
    // And it is not offered again by itself.
    await page.waitForTimeout(1500);
    await expect(page.getByRole('dialog', { name: /to open ScholarHelm\?/ })).toHaveCount(0);
  });
});

// ===================================================================== devices
async function newPhone(browser: Browser): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], baseURL: `http://127.0.0.1:${PORT}` });
  const page = await ctx.newPage();
  await signInWithEmail(page, PARENT);
  await getThrough(page);
  return { ctx, page };
}
const refreshToken = async (page: Page) => JSON.parse(await savedSignIn(page) || '{}').refresh_token as string;
const refreshWorks = async (token: string) => (await fetch(`${API}/auth/v1/token?grant_type=refresh_token`, {
  method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: token }),
})).status === 200;

test.describe('devices', () => {
  test('list shows this device', async ({ browser }) => {
    const a = await newPhone(browser);
    await a.page.goto('/settings');
    const list = a.page.getByRole('list', { name: 'Devices signed in' });
    await expect(list).toBeVisible();
    const mine = list.getByRole('listitem').filter({ hasText: 'This device' });
    await expect(mine).toContainText('Android phone, Chrome');
    await expect(mine).toContainText(/Last used (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) \d{1,2} [A-Z][a-z]+ \d{4}/);
    await expect(list).not.toContainText(/\d+\.\d+\.\d+\.\d+/); // no internet address
    await a.ctx.close();
  });

  test('sign out one device ends its session', async ({ browser }) => {
    // Start from no sign-ins for the demo parent, so the list holds exactly these two phones.
    sql(`delete from auth.sessions where user_id = (select id from auth.users where email = '${PARENT}')`);
    const a = await newPhone(browser);
    const b = await newPhone(browser);
    const bToken = await refreshToken(b.page);
    await a.page.goto('/settings');
    const list = a.page.getByRole('list', { name: 'Devices signed in' });
    await expect(list.getByRole('listitem')).toHaveCount(2);
    const other = list.getByRole('listitem').filter({ hasNotText: 'This device' });
    await other.getByRole('button', { name: /^Sign out / }).click();
    await a.page.getByRole('dialog').getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(list.getByRole('listitem')).toHaveCount(1);
    // The other phone's refresh token no longer works on the server.
    expect(await refreshWorks(bToken)).toBe(false);
    await a.ctx.close();
    await b.ctx.close();
  });

  test('sign out of all devices', async ({ browser }) => {
    const a = await newPhone(browser);
    const b = await newPhone(browser);
    const bToken = await refreshToken(b.page);
    await a.page.goto('/settings');
    await a.page.getByRole('button', { name: 'Sign out of all devices' }).click();
    await a.page.getByRole('dialog').getByRole('button', { name: 'Sign out of all devices' }).click();
    await a.page.waitForURL(/sign-in/);
    expect(await refreshWorks(bToken)).toBe(false);
    await a.ctx.close();
    await b.ctx.close();
  });
});

// ===================================================================== device profiles
// A software passkey in the page, for browsers without a virtual
// authenticator. It signs exactly as a phone does (ES256, the same data),
// so the server's real check runs. localStorage '__pk_uv' = 'no' makes the
// phone "not recognise" the person.
const SOFTWARE_PASSKEY = () => {
  const enc = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
  const der = (raw: Uint8Array) => {
    const part = (v: Uint8Array) => { let i = 0; while (i < v.length - 1 && v[i] === 0) i++; let t = v.subarray(i); if (t[0]! & 0x80) t = new Uint8Array([0, ...t]); return new Uint8Array([2, t.length, ...t]); };
    const r = part(raw.subarray(0, 32)), s = part(raw.subarray(32));
    return new Uint8Array([0x30, r.length + s.length, ...r, ...s]);
  };
  const PKC = (window.PublicKeyCredential ?? function PublicKeyCredential() {}) as unknown as { isUserVerifyingPlatformAuthenticatorAvailable: () => Promise<boolean> };
  PKC.isUserVerifyingPlatformAuthenticatorAvailable = async () => true;
  (window as unknown as { PublicKeyCredential: unknown }).PublicKeyCredential = PKC;
  const creds = navigator.credentials as unknown as Record<string, unknown>;
  creds.create = async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const id = crypto.getRandomValues(new Uint8Array(32));
    const spki = await crypto.subtle.exportKey('spki', pair.publicKey);
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    localStorage.setItem(`__pk:${enc(id)}`, JSON.stringify(jwk));
    return { id: enc(id), rawId: id.buffer, type: 'public-key',
      response: { getPublicKey: () => spki, getPublicKeyAlgorithm: () => -7, clientDataJSON: new ArrayBuffer(0), attestationObject: new ArrayBuffer(0) } };
  };
  creds.get = async ({ publicKey }: { publicKey: PublicKeyCredentialRequestOptions }) => {
    await new Promise((ok) => setTimeout(ok, 150));
    if (localStorage.getItem('__pk_uv') === 'no') throw new DOMException('The operation either timed out or was not allowed.', 'NotAllowedError');
    const id = new Uint8Array(publicKey.allowCredentials![0]!.id as ArrayBuffer);
    const jwk = JSON.parse(localStorage.getItem(`__pk:${enc(id)}`) ?? 'null');
    if (!jwk) throw new DOMException('No passkey', 'NotAllowedError');
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const rp = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(publicKey.rpId ?? location.hostname)));
    const auth = new Uint8Array(37);
    auth.set(rp, 0);
    auth[32] = 0x05;
    const client = new TextEncoder().encode(JSON.stringify({ type: 'webauthn.get', challenge: enc(publicKey.challenge as ArrayBuffer), origin: location.origin }));
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', client));
    const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new Uint8Array([...auth, ...hash])));
    return { id: enc(id), rawId: id.buffer, type: 'public-key',
      response: { authenticatorData: auth.buffer, clientDataJSON: client.buffer, signature: der(raw).buffer, userHandle: null } };
  };
};

// WebKit could not be installed here, so the iPhone 15 profile runs in Chromium.
const { defaultBrowserType: _i, ...iphone15 } = devices['iPhone 15'];
const { defaultBrowserType: _p, ...pixel7 } = devices['Pixel 7'];
const PROFILES = [
  { name: 'iPhone 15', use: iphone15, word: 'Face ID' },
  { name: 'Pixel 7', use: pixel7, word: 'fingerprint' },
];
const shots = process.env.SIGNIN_SHOTS === '1';
const shotDir = `${here}../../docs/design/signin-v2`;

for (const p of PROFILES) {
  test.describe(`profile ${p.name}`, () => {
    test(`unlock wording and layout (${p.name})`, async ({ browser }) => {
      test.setTimeout(180_000);
      for (const scheme of shots ? (['light', 'dark'] as const) : (['light'] as const)) {
        const ctx = await browser.newContext({ ...p.use, colorScheme: scheme, ...(shots ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 } : {}) });
        const page = await ctx.newPage();
        await page.addInitScript(SOFTWARE_PASSKEY);
        const shot = async (name: string) => {
          if (!shots || p.name !== 'iPhone 15') return;
          mkdirSync(shotDir, { recursive: true });
          await page.waitForTimeout(400);
          await page.screenshot({ path: `${shotDir}/${name}-${scheme === 'light' ? 'day' : 'night'}.png` });
        };
        const noSideways = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

        await signInParentAt(page);
        await throughToApp(page);
        const offer = page.getByRole('dialog', { name: `Use ${p.word} to open ScholarHelm?` });
        await expect(offer).toBeVisible();
        for (const b of ['Turn on', 'Not now']) {
          const box = await offer.getByRole('button', { name: b }).boundingBox();
          expect(box!.height).toBeGreaterThanOrEqual(44);
        }
        await shot('unlock-prompt');
        await offer.getByRole('button', { name: 'Turn on' }).click();
        await expect.poll(() => savedSignIn(page)).toMatch(/^unlock:/);

        // Locked: the phone does not recognise the person three times.
        await page.evaluate(() => localStorage.setItem('__pk_uv', 'no'));
        await page.reload();
        await expect(lockScreen(page)).toBeVisible();
        const open = page.getByRole('button', { name: `Open with ${p.word}` });
        await expect(open).toBeEnabled();
        await noSideways();
        await shot('lock-screen');
        await open.click();
        await expect(open).toBeEnabled();
        await open.click();
        await expect(page.getByRole('button', { name: 'Use passcode' })).toBeVisible();
        await noSideways();
        await shot('three-failures');
        await page.evaluate(() => localStorage.removeItem('__pk_uv'));
        await page.getByRole('button', { name: 'Use passcode' }).click();
        await expect(inApp(page)).toBeVisible({ timeout: 20_000 });

        await page.goto(`${LOCAL}/settings`);
        await expect(inApp(page)).toBeVisible({ timeout: 20_000 });
        const sw = page.getByRole('switch', { name: `Use ${p.word} to open ScholarHelm` });
        await expect(sw).toHaveAttribute('aria-checked', 'true');
        await sw.scrollIntoViewIfNeeded();
        await noSideways();
        await shot('settings-switch');
        const devicesCard = page.getByRole('list', { name: 'Devices signed in' });
        await expect(devicesCard).toContainText(p.name === 'iPhone 15' ? 'iPhone, Safari' : 'Android phone, Chrome');
        await devicesCard.scrollIntoViewIfNeeded();
        await shot('devices-signed-in');
        await ctx.close();
      }
    });
  });
}
