// Screen catalogue for design reviews. Only runs with CATALOGUE=<folder>:
//   CATALOGUE=/some/folder npx playwright test catalogue
// Signs in as each demo role, opens every screen that role can reach,
// and saves a picture plus the page's HTML (demo data only). The design
// audit and the self-contained review file are built from these.
import { mkdirSync, writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';

const OUT = process.env.CATALOGUE ?? '';
test.skip(!OUT, 'Set CATALOGUE=<folder>');
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
test.setTimeout(240_000);

const COMMON = ['/settings', '/settings/security', '/settings/devices', '/notifications', '/privacy', '/help', '/about'];
const ROLES: { role: string; signIn: (p: Page) => Promise<void>; paths: string[]; follow: [string, string][] }[] = [
  { role: 'student', signIn: (p) => signInAsStudent(p, 'DHS', 'DHS-0001'),
    paths: ['/today', '/timetable', '/homework', '/notices', '/marks', '/me', ...COMMON], follow: [] },
  { role: 'parent', signIn: (p) => signInWithEmail(p, 'demo.parent@example.com'),
    paths: ['/today', '/attendance', '/bus', '/messages', '/marks', '/fees', '/notices', '/welfare', '/more', ...COMMON],
    follow: [['/messages', '/messages/'], ['/fees', '/fees/']] },
  { role: 'teacher', signIn: (p) => signInWithEmail(p, 'demo.teacher@example.com'),
    paths: ['/today', '/register', '/classes', '/messages', '/notices', '/timetable', '/welfare', '/fees', '/more', ...COMMON],
    follow: [['/register', '/register/'], ['/classes', '/classes/'], ['/messages', '/messages/']] },
  { role: 'school_admin', signIn: (p) => signInWithEmail(p, 'demo.admin@example.com'),
    paths: ['/today', '/attendance', '/people', '/alerts', '/alerts/broadcast', '/register', '/notices', '/messages', '/fees', '/school-settings', '/more', ...COMMON],
    follow: [['/fees', '/fees/']] },
  { role: 'driver', signIn: (p) => signInWithEmail(p, 'demo.driver@example.com'),
    paths: ['/today', '/roster', '/more', ...COMMON], follow: [['/roster', '/roster/']] },
  { role: 'ministry_viewer', signIn: (p) => signInWithEmail(p, 'demo.ministry@example.com'),
    paths: ['/today', '/ministry/attendance', '/ministry/schools', '/more', ...COMMON], follow: [] },
];

async function save(page: Page, dir: string, path: string) {
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(500);
  const name = path === '/' ? '_root' : path.replace(/\//g, '_');
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
  const html = await page.locator('#root').innerHTML();
  writeFileSync(`${dir}/${name}.html`, html);
}

test('sign-in screens', async ({ page }) => {
  const dir = `${OUT}/sign-in`;
  mkdirSync(dir, { recursive: true });
  await page.goto('/sign-in');
  await save(page, dir, '/sign-in');
  await page.getByRole('button', { name: 'Change role' }).click();
  await page.getByRole('tab', { name: /student/i }).click();
  await save(page, dir, '/sign-in-student');
  await page.goto('/forgot-password');
  await save(page, dir, '/forgot-password');
  // The authenticator code screen (not filled in). Forget the "Student" choice first.
  await page.evaluate(() => localStorage.removeItem('sh-signin-role'));
  await signInWithEmail(page, 'demo.teacher@example.com');
  await page.getByLabel(/6-digit code/i).waitFor();
  await save(page, dir, '/code');
});

test('first sign-in: privacy notice', async ({ page }) => {
  const dir = `${OUT}/sign-in`;
  mkdirSync(dir, { recursive: true });
  await signInWithEmail(page, 'demo.parent10@example.com');
  await page.getByRole('button', { name: 'I have read this' }).waitFor({ timeout: 15_000 });
  await save(page, dir, '/first-run');
});

for (const r of ROLES) {
  test(r.role, async ({ page }) => {
    const dir = `${OUT}/${r.role}`;
    mkdirSync(dir, { recursive: true });
    await r.signIn(page);
    await getThrough(page);
    for (const p of r.paths) {
      await page.goto(p);
      await page.locator('[data-shell] #page-title').waitFor({ timeout: 15_000 }).catch(() => undefined);
      await save(page, dir, p);
    }
    for (const [from, prefix] of r.follow) {
      await page.goto(from);
      await page.locator('[data-shell] #page-title').waitFor({ timeout: 15_000 }).catch(() => undefined);
      await page.waitForLoadState('networkidle').catch(() => undefined);
      const href = await page.locator(`a[href^="${prefix}"]`).first().getAttribute('href', { timeout: 5000 }).catch(() => null);
      if (!href || href === '/messages/new') continue;
      await page.goto(href);
      await page.locator('[data-shell] #page-title').waitFor({ timeout: 15_000 }).catch(() => undefined);
      await save(page, dir, `${prefix}detail`);
    }
    if (r.role === 'driver') {
      // The running route: start it, then the roster and the SOS check.
      await page.goto('/today');
      await page.getByRole('button', { name: 'Start route' }).first().click();
      await page.getByRole('link', { name: /check children on and off/i }).first().waitFor({ timeout: 15_000 });
      await save(page, dir, '/today-running');
      await page.getByRole('button', { name: /sos/i }).first().click();
      await page.getByRole('dialog').waitFor();
      await save(page, dir, '/today-sos');
      await page.keyboard.press('Escape');
      await page.getByRole('link', { name: /check children on and off/i }).first().click();
      await page.locator('[data-shell] #page-title').waitFor({ timeout: 15_000 });
      await save(page, dir, '/roster-running');
    }
  });
}
