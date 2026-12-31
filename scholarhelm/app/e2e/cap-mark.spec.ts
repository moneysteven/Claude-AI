// The cap glyph (owner, Thursday 31 December 2026: "Undo the green rounded-square graduation cap tile ...
// Use a simple graduation cap glyph"). The real app: before "ScholarHelm JA" in the computer's top bar is
// a plain solid cap (app/src/design/CapGlyph.tsx), an inline 20 x 20 SVG with no tile, box or border,
// centred on the name (within 1 px) with a 6 px gap, #1C1C1E by Day and white by Night. The sign-in
// screens, which show the big app icon, have no cap. On a phone the top bar shows the account and the
// school badge, not the name (unchanged). The tab icon and the home screen icon are the owner's picture.
// With CAP_MARK_SHOTS=1 it also takes the pictures for docs/design/cap-mark/.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type TestInfo } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const SHOTS = process.env.CAP_MARK_SHOTS === '1';
const dir = path.resolve(import.meta.dirname, '../../docs/design/cap-mark');
const BRAND = 'header a[aria-label="ScholarHelm JA, go to Today"]';
const SIZES = { iphone: { width: 390, height: 844, isMobile: true, hasTouch: true }, desktop: { width: 1440, height: 900, isMobile: false, hasTouch: false } } as const;

function context(browser: Browser, info: TestInfo, size: keyof typeof SIZES, scheme: 'light' | 'dark') {
  const { width, height, isMobile, hasTouch } = SIZES[size];
  return browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width, height }, deviceScaleFactor: 2, isMobile, hasTouch, colorScheme: scheme, reducedMotion: 'reduce' });
}

test('the tab icon and the home screen icon are still the owner\'s picture', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.locator('link[rel="icon"]')).toHaveCount(1);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/icons/icon.svg');
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/icons/icon-192.png');
});

for (const scheme of ['light', 'dark'] as const) {
  for (const size of Object.keys(SIZES) as (keyof typeof SIZES)[]) {
    test(`sign-in shows the big app icon and no cap (${size}, ${scheme})`, async ({ browser }, info) => {
      const ctx = await context(browser, info, size, scheme);
      const page = await ctx.newPage();
      await page.goto('/sign-in');
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      expect(await page.locator('[data-cap-glyph]').filter({ visible: true }).count()).toBe(0);
      if (SHOTS) {
        mkdirSync(dir, { recursive: true });
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${dir}/app-${size}-signin-${scheme}.png`, clip: { x: 0, y: 0, width: SIZES[size].width, height: 200 } });
      }
      await ctx.close();
    });
  }

  test(`computer top bar on Home: a 20 x 20 cap glyph, no tile, centred on the name, 6 px gap (${scheme})`, async ({ browser }, info) => {
    const ctx = await context(browser, info, 'desktop', scheme);
    const page = await ctx.newPage();
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/today');
    await expect(page.locator(BRAND)).toBeVisible();
    const m = await page.locator(BRAND).evaluate((link) => {
      const svg = link.querySelector('svg[data-cap-glyph]')!;
      const name = [...link.querySelectorAll('span')].find((s) => s.textContent === 'ScholarHelm JA' && !s.querySelector('svg'))!;
      const g = svg.getBoundingClientRect();
      const n = name.getBoundingClientRect();
      const box = getComputedStyle(svg.parentElement!);
      const own = getComputedStyle(svg);
      return {
        w: g.width, h: g.height, inHeader: !!svg.closest('header'), hidden: svg.getAttribute('aria-hidden'),
        centre: (g.top + g.bottom) / 2 - (n.top + n.bottom) / 2, gap: n.left - g.right,
        shapes: svg.querySelectorAll('rect, linearGradient, radialGradient, filter').length,
        bg: [box.backgroundColor, own.backgroundColor], border: [box.borderTopWidth, own.borderTopWidth], colour: own.color,
        img: link.querySelectorAll('img, .sh-logo-crop').length,
      };
    });
    expect(m.inHeader).toBe(true);
    expect([m.w, m.h]).toEqual([20, 20]);
    expect(m.hidden).toBe('true');
    expect(Math.abs(m.centre)).toBeLessThanOrEqual(1);
    expect(Math.abs(m.gap - 6)).toBeLessThanOrEqual(0.5);
    expect(m.shapes).toBe(0);
    expect(m.bg).toEqual(['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']);
    expect(m.border).toEqual(['0px', '0px']);
    expect(m.colour).toBe(scheme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(28, 28, 30)');
    expect(m.img).toBe(0);
    if (SHOTS) {
      mkdirSync(dir, { recursive: true });
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${dir}/app-desktop-home-${scheme}.png`, clip: { x: 0, y: 0, width: 1440, height: 200 } });
    }
    await ctx.close();
  });

  test(`phone Home: no cap and no cropped picture in the top bar (${scheme})`, async ({ browser }, info) => {
    const ctx = await context(browser, info, 'iphone', scheme);
    const page = await ctx.newPage();
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await expect(page.locator('[data-hero], [data-empty]').first()).toBeVisible();
    expect(await page.locator('header [data-cap-glyph], header .sh-logo-crop, header img').filter({ visible: true }).count()).toBe(0);
    if (SHOTS) {
      mkdirSync(dir, { recursive: true });
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${dir}/app-iphone-home-${scheme}.png`, clip: { x: 0, y: 0, width: 390, height: 200 } });
    }
    await ctx.close();
  });
}
