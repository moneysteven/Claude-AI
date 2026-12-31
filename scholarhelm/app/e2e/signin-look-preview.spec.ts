// The sign-in look in the preview file (docs/design/ScholarHelm-JA-demo.html, layer v46; owner, Thursday 31
// December 2026). No server needed. The V21 sign-in in the preview works exactly as before; layer v46 only
// dresses it: the living light, "Welcome back", one Liquid Glass card, the label inside the field that glides
// up, the emerald focus ring, the eye that becomes an eye with a slash, the Caps Lock pill, the Shared
// computer switch, the message under its field that clears on typing, the lock banner with its countdown,
// the button that waits for both boxes, the spinner that keeps the button's size, the tick, Reduce Motion,
// no console errors and AA contrast by Day and by Night.
// With SIGNIN_LOOK_SHOTS=1 it also takes the pictures and the recording for docs/design/signin-look/.
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const SHOTS = process.env.SIGNIN_LOOK_SHOTS === '1';
const dir = path.resolve(import.meta.dirname, '../../docs/design/signin-look');
const PW = 'ScholarHelm-2027-JA'; // the preview's test password (V21)
const SIZES = { iphone: [390, 844, true], desktop: [1440, 900, false] } as const;
type Size = keyof typeof SIZES;

async function open(browser: Browser, o: { size?: Size; scheme?: 'light' | 'dark'; reduce?: boolean; video?: string } = {}) {
  const [width, height, mobile] = SIZES[o.size ?? 'iphone'];
  const ctx = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, colorScheme: o.scheme ?? 'light', reducedMotion: o.reduce ? 'reduce' : 'no-preference',
    ...(o.video ? { recordVideo: { dir: o.video, size: { width: 390, height: 844 } } } : {}),
  });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_BLOCKED_BY_CLIENT|blockedbyclient/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(FILE);
  return { ctx, page, errors };
}

/** Find your school, then Parent: the sign-in screen. Returns the parent's test email. */
async function toSignIn(page: Page): Promise<string> {
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: /^Parent/ }).first().click();
  await expect(page.locator('#au-signin.v46-form')).toBeVisible();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  const email = (await page.locator('.demo-acc-sheet .au-acc-mail code').first().innerText()).trim();
  await page.locator('.demo-acc-sheet .sso-cancel').click();
  await expect(page.locator('.demo-acc-sheet')).toHaveCount(0);
  return email;
}

const field = (page: Page, name: string) => page.locator(`#au-signin input[name="${name}"]`);
const pill = (page: Page) => page.locator('#au-signin .v46-pill');
const labelOf = (page: Page, name: string) => page.locator(`#au-signin label.v46-float:has(input[name="${name}"]) .field-label`);

async function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const parse = (c: string) => { const m = c.match(/[\d.]+/g)!.map(Number); return { r: m[0]!, g: m[1]!, b: m[2]!, a: m[3] ?? 1 }; };
    const lum = ({ r, g, b }: { r: number; g: number; b: number }) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const css = getComputedStyle(document.documentElement);
    const probe = document.createElement('div');
    document.body.appendChild(probe);
    const solid = (v: string) => { probe.style.color = v; return parse(getComputedStyle(probe).color); };
    const surface = solid(css.getPropertyValue('--surface-solid').trim());
    probe.remove();
    const bad: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('.v46-card .field-label, .v46-card .big-input, .v46-err, .v46-shared-label, .v46-shared-info, .v46-links .link-btn, .v46-card > .or, .v46-pill-label, .v46-lock-time, .v46-lock-words')) {
      if (!el.getClientRects().length || (!(el.textContent ?? '').trim() && !(el as HTMLInputElement).value)) continue;
      const fg = parse(getComputedStyle(el).color);
      let bg = surface;
      for (let p: HTMLElement | null = el; p && !p.matches('.v46-card'); p = p.parentElement) { const c = parse(getComputedStyle(p).backgroundColor); if (c.a >= 0.99) { bg = c; break; } }
      const mix = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) };
      const [l1, l2] = [lum(mix), lum(bg)].sort((x, y) => y - x);
      const ratio = (l1! + 0.05) / (l2! + 0.05);
      if (ratio < 4.5) bad.push(`${el.className.toString().split(' ')[0]} "${(el.textContent ?? '').trim().slice(0, 30)}" ${ratio.toFixed(2)}:1`);
    }
    return bad;
  });
}

