// The tab bar (owner, Friday 1 January 2027: "smooth iOS gliding, no glitch, only 60 fps"), in the real app and
// the preview: one glass capsule glides from tab to tab with transform only; it starts moving when the finger
// lands (before the tap ends and the next screen is drawn); it lands exactly on the tab; a finger can slide it
// along the bar and letting go opens the tab under it; Reduce Motion makes it jump.
import path from 'node:path';
import { expect, test, type BrowserContext, type CDPSession, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } as const;

type Kit = { page: Page; ctx: BrowserContext; cdp: CDPSession; capsule: string; tab: string; selected: string; where: () => Promise<string> };

async function app(browser: import('@playwright/test').Browser, reduce = false): Promise<Kit> {
  const ctx = await browser.newContext({ ...PHONE, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  await expect(page.locator('.sh-tabbar')).toBeVisible();
  return { page, ctx, cdp: await ctx.newCDPSession(page), capsule: '.sh-dock-glide', tab: '.sh-tabbar a', selected: '.sh-tabbar a[aria-current="page"]', where: () => page.evaluate(() => location.pathname) };
}

async function preview(browser: import('@playwright/test').Browser, reduce = false): Promise<Kit> {
  const ctx = await browser.newContext({ ...PHONE, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  await page.goto(FILE);
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: /^Parent/ }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(0).click();
  await page.waitForTimeout(1200);
  return { page, ctx, cdp: await ctx.newCDPSession(page), capsule: '#tabbar .tab-thumb', tab: '#tabbar .tab', selected: '#tabbar .tab[aria-selected="true"]', where: () => page.evaluate(() => (location.hash || '').slice(1)) };
}

const centre = async (k: Kit, i: number) => { const b = (await k.page.locator(k.tab).nth(i).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const capsuleBox = (k: Kit) => k.page.locator(k.capsule).evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.left, w: r.width, moving: el.getAnimations().map((a) => (a as CSSTransition).transitionProperty) }; });

for (const [name, open] of [['app', app], ['preview', preview]] as const) {
  test.describe(`tab bar glide (${name})`, () => {
    test('one capsule; it starts moving on touch, lands on the tab, and only transform moves', async ({ browser }) => {
      const k = await open(browser);
      await expect(k.page.locator(k.capsule)).toHaveCount(1);
      const n = await k.page.locator(k.tab).count();
      expect(n).toBeGreaterThan(2);
      // No per-tab pill is drawn behind the icons any more: the capsule is the only selected mark.
      const pills = await k.page.locator(k.tab).evaluateAll((els) => els.filter((a) => {
        const svg = a.querySelector('svg')!; const icon = a.querySelector('.sh-tab-icon');
        const bg = (e: Element | null, pseudo?: string) => (e ? getComputedStyle(e, pseudo).backgroundColor : 'rgba(0, 0, 0, 0)');
        const drawn = (c: string) => c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent';
        return drawn(bg(svg)) || (icon && getComputedStyle(icon, '::before').content !== 'none' && drawn(bg(icon, '::before')));
      }).length);
      expect(pills, 'a pill behind an icon').toBe(0);
      for (const i of [2, 1, n - 1, 0]) {
        const before = await k.where();
        const p = await centre(k, i);
        await k.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
        await k.page.waitForTimeout(80);
        const during = await capsuleBox(k);
        expect(during.moving, `tab ${i}: the capsule is gliding before the finger lifts`).toEqual(['transform']);
        expect(await k.where(), 'the screen has not changed yet').toBe(before);
        await k.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await k.page.waitForTimeout(900);
        const after = await capsuleBox(k);
        const tab = (await k.page.locator(k.tab).nth(i).boundingBox())!;
        expect(Math.abs(after.x + after.w / 2 - (tab.x + tab.width / 2)), `tab ${i}: the capsule lands on the tab`).toBeLessThanOrEqual(2);
        expect(after.moving).toEqual([]);
        await expect(k.page.locator(k.selected)).toHaveCount(1);
        expect(await k.page.locator(k.tab).nth(i).evaluate((a) => a.getAttribute('aria-current') === 'page' || a.getAttribute('aria-selected') === 'true')).toBe(true);
      }
      // The capsule's transition is on transform only (the motion rule: transform and opacity).
      const props = await k.page.locator(k.capsule).evaluate((el) => getComputedStyle(el).transitionProperty);
      expect(props.split(',').map((s) => s.trim()).filter((p) => p !== 'all')).toEqual(['transform']);
      await k.ctx.close();
    });

    test('a finger slides the capsule along the bar; letting go opens the tab under it', async ({ browser }) => {
      const k = await open(browser);
      const n = await k.page.locator(k.tab).count();
      const from = await centre(k, 0), to = await centre(k, n - 1);
      await k.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
      for (let s = 1; s <= 20; s += 1) {
        await k.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + ((to.x - from.x) * s) / 20, y: from.y }] });
        await k.page.waitForTimeout(16);
      }
      const mid = await capsuleBox(k);
      expect(mid.x + mid.w / 2, 'the capsule follows the finger').toBeGreaterThan(to.x - 60);
      await k.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await k.page.waitForTimeout(900);
      expect(await k.page.locator(k.tab).nth(n - 1).evaluate((a) => a.getAttribute('aria-current') === 'page' || a.getAttribute('aria-selected') === 'true')).toBe(true);
      const after = await capsuleBox(k);
      expect(Math.abs(after.x + after.w / 2 - to.x)).toBeLessThanOrEqual(2);
      await k.ctx.close();
    });

    test('Reduce Motion: the capsule jumps', async ({ browser }) => {
      const k = await open(browser, true);
      const p = await centre(k, 1);
      await k.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
      await k.page.waitForTimeout(40);
      expect((await capsuleBox(k)).moving).toEqual([]);
      await k.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await k.ctx.close();
    });
  });
}
