// Checkpoint 2 of the owner's final locked design prompt (Saturday 26 December
// 2026): iPhone pictures of the real app (390 x 844, device scale 2, Day and
// Night) into docs/design/ck2/: sign-in, parent home, marks, attendance, the
// dock close up, a screen with green / orange / red rings, and the School
// settings colour cut-offs. Runs only with CK2_SHOTS=1 (otherwise skipped).
// Fake demo accounts only.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { chooseRole, getThrough, signInWithEmail } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const dir = `${here}../../docs/design/ck2`;
const ON = process.env.CK2_SHOTS === '1';
test.skip(!ON, 'pictures only when CK2_SHOTS=1');
test.setTimeout(180_000);

async function phone(browser: Browser, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, isMobile: true, hasTouch: true });
  return { ctx, page: await ctx.newPage() };
}
async function settle(page: Page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1400);
}
async function go(page: Page, path: string) {
  await page.goto(path);
  await settle(page);
}

for (const scheme of ['light', 'dark'] as const) {
  const mode = scheme === 'light' ? 'day' : 'night';

  test(`ck2 shots › sign-in (${mode})`, async ({ browser }) => {
    mkdirSync(dir, { recursive: true });
    const { ctx, page } = await phone(browser, scheme);
    await page.goto('/sign-in');
    await settle(page);
    await page.screenshot({ path: `${dir}/app-sign-in-who-${mode}.png` });
    await chooseRole(page, 'Parent');
    await settle(page);
    await page.screenshot({ path: `${dir}/app-sign-in-${mode}.png` });
    await ctx.close();
  });

  test(`ck2 shots › parent (${mode})`, async ({ browser }) => {
    mkdirSync(dir, { recursive: true });
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await settle(page);
    await page.screenshot({ path: `${dir}/app-parent-home-${mode}.png` });
    const dock = page.locator('.sh-tabbar');
    await expect(dock).toBeVisible();
    const box = (await dock.boundingBox())!;
    await page.screenshot({ path: `${dir}/app-dock-${mode}.png`, clip: { x: 0, y: Math.max(0, box.y - 24), width: 390, height: 844 - Math.max(0, box.y - 24) } });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${dir}/app-parent-home-rings-${mode}.png` });
    await go(page, '/marks');
    await page.screenshot({ path: `${dir}/app-parent-marks-${mode}.png` });
    await go(page, '/attendance');
    await page.screenshot({ path: `${dir}/app-parent-attendance-${mode}.png` });
    await ctx.close();
  });

  test(`ck2 shots › primary overview rings (${mode})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.primary.admin@demoprimary.example');
    await getThrough(page);
    await settle(page);
    await page.screenshot({ path: `${dir}/app-primary-admin-home-${mode}.png` });
    await go(page, '/overview');
    await page.screenshot({ path: `${dir}/app-primary-overview-rings-${mode}.png`, fullPage: true });
    await ctx.close();
  });

  test(`ck2 shots › school settings cut-offs (${mode})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await settle(page);
    await page.screenshot({ path: `${dir}/app-admin-home-${mode}.png` });
    await go(page, '/school-settings');
    const card = page.locator('#colour-cutoffs');
    await expect(card).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    await page.evaluate(() => { const c = document.getElementById('colour-cutoffs')!; window.scrollBy(0, c.getBoundingClientRect().top - 120); });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/app-school-settings-cutoffs-${mode}.png` });
    await ctx.close();
  });
}
