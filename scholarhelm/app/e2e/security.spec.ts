// Step 3, "Locks and keys": the acceptance tests for the app side
// (docs/PHASES.md). The server tests (pgTAP and the API test) are in
// supabase/ and scripts/; this file checks what the browser does.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { chooseRole, enterCode, getThrough, PASSWORD, signInWithEmail } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const env = Object.fromEntries(readFileSync(`${here}../.env.local`, 'utf8').split('\n')
  .map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter((m): m is RegExpMatchArray => m !== null).map((m) => [m[1], m[2]!.trim()]));
const API = (env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321').replace(/\/$/, '');
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';

/**
 * Moves the page's clock forward (Date only; timers run as normal), so
 * "6 minutes later" or "7 days later" can be checked without waiting.
 * The offset is kept for the tab in sessionStorage, so it survives a reload.
 */
async function clockOffset(page: Page) {
  await page.addInitScript(() => {
    const Real = Date;
    const offset = () => Number(sessionStorage.getItem('test-clock-offset') ?? 0);
    class Shifted extends Real {
      constructor(...a: unknown[]) {
        if (a.length === 0) super(Real.now() + offset());
        else super(...(a as [number]));
      }
      static now() {
        return Real.now() + offset();
      }
    }
    (window as unknown as { Date: DateConstructor }).Date = Shifted as unknown as DateConstructor;
  });
}
const moveClock = (page: Page, ms: number) => page.evaluate((n) => sessionStorage.setItem('test-clock-offset', String(n)), ms);

const DB = process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const claims = (jwt: string) => JSON.parse(Buffer.from(jwt.split('.')[1]!, 'base64url').toString()) as Record<string, unknown>;

async function pinCall(body: Record<string, unknown>, token?: string): Promise<{ status: number; body: Record<string, string> }> {
  const res = await fetch(`${API}/functions/v1/pin`, {
    method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${token ?? KEY}`, 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, string> };
}

/** A device key made outside the browser, with the signature the pin function asks for when a PIN is set. */
async function deviceKeyFields() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const publicKey = Buffer.from(await crypto.subtle.exportKey('spki', pair.publicKey)).toString('base64');
  const signature = Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey,
    new TextEncoder().encode(`scholarhelm-pin-set\n${publicKey}`))).toString('base64');
  return { public_key: publicKey, signature };
}

/** Signs in as the demo parent on a phone and sets the PIN 482916 in Security. */
async function setPinInApp(page: Page) {
  await signInParent(page);
  await page.goto('/settings/security');
  await page.getByLabel('New PIN', { exact: true }).fill('482916');
  await page.getByLabel('Type the PIN again', { exact: true }).fill('482916');
  await page.getByRole('button', { name: 'Set PIN' }).click();
  await expect(page.getByText('PIN set.', { exact: false })).toBeVisible();
}

async function signInParent(page: Page) {
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
}

async function openPasswordForm(page: Page) {
  await page.goto('/settings/security');
  await expect(page.getByLabel('New password', { exact: true })).toBeVisible();
}

async function tryPassword(page: Page, pw: string) {
  await page.getByLabel('New password', { exact: true }).fill(pw);
  await page.getByLabel('Type it again', { exact: true }).fill(pw);
  await page.getByRole('button', { name: 'Save new password' }).click();
}

const refusal = (page: Page, text: string) => page.locator('#main').getByRole('alert').filter({ hasText: text });
const fieldError = (page: Page) => page.locator('#main').getByRole('alert').filter({ hasText: /Use at least 15|too common|your own name|school's name/ });
// Staff change these settings on a computer; there the phone lock does not
// cover the app when the clock is moved on.
const { defaultBrowserType: _browser, ...desktop } = devices['Desktop Chrome'];

test.describe('auth', () => {
  test('password under 15 refused (app)', async ({ page }) => {
    await signInParent(page);
    await openPasswordForm(page);
    await tryPassword(page, 'Mango-river-27');  // 14 characters
    await expect(refusal(page, 'Use at least 15 characters.')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByLabel('New password', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  });

  test('common password refused (app)', async ({ page }) => {
    await signInParent(page);
    await openPasswordForm(page);
    await tryPassword(page, 'password1234567');
    await expect(refusal(page, 'That password is too common.')).toBeVisible();
    // The list is its own file, fetched only when a password is checked.
    const lists = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /common-passwords/.test(n)));
    expect(lists.length).toBe(1);
  });

  test('own name in password refused (app)', async ({ page }) => {
    await signInParent(page);
    await openPasswordForm(page);
    await tryPassword(page, 'Andrea-likes-rain-2027');
    await expect(refusal(page, "Don't use your own name or email in your password.")).toBeVisible();
  });

  test('school name or code in password refused (app)', async ({ page }) => {
    await signInParent(page);
    await openPasswordForm(page);
    await tryPassword(page, 'DemoHigh-forever-2027');
    await expect(refusal(page, "Don't use your school's name or code in your password.")).toBeVisible();
    await tryPassword(page, 'green-dhs-river-2027');
    await expect(refusal(page, "Don't use your school's name or code in your password.")).toBeVisible();
    // A good sentence passes the rules and goes on to "Confirm it's you" (or saving).
    await tryPassword(page, 'mango river 2027 tree');
    await expect(fieldError(page)).toHaveCount(0);
  });

  test('caps lock warning shown', async ({ page }) => {
    await page.goto('/sign-in');
    await chooseRole(page, 'Parent');
    if (!(await page.getByLabel('Email', { exact: true }).isVisible())) await page.getByRole('button', { name: 'Continue with Email' }).click();
    const box = page.getByLabel('Password', { exact: true });
    await box.focus();
    await expect(page.getByText('Caps Lock is on.')).toHaveCount(0);
    // Playwright cannot switch the real Caps Lock on, so the key event the
    // browser would send is sent directly.
    await box.evaluate((el) => el.dispatchEvent(new KeyboardEvent('keyup', { key: 'A', bubbles: true, modifierCapsLock: true })));
    await expect(page.getByText('Caps Lock is on.')).toBeVisible();
    await box.evaluate((el) => el.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true, modifierCapsLock: false })));
    await expect(page.getByText('Caps Lock is on.')).toHaveCount(0);
    // Show and Hide are written on the button, not only an icon.
    await box.fill('secret words');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(box).toHaveAttribute('type', 'text');
    await expect(page.getByRole('button', { name: 'Hide password' })).toContainText('Hide');
  });

  test('computer shows password first', async ({ browser }) => {
    const computer = await browser.newContext({ ...devices['Desktop Chrome'], baseURL: test.info().project.use.baseURL });
    const page = await computer.newPage();
    await page.goto('/sign-in');
    await chooseRole(page, 'Parent');
    // On a computer the email and password boxes are open at once, before any Face ID or fingerprint button.
    await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue with Email' })).toHaveCount(0);
    await computer.close();

    // On a phone the password is one tap away, after Face ID or the PIN.
    const phone = await browser.newContext({ ...devices['Pixel 7'], baseURL: test.info().project.use.baseURL });
    const p2 = await phone.newPage();
    await p2.goto('/sign-in');
    await chooseRole(p2, 'Parent');
    await expect(p2.getByRole('button', { name: 'Continue with Email' })).toBeVisible();
    await expect(p2.getByLabel('Password', { exact: true })).toHaveCount(0);
    await phone.close();
  });
});

test.describe('reauth', () => {
  test.use(desktop);
  test('password change asks for fresh code (app)', async ({ page }) => {
    await clockOffset(page);
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await enterCode(page);
    await getThrough(page);
    await moveClock(page, 6 * 60_000);
    await openPasswordForm(page);
    await tryPassword(page, 'mango river 2027 tree');
    const dialog = page.getByRole('dialog', { name: "Confirm it's you" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel(/6-digit code/i)).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('email change asks for fresh code (app)', async ({ page }) => {
    await clockOffset(page);
    await signInParent(page);
    await moveClock(page, 6 * 60_000);
    await page.goto('/settings/security');
    await page.getByLabel('New email', { exact: true }).fill('demo.parent.new@demohigh.example');
    await page.getByRole('button', { name: 'Change email' }).click();
    const dialog = page.getByRole('dialog', { name: "Confirm it's you" });
    await expect(dialog).toBeVisible();
    // A family member has no authenticator app, so they type their password.
    await expect(dialog.getByLabel('Password', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText('Check your email')).toHaveCount(0);
  });

  test('school settings needs fresh code', async ({ page }) => {
    await clockOffset(page);
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await enterCode(page);
    await getThrough(page);
    await moveClock(page, 6 * 60_000);
    await page.goto('/school-settings');
    await page.getByRole('button', { name: 'Save grading scale' }).click();
    const dialog = page.getByRole('dialog', { name: "Confirm it's you" });
    await expect(dialog).toBeVisible();
    await enterCode(page);
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('alert').filter({ hasText: 'Saved' }).or(page.getByText('Saved', { exact: true })).first()).toBeVisible();
  });
});

async function newSignedInParent(browser: Browser) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], baseURL: test.info().project.use.baseURL });
  const page = await ctx.newPage();
  await signInParent(page);
  return { ctx, page };
}

const storedRefreshToken = (page: Page) => page.evaluate(() => {
  const raw = localStorage.getItem('scholarhelm-auth') ?? 'null';
  return (JSON.parse(raw) as { refresh_token?: string } | null)?.refresh_token ?? '';
});

test.describe('session', () => {
  test('sign out everywhere', async ({ browser }) => {
    const a = await newSignedInParent(browser);
    const b = await newSignedInParent(browser);
    const otherToken = await storedRefreshToken(b.page);
    expect(otherToken).not.toBe('');

    await a.page.goto('/settings');
    await a.page.getByRole('button', { name: 'Sign out everywhere' }).click();
    await a.page.getByRole('dialog').getByRole('button', { name: 'Sign out everywhere' }).click();
    await a.page.waitForURL(/sign-in/);
    await expect(a.page.getByText('You signed out on all your devices.')).toBeVisible();

    // The other phone's saved sign-in no longer works on the server.
    const res = await fetch(`${API}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ refresh_token: otherToken }),
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
    await a.ctx.close();
    await b.ctx.close();
  });

  test('phone asks for pin after 5 minutes away (app)', async ({ page }) => {
    await clockOffset(page);
    await signInParent(page);
    await expect(page.locator('[data-phone-lock]')).toHaveCount(0);
    // The app goes to the background, and comes back 6 minutes later.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await moveClock(page, 6 * 60_000);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const lock = page.locator('[data-phone-lock]');
    await expect(lock).toBeVisible();
    // Nothing of the app shows behind it.
    await expect(page.locator('[data-shell]')).toHaveCount(0);
    // Without a PIN or Face ID on this phone, the password opens it again.
    await lock.getByRole('button', { name: 'Use your password instead' }).click();
    await lock.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await lock.getByRole('button', { name: 'Open', exact: true }).click();
    await expect(page.locator('[data-shell] #page-title')).toBeVisible();

    // Opening the app cold after 6 minutes away also asks first.
    await moveClock(page, 12 * 60_000);
    await page.reload();
    await expect(page.locator('[data-phone-lock]')).toBeVisible();
  });

  test('family signed out after the agreed time (app)', async ({ page }) => {
    await clockOffset(page);
    await signInParent(page);
    await moveClock(page, 7 * 24 * 60 * 60_000 + 60_000);
    await page.reload();
    await page.waitForURL(/sign-in/);
    await expect(page.getByText('You were signed out because the app was not used for a while.', { exact: false })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('scholarhelm-auth'))).toBeNull();
  });

  test('old driver phone secret cleared', async ({ page }) => {
    await page.goto('/sign-in');
    await page.evaluate(() => {
      localStorage.setItem('scholarhelm-phone:00000000-0000-0000-0000-000000000001', JSON.stringify({ token: 'a'.repeat(64), expires_at: '2099-01-01T00:00:00Z' }));
      localStorage.setItem('scholarhelm-other', 'kept');
    });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Who are you?' }).or(page.getByRole('button', { name: 'Change role' })).first()).toBeVisible();
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.filter((k) => k.startsWith('scholarhelm-phone:'))).toEqual([]);
    expect(keys).toContain('scholarhelm-other');
  });
});

