// Checkpoint 7 (owner, Monday 28 December 2026): "Safe areas: respect env(safe-area-inset-top/bottom),
// the Dynamic Island and the home indicator on every screen. 44pt minimum touch targets."
//
// A browser on a computer has no notch, so the app reads the insets through --sh-safe-* (styles.css),
// which also take --sh-test-safe-* when a test sets them. Here they stand in for an iPhone with a
// Dynamic Island and a home indicator:
//   portrait 390 x 844: 59px at the top, 34px at the bottom;
//   landscape 844 x 390: 59px at the left and right, 21px at the bottom.
// On every main screen of every role (and the signed-out screens), and in the sheets, nothing you can
// tap may sit in those bands: at the top of the page nothing is in the top band, scrolled to the end
// nothing is in the bottom band, and in landscape nothing is in the side bands (things in a sideways
// scrolling row are allowed past the edge, as the row scrolls them in). Every tap target is at least
// 44 by 44 (the same measure as the screen audit, e2e/audit-probe.js).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO_STUDENT, enterCode, getThrough, signInWithEmail } from './helpers';

const PROBE = readFileSync(path.join(import.meta.dirname, 'audit-probe.js'), 'utf8');
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

type Insets = { top: number; right: number; bottom: number; left: number };
const PORTRAIT = { size: { width: 390, height: 844 }, insets: { top: 59, right: 0, bottom: 34, left: 0 } };
const LANDSCAPE = { size: { width: 844, height: 390 }, insets: { top: 0, right: 59, bottom: 21, left: 59 } };

type Who = { key: string; email: string | null; code?: boolean; paths: string[]; sheets?: ((p: Page) => Promise<boolean>)[] };

/** Opens the Delete my account sheet in Settings. */
async function deleteSheet(p: Page) {
  if (!p.url().endsWith('/settings')) return false;
  await p.getByRole('button', { name: 'Delete my account' }).first().click();
  await expect(p.locator('dialog[open] [data-delete-step="about"]')).toBeVisible();
  return true;
}
/** Opens the family sheet behind the child pill on Home. */
async function familySheet(p: Page) {
  if (!p.url().endsWith('/today')) return false;
  const pill = p.locator('[data-child-pill], .sh-child-pill').first();
  if (!(await pill.isVisible().catch(() => false))) return false;
  await pill.click();
  await expect(p.locator('dialog[open] [data-family-sheet]')).toBeVisible();
  return true;
}

const PEOPLE: Who[] = [
  { key: 'signed out', email: null, paths: ['/sign-in', '/privacy-policy', '/forgot-password', '/set-up'] },
  { key: 'parent', email: 'demo.parent@demohigh.example', paths: ['/today', '/bus', '/marks', '/notes', '/settings', '/privacy', '/children', '/children/add', '/attendance', '/messages'], sheets: [familySheet, deleteSheet] },
  { key: 'student', email: DEMO_STUDENT, paths: ['/today', '/timetable', '/homework', '/notices', '/me', '/settings', '/bus'], sheets: [deleteSheet] },
  { key: 'teacher', email: 'demo.teacher@demohigh.example', paths: ['/today', '/register', '/classes', '/messages', '/more', '/settings'], sheets: [deleteSheet] },
  { key: 'school admin', email: 'demo.admin@demohigh.example', code: true, paths: ['/today', '/attendance', '/people', '/alerts', '/more', '/settings', '/buses', '/people/link-slip'], sheets: [deleteSheet] },
  { key: 'primary parent', email: 'demo.primary.parent@demoprimary.example', paths: ['/today', '/progress', '/notes', '/settings'] },
];

