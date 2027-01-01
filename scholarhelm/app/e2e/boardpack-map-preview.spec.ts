// The preview file (docs/design/ScholarHelm-JA-demo.html, layer V48, owner, Thursday 31 December 2026):
//  - the Board Pack: a cover (crest, "Board Pack", school, tracked caps, champagne rule), four key-number
//    tiles in a 2 x 2 grid, numbered glass section cards, the calm "Downloads are turned off for launch"
//    note, no download button, the confidential footer; the numbers count up and land exactly; Reduce
//    Motion shows them at once;
//  - the Map: the school capsule, one glass column of buttons (My Bus Zone for families only), the
//    sheet with the school's details, and still only the person's own school, with no buses or zones.
// With BPM_SHOTS=1 it also takes the preview pictures for docs/design/boardpack-map-countup/.
import { mkdirSync, renameSync } from 'node:fs';
import path from 'node:path';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const DIR = path.resolve(import.meta.dirname, '../../docs/design/boardpack-map-countup');
const SHOTS = process.env.BPM_SHOTS === '1';
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
const { defaultBrowserType: _b, ...iphone } = devices['iPhone 13'];
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
type Role = keyof typeof ROLE_INDEX;
const LABEL: Record<Role, RegExp> = { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ };

interface Opts { width?: number; height?: number; scheme?: 'light' | 'dark'; reduce?: boolean; live?: boolean; video?: string }
async function open(browser: Browser, role: Role, o: Opts = {}) {
  const width = o.width ?? 390, mobile = width < 800;
  const ctx = await browser.newContext({
    ...(mobile ? iphone : {}), viewport: { width, height: o.height ?? 844 }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile,
    colorScheme: o.scheme ?? 'light', reducedMotion: o.reduce ? 'reduce' : 'no-preference', proxy: o.live ? proxy : undefined,
    ...(o.video ? { recordVideo: { dir: o.video, size: { width, height: o.height ?? 844 } } } : {}),
  });
  const page = await ctx.newPage();
  if (!o.live) await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_BLOCKED_BY_CLIENT|blockedbyclient|Failed to load resource/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(FILE);
  await page.getByRole('button', { name: /St\. Andrew/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Ardenne High/ }).first().click();
  await page.getByRole('button', { name: LABEL[role] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
  await page.waitForTimeout(900);
  return { ctx, page, errors };
}
async function openBoardPack(page: Page) {
  await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<button type="button" data-tool="boardpack" id="v48-open-board" hidden>Board Pack</button>'); (document.getElementById('v48-open-board') as HTMLButtonElement).click(); });
  await expect(page.locator('[data-v48-cover]')).toBeVisible();
}

test.describe('Preview V48: the Board Pack, the Map and the count-up', () => {
  test('Board Pack: cover, four key numbers in a 2 x 2 grid, numbered section cards, downloads off', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'admin');
    await openBoardPack(page);
    const cover = page.locator('[data-v48-cover]');
    await expect(cover.locator('.v48-bp-title')).toHaveText('Board Pack');
    expect(await cover.locator('.v48-bp-title').evaluate((e) => getComputedStyle(e).fontSize)).toBe('34px');
    await expect(cover.locator('.v48-meta')).toContainText(/Prepared \w+day \d{1,2} \w+ \d{4}/);
    expect(await cover.locator('.v48-rule').evaluate((e) => getComputedStyle(e).borderTopColor)).toBe('rgb(200, 164, 93)');
    const kpis = page.locator('[data-v48-kpis] > li');
    await expect(kpis).toHaveCount(4);
    const boxes = await kpis.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }));
    expect(boxes[0]![1]).toBe(boxes[1]![1]); // two in a row
    expect(boxes[2]![1]).toBeGreaterThan(boxes[0]![1]); // then two more
    expect(boxes[0]![0]).toBe(boxes[2]![0]);
    const cards = page.locator('[data-v48-section]');
    expect(await cards.count()).toBeGreaterThanOrEqual(4);
    await expect(cards.locator('.v48-badge')).toHaveText(Array.from({ length: await cards.count() }, (_, i) => String(i + 1)));
    await expect(page.locator('[data-v48-section="v48-att"] .v48-summary')).toHaveText(/Attendance is (above|below) the 85% PATH requirement/);
    // Academic results: sorted high to low, one solid colour per bar (no gradients).
    const pcts = await page.locator('[data-v48-subject] [data-v48-pct]').evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.v48Pct)));
    expect(pcts.length).toBeGreaterThan(1);
    expect([...pcts].sort((a, b) => b - a)).toEqual(pcts);
    const bgs = await page.locator('[data-v48-subject] [data-v48-fill]').evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundImage));
    expect(bgs.every((b) => b === 'none')).toBe(true);
    // Downloads are off for launch: the calm note, no download button; Copy summary is there.
    await expect(page.locator('[data-downloads-off]').first()).toContainText('Downloads are turned off for launch');
    await expect(page.locator('[data-board-dl]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Copy summary' })).toBeVisible();
    await expect(page.locator('[data-v48-foot]')).toContainText('Confidential · Protected under the Data Protection Act, 2020 · Viewed by');
    await expect(page.locator('#board-doc')).not.toContainText(/—|seamless|empower|unlock|robust|leverage|actionable|data-driven|solutions/i);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('the count-up lands exactly on each number; the bars end at their own percentage', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'admin');
    await openBoardPack(page);
    // Mid-count: whole numbers only.
    await page.waitForTimeout(250);
    const mid = await page.locator('[data-v48-kpis] [data-v48-count]').allTextContents();
    expect(mid.every((t) => /^\d+%?$/.test(t))).toBe(true);
    await page.waitForTimeout(1600);
    const shown = await page.locator('[data-v48-kpis] [data-v48-count]').evaluateAll((els) => els.map((e) => [e.textContent, (e as HTMLElement).dataset.v48Count]));
    for (const [text, data] of shown) {
      const [v, fmt] = String(data).split('|');
      expect(text).toBe(fmt === 'percent' ? `${Number(v)}%` : String(Number(v)));
    }
    // Scroll the results into view, then each bar ends at its own width with no transform left.
    await page.locator('[data-v48-section="v48-acad"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1800);
    const bars = await page.locator('[data-v48-subject] [data-v48-unit]').evaluateAll((els) => els.map((u) => {
      const i = u.querySelector('[data-v48-fill]') as HTMLElement, t = u.querySelector('[data-v48-count]')!.textContent;
      return { pct: Number((u as HTMLElement).dataset.v48Pct), w: parseFloat(i.style.width), tf: getComputedStyle(i).transform, t };
    }));
    for (const b of bars) { expect(b.w).toBeCloseTo(b.pct, 5); expect(b.tf).toBe('none'); expect(b.t).toBe(`${b.pct}%`); }
    await ctx.close();
  });

  test('Reduce Motion: every number shows its final value at once', async ({ browser }) => {
    const { ctx, page } = await open(browser, 'admin', { reduce: true });
    await openBoardPack(page);
    const shown = await page.locator('[data-v48-count]').evaluateAll((els) => els.slice(0, 6).map((e) => [e.textContent, (e as HTMLElement).dataset.v48Count]));
    for (const [text, data] of shown) {
      const [v, fmt] = String(data).split('|');
      const want = fmt === 'percent' ? `${Number(v)}%` : fmt === 'jmd' ? `J$${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : String(Number(v));
      expect(text).toBe(want);
    }
    await expect(page.locator('.v48-card').first()).toHaveCSS('opacity', '1');
    await ctx.close();
  });

  test('Map: capsule, glass button column, My Bus Zone for families only, still no buses or zones', async ({ browser }) => {
    const { ctx, page, errors } = await open(browser, 'parent');
    await page.getByText(/^Map$/).first().click();
    await expect(page.locator('#bz.v33')).toBeVisible();
    await expect(page.locator('#bz .v28-pill')).toContainText('Ardenne High');
    await expect(page.locator('#bz .schoolmk')).toHaveCount(1);
    const col = page.getByRole('toolbar', { name: 'Map controls' });
    await expect(col.getByRole('button', { name: 'Recentre on my school' })).toBeVisible();
    await expect(col.getByRole('button', { name: 'My Bus Zone' })).toBeVisible();
    await expect(col.getByRole('button', { name: 'Map style' })).toBeVisible();
    await expect(col.getByRole('button', { name: 'Face north' })).toBeHidden(); // only when the map is turned
    // Each button: a 44 pt circle with a 22 pt line icon.
    const sizes = await col.locator('button:visible').evaluateAll((els) => els.map((e) => [e.getBoundingClientRect().width, e.querySelector('svg')!.getBoundingClientRect().width]));
    for (const [w, i] of sizes) { expect(w).toBe(44); expect(i).toBe(22); }
    // No buses, stops or zones at load.
    await expect(page.locator('#bz .busmk:visible, #bz .v28-bus, #bz .v28-stop, #bz [data-v28-zone], #bz [data-v48-zone-panel]')).toHaveCount(0);
    // The capsule opens the school's details in the sheet, with Directions.
    await page.locator('#bz .v48-capsule').click();
    await expect(page.locator('#bz .v48-sheet')).toHaveAttribute('data-detent', 'half');
    await expect(page.getByRole('link', { name: /Directions to Ardenne High.* in Apple Maps/ })).toBeVisible();
    // My Bus Zone opens at the full height, and closes again.
    await col.getByRole('button', { name: 'My Bus Zone' }).click();
    await expect(page.locator('[data-v48-zone-panel]')).toContainText('Only you can see your zone.');
    await expect(page.getByRole('button', { name: 'Save my zone' })).toBeDisabled();
    await col.getByRole('button', { name: 'My Bus Zone' }).click();
    await expect(page.locator('[data-v48-zone-panel]')).toHaveCount(0);
    // Bus tracking: the quiet note.
    await page.getByRole('button', { name: 'Bus tracking' }).click();
    await expect(page.getByTestId('v33-bus-empty')).toContainText('Live school bus tracking will appear here once your school connects GPS trackers.');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('pictures: Board Pack and Map, phone and computer, Day and Night; the count-up clip', async ({ browser }) => {
    test.skip(!SHOTS, 'pictures only when BPM_SHOTS=1');
    test.setTimeout(400_000);
    mkdirSync(DIR, { recursive: true });
    for (const scheme of ['light', 'dark'] as const) {
      for (const [name, width, height] of [['iphone', 390, 844], ['desktop', 1440, 900]] as const) {
        const a = await open(browser, 'admin', { width, height, scheme });
        await openBoardPack(a.page);
        await a.page.waitForTimeout(1800);
        await a.page.screenshot({ path: `${DIR}/preview-boardpack-${name}-${scheme}.png` });
        if (name === 'iphone') {
          await a.page.locator('[data-v48-section="v48-acad"]').scrollIntoViewIfNeeded();
          await a.page.waitForTimeout(1800);
          await a.page.screenshot({ path: `${DIR}/preview-boardpack-${name}-${scheme}-results.png` });
          await a.page.locator('[data-v48-foot]').scrollIntoViewIfNeeded();
          await a.page.waitForTimeout(1800);
          await a.page.screenshot({ path: `${DIR}/preview-boardpack-${name}-${scheme}-footer.png` });
        }
        await a.ctx.close();
        const m = await open(browser, 'parent', { width, height, scheme, live: true });
        await m.page.getByText(/^Map$/).first().click();
        await expect.poll(() => m.page.locator('#bz').getAttribute('data-v33-mode'), { timeout: 30_000 }).toBe('tiles').catch(() => undefined);
        await m.page.waitForTimeout(3000);
        await m.page.screenshot({ path: `${DIR}/preview-map-${name}-${scheme}.png` });
        if (name === 'iphone') {
          await m.page.locator('#bz .v48-capsule').click();
          await m.page.waitForTimeout(900);
          await m.page.screenshot({ path: `${DIR}/preview-map-${name}-${scheme}-half.png` });
        }
        await m.ctx.close();
      }
    }
    const tmp = path.join(DIR, '.video-preview');
    const v = await open(browser, 'admin', { video: tmp });
    await v.page.waitForTimeout(1500);
    await openBoardPack(v.page);
    await v.page.waitForTimeout(1800);
    await v.page.mouse.wheel(0, 700);
    await v.page.waitForTimeout(1800);
    const vid = v.page.video();
    await v.ctx.close();
    if (vid) renameSync(await vid.path(), `${DIR}/preview-countup.webm`);
  });
});
