// Stage 4 (owner's "Helm AI living character" prompt and all-in-one Stage 4, Friday 1 January 2027). Runs
// against the local Supabase with the demo loaded and the `helm` Edge Function served. Demo answers only:
// no AI provider, no key. Everything a test changes is put back (demo data, local only).
//   s4 › the button is Helm: round 44 pt, "Helm AI assistant", the drawing hidden from VoiceOver; it moves
//     (transform only) and stops in the background; tap: immersive mode; tap Helm on the stage to go back
//   s4 › long-press: the quick actions; Customise: colour, the nickname filter, Save (kept on the server), Reset
//   s4 › the admin fixes an option for students; the student sees it fixed
//   s4 › voice mode with captions (the device's speech APIs are mocked)
//   s4 › several steps in one checklist card: untick one, Confirm all, a receipt per step
//   s4 › a notice: a photo needs the AI service; the sample notice gives a checklist, dates and an .ics file
//   s4 › watches: confirm first, fires when the register marks the child absent, Settings > Helm AI > Watches, delete
//   s4 › Plan my week (student), Prepare tomorrow (teacher)
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';
import { helmRoute } from './helm-route';
import { sql } from './s4-helpers';

const started = sql(`select now()::text`);
const PARENT = 'demo.parent@demohigh.example';
const STUDENT = 'demo.student@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const ADMIN = 'demo.admin@demohigh.example';
const SCHOOL = () => sql(`select id from public.schools where is_demo and short_code = 'DHS'`);
let regId = '';

function putBack() {
  sql(`delete from public.helm_questions where created_at >= '${started}'`);
  sql(`delete from public.absence_notes where created_at >= '${started}'`);
  sql(`delete from public.helm_reminders where created_at >= '${started}'`);
  sql(`delete from public.helm_actions where created_at >= '${started}'`);
  sql(`delete from public.helm_watches where created_at >= '${started}'`);
  sql(`delete from public.helm_looks where updated_at >= '${started}'`);
  sql(`delete from public.helm_student_locks where updated_at >= '${started}'`);
  sql(`delete from public.notifications where kind = 'helm_watch' and created_at >= '${started}'`);
  if (regId) { sql(`delete from public.attendance_marks where register_id = '${regId}'`); sql(`delete from public.attendance_registers where id = '${regId}'`); }
}

