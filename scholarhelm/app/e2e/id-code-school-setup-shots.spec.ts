// Pictures for docs/design/id-code-school-setup/ (owner's decisions, Friday 1 January 2027): the student ID
// card with the school ID QR (Day and Night), the family ID card with no code, Report lost (confirm and
// receipt), School setup (Uniform, Booklist, Exam topics, Lost cards with Reissue) and Check an ID code, in the
// real app and in the preview, at iPhone size (390 x 844, two pixels per point).
// Runs only with IDC_SHOTS=1; otherwise every test skips. Everything it changes is put back at the end.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { test, type Browser, type Page } from '@playwright/test';
import { sql } from './ck3-shared';
import { DEMO_STUDENT, getThrough, signInWithEmail } from './helpers';

const SHOTS = process.env.IDC_SHOTS === '1';
const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const dir = path.resolve(import.meta.dirname, '../../docs/design/id-code-school-setup');
const SCHOOL_DAY = '2027-01-13T10:15:00-05:00';
const kemar = `(select id from public.students where student_number = 'DHS-0001' and school_id = (select id from public.schools where name = 'Demo High School'))`;

test.skip(!SHOTS, 'pictures only: IDC_SHOTS=1');
test.describe.configure({ mode: 'serial', timeout: 300_000 });

function restore() {
  sql(`begin; set local session_replication_role = replica;
       update public.student_id_codes set code = 'ID-4KMR-7Q2X-9DHS', version = 1, issued_by = null where student_id = ${kemar};
       delete from private.retired_id_codes where student_id = ${kemar};
       delete from public.id_card_reports where student_id = ${kemar};
       delete from public.notifications where kind in ('id_card_lost', 'id_card_reissued');
       delete from public.rate_limit_counters where bucket in ('id_card_lost', 'id_code_reissue', 'id_code_lookup');
       commit;`);
}
test.beforeAll(() => { if (SHOTS) restore(); });
test.afterAll(() => { if (SHOTS) restore(); });

async function context(browser: Browser, scheme: 'light' | 'dark' = 'light') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, reducedMotion: 'reduce' });
  await ctx.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  return { ctx, page: await ctx.newPage() };
}
async function snap(page: Page, name: string) {
  mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${dir}/${name}.png` });
}
async function appGo(page: Page, to: string) {
  await page.goto(to);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
}
async function appAs(browser: Browser, email: string, scheme: 'light' | 'dark' = 'light') {
  const { ctx, page } = await context(browser, scheme);
  await signInWithEmail(page, email);
  await getThrough(page);
  return { ctx, page };
}

test('app: student ID card, Day and Night', async ({ browser }) => {
  for (const scheme of ['light', 'dark'] as const) {
    const { ctx, page } = await appAs(browser, DEMO_STUDENT, scheme);
    await appGo(page, '/id-card');
    await snap(page, `app-student-id-card-${scheme === 'light' ? 'day' : 'night'}`);
    await ctx.close();
  }
});

test('app: parent ID card, Report lost confirm and receipt', async ({ browser }) => {
  const { ctx, page } = await appAs(browser, 'demo.parent@demohigh.example');
  await appGo(page, '/id-card');
  await page.locator('[data-kid-chip="Kemar"]').click().catch(() => undefined);
  await snap(page, 'app-parent-id-card');
  await page.locator('[data-report-lost]').click();
  await page.getByLabel('Where was it lost? (optional)').fill('On the bus (DEMO)');
  await snap(page, 'app-report-lost-confirm');
  await page.locator('[data-confirm-lost]').click();
  await page.locator('[data-lost-receipt]').waitFor();
  await page.locator('[data-lost-receipt]').scrollIntoViewIfNeeded();
  await snap(page, 'app-report-lost-receipt');
  await ctx.close();
});

test('app: School setup sections, lost cards and reissue; Check an ID code', async ({ browser }) => {
  const { ctx, page } = await appAs(browser, 'demo.admin@demohigh.example');
  for (const s of ['uniform', 'booklist', 'topics', 'lost'] as const) {
    await appGo(page, `/school-setup?section=${s}`);
    await snap(page, `app-school-setup-${s}`);
  }
  await page.locator('[data-reissue]').first().click();
  await snap(page, 'app-lost-cards-reissue-confirm');
  await page.locator('[data-confirm-reissue]').click();
  await page.getByText(/has a new school ID code/).waitFor();
  await snap(page, 'app-lost-cards-reissued');
  await appGo(page, '/check-id');
  const code = sql(`select code from public.student_id_codes where student_id = ${kemar}`);
  await page.getByRole('radio', { name: 'Gate' }).click();
  await page.getByLabel('School ID code').fill(code);
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await page.locator('[data-check-result]').waitFor();
  await snap(page, 'app-check-id-found');
  await ctx.close();
});

const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
const ROLE_LABEL = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ } as const;
async function previewAs(page: Page, role: keyof typeof ROLE_INDEX) {
  await page.clock.setFixedTime(new Date(SCHOOL_DAY));
  await page.goto(FILE);
  await page.evaluate(() => {
    const keep = Object.keys(localStorage).filter((k) => /^sc-v5[02]-/.test(k)).map((k) => [k, localStorage.getItem(k)!] as const);
    localStorage.clear(); sessionStorage.clear();
    for (const [k, v] of keep) localStorage.setItem(k, v);
  });
  await page.reload();
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: ROLE_LABEL[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Not Now' }).click({ timeout: 1500 }).catch(() => undefined);
}
const previewGo = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1200); };
const panel = (page: Page) => page.locator('#panel-body').last();

test('preview: the same screens', async ({ browser }) => {
  for (const scheme of ['light', 'dark'] as const) {
    const { ctx, page } = await context(browser, scheme);
    await previewAs(page, 'student');
    await previewGo(page, 'v22me');
    await page.locator('[data-v50-me] [data-tool="v50id"]').click();
    await snap(page, `preview-student-id-card-${scheme === 'light' ? 'day' : 'night'}`);
    await ctx.close();
  }
  const { ctx, page } = await context(browser);
  await previewAs(page, 'parent');
  await page.getByRole('button', { name: /Switch child, settings and more/ }).first().click();
  await page.locator('[data-sheet-row="idcard"]').click();
  await snap(page, 'preview-parent-id-card');
  await panel(page).locator('[data-report-lost]').click();
  await snap(page, 'preview-report-lost-confirm');
  await panel(page).locator('[data-lost-confirm]').getByRole('button', { name: 'Report lost' }).click();
  await snap(page, 'preview-report-lost-receipt');
  await previewAs(page, 'admin');
  await previewGo(page, 'v22more');
  await page.locator('[data-v52-more] [data-tool="v52setup"]').click();
  for (const s of ['uniform', 'booklist', 'topics', 'lost'] as const) {
    await panel(page).locator(`[data-v52-sec="${s}"]`).click();
    await snap(page, `preview-school-setup-${s}`);
  }
  await panel(page).locator('[data-v52-re]').first().click();
  await snap(page, 'preview-lost-cards-reissue-confirm');
  await panel(page).locator('[data-reissue-confirm]').getByRole('button', { name: 'Reissue ID code' }).click();
  await snap(page, 'preview-lost-cards-reissued');
  await ctx.close();
});
