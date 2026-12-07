// Screenshots for the stage notes. Only runs with SHOTS=1:
//   SHOTS=1 npx playwright test screenshots
import { test } from '@playwright/test';
import { enterCode, getThrough, signInAsStudent, signInWithEmail } from './helpers';

const OUT = '../docs/stage-4/screenshots';
test.skip(!process.env.SHOTS, 'Set SHOTS=1 to take screenshots');
test.use({ deviceScaleFactor: 2 });

test('sign-in', async ({ page }) => {
  await page.goto('/sign-in');
  await page.screenshot({ path: `${OUT}/01-sign-in.png`, fullPage: true });
});

for (const [name, email, code] of [
  ['02-parent-today', 'demo.parent@example.com', false],
  ['03-teacher-today', 'demo.teacher@example.com', false],
  ['04-admin-today', 'demo.admin@example.com', true],
  ['05-driver-route', 'demo.driver@example.com', false],
  ['06-ministry-overview', 'demo.ministry@example.com', true],
] as const) {
  test(name, async ({ page }) => {
    await signInWithEmail(page, email);
    if (code) await enterCode(page);
    await getThrough(page);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  });
}

test('07-student-today', async ({ page }) => {
  await signInAsStudent(page, 'DHS', 'DHS-0001');
  await getThrough(page);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${OUT}/07-student-today.png`, fullPage: true });
});

test('08-privacy-first-run', async ({ page }) => {
  // Shown to anyone who has not read the current notice. Taken from a fresh demo account.
  await signInWithEmail(page, 'demo.parent10@example.com');
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'));
  await page.getByRole('button', { name: 'I have read this' }).waitFor();
  await page.screenshot({ path: `${OUT}/08-privacy-notice.png`, fullPage: true });
});
