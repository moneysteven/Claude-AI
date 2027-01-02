// Helm AI, the school assistant (29 December 2026, its own checkpoint). Runs against the local
// Supabase with the demo schools loaded and the `helm` Edge Function served (HELM_URL can point
// the app's calls at a separately served copy). Demo answers only; no AI provider is called.
//   helm › the floating button on every main screen (not on inner screens), and the sheet
//   helm › answers say where they came from, and the source opens that screen
//   helm › the Stop button
//   helm › "@Helm" typed in a message box opens the sheet
//   helm › draft before send: the draft fills the box; nothing is sent until Send
//   helm › an under-13 student has no button
//   helm › the school admin's off switch hides it
//   helm › the daily limit message
// Everything a test changes is put back (demo data, local only).
import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';
import { helmRoute } from './helm-route';

const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const PARENT = 'demo.parent@demohigh.example';
const ADMIN = 'demo.admin@demohigh.example';
const SCHOOL = sql(`select id from public.schools where is_demo and short_code = 'DHS'`);
const started = sql(`select now()::text`);
const settingsBefore = sql(`select coalesce((select row_to_json(h)::text from public.helm_settings h where school_id = '${SCHOOL}'), '')`);
const kemar = sql(`select id || '|' || coalesce(date_of_birth::text, '') from public.students where school_id = '${SCHOOL}' and first_name = 'Kemar' and last_name = 'Demofamily'`).split('|');

function putBack() {
  sql(`delete from public.helm_questions where created_at >= '${started}'`);
  sql(`delete from public.helm_settings where school_id = '${SCHOOL}'`);
  if (settingsBefore) sql(`insert into public.helm_settings select * from json_populate_record(null::public.helm_settings, '${settingsBefore.replace(/'/g, "''")}'::json)`);
  sql(`update public.students set date_of_birth = ${kemar[1] ? `'${kemar[1]}'` : 'null'} where id = '${kemar[0]}'`);
}

const button = (p: Page) => p.locator('[data-helm-button]');
// Chat Part 1 (1 January 2027): the chips now sit above the message box, outside the chat list, so
// "the sheet" is the whole open Helm AI dialog.
const sheet = (p: Page) => p.locator('dialog[open]:has([data-helm-sheet])');
async function signedIn(page: Page, email: string) {
  await helmRoute(page.context());
  await signInWithEmail(page, email);
  await getThrough(page);
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);
test.afterAll(() => putBack());