test.describe('pin', () => {
  test('no signal shows a clear message', async ({ page, context }) => {
    await clockOffset(page);
    await signInParent(page);
    // A phone with a PIN set (the record only; nothing is sent to the server here).
    await page.evaluate(() => localStorage.setItem('scholarhelm-pin-device', '00000000-0000-0000-0000-0000000000aa'));
    await context.setOffline(true);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await moveClock(page, 6 * 60_000);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const lock = page.locator('[data-phone-lock]');
    await expect(lock).toBeVisible();
    await expect(lock.getByText('The PIN needs signal', { exact: false })).toBeVisible();
    await context.setOffline(false);
    await page.evaluate(() => localStorage.removeItem('scholarhelm-pin-device'));
  });

  // The tests below need the `pin` Edge Function running on the local
  // stack (supabase/functions/pin).

  test('setting a pin needs fresh sign-in', async ({ page }) => {
    await signInParent(page);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('scholarhelm-auth') ?? '{}') as { access_token: string; refresh_token: string });
    const sessionId = claims(stored.access_token).session_id as string;
    // The sign-in happened 10 minutes ago (as if): the server keeps the time
    // of each proof; a refreshed token keeps the old time.
    sql(`update auth.mfa_amr_claims set created_at = now() - interval '10 minutes', updated_at = now() - interval '10 minutes' where session_id = '${sessionId}'`);
    const refreshed = await (await fetch(`${API}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: stored.refresh_token }),
    })).json() as { access_token: string };
    const stale = refreshed.access_token;
    const res = await pinCall({ action: 'set', pin: '482916', ...(await deviceKeyFields()) }, stale);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('reauth_required');
    expect(sql(`select count(*) from private.trusted_phones where kind = 'pin' and session_id = '${sessionId}'`)).toBe('0');
  });

  test('stored only as a slow hash on the server', async ({ page }) => {
    await setPinInApp(page);
    const row = sql(`select pin_hash || '|' || (wrapping_key is not null) from private.trusted_phones
      where kind = 'pin' and revoked_at is null and user_id = (select id from auth.users where email = 'demo.parent@demohigh.example')
      order by created_at desc limit 1`);
    const [hash, hasKey] = row.split('|');
    expect(hash).toMatch(/^scrypt\$65536\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    expect(hash).not.toContain('482916');
    expect(hasKey).toBe('true');
    // The browser cannot read the table.
    const direct = await page.evaluate(async ([api, key]) => (await fetch(`${api}/rest/v1/trusted_phones?select=pin_hash`, { headers: { apikey: key! } })).status, [API, KEY]);
    expect(direct).toBeGreaterThanOrEqual(400);
  });

  test('wrong device key refused', async ({ page }) => {
    await setPinInApp(page);
    const device = await page.evaluate(() => localStorage.getItem('scholarhelm-pin-device'));
    expect(device).toMatch(/^[0-9a-f-]{36}$/);
    const ch = await pinCall({ action: 'challenge', device_id: device });
    expect(ch.status).toBe(200);
    // Signed with a different key, with the right PIN.
    const other = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
    const signature = Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, other.privateKey,
      new TextEncoder().encode(`scholarhelm-pin-unlock\n${device}\n${ch.body.nonce}`))).toString('base64');
    const res = await pinCall({ action: 'unlock', device_id: device, nonce: ch.body.nonce, signature, pin: '482916' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('bad_device');
    expect(res.body.wrapping_key).toBeUndefined();
  });

  test('refresh token unreadable without pin', async ({ page }) => {
    await setPinInApp(page);
    const stored = await page.evaluate(() => localStorage.getItem('scholarhelm-auth') ?? '');
    expect(stored.startsWith('pin:')).toBe(true);
    expect(stored).not.toContain('refresh_token');
    expect(stored).not.toContain('access_token');
    // Opening the app again shows only the lock; the PIN opens it.
    await page.reload();
    const lock = page.locator('[data-phone-lock]');
    await expect(lock).toBeVisible();
    await expect(page.locator('[data-shell]')).toHaveCount(0);
    await lock.getByLabel('Your 6-digit PIN').fill('482916');
    await lock.getByRole('button', { name: 'Open with PIN' }).click();
    await expect(page.locator('[data-shell] #page-title')).toBeVisible();
    // Still sealed after opening.
    expect((await page.evaluate(() => localStorage.getItem('scholarhelm-auth') ?? '')).startsWith('pin:')).toBe(true);
  });

  test('fifth wrong pin ends the session on the server', async ({ page }) => {
    test.setTimeout(120_000);
    await setPinInApp(page);
    const device = await page.evaluate(() => localStorage.getItem('scholarhelm-pin-device'));
    const sessionId = sql(`select session_id from private.trusted_phones where id = '${device}'`);
    expect(sql(`select count(*) from auth.sessions where id = '${sessionId}'`)).toBe('1');
    await page.reload();
    const lock = page.locator('[data-phone-lock]');
    await expect(lock).toBeVisible();
    const ended = lock.getByText('Your PIN was switched off after too many tries.');
    for (let i = 0; i < 12 && !(await ended.isVisible()); i++) {
      await lock.getByLabel('Your 6-digit PIN').fill('593017');
      await lock.getByRole('button', { name: 'Open with PIN' }).click();
      const alert = lock.getByRole('alert').last();
      await expect(alert).toBeVisible();
      const text = (await alert.textContent()) ?? '';
      const wait = /Wait (\d+) second/.exec(text);
      // The server makes each try wait a little longer (1, 2, 4, 8 seconds).
      await page.waitForTimeout(wait ? Number(wait[1]) * 1000 + 500 : 1500);
    }
    await expect(ended).toBeVisible();
    expect(sql(`select count(*) from auth.sessions where id = '${sessionId}'`)).toBe('0');
    expect(sql(`select (wrapping_key is null and pin_hash is null and revoked_at is not null) from private.trusted_phones where id = '${device}'`)).toBe('t');
    expect(await page.evaluate(() => localStorage.getItem('scholarhelm-pin-device'))).toBeNull();
  });
});

test.describe('csp', () => {
  const dist = `${here}../dist`;
  const headerPolicy = () => {
    const headers = readFileSync(`${dist}/_headers`, 'utf8');
    const block = headers.split(/\n(?=\S)/).find((b) => b.startsWith('/*'))!;
    return block.match(/Content-Security-Policy:\s*(.+)/)![1]!.trim();
  };
  const metaPolicy = () => {
    const html = readFileSync(`${dist}/index.html`, 'utf8');
    return html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)![1]!.replace(/&#39;/g, "'").replace(/&quot;/g, '"');
  };
  const directives = (p: string) => new Map(p.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
    const [name, ...v] = d.split(/\s+/);
    return [name!, v.join(' ')] as const;
  }));

  test('no inline script or style outside the hash list', async ({ page }) => {
    const html = readFileSync(`${dist}/index.html`, 'utf8');
    const policy = directives(headerPolicy());
    // Every inline script in the built page is listed by its hash; no 'unsafe-inline' for scripts.
    expect(policy.get('script-src') ?? '').not.toContain("'unsafe-inline'");
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]!).filter((s) => s.trim());
    const crypto = await import('node:crypto');
    for (const body of inline) {
      const hash = `'sha256-${crypto.createHash('sha256').update(body).digest('base64')}'`;
      expect(policy.get('script-src')).toContain(hash);
    }
    // Inline style blocks are listed by hash too; no style attributes in the built page.
    expect(policy.get('style-src') ?? '').not.toContain("'unsafe-inline'");
    for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      expect(policy.get('style-src')).toContain(`'sha256-${crypto.createHash('sha256').update(m[1]!).digest('base64')}'`);
    }
    expect(html).not.toMatch(/\sstyle="/);
    // And the browser reports no blocked inline code while the app runs.
    const blocked: string[] = [];
    await page.exposeFunction('reportViolation', (v: string) => blocked.push(v));
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { reportViolation: (v: string) => void }).reportViolation(`${e.violatedDirective} ${e.blockedURI}`)));
    await signInParent(page);
    await page.goto('/marks');
    await expect(page.locator('#page-title')).toBeVisible();
    expect(blocked).toEqual([]);
  });

  test('header and meta policies match', () => {
    const header = directives(headerPolicy());
    const meta = directives(metaPolicy());
    // frame-ancestors only works in the header, so the meta tag leaves it out.
    expect(header.has('frame-ancestors')).toBe(true);
    expect(meta.has('frame-ancestors')).toBe(false);
    header.delete('frame-ancestors');
    expect([...meta.entries()].sort()).toEqual([...header.entries()].sort());
  });

  test('trusted types enforced', async ({ page }) => {
    const blocked: string[] = [];
    await page.exposeFunction('reportViolation', (v: string) => blocked.push(v));
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { reportViolation: (v: string) => void }).reportViolation(`${e.violatedDirective} ${e.blockedURI}`)));
    await signInParent(page);
    const result = await page.evaluate(() => {
      const tt = (window as unknown as { trustedTypes?: { defaultPolicy: unknown } }).trustedTypes;
      let refused = false;
      try {
        document.createElement('div').innerHTML = '<img src=x onerror=alert(1)>';
      } catch {
        refused = true;
      }
      let scriptRefused = false;
      try {
        const s = document.createElement('script');
        s.src = 'https://example.com/x.js';
      } catch {
        scriptRefused = true;
      }
      return { hasDefault: Boolean(tt?.defaultPolicy), refused, scriptRefused };
    });
    expect(result).toEqual({ hasDefault: true, refused: true, scriptRefused: true });
    // The app itself still works with Trusted Types on: a few screens open, with no blocked code.
    blocked.length = 0;
    for (const path of ['/today', '/timetable', '/marks', '/messages', '/settings']) {
      await page.goto(path);
      await expect(page.locator('#page-title')).toBeVisible();
    }
    expect(blocked).toEqual([]);
  });
});
