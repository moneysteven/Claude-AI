// Checkpoint 6 (owner, 28 December 2026): "Young pupils without a login: YES, let School Admins
// print the student's permanent QR/link code slip". Against the local Supabase with the demo data.
// The school admin opens People, a student's Parents sheet, "Print parent link slip": the slip has
// the school, the name, the class, the QR, the code and the steps, never the date of birth; the
// browser's print dialog opens; nothing is downloaded; each print request is in the audit log. A
// teacher, a parent and the other demo school's admin get no code from the server.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const API = process.env.SUPABASE_API_URL ?? 'http://127.0.0.1:54321';
const ADMIN = 'demo.admin@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const PARENT = 'demo.parent@demohigh.example';
const PRIMARY_ADMIN = 'demo.primary.admin@demoprimary.example';
const anon = () => /VITE_SUPABASE_PUBLISHABLE_KEY=(.+)/.exec(readFileSync(path.join(import.meta.dirname, '../.env.local'), 'utf8'))?.[1]?.trim() ?? '';
const audits = (id: string) => Number(sql(`select count(*) from public.audit_log where table_name = 'student_link_codes' and row_id = '${id}'
                                            and note = 'Parent link slip printed (the code is not logged)'`));

async function token(page: Page) {
  return page.evaluate(() => {
    const raw = Object.entries(localStorage).find(([k]) => k.includes('scholarhelm-auth'))?.[1]
      ?? Object.entries(sessionStorage).find(([k]) => k.includes('scholarhelm-auth'))?.[1];
    return raw ? (JSON.parse(raw) as { access_token: string }).access_token : '';
  });
}
async function askForSlip(page: Page, student: string) {
  const res = await page.request.post(`${API}/rest/v1/rpc/admin_student_link_slip`, {
    headers: { Authorization: `Bearer ${await token(page)}`, apikey: anon() }, data: { p_student: student } });
  return { status: res.status(), body: await res.text() };
}

// Each staff sign-in here trusts its browser, which uses the person's daily allowance of trusted
// devices; give it back afterwards (as bus-admin.spec.ts does), and clear the slip rate counter.
test.afterAll(() => {
  sql(`delete from public.rate_limit_counters where bucket in ('remember_phone', 'fn_remember_this_phone', 'fn_use_remembered_phone', 'link_slip')
         and subject in (select id::text from auth.users where email in ('${ADMIN}', '${TEACHER}', '${PRIMARY_ADMIN}'))`);
});

// A Demo High pupil with no login of their own (DHS-0003, Tyrese Mockley, 7A).
const PUPIL = () => sql(`select id from public.students where student_number = 'DHS-0003' and school_id = (select id from public.schools where is_demo and name = 'Demo High School')`);

test('school admin prints one pupil\'s parent link slip: no date of birth, print dialog, audit row, no download', async ({ page }) => {
  test.setTimeout(240_000);
  const id = PUPIL();
  expect(id).not.toBe('');
  expect(sql(`select user_id is null from public.students where id = '${id}'`)).toBe('t');
  const code = sql(`select code from public.student_link_codes where student_id = '${id}'`);
  const dob = sql(`select to_char(date_of_birth, 'YYYY-MM-DD') from public.students where id = '${id}'`);
  const before = audits(id);
  await page.addInitScript(() => { const w = window as unknown as { __prints: number }; w.__prints = 0; window.print = () => { w.__prints++; }; });
  let downloads = 0;
  page.on('download', () => { downloads++; });
  await signInWithEmail(page, ADMIN);
  await getThrough(page);
  await page.goto('/people');
  await page.getByLabel('Find a student by name or number').fill('Tyrese');
  await page.getByRole('button', { name: 'Find' }).click();
  await page.getByRole('button', { name: 'Parents and guardians of Mockley, Tyrese' }).click();
  await page.locator('[data-open-slip]').click();
  await expect(page).toHaveURL(new RegExp(`/people/link-slip\\?student=${id}$`));
  const slip = page.locator('[data-link-slip]');
  await expect(slip).toBeVisible();
  await expect(slip).toContainText('Demo High School');
  await expect(slip.locator('[data-slip-name]')).toHaveText('Tyrese Mockley');
  await expect(slip).toContainText('7A');
  await expect(slip.locator('[data-slip-code]')).toHaveText(code);
  await expect(slip.locator(`svg[data-parent-qr="${code}"]`)).toHaveCount(1);
  await expect(slip).toContainText("Open ScholarHelm JA, go to My Children, tap + Add child, scan this code and confirm your child's date of birth. Keep this slip private.");
  expect(await page.locator('main').innerText()).not.toContain(dob);
  await expect(slip).not.toContainText(/born|birth date|\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December) 20\d\d/);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(1);
  expect(audits(id)).toBe(before + 1);
  // Print again: asked again, logged again.
  await page.locator('[data-print-slip]').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(2);
  expect(audits(id)).toBe(before + 2);
  // The code is never in the audit log.
  expect(sql(`select count(*) from public.audit_log where coalesce(old_data::text,'') || coalesce(new_data::text,'') || coalesce(note,'') like '%${code}%'`)).toBe('0');
  // Only the slip is printed (the page's own buttons are hidden on paper).
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('[data-print-slip]')).toBeHidden();
  await expect(slip).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  expect(downloads).toBe(0);
});

test('a teacher, a parent and another school\'s admin get no code', async ({ page, browser }) => {
  test.setTimeout(300_000);
  const id = PUPIL();
  for (const who of [TEACHER, PARENT]) {
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await signInWithEmail(p, who);
    await getThrough(p);
    const r = await askForSlip(p, id);
    expect(r.status, `${who} must be refused`).toBe(403);
    expect(r.body).not.toMatch(/SH-[0-9A-Z]{4}-/);
    // The page itself is not open to them.
    await p.goto(`/people/link-slip?student=${id}`);
    await expect(p.locator('[data-link-slip]')).toHaveCount(0);
    await ctx.close();
  }
  await signInWithEmail(page, PRIMARY_ADMIN);
  await getThrough(page);
  const r = await askForSlip(page, id);
  expect(r.status).toBe(403);
  expect(r.body).not.toMatch(/SH-[0-9A-Z]{4}-/);
});

test('pictures: the app slip, on screen and as printed, Day and Night (CK6_SHOTS=1)', async ({ browser }) => {
  test.skip(process.env.CK6_SHOTS !== '1', 'pictures only when CK6_SHOTS=1');
  test.setTimeout(300_000);
  const dir = path.resolve(import.meta.dirname, '../../docs/design/ck6');
  const id = PUPIL();
  for (const scheme of ['light', 'dark'] as const) {
    const tag = scheme === 'light' ? 'day' : 'night';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
    const page = await ctx.newPage();
    await page.addInitScript(() => { window.print = () => {}; });
    await signInWithEmail(page, ADMIN);
    await getThrough(page);
    await page.goto('/people');
    await page.getByLabel('Find a student by name or number').fill('Tyrese');
    await page.getByRole('button', { name: 'Find' }).click();
    await page.getByRole('button', { name: 'Parents and guardians of Mockley, Tyrese' }).click();
    await expect(page.locator('[data-open-slip]')).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/app-slip-button-${tag}.png` });
    await page.goto(`/people/link-slip?student=${id}`);
    await expect(page.locator('[data-link-slip] svg')).toHaveCount(1);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${dir}/app-slip-screen-${tag}.png` });
    await page.emulateMedia({ media: 'print' });
    await page.screenshot({ path: `${dir}/app-slip-print-preview-${tag}.png` });
    await ctx.close();
  }
});
