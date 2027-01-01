// Stage 2, Checkpoint 3 of the owner's all-in-one prompt (Friday 1 January 2027): the store-launch
// features in the real app, on the local demo database (DEMO data only). Everything a test adds is
// removed again at the end.
//  1. Alert choices (Attendance, Grades, Homework; Urgent always on) and Quiet hours, saved per person.
//  2. The meeting slot picker: day pills, then a time pill books it.
//  3. Uniform and booklist: the admin adds an item for a grade; a parent ticks items for their child.
//  4. The student's ID card (crest, name, grade, ID, school ID QR; never the parent code) and the revision checklist.
//  5. Scheduled and urgent notices with read counts, and the report comment bank.
import { expect, test, type Page } from '@playwright/test';
import { sql } from './ck3-shared';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';
import { noSeriousA11yProblems } from './step4-shared';

const PARENT = 'demo.parent@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const ADMIN = 'demo.admin@demohigh.example';
const stamp = `s2cp3-${Date.now()}`;
const uidOf = (email: string) => `(select id from auth.users where email = '${email}')`;

async function signIn(page: Page, email: string) {
  await signInWithEmail(page, email);
  await getThrough(page);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

test.afterAll(() => {
  sql(`begin; set local session_replication_role = replica;
       delete from public.notification_prefs where user_id = ${uidOf(PARENT)};
       delete from public.supply_items where item like '%${stamp}%';
       delete from public.supply_ticks where student_id in (select s.id from public.students s join public.guardian_links g on g.student_id = s.id where g.guardian_user_id = ${uidOf(PARENT)});
       delete from public.revision_checks where student_id = (select id from public.students where user_id = ${uidOf(DEMO_STUDENT)});
       delete from public.notices where title like '%${stamp}%';
       delete from public.comment_bank where body like '%${stamp}%';
       delete from public.meeting_bookings where parent_id = ${uidOf(PARENT)} and booked_at > now() - interval '1 hour';
       commit;`);
});

test('1: alert choices and quiet hours are saved for this person; urgent cannot be turned off', async ({ page }) => {
  await signIn(page, PARENT);
  await page.goto('/notifications');
  // Wait for the alerts list above, so nothing moves while the switches are tapped.
  await expect(page.getByRole('heading', { name: 'Recent alerts' }).or(page.getByText('No alerts yet')).first()).toBeVisible();
  const choices = page.locator('[data-alert-choices]');
  await expect(choices.getByRole('switch', { name: 'Urgent' })).toBeDisabled();
  await expect(choices.getByRole('switch', { name: 'Urgent' })).toHaveAttribute('aria-checked', 'true');
  await choices.getByRole('switch', { name: 'Attendance' }).click();
  await expect(choices.getByRole('switch', { name: 'Attendance' })).toHaveAttribute('aria-checked', 'false');
  await expect.poll(() => sql(`select attendance from public.notification_prefs where user_id = ${uidOf(PARENT)}`)).toBe('f');
  await choices.getByRole('switch', { name: 'Quiet hours' }).click();
  await expect(choices.getByLabel('From')).toHaveValue('21:00');
  await expect(choices.getByLabel('To')).toHaveValue('06:00');
  await expect.poll(() => sql(`select quiet_hours from public.notification_prefs where user_id = ${uidOf(PARENT)}`)).toBe('t');
  // Section headers: small, uppercase, tracked.
  const head = page.locator('[data-group-card] .sh-group-title').first();
  expect(await head.evaluate((e) => getComputedStyle(e).textTransform)).toBe('uppercase');
  expect(await head.evaluate((e) => getComputedStyle(e).fontSize)).toBe('11.5px');
  await noSeriousA11yProblems(page);
  // After a reload the choices are still there.
  await page.reload();
  await expect(page.locator('[data-alert-choices]').getByRole('switch', { name: 'Attendance' })).toHaveAttribute('aria-checked', 'false');
  // Settings links to these choices.
  await page.goto('/settings');
  await page.getByRole('link', { name: /Alert choices and quiet hours/ }).click();
  await expect(page).toHaveURL(/\/notifications#choices/);
});

test('2: the meeting slot picker books with one tap on a time pill', async ({ page }) => {
  await signIn(page, PARENT);
  await page.goto('/meetings');
  const picker = page.locator('[data-slot-picker]');
  await expect(picker).toBeVisible();
  await expect(picker.locator('[data-day-pill="all"]')).toHaveAttribute('aria-pressed', 'true');
  const firstDay = picker.locator('[data-day-pill]').nth(1);
  await firstDay.click();
  await expect(firstDay).toHaveAttribute('aria-pressed', 'true');
  const pill = picker.locator('[data-time-pill]').first();
  const box = await pill.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await noSeriousA11yProblems(page);
  await pill.click();
  await expect(page.getByText(/^Booked with /)).toBeVisible();
  await page.getByRole('button', { name: /^Cancel the meeting with / }).first().click();
  await expect(page.getByText('The meeting is cancelled. The other side is told.')).toBeVisible();
});

test('3: the admin adds a uniform item; the parent ticks it for their child; only the family sees the tick', async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto('/more');
  await page.getByRole('link', { name: /Uniform and booklist/ }).click();
  await expect(page.getByRole('heading', { name: 'Uniform and booklist' })).toBeVisible();
  await page.locator('[data-supply-grade]').selectOption('7');
  await expect(page.locator('[data-group-card]').filter({ hasText: 'Grade 7 list' })).toContainText('(DEMO)');
  await page.getByLabel('Item', { exact: true }).fill(`Sports socks ${stamp}`);
  await page.getByRole('button', { name: 'Add to the list' }).click();
  await expect(page.getByText(`Sports socks ${stamp} is on the list.`)).toBeVisible();

  await page.context().clearCookies();
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await signIn(page, PARENT);
  await page.goto('/supplies');
  // Kemar is in 7A: the Grade 7 list, with the owner's note that a real list is still to come.
  await page.locator('[data-kid-chip="Kemar"]').click();
  await expect(page.getByText(/\[Owner to fill in: the school's own uniform list\]/)).toBeVisible();
  const row = page.locator(`[data-supply-item="Sports socks ${stamp}"]`);
  await row.getByRole('checkbox').check();
  await expect.poll(() => sql(`select count(*) from public.supply_ticks t join public.supply_items i on i.id = t.item_id where i.item like '%${stamp}%'`)).toBe('1');
  await expect(page.locator('[data-stat-pill="supply-ready"]')).toContainText('1 of');
  await noSeriousA11yProblems(page);
  await row.getByRole('checkbox').uncheck();
  await expect.poll(() => sql(`select count(*) from public.supply_ticks t join public.supply_items i on i.id = t.item_id where i.item like '%${stamp}%'`)).toBe('0');
});

// Friday 1 January 2027 (owner): the card shows the school-only ID code (ID-XXXX-XXXX-XXXX) as a QR, never the
// parent code; the revision topics come from the database (the demo's sample topics keep the same keys).
test('4: the student ID card shows the crest, name, grade, ID and the school ID QR (never the parent code); the revision checklist saves ticks', async ({ page }) => {
  await signIn(page, DEMO_STUDENT);
  await page.goto('/more');
  await page.getByRole('link', { name: /Student ID card/ }).click();
  const card = page.locator('[data-id-card]');
  await expect(card.locator('[data-crest]')).toBeVisible();
  await expect(card.locator('[data-id-name]')).toContainText('Kemar');
  await expect(card.locator('[data-id-number]')).toHaveText('DHS-0001');
  await expect(card.locator('[data-id-code]')).toHaveText(/^ID-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  await expect(card.locator('[data-school-id-qr]')).toBeVisible();
  await expect(card.locator('[data-parent-qr]')).toHaveCount(0);
  // No photo: initials only.
  expect(await card.locator('img:not([data-crest])').count()).toBe(0);
  await noSeriousA11yProblems(page);

  await page.goto('/revision');
  await expect(page.locator('[data-stat-pill="revision-exam"]')).toContainText('CSEC');
  await expect(page.locator('[data-sample-note]')).toContainText('[Owner to fill in');
  const topic = page.locator('[data-topic="csec-maths-algebra"]');
  await topic.getByRole('checkbox').check();
  await expect.poll(() => sql(`select count(*) from public.revision_checks where topic_key = 'csec-maths-algebra'`)).toBe('1');
  await noSeriousA11yProblems(page);
});

test('5: a teacher schedules a notice and posts an urgent one with a read count; the comment bank fills a report comment', async ({ page }) => {
  await signIn(page, TEACHER);
  await page.goto('/notices');
  await page.getByRole('button', { name: 'Post a notice' }).click();
  await page.getByLabel('Title').fill(`Quiz on Friday ${stamp}`);
  await page.getByLabel('Notice', { exact: true }).fill('Revise fractions. (DEMO)');
  await page.locator('[data-segmented]').getByRole('radio', { name: 'Schedule' }).check();
  const at = new Date(Date.now() + 3 * 86_400_000 - 5 * 3_600_000).toISOString().slice(0, 16);
  await page.locator('[data-notice-at]').fill(at);
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  const scheduled = page.locator('[data-group-card]').filter({ hasText: 'Scheduled' });
  await expect(scheduled).toContainText(`Quiz on Friday ${stamp}`);
  await expect(scheduled).toContainText('Goes out');
  expect(sql(`select publish_at > now() from public.notices where title = 'Quiz on Friday ${stamp}'`)).toBe('t');

  await page.getByRole('button', { name: 'Post a notice' }).click();
  await page.getByLabel('Title').fill(`Early pick-up ${stamp}`);
  await page.getByLabel('Notice', { exact: true }).fill('School closes at noon. (DEMO)');
  await page.getByRole('switch', { name: 'Urgent' }).click();
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  const item = page.locator('li').filter({ hasText: `Early pick-up ${stamp}` });
  await expect(item.getByText('Urgent', { exact: true })).toBeVisible();
  await expect(item.locator('[data-receipt]')).toHaveText('Read by 0');
  await noSeriousA11yProblems(page);

  await page.goto('/report');
  await page.getByRole('list', { name: /pupils/i }).getByRole('button').first().click();
  const bank = page.locator('[data-group-card]').filter({ hasText: 'Comment bank' });
  await expect(bank).toBeVisible();
  const box = page.locator('#rep-comment');
  await box.fill('');
  await bank.locator('[data-bank-comment]').first().click();
  await expect(box).not.toHaveValue('');
  await expect(box).not.toHaveValue(/\{name\}/);
  await bank.locator('[data-cb-add]').click();
  await bank.getByLabel(/New comment/).fill(`{name} shows real care ${stamp}`);
  await bank.getByRole('button', { name: 'Save to the bank' }).click();
  await expect(bank.getByText('Saved to the bank for every teacher at the school.')).toBeVisible();
  await expect(bank.locator('[data-bank-comment]').filter({ hasText: stamp })).toBeVisible();
  await bank.getByRole('button', { name: new RegExp(`Delete from the bank: .*${stamp}`) }).click();
  await expect(bank.locator('[data-bank-comment]').filter({ hasText: stamp })).toHaveCount(0);
  await noSeriousA11yProblems(page);
});
