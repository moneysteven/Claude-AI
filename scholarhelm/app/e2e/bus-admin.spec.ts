// Bus settings and the school admin's buses, GPS trackers and routes (owner's
// answers 2, 3 and 4, Monday 28 December 2026). Runs against the local
// Supabase with the demo school loaded. A real report is sent to the local
// bus-tracker function with the secret shown on screen, as an installer
// would. Everything a test adds is removed again (demo data, local only).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const DB = process.env.DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const sql = (q: string) => execFileSync('psql', [DB, '-qAtc', q], { encoding: 'utf8' }).trim();
const API = process.env.SUPABASE_API_URL ?? 'http://127.0.0.1:54321';
const ADMIN = 'demo.admin@demohigh.example';
const TEACHER = 'demo.teacher@demohigh.example';
const PARENT = 'demo.parent@demohigh.example';
const TEST_BUS = 'Bus 77 (test)';

function cleanUp() {
  sql(`delete from public.bus_positions where bus_id in (select id from public.buses where name like 'Bus 77%');
       delete from public.route_stops where route_id in (select r.id from public.bus_routes r join public.buses b on b.id = r.bus_id where b.name like 'Bus 77%');
       delete from public.bus_routes where bus_id in (select id from public.buses where name like 'Bus 77%') or name = 'Test route (DEMO)';
       delete from public.bus_trackers where bus_id in (select id from public.buses where name like 'Bus 77%');
       delete from public.buses where name like 'Bus 77%';
       update public.school_settings set feature_bus = true, bus_live_minutes = 3
        where school_id in (select id from public.schools where is_demo);`);
  // Each admin sign-in here trusts its browser, which uses the admin's daily limit of 10 trusted
  // devices; put it back so later tests (phone.spec.ts) start as they would without these.
  sql(`delete from public.rate_limit_counters where bucket in ('remember_phone', 'fn_remember_this_phone', 'fn_use_remembered_phone')
         and subject = (select id::text from auth.users where email = '${ADMIN}')`);
}

async function asAdmin(page: Page) {
  await signInWithEmail(page, ADMIN);
  await getThrough(page);
}

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

test('admin: More has Buses and Bus settings; the list shows each bus with its tracker status', async ({ page }) => {
  test.setTimeout(180_000);
  await asAdmin(page);
  await page.goto('/more');
  await expect(page.getByRole('link', { name: /Live map/ })).toBeVisible();
  await page.getByRole('link', { name: /Buses, trackers and routes/ }).click();
  await expect(page.getByRole('heading', { name: 'Buses', level: 1 })).toBeVisible();
  for (const n of ['Bus 1', 'Bus 2', 'Bus 3']) await expect(page.locator(`[data-bus-row="${n}"]`)).toBeVisible();
  // Each row says Live, Last seen, No report yet, No tracker or Locked; never a child's name.
  for (const n of ['Bus 1', 'Bus 2', 'Bus 3']) {
    await expect(page.locator(`[data-bus-row="${n}"] [data-bus-status]`)).toHaveText(/Live|Last seen|no report yet|No tracker|Locked/);
  }
  await expect(page.locator('[data-bus-admin]')).not.toContainText(/Kemar|Demofamily/);
  await page.locator('[data-bus-row="Bus 1"]').click();
  await expect(page.locator('[data-bus-detail="Bus 1"] [data-tracker]')).toBeVisible();
  await expect(page.locator('[data-tracker-address]').first()).toContainText('/functions/v1/bus-tracker');
});

