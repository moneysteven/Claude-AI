// Pictures for the visible colour pass (V17, owner, Wednesday 16 December
// 2026: "and the app is still white and blank") into docs/design/colour-v17/:
// 390 px wide, device scale 2, Day and Night, of the real app (with the
// "Who are you?" screen) and of the demo file. Runs only with
// COLOUR17_SHOTS=after (otherwise skipped); the value is the start of each
// file name. Fake demo accounts only; nothing is changed.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const shotDir = `${here}../../docs/design/colour-v17`;
const demoFile = `file://${here}../../docs/design/ScholarHelm-JA-demo.html`;
const PORT = Number(process.env.E2E_PORT ?? 4173);
const PREFIX = process.env.COLOUR17_SHOTS ?? '';
const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];
const { defaultBrowserType: _p, ...pixel7 } = devices['Pixel 7'];

test.skip(PREFIX !== 'after', 'pictures only when COLOUR17_SHOTS=after');
test.describe.configure({ mode: 'serial' });

async function phone(browser: Browser, scheme: Scheme) {
  const ctx = await browser.newContext({ ...pixel7, baseURL: `http://127.0.0.1:${PORT}`, colorScheme: scheme,
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  return { ctx, page: await ctx.newPage() };
}

async function shot(page: Page, name: string, scheme: Scheme) {
  mkdirSync(shotDir, { recursive: true });
  await page.waitForFunction('!document.querySelector(".sh-skeleton")', undefined, { timeout: 10_000 }).catch(() => undefined);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${name}: no sideways scroll`).toBe(true);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${shotDir}/${PREFIX}-${name}-${scheme === 'light' ? 'day' : 'night'}.png` });
}

async function open(page: Page, path: string, name: string, scheme: Scheme) {
  await page.goto(path);
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  await shot(page, name, scheme);
}

for (const scheme of SCHEMES) {
  test(`colour v17 shots › welcome (${scheme})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await page.goto('/sign-in');
    await page.evaluate(() => localStorage.removeItem('sh-signin-role'));
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
    await shot(page, 'welcome', scheme);
    await ctx.close();
  });

  test(`colour v17 shots › parent (${scheme})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await open(page, '/today', 'parent-home', scheme);
    await open(page, '/marks', 'marks', scheme);
    await open(page, '/messages', 'messages', scheme);
    await open(page, '/calendar', 'calendar', scheme);
    await open(page, '/slips', 'slips', scheme);
    await open(page, '/settings', 'settings', scheme);
    await ctx.close();
  });

  test(`colour v17 shots › student (${scheme})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { ctx, page } = await phone(browser, scheme);
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await open(page, '/today', 'student-home', scheme);
    await open(page, '/timetable', 'timetable', scheme);
    await open(page, '/homework', 'homework', scheme);
    await ctx.close();
  });

  for (const [who, email] of [['teacher', 'demo.teacher@demohigh.example'], ['admin', 'demo.admin@demohigh.example']] as const) {
    test(`colour v17 shots › ${who} (${scheme})`, async ({ browser }) => {
      test.setTimeout(120_000);
      const { ctx, page } = await phone(browser, scheme);
      await signInWithEmail(page, email);
      await getThrough(page);
      await open(page, '/today', `${who === 'admin' ? 'school-admin' : who}-home`, scheme);
      await ctx.close();
    });
  }

  test(`colour v17 shots › demo file, parent and teacher (${scheme})`, async ({ browser }) => {
    test.setTimeout(120_000);
    for (const [who, label] of [['parent', /parent/i], ['teacher', /teacher/i]] as const) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      await page.goto(demoFile);
      if (who === 'parent') {
        await page.waitForTimeout(900);
        mkdirSync(shotDir, { recursive: true });
        await page.screenshot({ path: `${shotDir}/${PREFIX}-demo-welcome-${scheme === 'light' ? 'day' : 'night'}.png` });
      }
      await page.click('[data-demo-accounts]');
      await page.waitForTimeout(400);
      const row = page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ });
      const n = await row.count();
      let picked = -1;
      for (let i = 0; i < n && picked < 0; i += 1) {
        const text = await row.nth(i).evaluate((b) => (b.closest('li, .row, div')?.textContent ?? ''));
        if (label.test(text)) picked = i;
      }
      await row.nth(Math.max(0, picked)).click();
      await page.waitForTimeout(1600);
      mkdirSync(shotDir, { recursive: true });
      await page.screenshot({ path: `${shotDir}/${PREFIX}-demo-${who}-home-${scheme === 'light' ? 'day' : 'night'}.png` });
      expect(errors, `demo ${who}: console errors`).toEqual([]);
      await ctx.close();
    }
  });
}
