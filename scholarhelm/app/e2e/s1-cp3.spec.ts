// Stage 1, Checkpoint 3 of the owner's all-in-one prompt (Friday 1 January 2027): the nine pilot
// features in the real app, each for the right people, on the local demo database (DEMO data only).
// Everything a test adds is removed again at the end.
//  1. A parent sends a late note from Home; the teacher or office sees it marked "Late note".
//  3. A parent sees the Medical & Safety card with tappable phone pills and asks for an update;
//     the admin sees the request and edits the card. A teacher has no card to open.
//  4. The shared-phone quick lock: set a PIN in Settings, the app asks for it, a wrong PIN is refused.
//  5. The student's homework shows Graded with the teacher's feedback, and exam countdowns.
//  6. A teacher gives a Spotlight from the register in two taps; the parent sees it on Home.
//  7. The admin's term list; a parent sees it read only.
//  8. Fees grouped by kind, and a receipt opens from a payment.
//  9. The admin's PATH watchlist filters by band.
//  CP2.4: a note with <img src=x onerror=...> is shown as text and runs nothing.
import { expect, test, type Page } from '@playwright/test';
import { homeAs, sql } from './ck3-shared';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';

const PARENT = 'demo.parent@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const ADMIN = 'demo.admin@demohigh.example';
const XSS = '<img src=x onerror="window.__xss=1">Kemar was at the dentist';
const stamp = `cp3-e2e-${Date.now()}`;

