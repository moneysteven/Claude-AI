// Checkpoint 4 (Sunday 27 December 2026): pictures of the real app's Live Map into docs/design/ck4/,
// 390 x 844 at device scale 2, Day and Night. Runs only with CK4_SHOTS=1 (otherwise skipped).
// Fake demo accounts and DEMO buses only. The vector tile host is not reachable from the build
// machine, so these pictures show the bundled offline map (the fallback).
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const ON = process.env.CK4_SHOTS === '1';
test.skip(!ON, 'pictures only when CK4_SHOTS=1');
const dir = path.resolve(import.meta.dirname, '../../docs/design/ck4');
const ROOT = path.resolve(import.meta.dirname, '../..');
const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const SUPABASE_BIN = process.env.SUPABASE_BIN ?? process.env.SUPABASE_CLI ?? 'supabase';
function placeBuses(at: number) {
  const [cmd, ...pre] = SUPABASE_BIN.trim().split(/\s+/);
  const s = JSON.parse(execFileSync(cmd!, [...pre, 'status', '-o', 'json'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).replace(/^[^{]*/, '')) as { API_URL: string; SERVICE_ROLE_KEY: string };
  execFileSync('node', [path.join(ROOT, 'scripts/demo-buses.mjs'), '--at', String(at)], { cwd: ROOT, env: { ...process.env, ...s }, stdio: 'ignore' });
}
const parentId = () => sql(`select id from auth.users where email = 'demo.parent@demohigh.example'`);
const reset = () => sql(`delete from public.bus_zones where user_id = '${parentId()}'; delete from public.bus_prefs where user_id = '${parentId()}';
  delete from public.bus_leave_alerts where user_id = '${parentId()}'`);

async function phone(browser: Browser, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, isMobile: true, hasTouch: true });
  await ctx.grantPermissions(['notifications']);
  await ctx.addInitScript(() => { (window as unknown as { __shKeepDrawing: boolean }).__shKeepDrawing = true; });
  return { ctx, page: await ctx.newPage() };
}

for (const scheme of ['light', 'dark'] as const) {
  const mode = scheme === 'light' ? 'day' : 'night';
  test(`ck4 shots › Live Map (${mode})`, async ({ browser }) => {
    test.setTimeout(300_000);
    mkdirSync(dir, { recursive: true });
    reset(); placeBuses(0.15);
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await page.goto('/bus');
    await expect(page.getByTestId('lm-bus-sheet')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${dir}/app-map-selected-bus-${mode}.png` });
    // Another bus selected (another family's route: no stops).
    await page.waitForFunction(() => !!(window as unknown as { __shMap?: object }).__shMap);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const m = (window as unknown as { __shMap: { jumpTo(o: object): void } }).__shMap; m.jumpTo({ zoom: 13, pitch: 0 }); });
    await page.waitForTimeout(500);
    // Bring the first unselected bus above the sheet (it may be under it).
    const ob = (await page.locator('.sh-lm-bus:not([data-selected])').first().boundingBox())!;
    await page.evaluate(([dx, dy]) => { const m = (window as unknown as { __shMap: { panBy(o: [number, number], a: object): void } }).__shMap; m.panBy([dx!, dy!], { duration: 0 }); }, [ob.x + ob.width / 2 - 195, ob.y + ob.height / 2 - 230]);
    await page.waitForTimeout(500);
    await page.locator('.sh-lm-bus:not([data-selected])').first().click();
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `${dir}/app-map-another-bus-${mode}.png` });
    // Back to the child's bus, then "Notify me".
    placeBuses(0);
    await page.reload();
    await expect(page.getByTestId('lm-bus-sheet')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(2500);
    await page.getByTestId('lm-notify').click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${dir}/app-notify-me-confirmation-${mode}.png` });
    placeBuses(0.15);
    await expect(page.getByTestId('lm-toast')).toBeVisible({ timeout: 25_000 });
    await page.screenshot({ path: `${dir}/app-bus-left-alert-${mode}.png` });
    // My Bus Zone with the slider, then the bus comes in.
    await page.getByRole('button', { name: 'My Bus Zone' }).click();
    await page.waitForTimeout(1500);
    const save = page.getByRole('button', { name: 'Save my zone' });
    const box = (await page.locator('[data-live-map] canvas').first().boundingBox())!;
    for (let i = 0; i < 5 && (await save.isDisabled()); i++) { await page.mouse.click(box.x + box.width / 2, box.y + 230 + i * 20); await page.waitForTimeout(400); }
    await page.getByLabel('Alert distance').fill('1');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/app-zone-slider-${mode}.png` });
    await save.click();
    const busId = sql(`select b.id from public.buses b join public.schools s on s.id = b.school_id where s.is_demo and b.name = 'Bus 1'`);
    placeBuses(0.75);
    const ahead = sql(`select lat || ',' || lng from public.bus_positions where bus_id = '${busId}'`);
    placeBuses(0.1);
    sql(`update public.bus_zones set lat = ${ahead.split(',')[0]}, lng = ${ahead.split(',')[1]}, inside = false, bus_id = '${busId}' where user_id = '${parentId()}'`);
    await page.reload();
    await expect(page.getByTestId('lm-bus-sheet')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1500);
    placeBuses(0.75);
    await expect(page.getByTestId('lm-toast')).toContainText('just entered your zone', { timeout: 25_000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${dir}/app-zone-entered-alert-${mode}.png` });
    // Settings: the switch off; Home without the bus row; the Map without buses.
    await page.goto('/settings');
    const sw = page.getByTestId('bus-switch').getByRole('switch');
    await sw.scrollIntoViewIfNeeded();
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/app-settings-bus-switch-off-${mode}.png` });
    await page.goto('/today');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${dir}/app-home-without-bus-row-${mode}.png` });
    await page.goto('/settings');
    await page.getByTestId('bus-switch').getByRole('switch').click();
    await ctx.close();
    reset();
  });

  test(`ck4 shots › Who are you, no Bus Driver (${mode})`, async ({ browser }) => {
    const { ctx, page } = await phone(browser, scheme);
    await page.goto('/sign-in');
    const who = page.getByRole('heading', { name: 'Who are you?' });
    if (!(await who.isVisible().catch(() => false))) await page.getByRole('button', { name: 'Change role' }).click();
    await expect(who).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/app-who-are-you-no-driver-${mode}.png` });
    await ctx.close();
  });
}
