// Stage 4 (Friday 1 January 2027): the pictures (device scale 2, iPhone 390 x 844 and desktop 1440 x 900) and
// the recordings (Playwright video, webm) for docs/design/stage4-helm-character/. Runs only with S4_SHOTS=1
// (otherwise skipped). The real app for everything it can show (local Supabase with the demo, demo answers, no
// key); the preview file for the reactions one by one (it runs the same engine, generated from engine.ts).
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';
import { helmRoute } from './helm-route';
import { openPreview, sql } from './s4-helpers';

const ON = process.env.S4_SHOTS === '1';
test.skip(!ON, 'pictures only when S4_SHOTS=1');
test.describe.configure({ mode: 'serial' });
test.setTimeout(300_000);
const dir = path.resolve(import.meta.dirname, '../../docs/design/stage4-helm-character');
const tmp = path.resolve(import.meta.dirname, '../test-results/s4-video');
const started = sql(`select now()::text`);
let regId = '';
test.beforeAll(() => { mkdirSync(dir, { recursive: true }); });
test.beforeEach(() => {
  sql(`delete from public.rate_limit_counters where bucket in ('api_writes', 'reads')
         and subject in (select id::text from auth.users where email like 'demo.%@demohigh.example')`);
});
test.afterAll(() => {
  sql(`delete from public.helm_questions where created_at >= '${started}'`);
  sql(`delete from public.helm_actions where created_at >= '${started}'`);
  sql(`delete from public.helm_watches where created_at >= '${started}'`);
  sql(`delete from public.notifications where kind = 'helm_watch' and created_at >= '${started}'`);
  sql(`delete from public.helm_looks where updated_at >= '${started}'`);
  if (regId) { sql(`delete from public.attendance_marks where register_id = '${regId}'`); sql(`delete from public.attendance_registers where id = '${regId}'`); }
});

