// Security v3, feature 3: Cloudflare Turnstile on the sign-in and
// forgot-password forms. Runs against a build made with Cloudflare's
// published TEST site key (1x00000000000000000000AA, always passes):
//
//   npm run e2e:captcha
//
// which sets VITE_TURNSTILE_SITE_KEY for the build and uses its own port,
// so it never reuses an ordinary build. Without that key the build has no
// robot check and this file does not apply.
//
// Where challenges.cloudflare.com cannot be reached (the build computer
// blocks it), TURNSTILE_STAND_IN=1 serves a small stand-in at the real
// script address: it draws a frame from challenges.cloudflare.com and
// answers with Cloudflare's documented dummy token, like the test key
// does. The app, the security policy and Trusted Types are the real ones.
import { expect, test, type Page, type Request } from '@playwright/test';
import { chooseRole, getThrough, PASSWORD } from './helpers';

const TEST_SITE_KEY = '1x00000000000000000000AA';
const DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

test.skip(process.env.VITE_TURNSTILE_SITE_KEY !== TEST_SITE_KEY, 'needs a build with the Turnstile test site key (npm run e2e:captcha)');

const STAND_IN = `
window.turnstile = {
  render(el, o) {
    if (o.sitekey !== ${JSON.stringify(TEST_SITE_KEY)}) throw new Error('wrong site key');
    const f = document.createElement('iframe');
    f.src = 'https://challenges.cloudflare.com/cdn-cgi/challenge-platform/stand-in';
    f.title = 'Widget containing a Cloudflare security challenge';
    f.style.width = '100%'; f.style.height = '65px'; f.style.border = '0';
    el.appendChild(f);
    setTimeout(() => o.callback(${JSON.stringify(DUMMY_TOKEN)}), 100);
    return 'w' + Math.random().toString(36).slice(2);
  },
  reset() {},
  remove() {},
};`;

async function useStandIn(page: Page) {
  if (process.env.TURNSTILE_STAND_IN !== '1') return;
  await page.route((u) => u.href === SCRIPT, (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: STAND_IN }));
  await page.route((u) => u.href.startsWith('https://challenges.cloudflare.com/cdn-cgi/'), (r) =>
    r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><p style="font:14px sans-serif">Success!</p>' }));
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** The robot check's answer that the app sent with a Supabase Auth request. */
const sentToken = (r: Request) => {
  const b = r.postDataJSON() as { captcha_token?: string; gotrue_meta_security?: { captcha_token?: string } } | null;
  return b?.captcha_token ?? b?.gotrue_meta_security?.captcha_token; // sign-in function, or Supabase Auth itself
};

test('captcha › widget shown on sign-in and forgot password', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await useStandIn(page);

  // The security policy names challenges.cloudflare.com for scripts and frames, and nothing broader.
  await page.goto('/sign-in');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("script-src 'self' https://challenges.cloudflare.com;");
  expect(csp).toContain('frame-src https://challenges.cloudflare.com;');
  expect(csp!.match(/cloudflare/g)).toHaveLength(2);

  // Sign-in: the widget shows, and its answer goes with the password.
  await chooseRole(page, 'Parent');
  if (!(await page.getByLabel('Email', { exact: true }).isVisible())) await page.getByRole('button', { name: 'Continue with Email' }).click();
  const widget = page.locator('[data-turnstile]');
  await expect(widget).toBeVisible();
  await expect(widget.locator('iframe[src^="https://challenges.cloudflare.com/"]'), errors.join('\n')).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Email', { exact: true }).fill('demo.parent36@demohigh.example');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  const signIn = page.waitForRequest((r) => r.url().includes('/functions/v1/sign-in') && r.method() === 'POST');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  expect(sentToken(await signIn)).toBe(DUMMY_TOKEN);
  await getThrough(page);

  // Forgot password: the widget shows, and its answer goes with the request.
  await page.context().clearCookies();
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto('/forgot-password');
  await expect(page.locator('[data-turnstile] iframe[src^="https://challenges.cloudflare.com/"]')).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Email', { exact: true }).fill('demo.parent36@demohigh.example');
  const recover = page.waitForRequest((r) => r.url().includes('/auth/v1/recover') && r.method() === 'POST');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  expect(sentToken(await recover)).toBe(DUMMY_TOKEN);
  await expect(page.locator('[data-reset-sent]')).toBeVisible({ timeout: 15_000 });

  // The script loaded through the Trusted Types policy and the security policy, with no errors.
  expect(errors.filter((e) => /Content Security Policy|Trusted Type|Refused/i.test(e))).toEqual([]);
});

// Pictures for docs/design/security-v3/ (SECURITY_SHOTS=1). With the stand-in,
// the box shows the stand-in's frame, not Cloudflare's own drawing.
test('captcha › pictures', async ({ browser }) => {
  test.skip(process.env.SECURITY_SHOTS !== '1', 'pictures only when SECURITY_SHOTS=1');
  const { mkdirSync } = await import('node:fs');
  const dir = new URL('../../docs/design/security-v3/', import.meta.url).pathname;
  mkdirSync(dir, { recursive: true });
  const port = Number(process.env.E2E_PORT ?? 4173);
  const suffix = process.env.TURNSTILE_STAND_IN === '1' ? '-stand-in' : '';
  for (const scheme of ['light', 'dark'] as const) {
    const ctx = await browser.newContext({ ...test.info().project.use, baseURL: `http://127.0.0.1:${port}`, colorScheme: scheme, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await useStandIn(page);
    const name = (n: string) => `${dir}${n}${suffix}-${scheme === 'light' ? 'day' : 'night'}.png`;
    await page.goto('/sign-in');
    await chooseRole(page, 'Parent');
    if (!(await page.getByLabel('Email', { exact: true }).isVisible())) await page.getByRole('button', { name: 'Continue with Email' }).click();
    await expect(page.locator('[data-turnstile] iframe')).toBeVisible({ timeout: 15_000 });
    await page.locator('[data-turnstile]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: name('captcha-sign-in') });
    await page.goto('/forgot-password');
    await expect(page.locator('[data-turnstile] iframe')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: name('captcha-forgot') });
    await ctx.close();
  }
});
