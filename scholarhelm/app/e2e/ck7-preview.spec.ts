// Checkpoint 7 of the FINAL LOCKED DESIGN prompt (owner, 28 December 2026), in the preview file
// (docs/design/ScholarHelm-JA-demo.html). No server needed.
//  - Delete my account in Settings: the whole sheet (what goes, what the school keeps, confirm it's
//    you, type DELETE, a last confirm held for 900 ms), then "Demo account: nothing was deleted" (every account in
//    the preview is a test account); still signed in; the attempt is in the audit log.
//  - The Privacy Policy (the real app's own words, with the draft banner) from the welcome footer,
//    Settings and the sheet.
//  - Safe areas: with an iPhone's notch, Dynamic Island and home indicator stood in for (59px top,
//    34px bottom; 59px sides and 21px bottom in landscape), nothing to tap is in those bands on each
//    role's tabs and Settings, and every tap target is at least 44 by 44.
// With CK7_SHOTS=1 it also takes the preview pictures for docs/design/ck7/.
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { devices, expect, test, type Browser, type Locator, type Page } from '@playwright/test';

const FILE = `file://${path.resolve(import.meta.dirname, '../../docs/design/ScholarHelm-JA-demo.html')}`;
const POLICY = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../src/legal/privacy-policy.json'), 'utf8')) as { banner: string; sections: { heading: string }[] };
const PROBE = readFileSync(path.join(import.meta.dirname, 'audit-probe.js'), 'utf8');
const dir = path.resolve(import.meta.dirname, '../../docs/design/ck7');
const SHOTS = process.env.CK7_SHOTS === '1';
const { defaultBrowserType: _b, ...pixel7 } = devices['Pixel 7'];
const ROLE_INDEX = { parent: 0, student: 1, teacher: 2, admin: 3 } as const;
type Insets = { top: number; right: number; bottom: number; left: number };
const PORTRAIT = { size: { width: 390, height: 844 }, insets: { top: 59, right: 0, bottom: 34, left: 0 } };
const LANDSCAPE = { size: { width: 844, height: 390 }, insets: { top: 0, right: 59, bottom: 21, left: 59 } };

