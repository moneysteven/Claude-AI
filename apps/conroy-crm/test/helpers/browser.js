// Playwright for the end-to-end tests (PHASE-1-BRIEF.md §9.4). Playwright is preinstalled on the machine, not a
// dependency of the app. Every context fails the test on any request to a host other than localhost.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);

export const SIZES = Object.freeze({
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  desktop: { viewport: { width: 1440, height: 900 } },
});

export function launch() {
  return require('playwright').chromium.launch();
}

// → { context, offHost: [urls], consoleErrors: [] }
export async function newContext(browser, size) {
  const context = await browser.newContext({ ...SIZES[size], locale: 'en-JM', timezoneId: 'America/Jamaica' });
  const offHost = [];
  await context.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.protocol === 'data:' || u.protocol === 'blob:' || u.hostname === 'localhost' || u.hostname === '127.0.0.1') return route.continue();
    offHost.push(u.href);
    return route.abort();
  });
  return { context, offHost };
}

export function screenshotDir() {
  const d = process.env.CRM_SCREENSHOT_DIR || join(tmpdir(), 'crm-screenshots');
  mkdirSync(d, { recursive: true });
  return d;
}

// The layout rules every screen keeps (UI.md §0, §20): no sideways scrolling, tap targets at least 44 × 44 px, text
// in boxes at least 16 px, accent text contrast at least 4.5 : 1, and every control reachable by keyboard.
export async function layoutProblems(page) {
  return page.evaluate(() => {
    const problems = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > window.innerWidth + 1) problems.push(`sideways scroll: ${doc.scrollWidth} > ${window.innerWidth}`);
    const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    for (const el of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button]')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      const inlineLink = el.tagName === 'A' && !el.classList.contains('btn') && getComputedStyle(el).display === 'inline';
      if (!inlineLink && (r.width < 44 || r.height < 44)) problems.push(`small tap target: ${el.tagName} "${(el.textContent || '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName) && parseFloat(getComputedStyle(el).fontSize) < 16) problems.push(`small text in a box: ${el.name || el.id}`);
      if (el.tabIndex < 0 && !el.disabled) problems.push(`not reachable by keyboard: ${el.tagName}`);
    }
    const lum = (rgb) => {
      const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    // Text on the accent colour: the main buttons and the initials mark in the header.
    for (const el of document.querySelectorAll('.btn-main, .brand-mark')) {
      if (!visible(el)) continue;
      const cs = getComputedStyle(el);
      const a = lum(cs.color), b = lum(cs.backgroundColor);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) problems.push(`low contrast on "${el.textContent.trim().slice(0, 30)}": ${ratio.toFixed(2)}`);
    }
    return problems;
  });
}

// Tabs through the page and returns the controls reached, to check every visible control can be reached by keyboard.
// A disabled control (a "Send a new code" still counting down) cannot be used, so it is not expected to be reached;
// nor can a control behind an open dialog (the page is inert while the code panel is open).
export async function keyboardReach(page, max = 40) {
  const reached = new Set();
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const id = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      if (!el.dataset.kbd) el.dataset.kbd = String(Math.random()).slice(2);
      return el.dataset.kbd;
    });
    if (id) reached.add(id);
  }
  const all = await page.evaluate(() => [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea')]
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.disabled && !el.closest('[inert]'); })
    .map((el) => ({ id: el.dataset.kbd || null, text: (el.textContent || el.name || '').trim().slice(0, 30) })));
  return all.filter((x) => !x.id || !reached.has(x.id)).map((x) => x.text);
}
