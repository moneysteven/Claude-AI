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
  // Owner, 28 December 2026: "NO fake moving buses and NO fake bus routes for now". The Live Map bus
  // pictures (selected bus, another bus, Notify me, bus left, zone slider, zone entered) were removed
  // with the buses on the Map tab; the Map tab's own pictures are in e2e/map-real-shots.spec.ts. The
  // Settings switch and Home pictures stay (those screens did not change).
  test(`ck4 shots › Settings bus switch and Home (${mode})`, async ({ browser }) => {
    test.setTimeout(300_000);
    mkdirSync(dir, { recursive: true });
    reset(); placeBuses(0.15);
    const { ctx, page } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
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
