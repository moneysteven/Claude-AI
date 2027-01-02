// QR parent linking (Monday 28 December 2026, the owner's "Student Unique QR
// Code & Instant Parent Linking"), against the local Supabase with the demo
// data. The camera is Chromium's fake camera playing a video of Kai's QR
// (e2e/qr-shared.ts), so the real scanner reads a real QR. Everything changed
// is put back afterwards.
import { expect, test, type Page } from '@playwright/test';
import { PARENT, sql } from './ck3-shared';
import { getThrough, hold, signInWithEmail, DEMO_STUDENT } from './helpers';
import { ADMIN, COPARENT, KAI_CODE, KAI_DOB, KEMAR_CODE, qrVideo, restoreLinking } from './qr-shared';

const video = qrVideo(KAI_CODE);
test.use({
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`] },
  permissions: ['camera'],
});
test.describe.configure({ mode: 'serial' });
test.beforeAll(() => restoreLinking());
test.afterAll(() => restoreLinking());

/** Counts every camera request the page makes. */
async function countCamera(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __camera: number };
    w.__camera = 0;
    const md = navigator.mediaDevices;
    if (md?.getUserMedia) {
      const real = md.getUserMedia.bind(md);
      md.getUserMedia = (c?: MediaStreamConstraints) => { w.__camera++; return real(c); };
    }
  });
}

/** The fake camera starts 2 seconds late, so the viewfinder can be checked before the QR is read. */
async function slowCamera(page: Page) {
  await page.addInitScript(() => {
    const md = navigator.mediaDevices;
    if (!md?.getUserMedia) return;
    const real = md.getUserMedia.bind(md);
    md.getUserMedia = (c?: MediaStreamConstraints) => new Promise((r) => setTimeout(r, 2000)).then(() => real(c));
  });
}

async function noSideways(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

test('student: My Parent Code shows the QR, the code and the linked parents, and the student side never opens the camera', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await countCamera(page);
  await signInWithEmail(page, DEMO_STUDENT);
  await getThrough(page);
  await page.goto('/me');
  await expect(page.locator('[data-parent-code]')).toHaveText(KEMAR_CODE, { timeout: 15_000 });
  await expect(page.locator(`svg[data-parent-qr="${KEMAR_CODE}"]`)).toBeVisible();
  await expect(page.getByRole('img', { name: `QR code of your parent code, ${KEMAR_CODE}` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy code' })).toBeVisible();
  const list = page.locator('[data-linked-guardians]');
  await expect(list.locator('[data-guardian-row="Andrea Demofamily"]')).toBeVisible();
  await expect(list.locator('[data-guardian-row="Dwayne Demofamily"] [data-request-pending]')).toHaveText('Unlink requested. Waiting for Dwayne Demofamily to answer.');
  // Read-only: no remove button, only "Request to unlink".
  await expect(list.getByRole('button', { name: /remove/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Request to unlink Andrea Demofamily' })).toBeVisible();
  await noSideways(page);
  // Every student screen: no scanner, no viewfinder, no camera request.
  for (const p of ['/today', '/timetable', '/homework', '/notices', '/me', '/marks', '/bus']) {
    await page.goto(p);
    await expect(page.locator('[data-shell] #page-title')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-scanner], [data-viewfinder], video')).toHaveCount(0);
  }
  // The parent's scanner address is not a student page.
  await page.goto('/children/add');
  await expect(page.locator('[data-scanner]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __camera: number }).__camera)).toBe(0);
  expect(errors).toEqual([]);
});

test('student: Request to unlink sends a request; nothing changes until the parent answers', async ({ page }) => {
  test.setTimeout(90_000);
  await signInWithEmail(page, DEMO_STUDENT);
  await getThrough(page);
  await page.goto('/me');
  await page.getByRole('button', { name: 'Request to unlink Andrea Demofamily' }).click();
  await expect(page.getByRole('dialog', { name: 'Ask Andrea Demofamily to unlink?' })).toBeVisible();
  await page.locator('[data-confirm-request]').click();
  await expect(page.getByText('Request sent. Andrea Demofamily will see it in their app.')).toBeVisible();
  await expect(page.locator('[data-guardian-row="Andrea Demofamily"] [data-request-pending]')).toBeVisible();
  expect(sql(`select count(*) from public.guardian_links g join auth.users u on u.id = g.guardian_user_id
               where u.email = '${PARENT}' and g.deleted_at is null and g.student_id = (select id from public.students where student_number = 'DHS-0001')`)).toBe('1');
  // Put it back: Andrea's request is withdrawn (Dwayne's stays, from the seed).
  sql(`delete from public.parent_unlink_requests where parent_id = (select id from auth.users where email = '${PARENT}')`);
  sql(`delete from public.notifications where kind = 'unlink_request' and user_id = (select id from auth.users where email = '${PARENT}')`);
});

test('parent: scan a child\'s QR from the switcher, confirm the date of birth, and the child is linked at once', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await slowCamera(page);
  await signInWithEmail(page, PARENT);
  await getThrough(page);
  await page.goto('/today');
  await page.locator('[data-child-pill]').click();
  await page.locator('[data-sheet-row="add-child"]').click();
  await expect(page.locator('[data-scanner]')).toBeVisible();
  await expect(page.locator('[data-viewfinder]')).toBeVisible();
  await expect(page.locator('[data-type-instead]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close' })).toBeVisible();
  // The fake camera shows Kai's QR: the scanner reads it and moves on.
  await expect(page.locator('[data-code-found]')).toHaveText(`Code ${KAI_CODE}`, { timeout: 20_000 });
  await expect(page.locator('[data-scanner]')).toHaveCount(0);
  // A wrong date of birth: the same plain answer as a wrong code, with the tries left.
  await page.locator('[data-dob-input]').fill('2019-03-04');
  await page.locator('[data-link-child]').click();
  await expect(page.locator('[data-link-error="no_match"]')).toHaveText("That code and date of birth don't match. Check both and try again.");
  await expect(page.locator('[data-tries-left="4"]')).toHaveText('4 tries left before adding a child is paused for 15 minutes.');
  // The right one.
  await page.locator('[data-dob-input]').fill(KAI_DOB);
  await page.locator('[data-link-child]').click();
  await expect(page.locator('[data-linked-child="Kai"]')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Kai is linked' })).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('[data-child-row="Kai"]')).toContainText('Demo Primary School');
  await expect(page.locator('[data-child-row="Kai"]')).toContainText('Added with the parent code');
  await noSideways(page);
  // In the switcher on Home, shown at once (Kai is the child now picked), at another school.
  await page.goto('/today');
  await expect(page.locator('[data-child-pill]')).toContainText('Kai', { timeout: 15_000 });
  await expect(page.locator('[data-home-school]')).toContainText('Demo Primary School');
  await page.locator('[data-child-pill]').click();
  await expect(page.locator('[data-switch-child="Kai"]')).toBeVisible();
  await page.locator('[data-switch-child="Kemar"]').click();
  await expect(page.locator('[data-child-pill]')).toContainText('Kemar');
  // Kai's data shows through the parent's normal pages (row rules): attendance.
  const kai = sql(`select id from public.students where student_number = 'DPS-0002'`);
  await page.evaluate((id) => localStorage.setItem('sh.child', id), kai);
  await page.goto('/attendance');
  await expect(page.getByText(/Kai Testington|Kai/).first()).toBeVisible({ timeout: 15_000 });
  // Only the parent removes a child, with a confirmation sheet.
  await page.goto('/children');
  await page.getByRole('button', { name: 'Remove Kai Testington' }).click();
  await expect(page.getByRole('dialog', { name: 'Remove Kai?' })).toBeVisible();
  await hold(page.locator('[data-confirm-remove]')); // hold to confirm (master fix Checkpoint 3)
  await expect(page.getByText('Kai was removed from your account.')).toBeVisible();
  await expect(page.locator('[data-child-row="Kai"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('parent: Type code instead, a wrong code gives the same answer, and 5 wrong tries pause adding', async ({ page }) => {
  test.setTimeout(120_000);
  await slowCamera(page);
  await signInWithEmail(page, PARENT);
  await getThrough(page);
  await page.goto('/children/add');
  await page.locator('[data-type-instead]').click();
  await expect(page.locator('[data-scanner]')).toHaveCount(0);
  const box = page.locator('[data-code-input] input, input[data-code-input]').first();
  await box.fill('sh8k4m92qx7z');
  await expect(box).toHaveValue('SH-8K4M-92QX-7Z');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('[data-dob-input]').fill(KAI_DOB);
  await page.locator('[data-link-child]').click();
  // A wrong code: word for word the answer a wrong date of birth gets.
  await expect(page.locator('[data-link-error="no_match"]')).toHaveText("That code and date of birth don't match. Check both and try again.");
  for (const left of [3, 2, 1]) {
    await page.locator('[data-dob-input]').fill(`2000-01-0${left}`);
    await page.locator('[data-link-child]').click();
    await expect(page.locator(`[data-tries-left="${left}"]`)).toBeVisible();
  }
  await page.locator('[data-dob-input]').fill('2000-02-01');
  await page.locator('[data-link-child]').click();
  await expect(page.locator('[data-link-error="locked"]')).toContainText('paused for 15 minutes');
  await expect(page.locator('[data-link-child]')).toBeDisabled();
  sql(`delete from private.link_tries`);
  // The right code typed by hand works.
  await page.goto('/children/add?type=1');
  await page.locator('[data-code-input] input, input[data-code-input]').first().fill(KAI_CODE.toLowerCase());
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('[data-dob-input]').fill(KAI_DOB);
  await page.locator('[data-link-child]').click();
  await expect(page.getByRole('heading', { name: 'Kai is linked' })).toBeVisible();
  restoreLinking();
});

test('co-parent: the unlink banner; Decline keeps the link, Accept removes it', async ({ page }) => {
  test.setTimeout(120_000);
  restoreLinking();
  await signInWithEmail(page, COPARENT);
  await getThrough(page);
  await page.goto('/children');
  const banner = page.locator('[data-unlink-banner="Kemar"]');
  await expect(banner).toContainText('Kemar Demofamily requested to unlink your account.', { timeout: 15_000 });
  await banner.locator('[data-unlink-decline]').click();
  await expect(page.getByText('The link stays. Kemar has been told.')).toBeVisible();
  await expect(banner).toHaveCount(0);
  await expect(page.locator('[data-child-row="Kemar"]')).toBeVisible();
  expect(sql(`select count(*) from public.notifications where kind = 'unlink_answer'
               and user_id = (select user_id from public.students where student_number = 'DHS-0001') and title = 'Dwayne Demofamily declined your unlink request.'`)).not.toBe('0');
  // A new request, then Accept.
  restoreLinking();
  await page.reload();
  await hold(page.locator('[data-unlink-banner="Kemar"] [data-unlink-accept]')); // hold to confirm
  await expect(page.getByText('Kemar Demofamily is no longer linked to your account.')).toBeVisible();
  await expect(page.locator('[data-child-row="Kemar"]')).toHaveCount(0);
  await expect(page.getByText('No children linked yet')).toBeVisible();
  restoreLinking();
  sql(`delete from public.notifications where kind = 'unlink_answer'`);
});

test('school admin: emergency Unlink guardian, with a reason in the audit log', async ({ page }) => {
  test.setTimeout(240_000);
  restoreLinking();
  await signInWithEmail(page, ADMIN);
  await getThrough(page);
  await page.goto('/people');
  await page.getByLabel('Find a student by name or number').fill('Kemar');
  await page.getByRole('button', { name: 'Find' }).click();
  await page.getByRole('button', { name: 'Parents and guardians of Demofamily, Kemar' }).click();
  const sheet = page.locator('[data-guardians-sheet]');
  await expect(sheet.locator('[data-guardian-link="Dwayne Demofamily"]')).toContainText('Linked with the parent code');
  await expect(sheet.locator('[data-guardian-link="Andrea Demofamily"]')).toContainText('Linked by the school');
  await page.getByRole('button', { name: 'Unlink Dwayne Demofamily' }).click();
  await expect(page.locator('[data-confirm-unlink]')).toBeDisabled();
  await page.locator('[data-unlink-reason] input, input[data-unlink-reason]').first().fill('Wrong link reported by the family (DEMO)');
  await hold(page.locator('[data-confirm-unlink]')); // hold to confirm
  await expect(page.getByText('Dwayne Demofamily is no longer linked to Kemar Demofamily.')).toBeVisible();
  await expect(sheet.locator('[data-guardian-link="Dwayne Demofamily"]')).toHaveCount(0);
  expect(sql(`select count(*) from public.audit_log where table_name = 'guardian_links'
               and note = 'Emergency unlink by the school: Wrong link reported by the family (DEMO)'`)).not.toBe('0');
  restoreLinking();
  sql(`delete from public.notifications where kind = 'guardian_unlinked'`);
});