test('helm › parent: the button on every main screen, not on inner screens; the sheet answers with its source', async ({ page }) => {
  await signedIn(page, PARENT);
  const tabs = page.locator('.sh-tabbar a');
  const n = await tabs.count();
  expect(n).toBeGreaterThan(1);
  for (let i = 0; i < n; i++) {
    await tabs.nth(i).click();
    await expect(page.locator('html[data-ready]')).toHaveCount(1, { timeout: 15_000 });
    await expect(button(page), `button on ${page.url()}`).toBeVisible({ timeout: 10_000 });
    // Clear of the dock, and a full 44pt target.
    const b = (await button(page).boundingBox())!;
    const dock = (await page.locator('.sh-tabbar').boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(dock.y);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  await page.goto('/settings');
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(button(page)).toHaveCount(0);

  await page.goto('/today');
  await button(page).click();
  await expect(sheet(page)).toBeVisible();
  await expect(sheet(page).getByRole('button', { name: 'How is my child doing?' })).toBeVisible();
  await sheet(page).getByRole('button', { name: "What's on the timetable?" }).isVisible();
  await page.getByLabel('Your question').fill("What is Jaheim's attendance?");
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  const answer = page.locator('[data-helm-answer]').last();
  await expect(answer).toBeVisible({ timeout: 20_000 });
  await expect(answer.locator('[data-helm-key]')).toHaveAttribute('data-band', /good|watch|support/);
  const source = answer.getByRole('link', { name: /^Open Attendance/ });
  await expect(source).toHaveText(/^From: Attendance/);
  await source.click();
  await expect(page).toHaveURL(/\/attendance$/);
});

test('helm › the Stop button stops an answer', async ({ page }) => {
  await signedIn(page, PARENT);
  await page.context().unroute('**/functions/v1/helm');
  await helmRoute(page.context(), 4000);
  await button(page).click();
  await sheet(page).getByRole('button', { name: 'How is my child doing?' }).click();
  await expect(page.locator('[data-helm-thinking]')).toBeVisible();
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(sheet(page).getByText('Stopped. Ask again when you are ready.')).toBeVisible();
});

test('helm › draft before send: "Use this draft" fills the message box; nothing is sent until Send', async ({ page }) => {
  await signedIn(page, PARENT);
  const before = sql(`select count(*) from public.messages`);
  await button(page).click();
  // The chips change with the time of day in Jamaica (this one is not offered in the morning), so the test asks
  // the same question in the box; what it checks is the draft, not the chip.
  await page.getByLabel('Your question').fill('Draft a message to the teacher');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  const draft = page.locator('[data-helm-draft="message"]');
  await expect(draft).toBeVisible({ timeout: 20_000 });
  await expect(draft).toContainText('Nothing is saved or sent until you tap Save or Send yourself.');
  const text = await draft.locator('textarea').inputValue();
  expect(text.length).toBeGreaterThan(20);
  await draft.getByRole('button', { name: 'Use this draft' }).click();
  await expect(page).toHaveURL(/\/messages\/new$/);
  await expect(page.locator('#nm-body')).toHaveValue(text, { timeout: 15_000 });
  await expect(page.getByRole('status').filter({ hasText: 'Draft added' })).toBeVisible();
  await page.waitForTimeout(1000);
  expect(sql(`select count(*) from public.messages`)).toBe(before);
});

test('helm › "@Helm" typed in a message box opens the sheet, and the draft goes back into that box', async ({ page }) => {
  await signedIn(page, PARENT);
  await page.goto('/messages/new');
  const body = page.locator('#nm-body');
  await expect(body).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1500); // the button's status check, after the screen is ready
  await body.pressSequentially('Good morning, @Helm');
  await expect(sheet(page)).toBeVisible();
  await expect(body).toHaveValue('Good morning, ');
  // The chips change with the time of day in Jamaica (this one is not offered in the morning), so the test asks
  // the same question in the box; what it checks is the draft, not the chip.
  await page.getByLabel('Your question').fill('Draft a message to the teacher');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  const draft = page.locator('[data-helm-draft="message"]');
  await expect(draft).toBeVisible({ timeout: 20_000 });
  await draft.getByRole('button', { name: 'Use this draft' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(body).toHaveValue(/^Good morning,\n\n.{20,}/s);
});

test('helm › an under-13 student has no Helm AI button', async ({ page }) => {
  sql(`update public.students set date_of_birth = (current_date - interval '12 years')::date where id = '${kemar[0]}'`);
  try {
    await signedIn(page, DEMO_STUDENT);
    await page.waitForTimeout(3000);
    await expect(button(page)).toHaveCount(0);
  } finally {
    sql(`update public.students set date_of_birth = ${kemar[1] ? `'${kemar[1]}'` : 'null'} where id = '${kemar[0]}'`);
  }
});

test('helm › the 13+ student has the button and tutor mode', async ({ page }) => {
  await signedIn(page, DEMO_STUDENT);
  await button(page).click();
  await expect(sheet(page)).toBeVisible();
  await page.getByRole('switch', { name: 'Tutor mode' }).click();
  await sheet(page).getByRole('button', { name: 'Help me with fractions step by step' }).click();
  await expect(page.locator('[data-helm-steps] li')).toHaveCount(3, { timeout: 20_000 });
});

test('helm › the school admin switches Helm AI off for parents, and the parent has no button', async ({ page, browser }) => {
  await signedIn(page, ADMIN);
  await page.goto('/school-settings');
  await page.getByRole('button', { name: /Helm AI assistant/ }).click();
  const admin = page.locator('dialog[open] [data-helm-admin]');
  await expect(admin.getByRole('switch', { name: 'Parents' })).toBeVisible({ timeout: 15_000 });
  await expect(admin.getByRole('switch', { name: 'Parents' })).toHaveAttribute('aria-checked', 'true');
  await admin.getByRole('switch', { name: 'Parents' }).click();
  await admin.getByRole('button', { name: 'Save' }).click();
  await expect(admin.getByRole('alert').or(admin.getByRole('status')).filter({ hasText: 'Saved' }).first()).toBeVisible();
  expect(sql(`select parent_on::text from public.helm_settings where school_id = '${SCHOOL}'`)).toBe('false');

  const other = await browser.newContext({ ...test.info().project.use });
  const p = await other.newPage();
  await signedIn(p, PARENT);
  await p.waitForTimeout(3000);
  await expect(button(p)).toHaveCount(0);
  await other.close();
  putBack();
});

test('helm › the daily limit: a plain message, and no more questions today', async ({ page }) => {
  await signedIn(page, PARENT);
  const used = Number(sql(`select count(*) from public.helm_questions where user_id = (select id from auth.users where email = '${PARENT}') and asked_on = private.today_jm()`));
  sql(`insert into public.helm_settings (school_id, daily_limit) values ('${SCHOOL}', ${Math.max(used + 1, 1)})
       on conflict (school_id) do update set daily_limit = excluded.daily_limit`);
  await page.reload();
  await expect(button(page)).toBeVisible({ timeout: 15_000 });
  await button(page).click();
  await sheet(page).getByRole('button', { name: 'What homework is due?' }).click();
  await expect(page.locator('[data-helm-answer]').last()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-helm-left]')).toHaveText('0 questions left today');
  await expect(page.getByLabel('Your question')).toBeDisabled();
  await expect(page.locator('[data-helm-limit]')).toHaveText('You have used all your Helm AI questions for today. Try again tomorrow.');
  putBack();
});
