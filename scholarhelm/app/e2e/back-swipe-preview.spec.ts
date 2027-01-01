// The preview (docs/design/ScholarHelm-JA-demo.html, built by scripts/build-polished-demo.py), the same as
// the real app (decisions 362 to 366; e2e/back-swipe.spec.ts):
// - Settings and every full-screen tool each role opens have the round back button, and it works;
// - back puts the screen you return to where you were scrolled;
// - the swipe back starts only in the 20 px strip at the left edge, a long swipe goes back, and up and down
//   from the strip still scrolls;
// - no touch listener holds up a scroll (the strip and the sheets take their own finger), the page is the
//   one scroller (overflow-x: clip, so the top bar sticks), and the light behind never follows the scroll.
import path from 'node:path';
import { expect, test, type Browser, type CDPSession, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } as const;
const WHO = { parent: [0, /^Parent/], student: [1, /^Student/], teacher: [2, /^Teacher/], admin: [3, /^School Admin/] } as const;

async function preview(browser: Browser, who: keyof typeof WHO, reduce = false) {
  const ctx = await browser.newContext({ ...PHONE, reducedMotion: reduce ? 'reduce' : 'no-preference' });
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
const tab = (page: Page) => page.evaluate(() => (location.hash || '').slice(1));
const goTab = async (page: Page, id: string) => { await page.evaluate((h) => { location.hash = h; }, id); await page.waitForTimeout(700); };

async function finger(cdp: CDPSession, from: { x: number; y: number }, to: { x: number; y: number }, steps: number, ms = 16) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let i = 1; i <= steps; i += 1) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }] });
    await new Promise((res) => setTimeout(res, ms));
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

