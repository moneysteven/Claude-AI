// The owner's decisions of Friday 1 January 2027, in the real app on the local demo database (DEMO data only;
// everything a test changes is put back at the end).
//  1. The student's ID card shows the school-only ID code as a QR (ID-XXXX-XXXX-XXXX), never the parent code.
//     Card corners stay at 24 px.
//  2. A parent sees their child's ID card with no QR and no code, and reports it lost (confirm, then a
//     receipt); the school admins get an alert.
//  3. The admin's School setup: Uniform, Booklist and Exam topics (add, edit, remove, with the
//     "[Owner to fill in: ...]" placeholder), and Lost cards with Reissue ID code.
//  4. A teacher checks an ID code: the new code works, the replaced one says so, a parent code is refused.
import { expect, test, type Page } from '@playwright/test';
import { sql } from './ck3-shared';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';
import { noSeriousA11yProblems } from './step4-shared';

const PARENT = 'demo.parent@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const ADMIN = 'demo.admin@demohigh.example';
const KEMAR_ID = 'ID-4KMR-7Q2X-9DHS';
const KEMAR_LINK = 'SH-7KQM-4XR2-9D';
const stamp = `idc-${Date.now()}`;
const kemar = `(select id from public.students where student_number = 'DHS-0001' and school_id = (select id from public.schools where name = 'Demo High School'))`;

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto('/sign-in');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await signInWithEmail(page, email);
  await getThrough(page);
}

