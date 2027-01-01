// The Board Pack remodel and the count-up (owner, Thursday 31 December 2026, Parts 1 and 3).
// Runs against the local Supabase with the demo data (the fake school admin of Demo High School).
// - the cover, the four key numbers in a 2 x 2 grid, numbered section cards;
// - academic results as bars, high to low, in the locked grade colours, each bar ending at its %;
// - every number lands exactly on its data value; Reduce Motion shows it at once;
// - staff downloads stay off: no download button, the calm "Downloads are turned off" pill.
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInWithEmail } from './helpers';

const ADMIN = 'demo.admin@demohigh.example';
const GRADE = new Set(['rgb(22, 138, 95)', 'rgb(224, 122, 22)', 'rgb(214, 54, 43)', 'rgb(48, 209, 88)', 'rgb(255, 159, 10)', 'rgb(255, 69, 58)']);

async function openPack(page: Page) {
  await signInWithEmail(page, ADMIN);
  await getThrough(page);
  await page.goto('/more');
  await page.getByRole('link', { name: /Board Pack/ }).click();
  await expect(page).toHaveURL(/\/board-pack$/);
  await expect(page.locator('[data-bp-cover]')).toBeVisible({ timeout: 15_000 });
}

test.describe('Board Pack (31 December 2026)', () => {
  test('cover, four key numbers in a 2 x 2 grid, numbered section cards, and downloads off', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await openPack(page);
    const cover = page.locator('[data-bp-cover]');
    await expect(cover.getByRole('heading', { level: 1, name: 'Board Pack' })).toBeVisible();
    await expect(cover).toContainText('Demo High School');
    await expect(cover.locator('.sh-bp-meta')).toContainText(/Prepared \w+day \d{1,2} \w+ \d{4}/);
    expect(await cover.locator('.sh-bp-meta').evaluate((e) => getComputedStyle(e).textTransform)).toBe('uppercase');
    expect(await page.locator('.sh-bp-title').evaluate((e) => getComputedStyle(e).fontSize)).toBe('34px');
    // The champagne divider.
    expect(await page.locator('.sh-bp-rule').evaluate((e) => getComputedStyle(e).borderTopColor)).toBe('rgb(200, 164, 93)');

    // Four key numbers, two per row on a phone.
    const kpis = page.locator('[data-bp-kpi]');
    await expect(kpis).toHaveCount(4);
    const boxes = await Promise.all([0, 1, 2, 3].map(async (i) => (await kpis.nth(i).boundingBox())!));
    expect(Math.abs(boxes[0]!.y - boxes[1]!.y)).toBeLessThan(2);
    expect(boxes[2]!.y).toBeGreaterThan(boxes[0]!.y + boxes[0]!.height - 2);
    await expect(kpis.nth(3)).toContainText('Not recorded yet');

    // Numbered section cards, each with a one-line summary at the top.
    const cards = page.locator('[data-bp-section]');
    expect(await cards.count()).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < await cards.count(); i++) {
      await expect(cards.nth(i).locator('.sh-bp-badge')).toHaveText(String(i + 1));
      await expect(cards.nth(i).locator('[data-bp-summary]')).not.toBeEmpty();
    }
    await expect(page.locator('[data-bp-section="bp-attendance"] [data-bp-summary]')).toHaveText(/PATH requirement|No registers/);

    // Downloads stay off; Copy summary is a real button.
    await expect(page.locator('[data-downloads-off]')).toHaveText('Downloads are turned off for launch');
    await expect(page.getByRole('button', { name: /download/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Copy summary' })).toBeVisible();
    await expect(page.locator('[data-bp-foot]')).toContainText('Confidential');
    await expect(page.locator('[data-bp-foot]')).toContainText('Protected under the Data Protection Act, 2020');
    await expect(page.locator('[data-bp-foot]')).toContainText('Viewed by');
    expect(errors).toEqual([]);
  });

  test('academic results: bars high to low, solid grade colours, each bar ends at its %, tap for each class', async ({ page }) => {
    await openPack(page);
    const subj = page.locator('[data-bp-subject]');
    test.skip(await subj.count() === 0, 'no marks in this demo data');
    await subj.last().scrollIntoViewIfNeeded();
    // Wait for every count to land.
    await expect.poll(() => page.locator('.sh-bp-subj-fill[style*="translateX"]').count(), { timeout: 5000 }).toBe(0);
    const rows = await subj.evaluateAll((els) => els.map((el) => {
      const fill = el.querySelector('.sh-bp-subj-fill') as HTMLElement;
      const track = el.querySelector('.sh-bp-subj-track') as HTMLElement;
      const f = fill.getBoundingClientRect(), tr = track.getBoundingClientRect();
      const cs = getComputedStyle(fill);
      return { pct: Number(fill.dataset.barPct), shown: (el.querySelector('.sh-bp-subj-pct') as HTMLElement).textContent, end: (f.right - tr.left) / tr.width * 100, bg: cs.backgroundColor, img: cs.backgroundImage };
    }));
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.pct).toBeLessThanOrEqual(rows[i - 1]!.pct);
    for (const r of rows) {
      expect(r.shown).toBe(`${r.pct}%`);
      expect(Math.abs(r.end - r.pct)).toBeLessThan(1.5);
      expect(GRADE.has(r.bg), r.bg).toBe(true);
      expect(r.img).toBe('none');
    }
    // Tap a subject: its classes open.
    await subj.first().getByRole('button').click();
    await expect(subj.first().getByRole('button')).toHaveAttribute('aria-expanded', 'true');
    await expect(subj.first().locator('.sh-bp-classes li').first()).toBeVisible();
  });

  test('count-up: the key numbers land exactly on their values; Reduce Motion shows them at once', async ({ page }) => {
    await openPack(page);
    const nums = page.locator('[data-bp-kpi] [data-count]');
    const n = await nums.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const final = await nums.nth(i).getAttribute('data-count');
      await expect(nums.nth(i)).toHaveText(new RegExp(`^${final!.replace('.', '\\.')}%?$`), { timeout: 3000 });
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(page.locator('[data-bp-cover]')).toBeVisible({ timeout: 15_000 });
    const first = page.locator('[data-bp-kpi] [data-count]').first();
    const final = await first.getAttribute('data-count');
    expect((await first.textContent())!.replace('%', '')).toBe(final);
    // The sections are there at once, without moving.
    expect(await page.locator('[data-bp-section]').first().evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  });
});