async function open(browser: Browser, role: keyof typeof ROLE_INDEX | null, scheme: 'light' | 'dark' = 'light') {
  const ctx = await browser.newContext({ ...pixel7, viewport: PORTRAIT.size, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
  await ctx.addInitScript(() => {
    const apply = () => {
      try {
        const v = JSON.parse(localStorage.getItem('sh-test-insets') ?? 'null') as Record<string, string> | null;
        if (v) for (const [k, val] of Object.entries(v)) document.documentElement.style.setProperty(k, val);
      } catch { /* ignore */ }
    };
    if (document.documentElement) apply();
    document.addEventListener('DOMContentLoaded', apply);
  });
  const page = await ctx.newPage();
  await page.route('https://tiles.openfreemap.org/**', (r) => r.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  if (role) {
    await page.getByRole('button', { name: /Westmoreland/ }).first().click();
    await page.getByText(/^High school$/).first().click();
    await page.getByRole('button', { name: /Little London High/ }).first().click();
    await page.getByRole('button', { name: { parent: /^Parent/, student: /^Student/, teacher: /^Teacher/, admin: /^School Admin/ }[role] }).first().click();
    await page.getByRole('button', { name: 'Test Accounts' }).first().click();
    await page.locator('.demo-acc-sheet button', { hasText: /^\s*Use\s*$/ }).nth(ROLE_INDEX[role]).click();
    await page.waitForTimeout(600);
  }
  return { ctx, page, errors };
}
const go = async (page: Page, view: string) => { await page.goto(`${FILE}#${view}`); await page.waitForTimeout(700); };
const hold = async (page: Page, loc: Locator) => {
  const b = (await loc.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(1100); await page.mouse.up();
};
const shot = async (page: Page, name: string) => { if (SHOTS) { mkdirSync(dir, { recursive: true }); await page.screenshot({ path: `${dir}/${name}.png` }); } };

async function setInsets(page: Page, i: Insets) {
  const v = { '--sh-test-safe-top': `${i.top}px`, '--sh-test-safe-right': `${i.right}px`, '--sh-test-safe-bottom': `${i.bottom}px`, '--sh-test-safe-left': `${i.left}px` };
  await page.evaluate((x) => { localStorage.setItem('sh-test-insets', JSON.stringify(x)); for (const [k, val] of Object.entries(x)) document.documentElement.style.setProperty(k, val); }, v);
}

/** Tappable things in the inset bands (the same rules as e2e/ck7-safe-areas.spec.ts); with a root, only inside it (an open sheet). */
async function inBands(page: Page, i: Insets, root?: string): Promise<string[]> {
  return page.evaluate(async ({ i, probe, root }) => {
    // eslint-disable-next-line no-eval
    const audit = (0, eval)(`${probe}; __audit`) as { hidden(el: Element): boolean; srOnly(el: Element): boolean; describe(el: Element): string };
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const sel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="switch"]';
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const sideScroller = (el: Element) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && p.scrollWidth > p.clientWidth + 1) return true; } return false; };
    const faults = new Set<string>();
    const look = (pass: 'top' | 'bottom') => {
      for (const el of (root ? document.querySelector(root) ?? document : document).querySelectorAll(sel)) {
        if (audit.hidden(el) || audit.srOnly(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
        const name = audit.describe(el);
        if (pass === 'top' && i.top > 0 && r.top < i.top - 0.5) faults.add(`${name} in the top band (top ${Math.round(r.top)}px)`);
        if (pass === 'bottom' && i.bottom > 0 && r.bottom > vh - i.bottom + 0.5) faults.add(`${name} in the bottom band (bottom ${Math.round(r.bottom)}px of ${vh})`);
        if (!sideScroller(el)) {
          if (i.left > 0 && r.left < i.left - 0.5) faults.add(`${name} in the left band (left ${Math.round(r.left)}px)`);
          if (i.right > 0 && r.right > vw - i.right + 0.5) faults.add(`${name} in the right band (right ${Math.round(r.right)}px of ${vw})`);
        }
      }
    };
    const panels = [document.scrollingElement as HTMLElement, ...[...document.querySelectorAll<HTMLElement>('*')].filter((el) => { const s = getComputedStyle(el); return (s.overflowY === 'auto' || s.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1; })];
    for (const el of panels) el.scrollTop = 0;
    await frame(); look('top');
    for (const el of panels) el.scrollTop = el.scrollHeight;
    await frame(); look('bottom');
    for (const el of panels) el.scrollTop = 0;
    return [...faults];
  }, { i, probe: PROBE, root });
}
const small = async (page: Page) => ((await page.evaluate(`${PROBE}\n;__audit.page(false)`)) as { smallTargets: string[] }).smallTargets;

async function throughTheSheet(page: Page, tag: string | null) {
  await go(page, 'settings');
  const row = page.locator('[data-v35-del="open"]');
  await row.scrollIntoViewIfNeeded();
  if (tag) await shot(page, `preview-settings-delete-row-${tag}`);
  await row.click();
  const sheet = page.locator('.v35-del-sheet');
  await expect(sheet.locator('[data-delete-step="about"]')).toBeVisible();
  await expect(sheet).toContainText('Deleted at once');
  await expect(sheet).toContainText('Kept by the school');
  await page.waitForTimeout(400);
  if (tag) await shot(page, `preview-delete-sheet-${tag}`);
  await sheet.getByRole('button', { name: 'Continue' }).click();
  await expect(sheet.locator('[data-delete-step="reauth"]')).toBeVisible();
  await sheet.getByLabel('Password').fill('not my password');
  await sheet.getByRole('button', { name: 'Confirm' }).click();
  await expect(sheet).toContainText("That password isn't right.");
  await sheet.getByLabel('Password').fill('ScholarHelm-2027-JA');
  if (tag) await shot(page, `preview-delete-reauth-${tag}`);
  await sheet.getByRole('button', { name: 'Confirm' }).click();
  await expect(sheet.locator('[data-delete-step="type"]')).toBeVisible();
  await expect(sheet).not.toContainText("That password isn't right."); // the earlier error is gone
  const next = sheet.getByRole('button', { name: 'Continue' });
  await sheet.getByLabel('Type DELETE to confirm').fill('delete');
  await expect(next).toBeDisabled();
  await sheet.getByLabel('Type DELETE to confirm').fill('DELETE');
  await expect(next).toBeEnabled();
  if (tag) await shot(page, `preview-delete-type-${tag}`);
  await next.click();
  await expect(sheet.locator('[data-delete-step="final"]')).toBeVisible();
  // Master fix Checkpoint 3 (owner): the last step is hold to confirm (900 ms); a quick tap does nothing.
  const yes = sheet.getByRole('button', { name: 'Yes, delete my account' });
  await yes.click();
  await expect(sheet.locator('[data-hold-hint][data-nudge]')).toBeVisible();
  await expect(sheet.locator('[data-delete-step="final"]')).toBeVisible();
  await hold(page, yes);
  await expect(sheet.locator('[data-delete-step="demo"]')).toBeVisible();
  await expect(sheet).toContainText('Demo account: nothing was deleted');
  if (tag) await shot(page, `preview-delete-done-${tag}`);
  return sheet;
}

test.describe('Preview: Checkpoint 7 (28 December 2026)', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`Delete my account: the whole sheet, then "Demo account: nothing was deleted" (${scheme === 'light' ? 'Day' : 'Night'})`, async ({ browser }) => {
      const { ctx, page, errors } = await open(browser, 'parent', scheme);
      const sheet = await throughTheSheet(page, scheme === 'light' ? 'day' : 'night');
      expect(await page.evaluate(() => (window as unknown as { __v35: { audits(): number } }).__v35.audits())).toBe(1);
      await sheet.getByRole('button', { name: 'Close' }).click();
      await go(page, 'settings');
      await expect(page.locator('[data-v35-del="open"]')).toBeVisible(); // still signed in
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }

  test('every role has Delete my account in Settings', async ({ browser }) => {
    for (const role of ['student', 'teacher', 'admin'] as const) {
      const { ctx, page, errors } = await open(browser, role);
      await go(page, 'settings');
      await expect(page.locator('[data-v35-del="open"]'), role).toBeVisible();
      await page.locator('[data-v35-del="open"]').click();
      await expect(page.locator('.v35-del-sheet [data-delete-step="about"]'), role).toBeVisible();
      if (role === 'student') await expect(page.locator('.v35-del-sheet')).toContainText('your parents are told');
      expect(errors, role).toEqual([]);
      await ctx.close();
    }
  });

  test('the Privacy Policy: the app\'s own words with the draft banner, from the welcome footer and Settings', async ({ browser }) => {
    for (const scheme of ['light', 'dark'] as const) {
      const { ctx, page, errors } = await open(browser, null, scheme);
      await page.getByRole('button', { name: 'Privacy Policy' }).first().click();
      const pp = page.locator('#v35-policy-page');
      await expect(pp).toBeVisible();
      await expect(pp).toContainText(POLICY.banner);
      for (const s of POLICY.sections) await expect(pp.getByRole('heading', { name: s.heading })).toBeVisible();
      await shot(page, `preview-privacy-policy-${scheme === 'light' ? 'day' : 'night'}`);
      await pp.getByRole('button', { name: 'Close' }).click();
      await expect(pp).toHaveCount(0);
      expect(errors).toEqual([]);
      await ctx.close();
    }
    const { ctx, page } = await open(browser, 'parent');
    await go(page, 'settings');
    await page.locator('#v35-delete [data-v35-policy]').click();
    await expect(page.locator('#v35-policy-page')).toContainText(POLICY.banner);
    await ctx.close();
  });

  for (const role of ['parent', 'student', 'teacher', 'admin'] as const) {
    test(`safe areas › ${role}: nothing to tap under the notch, Dynamic Island or home indicator; 44pt targets`, async ({ browser }) => {
      test.setTimeout(180_000);
      const { ctx, page } = await open(browser, role);
      const tabs = await page.evaluate(() => (window as unknown as { __v35: { tabs(): string[] } }).__v35.tabs());
      const faults: string[] = [];
      for (const mode of [PORTRAIT, LANDSCAPE]) {
        const label = mode === PORTRAIT ? 'portrait' : 'landscape';
        await page.setViewportSize(mode.size);
        await setInsets(page, mode.insets);
        for (const view of [...tabs, 'settings']) {
          await go(page, view);
          for (const f of await inBands(page, mode.insets)) faults.push(`${label} #${view}: ${f}`);
          for (const f of await small(page)) faults.push(`${label} #${view}: small tap target ${f}`);
        }
        await go(page, 'settings');
        await page.locator('[data-v35-del="open"]').click();
        await page.waitForTimeout(450);
        for (const f of await inBands(page, mode.insets, '.v35-del-sheet')) faults.push(`${label} delete sheet: ${f}`);
        for (const f of await small(page)) faults.push(`${label} delete sheet: small tap target ${f}`);
        await page.locator('.v35-del-sheet .sso-cancel').click();
        await page.waitForTimeout(400);
      }
      expect(faults, faults.join('\n')).toEqual([]);
      await ctx.close();
    });
  }
});
