// Stage 3 of the 25 December 2026 master prompt, "motion and micro-interactions":
// frame pictures of the real app moving, into docs/design/v24/: 390 px wide,
// device scale 2. A screen change, a sheet opening, a press, a number counting
// up. Each frame is taken with every animation paused at a set time, so the
// pictures show exactly that moment. Runs only with V24_SHOTS=1 (otherwise
// skipped). Fake demo accounts only.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const dir = `${here}../../docs/design/v24`;
const ON = process.env.V24_SHOTS === '1';
test.skip(!ON, 'pictures only when V24_SHOTS=1');
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

const pad = (n: number) => String(n).padStart(3, '0');
/** Pauses every animation at `ms` after it started (delays count), then takes the picture. */
async function frame(page: Page, ms: number, name: string) {
  await page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), ms);
  await page.screenshot({ path: `${dir}/${name}.png` });
}

test('frames: screen change, sheet, press, count-up', async ({ page }) => {
  mkdirSync(dir, { recursive: true });
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  await expect(page.locator('[data-hero]').first()).toBeVisible();
  await page.waitForTimeout(1200);
  const tabs = page.locator('.sh-tabbar a');

  // A screen change (tab, no card): fades and rises 8 px; parts arrive 50 ms apart.
  for (const t of [0, 75, 150, 225, 300, 600]) {
    await tabs.nth(0).click();
    await page.waitForTimeout(900);
    await tabs.nth(1).click();
    await page.waitForSelector('#main .sh-page[data-dir]');
    await frame(page, t, `app-screen-change-${pad(t)}ms`);
    await page.evaluate(() => document.getAnimations().forEach((a) => a.play()));
  }

  // A sheet opening from the bottom with the dim fading in.
  await page.goto('/settings/devices');
  const open = page.getByRole('button', { name: 'Sign out of all devices' });
  for (const t of [0, 80, 160, 240, 420]) {
    await open.click();
    await page.waitForSelector('dialog[open]');
    await frame(page, t, `app-sheet-open-${pad(t)}ms`);
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await page.waitForTimeout(400);
  }

  // A press: a row held down goes grey; a button held down is at 0.97.
  await page.goto('/more');
  const row = page.locator('#main .sh-row').first();
  await row.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  const r = (await row.boundingBox())!;
  await page.mouse.move(r.x + 20, r.y + r.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${dir}/app-press-row.png`, clip: { x: 0, y: Math.max(0, r.y - 110), width: 390, height: 280 } });
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await page.goto('/settings/devices');
  await open.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  const b = (await open.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${dir}/app-press-button.png`, clip: { x: 0, y: Math.max(0, b.y - 110), width: 390, height: 280 } });
  await page.mouse.move(2, 2);
  await page.mouse.up();

  // A number counting up, the first time Home shows in a visit (a new page load). Taking a picture
  // takes longer than a frame, so the page's frame clock runs 8 times slower here: the pictures show
  // the count at 0, 150, 300 and 700 ms of its own time.
  const SLOW = 8;
  await page.addInitScript((s) => {
    const now = performance.now.bind(performance);
    performance.now = () => now() / s;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((t) => cb(t / s));
  }, SLOW);
  await page.goto('/today');
  const hero = page.locator('[data-hero]').first();
  await expect(hero.locator('.sh-hero-num span[aria-hidden="true"]')).toBeVisible();
  const t0 = Date.now();
  for (const t of [0, 150, 300, 700]) {
    const wait = t * SLOW - (Date.now() - t0);
    if (wait > 0) await page.waitForTimeout(wait);
    await hero.screenshot({ path: `${dir}/app-count-up-${pad(t)}ms.png` });
  }
});
