// Stage 1, Checkpoint 1 of the owner's all-in-one prompt (31 December 2026), in the preview file
// (docs/design/ScholarHelm-JA-demo.html, layer V43). No server needed.
//  1. Helm AI is a compact pill in the top bar and covers no other control;
//  2. one shared term state: between terms, Student and Teacher Home say "No school today" (no live
//     class, no register hero with "Support"), the Register says so; Test controls bring a school day back;
//  3. the offline map's view box falls back to a finite box (no "-Infinity" viewBox);
//  4. Admin Home: greeting and hero first, the four tools after; the privacy notice is a compact banner
//     that stays dismissed;
//  5. Settings: "Change" stays on the right of a long school name; "Parent of Shanique, Jaden & Tia";
//     the "Demo data – not real" pill is never clipped (Night, with a notch);
//  6. Map: the scale bar shows its distance; the credits are one tap away in "Map info";
//  7. Teacher: the register comes before Teaching tools; the Grades card is balanced (ring on the right,
//     solid, the grade strip underneath);
//  9. staff downloads (Board pack and the CSV files) are off with a calm note;
//  and zero console errors on every tab for each role at 390 x 844 and 1440 x 900.
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
type Role = keyof typeof ROLE_INDEX;
const LABEL: Record<Role, RegExp> = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ };
const HOLIDAY = '2026-12-31T10:15:00-05:00'; // between Term 1 and Term 2 in the preview's calendar
const SCHOOL_DAY = '2027-01-13T10:15:00-05:00'; // a Wednesday in Term 2

interface Opts { size?: { width: number; height: number }; scheme?: 'light' | 'dark'; school?: RegExp; at?: string }
async function open(browser: Browser, role: Role, o: Opts = {}) {
  const size = o.size ?? { width: 390, height: 844 };
  const mobile = size.width < 800;
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, colorScheme: o.scheme ?? 'light' });
  const page = await ctx.newPage();
  if (o.at) await page.clock.setFixedTime(new Date(o.at));
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
  // Map tiles are blocked on purpose here (no network in the checks); everything else counts.
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_BLOCKED_BY_CLIENT|blockedbyclient/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(FILE);
  await signIn(page, role, o.school);
  return { ctx, page, errors };
}
async function signIn(page: Page, role: Role, school = /Little London High/) {
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: school }).first().click();
  await page.getByRole('button', { name: LABEL[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(900);
}
const go = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); };
const tabs = (page: Page) => page.locator('#tabbar [role="tab"], #tabbar .tab');

/** Every visible control other than the Helm AI pill that its box overlaps. */
async function helmOverlaps(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const b = document.getElementById('v37-fab');
    if (!b) return ['no Helm AI button'];
    const r = b.getBoundingClientRect();
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('a, button, [role="tab"], input, select, .demo-pill, .v13-switch, .v36-school')) {
      if (el === b || b.contains(el) || el.contains(b)) continue;
      const q = el.getBoundingClientRect();
      if (!q.width || !q.height || getComputedStyle(el).visibility === 'hidden') continue;
      const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left);
      const iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      if (ix > 1 && iy > 1) out.push(`${el.tagName.toLowerCase()}.${el.className} "${(el.textContent ?? '').trim().slice(0, 30)}"`);
    }
    return out;
  });
}

test.setTimeout(240_000);

