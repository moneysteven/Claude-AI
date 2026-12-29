/// <reference lib="dom" />
// 29 December 2026, owner: the Day red "Support" word showed in black. Tailwind v4 only writes a
// theme colour into the built CSS when it sees its whole name, and the grade colours are picked by
// band at run time. This reads every band's fill and ink colour from the BUILT app, in Day and in
// Night, and fails if any one is missing (an unset colour falls back to the text colour).
import { expect, test } from '@playwright/test';

const EXPECTED = {
  light: {
    'grade-good': 'rgb(22, 138, 95)', 'grade-watch': 'rgb(224, 122, 22)', 'grade-support': 'rgb(214, 54, 43)',
    'grade-good-ink': 'rgb(18, 122, 83)', 'grade-watch-ink': 'rgb(168, 88, 12)', 'grade-support-ink': 'rgb(196, 47, 37)',
  },
  dark: {
    'grade-good': 'rgb(48, 209, 88)', 'grade-watch': 'rgb(255, 159, 10)', 'grade-support': 'rgb(255, 69, 58)',
    'grade-good-ink': 'rgb(48, 209, 88)', 'grade-watch-ink': 'rgb(255, 159, 10)', 'grade-support-ink': 'rgb(255, 69, 58)',
  },
} as const;

for (const scheme of ['light', 'dark'] as const) {
  test(`every grade band's fill and ink colour is in the built CSS (${scheme === 'light' ? 'Day' : 'Night'})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    const got = await page.evaluate((names) => {
      const out: Record<string, { raw: string; colour: string }> = {};
      for (const name of names) {
        const raw = getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
        const probe = document.createElement('span');
        probe.style.color = 'rgb(1, 2, 3)';
        probe.style.color = `var(--color-${name}, rgb(1, 2, 3))`;
        document.body.appendChild(probe);
        out[name] = { raw, colour: getComputedStyle(probe).color };
        probe.remove();
      }
      return out;
    }, Object.keys(EXPECTED[scheme]));
    for (const [name, rgb] of Object.entries(EXPECTED[scheme])) {
      expect(got[name]!.raw, `--color-${name} is missing from the built CSS`).not.toBe('');
      expect(got[name]!.colour, `--color-${name}`).toBe(rgb);
    }
  });
}