function restore() {
  sql(`begin; set local session_replication_role = replica;
       update public.student_id_codes set code = '${KEMAR_ID}', version = 1, issued_by = null where student_id = ${kemar};
       delete from private.retired_id_codes where student_id = ${kemar};
       delete from public.id_card_reports where student_id = ${kemar};
       delete from public.notifications where kind in ('id_card_lost', 'id_card_reissued');
       delete from public.revision_topics where topic like '%${stamp}%';
       update public.supply_items set item = replace(item, ' ${stamp}', '') where item like '%${stamp}%';
       delete from public.rate_limit_counters where bucket in ('id_card_lost', 'id_code_reissue', 'id_code_lookup', 'revision_topics', 'supply_items');
       commit;`);
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(150_000);
test.beforeAll(restore);
test.afterAll(restore);

test('1: the student ID card shows the school ID QR, never the parent code; corners stay at 24 px', async ({ page }) => {
  await signIn(page, DEMO_STUDENT);
  await page.goto('/more');
  await page.getByRole('link', { name: /Student ID card/ }).click();
  const card = page.locator('[data-id-card]');
  await expect(card.locator('[data-id-name]')).toContainText('Kemar');
  await expect(card.locator('[data-id-code]')).toHaveText(KEMAR_ID);
  await expect(card.locator('[data-school-id-qr]')).toHaveAttribute('data-school-id-qr', KEMAR_ID);
  await expect(card.locator('[data-parent-qr]')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText(KEMAR_LINK);
  await expect(page.locator('main')).not.toContainText(/SH-[0-9A-Z]{4}-/);
  expect(await card.evaluate((e) => getComputedStyle(e).borderTopLeftRadius)).toBe('24px');
  await expect(page.getByText('It cannot link a parent.', { exact: false })).toBeVisible();
  const lost = page.locator('[data-report-lost]');
  expect((await lost.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await noSeriousA11yProblems(page);
  // The parent code is still on Me (unchanged), and only there.
  await page.goto('/me');
  await expect(page.locator('[data-parent-code]')).toHaveText(KEMAR_LINK);
});

test('2: a parent sees the card with no code and reports it lost; the office is alerted', async ({ page }) => {
  await signIn(page, PARENT);
  await page.goto('/more');
  await page.getByRole('link', { name: /Student ID card/ }).click();
  await page.locator('[data-kid-chip="Kemar"]').click();
  const card = page.locator('[data-family-card="Kemar"]');
  await expect(card).toBeVisible();
  await expect(card.locator('[data-no-code]')).toContainText('No code is shown here');
  await expect(card.locator('svg[data-school-id-qr], svg[data-parent-qr], [data-id-code], [data-id-number]')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText(KEMAR_ID);
  await expect(page.locator('main')).not.toContainText(KEMAR_LINK);
  await expect(page.locator('main')).not.toContainText('DHS-0001');
  expect(await card.evaluate((e) => getComputedStyle(e).borderTopLeftRadius)).toBe('24px');
  // Report lost is reachable with the keyboard.
  const btn = page.locator('[data-report-lost]');
  await page.locator('main').focus().catch(() => undefined);
  let reached = false;
  for (let i = 0; i < 40 && !reached; i++) {
    await page.keyboard.press('Tab');
    reached = await btn.evaluate((e) => e === document.activeElement);
  }
  expect(reached).toBe(true);
  await noSeriousA11yProblems(page);
  await btn.click();
  const dialog = page.getByRole('dialog', { name: /Report Kemar's card lost\?/ });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Where was it lost? (optional)').fill(`On the bus (DEMO) ${stamp}`);
  await dialog.locator('[data-confirm-lost]').click();
  await expect(page.locator('[data-lost-receipt]')).toContainText(/The office was told on [A-Z][a-z]+day \d{1,2} [A-Z][a-z]+ \d{4} at \d{1,2}:\d{2} [ap]m/);
  await expect.poll(() => sql(`select count(*) from public.id_card_reports where student_id = ${kemar} and status = 'open'`)).toBe('1');
  await expect.poll(() => sql(`select count(*) from public.notifications n join auth.users u on u.id = n.user_id
                               where n.kind = 'id_card_lost' and u.email = '${ADMIN}'`)).toBe('1');
  // Opening the card again shows it was reported.
  await page.reload();
  await page.locator('[data-kid-chip="Kemar"]').click();
  await expect(page.locator('[data-lost-reported]')).toContainText('Reported lost on');
});

test('3: School setup: uniform, booklist and exam topics (add, edit, remove) and Lost cards with Reissue', async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto('/more');
  await page.getByRole('link', { name: /School setup/ }).click();
  await expect(page.getByRole('heading', { name: 'School setup' })).toBeVisible();
  // Uniform: the sample items and the placeholder.
  const setup = page.locator('[data-school-setup="uniform"]');
  await expect(setup.locator('[data-group-card]').filter({ hasText: 'Grade 7 list' })).toContainText('School shirt or blouse (DEMO)');
  await expect(setup.locator('[data-owner-placeholder]').first()).toContainText("[Owner to fill in: the school's own uniform list]");
  // Edit an item.
  await setup.getByRole('button', { name: 'Edit Black school shoes (DEMO)' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit item' });
  await edit.getByLabel('Item name').fill(`Black school shoes (DEMO) ${stamp}`);
  await edit.locator('[data-save-supply]').click();
  await expect(page.getByText(`Black school shoes (DEMO) ${stamp} is saved.`)).toBeVisible();
  await expect.poll(() => sql(`select count(*) from public.supply_items where item = 'Black school shoes (DEMO) ${stamp}' and grade_level = 7`)).toBe('1');
  // An empty grade shows the placeholder.
  await setup.locator('[data-supply-grade]').selectOption('3');
  await expect(setup.locator('[data-owner-placeholder]')).toContainText("[Owner to fill in: the school's own uniform list]");
  await noSeriousA11yProblems(page);

  // Booklist: books and stationery only.
  await page.getByRole('radio', { name: 'Booklist' }).click();
  const book = page.locator('[data-school-setup="booklist"]');
  await expect(book.locator('[data-admin-supply]').first()).toBeVisible();
  await expect(book).toContainText('Atlas (DEMO)');
  await expect(book).not.toContainText('School shirt or blouse (DEMO)');
  await expect(book.locator('[data-owner-placeholder]').first()).toContainText("[Owner to fill in: the school's booklist]");

  // Exam topics: CSEC, add, edit, remove.
  await page.getByRole('radio', { name: 'Exam topics' }).click();
  const topics = page.locator('[data-topics-editor="csec"]');
  await expect(topics.locator('[data-owner-placeholder]')).toContainText('[Owner to fill in: the official PEP, CSEC and CAPE syllabus topics for each subject]');
  await expect(topics.locator('[data-admin-topic="csec-maths-algebra"]')).toBeVisible();
  await topics.getByLabel('Subject', { exact: true }).fill('Mathematics');
  await topics.getByLabel('Topic', { exact: true }).fill(`Matrices ${stamp}`);
  await topics.getByRole('button', { name: 'Add topic' }).click();
  await expect(page.getByText(`Matrices ${stamp} is on the CSEC list.`)).toBeVisible();
  await topics.getByRole('button', { name: `Edit Matrices ${stamp}` }).click();
  const et = page.getByRole('dialog', { name: 'Edit topic' });
  await et.getByLabel('Topic name').fill(`Matrices and vectors ${stamp}`);
  await et.locator('[data-save-topic]').click();
  await expect(page.getByText(`Matrices and vectors ${stamp} is saved.`)).toBeVisible();
  await topics.getByRole('button', { name: `Remove Matrices and vectors ${stamp}` }).click();
  await expect(page.getByText(`Matrices and vectors ${stamp} is off the list.`)).toBeVisible();
  await expect.poll(() => sql(`select count(*) from public.revision_topics where topic like '%${stamp}%'`)).toBe('0');
  await page.getByRole('radio', { name: 'PEP' }).click();
  await expect(page.locator('[data-topics-editor="pep"] [data-admin-topic]').first()).toBeVisible();
  await noSeriousA11yProblems(page);

  // Lost cards: Kemar's report, then Reissue ID code.
  await page.getByRole('radio', { name: 'Lost cards' }).click();
  const row = page.locator('[data-lost-row="Kemar"]');
  await expect(row).toContainText('Reported by');
  await expect(row).toContainText(`On the bus (DEMO) ${stamp}`);
  await noSeriousA11yProblems(page);
  await row.getByRole('button', { name: 'Reissue ID code for Kemar Demofamily' }).click();
  const re = page.getByRole('dialog', { name: /Reissue Kemar's school ID code\?/ });
  await expect(re.getByLabel('Reason')).toHaveValue('Card reported lost');
  await re.locator('[data-confirm-reissue]').click();
  await expect(page.getByText(/Kemar Demofamily has a new school ID code \(card 2\)/)).toBeVisible();
  await expect(page.locator('[data-lost-done="Kemar"]')).toContainText('New code given');
  await expect.poll(() => sql(`select version from public.student_id_codes where student_id = ${kemar}`)).toBe('2');
});

test('3b: the alert link opens Lost cards in School setup', async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto('/school-setup?section=lost');
  await expect(page.locator('[data-school-setup="lost"] [data-lost-cards]')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Lost cards' })).toHaveAttribute('aria-checked', 'true');
});

test('4: a teacher checks ID codes: the new one works, the replaced one says so, a parent code is refused', async ({ page }) => {
  const fresh = sql(`select code from public.student_id_codes where student_id = ${kemar}`);
  expect(fresh).not.toBe(KEMAR_ID);
  await signIn(page, TEACHER);
  await page.goto('/more');
  await page.getByRole('link', { name: /Check an ID code/ }).click();
  await page.getByRole('radio', { name: 'Gate' }).click();
  await page.getByLabel('School ID code').fill(fresh.toLowerCase());
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.locator('[data-check-result="found"] [data-check-name]')).toHaveText('Kemar Demofamily');
  await page.getByLabel('School ID code').fill(KEMAR_ID);
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.locator('[data-check-result="not-found"]')).toContainText('This card was replaced');
  await page.getByLabel('School ID code').fill(KEMAR_LINK);
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByText('That is not a school ID code. School ID codes start with ID-.')).toBeVisible();
  await noSeriousA11yProblems(page);
  expect(sql(`select count(*) from public.audit_log a join auth.users u on u.id = a.actor_user_id
              where u.email = '${TEACHER}' and a.table_name = 'student_id_codes' and a.new_data ->> 'purpose' = 'gate'`)).not.toBe('0');
  // The student's card now shows the new code and card 2.
  await signIn(page, DEMO_STUDENT);
  await page.goto('/id-card');
  await expect(page.locator('[data-id-code]')).toHaveText(fresh);
  await expect(page.locator('[data-id-version]')).toHaveText('Card 2');
});

test('5: a parent cannot open School setup or Check an ID code', async ({ page }) => {
  await signIn(page, PARENT);
  await page.goto('/school-setup');
  await expect(page.getByRole('heading', { name: 'School setup' })).toHaveCount(0);
  await page.goto('/check-id');
  await expect(page.getByRole('heading', { name: 'Check an ID code' })).toHaveCount(0);
});