test.describe('sign-in look (preview)', () => {
  test('Welcome back on the living light; one glass card; the label glides up; the emerald ring', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    await toSignIn(page);
    await expect(page.locator('#view .auth-hero h1')).toHaveText('Welcome back');
    await expect(page.locator('#view .auth-hero p')).toHaveText('Sign in to follow your school day');
    await expect(page.locator('#v46-ambient')).toBeVisible();
    await expect(page.locator('.v46-halo')).toHaveCount(1);
    const card = page.locator('.v46-card');
    expect(await card.evaluate((e) => [getComputedStyle(e).borderTopLeftRadius, getComputedStyle(e).backdropFilter])).toEqual(['28px', 'saturate(1.8) blur(24px)']);
    await expect(card.locator('#au-signin')).toHaveCount(1);
    await expect(card.locator('.or')).toHaveText('or use email');
    const label = labelOf(page, 'email');
    expect(await label.evaluate((e) => getComputedStyle(e).transform)).toMatch(/^none$|^matrix\(1, 0, 0, 1/);
    expect(await field(page, 'email').evaluate((e) => [getComputedStyle(e).fontSize, (e as HTMLElement).getBoundingClientRect().height])).toEqual(['16px', 56]);
    await field(page, 'email').focus();
    await expect.poll(() => label.evaluate((e) => getComputedStyle(e).transform)).toMatch(/^matrix\(0\.75/);
    await page.waitForTimeout(250);
    expect(await field(page, 'email').evaluate((e) => getComputedStyle(e).boxShadow)).toMatch(/0px 0px 0px 4px/);
    // The name of each box is exactly its label (the eye's word is not part of it).
    await expect(page.getByRole('textbox', { name: 'Email', exact: true })).toHaveCount(1);
    await expect(page.locator('#au-signin input[name="pw"]')).toHaveAccessibleName('Password');
    expect(await page.locator('#au-signin .v46-ficon').count()).toBe(2);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('eye, Caps Lock, the Shared computer switch and the "i"', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    await toSignIn(page);
    await field(page, 'pw').fill('secret');
    const eye = page.getByRole('button', { name: 'Show password' });
    await expect(eye.locator('svg.v46-eye')).toBeVisible();
    await eye.click();
    await expect(field(page, 'pw')).toHaveAttribute('type', 'text');
    const hide = page.getByRole('button', { name: 'Hide password' });
    await expect(hide.locator('svg.v46-eye')).toBeVisible(); // still the drawing after V21 changes the word
    await expect.poll(() => hide.locator('.v46-eye-slash').evaluate((e) => getComputedStyle(e).strokeDashoffset)).toBe('0px');
    await field(page, 'pw').focus();
    await field(page, 'pw').evaluate((el) => el.dispatchEvent(new KeyboardEvent('keyup', { key: 'A', bubbles: true, modifierCapsLock: true })));
    await expect(page.locator('#au-caps')).toBeVisible();
    await expect(page.locator('#au-caps')).toHaveText('Caps Lock is on.');
    const sw = page.getByRole('switch', { name: /Shared computer – don.t stay signed in/ });
    await expect(sw).not.toBeChecked();
    await page.locator('.v46-shared-label').click();
    await expect(sw).toBeChecked();
    await page.getByRole('button', { name: 'About shared computers' }).click();
    await expect(page.locator('.v46-shared-info')).toHaveText('Nothing is saved on this computer, and you are signed out when you close the browser.');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('the button waits for both boxes; a wrong password shows under the password and clears on typing', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    const email = await toSignIn(page);
    await expect(pill(page)).toBeDisabled();
    await field(page, 'email').fill(email);
    await expect(pill(page)).toBeDisabled();
    await field(page, 'pw').fill('Not-the-password');
    await expect(pill(page)).toBeEnabled();
    expect(await pill(page).evaluate((e) => (e as HTMLElement).offsetHeight)).toBe(56);
    await pill(page).click();
    await expect(pill(page)).toHaveAttribute('data-state', 'busy');
    const err = page.locator('#au-signin .v46-err');
    await expect(err).toHaveText("The email or password isn't right.");
    await expect(err).toHaveAttribute('role', 'alert');
    await expect(page.locator('#au-signin label.v46-float:has(input[name="pw"])')).toHaveClass(/is-error/);
    await expect(page.locator('#au-error')).toBeHidden(); // the old centred line is not drawn
    expect(await err.evaluate((e) => getComputedStyle(e).color)).toBe('rgb(214, 54, 43)');
    await field(page, 'pw').pressSequentially('x');
    await expect(err).toHaveCount(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('locked: a calm banner with a countdown ring', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    const email = await toSignIn(page);
    await page.evaluate((e) => localStorage.setItem('sc-v21-fails', JSON.stringify({ [`pw:${e.toLowerCase()}`]: { n: 0, until: Date.now() + (14 * 60 + 32) * 1000 } })), email);
    await field(page, 'email').fill(email);
    await field(page, 'pw').fill(PW);
    await pill(page).click();
    const lock = page.locator('.v46-lock');
    await expect(lock).toBeVisible();
    await expect(lock).toContainText('Account locked for 15 minutes');
    await expect(lock.locator('[role="timer"]')).toHaveText(/^Try again in 14:(3[0-2]|2\d)$/);
    await expect(lock.locator('.v46-lock-fill')).toBeVisible();
    await expect(page.locator('#view .auth-hero h1')).toHaveText('Welcome back'); // still on sign-in
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('the right password: spinner (same size), tick, the card zooms into the app', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    const email = await toSignIn(page);
    await field(page, 'email').fill(email);
    await field(page, 'pw').fill(PW);
    const size = () => pill(page).evaluate((e) => [(e as HTMLElement).offsetWidth, (e as HTMLElement).offsetHeight]);
    const before = await size();
    await pill(page).click();
    await expect(pill(page)).toHaveAttribute('data-state', 'busy');
    expect(await size()).toEqual(before);
    await expect.poll(() => pill(page).evaluate((e) => getComputedStyle(e).opacity)).toBe('1'); // full emerald while checking
    await expect(pill(page)).toHaveAttribute('data-state', 'done');
    await expect(page.locator('.auth.v46-leaving')).toHaveCount(1);
    await expect(page.locator('#tabbar')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('body.v46-si')).toHaveCount(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('Reduce Motion: no drift, breathing, shake or zoom', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, { reduce: true });
    const email = await toSignIn(page);
    const names = await page.evaluate(() => ({
      blobs: [...document.querySelectorAll('.v46-blob')].map((b) => getComputedStyle(b).animationName),
      halo: getComputedStyle(document.querySelector('.v46-halo')!).animationName,
      card: getComputedStyle(document.querySelector('.v46-card')!).animationName,
    }));
    expect(names).toEqual({ blobs: ['none', 'none', 'none'], halo: 'none', card: 'v46-fade' });
    await field(page, 'email').fill(email);
    await field(page, 'pw').fill('wrong');
    await pill(page).click();
    await expect(page.locator('.v46-err')).toBeVisible();
    expect(await page.locator('.v46-float.v46-shake').count()).toBe(0);
    await page.mouse.move(5, 5);
    await page.mouse.move(380, 800);
    expect(await page.locator('.v46-lean').evaluate((e) => (e as HTMLElement).style.transform)).toBe('');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('Forgot password and Set up your account wear the same look', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser);
    await toSignIn(page);
    await page.locator('[data-au="forgot"]').click();
    await expect(page.locator('.v46-card #au-forgot')).toBeVisible();
    await page.locator('#au-forgot .v46-pill').click();
    await expect(page.locator('#au-forgot .v46-err')).toHaveText('Enter your email address.');
    await page.locator('#au-forgot input[name="email"]').pressSequentially('a');
    await expect(page.locator('#au-forgot .v46-err')).toHaveCount(0);
    await page.getByRole('banner').getByRole('button', { name: 'Back' }).click();
    await page.locator('[data-au="setupcode"]').click();
    await expect(page.locator('.v46-card #au-setup')).toBeVisible();
    expect(await page.locator('#au-setup .v46-float').count()).toBe(2);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`AA contrast and no serious accessibility problems in the card (${scheme})`, async ({ browser }) => {
      for (const size of ['iphone', 'desktop'] as const) {
        const { ctx, page, errors } = await open(browser, { size, scheme });
        const email = await toSignIn(page);
        await page.waitForTimeout(700);
        await field(page, 'email').fill(email);
        await field(page, 'pw').fill('wrong');
        await pill(page).click();
        await expect(page.locator('.v46-err')).toBeVisible();
        await page.getByRole('button', { name: 'About shared computers' }).click();
        expect(await lowContrast(page), `${size} ${scheme}`).toEqual([]);
        const axe = await new AxeBuilder({ page }).include('.v46-card').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        const bad = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), `${size} ${scheme}`).toEqual([]);
        expect(errors).toEqual([]);
        await ctx.close();
      }
    });
  }
});

// ------------------------------------------------------------------------------------------------ pictures
test.describe('sign-in look pictures (preview)', () => {
  test.skip(!SHOTS, 'pictures only with SIGNIN_LOOK_SHOTS=1');
  test.setTimeout(600_000);

  for (const size of Object.keys(SIZES) as Size[]) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`states (${size}, ${scheme})`, async ({ browser }) => {
        mkdirSync(dir, { recursive: true });
        const name = (state: string) => `${dir}/preview-${size}-${state}-${scheme}.png`;
        const full = size === 'iphone';
        const shot = (page: Page, state: string) => page.screenshot({ path: name(state), fullPage: full, animations: 'disabled' });
        const fresh = async () => { const o = await open(browser, { size, scheme }); const email = await toSignIn(o.page); await o.page.waitForTimeout(900); return { ...o, email }; };

        let o = await fresh();
        await shot(o.page, 'empty');
        await field(o.page, 'email').focus();
        await field(o.page, 'email').pressSequentially(o.email.slice(0, 12), { delay: 10 });
        await o.page.waitForTimeout(300);
        await shot(o.page, 'focused');
        await field(o.page, 'email').fill(o.email);
        await field(o.page, 'pw').fill('Not-the-password');
        await pill(o.page).click();
        await expect(o.page.locator('.v46-err')).toBeVisible();
        await o.page.waitForTimeout(400);
        await shot(o.page, 'error');
        await o.ctx.close();

        o = await fresh();
        await o.page.evaluate((e) => localStorage.setItem('sc-v21-fails', JSON.stringify({ [`pw:${e.toLowerCase()}`]: { n: 0, until: Date.now() + (14 * 60 + 32) * 1000 + 1500 } })), o.email);
        await field(o.page, 'email').fill(o.email);
        await field(o.page, 'pw').fill(PW);
        await pill(o.page).click();
        await expect(o.page.locator('.v46-lock [role="timer"]')).toBeVisible();
        await shot(o.page, 'lockout');
        await o.ctx.close();

        // Loading and success: the animations slowed to a fifth and held for the picture.
        for (const state of ['loading', 'success'] as const) {
          o = await fresh();
          await field(o.page, 'email').fill(o.email);
          await field(o.page, 'pw').fill(PW);
          await o.page.waitForTimeout(400); // the labels finish gliding up first
          await o.page.waitForTimeout(400); // the labels finish gliding up first
        const cdp = await o.ctx.newCDPSession(o.page);
          await cdp.send('Animation.enable');
          await o.page.evaluate(() => { const st = window.setTimeout.bind(window); (window as unknown as { setTimeout: typeof setTimeout }).setTimeout = ((f: () => void, ms?: number) => st(f, ms === 700 || ms === 600 ? 6000 : ms)) as typeof setTimeout; });
          await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.2 });
          await pill(o.page).click();
          if (state === 'loading') {
            await expect(pill(o.page)).toHaveAttribute('data-state', 'busy');
            await o.page.waitForTimeout(1200);
          } else {
            await o.page.evaluate(() => { const p = document.querySelector<HTMLElement>('#au-signin .v46-pill')!; p.dataset.state = 'done'; p.closest('.auth')!.classList.add('v46-leaving'); });
            await o.page.waitForTimeout(1050);
          }
          await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
          await o.page.screenshot({ path: name(state), fullPage: full });
          await o.ctx.close();
        }
      });
    }
  }

  for (const size of Object.keys(SIZES) as Size[]) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`Forgot password and Set up your account (${size}, ${scheme})`, async ({ browser }) => {
        mkdirSync(dir, { recursive: true });
        const o = await open(browser, { size, scheme });
        await toSignIn(o.page);
        await o.page.locator('[data-au="forgot"]').click();
        await expect(o.page.locator('.v46-card #au-forgot')).toBeVisible();
        await o.page.waitForTimeout(900);
        await o.page.screenshot({ path: `${dir}/preview-${size}-forgot-empty-${scheme}.png`, fullPage: size === 'iphone', animations: 'disabled' });
        await o.page.getByRole('banner').getByRole('button', { name: 'Back' }).click();
        await o.page.locator('[data-au="setupcode"]').click();
        await expect(o.page.locator('.v46-card #au-setup')).toBeVisible();
        await o.page.waitForTimeout(900);
        await o.page.screenshot({ path: `${dir}/preview-${size}-setup-empty-${scheme}.png`, fullPage: size === 'iphone', animations: 'disabled' });
        expect(o.errors).toEqual([]);
        await o.ctx.close();
      });
    }
  }

  test('recording of the full sign-in animation (iPhone)', async ({ browser }) => {
    const tmp = path.join(dir, 'tmp-preview-video');
    rmSync(tmp, { recursive: true, force: true });
    const o = await open(browser, { size: 'iphone', scheme: 'light', video: tmp });
    const email = await toSignIn(o.page);
    await o.page.waitForTimeout(1200);
    await field(o.page, 'email').pressSequentially(email, { delay: 35 });
    await field(o.page, 'pw').pressSequentially(PW, { delay: 35 });
    await o.page.waitForTimeout(500);
    await pill(o.page).click();
    await expect(o.page.locator('#tabbar')).toBeVisible({ timeout: 5000 });
    await o.page.waitForTimeout(1800);
    const video = o.page.video();
    await o.ctx.close();
    renameSync(await video!.path(), `${dir}/preview-iphone-signin-animation.webm`);
    for (const f of readdirSync(tmp)) rmSync(path.join(tmp, f));
    rmSync(tmp, { recursive: true, force: true });
  });
});