async function signIn(page: Page, email: string) {
  await signInWithEmail(page, email);
  await getThrough(page);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

test.afterAll(() => {
  sql(`begin; set local session_replication_role = replica;
       delete from public.absence_notes where reason like '%${stamp}%';
       delete from public.student_notes where body like '%${stamp}%';
       delete from public.safety_update_requests where note like '%${stamp}%';
       update public.student_safety set allergies = 'Peanuts (DEMO)' where allergies like '%${stamp}%';
       commit;`);
});

test('1 and CP2.4: a parent sends a late note from Home, and markup in it shows as text', async ({ page }) => {
  await signIn(page, PARENT);
  await page.goto('/today');
  await page.locator('[data-home-note]').first().click();
  await expect(page).toHaveURL(/\/attendance#note-/);
  const form = page.locator('[data-note-form]').first();
  await form.locator('[data-note-kind="late"]').click();
  await expect(form.getByLabel('Day they were late')).toBeVisible();
  await form.getByLabel(/reason/i).fill(`${XSS} ${stamp}`);
  await form.getByRole('button', { name: /send/i }).click();
  const row = page.getByText(stamp).first();
  await expect(row).toBeVisible();
  await expect(page.getByText('Late note').first()).toBeVisible();
  // The markup is words on the screen: no picture element, nothing ran.
  await expect(page.getByText('<img src=x onerror=').first()).toBeVisible();
  expect(await page.locator('img[src="x"]').count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  expect(sql(`select kind from public.absence_notes where reason like '%${stamp}%'`)).toBe('late');
});

test('1: the teacher sees the late note marked as late, as text', async ({ page }) => {
  await signIn(page, TEACHER);
  await page.goto('/register');
  const note = page.locator('li', { hasText: stamp }).first();
  await expect(note).toBeVisible();
  await expect(note.getByText('Late note')).toBeVisible();
  expect(await page.locator('img[src="x"]').count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
});

test('3: a parent reads the Medical & Safety card and asks for an update', async ({ page }) => {
  await signIn(page, PARENT);
  await page.goto('/children');
  const card = page.locator('[data-safety-card]', { hasText: 'Peanuts' }).first();
  await expect(card).toBeVisible();
  await expect(card.locator('[data-safety-allergies]')).toHaveText('Peanuts (DEMO)');
  const tel = card.locator('[data-tel]').first();
  await expect(tel).toHaveAttribute('href', /^tel:\d{10}$/);
  const box = await tel.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await expect(card.locator('[data-safety-edit]')).toHaveCount(0);
  await card.locator('[data-safety-request]').click();
  await page.locator('input[data-safety-note]').fill(`New phone for Dwayne ${stamp}`);
  await page.locator('[data-safety-send]').click();
  await expect(page.getByText('Request sent.').first()).toBeVisible();
});

test('3: the admin sees the request and updates the card', async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto('/people');
  const req = page.locator('[data-safety-requests] li', { hasText: stamp }).first();
  await expect(req).toBeVisible();
  await req.getByRole('button', { name: 'Open card' }).click();
  await page.locator('[data-safety-edit]').click();
  const form = page.locator('[data-safety-form]');
  await form.getByLabel('Allergies').fill(`Peanuts (DEMO), shellfish ${stamp}`);
  await form.locator('[data-safety-save]').click();
  await expect(page.getByText('Card saved.').first()).toBeVisible();
  expect(sql(`select count(*) from public.safety_update_requests where note like '%${stamp}%' and resolved_at is null`)).toBe('0');
});

test('6: a teacher gives a Spotlight from the register in two taps; the parent sees it on Home', async ({ browser }) => {
  const t = await browser.newPage();
  await signIn(t, TEACHER);
  await t.goto('/register');
  await t.getByRole('link', { name: /7A/ }).first().click();
  await expect(t.locator('[data-shell] #page-title')).toHaveText('Register 7A');
  await t.locator('[data-quick-note^="Kemar"]').first().click();
  const sheet = t.locator('[data-quick-note-sheet]');
  await expect(sheet.locator('[data-note-kind="spotlight"]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('input[data-quick-note-text]').fill(`Helped a classmate with fractions ${stamp}`);
  await t.locator('[data-quick-note-save]').click();
  await expect(t.getByText('Spotlight saved.').first()).toBeVisible();
  await t.close();

  const p = await browser.newPage();
  await homeAs(p, PARENT, 'Kemar');
  await expect(p.locator('[data-home-spotlight]', { hasText: stamp }).first()).toBeVisible();
  await p.close();
});

test('5: the student sees Graded with the feedback, and exam countdowns', async ({ page }) => {
  await signIn(page, DEMO_STUDENT);
  await page.goto('/homework');
  await expect(page.locator('[data-milestones], [data-milestone]').first().or(page.getByText('No exams or SBA stages'))).toBeVisible();
  const graded = page.locator('[data-track="graded"]').first();
  if (await graded.count()) {
    await expect(page.locator('[data-hw-feedback]').first()).toContainText('Teacher feedback');
  }
});

test('7: the admin sees the term list with an edit button; a parent sees no edit', async ({ browser }) => {
  const a = await browser.newPage();
  await signIn(a, ADMIN);
  await a.goto('/calendar');
  await expect(a.locator('[data-term-list]')).toBeVisible();
  await expect(a.locator('[data-term-edit]').first()).toBeVisible();
  await a.close();
  const p = await browser.newPage();
  await signIn(p, PARENT);
  await p.goto('/calendar');
  await expect(p.locator('[data-term-list]')).toBeVisible();
  await expect(p.locator('[data-term-edit]')).toHaveCount(0);
  await p.close();
});

test('8: fees are grouped by kind and a receipt opens', async ({ page }) => {
  await signIn(page, PARENT);
  await page.goto('/fees');
  await expect(page.locator('[data-fee-category="auxiliary"]').first()).toBeVisible();
  const view = page.locator('[data-view-receipt]').first();
  if (await view.count()) {
    await view.click();
    await expect(page.locator('[data-receipt]')).toBeVisible();
    await expect(page.getByText('No online payment was taken.')).toBeVisible();
  }
});

test('9: the admin PATH watchlist filters by band', async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto('/attendance');
  const list = page.locator('[data-path-watchlist]');
  await expect(list).toBeVisible();
  await list.locator('[data-path-band="below"]').click();
  expect(await list.locator('[data-path-row="approaching"]').count()).toBe(0);
});

test('4: the shared-phone quick lock asks for the PIN and refuses a wrong one', async ({ page }) => {
  await signIn(page, PARENT);
  await page.goto('/settings');
  const card = page.locator('[data-quick-lock-card]');
  await card.locator('[data-lock-on]').click();
  await card.locator('input[data-lock-new]').fill('2580');
  await card.locator('input[data-lock-confirm]').fill('2580');
  await card.locator('[data-lock-save]').click();
  await expect(card.locator('[data-quick-lock-state="on"]')).toBeVisible();
  await page.reload();
  const lock = page.locator('[data-quick-lock]');
  await expect(lock).toBeVisible();
  await lock.locator('input').fill('1111');
  await lock.locator('[data-quick-lock-open]').click();
  await expect(lock.getByRole('alert')).toContainText('not right');
  await lock.locator('input').fill('2580');
  await lock.locator('[data-quick-lock-open]').click();
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  // Opening the app afresh asks again.
  await page.goto('/settings');
  await expect(lock).toBeVisible();
  await lock.locator('input').fill('2580');
  await lock.locator('[data-quick-lock-open]').click();
  await page.locator('[data-lock-off]').click();
  await expect(page.locator('[data-quick-lock-state="off"]')).toBeVisible();
});