test('admin: add a bus, add its tracker (secret shown once), a real report makes it Live, replace, remove, retire', async ({ page, request }) => {
  test.setTimeout(240_000);
  await asAdmin(page);
  await page.goto('/buses');
  await page.locator('[data-add-bus]').click();
  await page.getByLabel('Bus name or number').fill(TEST_BUS);
  await page.getByLabel('Plate number (optional)').fill('demo 77');
  await page.locator('[data-save-bus]').click();
  await expect(page.locator(`[data-bus-detail="${TEST_BUS}"]`)).toBeVisible();
  await expect(page.locator('[data-bus-status]').first()).toHaveText('No tracker');

  await page.locator('[data-add-tracker]').click();
  await page.locator('[data-tracker-label] input, input[data-tracker-label]').first().fill('Front dashboard unit (DEMO)');
  await page.locator('[data-confirm-add-tracker]').click();
  const sheet = page.locator('[data-one-time-secret]');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("You won't see this secret again");
  const id = (await sheet.locator('[data-tracker-id]').innerText()).trim();
  const secret = (await sheet.locator('[data-tracker-secret]').innerText()).trim();
  expect(secret).toMatch(/^[0-9a-f]{64}$/);
  await expect(sheet.locator('[data-setup-card]')).toContainText('Authorization: Tracker <secret>');
  await page.locator('[data-secret-saved]').click();
  await expect(page.locator('[data-one-time-secret]')).toBeHidden();
  // The secret is gone from the screen and only its hash is in the database.
  await expect(page.locator('body')).not.toContainText(secret);
  expect(sql(`select count(*) from public.bus_trackers where id = '${id}' and secret_hash = extensions.digest('${secret}', 'sha256')`)).toBe('1');

  // A brand-neutral report, as a tracker would send it: form fields, knots, and a wrong bus_id that is ignored.
  const otherBus = sql(`select id from public.buses where name = 'Bus 1' and school_id = (select id from public.schools where is_demo and name = 'Demo High School')`);
  const res = await request.post(`${API}/functions/v1/bus-tracker`, {
    headers: { Authorization: `Tracker ${secret}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    data: `id=${id}&latitude=18.0150&longitude=-76.7960&course=90&speed=10&speed_unit=knots&bus_id=${otherBus}`,
  });
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ ok: true, stored: true, bus_id_ignored: true });
  expect(sql(`select speed from public.bus_positions p join public.buses b on b.id = p.bus_id where b.name = '${TEST_BUS}'`)).toBe('18.5');
  await page.reload();
  await expect(page.locator('[data-bus-status]').first()).toHaveText('Live');

  // Replace secret: the same ID, a new secret shown once; the old one stops.
  await page.locator('[data-replace-secret]').click();
  await page.locator('[data-confirm-replace]').click();
  await expect(page.locator('[data-one-time-secret]')).toBeVisible();
  const secret2 = (await page.locator('[data-tracker-secret]').innerText()).trim();
  expect(secret2).not.toBe(secret);
  await expect(page.locator('[data-tracker-id]')).toHaveText(id);
  await page.locator('[data-secret-saved]').click();
  await page.waitForTimeout(3100); // one report every 3 seconds per tracker
  const old = await request.post(`${API}/functions/v1/bus-tracker`, {
    headers: { Authorization: `Tracker ${secret}`, 'Content-Type': 'application/json' },
    data: { tracker_id: id, lat: 18.0151, lng: -76.7961 },
  });
  expect(old.status()).toBe(401);

  // Remove tracker, with a confirmation sheet.
  await page.locator('[data-remove-tracker]').click();
  await expect(page.getByRole('dialog')).toContainText('stops showing on the Map at once');
  await page.locator('[data-confirm-remove]').click();
  await expect(page.locator('[data-tracker-none]')).toBeVisible();
  await expect(page.locator('[data-bus-status]').first()).toHaveText('No tracker');
  expect(Number(sql(`select count(*) from public.audit_log where table_name = 'bus_trackers' and row_id = '${id}'`))).toBeGreaterThanOrEqual(3);

  // Retire the bus.
  await page.locator('[data-retire-bus]').click();
  await page.locator('[data-confirm-retire]').click();
  await expect(page).toHaveURL(/\/buses$/);
  await expect(page.locator(`[data-retired-bus="${TEST_BUS}"]`)).toBeVisible();
});

test('admin: Unlock a tracker locked after 10 wrong secrets', async ({ page, request }) => {
  test.setTimeout(180_000);
  const tracker = sql(`select t.id from public.bus_trackers t join public.buses b on b.id = t.bus_id
                        where b.name = 'Bus 2' and t.revoked_at is null and b.school_id = (select id from public.schools where is_demo and name = 'Demo High School')`);
  for (let i = 0; i < 10; i++) {
    await request.post(`${API}/functions/v1/bus-tracker`, {
      headers: { Authorization: `Tracker ${'0'.repeat(64)}`, 'Content-Type': 'application/json' }, data: { tracker_id: tracker, lat: 18.01, lng: -76.79 },
    });
  }
  await asAdmin(page);
  await page.goto('/buses');
  await expect(page.locator('[data-bus-row="Bus 2"] [data-bus-status]')).toHaveText('Locked');
  await page.locator('[data-bus-row="Bus 2"]').click();
  await page.locator('[data-unlock-tracker]').click();
  await expect(page.getByText('Unlocked. The tracker can report again.')).toBeVisible();
  await expect(page.locator('[data-bus-status]').first()).not.toHaveText('Locked');
  sql(`delete from public.rate_limit_counters where bucket = 'bus_tracker_bad'`);
});

test('admin: a route with stops placed on the map, a road line and times', async ({ page }) => {
  test.setTimeout(240_000);
  await asAdmin(page);
  await page.goto('/buses');
  await page.locator('[data-bus-row="Bus 3"]').click();
  await page.locator('[data-add-route]').click();
  await expect(page.locator('[data-route-editor]')).toBeVisible();
  await page.getByLabel('Route name').fill('Test route (DEMO)');
  await page.getByRole('button', { name: 'Home from school' }).click();
  await page.locator('[data-route-departs]').fill('15:15');
  await page.locator('[data-route-arrives]').fill('16:00');
  await expect(page.locator('[data-pick-map][data-ready]')).toBeVisible({ timeout: 30_000 });
  // The map is put in the middle of the screen, clear of the dock, then tapped where a person would.
  await page.locator('[data-pick-map]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const box = (await page.locator('[data-pick-map] canvas').first().boundingBox())!;
  const map = { click: ({ position }: { position: { x: number; y: number } }) => page.mouse.click(box.x + position.x, box.y + position.y) };
  // Two stops by tapping the map, one with Pin here.
  await map.click({ position: { x: box.width * 0.5, y: box.height * 0.5 } });
  await map.click({ position: { x: box.width * 0.7, y: box.height * 0.3 } });
  await page.locator('[data-pin-here]').click();
  await expect(page.locator('[data-stop-row]')).toHaveCount(3);
  await expect(page.locator('[data-stop-pin]')).toHaveCount(3);
  await page.getByLabel('Stop 2 name').fill('Demo Plaza (DEMO)');
  await page.locator('[data-remove-stop="3"]').click();
  await expect(page.locator('[data-stop-row]')).toHaveCount(2);
  // The road line: two taps; the school end is added on saving.
  await page.locator('[data-mode-path]').click();
  await page.locator('[data-pick-map]').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await map.click({ position: { x: box.width * 0.55, y: box.height * 0.45 } });
  await map.click({ position: { x: box.width * 0.68, y: box.height * 0.32 } });
  await expect(page.locator('[data-path-count="2"]')).toBeVisible();
  await page.locator('[data-save-route]').click();
  await expect(page.getByText('Route saved.')).toBeVisible();
  await expect(page).toHaveURL(/\/buses\/[0-9a-f-]+\/routes\/[0-9a-f-]+$/);
  expect(sql(`select string_agg(s.name, ' > ' order by s.seq) from public.route_stops s join public.bus_routes r on r.id = s.route_id where r.name = 'Test route (DEMO)'`))
    .toBe('Stop 1 > Demo Plaza (DEMO)');
  expect(Number(sql(`select jsonb_array_length(path) from public.bus_routes where name = 'Test route (DEMO)'`))).toBe(3);
  expect(sql(`select run_starts || '-' || run_ends from public.bus_routes where name = 'Test route (DEMO)'`)).toBe('15:15:00-16:00:00');
  await expect(page.locator('[data-route-ready], [data-route-problems]')).toBeVisible();
  // Retire it.
  await page.locator('[data-retire-route]').click();
  await page.locator('[data-confirm-retire-route]').click();
  await expect(page).toHaveURL(/\/buses\/[0-9a-f-]+$/);
});

test('Bus settings: the admin changes Live minutes and the school switch; families land on their own switch', async ({ page }) => {
  test.setTimeout(240_000);
  await asAdmin(page);
  await page.goto('/bus-settings');
  await expect(page.getByRole('heading', { name: 'Bus settings', level: 1 })).toBeVisible();
  await expect(page.locator('[data-route-checks]')).toBeVisible();
  await page.locator('[data-live-minutes="5"]').click();
  await page.locator('[data-save-bus-settings]').click();
  await expect(page.getByText('Bus settings saved.')).toBeVisible();
  expect(sql(`select bus_live_minutes from public.school_settings where school_id = (select id from public.schools where is_demo and name = 'Demo High School')`)).toBe('5');
  await page.locator('[data-school-tracking] [role="switch"], [data-school-tracking] input').first().click();
  await page.locator('[data-save-bus-settings]').click();
  await expect(page.getByText('Bus settings saved.')).toBeVisible();
  await page.goto('/bus');
  // Map tab, 28 December 2026: the map shows no buses; the school's switch is shown in the Bus tracking note.
  await page.locator('[data-testid="map-bus"]').click();
  await expect(page.locator('[data-testid="lm-school-off"]')).toBeVisible({ timeout: 20_000 });
  cleanUp();

  // A parent's "Bus settings" is their own switch in Settings.
  await page.context().clearCookies();
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await signInWithEmail(page, PARENT);
  await getThrough(page);
  await page.goto('/bus-settings');
  await expect(page).toHaveURL(/\/settings#bus$/);
  await expect(page.getByTestId('bus-switch')).toBeVisible();
});

test('exports: no staff download of class lists or marks anywhere, and the server says they are off', async ({ page }) => {
  test.setTimeout(240_000);
  const exportWords = /export|download|csv|excel|spreadsheet|xlsx/i;
  await signInWithEmail(page, TEACHER);
  await getThrough(page);
  const screens = ['/classes', '/register', '/report', '/progress', '/early-warning', '/sba'];
  const csId = sql(`select cs.id from public.class_subjects cs join public.classes c on c.id = cs.class_id
                    join public.schools s on s.id = c.school_id where s.is_demo limit 1`);
  if (csId) screens.push(`/classes/${csId}`);
  for (const s of screens) {
    await page.goto(s);
    await expect(page.locator('#page-title')).toBeVisible();
    await page.waitForTimeout(600);
    const buttons = page.locator('main button, main a');
    const n = await buttons.count();
    for (let i = 0; i < n; i++) {
      const text = `${await buttons.nth(i).innerText().catch(() => '')} ${await buttons.nth(i).getAttribute('aria-label') ?? ''}`;
      expect(text, `${s}: "${text.trim()}" looks like an export`).not.toMatch(exportWords);
    }
  }
  const token = await page.evaluate(() => {
    const raw = Object.entries(localStorage).find(([k]) => k.includes('scholarhelm-auth'))?.[1]
      ?? Object.entries(sessionStorage).find(([k]) => k.includes('scholarhelm-auth'))?.[1];
    return raw ? (JSON.parse(raw) as { access_token: string }).access_token : '';
  });
  const anon = /VITE_SUPABASE_PUBLISHABLE_KEY=(.+)/.exec(readFileSync(path.join(import.meta.dirname, '../.env.local'), 'utf8'))?.[1]?.trim() ?? '';
  const res = await page.request.post(`${API}/rest/v1/rpc/staff_exports_status`, { headers: { Authorization: `Bearer ${token}`, apikey: anon }, data: {} });
  const status = await res.json();
  expect(status).toMatchObject({ on: false });
});
