// Bus admin (28 December 2026): pictures of the real app into docs/design/bus-admin/,
// 390 x 844 at device scale 2, Day and Night. Runs only with BUS_ADMIN_SHOTS=1 (otherwise skipped).
// Fake demo accounts and demo data only; the tracker added for the picture is removed again.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const ON = process.env.BUS_ADMIN_SHOTS === '1';
test.skip(!ON, 'pictures only when BUS_ADMIN_SHOTS=1');
const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const dir = path.resolve(import.meta.dirname, '../../docs/design/bus-admin');
const PICTURE_BUS = 'Bus 4 (DEMO)';
const cleanUp = () => sql(`delete from public.bus_trackers where bus_id in (select id from public.buses where name = '${PICTURE_BUS}');
  delete from public.buses where name = '${PICTURE_BUS}';
  delete from public.rate_limit_counters where bucket in ('remember_phone', 'fn_remember_this_phone', 'fn_use_remembered_phone')
    and subject = (select id::text from auth.users where email = 'demo.admin@demohigh.example');`);
test.describe.configure({ mode: 'serial' });
test.beforeAll(cleanUp);
test.afterAll(cleanUp);

async function phone(browser: Browser, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, isMobile: true, hasTouch: true });
  return { ctx, page: await ctx.newPage() };
}

for (const scheme of ['light', 'dark'] as const) {
  const mode = scheme === 'light' ? 'day' : 'night';

  test(`bus admin shots (${mode})`, async ({ browser }) => {
    test.setTimeout(240_000);
    mkdirSync(dir, { recursive: true });
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.admin@demohigh.example');
    await getThrough(page);

    await page.goto('/buses');
    await expect(page.locator('[data-bus-row="Bus 1"]')).toBeVisible();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${dir}/app-bus-list-${mode}.png` });

    // A new bus with a tracker, to show the one-time secret.
    await page.locator('[data-add-bus]').click();
    await page.getByLabel('Bus name or number').fill(PICTURE_BUS);
    await page.locator('[data-save-bus]').click();
    await page.locator('[data-add-tracker]').click();
    await page.locator('[data-tracker-label] input, input[data-tracker-label]').first().fill('Dashboard unit (DEMO)');
    await page.locator('[data-confirm-add-tracker]').click();
    await expect(page.locator('[data-one-time-secret]')).toBeVisible();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-add-tracker-secret-${mode}.png` });
    await page.locator('[data-secret-saved]').click();
    cleanUp();

    await page.goto('/buses');
    await page.locator('[data-bus-row="Bus 1"]').click();
    await page.getByRole('link', { name: /Route 1 \(afternoon\)/ }).click();
    await expect(page.locator('[data-pick-map][data-ready]')).toBeVisible({ timeout: 30_000 });
    await page.locator('[data-pick-map]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${dir}/app-route-editor-${mode}.png` });

    await page.goto('/bus-settings');
    await expect(page.locator('[data-route-checks]')).toBeVisible();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${dir}/app-bus-settings-${mode}.png` });
    await ctx.close();
  });
}
