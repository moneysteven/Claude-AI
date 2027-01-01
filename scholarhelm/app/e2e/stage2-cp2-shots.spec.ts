// Stage 2, Checkpoints 2 and 3 (owner's all-in-one prompt, Friday 1 January 2027): the before and after
// pictures for docs/design/stage2-cp2-3/. Parent Home, Child Progress, Teacher Classes and Settings, in
// Day and Night, at iPhone size (390 x 844, two pixels per point) and computer size (1440 x 900), for the
// real app and the preview. With STAGE2_NEW=1 it also takes each new Checkpoint 3 screen.
// Runs only with STAGE2_SHOTS=1 (STAGE2_TAG=before|after; STAGE2_PREVIEW points at another copy of the
// preview, for the "before" pictures); otherwise every test skips.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const SHOTS = process.env.STAGE2_SHOTS === '1';
const NEW = process.env.STAGE2_NEW === '1';
const TAG = process.env.STAGE2_TAG ?? 'after';
const FILE = `file://${process.env.STAGE2_PREVIEW ?? path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const dir = path.resolve(import.meta.dirname, '../../docs/design/stage2-cp2-3');
// A Wednesday in Term 2, so the preview's Homes show a school day.
const SCHOOL_DAY = '2027-01-13T10:15:00-05:00';

test.skip(!SHOTS, 'pictures only: STAGE2_SHOTS=1');
test.describe.configure({ timeout: 300_000 });

type Look = { scheme: 'light' | 'dark'; size: 'iphone' | 'desktop' };
const LOOKS: Look[] = [
  { scheme: 'light', size: 'iphone' }, { scheme: 'dark', size: 'iphone' },
  { scheme: 'light', size: 'desktop' }, { scheme: 'dark', size: 'desktop' },
];
const label = (l: Look) => `${l.size}-${l.scheme}`;

async function context(browser: Browser, l: Look) {
  const ctx = await browser.newContext(l.size === 'iphone'
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: l.scheme, reducedMotion: 'reduce' }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: l.scheme, reducedMotion: 'reduce' });
  await ctx.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  return { ctx, page: await ctx.newPage() };
}

async function snap(page: Page, name: string, full = false) {
  mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${dir}/${TAG}-${name}.png`, fullPage: full });
}

async function appGo(page: Page, to: string) {
  await page.goto(to);
  await page.waitForFunction((p) => document.documentElement.getAttribute('data-ready') === p, to, { timeout: 20_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
}

const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
const ROLE_LABEL = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ } as const;
async function previewAs(browser: Browser, l: Look, role: keyof typeof ROLE_INDEX) {
  const { ctx, page } = await context(browser, l);
  await page.clock.setFixedTime(new Date(SCHOOL_DAY));
  await page.goto(FILE);
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: ROLE_LABEL[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(1200);
  return { ctx, page };
}
const previewGo = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1200); };

