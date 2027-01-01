// Shared by the step 4 and 4b end-to-end tests.
import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page } from '@playwright/test';

const DB = process.env.SCHOLARHELM_TEST_DB_URL ?? process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();

export async function noSeriousA11yProblems(page: Page) {
  await page.waitForFunction('!document.querySelector(".sh-skeleton")', undefined, { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(700);
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.help} ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}


/** Signs the current person out on this page (storage cleared), ready for the next person. */
export async function freshPage(page: Page) {
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
}

/** Step 4c: draws a short signature in the slip's sign box, types the name, ticks the line and sends. */
export async function signSlip(page: Page, card: Locator, name: string) {
  const section = card.locator('[data-sign-section]');
  await expect(section.getByRole('heading', { name: 'Sign' })).toBeFocused();
  const pad = section.locator('[data-signature-pad]');
  // Into the middle of the screen, clear of the tab bar at the bottom.
  await pad.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(500); // let any smooth scroll finish before reading where the box is
  const box = await pad.boundingBox();
  if (!box) throw new Error('No signature box');
  // A finger on the phone: touch events through the browser's own input (CDP).
  const cdp = await page.context().newCDPSession(page);
  const pt = (i: number) => ({ x: box.x + box.width * (0.1 + i * 0.06), y: box.y + box.height * (0.6 + (i % 2 ? -0.25 : 0.15)) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(0)] });
  for (let i = 1; i <= 12; i += 1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pt(i)] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await expect(pad).toHaveAttribute('data-empty', 'false');
  await section.getByLabel('Your full name').fill(name);
  await section.getByLabel(/I am the parent or guardian of/).check();
  await section.getByRole('button', { name: 'Sign and send' }).click();
}

/** Removes every account and student the step 4 and 4c browser tests made. */
export async function removeE2eAccounts() {
  const ids = sql(`select id from auth.users where email like '%e2e%@demo.example' or email like 'e2e-%@dhs.students.scholarhelm.invalid'`).split('\n').filter(Boolean);
  for (const id of ids) {
    sql(`delete from public.guardian_links where guardian_user_id = '${id}'`);
    sql(`update public.students set user_id = null where user_id = '${id}'`);
    sql(`delete from public.memberships where user_id = '${id}'`);
    sql(`delete from private.account_setups where user_id = '${id}'`);
    sql(`delete from public.profiles where id = '${id}'`);
    sql(`delete from auth.users where id = '${id}'`);
  }
  sql(`delete from private.account_setups where student_number like 'E2E-%' and user_id is null`);
  sql(`delete from public.students where student_number like 'E2E-%' and user_id is null`);
  sql(`delete from private.code_tries where kind = 'setup'`);
}

/** The calendar opens on today's month; step to the month of `isoDay` (these tests use fixed December 2026 dates). */
export async function showMonthOf(page: Page, isoDay: string) {
  const fmt = (d: Date) => new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
  const target = new Date(`${isoDay.slice(0, 7)}-15T12:00:00Z`);
  const want = fmt(target);
  const heading = page.getByRole('heading', { level: 2, name: /^[A-Z][a-z]+ \d{4}$/ }).first();
  for (let i = 0; i < 36; i++) {
    const now = ((await heading.textContent()) ?? '').trim();
    if (now === want) return;
    const shown = new Date(`15 ${now} 12:00 UTC`);
    await page.getByRole('button', { name: shown < target ? 'Next month' : 'Previous month' }).click();
    await expect(heading).not.toHaveText(now);
  }
  throw new Error(`the calendar never showed ${want}`);
}
