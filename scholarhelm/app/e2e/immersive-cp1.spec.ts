// Immersive design, Checkpoint 1 (owner prompt, Wednesday 30 December 2026; decision 341): unified
// design tokens and the warm immersive layer, in the real app and in the preview file
// (docs/design/ScholarHelm-JA-demo.html, layer v42). With the fake demo accounts only:
//  - the owner's warm tokens apply in Day and in Night (canvas, surface, ink), never flat white or black;
//  - the hero card (Teacher Home) is warm deep-emerald glass, no longer near-black;
//  - the grade ring's stroke is ONE solid colour (no gradient), drawn in along its line;
//  - Reduce Motion (the phone's, and the in-app setting) turns the ambient drift, the crest's float and
//    sheen and the ring's draw-in off; with motion allowed they run.
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } as const;
const TOKENS = {
  light: { canvas: '#f7f3ea', surface: 'rgba(255, 253, 248, 0.78)', ink: '#1b1916', ink2: '#5c5549', bodyBg: 'rgb(247, 243, 234)' },
  dark: { canvas: '#0e1210', surface: 'rgba(24, 30, 27, 0.78)', ink: '#f6f3ec', ink2: 'rgba(240, 235, 224, 0.68)', bodyBg: 'rgb(14, 18, 16)' },
} as const;

const tokens = (page: Page) => page.evaluate(() => {
  const cs = getComputedStyle(document.documentElement);
  // One spelling for every colour (the built app may write #fffdf8c7 for rgba(255, 253, 248, 0.78)).
  const probe = document.createElement('i');
  document.body.append(probe);
  const v = (n: string) => { probe.style.color = cs.getPropertyValue(n).trim(); const c = getComputedStyle(probe).color; return c.startsWith('rgb(') ? '#' + c.slice(4, -1).split(',').map((x) => Number(x).toString(16).padStart(2, '0')).join('') : c.replace(/, (0\.\d\d)\d+\)/, ', $1)'); };
  const out = { canvas: v('--canvas'), surface: v('--surface'), ink: v('--ink'), ink2: v('--ink-2'), bodyBg: getComputedStyle(document.body).backgroundColor };
  probe.remove();
  return out;
});

/** The hero's paint: a warm emerald gradient, not a flat near-black. */
const heroPaint = (page: Page, sel: string) => page.locator(sel).first().evaluate((e) => {
  const cs = getComputedStyle(e);
  return { image: cs.backgroundImage, colour: cs.backgroundColor };
});
function notNearBlack(p: { image: string; colour: string }) {
  expect(p.image).toContain('linear-gradient');
  expect(p.image).toContain('rgb(21, 78, 58)'); // #154E3A, the gradient's middle
  expect(p.image).not.toMatch(/rgb\(17, 19, 24\)|rgb\(18, 20, 23\)|rgb\(26, 26, 29\)/);
}

/** A ring's stroke is one rgb colour: never a url(#gradient). */
const solidStroke = (page: Page, sel: string) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).stroke);