const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } } as const;
type Size = keyof typeof SIZES;
const SPEECH_MOCK = () => {
  class FakeRec {
    lang = ''; interimResults = false; maxAlternatives = 1;
    onresult: ((e: unknown) => void) | null = null; onend: (() => void) | null = null; onerror: ((e: unknown) => void) | null = null;
    start() { setTimeout(() => { this.onresult?.({ results: [[{ transcript: 'What homework is due?' }]] }); this.onend?.(); }, 900); }
    stop() { this.onend?.(); } abort() { /* nothing */ }
  }
  (window as unknown as Record<string, unknown>).SpeechRecognition = FakeRec;
  (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRec;
  const synth = { speaking: false, pending: false, cancel() {}, pause() {}, resume() {}, getVoices: () => [], addEventListener() {}, removeEventListener() {},
    speak(u: { text: string; onend?: () => void; onstart?: () => void }) { u.onstart?.(); setTimeout(() => u.onend?.(), 2500); } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  (window as unknown as Record<string, unknown>).SpeechSynthesisUtterance = class { text: string; lang = ''; rate = 1; pitch = 1; voice = null; constructor(t: string) { this.text = t; } };
};

async function app(browser: Browser, email: string, size: Size, opts: { video?: boolean; speech?: boolean; scheme?: 'light' | 'dark' } = {}) {
  const ctx = await browser.newContext({ viewport: SIZES[size], deviceScaleFactor: 2, isMobile: size === 'phone', hasTouch: size === 'phone', colorScheme: opts.scheme ?? 'light',
    ...(opts.video ? { recordVideo: { dir: tmp, size: SIZES[size] } } : {}) });
  await helmRoute(ctx);
  if (opts.speech) await ctx.addInitScript(SPEECH_MOCK);
  const page = await ctx.newPage();
  await signInWithEmail(page, email);
  await getThrough(page);
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  return { ctx, page };
}
async function keepVideo(page: Page, name: string) {
  const v = page.video();
  await page.context().close();
  if (v) { const p = await v.path(); copyFileSync(p, `${dir}/${name}.webm`); rmSync(p, { force: true }); }
}
const shot = async (page: Page, name: string, full = false) => { await page.waitForTimeout(500); await page.screenshot({ path: `${dir}/${name}.png`, fullPage: full }); };
const PARENT = 'demo.parent@demohigh.example';

for (const size of ['phone', 'desktop'] as Size[]) {
  test(`app (${size}): top bar with Helm, 30 s idle on Parent Home`, async ({ browser }) => {
    const { page } = await app(browser, PARENT, size, { video: true });
    await page.goto('/today');
    await expect(page.locator('[data-helm-button]')).toBeVisible();
    await shot(page, `app-parent-home-${size}`);
    const b = (await page.locator('[data-helm-button]').boundingBox())!;
    await page.screenshot({ path: `${dir}/app-topbar-${size}.png`, clip: { x: 0, y: 0, width: SIZES[size].width, height: Math.max(120, b.y + b.height + 24) } });
    await page.waitForTimeout(30_000);
    await keepVideo(page, `rec-idle-parent-home-30s-${size}`);
  });

  test(`app (${size}): the jump into immersive mode, and back`, async ({ browser }) => {
    const { page } = await app(browser, PARENT, size, { video: true });
    await page.goto('/today');
    await page.waitForTimeout(1500);
    await page.locator('[data-helm-button]').click();
    await expect(page.locator('dialog[open][data-helm-immersive]')).toBeVisible();
    await page.waitForTimeout(1800);
    await shot(page, `app-immersive-${size}`);
    await page.getByRole('button', { name: 'Helm: tap to go back' }).click();
    await page.waitForTimeout(1500);
    await keepVideo(page, `rec-jump-immersive-${size}`);
  });

  test(`app (${size}): Customise`, async ({ browser }) => {
    const { ctx, page } = await app(browser, PARENT, size);
    await page.goto('/settings/helm-customise');
    await expect(page.locator('[data-helm-preview]')).toBeVisible();
    await shot(page, `app-customise-${size}`);
    await page.getByRole('radio', { name: 'Plum' }).click();
    await page.getByRole('button', { name: 'Headphones' }).click().catch(() => {});
    await page.getByLabel('Nickname').fill('Skipper');
    await shot(page, `app-customise-changed-${size}`);
    await shot(page, `app-customise-full-${size}`, true);
    await ctx.close();
  });

  test(`app (${size}): voice mode with captions`, async ({ browser }) => {
    const { page } = await app(browser, PARENT, size, { video: true, speech: true });
    await page.goto('/today');
    await page.locator('[data-helm-button]').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Voice mode' }).click();
    await page.waitForTimeout(800);
    await page.locator('[data-helm-voice]').getByRole('button', { name: 'Talk' }).click();
    await page.waitForTimeout(600);
    await shot(page, `app-voice-listening-${size}`);
    await expect(page.locator('[data-helm-caption="helm"]')).toBeVisible({ timeout: 20_000 });
    await shot(page, `app-voice-captions-${size}`);
    await page.waitForTimeout(2500);
    await keepVideo(page, `rec-voice-mode-${size}`);
  });

  test(`app (${size}): the multi-step checklist card with Confirm all`, async ({ browser }) => {
    const { page } = await app(browser, PARENT, size, { video: true });
    await page.goto('/today');
    await page.locator('[data-helm-button]').click();
    await page.getByLabel('Your question').fill('Kemar is sick today, tell his teacher and remind me to pick up his homework at 3');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    const card = page.locator('[data-helm-plan]');
    await expect(card).toBeVisible({ timeout: 20_000 });
    await card.scrollIntoViewIfNeeded();
    await shot(page, `app-checklist-card-${size}`);
    await page.waitForTimeout(1500);
    await card.getByRole('button', { name: /Cancel/ }).click();
    await page.waitForTimeout(1200);
    await keepVideo(page, `rec-checklist-card-${size}`);
  });
}

test('app (phone and desktop): a watch, then its notification', async ({ browser }) => {
  const { ctx, page } = await app(browser, PARENT, 'phone');
  await page.goto('/today');
  await page.locator('[data-helm-button]').click();
  await page.getByLabel('Your question').fill('Let me know if Kemar is marked absent');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  const act = page.locator('[data-helm-action="watch"]');
  await expect(act).toBeVisible({ timeout: 20_000 });
  await shot(page, 'app-watch-confirm-phone');
  await act.getByRole('button').first().click();
  await expect(page.locator('[data-helm-receipt-text]').last()).toContainText('Watching');
  await shot(page, 'app-watch-receipt-phone');
  await ctx.close();
  const school = sql(`select id from public.schools where is_demo and short_code = 'DHS'`);
  const kemar = sql(`select id from public.students where first_name = 'Kemar' and last_name = 'Demofamily'`);
  const klass = sql(`select class_id from public.students where id = '${kemar}'`);
  const today = sql(`select (now() at time zone 'America/Jamaica')::date::text`);
  regId = sql(`insert into public.attendance_registers (school_id, class_id, register_date, session, taken_by)
    select '${school}', '${klass}', '${today}'::date + 60, 'day', (select id from auth.users where email = 'demo.teacher@demohigh.example') returning id`);
  sql(`insert into public.attendance_marks (school_id, register_id, student_id, status, updated_by)
    values ('${school}', '${regId}', '${kemar}', 'absent', (select id from auth.users where email = 'demo.teacher@demohigh.example'))`);
  for (const size of ['phone', 'desktop'] as Size[]) {
    const s = await app(browser, PARENT, size, { video: size === 'phone' });
    await s.page.goto('/today');
    await s.page.waitForTimeout(4000); // the "needs you" dot on Helm
    await s.page.screenshot({ path: `${dir}/app-watch-needs-you-dot-${size}.png`, clip: { x: 0, y: 0, width: SIZES[size].width, height: 140 } });
    await s.page.goto('/notifications');
    await expect(s.page.getByText(/Kemar was marked absent/).first()).toBeVisible();
    await shot(s.page, `app-watch-notification-${size}`);
    await s.page.goto('/settings#helm-watches');
    await expect(s.page.locator('[data-helm-watch]').first()).toBeVisible();
    await s.page.locator('[data-helm-watches]').scrollIntoViewIfNeeded();
    await shot(s.page, `app-settings-watches-${size}`);
    if (size === 'phone') await keepVideo(s.page, 'rec-watch-notification-phone'); else await s.ctx.close();
  }
});

test('app: Day and Night top bar, small phone (40 pt Helm)', async ({ browser }) => {
  for (const scheme of ['light', 'dark'] as const) {
    const { ctx, page } = await app(browser, PARENT, 'phone', { scheme });
    await page.goto('/attendance');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-topbar-inner-tab-${scheme === 'light' ? 'day' : 'night'}-phone.png`, clip: { x: 0, y: 0, width: 390, height: 140 } });
    await ctx.close();
  }
});

// The reactions, one by one, in the preview (the same engine as the app), on the big immersive Helm.
for (const size of ['phone', 'desktop'] as Size[]) {
  test(`preview (${size}): each reaction and trick, and the quick actions`, async ({ browser }) => {
    const { ctx, page } = await openPreview(browser, 'parent', { size, video: tmp });
    await page.waitForTimeout(1200);
    await page.locator('#v37-fab').click({ button: 'right' });
    await page.waitForTimeout(700);
    await shot(page, `preview-quick-actions-${size}`);
    await page.keyboard.press('Escape');
    await page.locator('#v37-fab').click();
    await page.waitForTimeout(1600);
    await shot(page, `preview-immersive-${size}`);
    for (const r of ['boing', 'lean', 'wave', 'done', 'celebrate', 'error', 'needs', 'startle', 'land']) {
      await page.evaluate((x) => (window as unknown as { __v53: { react: (k: string, b?: string) => void } }).__v53.react(x, 'good'), r);
      await page.waitForTimeout(r === 'celebrate' ? 350 : 250);
      await page.locator('#v37-sheet .v53-stage').screenshot({ path: `${dir}/reaction-${r}-${size}.png` });
      await page.waitForTimeout(1400);
    }
    await page.locator('#v37-sheet').evaluate(() => 0);
    await keepVideo(page, `rec-reactions-${size}`);
    void ctx;
  });
}

test('preview (phone): the idle tricks through Customise "Show a trick", and the Customise sheet', async ({ browser }) => {
  const { page } = await openPreview(browser, 'parent', { video: tmp });
  await page.evaluate(() => { location.hash = 'settings'; });
  await page.getByRole('button', { name: /Customise Helm AI/ }).click();
  const cu = page.getByRole('dialog', { name: 'Customise Helm AI' });
  await expect(cu).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, 'preview-customise-phone');
  for (let i = 0; i < 7; i++) {
    await cu.getByRole('button', { name: 'Show a trick' }).click();
    await page.waitForTimeout(250);
    const name = await cu.locator('.v53-prev').getAttribute('data-trick');
    await cu.locator('.v53-cu-preview').screenshot({ path: `${dir}/trick-${name || i}-phone.png` });
    await page.waitForTimeout(1500);
  }
  await keepVideo(page, 'rec-tricks-customise-phone');
});