for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  for (const role of Object.keys(ROLE_INDEX) as Role[]) {
    test(`s1-cp1 preview › ${role} at ${size.width}x${size.height}: every tab, no console errors, Helm AI in the bar covering nothing`, async ({ browser }) => {
      const { ctx, page, errors } = await open(browser, role, { size });
      const n = await tabs(page).count();
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) {
        await tabs(page).nth(i).click();
        await page.waitForTimeout(700);
        const fab = page.locator('#v37-fab');
        await expect(fab, `Helm AI on tab ${i + 1}`).toBeVisible();
        // In the top bar; on the parent's Home between its two top pills; on a screen with neither, top right of the page.
        await expect(page.locator('#navbar #v37-fab, #view .v27-headrow > #v37-fab, body > #v37-fab.v43-helm-top')).toHaveCount(1);
        const b = (await fab.boundingBox())!;
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(b.width).toBeGreaterThanOrEqual(44);
        expect(b.y).toBeLessThan(120);
        expect(b.x + b.width).toBeLessThanOrEqual(size.width);
        expect(await helmOverlaps(page), `overlaps on tab ${i + 1}`).toEqual([]);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(wide, `no sideways scroll on tab ${i + 1}`).toBeLessThanOrEqual(size.width);
      }
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}

test.describe('s1-cp1 preview › 2. the shared term state', () => {
  test('between terms: Student Home shows the break, not a live class', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'student', { at: HOLIDAY });
    const st = await page.evaluate(() => (window as unknown as { shTermState: () => { school: boolean; reason: string } }).shTermState());
    expect(st).toMatchObject({ school: false, reason: 'term_break' });
    const hero = page.locator('.v13-hero').first();
    await expect(hero).toHaveClass(/v43-break/);
    await expect(hero.locator('.v13-hero-num')).toHaveText('No school today');
    await expect(hero).toContainText(/Back on /);
    await expect(page.locator('.v13-hero').getByText(/^Now$/)).toHaveCount(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('between terms: Teacher Home and the Register say "No school today", never "Support"', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'teacher', { at: HOLIDAY });
    const hero = page.locator('.v13-hero').first();
    await expect(hero).toHaveClass(/v43-break/);
    await expect(hero.locator('.v13-hero-num')).toHaveText('No school today');
    await expect(hero).not.toContainText('Support');
    await expect(hero.locator('.v13-hero-bar')).toHaveCount(0);
    await tabs(page).nth(1).click();
    await page.waitForTimeout(800);
    const note = page.locator('.v43-noschool');
    await expect(note).toBeVisible();
    await expect(note).toContainText('There is no register to take today.');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('between terms: Admin Home hero names the day and has no "Support" register word', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'admin', { at: HOLIDAY });
    const st = page.locator('.v13-hero .v13-hero-st').first();
    await expect(st).toContainText('No school today');
    await expect(st).not.toContainText(/registers in yet/);
    await expect(page.locator('.v13-hero').first()).not.toContainText('Support');
    await ctx.close();
  });

  test('a school day in term: Teacher Home has no break hero; Test controls can also bring one back', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'teacher', { at: SCHOOL_DAY });
    await expect(page.locator('.v13-hero.v43-break')).toHaveCount(0);
    await ctx.close();
    const h = await open(browser, 'teacher', { at: HOLIDAY });
    await go(h.page, 'settings');
    await h.page.locator('#v43-test [data-v27-sim="day:school"]').click();
    await h.page.waitForTimeout(500);
    expect(await h.page.evaluate(() => (window as unknown as { shTermState: () => { school: boolean } }).shTermState().school)).toBe(true);
    await h.ctx.close();
  });
});

test('s1-cp1 preview › 3. the offline map view box always falls back to a finite box', async ({ browser }) => {
  const { ctx, page } = await open(browser, 'parent');
  const out = await page.evaluate(() => {
    const f = (window as unknown as { shFiniteBox: (b: unknown, fb: unknown) => unknown }).shFiniteBox;
    const island = { x0: 0, y0: 0, w: 100, h: 50 };
    return {
      inf: f({ x0: Infinity, y0: -Infinity, w: -Infinity, h: NaN }, island),
      empty: f(null, () => island),
      zero: f({ x0: 1, y0: 1, w: 0, h: 0 }, island),
      good: f({ x0: 1, y0: 2, w: 3, h: 4 }, island),
    };
  });
  expect(out.inf).toEqual({ x0: 0, y0: 0, w: 100, h: 50 });
  expect(out.empty).toEqual({ x0: 0, y0: 0, w: 100, h: 50 });
  expect(out.zero).toEqual({ x0: 0, y0: 0, w: 100, h: 50 });
  expect(out.good).toEqual({ x0: 1, y0: 2, w: 3, h: 4 });
  const bad = await page.evaluate(() => [...document.querySelectorAll('svg[viewBox]')].map((s) => s.getAttribute('viewBox')!).filter((v) => /Infinity|NaN/.test(v)));
  expect(bad).toEqual([]);
  await ctx.close();
});