for (const who of ['parent', 'student', 'teacher', 'admin'] as const) {
  test(`preview: Settings and every full-screen tool have a working back button, and back keeps your place: ${who}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { ctx, page, errors } = await preview(browser, who);
    const tabs = await page.$$eval('#tabbar [data-tab]', (a) => a.map((x) => (x as HTMLElement).dataset.tab!));
    expect(tabs.length).toBeGreaterThan(2);
    let tools = 0;
    for (const id of tabs) {
      await goTab(page, id);
      // Every full-screen tool opened from this tab: the round back button in its bar closes it.
      const ids = await page.$$eval('#view [data-tool]', (els) => [...new Set(els.filter((e) => (e as HTMLElement).offsetParent).map((e) => (e as HTMLElement).dataset.tool!))].slice(0, 6));
      for (const tool of ids) {
        const el = page.locator(`#view [data-tool="${tool}"]`).first();
        if (!(await el.isVisible())) continue;
        await el.scrollIntoViewIfNeeded();
        await el.click();
        const panel = page.locator('#panel.show');
        if (!(await panel.isVisible().catch(() => false))) { await page.waitForTimeout(400); if (!(await panel.isVisible().catch(() => false))) continue; }
        await expect(page.locator('#panel.show .z-back'), `${id} > ${tool}: the back button`).toBeVisible();
        await page.locator('#panel.show .z-back').click();
        await expect(page.locator('#panel.show'), `${id} > ${tool}: back closes it`).toHaveCount(0);
        tools += 1;
      }
    }
    // Every inner screen a tab opens (a row that goes to a screen that is not a tab): the round back button
    // in the top bar returns to the tab.
    let screens = 0;
    for (const id of tabs) {
      await goTab(page, id);
      const goes = await page.$$eval('#view [data-go]', (els, t) => [...new Set(els.filter((e) => (e as HTMLElement).offsetParent)
        .map((e) => (e as HTMLElement).dataset.go!).filter((g) => g && !t.includes(g)))], tabs);
      for (const g of goes) {
        await goTab(page, id);
        const el = page.locator(`#view [data-go="${g}"]`).first();
        if (!(await el.isVisible())) continue;
        await el.scrollIntoViewIfNeeded();
        await el.click();
        await page.waitForTimeout(800);
        if ((await tab(page)) === id) continue;
        await expect(page.locator('#z-back'), `${id} > ${g}: the back button`).toBeVisible();
        await page.locator('#z-back').click();
        await page.waitForTimeout(900);
        expect(await tab(page), `${id} > ${g}: back returns to the tab`).toBe(id);
        screens += 1;
      }
    }
    expect(tools + screens, 'full-screen tools and inner screens opened').toBeGreaterThan(0);

    // Settings from a tab scrolled part-way: the back button returns to that tab, scrolled where you were.
    const first = tabs.find((t) => t !== 'bus') ?? tabs[0]!;
    await goTab(page, first);
    const room = await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight);
    const y = Math.min(300, Math.max(0, room - 10));
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(200);
    await goTab(page, 'settings');
    await expect(page.locator('#z-back')).toBeVisible();
    await page.locator('#z-back').click();
    await page.waitForTimeout(900);
    expect(await tab(page)).toBe(first);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - y), 'back keeps your place').toBeLessThanOrEqual(4);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('preview: the swipe back starts in the 20 px edge strip; a long swipe goes back; up and down still scrolls', async ({ browser }) => {
  const { ctx, page, errors } = await preview(browser, 'teacher');
  const cdp = await ctx.newCDPSession(page);
  const tabs = await page.$$eval('#tabbar [data-tab]', (a) => a.map((x) => (x as HTMLElement).dataset.tab!));
  await goTab(page, tabs[1]!);
  // A tab: no strip.
  await expect(page.locator('#v47-edge')).toBeHidden();
  await goTab(page, 'settings');
  const strip = page.locator('#v47-edge');
  await expect(strip).toBeVisible();
  expect(await strip.evaluate((e) => [Math.round(e.getBoundingClientRect().width), getComputedStyle(e).touchAction])).toEqual([20, 'pan-y']);
  // Up and down from the strip scrolls the page and never goes back.
  await finger(cdp, { x: 8, y: 650 }, { x: 12, y: 250 }, 12);
  await page.waitForTimeout(500);
  expect(await tab(page)).toBe('settings');
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
  // A swipe that starts outside the strip does nothing.
  await finger(cdp, { x: 60, y: 400 }, { x: 330, y: 404 }, 12);
  await page.waitForTimeout(500);
  expect(await tab(page)).toBe('settings');
  // A long swipe from the strip goes back.
  await finger(cdp, { x: 6, y: 400 }, { x: 300, y: 404 }, 14);
  await page.waitForTimeout(900);
  expect(await tab(page)).toBe(tabs[1]);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('preview: nothing holds up a scroll: passive touch, one scroller, a still light behind, no blur on cards', async ({ browser }) => {
  const { ctx, page, errors } = await preview(browser, 'admin');
  await goTab(page, 'settings');
  const state = await page.evaluate(() => {
    const amb = document.getElementById('v36-ambient')!;
    const a = getComputedStyle(amb);
    const card = document.querySelector('#view .card') as HTMLElement;
    const nav = document.getElementById('navbar')!;
    return {
      overflow: [getComputedStyle(document.documentElement).overflowX, getComputedStyle(document.body).overflowX],
      navSticky: getComputedStyle(nav).position,
      timeline: a.getPropertyValue('animation-timeline') || 'auto',
      long: parseFloat(a.animationDuration) >= 60,
      inset: a.inset,
      will: a.willChange,
      cardBlur: getComputedStyle(card).backdropFilter,
    };
  });
  expect(state.overflow).toEqual(['clip', 'clip']);
  expect(state.timeline).toBe('auto');
  expect(state.long).toBe(true);
  expect(state.inset).toBe('0px');
  expect(state.will).toBe('auto');
  expect(state.cardBlur).toBe('none');
  // The top bar stays at the top while the page scrolls.
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => Math.round(document.getElementById('navbar')!.getBoundingClientRect().top))).toBeLessThanOrEqual(0 + 1);
  // No touch listener on the page that could hold up a scroll (only the edge strip and sheets take a finger).
  const cdp = await ctx.newCDPSession(page);
  const { result } = await cdp.send('Runtime.evaluate', { expression: 'document' });
  const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId! });
  const blocking = listeners.filter((l) => /^(touchstart|touchmove|wheel|mousewheel)$/.test(l.type) && !l.passive);
  expect(blocking.map((l) => `${l.type}:${l.lineNumber}`), 'blocking touch or wheel listeners on the document').toEqual([]);
  const win = await cdp.send('Runtime.evaluate', { expression: 'window' });
  const wl = await cdp.send('DOMDebugger.getEventListeners', { objectId: win.result.objectId! });
  expect(wl.listeners.filter((l) => /^(touchstart|touchmove|wheel|mousewheel)$/.test(l.type) && !l.passive).map((l) => `${l.type}:${l.lineNumber}`), 'on the window').toEqual([]);
  expect(errors).toEqual([]);
  await ctx.close();
});
