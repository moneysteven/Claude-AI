// Checkpoint 4 of the owner's final locked design prompt (Sunday 27 December
// 2026): the Live Map, My Bus Zone, "Notify me", the Settings bus switch and
// the Bus Driver role removed. Runs against the local Supabase with the demo
// school loaded; the demo buses are put on their real route lines by the
// demo-only feeder (scripts/demo-buses.mjs), as in a demo.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail, signInAsStudent } from './helpers';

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
  await expect(page.getByTestId('lm-bus-sheet')).toBeVisible({ timeout: 15_000 });
}

test.describe('Checkpoint 4: the Live Map', () => {
  test.beforeEach(() => {
    sql(`delete from public.bus_zones where user_id = '${parentId()}'; delete from public.bus_prefs where user_id = '${parentId()}';
         delete from public.bus_leave_alerts where user_id = '${parentId()}'`);
    placeBuses(0.3);
  });

  test('a parent sees their own school\'s buses, their child\'s bus selected, and no names', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await signInWithEmail(page, PARENT);
    await getThrough(page);
    await openMap(page);
    await expect(page.getByTestId('lm-pill')).toContainText(/Bus \d · Live/);
    await expect(page.getByTestId('lm-parish')).toHaveText('St Andrew');
    const sheet = page.getByTestId('lm-bus-sheet');
    await expect(sheet.locator('.sh-lm-hero')).toHaveText('3:15 PM');
    await expect(sheet).toContainText('School dismissal ·');
    await expect(sheet).toContainText(/min ride home/);
    await expect(page.getByTestId('lm-notify')).toContainText(/Notify me when Bus \d leaves/);
    // The map draws (WebGL), with the selected bus, the other buses as grey markers and the school pin.
    await expect(page.locator('.maplibregl-canvas')).toBeVisible();
    await expect(page.locator('.sh-lm-bus')).toHaveCount(3);
    await expect(page.locator('.sh-lm-bus[data-selected]')).toHaveCount(1);
    await expect(page.locator('.sh-lm-school')).toHaveCount(1);
    await expect(page.locator('.sh-lm-school')).toContainText('Demo High School');
    // Privacy: no child's name anywhere on the map screen.
    const kids = sql(`select string_agg(first_name, '|') from public.students s join public.schools sc on sc.id = s.school_id where sc.is_demo`).split('|');
    const text = await page.locator('[data-live-map]').innerText();
    for (const k of kids) expect(text).not.toMatch(new RegExp(`\\b${k}\\b`));
    // Credits.
    await expect(page.getByTestId('lm-credits')).toContainText('Roads © OpenStreetMap');
    await expect(page.getByTestId('lm-credits')).toContainText('Borders: geoBoundaries (CC BY 4.0)');
    await expect(page.getByTestId('lm-credits')).toContainText('Ministry of Education school list');
    expect(errors).toEqual([]);
    await page.screenshot({ path: '/tmp/claude-0/s/563647900979/scratchpad/ck4/app-map.png' });
  });

  test('tapping another bus selects it: emerald, ripple, its route and its own sheet', async ({ page }) => {
    await asParent(page);
    await openMap(page);
    const first = await page.getByTestId('lm-bus-sheet').getAttribute('data-bus');
    // Zoom out so every bus of the school is on screen, then tap one that is not selected.
    await page.waitForFunction(() => !!(window as unknown as { __shMap?: object }).__shMap);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const m = (window as unknown as { __shMap: { jumpTo(o: object): void } }).__shMap; m.jumpTo({ zoom: 13, pitch: 0 }); });
    await page.waitForTimeout(500);
    // Bring the first unselected bus above the sheet (it may be under it).
    const ob = (await page.locator('.sh-lm-bus:not([data-selected])').first().boundingBox())!;
    await page.evaluate(([dx, dy]) => { const m = (window as unknown as { __shMap: { panBy(o: [number, number], a: object): void } }).__shMap; m.panBy([dx!, dy!], { duration: 0 }); }, [ob.x + ob.width / 2 - 195, ob.y + ob.height / 2 - 230]);
    await page.waitForTimeout(500);
    const other = page.locator('.sh-lm-bus:not([data-selected])').first();
    const label = (await other.locator('.sh-lm-label').innerText()).trim();
    await other.click();
    await expect(page.getByTestId('lm-bus-sheet')).toHaveAttribute('data-bus', label);
    expect(label).not.toBe(first);
    await expect(page.locator('.sh-lm-bus[data-selected] .sh-lm-label')).toHaveText(label);
    await expect(page.locator('.sh-lm-bus[data-selected] .sh-lm-ripple')).toHaveCount(2);
    await expect(page.getByTestId('lm-pill')).toContainText(label);
    // Another family's route: its stops stay private.
    await expect(page.getByTestId('lm-bus-sheet')).toContainText('Stops are shown only to the families on this route.');
    await expect(page.getByTestId('lm-notify')).toContainText(`Notify me when ${label} leaves`);
  });

  test('Notify me: stored for this family, then an alert when the bus drives away from school', async ({ page, context }) => {
    await context.grantPermissions(['notifications']);
    placeBuses(0);
    await asParent(page);
    await openMap(page);
    const bus = (await page.getByTestId('lm-bus-sheet').getAttribute('data-bus'))!;
    await page.getByTestId('lm-notify').click();
    await expect(page.getByTestId('lm-notify')).toHaveText(`We will tell you when ${bus} leaves`);
    expect(sql(`select count(*) from public.bus_leave_alerts where user_id = '${parentId()}' and fired_at is null`)).toBe('1');
    placeBuses(0.15);
    await expect(page.getByTestId('lm-toast')).toContainText(`${bus} has left Demo High School`, { timeout: 25_000 });
    expect(sql(`select count(*) from public.notifications where user_id = '${parentId()}' and kind = 'bus_left' and created_at > now() - interval '2 minutes'`)).not.toBe('0');
  });

  test('My Bus Zone: drop a pin, pick 1 km on the slider, then an alert when the bus comes in', async ({ page }) => {
    placeBuses(0.75);
    const busId = sql(`select b.id from public.buses b join public.schools s on s.id = b.school_id where s.is_demo and b.name = 'Bus 1'`);
    const ahead = sql(`select lat || ',' || lng from public.bus_positions where bus_id = '${busId}'`).split(',').map(Number);
    placeBuses(0.1);
    await asParent(page);
    await openMap(page);
    await page.getByRole('button', { name: 'My Bus Zone' }).click();
    await expect(page.getByTestId('lm-zone')).toContainText('Only you can see this pin.');
    // Tap the map (above the sheet) to drop the pin; the camera may still be gliding, so tap until it lands.
    const save = page.getByRole('button', { name: 'Save my zone' });
    const box = (await page.locator('[data-live-map] canvas').first().boundingBox())!;
    for (let i = 0; i < 5 && (await save.isDisabled()); i++) {
      await page.mouse.click(box.x + box.width / 2, box.y + 230 + i * 20);
      await page.waitForTimeout(400);
    }
    const slider = page.getByLabel('Alert distance');
    await slider.fill('1');
    await expect(page.getByTestId('lm-zone')).toContainText('Alert me when the bus is within 1 km');
    await page.getByRole('button', { name: 'Save my zone' }).click();
    await expect(page.getByTestId('lm-toast')).toContainText('Zone saved');
    expect(sql(`select radius_m from public.bus_zones where user_id = '${parentId()}'`)).toBe('1000');
    // Put the saved pin where Bus 1 will be, then move Bus 1 there.
    sql(`update public.bus_zones set lat = ${ahead[0]}, lng = ${ahead[1]}, inside = false, bus_id = '${busId}' where user_id = '${parentId()}'`);
    await page.reload();
    await expect(page.getByTestId('lm-bus-sheet')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1500);
    placeBuses(0.75);
    await expect(page.getByTestId('lm-toast')).toHaveText(/Bus 1 just entered your zone\. Time to head out\./, { timeout: 25_000 });
    expect(sql(`select count(*) from public.notifications where user_id = '${parentId()}' and kind = 'bus_zone' and created_at > now() - interval '2 minutes'`)).not.toBe('0');
    // Only this account can read the zone.
    const others = sql(`select count(*) from public.bus_zones where user_id <> '${parentId()}'`);
    expect(others).toBe('0');
  });

  test('Settings switch off: no bus row on Home, no buses on the Map; on again restores them', async ({ page }) => {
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
    await page.goto('/bus');
    await expect(page.locator('[data-live-map]')).toContainText('School Bus Tracking is off');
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

  test('Reduce Motion: no ripples or breathing, the bus still shows where it is', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('scholarhelm-display', JSON.stringify({ reduceMotion: true })));
    await asParent(page);
    await openMap(page);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
    await expect(page.locator('.sh-lm-bus[data-selected] .sh-lm-ripple').first()).toBeHidden();
    const anim = await page.locator('.sh-lm-sheet').evaluate((e) => getComputedStyle(e).transitionDuration);
    expect(anim).toMatch(/^0s/);
    await expect(page.locator('.sh-lm-bus[data-selected]')).toBeVisible();
  });

  test('staff see their own school\'s buses, without family alerts', async ({ page }) => {
    await signInWithEmail(page, 'demo.teacher@demohigh.example');
    await getThrough(page);
    await openMap(page);
    await expect(page.locator('.sh-lm-bus')).toHaveCount(3);
    await expect(page.getByTestId('lm-notify')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'My Bus Zone' })).toHaveCount(0);
  });

  test('a student with a bus sees the map', async ({ page }) => {
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await openMap(page);
    await expect(page.locator('.sh-lm-bus')).toHaveCount(3);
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