const dlg = (p: Page) => p.locator('dialog[open][data-helm-immersive]');
async function signedIn(page: Page, email: string) {
  await helmRoute(page.context());
  await signInWithEmail(page, email);
  await getThrough(page);
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
}
async function openHelm(page: Page) {
  await page.goto('/today');
  await page.locator('[data-helm-button]').click();
  await expect(dlg(page)).toBeVisible();
}
async function ask(page: Page, q: string) {
  const before = await page.locator('[data-helm-answer]').count();
  await page.getByLabel('Your question').fill(q);
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  const a = page.locator('[data-helm-answer]').nth(before);
  await expect(a).toBeVisible({ timeout: 20_000 });
  return a;
}
const SPEECH_MOCK = () => {
  class FakeRec {
    lang = ''; interimResults = false; continuous = false; maxAlternatives = 1;
    onresult: ((e: unknown) => void) | null = null; onend: (() => void) | null = null; onerror: ((e: unknown) => void) | null = null;
    start() { setTimeout(() => { this.onresult?.({ resultIndex: 0, results: Object.assign([Object.assign([{ transcript: 'What homework is due?', confidence: 0.9 }], { isFinal: true })], {}) }); this.onend?.(); }, 300); }
    stop() { this.onend?.(); } abort() { /* nothing */ }
  }
  (window as unknown as Record<string, unknown>).SpeechRecognition = FakeRec;
  (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRec;
  (window as unknown as { __spoken: string[] }).__spoken = [];
  const synth = { speaking: false, pending: false, cancel() {}, pause() {}, resume() {}, getVoices: () => [], addEventListener() {}, removeEventListener() {},
    speak(u: { text: string; onend?: () => void; onstart?: () => void }) { (window as unknown as { __spoken: string[] }).__spoken.push(u.text); u.onstart?.(); setTimeout(() => u.onend?.(), 200); } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  (window as unknown as Record<string, unknown>).SpeechSynthesisUtterance = class { text: string; lang = ''; rate = 1; pitch = 1; voice = null; onend?: () => void; onstart?: () => void; onerror?: () => void; onboundary?: () => void; constructor(t: string) { this.text = t; } };
};

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);
test.afterAll(() => putBack());
test.beforeEach(() => {
  sql(`delete from public.rate_limit_counters where bucket in ('api_writes', 'reads')
         and subject in (select id::text from auth.users where email like 'demo.%@demohigh.example')`);
});

test('s4 › the button is Helm; it moves and pauses in the background; tap: immersive mode; tap Helm to go back', async ({ page }) => {
  await signedIn(page, PARENT);
  await page.goto('/today');
  const b = page.locator('[data-helm-button]');
  await expect(b).toHaveAccessibleName('Helm AI assistant');
  const box = (await b.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44);
  const svg = b.locator('svg[data-helm-character]');
  await expect(svg).toHaveAttribute('aria-hidden', 'true');
  const all = svg.locator('[data-part="all"]');
  const t1 = await all.getAttribute('transform');
  await page.waitForTimeout(400);
  expect(await all.getAttribute('transform')).not.toEqual(t1);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(svg).toHaveAttribute('data-paused', 'true');
  const frozen = await all.getAttribute('transform');
  await page.waitForTimeout(300);
  expect(await all.getAttribute('transform')).toEqual(frozen);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(svg).toHaveAttribute('data-paused', 'false');
  await b.click();
  await expect(dlg(page)).toBeVisible();
  await expect(dlg(page).locator('.sh-helm-stage svg[data-helm-character]')).toBeVisible();
  await page.getByRole('button', { name: 'Helm: tap to go back' }).click();
  await expect(dlg(page)).toBeHidden();
});

test('s4 › long-press: quick actions; Customise: colour, nickname filter, Save on the server, Reset', async ({ page }) => {
  await signedIn(page, PARENT);
  await page.goto('/today');
  await page.locator('[data-helm-button]').click({ button: 'right' });
  const menu = page.getByRole('menu', { name: 'Helm AI quick actions' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem')).toHaveText(['New chat', 'Voice mode', 'Morning brief', 'Customise']);
  await menu.getByRole('menuitem', { name: 'Customise' }).click();
  await expect(page).toHaveURL(/\/settings\/helm-customise$/);
  await page.getByRole('radio', { name: 'Ocean' }).click();
  await expect(page.locator('[data-helm-preview] svg[data-helm-character]')).toHaveAttribute('data-colour', 'ocean');
  await page.getByLabel('Nickname').fill('Bumb4');
  await expect(page.getByText('Please choose a different nickname.')).toBeVisible();
  await expect(page.locator('[data-helm-save]')).toBeDisabled();
  await page.getByLabel('Nickname').fill('Skipper');
  await page.locator('[data-helm-save]').click();
  await expect(page.getByText('Saved. Helm looks like this on all your devices.')).toBeVisible();
  expect(sql(`select colour || '|' || nickname from public.helm_looks where user_id = (select id from auth.users where email = '${PARENT}')`)).toBe('ocean|Skipper');
  await page.locator('[data-helm-reset]').click();
  await expect(page.getByText('Back to the default Helm.')).toBeVisible();
  await expect(page.locator('[data-helm-preview] svg[data-helm-character]')).toHaveAttribute('data-colour', 'app');
});

test('s4 › the admin fixes an option for students; the student sees it fixed', async ({ page, browser }) => {
  await signedIn(page, ADMIN);
  await page.goto('/helm-ai');
  const locks = page.locator('[data-helm-locks]');
  await expect(locks).toBeVisible({ timeout: 15_000 });
  await locks.locator('[data-lock="colour"]').check();
  await page.locator('[data-helm-locks-save]').click();
  await expect(page.getByText('Saved. Students see which options the school has set.')).toBeVisible();
  expect(sql(`select locked::text from public.helm_student_locks where school_id = '${SCHOOL()}'`)).toBe('{colour}');
  const ctx = await browser.newContext();
  const s = await ctx.newPage();
  await signedIn(s, STUDENT);
  await s.goto('/settings/helm-customise');
  await expect(s.getByText('Some options are set by your school')).toBeVisible();
  await expect(s.getByRole('radio', { name: 'Ocean' })).toBeDisabled();
  await expect(s.getByRole('switch', { name: /Calm mode/ }).or(s.getByLabel(/Calm mode/))).toBeEnabled();
  await ctx.close();
  sql(`delete from public.helm_student_locks where school_id = '${SCHOOL()}'`);
});

test('s4 › voice mode: it listens, answers and reads it aloud, with captions', async ({ page }) => {
  await page.addInitScript(SPEECH_MOCK);
  await signedIn(page, PARENT);
  await openHelm(page);
  await dlg(page).getByRole('button', { name: 'Voice mode' }).click();
  const v = page.locator('[data-helm-voice]');
  await expect(v).toBeVisible();
  await v.getByRole('button', { name: 'Talk' }).click();
  await expect(v.locator('[data-helm-caption="me"]')).toHaveText('What homework is due?');
  await expect(v.locator('[data-helm-caption="helm"]')).toContainText(/due/, { timeout: 20_000 });
  await expect(v.locator('[data-helm-caption="helm"]')).not.toContainText('Something went wrong');
  await expect(page.locator('[data-helm-answer]').last()).toContainText(/due/);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken.length), { timeout: 20_000 }).toBeGreaterThan(0);
  await v.getByRole('button', { name: 'End voice mode' }).click();
  await expect(v).toHaveCount(0);
});

test('s4 › several steps in one checklist card: untick one, Confirm all, a receipt per step', async ({ page }) => {
  await signedIn(page, PARENT);
  await openHelm(page);
  const a = await ask(page, 'Kemar is sick today, tell his teacher and remind me to pick up his homework at 3');
  const card = a.locator('[data-helm-plan]');
  await expect(card).toBeVisible();
  await expect(card.locator('[data-helm-plan-step]')).toHaveCount(2);
  expect(sql(`select count(*) from public.absence_notes where created_at >= '${started}'`)).toBe('0');
  await card.locator('[data-helm-plan-tick]').nth(1).uncheck();
  await card.getByRole('button', { name: 'Confirm all (1)' }).click();
  const r = a.locator('[data-helm-plan-receipts]');
  await expect(r.locator('[data-helm-receipt-text]')).toContainText('Absence note sent to');
  await expect(r.locator('[data-helm-skipped]')).toHaveText('Left out. Nothing was done for this step.');
  expect(sql(`select count(*) from public.absence_notes where created_at >= '${started}'`)).toBe('1');
  expect(sql(`select count(*) from public.helm_reminders where created_at >= '${started}'`)).toBe('0');
});

test('s4 › a notice: a photo needs the AI service; the sample notice gives a checklist, dates and an .ics file', async ({ page }) => {
  await signedIn(page, PARENT);
  await openHelm(page);
  await page.locator('[data-helm-file]').setInputFiles({ name: 'notice.png', mimeType: 'image/png', buffer: Buffer.from([137, 80, 78, 71]) });
  await expect(page.locator('[data-helm-doc-note]')).toContainText('needs the AI service, which is not switched on yet');
  await page.locator('[data-helm-sample]').click();
  const c = page.locator('[data-helm-card="checklist"]').last();
  await expect(c).toBeVisible({ timeout: 20_000 });
  await expect(c).toContainText('Sample text (DEMO), not read from a photo');
  await expect(c.locator('[data-helm-dates]')).toContainText('Friday 29 January 2027');
  // The calendar file only after Confirm.
  const cal = page.locator('[data-helm-action="calendar_add"]').last();
  await expect(cal).toBeVisible();
  await expect(page.locator('[data-helm-ics]')).toHaveCount(0);
  await cal.getByRole('button', { name: 'Make calendar file' }).click();
  await expect(page.locator('[data-helm-receipt-text]').last()).toContainText('Calendar file ready');
  const dl = page.waitForEvent('download');
  await page.locator('[data-helm-ics]').last().click();
  expect((await dl).suggestedFilename()).toMatch(/\.ics$/);
  expect(sql(`select count(*) from public.helm_questions where created_at >= '${started}' and question_text like '%project board%'`)).toBe('0');
});

test('s4 › watches: confirm first; the register fires it; Settings > Helm AI > Watches; delete', async ({ page }) => {
  await signedIn(page, PARENT);
  await openHelm(page);
  const a = await ask(page, 'Let me know if Kemar is marked absent');
  await expect(a.locator('[data-helm-action="watch"]')).toBeVisible();
  expect(sql(`select count(*) from public.helm_watches where created_at >= '${started}'`)).toBe('0');
  await a.getByRole('button', { name: /Set watch|Confirm/ }).first().click();
  await expect(a.locator('[data-helm-receipt-text]')).toContainText('Watching: If Kemar is marked absent');
  const kemar = sql(`select id from public.students where first_name = 'Kemar' and last_name = 'Demofamily'`);
  const klass = sql(`select class_id from public.students where id = '${kemar}'`);
  regId = sql(`insert into public.attendance_registers (school_id, class_id, register_date, session, taken_by)
    select '${SCHOOL()}', '${klass}', '2027-03-04', 'day', (select id from auth.users where email = '${TEACHER}') returning id`);
  sql(`insert into public.attendance_marks (school_id, register_id, student_id, status, updated_by)
    values ('${SCHOOL()}', '${regId}', '${kemar}', 'absent', (select id from auth.users where email = '${TEACHER}'))`);
  expect(sql(`select body from public.notifications where kind = 'helm_watch' and created_at >= '${started}'`)).toBe('Kemar was marked absent on Thursday 4 March 2027.');
  await page.getByRole('button', { name: 'Helm: tap to go back' }).click();
  await page.goto('/settings#helm-watches');
  const w = page.locator('[data-helm-watches]');
  await expect(w.locator('[data-helm-watch]')).toHaveCount(1);
  await w.getByRole('button', { name: 'Delete watch: If Kemar is marked absent' }).click();
  await expect(w.locator('[data-helm-watches-none]')).toBeVisible();
});

test('s4 › Plan my week (student), Prepare tomorrow (teacher)', async ({ page, browser }) => {
  await signedIn(page, STUDENT);
  await openHelm(page);
  const week = await ask(page, 'Plan my week');
  await expect(week.locator('[data-helm-card="week"]')).toBeVisible();
  const ctx = await browser.newContext();
  const t = await ctx.newPage();
  await signedIn(t, TEACHER);
  await openHelm(t);
  const pack = await ask(t, 'Prepare tomorrow');
  await expect(pack.locator('[data-helm-card="pack"]')).toContainText('Register list:');
  await ctx.close();
});
