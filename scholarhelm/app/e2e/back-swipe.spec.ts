// Going back (owner, Thursday 31 December 2026: "there should be a back button on all pages to go back and
// allow mobille users to be able to swipe just like iphone to go back"; decisions 365 and 366).
// - Every inner screen each role may open (every allowed page that is not a tab, and the detail pages the
//   lists open) shows the round back button with a 44 point tap area.
// - Reached by a tap, the back button returns to exactly the screen you tapped on.
// - The swipe from the left edge on an inner screen: the screen follows the finger, the screen you came
//   from peeks out underneath, a long swipe goes back, a short one springs back, a vertical move scrolls,
//   and with Reduce Motion nothing follows the finger but a completed swipe still goes back.
// Fake demo accounts only; nothing is changed.
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { getThrough, signInWithEmail, DEMO_STUDENT } from './helpers';
import { allowedPaths, NAV } from '../src/lib/nav';
import type { Role } from '../src/lib/types';

const back = (page: Page) => page.getByTestId('back-button').first();
/** The back of this screen: the round back button, or the camera's close on Add child. */
const backOf = async (page: Page) => ((await page.locator('[data-scanner] [data-scan-close]').isVisible().catch(() => false))
  ? page.locator('[data-scanner] [data-scan-close]') : back(page));
// The screen's title: in the app's frame, or on the public pages (the Privacy Policy) and the full-screen scanner.
const title = (page: Page) => page.locator('#page-title').first();

const ROLES: { role: Role; who: string; email: string }[] = [
  { role: 'parent', who: 'parent', email: 'demo.parent@demohigh.example' },
  { role: 'student', who: 'student', email: DEMO_STUDENT },
  { role: 'teacher', who: 'teacher', email: 'demo.teacher@demohigh.example' },
  { role: 'school_admin', who: 'school admin', email: 'demo.admin@demohigh.example' },
];

// Pages that only open with an id (they are reached from their lists in the tap walk below).
const NEEDS_ID = new Set(['/broadcast']);
const needsId = (p: string) => NEEDS_ID.has(p) || p.includes(':');
/** A path with ids folded, so a list's rows count once: /classes/abc -> /classes/:id. */
const pattern = (p: string) => p.split('?')[0]!.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}|\/\d+(?=\/|$)/gi, '/:id');

/** Add child opens straight into the full-screen camera: its round close button (top left, as on an
 *  iPhone) is that screen's back. True when this screen is the camera. */
async function isScanner(page: Page): Promise<boolean> {
  return page.locator('[data-scanner] [data-scan-close]').isVisible().catch(() => false);
}

async function expectBack(page: Page, where: string) {
  await expect(title(page), `${where} opens`).toBeVisible({ timeout: 20_000 });
  if (await isScanner(page)) {
    const close = page.locator('[data-scanner] [data-scan-close]');
    const box = (await close.boundingBox())!;
    expect(box.width >= 44 && box.height >= 44 && box.x < 80, `${where}: the camera's close, top left, 44 points`).toBe(true);
    return;
  }
  await expect(title(page), `${where} opens`).not.toHaveText('Page not found');
  await expect(back(page), `${where} has the back button`).toBeVisible();
  const box = await back(page).evaluate((b) => ({ w: (b as HTMLElement).offsetWidth, h: (b as HTMLElement).offsetHeight }));
  expect(box.w >= 44 && box.h >= 44, `${where}: 44 point tap area`).toBe(true);
}

/** The in-page links on this screen that lead to another screen of the app. */
async function innerLinks(page: Page, tabs: readonly string[]): Promise<string[]> {
  const hrefs = await page.locator('#main .sh-page a[href^="/"]').evaluateAll((as) => as
    .filter((a) => { const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(a).visibility !== 'hidden'; })
    .map((a) => a.getAttribute('href') ?? ''));
  return [...new Set(hrefs.map((h) => h.split('#')[0]!).filter((h) => h && !tabs.includes(h) && !h.startsWith('/sign-in')))];
}