async function newPage(browser: Browser) {
  const ctx = await browser.newContext({ viewport: PORTRAIT.size, screen: PORTRAIT.size, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  // The insets, set again on every page load (the app's security policy allows no inline style tag,
  // so they go straight onto <html> as custom properties).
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
  await ctx.route(/tiles\.openfreemap\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  return { ctx, page: await ctx.newPage() };
}

async function setInsets(page: Page, i: Insets) {
  const v = { '--sh-test-safe-top': `${i.top}px`, '--sh-test-safe-right': `${i.right}px`, '--sh-test-safe-bottom': `${i.bottom}px`, '--sh-test-safe-left': `${i.left}px` };
  await page.evaluate((x) => {
    localStorage.setItem('sh-test-insets', JSON.stringify(x));
    for (const [k, val] of Object.entries(x)) document.documentElement.style.setProperty(k, val);
  }, v);
}

/** Everything tappable that sits in an inset band. `scope`: only inside this element (a sheet). */
async function inBands(page: Page, i: Insets, scope: string | null): Promise<string[]> {
  return page.evaluate(async ({ i, scope, probe }) => {
    // eslint-disable-next-line no-eval
    const audit = (0, eval)(`${probe}; __audit`) as { hidden(el: Element): boolean; srOnly(el: Element): boolean; describe(el: Element): string; inlineLink(el: Element): boolean };
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const root = scope ? document.querySelector(scope) : document;
    if (!root) return [`${scope} not found`];
    const scroller = scope ? (root as HTMLElement) : (document.scrollingElement as HTMLElement);
    const sel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"]';
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const sideScroller = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && p.scrollWidth > p.clientWidth + 1) return true;
      }
      return false;
    };
    const faults = new Set<string>();
    const look = (pass: 'top' | 'bottom') => {
      for (const el of root.querySelectorAll(sel)) {
        if (audit.hidden(el) || audit.srOnly(el)) continue;
        if (!scope && el.closest('dialog')) continue;
        const r = el.getBoundingClientRect();
        if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue; // off screen
        const name = audit.describe(el);
        if (pass === 'top' && i.top > 0 && r.top < i.top - 0.5) faults.add(`${name} in the top band (top ${Math.round(r.top)}px, inset ${i.top}px)`);
        if (pass === 'bottom' && i.bottom > 0 && r.bottom > vh - i.bottom + 0.5) faults.add(`${name} in the bottom band (bottom ${Math.round(r.bottom)}px of ${vh}, inset ${i.bottom}px)`);
        if ((i.left > 0 || i.right > 0) && !sideScroller(el)) {
          if (i.left > 0 && r.left < i.left - 0.5) faults.add(`${name} in the left band (left ${Math.round(r.left)}px, inset ${i.left}px)`);
          if (i.right > 0 && r.right > vw - i.right + 0.5) faults.add(`${name} in the right band (right ${Math.round(r.right)}px of ${vw}, inset ${i.right}px)`);
        }
      }
    };
    scroller.scrollTop = 0;
    await frame();
    look('top');
    // Scrolled to the end: the page, and any panel that scrolls on its own (the scanner, a long sheet).
    const panels = [scroller, ...[...root.querySelectorAll<HTMLElement>('*')].filter((el) => {
      const s = getComputedStyle(el);
      return (s.overflowY === 'auto' || s.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1 && (scope || !el.closest('dialog'));
    })];
    for (const el of panels) el.scrollTop = el.scrollHeight;
    await frame();
    look('bottom');
    for (const el of panels) el.scrollTop = 0;
    return [...faults];
  }, { i, scope, probe: PROBE });
}

async function smallTargets(page: Page): Promise<string[]> {
  const r = (await page.evaluate(`${PROBE}\n;__audit.page(false)`)) as { smallTargets: string[] };
  return r.smallTargets;
}

async function ready(page: Page, p: string) {
  await page.waitForFunction((x) => document.documentElement.getAttribute('data-ready') === x, p, { timeout: 20_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => undefined);
  await page.waitForTimeout(250);
}

for (const who of PEOPLE) {
  test(`safe areas › ${who.key}: nothing to tap under the notch, Dynamic Island or home indicator; 44pt targets`, async ({ browser }) => {
    test.setTimeout(300_000);
    const { ctx, page } = await newPage(browser);
    const faults: string[] = [];
    const sheetsSeen: string[] = [];
    try {
      await page.goto('/sign-in');
      await setInsets(page, PORTRAIT.insets);
      if (who.email) {
        await signInWithEmail(page, who.email);
        if (who.code) await enterCode(page);
        await getThrough(page);
      }
      for (const mode of [PORTRAIT, LANDSCAPE]) {
        const label = mode === PORTRAIT ? 'portrait' : 'landscape';
        await page.setViewportSize(mode.size);
        await setInsets(page, mode.insets);
        for (const p of who.paths) {
          await page.goto(p);
          await ready(page, p);
          for (const f of await inBands(page, mode.insets, null)) faults.push(`${label} ${p}: ${f}`);
          for (const f of await smallTargets(page)) faults.push(`${label} ${p}: small tap target ${f}`);
          for (const open of who.sheets ?? []) {
            if (!(await open(page).catch(() => false))) continue;
            sheetsSeen.push(`${label} ${open.name}`);
            await page.waitForTimeout(450); // the sheet's slide
            for (const f of await inBands(page, mode.insets, 'dialog[open]')) faults.push(`${label} ${p} (sheet): ${f}`);
            for (const f of await smallTargets(page)) faults.push(`${label} ${p} (sheet): small tap target ${f}`);
            await page.keyboard.press('Escape');
            await page.waitForTimeout(400);
          }
        }
      }
    } finally {
      await ctx.close();
    }
    expect(faults, faults.join('\n')).toEqual([]);
    // The sheets were really opened and checked, in both orientations.
    for (const open of who.sheets ?? []) {
      for (const label of ['portrait', 'landscape']) expect(sheetsSeen, `${open.name} was not opened (${label})`).toContain(`${label} ${open.name}`);
    }
  });
}
