// Pictures for sign-in with Google, Apple or email for everyone (owner, Sunday 27 December 2026:
// "everyone should have an option that says sign in with Gmail or email") into
// docs/design/signin-dec27/: 390 px wide, device scale 2, Day and Night, of the real app's sign-in
// for Student and Parent after picking the role, and the admin's "Add a student" form with the
// optional sign-in email. The preview's pictures are made by the same sweep of the demo file.
// Runs only with SIGNIN_SHOTS=1 (otherwise skipped). Fake demo accounts only; nothing is saved.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { chooseRole, getThrough, signInWithEmail } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const shotDir = `${here}../../docs/design/signin-dec27`;
const PORT = Number(process.env.E2E_PORT ?? 4173);
const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];
const { defaultBrowserType: _p, ...pixel7 } = devices['Pixel 7'];

test.skip(!process.env.SIGNIN_SHOTS, 'pictures only when SIGNIN_SHOTS=1');
test.describe.configure({ mode: 'serial' });

async function phone(browser: Browser, scheme: Scheme) {
  const ctx = await browser.newContext({ ...pixel7, baseURL: `http://127.0.0.1:${PORT}`, colorScheme: scheme,
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  return { ctx, page: await ctx.newPage() };
}

async function shot(page: Page, name: string, scheme: Scheme) {
  mkdirSync(shotDir, { recursive: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${name}: no sideways scroll`).toBe(true);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${shotDir}/app-${name}-${scheme === 'light' ? 'day' : 'night'}.png` });
}

for (const scheme of SCHEMES) {
  for (const role of ['Student', 'Parent']) {
    test(`sign-in shots › ${role} (${scheme})`, async ({ browser }) => {
      const { ctx, page } = await phone(browser, scheme);
      await page.goto('/sign-in');
      await chooseRole(page, role);
      await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Continue with Apple' })).toBeVisible();
      await shot(page, `signin-${role.toLowerCase()}`, scheme);
      await ctx.close();
    });
  }
  test(`sign-in shots › admin add a student (${scheme})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/people/add-student');
    await expect(page.getByLabel('Sign-in email (optional)')).toBeVisible();
    // The email field in the middle of the screen, clear of the dock.
    await page.getByLabel('Sign-in email (optional)').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, 'admin-add-student', scheme);
    await ctx.close();
  });
}
