// Checkpoint 4 of the owner's final locked design prompt (Sunday 27 December
// 2026): the Live Map, My Bus Zone, "Notify me", the Settings bus switch and
// the Bus Driver role removed. Runs against the local Supabase with the demo
// school loaded; the demo buses are put on their real route lines by the
// demo-only feeder (scripts/demo-buses.mjs), as in a demo.
//
// Owner, 28 December 2026: "NO fake moving buses and NO fake bus routes for
// now ... leave live bus markers hidden on the map until real hardware GPS
// trackers are connected later." The Map tab now shows the real map with the
// person's own school only (e2e/map-real.spec.ts). The tests below that
// looked at bus markers, the bus sheet, "Notify me" and My Bus Zone on the
// map were changed: the database side, which is kept, is still tested through
// the same server calls the map made, and the map is checked to show no buses.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail, DEMO_STUDENT } from './helpers';

const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const ROOT = path.resolve(import.meta.dirname, '../..');
const SUPABASE_BIN = process.env.SUPABASE_BIN ?? process.env.SUPABASE_CLI ?? 'supabase';

/** The local Supabase's address and service key, read once from `supabase status` (local only, never stored). */
let keys: { API_URL: string; SERVICE_ROLE_KEY: string } | null = null;
function localKeys() {
  if (keys) return keys;
  const [cmd, ...pre] = SUPABASE_BIN.trim().split(/\s+/);
  const out = execFileSync(cmd!, [...pre, 'status', '-o', 'json'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  keys = JSON.parse(out.slice(out.indexOf('{'))) as { API_URL: string; SERVICE_ROLE_KEY: string };
  return keys;
}
/** Put the demo buses a share of the way along their afternoon lines (DEMO feeder). */
function placeBuses(at: number) {
  const k = localKeys();
  execFileSync('node', [path.join(ROOT, 'scripts/demo-buses.mjs'), '--at', String(at)],
    { cwd: ROOT, env: { ...process.env, API_URL: k.API_URL, SERVICE_ROLE_KEY: k.SERVICE_ROLE_KEY }, stdio: 'inherit' });
}
const PARENT = 'demo.parent@demohigh.example';
const parentId = () => sql(`select id from auth.users where email = '${PARENT}'`);

async function asParent(page: Page) {
  await signInWithEmail(page, PARENT);
  await getThrough(page);
}

async function openMap(page: Page) {
  await page.goto('/bus');
  await expect(page.locator('[data-live-map]')).toBeVisible();
  await expect(page.locator('.sh-lm-school')).toHaveCount(1, { timeout: 15_000 });
}

/** Calls a database function as the signed-in person (the same call the bus map made). */
async function rpc(page: Page, fn: string, args: Record<string, unknown>) {
  const env = readFileSync(path.join(import.meta.dirname, '../.env.local'), 'utf8');
  const api = /VITE_SUPABASE_URL=(\S+)/.exec(env)?.[1] ?? 'http://127.0.0.1:54321';
  const key = /VITE_SUPABASE_PUBLISHABLE_KEY=(\S+)/.exec(env)?.[1] ?? '';
  return page.evaluate(async ({ api, key, fn, args }) => {
    const raw = localStorage.getItem('scholarhelm-auth') ?? sessionStorage.getItem('scholarhelm-auth') ?? '{}';
    const token = (JSON.parse(raw) as { access_token?: string }).access_token;
    const r = await fetch(`${api}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, apikey: key, 'content-type': 'application/json' }, body: JSON.stringify(args) });
    return { status: r.status, body: await r.text() };
  }, { api, key, fn, args });
}

test.describe('Checkpoint 4: the Live Map', () => {
  test.beforeEach(() => {
    sql(`delete from public.bus_zones where user_id = '${parentId()}'; delete from public.bus_prefs where user_id = '${parentId()}';
         delete from public.bus_leave_alerts where user_id = '${parentId()}'`);
    placeBuses(0.3);
  });

  test('a parent sees the map with their own school and no buses, routes or names', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await signInWithEmail(page, PARENT);
    await getThrough(page);
    await openMap(page);
    await expect(page.getByTestId('lm-pill')).toHaveText('Demo High School');
    await expect(page.getByTestId('lm-parish')).toHaveText('St Andrew');
    // The map draws (WebGL) with the school pin, and no bus, route, stop or zone (owner, 28 December 2026).
    await expect(page.locator('.maplibregl-canvas')).toBeVisible();
    await expect(page.locator('.sh-lm-school')).toContainText('Demo High School');
    await expect(page.locator('.sh-lm-bus, .sh-lm-stop, .sh-lm-zonepin')).toHaveCount(0);
    await expect(page.getByTestId('lm-bus-sheet')).toHaveCount(0);
    await expect(page.getByTestId('lm-notify')).toHaveCount(0);
    // Privacy: no child's name anywhere on the map screen.
    const kids = sql(`select string_agg(first_name, '|') from public.students s join public.schools sc on sc.id = s.school_id where sc.is_demo`).split('|');
    const text = await page.locator('[data-live-map]').innerText();
    for (const k of kids) expect(text).not.toMatch(new RegExp(`\\b${k}\\b`));
    // Credits.
    await expect(page.getByTestId('lm-credits')).toContainText('OpenStreetMap');
    await expect(page.getByTestId('lm-credits')).toContainText('Borders: geoBoundaries (CC BY 4.0)');
    await expect(page.getByTestId('lm-credits')).toContainText('Ministry of Education school list');
    expect(errors).toEqual([]);
  });

  // "Tapping another bus selects it" was removed: the owner took the buses off the Map tab (28 December 2026).
  test('Notify me (kept for later): stored for this family, then an alert when the bus drives away from school', async ({ page }) => {
    // The Map tab no longer has the button (no buses on the map until real trackers); the database
    // side is kept and checked through the same server call the button made.
    placeBuses(0);
    await asParent(page);
    const busId = sql(`select b.id from public.buses b join public.schools s on s.id = b.school_id where s.is_demo and b.name = 'Bus 1'`);
    const res = await rpc(page, 'request_bus_leave_alert', { p_bus_id: busId });
    expect(res.status).toBeLessThan(300);
    expect(sql(`select count(*) from public.bus_leave_alerts where user_id = '${parentId()}' and fired_at is null`)).toBe('1');
    placeBuses(0.15);
    await expect.poll(() => sql(`select count(*) from public.notifications where user_id = '${parentId()}' and kind = 'bus_left' and created_at > now() - interval '2 minutes'`), { timeout: 25_000 }).not.toBe('0');
  });

  test('My Bus Zone (kept for later): a saved zone gets an alert when the bus comes in', async ({ page }) => {
    // The Map tab no longer has the zone panel (no buses on the map until real trackers); the
    // database side is kept and checked through the same server call the panel made.
    placeBuses(0.75);
    const busId = sql(`select b.id from public.buses b join public.schools s on s.id = b.school_id where s.is_demo and b.name = 'Bus 1'`);
    const ahead = sql(`select lat || ',' || lng from public.bus_positions where bus_id = '${busId}'`).split(',').map(Number);
    placeBuses(0.1);
    await asParent(page);
    const res = await rpc(page, 'set_my_bus_zone', { p_lat: ahead[0], p_lng: ahead[1], p_radius_m: 1000, p_bus_id: busId });
    expect(res.status).toBeLessThan(300);
    expect(sql(`select radius_m from public.bus_zones where user_id = '${parentId()}'`)).toBe('1000');
    // A new zone starts as "not known yet"; one report with the bus outside it, then it drives in.
    placeBuses(0.1);
    expect(sql(`select inside from public.bus_zones where user_id = '${parentId()}'`)).toBe('f');
    placeBuses(0.75);
    await expect.poll(() => sql(`select count(*) from public.notifications where user_id = '${parentId()}' and kind = 'bus_zone' and created_at > now() - interval '2 minutes'`), { timeout: 25_000 }).not.toBe('0');
    // Only this account can read the zone.
    const others = sql(`select count(*) from public.bus_zones where user_id <> '${parentId()}'`);
    expect(others).toBe('0');
  });

  test('Settings switch off: no bus row on Home, and Bus tracking on the Map says it is off', async ({ page }) => {
    await asParent(page);
    await page.goto('/settings');
    const sw = page.getByTestId('bus-switch').getByRole('switch', { name: 'School Bus Tracking & Zone Alerts' });
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await expect.poll(() => sql(`select tracking_on from public.bus_prefs where user_id = '${parentId()}'`)).toBe('f');
    await page.goto('/today');
    await expect(page.locator('[data-shell] #page-title')).toBeAttached();
    await expect(page.locator('[data-bus-strip]')).toHaveCount(0);
    await openMap(page);
    await page.getByRole('button', { name: 'Bus tracking' }).click();
    await expect(page.getByTestId('lm-bus-empty')).toContainText('School Bus Tracking is off');
    await expect(page.locator('.sh-lm-bus')).toHaveCount(0);
    await page.goto('/settings');
    await page.getByTestId('bus-switch').getByRole('switch').click();
    await expect.poll(() => sql(`select tracking_on from public.bus_prefs where user_id = '${parentId()}'`)).toBe('t');
  });

  test('no other school\'s buses: the server refuses them and the table hides them', async ({ page }) => {
    // A second (fake, demo) school with its own bus and position, for this test only.
    sql(`insert into public.schools (id, name, short_code, parish, school_type, is_demo, grade_from, grade_to) values ('00000000-0000-4000-8000-00000000c4a1', 'CK4 Other Demo School', 'CKO', 'st_ann', 'secondary', true, 7, 13) on conflict do nothing;
         insert into public.buses (id, school_id, name) values ('00000000-0000-4000-8000-00000000c4b1', '00000000-0000-4000-8000-00000000c4a1', 'Bus 77') on conflict do nothing;
         insert into public.bus_positions (bus_id, school_id, lat, lng, source, updated_at) values ('00000000-0000-4000-8000-00000000c4b1', '00000000-0000-4000-8000-00000000c4a1', 18.4, -77.2, 'demo', now()) on conflict (bus_id) do update set updated_at = now()`);
    try {
      await asParent(page);
      await openMap(page);
      await expect(page.locator('.sh-lm-bus .sh-lm-label', { hasText: 'Bus 77' })).toHaveCount(0);
      const env = readFileSync(path.join(import.meta.dirname, '../.env.local'), 'utf8');
      const api = /VITE_SUPABASE_URL=(\S+)/.exec(env)?.[1] ?? 'http://127.0.0.1:54321';
      const key = /VITE_SUPABASE_PUBLISHABLE_KEY=(\S+)/.exec(env)?.[1] ?? '';
      const res = await page.evaluate(async ({ api, key }) => {
        const raw = localStorage.getItem('scholarhelm-auth') ?? sessionStorage.getItem('scholarhelm-auth') ?? '{}';
        const token = (JSON.parse(raw) as { access_token?: string }).access_token;
        const h = { Authorization: `Bearer ${token}`, apikey: key, 'content-type': 'application/json' };
        const a = await fetch(`${api}/rest/v1/rpc/school_buses`, { method: 'POST', headers: h, body: JSON.stringify({ p_school: '00000000-0000-4000-8000-00000000c4a1' }) });
        const b = await fetch(`${api}/rest/v1/bus_positions?select=bus_id,school_id`, { headers: h });
        return { a: a.status, rows: (await b.json()) as { school_id: string }[] };
      }, { api, key });
      expect(res.a).toBe(403);
      expect(res.rows.some((r) => r.school_id === '00000000-0000-4000-8000-00000000c4a1')).toBe(false);
      expect(res.rows.length).toBeGreaterThan(0);
    } finally {
      sql(`delete from public.bus_positions where school_id = '00000000-0000-4000-8000-00000000c4a1';
           delete from public.buses where school_id = '00000000-0000-4000-8000-00000000c4a1';
           delete from public.schools where id = '00000000-0000-4000-8000-00000000c4a1'`);
    }
  });

  test('Reduce Motion: Recentre jumps straight back to the school (no glide)', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('scholarhelm-display', JSON.stringify({ reduceMotion: true })));
    await asParent(page);
    await openMap(page);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
    await page.waitForFunction(() => !!(window as unknown as { __shMap?: object }).__shMap);
    await page.evaluate(() => (window as unknown as { __shMap: { jumpTo(o: object): void } }).__shMap.jumpTo({ center: [-77.9, 18.4], zoom: 10, bearing: 30 }));
    await page.getByRole('button', { name: 'Recentre on my school' }).click();
    const cam = await page.evaluate(() => { const m = (window as unknown as { __shMap: { isMoving(): boolean; getZoom(): number; getBearing(): number } }).__shMap; return { moving: m.isMoving(), zoom: m.getZoom(), bearing: m.getBearing() }; });
    expect(cam.moving).toBe(false);
    expect(cam.zoom).toBeCloseTo(15.5, 1);
    expect(cam.bearing).toBe(0);
  });

  test('staff see their own school on the map, no buses and no family alerts', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await openMap(page);
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo High School');
    await expect(page.locator('.sh-lm-bus')).toHaveCount(0);
    await expect(page.getByTestId('lm-notify')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'My Bus Zone' })).toHaveCount(0);
  });

  test('a student with a bus sees the map with their own school, no buses', async ({ page }) => {
    await signInWithEmail(page, DEMO_STUDENT);
    await getThrough(page);
    await openMap(page);
    await expect(page.locator('.sh-lm-school .sh-lm-label')).toHaveText('Demo High School');
    await expect(page.locator('.sh-lm-bus')).toHaveCount(0);
  });

  test('the Bus Driver role is gone from "Who are you?"', async ({ page }) => {
    await page.goto('/sign-in');
    const who = page.getByRole('heading', { name: 'Who are you?' });
    if (!(await who.isVisible().catch(() => false))) await page.getByRole('button', { name: 'Change role' }).click();
    await expect(who).toBeVisible();
    const cards = await page.locator('[data-role-card]').allInnerTexts();
    expect(cards.join(' ')).not.toMatch(/driver/i);
    expect(cards.length).toBe(4);
  });
});
