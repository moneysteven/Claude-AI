// The app-wide design pass (owner, Wednesday 30 December 2026: "Start design pass"; decision 339) in the
// preview file (docs/design/ScholarHelm-JA-demo.html, layer v41). No server needed. At 390 px, Day and
// Night, each launch role's Home: every word is one of the four type roles (Hero 44 or 36, Title 22,
// Body 16 or 15, Caption 13 or 12; the tiny numbers inside fixed badges under 11 px and the Home status
// line, which shrinks to fit, are left), cards have one 24 px corner, and there are no page errors.
// With DESIGN_PASS_SHOTS=1 it also takes the preview pictures for docs/design/design-pass/
// (DESIGN_PASS_TAG=before|after; DESIGN_PASS_PREVIEW points at another copy, for the "before" pictures).
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser } from '@playwright/test';

const FILE = `file://${process.env.DESIGN_PASS_PREVIEW ?? path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const SHOTS = process.env.DESIGN_PASS_SHOTS === '1';
const TAG = process.env.DESIGN_PASS_TAG ?? 'after';
const dir = path.resolve(import.meta.dirname, '../../docs/design/design-pass');
// Stage 2, Checkpoint 2 (owner's all-in-one prompt, 1 January 2027) added two steps to the scale: the
// section header (11.5 px, uppercase, tracked) and the subtitle under a screen title (13.5 px).
const ROLES = [44, 36, 22, 16, 15, 13.5, 13, 12, 11.5];
const WHO = { parent: [0, /^Parent/], student: [1, /^Student/], teacher: [2, /^Teacher/], admin: [3, /^School Admin/] } as const;

async function open(browser: Browser, role: keyof typeof WHO, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  await page.getByRole('button', { name: /Westmoreland/ }).first().click();
  await page.getByText(/^High school$/).first().click();
  await page.getByRole('button', { name: /Little London High/ }).first().click();
  await page.getByRole('button', { name: WHO[role][1] }).first().click();
  await page.getByRole('button', { name: 'Test Accounts' }).first().click();
  await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(WHO[role][0]).click();
  await page.waitForTimeout(900);
  return { ctx, page, errors };
}

for (const scheme of ['light', 'dark'] as const) {
  for (const role of Object.keys(WHO) as (keyof typeof WHO)[]) {
    test(`preview: one type scale and one card corner on the ${role}'s Home (${scheme})`, async ({ browser }) => {
      const { ctx, page, errors } = await open(browser, role, scheme);
      if (SHOTS) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/${TAG}-preview-home-${role}-${scheme === 'dark' ? 'night' : 'day'}.png` }); }
      test.skip(TAG === 'before' && SHOTS, 'pictures only');
      const found = await page.evaluate((roles) => {
        const off: string[] = [];
        let checked = 0;
        for (const el of document.querySelectorAll<HTMLElement>('#view *, #navbar *')) {
          if (!el.getClientRects().length) continue;
          if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
          if (el.closest('svg, .sr-only, [aria-hidden="true"]')) continue;
          const size = Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10;
          if (size < 11) continue;
          if (el.closest('.v27-head')) { if (size > 44) off.push(`${size}px status line`); continue; }
          checked++;
          if (!roles.includes(size)) off.push(`${size}px "${el.textContent!.trim().slice(0, 30)}" (${el.className || el.tagName})`);
        }
        const corners = [...document.querySelectorAll<HTMLElement>('#view .v13-hero, #view .v13-card, #view .card:not(.v13-empty)')]
          .filter((e) => e.getClientRects().length).map((e) => getComputedStyle(e).borderTopLeftRadius);
        return { off: [...new Set(off)], checked, corners: [...new Set(corners)] };
      }, ROLES);
      expect(found.checked).toBeGreaterThan(8);
      expect(found.off).toEqual([]);
      expect(found.corners.filter((c) => c !== '24px')).toEqual([]);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
}
