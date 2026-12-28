// Checkpoint 6 of the FINAL LOCKED DESIGN prompt (owner, 28 December 2026), in the preview file
// (docs/design/ScholarHelm-JA-demo.html): the known bugs, each checked where the owner saw it, and
// the school admin's parent link slip. No server needed.
//  - the two Westmoreland pins (Cairn Curran Primary, Chantilly Primary) at the owner's community
//    coordinates, marked approximate;
//  - clean stop names ("Little London square", "Little London (3)", "No.51b, 2C, St. Pauls, Little London");
//  - student IDs that use the picked school's code (WML for Little London High, never STA-001-...);
//  - Tia Williams has one status everywhere (Home, Attendance, the family sheet);
//  - "Print parent link slip": the admin of the student's own school only, no date of birth,
//    audit-logged, nothing downloaded.
// With CK6_SHOTS=1 it also takes the pictures for docs/design/ck6/ (CK6_TAG=before with
// CK6_FILE pointing at a build from before the fix gives the "before" pictures; the checks are
// skipped then).
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';

const FILE = process.env.CK6_FILE ?? `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const dir = path.resolve(import.meta.dirname, '../../docs/design/ck6');
const SHOTS = process.env.CK6_SHOTS === '1';
const TAG = process.env.CK6_TAG ?? 'after';
const BEFORE = TAG === 'before';
const { defaultBrowserType: _b, ...pixel7 } = devices['Pixel 7'];
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;

async function open(browser: Browser, o: { role: keyof typeof ROLE_INDEX; school?: [string, RegExp, RegExp]; scheme?: 'light' | 'dark' }) {
  const ctx = await browser.newContext({ ...pixel7, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: o.scheme ?? 'light' });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  // window.print() opens nothing in a test browser; count the calls instead.
  await page.addInitScript(() => { (window as unknown as { __prints: number }).__prints = 0; window.print = () => { (window as unknown as { __prints: number }).__prints++; }; });
  await page.goto(FILE);
  const [parish, level, school] = o.school ?? ['Westmoreland', /^High school$/, /Little London High/];
  await page.getByRole('button', { name: new RegExp(parish) }).first().click();
  await page.getByText(level).first().click();
  await page.getByRole('button', { name: school }).first().click();
  await page.getByRole('button', { name: { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ }[o.role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[o.role]).click();
  await page.waitForTimeout(600);
  return { ctx, page, errors };
}
const go = async (page: Page, view: string) => { await page.goto(`${FILE}#${view}`); await page.waitForTimeout(700); };
const shot = async (page: Page, name: string) => { if (SHOTS) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/${TAG}-${name}.png` }); } };
const luhnOk = (no: string) => {
  const m = /^([A-Z]{3})-(\d{3})-(\d{2})-(\d{4})-(\d)$/.exec(no); if (!m) return false;
  let sum = 0; [...(m[2] + m[3] + m[4])].reverse().forEach((d, i) => { let n = Number(d) * (i % 2 === 0 ? 2 : 1); if (n > 9) n -= 9; sum += n; });
  return (10 - (sum % 10)) % 10 === Number(m[5]);
};
type V34 = { cleanStop(s: string): string; studentNo(id: string): string | null; onApp(id: string): boolean; school(n: string): { lat: number; lng: number; approx: boolean; noPin: boolean; town: string } | null };
const v34 = <T,>(page: Page, f: (w: V34) => T) => page.evaluate(f as never, undefined as never) as Promise<T>;

test.describe('Preview: Checkpoint 6 known bugs (28 December 2026)', () => {
  test('the two Westmoreland pins are set, approximate, and no longer "Location not confirmed"', async ({ browser }) => {
    const ctx = await browser.newContext({ ...pixel7, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(FILE);
    await page.getByRole('button', { name: /Westmoreland/ }).first().click();
    await page.getByText(/^Primary$/).first().click();
    const row = page.getByRole('button', { name: /Cairn Curran Primary/ }).first();
    await row.scrollIntoViewIfNeeded();
    await shot(page, 'pins-school-list');
    if (!BEFORE) {
      for (const [name, lat, lng, town] of [['Cairn Curran Primary', 18.22804, -78.0122, 'Cairn Curran'], ['Chantilly Primary', 18.21392, -77.97214, 'Lennox Bigwoods']] as const) {
        const s = await page.evaluate((n) => (window as unknown as { __v34: V34 }).__v34.school(n), name);
        expect(s, name).toMatchObject({ lat, lng, approx: true, noPin: false, town });
        await expect(page.getByRole('button', { name: new RegExp(name) }).first()).not.toContainText(/Location not confirmed/);
      }
      expect(await page.locator('body').innerText()).not.toMatch(/Location not confirmed/);
      expect(errors).toEqual([]);
    }
    await ctx.close();
  });

  test('stop names are clean in the admin route editor', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, { role: 'admin' });
    if (!BEFORE) {
      const cleaned = await v34(page, () => ['Little London square', 'Little London (3)', 'No.51b, 2C, St. Pauls, Little London'].map((s) => (window as unknown as { __v34: V34 }).__v34.cleanStop(s)));
      expect(cleaned).toEqual(['Little London Square', 'Little London', 'St. Pauls, Little London']);
    }
    await go(page, 'v32buses');
    const buses = page.locator('[data-v32-bus]');
    const n = await buses.count();
    expect(n).toBeGreaterThan(0);
    const names: string[] = [];
    for (let i = 0; i < n; i++) {
      await go(page, 'v32buses');
      await page.locator('[data-v32-bus]').nth(i).click();
      await page.waitForTimeout(400);
      const route = page.locator('[data-v32-route]').first();
      if (!(await route.count())) continue;
      await route.click();
      await page.waitForTimeout(500);
      const vals = await page.locator('[data-v32-stop]').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
      names.push(...vals);
      if (i === 0) { await page.locator('[data-v32-stop]').nth(2).evaluate((e) => e.scrollIntoView({ block: 'start' })); await page.evaluate(() => window.scrollBy(0, -120)); await page.waitForTimeout(300); await shot(page, 'stop-names'); }
    }
    expect(names.length).toBeGreaterThan(3);
    if (process.env.CK6_PRINT_NAMES) console.log(`STOPS ${TAG}: ${JSON.stringify(names)}`);
    if (!BEFORE) {
      for (const s of names) {
        expect(s, `"${s}" is not a clean stop name`).not.toMatch(/\(\d+\)|\bsquare\b|\bNo\.?\s*\d|(^|,\s*)\d+[A-Za-z]?(,|$)|\s{2}/);
        expect(s.charAt(0), `"${s}" starts with a capital`).toMatch(/[A-Z0-9]/);
      }
      expect(errors).toEqual([]);
    }
    await ctx.close();
  });

  test('student IDs use the picked school\'s code (Little London High: WML)', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, { role: 'admin' });
    await go(page, 'people');
    const rec = page.locator('[data-rec="st0"]').first();
    await rec.scrollIntoViewIfNeeded();
    await rec.click();
    await page.waitForTimeout(600);
    await shot(page, 'student-id');
    if (!BEFORE) {
      const text = await page.locator('body').innerText();
      const ids = text.match(/\b[A-Z]{3}-\d{3}-\d{2}-\d{4}-\d\b/g) ?? [];
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) { expect(id.startsWith('WML-'), `${id} uses another parish`).toBe(true); expect(luhnOk(id), `${id} check digit`).toBe(true); }
      expect(text).not.toMatch(/STA-001-/);
      for (const id of ['st0', 'st13', 'w-tia']) {
        const no = await page.evaluate((k) => (window as unknown as { __v34: V34 }).__v34.studentNo(k), id);
        expect(no).toMatch(/^WML-\d{3}-\d{2}-\d{4}-\d$/);
        expect(luhnOk(no!)).toBe(true);
      }
      expect(errors).toEqual([]);
    }
    await ctx.close();
  });

  test('Tia has one status everywhere: on the app, with her attendance', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, { role: 'parent' });
    if (!BEFORE) expect(await v34(page, () => (window as unknown as { __v34: V34 }).__v34.onApp('w-tia'))).toBe(true);
    await go(page, 'v22att');
    const tia = page.locator('section[aria-label="Tia Williams"]');
    await expect(tia).toBeVisible();
    await tia.scrollIntoViewIfNeeded();
    await shot(page, 'tia-attendance');
    if (!BEFORE) {
      await expect(tia).toContainText(/%/);
      await expect(tia).not.toContainText(/Not on the app yet/);
    }
    // The Home of a parent with no child picked yet lists the children with their status (v13 Home).
    await go(page, 'home');
    await page.locator('[data-child-pill]').first().click();
    await page.waitForTimeout(500);
    await shot(page, 'tia-family-sheet');
    if (!BEFORE) {
      await expect(page.locator('body')).not.toContainText(/Not on the app yet/);
      expect(errors).toEqual([]);
    }
    await ctx.close();
  });
});

test.describe('Preview: the parent link slip (owner, 28 December 2026)', () => {
  test.skip(BEFORE, 'new in Checkpoint 6');
  for (const scheme of ['light', 'dark'] as const) {
    test(`school admin prints a student's slip, no date of birth, audit-logged (${scheme})`, async ({ browser }) => {
      const { ctx, page, errors } = await open(browser, { role: 'admin', scheme });
      let downloads = 0;
      page.on('download', () => { downloads++; });
      await go(page, 'v22people');
      await page.locator('[data-v31-admin-q]').fill('Jaden Williams');
      await page.waitForTimeout(300);
      await page.locator('[data-v31-admin-kid]').first().click();
      await page.waitForTimeout(400);
      await page.locator('[data-v34-slip]').scrollIntoViewIfNeeded();
      await shot(page, `slip-button-${scheme === 'light' ? 'day' : 'night'}`);
      await page.locator('[data-v34-slip]').click();
      const slip = page.locator('[data-link-slip]');
      await expect(slip).toBeVisible();
      await expect(slip).toContainText('Little London High');
      await expect(slip).toContainText('Jaden Williams');
      await expect(slip).toContainText('7A');
      await expect(slip.locator('svg')).toHaveCount(1);
      await expect(slip.locator('[data-slip-code]')).toHaveText(/^SH-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{2}$/);
      await expect(slip).toContainText("Open ScholarHelm JA, go to My Children, tap + Add child, scan this code and confirm your child's date of birth. Keep this slip private.");
      // Never the date of birth (the preview keeps one on every record).
      await expect(slip).not.toContainText(/born|birth date|\b(19|20)\d\d-\d\d-\d\d\b|\b\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December) (19|20)\d\d\b/);
      expect(await page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(1);
      await shot(page, `slip-screen-${scheme === 'light' ? 'day' : 'night'}`);
      await page.emulateMedia({ media: 'print' });
      await shot(page, `slip-print-preview-${scheme === 'light' ? 'day' : 'night'}`);
      await page.emulateMedia({ media: 'screen' });
      await page.getByRole('button', { name: 'Print', exact: true }).click();
      expect(await page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(2);
      const slipCode = (await slip.locator('[data-slip-code]').textContent()) ?? '';
      await page.getByRole('button', { name: 'Close' }).click();
      await expect(slip).toHaveCount(0);
      // Each print request is in the audit log (two prints, two rows), without the code.
      const code = slipCode;
      expect(await page.evaluate(() => (window as unknown as { __v34: { slipAudits(n: string): number } }).__v34.slipAudits('Jaden Williams'))).toBe(2);
      expect(await page.evaluate((c) => (window as unknown as { __v34: { auditHasCode(c: string): boolean } }).__v34.auditHasCode(c), code)).toBe(false);
      expect(downloads).toBe(0);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test('another school\'s student: no slip button; parents and teachers have none', async ({ browser }) => {
    const { ctx, page } = await open(browser, { role: 'admin' });
    await go(page, 'v22people');
    await page.locator('[data-v31-admin-q]').fill('Tia');
    await page.waitForTimeout(300);
    await page.locator('[data-v31-admin-kid]').first().click();
    await page.waitForTimeout(400);
    await expect(page.locator('[data-v34-slip]')).toHaveCount(0);
    await expect(page.locator('[data-v31-admin]')).toContainText(/Only Grange Hill High's admins can print/);
    await ctx.close();
    for (const role of ['parent', 'teacher'] as const) {
      const o = await open(browser, { role });
      for (const v of ['home', 'v22people', 'v22more']) {
        await go(o.page, v);
        await expect(o.page.locator('[data-v34-slip], [data-link-slip]')).toHaveCount(0);
      }
      await o.ctx.close();
    }
  });
});
