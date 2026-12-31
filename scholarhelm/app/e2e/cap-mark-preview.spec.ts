// The cap glyph in the preview file (docs/design/ScholarHelm-JA-demo.html, layer v44; owner, Thursday 31
// December 2026). No server needed. The top bar's "ScholarHelm JA" pill fits snugly (12 px each side, as
// tall as the Settings button) with the name whole. On Find your school and the other screens that show
// the big app icon the pill shows only the name. Where no big icon is on screen the cap shows: an inline
// 20 x 20 SVG with no tile, box or border, centred on the name (within 1 px) with a 6 px gap, #1C1C1E by
// Day and white by Night. The tab icon is still the owner's picture.
// With CAP_MARK_SHOTS=1 it also takes the pictures for docs/design/cap-mark/.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const SHOTS = process.env.CAP_MARK_SHOTS === '1';
const dir = path.resolve(import.meta.dirname, '../../docs/design/cap-mark');
const SIZES = { iphone: [390, 844, true], 'small-iphone': [375, 667, true], desktop: [1440, 900, false] } as const;

async function open(browser: Browser, size: keyof typeof SIZES, scheme: 'light' | 'dark') {
  const [width, height, mobile] = SIZES[size];
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, colorScheme: scheme, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  return { ctx, page, errors, width };
}

const pill = (page: Page) => page.locator('#navbar .nav-school').evaluate((ns) => {
  const cap = ns.querySelector('svg[data-cap-glyph]') as SVGElement | null;
  const text = [...ns.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim())!;
  const range = document.createRange();
  range.selectNodeContents(text);
  const t = range.getBoundingClientRect();
  const p = ns.getBoundingClientRect();
  const cs = getComputedStyle(ns);
  const gear = document.querySelector('#navbar .nav-right .gear')!.getBoundingClientRect();
  const c = cap && cap.getClientRects().length ? cap.getBoundingClientRect() : null;
  return {
    text: ns.textContent!.trim(), whole: ns.scrollWidth <= ns.clientWidth, padL: cs.paddingLeft, padR: cs.paddingRight, h: p.height, gearH: gear.height,
    leftRoom: (c ? c.left : t.left) - p.left - parseFloat(cs.borderLeftWidth), rightRoom: p.right - parseFloat(cs.borderRightWidth) - t.right,
    cap: c && { w: c.width, h: c.height, centre: (c.top + c.bottom) / 2 - (t.top + t.bottom) / 2, gap: t.left - c.right, hidden: cap!.getAttribute('aria-hidden'),
      colour: getComputedStyle(cap!).color, bg: getComputedStyle(cap!).backgroundColor, border: getComputedStyle(cap!).borderTopWidth, shapes: cap!.querySelectorAll('rect, linearGradient, radialGradient, filter').length },
  };
});

function snug(m: Awaited<ReturnType<typeof pill>>) {
  expect(m.text).toBe('ScholarHelm JA');
  expect(m.whole).toBe(true);
  expect([m.padL, m.padR]).toEqual(['12px', '12px']);
  expect(Math.abs(m.leftRoom - 12)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(m.rightRoom - 12)).toBeLessThanOrEqual(1);
  expect(m.h).toBe(m.gearH);
}

for (const scheme of ['light', 'dark'] as const) {
  for (const size of Object.keys(SIZES) as (keyof typeof SIZES)[]) {
    test(`preview: Find your school shows the name only, in a snug pill (${size}, ${scheme})`, async ({ browser }) => {
      const { ctx, page, errors, width } = await open(browser, size, scheme);
      await expect(page.locator('#navbar .nav-school')).toHaveText('ScholarHelm JA');
      await expect(page.locator('#view .largetitle').first()).toHaveText(/Find your school/);
      const m = await pill(page);
      snug(m);
      expect(m.cap).toBeNull();
      expect(await page.locator('link[rel="icon"]').getAttribute('href')).toMatch(/^data:image\/png;base64,/);
      if (SHOTS && size !== 'small-iphone') { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/preview-${size}-findschool-${scheme}.png`, clip: { x: 0, y: 0, width, height: 200 } }); }
      expect(errors).toEqual([]);
      await ctx.close();
    });

    test(`preview: with no big app icon on screen the cap shows before the name (${size}, ${scheme})`, async ({ browser }) => {
      const { ctx, page, errors } = await open(browser, size, scheme);
      await expect(page.locator('#navbar .nav-school')).toHaveText('ScholarHelm JA');
      // Take the big icon away (the medallion above "Find your school" is drawn while lv-finding is set).
      await page.evaluate(() => document.body.classList.remove('lv-finding'));
      await expect(page.locator('#navbar svg[data-cap-glyph]')).toBeVisible();
      const m = await pill(page);
      snug(m);
      expect(m.cap).not.toBeNull();
      expect([m.cap!.w, m.cap!.h]).toEqual([20, 20]);
      expect(m.cap!.hidden).toBe('true');
      expect(Math.abs(m.cap!.centre)).toBeLessThanOrEqual(1);
      expect(Math.abs(m.cap!.gap - 6)).toBeLessThanOrEqual(0.5);
      expect(m.cap!.colour).toBe(scheme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(28, 28, 30)');
      expect([m.cap!.bg, m.cap!.border, m.cap!.shapes]).toEqual(['rgba(0, 0, 0, 0)', '0px', 0]);
      if (SHOTS && size === 'iphone') { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/preview-iphone-pill-with-cap-${scheme}.png`, clip: { x: 0, y: 0, width: 390, height: 64 } }); }
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  for (const size of ['iphone', 'desktop'] as const) {
    test(`preview: sign-in and Home have no cap (${size}, ${scheme})`, async ({ browser }) => {
      const { ctx, page, errors, width } = await open(browser, size, scheme);
      await page.getByRole('button', { name: /Westmoreland/ }).first().click();
      await page.getByText(/^High school$/).first().click();
      await page.getByRole('button', { name: /Little London High/ }).first().click();
      await page.getByRole('button', { name: /^Parent/ }).first().click();
      await expect(page.locator('#view .app-icon.brand').first()).toBeVisible();
      expect(await page.locator('#navbar svg[data-cap-glyph]').filter({ visible: true }).count()).toBe(0);
      await page.getByRole('button', { name: 'Test Accounts' }).first().click();
      await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(0).click();
      await page.waitForTimeout(900);
      expect(await page.locator('#navbar svg[data-cap-glyph]').filter({ visible: true }).count()).toBe(0);
      if (SHOTS) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/preview-${size}-home-${scheme}.png`, clip: { x: 0, y: 0, width, height: 200 } }); }
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