for (const r of ROLES) {
  test(`every inner screen shows the back button, and back after a tap returns to the screen you were on: ${r.who}`, async ({ page }) => {
    test.setTimeout(600_000);
    await signInWithEmail(page, r.email);
    await getThrough(page);
    const tabs = NAV[r.role].map((n) => n.to);

    // 1. Every allowed page that is not a tab, opened directly: the back button is there and leaves.
    const pages = allowedPaths(r.role).filter((p) => !tabs.includes(p) && !needsId(p));
    for (const path of pages) {
      await page.goto(path);
      await expect(title(page), path).toBeVisible({ timeout: 20_000 });
      // A page this school does not offer goes back to a tab by itself (Bus settings without buses).
      if (tabs.includes(new URL(page.url()).pathname)) continue;
      await expectBack(page, path);
      await (await backOf(page)).click();
      await expect(page, `${path}: back leaves the screen`).not.toHaveURL(new RegExp(`${path}$`));
      await expect(title(page), `${path}: back lands on a screen`).toBeVisible();
    }

    // 2. A walk by taps: from each tab and the pages it opens, every link to another screen. Each screen
    //    reached by a tap has the back button, and back returns to exactly the screen it was opened from.
    const seen = new Set<string>();
    const queue: string[] = [...tabs];
    let opened = 0;
    while (queue.length && opened < 70) {
      const from = queue.shift()!;
      await page.goto(from);
      await expect(title(page), from).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(300);
      for (const href of await innerLinks(page, tabs)) {
        const key = pattern(href);
        if (seen.has(key)) continue;
        seen.add(key);
        const link = page.locator(`#main .sh-page a[href="${href}"]`).first();
        if (!(await link.isVisible().catch(() => false))) continue;
        await link.scrollIntoViewIfNeeded();
        await link.click();
        await page.waitForURL((u) => u.pathname + u.search !== from, { timeout: 10_000 }).catch(() => undefined);
        const now = new URL(page.url());
        if (now.pathname === from || tabs.includes(now.pathname)) continue; // a link that stays or goes to a tab
        opened += 1;
        await expectBack(page, `${from} -> ${href}`);
        if (queue.length + opened < 70 && !queue.includes(now.pathname) && !(await isScanner(page))) queue.push(now.pathname);
        await (await backOf(page)).click();
        await expect(page, `${href}: back returns to ${from}`).toHaveURL(new RegExp(`${from.replace(/[?]/g, '\\?')}$`));
        await expect(title(page)).toBeVisible();
        await page.waitForTimeout(250);
      }
    }
    expect(opened, 'screens opened by a tap').toBeGreaterThan(2);
  });
}

// ------------------------------------------------------------------ the swipe from the left edge
async function finger(cdp: CDPSession, from: { x: number; y: number }, to: { x: number; y: number }, steps: number, ms = 16, end = true) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let i = 1; i <= steps; i += 1) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }] });
    await new Promise((res) => setTimeout(res, ms));
  }
  if (end) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function toNotices(page: Page) {
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  await page.goto('/notes');
  await expect(title(page)).toBeVisible({ timeout: 20_000 });
  await page.locator('#main .sh-page a[href="/notices"]').first().click();
  await expect(page).toHaveURL(/\/notices$/);
  await expectBack(page, '/notices');
  await page.waitForTimeout(800); // the zoom has finished
}