test.describe('s1-cp1 preview › 4. Admin Home', () => {
  for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    test(`greeting and hero first, then the tools; a compact privacy banner that stays dismissed (${size.width})`, async ({ browser }) => {
      const { ctx, page } = await open(browser, 'admin', { size });
      const greet = (await page.locator('.v13-greet').first().boundingBox())!;
      const hero = (await page.locator('.v13-hero').first().boundingBox())!;
      const tools = (await page.locator('.v21-adm').first().boundingBox())!;
      expect(greet.y).toBeLessThan(hero.y);
      if (size.width < 800) expect(hero.y + hero.height).toBeLessThanOrEqual(tools.y);
      else expect(tools.y).toBeGreaterThanOrEqual(hero.y - 1);
      await expect(page.locator('.v21-adm .row, .v21-adm a, .v21-adm button').first()).toBeVisible();
      const pn = page.locator('.v43-pn:not([hidden])');
      await expect(pn).toBeVisible();
      expect((await pn.boundingBox())!.height).toBeLessThanOrEqual(64);
      await page.locator('[data-v43-pn-x]').click();
      await expect(page.locator('.v43-pn:not([hidden])')).toHaveCount(0);
      await page.goto(FILE);
      await page.waitForTimeout(900);
      if (await page.getByRole('button', { name: /Westmoreland/ }).first().isVisible().catch(() => false)) await signIn(page, 'admin');
      await expect(page.locator('.v13-greet').first()).toBeVisible();
      await expect(page.locator('.v43-pn:not([hidden])')).toHaveCount(0);
      await ctx.close();
    });
  }
});

test.describe('s1-cp1 preview › 5. Settings', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`a long school name keeps "Change" on the right; "Parent of Shanique, Jaden & Tia" (${scheme})`, async ({ browser }) => {
      const { ctx, page, errors } = await open(browser, 'parent', { scheme, school: /Savanna-la-Mar High/ });
      await go(page, 'settings');
      const row = page.locator('#view .lv-set-card .row').filter({ has: page.getByRole('button', { name: 'Change' }) }).first();
      const title = (await row.locator('.main .title').first().boundingBox())!;
      const btn = (await row.getByRole('button', { name: 'Change' }).boundingBox())!;
      const card = (await row.boundingBox())!;
      expect(btn.x).toBeGreaterThanOrEqual(title.x + title.width - 1);
      expect(btn.y).toBeLessThan(title.y + title.height + 24);
      expect(card.x + card.width - (btn.x + btn.width)).toBeLessThanOrEqual(32);
      await expect(page.getByText('Parent of Shanique, Jaden & Tia')).toBeVisible();
      await expect(page.getByText(/& Jaden &/)).toHaveCount(0);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test('Night with a notch: the "Demo data – not real" pill is never clipped', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'admin', { scheme: 'dark' });
    await page.evaluate(() => document.documentElement.style.setProperty('--sh-test-safe-top', '59px'));
    await go(page, 'settings');
    const pill = page.locator('.demo-pill:visible').first();
    await expect(pill).toBeVisible();
    await expect(pill).toHaveText(/Demo data – not real/);
    const b = (await pill.boundingBox())!;
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.height).toBeGreaterThanOrEqual(20);
    const clipped = await pill.evaluate((el) => {
      const r = el.getBoundingClientRect();
      for (let p = el.parentElement; p; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.overflow !== 'visible' || cs.overflowY !== 'visible') {
          const q = p.getBoundingClientRect();
          if (r.top < q.top - 0.5 || r.bottom > q.bottom + 0.5) return `${p.tagName}.${p.className}`;
        }
      }
      return '';
    });
    expect(clipped).toBe('');
    await ctx.close();
  });
});

