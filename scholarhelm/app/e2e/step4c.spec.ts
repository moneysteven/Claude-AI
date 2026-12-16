// Step 4c (owner, Wednesday 16 December 2026): "whats not done yet do
// them". End to end with the demo accounts; anything a test adds is taken
// away at the end. The signed permission slip tests are in step4b.spec.ts
// beside the other slip tests.
import { expect, test, type Page } from '@playwright/test';
import { getThrough, signInAsStudent } from './helpers';

/** Relative brightness of an "rgb(r, g, b)" colour (WCAG). */
function lum(rgb: string): number {
  const [r, g, b] = (rgb.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

async function dotColours(page: Page) {
  return page.evaluate(() => {
    const dot = document.querySelector('[data-day="2026-12-25"] [data-dot]') as HTMLElement;
    let el: HTMLElement | null = dot.parentElement;
    let bg = 'rgba(0, 0, 0, 0)';
    while (el && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(el).backgroundColor; el = el.parentElement; }
    const probe = document.createElement('span');
    probe.className = 'bg-accent';
    document.body.append(probe);
    const accent = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { dot: getComputedStyle(dot).backgroundColor, bg, accent };
  });
}

test.describe('step 4c calendar', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`calendar › dots are the brand green (${scheme === 'light' ? 'Day' : 'Night'})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await signInAsStudent(page, 'DHS', 'DHS-0001');
      await getThrough(page);
      await page.goto('/calendar');
      await expect(page.locator('[data-day="2026-12-25"] [data-dot]')).toBeVisible();
      const c = await dotColours(page);
      expect(c.dot).toBe(c.accent);
      // Green, not grey: more green than red or blue.
      const [r, g, b] = (c.dot.match(/\d+/g) ?? []).map(Number);
      expect(g!).toBeGreaterThan(r! + 40);
      expect(g!).toBeGreaterThan(b! + 20);
      // A small shape needs 3:1 against the card behind it (WCAG 1.4.11).
      expect(ratio(c.dot, c.bg)).toBeGreaterThanOrEqual(3);
    });
  }
});