test.describe('the swipe back from the left edge', () => {
  test('the screen follows the finger with the last screen peeking out; a long swipe goes back, a short one springs back', async ({ page }) => {
    await toNotices(page);
    const cdp = await page.context().newCDPSession(page);
    const strip = page.locator('.sh-edge');
    await expect(strip).toBeVisible();
    expect(await strip.evaluate((e) => [Math.round(e.getBoundingClientRect().width), getComputedStyle(e).touchAction])).toEqual([20, 'pan-y']);
    const w = page.viewportSize()!.width;

    // A short, slow swipe springs back: still on Notices, nothing left behind.
    await finger(cdp, { x: 6, y: 400 }, { x: 70, y: 404 }, 8, 60, false);
    const mid = await page.evaluate(() => ({
      t: (document.getElementById('main') as HTMLElement).style.transform,
      under: !!document.querySelector('.sh-edge-under'),
      peek: !!document.querySelector('.sh-edge-under .sh-edge-peek'),
      dim: Number((document.querySelector('.sh-edge-dim') as HTMLElement | null)?.style.opacity ?? 0),
    }));
    expect(mid.t, 'the screen follows the finger').toMatch(/^translate3d\(6\d(\.\d+)?px, 0px, 0px\)$/);
    expect(mid.under, 'the layer underneath').toBe(true);
    expect(mid.peek, 'the screen you came from peeks out').toBe(true);
    expect(mid.dim, 'dimmed').toBeGreaterThan(0);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/notices$/);
    expect(await page.evaluate(() => [(document.getElementById('main') as HTMLElement).style.transform, document.querySelectorAll('.sh-edge-under').length])).toEqual(['', 0]);

    // A long swipe goes back to Notes.
    await finger(cdp, { x: 6, y: 400 }, { x: Math.round(w * 0.6), y: 410 }, 14);
    await expect(page).toHaveURL(/\/notes$/);
    await expect(title(page)).toBeVisible();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => [(document.getElementById('main') as HTMLElement).style.transform, document.querySelectorAll('.sh-edge-under').length,
      document.documentElement.hasAttribute('data-edge-swiping')])).toEqual(['', 0, false]);
    // A tab has no strip.
    await expect(strip).toHaveCount(0);
  });

  test('a quick flick goes back; up and down from the strip scrolls and never goes back; a tap passes through', async ({ page }) => {
    await toNotices(page);
    const cdp = await page.context().newCDPSession(page);
    // Up and down from the strip: a scroll, not a swipe.
    await page.evaluate(() => { document.body.style.minHeight = '3000px'; window.scrollTo(0, 0); });
    await finger(cdp, { x: 8, y: 600 }, { x: 14, y: 200 }, 12);
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/notices$/);
    expect(await page.evaluate(() => window.scrollY), 'the page scrolled').toBeGreaterThan(50);
    expect(await page.evaluate(() => (document.getElementById('main') as HTMLElement).style.transform)).toBe('');
    // A tap on the strip reaches what is under it (nothing breaks, no navigation by itself).
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.touchscreen.tap(8, 300);
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/\/notices$/);
    // A quick flick (short but fast) goes back.
    await finger(cdp, { x: 6, y: 400 }, { x: 110, y: 402 }, 4, 8);
    await expect(page).toHaveURL(/\/notes$/);
  });

  test('never while a sheet is open; with Reduce Motion nothing follows the finger but a full swipe still goes back', async ({ page }) => {
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/notes');
    await expect(title(page)).toBeVisible({ timeout: 20_000 });
    await page.locator('#main .sh-page a[href="/notices"]').first().click();
    await expect(page).toHaveURL(/\/notices$/);
    await page.waitForTimeout(800);
    const cdp = await page.context().newCDPSession(page);
    // A sheet open: the swipe does nothing.
    await page.evaluate(() => { const d = document.createElement('dialog'); d.id = 'test-sheet'; d.textContent = 'Sheet'; document.body.appendChild(d); d.show(); d.setAttribute('open', ''); });
    await finger(cdp, { x: 6, y: 400 }, { x: 320, y: 404 }, 12);
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/notices$/);
    await page.evaluate(() => document.getElementById('test-sheet')?.remove());
    // Reduce Motion: no movement, but a completed swipe goes back.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await finger(cdp, { x: 6, y: 400 }, { x: 200, y: 404 }, 6, 16, false);
    expect(await page.evaluate(() => [(document.getElementById('main') as HTMLElement).style.transform, document.querySelectorAll('.sh-edge-under').length])).toEqual(['', 0]);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page).toHaveURL(/\/notes$/);
  });
});
