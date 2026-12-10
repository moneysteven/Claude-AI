// Preact vs React check (owner decision 12: keep Preact only if nothing
// looks or works differently). Only runs with COMPARE=<folder>:
//   ../scripts/compare-builds.sh
// Takes the same screens from whichever build is being served; the script
// runs it once per build and compares the pictures pixel by pixel.
import { test } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';

const OUT = process.env.COMPARE ?? '';
test.skip(!OUT, 'Run ../scripts/compare-builds.sh');
test.use({ deviceScaleFactor: 1, serviceWorkers: 'block' });

// Freeze the clock so "5 minutes ago" reads the same in both runs.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-07T10:00:00-05:00'));
});

async function shot(page: import('@playwright/test').Page, name: string) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true, animations: 'disabled', caret: 'hide' });
}

test('sign-in', async ({ page }) => {
  await page.goto('/sign-in');
  await shot(page, 'sign-in');
});

const SCREENS: [string, string, string[]][] = [
  ['parent', 'demo.parent@demohigh.example', ['/', '/attendance', '/learning', '/fees', '/privacy', '/notifications']],
  ['teacher', 'demo.teacher@demohigh.example', ['/', '/register', '/classes', '/messages']],
  ['admin', 'demo.admin@demohigh.example', ['/', '/people', '/school-settings', '/alerts']],
  ['driver', 'demo.driver@demohigh.example', ['/', '/roster', '/settings/security']],
];
for (const [who, email, paths] of SCREENS) {
  test(who, async ({ page }) => {
    await signInWithEmail(page, email);
    await getThrough(page);
    for (const p of paths) {
      await page.goto(p);
      await page.locator('[data-shell] #page-title').waitFor();
      await shot(page, `${who}${p.replace(/\//g, '_') || '_home'}`);
    }
  });
}

test('student', async ({ page }) => {
  await signInAsStudent(page, 'DHS', 'DHS-0001');
  await getThrough(page);
  await shot(page, 'student_home');
});
