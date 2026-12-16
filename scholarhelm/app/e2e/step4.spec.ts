// Step 4 (docs/PHASES.md), end to end with the demo accounts: undoing a
// mistake and adding an SBA stage. The admin set-up screens (invite,
// import, set-up page) and the picker are further down. Run on a fresh
// demo load; anything a test adds is taken away at the end.
import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseRole, getThrough, signInWithEmail } from './helpers';

const DB = process.env.SCHOLARHELM_TEST_DB_URL ?? process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();

export async function noSeriousA11yProblems(page: Page) {
  await page.waitForFunction('!document.querySelector(".sh-skeleton")', undefined, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(700);
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.help} ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

test.describe.serial('step 4 undo', () => {
  test.afterAll(() => {
    sql(`delete from public.sba_stages where title = 'Final check (e2e)'`);
  });

  test('merits › teacher removes own mistake (screen)', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/merits');
    const takeBack = page.getByRole('button', { name: /^Take back the merit points given to / });
    await expect(page.getByLabel('Student')).toBeVisible();
    const before = await takeBack.count();
    await page.getByLabel('Student').selectOption({ index: 1 });
    await page.getByRole('button', { name: '3 points', exact: true }).click();
    await page.getByRole('button', { name: 'Give 3 points' }).click();
    await expect(page.getByText(/3 points given to .*The family has been told\./)).toBeVisible();
    await expect(takeBack).toHaveCount(before + 1);
    await takeBack.first().click();
    await expect(page.getByRole('dialog', { name: 'Are you sure?' })).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText('Take back 3 points from');
    await noSeriousA11yProblems(page);
    await page.getByRole('button', { name: 'Yes, undo it' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(takeBack).toHaveCount(before);
    // The undo is in the school log.
    expect(Number(sql(`select count(*) from public.audit_log where note like 'Undo: merit points taken back%' and at > now() - interval '5 minutes'`))).toBeGreaterThan(0);
  });

  test('sba › teacher adds stage to existing sba (screen)', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/sba');
    await page.getByRole('link', { name: /7A · Mathematics/ }).click();
    await expect(page.getByRole('button', { name: 'Stage 1', exact: true })).toBeVisible();
    const stages = await page.getByRole('button', { name: /^Stage \d$/ }).count();
    await page.getByRole('button', { name: 'Add a stage' }).click();
    await page.getByLabel('Stage name').fill('Final check (e2e)');
    await page.getByLabel('Due date').fill('2027-06-30');
    await page.getByRole('button', { name: 'Add stage' }).click();
    await expect(page.getByText('Stage added.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Stage \d$/ })).toHaveCount(stages + 1);
    await expect(page.getByRole('heading', { name: new RegExp(`Stage ${stages + 1} of ${stages + 1}: Final check \\(e2e\\)`) })).toBeVisible();
    // Unticking a stage is an undo, written to the log.
    await page.getByRole('button', { name: 'Stage 1' }).click();
    const done = page.getByRole('button', { name: /^Done: / }).first();
    const who = (await done.getAttribute('aria-label'))!.replace('Done: ', '');
    await done.click();
    await expect(page.getByRole('button', { name: `Mark done: ${who}` })).toBeVisible();
    await page.getByRole('button', { name: `Mark done: ${who}` }).click();
    await expect(page.getByRole('button', { name: `Done: ${who}` })).toBeVisible();
    expect(Number(sql(`select count(*) from public.audit_log where note = 'Undo: SBA stage unticked' and at > now() - interval '5 minutes'`))).toBeGreaterThan(0);
  });

  test('study › teacher deletes list (screen)', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await page.goto('/study');
    await page.getByRole('button', { name: 'Post topics' }).click();
    await page.getByLabel('Class and subject').selectOption({ index: 0 });
    await page.getByLabel(/Topics, one on each line/).fill('Posted by mistake (e2e)');
    await page.getByRole('button', { name: 'Post topics' }).last().click();
    await expect(page.getByText('Topics posted')).toBeVisible();
    await expect(page.locator('section').filter({ hasText: 'Posted by mistake (e2e)' })).toBeVisible();
    const lists = await page.getByRole('button', { name: /^Delete the / }).count();
    await page.locator('section').filter({ hasText: 'Posted by mistake (e2e)' }).getByRole('button', { name: /^Delete the / }).click();
    await page.getByRole('button', { name: 'Yes, undo it' }).click();
    await expect(page.getByText('List deleted. Students and parents no longer see it.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Delete the / })).toHaveCount(lists - 1);
  });
});

// ---------------------------------------------------------------------
// Accounts: invite, set-up page, import, picker. Every account made here
// has an address or number with "e2e" in it and is taken away at the end.
// ---------------------------------------------------------------------

async function removeE2eAccounts() {
  const ids = sql(`select id from auth.users where email like '%e2e%@demo.example' or email like 'e2e-%@dhs.students.scholarhelm.invalid'`).split('\n').filter(Boolean);
  for (const id of ids) {
    sql(`delete from public.guardian_links where guardian_user_id = '${id}'`);
    sql(`update public.students set user_id = null where user_id = '${id}'`);
    sql(`delete from public.memberships where user_id = '${id}'`);
    sql(`delete from private.account_setups where user_id = '${id}'`);
    sql(`delete from public.profiles where id = '${id}'`);
    sql(`delete from auth.users where id = '${id}'`);
  }
  sql(`delete from public.students where student_number like 'E2E-%' and user_id is null`);
  sql(`delete from private.code_tries where kind = 'setup'`);
}

test.describe.serial('step 4 accounts', () => {
  test.beforeAll(removeE2eAccounts);
  test.afterAll(removeE2eAccounts);
  let code = '';
  const parentEmail = `parent.e2e${Date.now() % 100000}@demo.example`;

  test('admin › invite parent shows one-time code to admin', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/people');
    await page.getByRole('link', { name: 'Invite a parent' }).click();
    await expect(page.getByRole('heading', { name: 'Invite a parent' })).toBeVisible();
    await page.getByLabel('Child').fill('DHS-0003');
    await page.getByRole('button', { name: 'Find' }).click();
    await page.getByRole('button', { name: /Mockley, Tyrese/ }).click();
    await page.getByLabel('First name').fill('Nadine');
    await page.getByLabel('Last name').fill('Mockley');
    await page.getByLabel('Email address').fill(parentEmail);
    await page.getByLabel(/Mobile number/).fill('+1 876 555 0142');
    await page.getByLabel('Relationship').selectOption('mother');
    await noSeriousA11yProblems(page);
    await page.getByRole('button', { name: 'Make set-up code' }).click();
    const shown = page.locator('[data-setup-code]');
    await expect(shown).toBeVisible({ timeout: 20_000 });
    code = (await shown.textContent())!.trim();
    expect(code).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
    await expect(page.getByText(parentEmail)).toBeVisible();
    await expect(page.getByText(/Works once, until [A-Z][a-z]+day \d{1,2} [A-Z][a-z]+ \d{4}/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
    // Only the hash is kept.
    expect(sql(`select count(*) from private.account_setups where login_email = '${parentEmail}' and code_hash <> '${code.replace('-', '')}'`)).toBe('1');
  });

  test('invite › new parent sets password with code', async ({ page }) => {
    expect(code).not.toBe('');
    await page.goto('/set-up');
    await expect(page.getByRole('heading', { name: 'Set up your account' })).toBeVisible();
    await noSeriousA11yProblems(page);
    await page.getByLabel('Your email address').fill(parentEmail);
    await page.getByLabel('Set-up code').fill('ABCDE-23456');
    await page.getByLabel('Choose a password').fill('Mockley-family-2027-ok');
    await page.getByLabel('Type it again').fill('Mockley-family-2027-ok');
    await page.getByRole('button', { name: 'Set my password' }).click();
    // A wrong code: a short wait before the next try (it grows with each wrong code).
    await expect(page.getByRole('alert').filter({ hasText: /That code is not right/ })).toBeVisible();
    await page.waitForTimeout(2500);
    await page.getByLabel('Set-up code').fill(code);
    await page.getByRole('button', { name: 'Set my password' }).click();
    await expect(page.getByText('Your password is saved. Sign in with it now.')).toBeVisible();
    await page.getByRole('link', { name: 'Go to sign-in' }).click();
    await signInWithEmail(page, parentEmail, 'Mockley-family-2027-ok');
    await getThrough(page);
    await expect(page.getByText(/Tyrese/).first()).toBeVisible({ timeout: 20_000 });
  });

  test('admin › import people from csv', async ({ page }) => {
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);
    await page.goto('/people/import');
    const n = Date.now() % 100000;
    const csv = [
      'Kind,First name,Last name,Email,Phone,Student number,Class,Children,Relationship',
      `student,Ackee,Testpupil,,,E2E-${n}1,7A,,`,
      `student,Bammy,Testpupil,,,E2E-${n}2,8A,,`,
      `parent,=HYPERLINK("http://x"),Testparent,p1.e2e${n}@demo.example,+1876 55${String(n).padStart(5, '0')},,,DHS-0004,mother`,
    ].join('\n');
    await page.getByLabel('Choose a CSV file').setInputFiles({ name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.getByRole('heading', { name: '3 people to add' })).toBeVisible();
    await noSeriousA11yProblems(page);
    await page.getByRole('button', { name: 'Make accounts and codes' }).click();
    // The formula cell is refused on the server and nothing is added.
    await expect(page.locator('[data-row-errors]')).toContainText('Row 4');
    expect(sql(`select count(*) from public.students where student_number like 'E2E-${n}%'`)).toBe('0');
    // Fixed, and the +1876 number is accepted.
    await page.getByLabel('Or paste the cells here').fill(csv.replace('=HYPERLINK("http://x")', 'Callaloo'));
    await page.getByRole('button', { name: 'Read the list' }).click();
    await page.getByRole('button', { name: 'Make accounts and codes' }).click();
    await expect(page.getByText('3 set-up codes are ready. They are shown once: print the slips now.')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-slip]')).toHaveCount(3);
    await expect(page.getByRole('heading', { name: '7A' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '8A' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Print slips' })).toBeVisible();
    expect(sql(`select count(*) from public.students where student_number like 'E2E-${n}%'`)).toBe('2');
    expect(sql(`select p.phone from public.profiles p join auth.users u on u.id = p.id where u.email = 'p1.e2e${n}@demo.example'`)).toBe(`+187655${String(n).padStart(5, '0')}`);
  });

  test('picker › parish then school', async ({ page }) => {
    await page.goto('/sign-in');
    await chooseRole(page, 'Student');
    await page.getByRole('button', { name: 'Find your school' }).click();
    const dialog = page.getByRole('dialog', { name: 'Find your school' });
    await expect(dialog.getByRole('heading', { name: 'Choose your parish' })).toBeVisible();
    await noSeriousA11yProblems(page);
    await dialog.getByRole('button', { name: /^St Andrew/ }).click();
    await expect(dialog.getByRole('heading', { name: 'Choose your school in St Andrew' })).toBeVisible();
    await dialog.getByRole('button', { name: /Demo High School/ }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByLabel('School code')).toHaveValue('DHS');
  });
});