test('s1-cp1 preview › 6. Map: the scale bar shows its distance; the credits are in "Map info"', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'parent');
  await page.getByText('Map', { exact: true }).first().click();
  await page.waitForTimeout(1500);
  const bar = page.locator('.map.bz-map .scalebar').first();
  await expect(bar).toBeVisible();
  await expect(bar).toContainText(/\d+\s*(m|km)/);
  // Nothing sits over the distance label (it used to hide behind the school pill).
  const covered = await bar.evaluate((el) => {
    const label = [...el.querySelectorAll('span')].find((s) => /\d/.test(s.textContent ?? '')) ?? el;
    const r = label.getBoundingClientRect();
    const map = el.closest('.bz-map') ?? document.body;
    const over: string[] = [];
    for (const o of map.parentElement!.querySelectorAll<HTMLElement>('div, p, button, a, section')) {
      if (o === el || o.contains(el) || el.contains(o)) continue;
      const cs = getComputedStyle(o);
      if (cs.position !== 'absolute' && cs.position !== 'fixed') continue;
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
      const q = o.getBoundingClientRect();
      if (!q.width || !q.height || q.width > innerWidth * 0.9) continue; // the map layers themselves
      const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left), iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      if (ix > 1 && iy > 1) over.push(`${o.tagName}.${o.className}`);
    }
    return over.join(', ');
  });
  expect(covered).toBe('');
  const info = page.locator('details.v43-mapinfo').first();
  await expect(info.locator('summary')).toContainText('Map info');
  await expect(info.locator('.v33-credit')).toBeHidden();
  await info.locator('summary').click();
  await expect(info.locator('.v33-credit')).toBeVisible();
  await expect(info.locator('.v33-credit')).toContainText(/OpenStreetMap/);
  expect(errors).toEqual([]);
  await ctx.close();
});

test.describe('s1-cp1 preview › 7. Teacher', () => {
  test('the Register comes before Teaching tools', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'teacher', { at: SCHOOL_DAY });
    await tabs(page).nth(1).click();
    await page.waitForTimeout(800);
    const reg = (await page.locator('#reg-anchor').first().boundingBox())!;
    const tools = (await page.locator('.group-title', { hasText: /^Teaching tools$/ }).first().boundingBox())!;
    expect(reg.y).toBeLessThan(tools.y);
    await ctx.close();
  });

  test('the Grades card: subject on the left, a solid ring on the right, the grade strip underneath', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'teacher');
    await go(page, 'gradebook');
    const info = (await page.locator('.v43-gb-info').first().boundingBox())!;
    const ring = page.locator('.v43-gb-ring').first();
    const rb = (await ring.boundingBox())!;
    const dist = (await page.locator('.v43-gb-dist').first().boundingBox())!;
    expect(rb.x).toBeGreaterThan(info.x + info.width - 1);
    expect(dist.y).toBeGreaterThanOrEqual(rb.y + rb.height - 1);
    const paint = await ring.evaluate((el) => [...el.querySelectorAll('circle, path')].map((c) => `${c.getAttribute('stroke') ?? ''} ${getComputedStyle(c).stroke}`).join(' | '));
    expect(paint).not.toMatch(/url\(|gradient/i);
    await ctx.close();
  });
});

test('s1-cp1 preview › 9. staff downloads are off: Board pack shows the note, not a button', async ({ browser }) => {
  const { ctx, page, errors } = await open(browser, 'admin');
  await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<button type="button" data-tool="boardpack" id="s1-open-board">Board pack</button>'); document.getElementById('s1-open-board')!.click(); });
  await page.waitForTimeout(900);
  await expect(page.locator('[data-downloads-off]').first()).toHaveText('Downloads are turned off for launch');
  await expect(page.locator('[data-board-dl], [data-rep-csv], [data-sa-rec-csv], [data-sec-csv], [data-vis-csv]')).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});
