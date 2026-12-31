// The sign-in look (owner, Thursday 31 December 2026: "Redesign ONLY the look and animation of the
// ScholarHelm JA sign-in screen (and the matching Forgot password and Set up your account screens)").
// The flow and security are unchanged (their own tests: signin, security, security-v3, captcha, offline,
// roles, step4); these check only the new look: the label inside the field that glides up, the emerald
// focus ring, the eye that becomes an eye with a slash, the Caps Lock hint, the Shared computer switch,
// the error under its field that clears on typing, the lockout banner with its countdown, the button that
// waits for both boxes, the loading state that keeps its size, the tick, Reduce Motion, no console errors
// and AA contrast by Day and by Night.
// The wrong-password and lockout answers are stood in for here (the sign-in Edge Function is answered by
// the test), so no account is locked; the real lock is tested in security-v3.spec.ts.
// With SIGNIN_LOOK_SHOTS=1 it also takes the pictures and the recording for docs/design/signin-look/.
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { chooseRole, PASSWORD } from './helpers';

const PORT = Number(process.env.E2E_PORT ?? 4173);
const BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = process.env.SIGNIN_LOOK_SHOTS === '1';
const dir = path.resolve(import.meta.dirname, '../../docs/design/signin-look');
const PARENT = 'demo.parent@demohigh.example';
const { defaultBrowserType: _i, ...iphone } = devices['iPhone 15'];
const SIZES = {
  iphone: { ...iphone, viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  desktop: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, screen: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
} as const;
type Size = keyof typeof SIZES;

/** This device can do Face ID or a passkey (so the Face ID / Passkey button shows, as on a real phone). */
const PASSKEY_READY = () => {
  const PKC = (window.PublicKeyCredential ?? function PublicKeyCredential() {}) as unknown as { isUserVerifyingPlatformAuthenticatorAvailable: () => Promise<boolean> };
  PKC.isUserVerifyingPlatformAuthenticatorAvailable = async () => true;
  (window as unknown as { PublicKeyCredential: unknown }).PublicKeyCredential = PKC;
};

async function open(browser: Browser, o: { size?: Size; scheme?: 'light' | 'dark'; reduce?: boolean; passkey?: boolean; video?: string } = {}) {
  const ctx = await browser.newContext({
    ...(o.size ? SIZES[o.size] : devices['Pixel 7']), baseURL: BASE, colorScheme: o.scheme ?? 'light', reducedMotion: o.reduce ? 'reduce' : 'no-preference',
    ...(o.video ? { recordVideo: { dir: o.video, size: { width: 390, height: 844 } } } : {}),
  });
  const page = await ctx.newPage();
  if (o.passkey) await page.addInitScript(PASSKEY_READY);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  return { ctx, page, errors };
}

/** The sign-in step with the email form open. */
async function toForm(page: Page) {
  await page.goto('/sign-in');
  await chooseRole(page, 'Parent');
  const more = page.getByRole('button', { name: 'Continue with Email' });
  if (await more.isVisible()) await more.click();
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
}

/** The sign-in Edge Function answered by the test (nothing is sent to the server). */
async function answer(page: Page, body: Record<string, unknown>, status = 400, delay = 0) {
  await page.route('**/functions/v1/sign-in', async (r) => {
    if (delay) await new Promise((ok) => setTimeout(ok, delay));
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });
}

const box = (page: Page, label: string) => page.getByLabel(label, { exact: true }).locator('xpath=ancestor::div[contains(@class,"sh-float-box")][1]');
const labelOf = (page: Page, label: string) => page.locator('label.sh-float-label', { hasText: new RegExp(`^${label}$`) });
const pill = (page: Page) => page.getByRole('button', { name: 'Sign in', exact: true });

/** Text contrast against the solid colour under it (the frosted card is drawn as its solid surface). */
async function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const parse = (c: string) => { const m = c.match(/[\d.]+/g)!.map(Number); return { r: m[0]!, g: m[1]!, b: m[2]!, a: m[3] ?? 1 }; };
    const lum = ({ r, g, b }: { r: number; g: number; b: number }) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const css = getComputedStyle(document.documentElement);
    const probe = document.createElement('div');
    document.body.appendChild(probe);
    const solid = (v: string) => { probe.style.color = v; return parse(getComputedStyle(probe).color); };
    const surface = solid(css.getPropertyValue('--surface-solid').trim());
    const canvas = solid(css.getPropertyValue('--canvas').trim());
    probe.remove();
    const bad: string[] = [];
    const els = document.querySelectorAll<HTMLElement>('.sh-si-title, .sh-si-sub, .sh-float-label, .sh-float-input, .sh-float-error, .sh-float-help, .sh-switch-label, .sh-switch-info, .sh-si-link, .sh-si-or, .sh-pill-label, .sh-si-passkey, .sh-lock-time, [data-lock-banner] p, .sh-caps');
    for (const el of els) {
      if (!el.getClientRects().length || !(el.textContent ?? '').trim() && !(el as HTMLInputElement).value) continue;
      const fg = parse(getComputedStyle(el).color);
      let bgEl: HTMLElement | null = el;
      let bg = el.closest('.sh-si-card, [data-lock-banner]') ? surface : canvas;
      while (bgEl) { const c = parse(getComputedStyle(bgEl).backgroundColor); if (c.a >= 0.99) { bg = c; break; } bgEl = bgEl.parentElement; if (bgEl?.matches('.sh-si-card')) break; }
      const mix = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
      const [l1, l2] = [lum(mix), lum(bg)].sort((x, y) => y - x);
      const ratio = (l1! + 0.05) / (l2! + 0.05);
      if (ratio < 4.5) bad.push(`${el.className.toString().split(' ')[0]} "${(el.textContent ?? '').trim().slice(0, 30)}" ${ratio.toFixed(2)}:1`);
    }
    return bad;
  });
}