for (const l of LOOKS) {
  test(`app: parent screens (${label(l)})`, async ({ browser }) => {
    const { ctx, page } = await context(browser, l);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await appGo(page, '/today');
    await snap(page, `app-parent-home-${label(l)}`);
    await appGo(page, '/marks');
    await snap(page, `app-child-progress-${label(l)}`);
    await appGo(page, '/settings');
    await snap(page, `app-settings-${label(l)}`);
    if (NEW && TAG === 'after') {
      await appGo(page, '/notifications');
      await snap(page, `app-cp3-alert-choices-${label(l)}`);
      await appGo(page, '/meetings');
      await snap(page, `app-cp3-conference-picker-${label(l)}`);
      await appGo(page, '/supplies');
      await snap(page, `app-cp3-uniform-booklist-${label(l)}`);
      await appGo(page, '/revision');
      await snap(page, `app-cp3-revision-parent-${label(l)}`);
    }
    await ctx.close();
  });
  test(`app: teacher screens (${label(l)})`, async ({ browser }) => {
    const { ctx, page } = await context(browser, l);
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await appGo(page, '/classes');
    await snap(page, `app-teacher-classes-${label(l)}`);
    if (NEW && TAG === 'after') {
      await appGo(page, '/messages');
      await snap(page, `app-cp2-teacher-messages-${label(l)}`);
      await appGo(page, '/notices');
      await snap(page, `app-cp3-scheduled-notices-${label(l)}`);
      await appGo(page, '/report');
      await snap(page, `app-cp3-comment-bank-${label(l)}`);
    }
    await ctx.close();
  });
  if (NEW && TAG === 'after') {
    test(`app: student and admin screens (${label(l)})`, async ({ browser }) => {
      const { ctx, page } = await context(browser, l);
      await signInWithEmail(page, 'demo.student@demohigh.example');
      await getThrough(page);
      await appGo(page, '/id-card');
      await snap(page, `app-cp3-id-card-student-${label(l)}`);
      await appGo(page, '/revision');
      await snap(page, `app-cp3-revision-${label(l)}`);
      await ctx.close();
      const admin = await context(browser, l);
      await signInWithEmail(admin.page, 'demo.admin@demohigh.example');
      await getThrough(admin.page);
      await appGo(admin.page, '/people');
      await snap(admin.page, `app-cp2-people-${label(l)}`);
      await appGo(admin.page, '/people/import');
      await snap(admin.page, `app-cp2-import-${label(l)}`);
      await appGo(admin.page, '/supplies');
      await snap(admin.page, `app-cp3-uniform-booklist-admin-${label(l)}`);
      await admin.ctx.close();
    });
  }
  test(`preview: parent screens (${label(l)})`, async ({ browser }) => {
    const { ctx, page } = await previewAs(browser, l, 'parent');
    await snap(page, `preview-parent-home-${label(l)}`);
    await previewGo(page, 'grades');
    await snap(page, `preview-child-progress-${label(l)}`);
    await previewGo(page, 'settings');
    await snap(page, `preview-settings-${label(l)}`);
    await ctx.close();
  });
  test(`preview: teacher Classes (${label(l)})`, async ({ browser }) => {
    const { ctx, page } = await previewAs(browser, l, 'teacher');
    await previewGo(page, 'gradebook');
    await snap(page, `preview-teacher-classes-${label(l)}`);
    if (NEW && TAG === 'after') {
      await previewGo(page, 'texts');
      await snap(page, `preview-cp2-teacher-messages-${label(l)}`);
      await previewGo(page, 'v22more');
      await page.locator('[data-v50-more] [data-tool="v50notices"]').click();
      await snap(page, `preview-cp3-class-notices-${label(l)}`);
      await page.locator('[data-panel-close]').first().click();
      await page.waitForTimeout(400);
      await page.locator('#tabbar [role="tab"]', { hasText: 'Register' }).first().click();
      await page.waitForTimeout(600);
      await page.locator('[data-tool="reportcards"]').first().click();
      await page.locator('#panel-body').last().locator('[data-tool="comments"]').first().click();
      await snap(page, `preview-cp3-comment-bank-${label(l)}`);
    }
    await ctx.close();
  });
  if (NEW && TAG === 'after') {
    test(`preview: new Checkpoint 3 screens (${label(l)})`, async ({ browser }) => {
      const p = await previewAs(browser, l, 'parent');
      await previewGo(p.page, 'settings');
      await p.page.locator('[data-alert-choices]').scrollIntoViewIfNeeded();
      await snap(p.page, `preview-cp3-alert-choices-${label(l)}`);
      await previewGo(p.page, 'home');
      await p.page.getByRole('button', { name: /Switch child, settings and more/ }).first().click();
      await p.page.locator('[data-sheet-row="supplies"]').click();
      await snap(p.page, `preview-cp3-uniform-booklist-${label(l)}`);
      await p.ctx.close();
      const s = await previewAs(browser, l, 'student');
      await previewGo(s.page, 'v22me');
      await s.page.locator('[data-v50-me] [data-tool="v50id"]').click();
      await snap(s.page, `preview-cp3-id-card-${label(l)}`);
      await s.page.locator('[data-panel-close]').first().click();
      await s.page.waitForTimeout(400);
      await s.page.locator('[data-v50-me] [data-tool="v50rev"]').click();
      await snap(s.page, `preview-cp3-revision-${label(l)}`);
      await s.ctx.close();
    });
  }
}