// ------------------------------------------------------------------ the real app
async function app(browser: Browser, scheme: 'light' | 'dark', reduce = false) {
  const ctx = await browser.newContext({ ...PHONE, colorScheme: scheme, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  return { ctx, page: await ctx.newPage() };
}

for (const scheme of ['light', 'dark'] as const) {
  test(`app: the warm tokens, the emerald hero and the solid ring (${scheme})`, async ({ browser }) => {
    const { ctx, page } = await app(browser, scheme);
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/today');
    await expect(page.locator('.sh-hero-card').first()).toBeVisible({ timeout: 20_000 });
    expect(await tokens(page)).toEqual(TOKENS[scheme]);
    notNearBlack(await heroPaint(page, '.sh-hero-card'));
    // The ambient light carries the teacher's own wash.
    await expect(page.locator('.sh-ambient')).toHaveAttribute('data-role', 'teacher');
    await ctx.close();

    const p = await app(browser, scheme);
    await signInWithEmail(p.page, 'demo.parent@demohigh.example');
    await getThrough(p.page);
    await p.page.goto('/marks');
    await expect(p.page.locator('.sh-prog-hero .sh-ring-fill').first()).toBeVisible({ timeout: 20_000 });
    expect(await solidStroke(p.page, '.sh-prog-hero .sh-ring-fill')).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
    expect(await p.page.locator('.sh-prog-hero svg [fill^="url("], .sh-prog-hero svg [stroke^="url("], .sh-prog-hero linearGradient, .sh-prog-hero radialGradient').count()).toBe(0);
    // The ring sits on the warm disc stage. Smooth scrolling (decision 364): no live blur on it any more.
    expect(await p.page.locator('.sh-prog-disc').first().evaluate((e) => getComputedStyle(e).backdropFilter)).toBe('none');
    await p.ctx.close();
  });
}

test('app: motion runs normally; the phone\'s Reduce Motion and the in-app setting turn it off', async ({ browser }) => {
  const anims = (page: Page) => page.evaluate(() => ({
    ambient: getComputedStyle(document.querySelector('.sh-ambient')!).animationName,
    ring: document.getAnimations().filter((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.classList?.contains('sh-ring-fill')).length,
  }));
  const crest = (page: Page) => page.locator('.sh-crest').first().evaluate((e) => [getComputedStyle(e).animationName, getComputedStyle(e, '::after').animationName]);

  // Motion allowed: the crest floats and its sheen breathes; the ambient drifts very slowly on its own (never
  // with the scroll: decision 362); the ring draws in.
  const on = await app(browser, 'light');
  await on.page.goto('/');
  await expect(on.page.locator('.sh-crest img')).toBeVisible();
  expect(await crest(on.page)).toEqual(['sh-crest-float', 'sh-crest-sheen']);
  await signInWithEmail(on.page, 'demo.parent@demohigh.example');
  await getThrough(on.page);
  await on.page.goto('/marks');
  await expect(on.page.locator('.sh-prog-hero .sh-ring-fill').first()).toBeVisible({ timeout: 20_000 });
  const moving = await anims(on.page);
  expect(moving.ambient).toBe('sh-ambient-drift');
  // Never scroll-linked (decision 362): a time-based drift of a minute or more.
  expect(await on.page.evaluate(() => { const s = getComputedStyle(document.querySelector('.sh-ambient')!); return [s.getPropertyValue('animation-timeline') || 'auto', parseFloat(s.animationDuration) >= 60, s.willChange]; }))
    .toEqual(['auto', true, 'auto']);
  await on.ctx.close();

  // The phone's Reduce Motion.
  const off = await app(browser, 'light', true);
  await off.page.goto('/');
  await expect(off.page.locator('.sh-crest img')).toBeVisible();
  expect(await crest(off.page)).toEqual(['none', 'none']);
  await signInWithEmail(off.page, 'demo.parent@demohigh.example');
  await getThrough(off.page);
  await off.page.goto('/marks');
  await expect(off.page.locator('.sh-prog-hero .sh-ring-fill').first()).toBeVisible({ timeout: 20_000 });
  expect(await anims(off.page)).toEqual({ ambient: 'none', ring: 0 });
  await off.ctx.close();

  // The in-app setting (Settings > Reduce motion sets data-motion="reduce" on the page).
  const inApp = await app(browser, 'light');
  await signInWithEmail(inApp.page, 'demo.parent@demohigh.example');
  await getThrough(inApp.page);
  await inApp.page.goto('/today');
  await expect(inApp.page.locator('.sh-ambient')).toBeAttached({ timeout: 20_000 });
  await inApp.page.evaluate(() => { document.documentElement.dataset.motion = 'reduce'; });
  expect((await anims(inApp.page)).ambient).toBe('none');
  await inApp.ctx.close();
});

// ------------------------------------------------------------------ the preview
const WHO = { parent: [0, /^Parent/], teacher: [2, /^Teacher/] } as const;
async function preview(browser: Browser, who: keyof typeof WHO, scheme: 'light' | 'dark', reduce = false) {
  const ctx = await browser.newContext({ ...PHONE, colorScheme: scheme, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: WHO[who][1] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(WHO[who][0]).click();
  await page.waitForTimeout(900);
  return { ctx, page, errors };
}

for (const scheme of ['light', 'dark'] as const) {
  test(`preview: the warm tokens, the emerald hero and the solid ring (${scheme})`, async ({ browser }) => {
    const t = await preview(browser, 'teacher', scheme);
    const tk = await tokens(t.page);
    expect({ canvas: tk.canvas, surface: tk.surface, ink: tk.ink, ink2: tk.ink2 }).toEqual({ canvas: TOKENS[scheme].canvas, surface: TOKENS[scheme].surface, ink: TOKENS[scheme].ink, ink2: TOKENS[scheme].ink2 });
    notNearBlack(await heroPaint(t.page, '#view .v13-hero'));
    // Cards are the warm glass surface (no live blur since decision 364: smooth scrolling).
    const card = await t.page.locator('#view .card').first().evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).backdropFilter]);
    expect(card[0]).toBe(TOKENS[scheme].surface);
    expect(card[1]).toBe('none');
    expect(t.errors).toEqual([]);
    await t.ctx.close();

    const p = await preview(browser, 'parent', scheme);
    await p.page.locator('#tabbar .tab', { hasText: 'Progress' }).first().click();
    await expect(p.page.locator('.v29-arc').first()).toBeVisible();
    expect(await solidStroke(p.page, '.v29-arc')).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
    expect(await p.page.locator('.v29-ring [stroke^="url("], .v29-ring linearGradient, .v29-ring radialGradient').count()).toBe(0);
    expect(p.errors).toEqual([]);
    await p.ctx.close();
  });
}

test('preview: Reduce Motion turns the ambient drift and the crest\'s float off on Find your school, Welcome and Home', async ({ browser }) => {
  const names = (page: Page) => page.evaluate(() => {
    const n = (s: string, pseudo?: string) => { const e = document.querySelector(s); return e ? getComputedStyle(e, pseudo).animationName : 'absent'; };
    return { ambient: n('#v36-ambient'), crest: n('.auth-hero .app-icon.brand') };
  });
  const on = await preview(browser, 'teacher', 'light');
  expect((await names(on.page)).ambient).toMatch(/theme-ambient-drift|none/);
  await on.ctx.close();

  const off = await preview(browser, 'teacher', 'light', true);
  expect(await off.page.evaluate(() => document.documentElement.dataset.motion)).toBe('reduce');
  expect((await names(off.page)).ambient).toBe('none');
  await off.ctx.close();

  // The crest on Welcome: floating with motion, still with Reduce Motion.
  for (const reduce of [false, true]) {
    const ctx = await browser.newContext({ ...PHONE, reducedMotion: reduce ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
    await page.goto(FILE);
    const finder = await page.evaluate(() => getComputedStyle(document.querySelector('.largetitle')!, '::before').animationName);
    expect(finder).toBe(reduce ? 'none' : 'theme-crest-float');
    await page.getByRole('button', { name: /Westmoreland/ }).first().click();
    await page.getByText(/^High school$/).first().click();
    await page.getByRole('button', { name: /Little London High/ }).first().click();
    expect((await names(page)).crest).toBe(reduce ? 'none' : 'theme-crest-float');
    await ctx.close();
  }
});