test.describe('sign-in look (app)', () => {
  test('the label sits inside the field and glides up on focus and typing; emerald ring on focus', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    await toForm(page);
    const label = labelOf(page, 'Email');
    const idle = await label.evaluate((e) => getComputedStyle(e).transform);
    expect(idle === 'none' || idle === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);
    const field = page.getByLabel('Email', { exact: true });
    expect(await field.evaluate((e) => [getComputedStyle(e).fontSize, (e as HTMLElement).closest('.sh-float-box')!.getBoundingClientRect().height])).toEqual(['16px', 56]);
    await field.focus();
    await expect.poll(() => label.evaluate((e) => getComputedStyle(e).transform)).toMatch(/^matrix\(0\.75, 0, 0, 0\.75/);
    // The 4 px emerald glow ring (150 ms) and the emerald border.
    await page.waitForTimeout(250);
    // (It is drawn on a layer that only fades: no colour or shadow is animated.)
    const ring = await box(page, 'Email').evaluate((e) => ({ shadow: getComputedStyle(e, '::after').boxShadow, shown: getComputedStyle(e, '::after').opacity, border: getComputedStyle(e).borderTopColor }));
    expect(ring.shadow).toMatch(/rgb\(15, 92, 67\) 0px 0px 0px 2px inset/);
    expect(ring.shadow).toMatch(/0px 0px 0px 4px/);
    expect(ring.shown).toBe('1');
    expect(ring.border).toBe('rgb(15, 92, 67)');
    await field.fill(PARENT);
    await page.getByLabel('Password', { exact: true }).focus();
    expect(await label.evaluate((e) => getComputedStyle(e).transform)).toMatch(/^matrix\(0\.75/); // stays up while there are words
    // Envelope and lock icons, no browser autofill colour rule missing.
    expect(await page.locator('.sh-float-box.has-icon > svg.sh-float-icon').count()).toBe(2);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('the eye morphs to an eye with a slash; Caps Lock hint; the names stay the same', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    await toForm(page);
    const pw = page.getByLabel('Password', { exact: true });
    await pw.fill('secret words');
    const eye = page.getByRole('button', { name: 'Show password' });
    await expect(eye.locator('svg.sh-eye')).toBeVisible();
    expect(await eye.locator('.sh-eye-slash').evaluate((e) => [getComputedStyle(e).opacity, getComputedStyle(e).transform])).toEqual(['0', 'matrix(0, 0, 0, 0, 0, 0)']);
    await eye.click();
    await expect(pw).toHaveAttribute('type', 'text');
    const hide = page.getByRole('button', { name: 'Hide password' });
    await expect(hide).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => hide.locator('.sh-eye-slash').evaluate((e) => [getComputedStyle(e).opacity, getComputedStyle(e).transform])).toEqual(['1', 'none']);
    // No "Show" word drawn on screen any more (it is kept for screen readers only).
    expect(await hide.locator('.sr-only').evaluate((e) => (e as HTMLElement).getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    await pw.focus();
    await pw.evaluate((el) => el.dispatchEvent(new KeyboardEvent('keyup', { key: 'A', bubbles: true, modifierCapsLock: true })));
    await expect(page.locator('[data-caps-lock]')).toHaveText('Caps Lock is on.');
    await pw.evaluate((el) => el.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true, modifierCapsLock: false })));
    await expect(page.locator('[data-caps-lock]')).toHaveCount(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('Shared computer is an iOS switch with a one-line "i"', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    await toForm(page);
    const sw = page.getByRole('switch', { name: /Shared computer – don't stay signed in/ });
    await expect(sw).toBeVisible();
    expect(await sw.evaluate((e) => (e as HTMLInputElement).type)).toBe('checkbox');
    await expect(page.getByText("Shared computer – don't stay signed in", { exact: true })).toBeVisible();
    // Emerald when on: the emerald layer fades in over the grey track.
    const layer = () => sw.evaluate((e) => [getComputedStyle(e, '::after').backgroundColor, getComputedStyle(e, '::after').opacity]);
    expect(await layer()).toEqual(['rgb(15, 92, 67)', '0']);
    await page.locator('label[for="shared-device"]').click();
    await expect(sw).toBeChecked();
    await expect.poll(layer).toEqual(['rgb(15, 92, 67)', '1']);
    const info = page.getByRole('button', { name: 'About shared computers' });
    const line = page.locator('#shared-device-help');
    await expect(line).toBeHidden();
    await info.click();
    await expect(line).toBeVisible();
    await expect(line).toHaveText('Nothing is saved on this computer, and you are signed out when you close the browser.');
    const h = await line.evaluate((e) => e.getBoundingClientRect().height);
    expect(h).toBeLessThanOrEqual(40); // one line (two at most on the narrowest phone)
    for (const target of [info, page.locator('label[for="shared-device"]')]) {
      const r = (await target.boundingBox())!;
      expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44);
    }
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('Sign in waits for both boxes; loading keeps its size; the tick, then the app', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    await toForm(page);
    await expect(pill(page)).toBeDisabled();
    await page.getByLabel('Email', { exact: true }).fill(PARENT);
    await expect(pill(page)).toBeDisabled();
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await expect(pill(page)).toBeEnabled();
    expect((await pill(page).boundingBox())!.height).toBe(56);
    // Layout size (not the 0.97 press, which is a transform).
    const size = (l: ReturnType<typeof pill>) => l.evaluate((e) => [(e as HTMLElement).offsetWidth, (e as HTMLElement).offsetHeight]);
    const before = await size(pill(page));
    // Slow the real answer down a little so the spinner can be seen.
    await page.route('**/functions/v1/sign-in', async (r) => { const res = await r.fetch(); await new Promise((ok) => setTimeout(ok, 2500)); await r.fulfill({ response: res }); });
    await pill(page).click();
    const busy = page.locator('.sh-pill[data-state="busy"]');
    await expect(busy).toBeVisible();
    await expect(busy).toHaveAttribute('aria-busy', 'true');
    await expect(busy).toHaveAccessibleName('Sign in');
    await expect.poll(() => busy.locator('.sh-pill-label').evaluate((e) => getComputedStyle(e).opacity)).toBe('0');
    await expect.poll(() => busy.locator('.sh-pill-spin').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    expect(await size(busy)).toEqual(before);
    await expect(page.locator('.sh-pill[data-state="done"] .sh-pill-tick')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-si-look][data-leaving]')).toHaveCount(1);
    await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15_000 });
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('a wrong password shows under the password, shakes the field, and clears when typing', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    await toForm(page);
    await answer(page, { error: 'invalid_credentials' });
    await page.getByLabel('Email', { exact: true }).fill('nobody@demohigh.example');
    await page.getByLabel('Password', { exact: true }).fill('Not-the-password-2027');
    await pill(page).click();
    const err = page.locator('[data-float]').filter({ has: page.getByLabel('Password', { exact: true }) }).locator('.sh-float-error');
    await expect(err).toContainText("That email and password don't match.");
    await expect(err).toHaveAttribute('role', 'alert');
    await expect(err.locator('svg')).toBeVisible();
    expect(await err.evaluate((e) => getComputedStyle(e).color)).toBe('rgb(214, 54, 43)'); // Support red #D6362B
    await expect(box(page, 'Password')).toHaveClass(/is-error/);
    await expect.poll(() => box(page, 'Password').evaluate((e) => getComputedStyle(e).borderTopColor)).toBe('rgb(214, 54, 43)');
    await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    // No centred red sentence in the middle of the card any more.
    expect(await page.locator('.sh-si-card [role="alert"]').count()).toBe(1);
    await page.getByLabel('Password', { exact: true }).pressSequentially('a');
    await expect(err).toHaveCount(0);
    await expect(box(page, 'Password')).not.toHaveClass(/is-error/);
    // A badly typed email: the message is under the email box.
    await page.getByLabel('Email', { exact: true }).fill('not-an-email');
    await pill(page).click();
    const emailErr = page.locator('[data-float]').filter({ has: page.getByLabel('Email', { exact: true }) }).locator('.sh-float-error');
    await expect(emailErr).toContainText('Enter your email address, like name@example.com.');
    expect(errors.filter((e) => !/status of 400/.test(e))).toEqual([]);
    await ctx.close();
  });

  test('locked: a calm banner with the try-again time and a countdown ring', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    await toForm(page);
    const until = new Date(Date.now() + (14 * 60 + 32) * 1000).toISOString();
    await answer(page, { error: 'locked', until }, 423);
    await page.getByLabel('Email', { exact: true }).fill('locked.person@demohigh.example');
    await page.getByLabel('Password', { exact: true }).fill('Not-the-password-2027');
    await pill(page).click();
    const banner = page.locator('[data-lock-banner]');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('Account locked for 15 minutes');
    await expect(banner.locator('[data-locked]')).toContainText('Too many wrong passwords. For your safety, this account is locked. Try again after');
    await expect(banner.locator('[role="timer"]')).toHaveText(/^Try again in 14:(3[0-2]|2\d)$/);
    const first = await banner.locator('[role="timer"]').textContent();
    await expect.poll(() => banner.locator('[role="timer"]').textContent(), { timeout: 4000 }).not.toBe(first);
    await expect(banner.locator('.sh-lock-ring-fill')).toBeVisible();
    // The countdown is not read out every second (it sits outside the status words).
    expect(await banner.locator('[role="status"] [role="timer"]').count()).toBe(0);
    expect(errors.filter((e) => !/status of 423/.test(e))).toEqual([]);
    await ctx.close();
  });

  test('Reduce Motion: no drifting light, no breathing, no shake or zoom; the card simply fades', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, { reduce: true });
    await toForm(page);
    const names = await page.evaluate(() => ({
      blobs: [...document.querySelectorAll('.sh-si-blob')].map((b) => getComputedStyle(b).animationName),
      halo: getComputedStyle(document.querySelector('.sh-si-halo')!, '::before').animationName,
      card: getComputedStyle(document.querySelector('.sh-si-card')!).animationName,
      sheen: getComputedStyle(document.querySelector('.sh-pill')!, '::after').animationName,
    }));
    expect(names).toEqual({ blobs: ['none', 'none', 'none'], halo: 'none', card: 'sh-si-fade', sheen: 'none' });
    await answer(page, { error: 'invalid_credentials' });
    await page.getByLabel('Email', { exact: true }).fill('nobody@demohigh.example');
    await page.getByLabel('Password', { exact: true }).fill('Not-the-password-2027');
    await pill(page).click();
    await expect(page.locator('.sh-float-error')).toBeVisible();
    expect(await box(page, 'Password').evaluate((e) => e.classList.contains('sh-shake'))).toBe(false);
    // The light never leans toward the pointer either.
    await page.mouse.move(10, 10);
    await page.mouse.move(380, 800);
    await page.waitForTimeout(100);
    expect(await page.locator('.sh-si-lean').evaluate((e) => (e as HTMLElement).style.transform)).toBe('');
    expect(errors.filter((e) => !/status of 400/.test(e))).toEqual([]);
    await ctx.close();
  });

  test('the in-app Reduce motion setting stops the light too', async ({ browser }) => {
    const { ctx, page } = await open(browser);
    await toForm(page);
    // Settings > Reduce motion sets data-motion="reduce" on the page (lib/prefs.ts).
    await page.evaluate(() => { document.documentElement.dataset.motion = 'reduce'; });
    expect(await page.locator('.sh-si-blob').first().evaluate((b) => getComputedStyle(b).animationName)).toBe('none');
    await ctx.close();
  });

  test('pointer: the light leans a little toward the mouse (computer)', async ({ browser }) => {
    const { ctx, page } = await open(browser, { size: 'desktop' });
    await page.goto('/sign-in');
    await chooseRole(page, 'Parent');
    await page.mouse.move(1400, 880);
    await expect.poll(() => page.locator('.sh-si-lean').evaluate((e) => (e as HTMLElement).style.transform)).toMatch(/translate3d\(1\d\.\dpx, 1\d\.\dpx, 0px\)/);
    // Only transform: the blobs are radial washes, never a blur filter.
    expect(await page.locator('.sh-si-blob').evaluateAll((bs) => bs.map((b) => getComputedStyle(b).filter))).toEqual(['none', 'none', 'none']);
    await ctx.close();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`AA contrast and no serious accessibility problems (${scheme})`, async ({ browser }) => {
      for (const size of ['iphone', 'desktop'] as const) {
        const { ctx, page, errors } = await open(browser, { size, scheme, passkey: true });
        await toForm(page);
        await page.waitForTimeout(700); // the card's spring
        await answer(page, { error: 'invalid_credentials' });
        await page.getByLabel('Email', { exact: true }).fill('nobody@demohigh.example');
        await page.getByLabel('Password', { exact: true }).fill('Not-the-password-2027');
        await pill(page).click();
        await expect(page.locator('.sh-float-error')).toBeVisible();
        await page.getByRole('button', { name: 'About shared computers' }).click();
        expect(await lowContrast(page), `${size} ${scheme}`).toEqual([]);
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        const bad = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), `${size} ${scheme}`).toEqual([]);
        expect(errors.filter((e) => !/status of 400/.test(e))).toEqual([]);
        await ctx.close();
      }
    });
  }

  test('Forgot password and Set up your account wear the same look', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    await page.goto('/forgot-password');
    await expect(page.locator('[data-si-look] .sh-si-card')).toBeVisible();
    await expect(page.locator('.sh-si-ambient')).toHaveCount(1);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    const err = page.locator('.sh-float-error');
    await expect(err).toContainText('email');
    await page.getByLabel('Email', { exact: true }).pressSequentially('a');
    await expect(err).toHaveCount(0);
    await page.goto('/set-up');
    await expect(page.getByRole('heading', { name: 'Set up your account' })).toBeVisible();
    await expect(page.locator('[data-si-look] .sh-si-card .sh-float-box')).toHaveCount(4);
    await expect(page.getByRole('button', { name: 'Set my password' })).toHaveClass(/sh-pill/);
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

// ------------------------------------------------------------------------------------------------ pictures
test.describe('sign-in look pictures (app)', () => {
  test.skip(!SHOTS, 'pictures only with SIGNIN_LOOK_SHOTS=1');
  test.setTimeout(600_000);

  for (const size of Object.keys(SIZES) as Size[]) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`states (${size}, ${scheme})`, async ({ browser }) => {
        mkdirSync(dir, { recursive: true });
        const name = (state: string) => `${dir}/app-${size}-${state}-${scheme}.png`;
        const full = size === 'iphone';
        const shot = async (page: Page, state: string) => page.screenshot({ path: name(state), fullPage: full, animations: 'disabled' });
        const fresh = async () => { const o = await open(browser, { size, scheme, passkey: true }); await toForm(o.page); await o.page.waitForTimeout(900); return o; };

        let o = await fresh();
        await shot(o.page, 'empty');
        await o.page.getByLabel('Email', { exact: true }).focus();
        await o.page.getByLabel('Email', { exact: true }).pressSequentially('demo.parent@demo', { delay: 10 });
        await o.page.waitForTimeout(300);
        await shot(o.page, 'focused');
        await answer(o.page, { error: 'invalid_credentials' });
        await o.page.getByLabel('Email', { exact: true }).fill(PARENT);
        await o.page.getByLabel('Password', { exact: true }).fill('Not-the-password-2027');
        await pill(o.page).click();
        await expect(o.page.locator('.sh-float-error')).toBeVisible();
        await o.page.waitForTimeout(400);
        await shot(o.page, 'error');
        await o.ctx.close();

        o = await fresh();
        await answer(o.page, { error: 'locked', until: new Date(Date.now() + (14 * 60 + 32) * 1000 + 800).toISOString() }, 423);
        await o.page.getByLabel('Email', { exact: true }).fill(PARENT);
        await o.page.getByLabel('Password', { exact: true }).fill('Not-the-password-2027');
        await pill(o.page).click();
        await expect(o.page.locator('[data-lock-banner] [role="timer"]')).toBeVisible();
        await shot(o.page, 'lockout');
        await o.ctx.close();

        o = await fresh();
        await answer(o.page, { error: 'invalid_credentials' }, 400, 4000);
        await o.page.getByLabel('Email', { exact: true }).fill(PARENT);
        await o.page.getByLabel('Password', { exact: true }).fill(PASSWORD);
        await pill(o.page).click();
        await expect(o.page.locator('.sh-pill[data-state="busy"]')).toBeVisible();
        await o.page.waitForTimeout(300);
        await shot(o.page, 'loading');
        await o.ctx.close();

        // Success: the real sign-in; the tick is caught as soon as it shows (the zoom follows in 600 ms).
        o = await fresh();
        await o.page.getByLabel('Email', { exact: true }).fill(PARENT);
        await o.page.getByLabel('Password', { exact: true }).fill(PASSWORD);
        // The picture is taken with the animations slowed to a fifth and then held, once the tick is drawn and
        // before the card zooms away (the move into the app waits for the picture).
        await o.page.waitForTimeout(400); // the labels finish gliding up first
        const cdp = await o.ctx.newCDPSession(o.page);
        await cdp.send('Animation.enable');
        await o.page.evaluate(() => { const st = window.setTimeout.bind(window); (window as unknown as { setTimeout: typeof setTimeout }).setTimeout = ((f: () => void, ms?: number) => st(f, ms === 600 ? 8000 : ms)) as typeof setTimeout; });
        await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.2 });
        await pill(o.page).click();
        await expect(o.page.locator('.sh-pill[data-state="done"]')).toBeVisible({ timeout: 15_000 });
        await o.page.waitForTimeout(1050);
        await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
        await o.page.screenshot({ path: name('success'), fullPage: full });
        await o.ctx.close();
      });
    }
  }

  for (const size of Object.keys(SIZES) as Size[]) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`Forgot password and Set up your account (${size}, ${scheme})`, async ({ browser }) => {
        mkdirSync(dir, { recursive: true });
        const o = await open(browser, { size, scheme });
        for (const [route, key] of [['/forgot-password', 'forgot'], ['/set-up', 'setup']] as const) {
          await o.page.goto(route);
          await expect(o.page.locator('.sh-si-card')).toBeVisible();
          await o.page.waitForTimeout(900);
          await o.page.screenshot({ path: `${dir}/app-${size}-${key}-empty-${scheme}.png`, fullPage: size === 'iphone', animations: 'disabled' });
        }
        expect(o.errors).toEqual([]);
        await o.ctx.close();
      });
    }
  }

  test('recording of the full sign-in animation (iPhone)', async ({ browser }) => {
    const tmp = path.join(dir, 'tmp-app-video');
    rmSync(tmp, { recursive: true, force: true });
    const o = await open(browser, { size: 'iphone', scheme: 'light', passkey: true, video: tmp });
    await o.page.goto('/sign-in');
    await chooseRole(o.page, 'Parent');
    await o.page.waitForTimeout(1600); // the card springs up, the sheen sweeps once
    await o.page.getByRole('button', { name: 'Continue with Email' }).click();
    await o.page.getByLabel('Email', { exact: true }).pressSequentially(PARENT, { delay: 35 });
    await o.page.getByLabel('Password', { exact: true }).pressSequentially(PASSWORD, { delay: 35 });
    await o.page.waitForTimeout(500);
    await pill(o.page).click();
    await o.page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15_000 });
    await o.page.waitForTimeout(1800);
    const video = o.page.video();
    await o.ctx.close();
    const file = await video!.path();
    renameSync(file, `${dir}/app-iphone-signin-animation.webm`);
    for (const f of readdirSync(tmp)) rmSync(path.join(tmp, f));
    rmSync(tmp, { recursive: true, force: true });
  });
});

export type { BrowserContext };
