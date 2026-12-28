// The App Store and Google Play screenshots (Checkpoint 8, 28 December 2026), taken only
// with CK8_SHOTS=1 (otherwise skipped). Demo data only, Day only, into docs/store/:
//   iPhone 6.9 inch  1320 x 2868  (440 x 956 at 3x)
//   iPhone 6.5 inch  1284 x 2778  (428 x 926 at 3x)
//   Android phone    1080 x 1920  (360 x 640 at 3x)
// Parent: Home, Map, Progress, Notes, Settings. Student: Today, Progress (marks), Homework,
// Notices, Settings. JPEG (both stores accept it). The iPhone shots keep clear of a stand-in
// Dynamic Island and home indicator (59 px top, 34 px bottom), as the real app does (Checkpoint 7). Map tiles are a blank stand-in,
// so the shots never depend on the tile server; the map's own Jamaica outline and stops still show.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { test, type Browser, type Page } from '@playwright/test';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';

test.skip(process.env.CK8_SHOTS !== '1', 'store screenshots only when CK8_SHOTS=1');
const dir = path.resolve(import.meta.dirname, '../../docs/store');
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

const DEVICES = [
  { tag: 'iphone-6.9', size: { width: 440, height: 956 }, insets: { top: 59, bottom: 34 } },
  { tag: 'iphone-6.5', size: { width: 428, height: 926 }, insets: { top: 59, bottom: 34 } },
  { tag: 'android', size: { width: 360, height: 640 }, insets: { top: 24, bottom: 0 } },
] as const;

const PEOPLE = [
  { who: 'parent', email: 'demo.parent@demohigh.example', screens: [['home', '/today'], ['map', '/bus'], ['progress', '/marks'], ['notes', '/notes'], ['settings', '/settings']] },
  { who: 'student', email: DEMO_STUDENT, screens: [['home', '/today'], ['progress', '/marks'], ['homework', '/homework'], ['notices', '/notices'], ['settings', '/settings']] },
] as const;

async function newPage(browser: Browser, d: (typeof DEVICES)[number]) {
  const ctx = await browser.newContext({ viewport: d.size, screen: d.size, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'light' });
  const v = { '--sh-test-safe-top': `${d.insets.top}px`, '--sh-test-safe-bottom': `${d.insets.bottom}px` };
  await ctx.addInitScript((x) => {
    const apply = () => { for (const [k, val] of Object.entries(x)) document.documentElement.style.setProperty(k, val); };
    if (document.documentElement) apply();
    document.addEventListener('DOMContentLoaded', apply);
  }, v);
  await ctx.route(/tiles\.openfreemap\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  return { ctx, page: await ctx.newPage() };
}

async function ready(page: Page, p: string) {
  await page.waitForFunction((x) => document.documentElement.getAttribute('data-ready') === x, p, { timeout: 20_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(900);
}

for (const d of DEVICES) {
  for (const person of PEOPLE) {
    test(`store screenshots: ${person.who}, ${d.tag}`, async ({ browser }) => {
      test.setTimeout(240_000);
      mkdirSync(dir, { recursive: true });
      const { ctx, page } = await newPage(browser, d);
      await signInWithEmail(page, person.email);
      await getThrough(page);
      for (const [name, route] of person.screens) {
        await page.goto(route);
        await ready(page, route);
        // JPEG at high quality: accepted by both stores, and under half the size of PNG.
        await page.screenshot({ path: `${dir}/${d.tag}-${person.who}-${name}.jpg`, type: 'jpeg', quality: 92 });
      }
      await ctx.close();
    });
  }
}
