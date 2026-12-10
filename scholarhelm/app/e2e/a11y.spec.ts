// Automated accessibility checks (axe-core, WCAG 2.2 A and AA rules) on
// the main screens of every role, at phone size. Any "serious" or
// "critical" problem fails the test. Automated checks find only part of
// the problems: a person using a screen reader should still try the app.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { enterCode, getThrough, signInAsStudent, signInWithEmail } from './helpers';

async function check(page: Page, path: string) {
  await page.goto(path);
  await page.locator('[data-shell] #page-title, main h1').first().waitFor();
  // Let data load (skeletons are replaced) before checking.
  await page.waitForFunction('!document.querySelector(".sh-skeleton")', undefined, { timeout: 10_000 }).catch(() => undefined);
  // Let the arrival animations finish: mid-fade text is briefly lighter.
  await page.waitForTimeout(900); // arrival animations last under 0.8 s
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const report = bad.map((v) => `${path}: ${v.id} (${v.impact}) ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join('\n    ')}`);
  expect(report, report.join('\n')).toEqual([]);
}

test('sign-in screen', async ({ page }) => {
  await check(page, '/sign-in');
});

test('student screens', async ({ page }) => {
  await signInAsStudent(page, 'DHS', 'DHS-0001');
  await getThrough(page);
  for (const p of ['/today', '/timetable', '/homework', '/notices', '/marks', '/me']) await check(page, p);
});

test('parent screens', async ({ page }) => {
  await signInWithEmail(page, 'demo.parent@demohigh.example');
  await getThrough(page);
  for (const p of ['/today', '/attendance', '/bus', '/messages', '/fees', '/welfare', '/privacy', '/notifications']) await check(page, p);
});

test('teacher screens', async ({ page }) => {
  await signInWithEmail(page, 'demo.teacher@demohigh.example');
  await getThrough(page);
  for (const p of ['/today', '/register', '/classes', '/messages', '/welfare', '/settings']) await check(page, p);
});

test('admin screens', async ({ page }) => {
  await signInWithEmail(page, 'demo.admin@demohigh.example');
  await enterCode(page);
  await getThrough(page);
  for (const p of ['/today', '/attendance', '/people', '/alerts', '/alerts/broadcast', '/fees', '/school-settings']) await check(page, p);
});

test('driver screens', async ({ page }) => {
  await signInWithEmail(page, 'demo.driver@demohigh.example');
  await getThrough(page);
  for (const p of ['/today', '/roster']) await check(page, p);
});

test('Ministry screens', async ({ page }) => {
  await signInWithEmail(page, 'demo.ministry@ministry-demo.example');
  await enterCode(page);
  await getThrough(page);
  for (const p of ['/today', '/ministry/attendance', '/ministry/schools']) await check(page, p);
});
