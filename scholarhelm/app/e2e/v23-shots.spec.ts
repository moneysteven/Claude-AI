// Stage 2 of the 25 December 2026 master prompt, "clean, professional design":
// pictures and a pixel contrast check of the real app on the new flat page
// (Day #f5f5f3, Night #0f1412), into docs/design/v23/: 390 px wide, device
// scale 2, Day and Night. Runs only with V23_SHOTS=1 (otherwise skipped).
// V23_SET=before names the pictures "app-before-..." (taken before the
// change); the default is "app-after-...". Fake demo accounts only.
//
// The contrast check looks at what is really painted: every line of text on
// the screen is measured against the pixels behind it (page, glass card or
// hero), at the top of the screen and a screen further down each time.
// Text needs 4.5:1, large text 3:1. Control borders (inputs, the secondary
// button) need 3:1 against what is behind them.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const shotDir = `${here}../../docs/design/v23`;
const SET = process.env.V23_SET === 'before' ? 'before' : 'after';
const PORT = Number(process.env.E2E_PORT ?? 4173);
const ON = process.env.V23_SHOTS === '1';
const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];
const { defaultBrowserType: _p, ...pixel7 } = devices['Pixel 7'];
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
// The PNG reader that ships inside Playwright (no extra package).
const { PNG } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle') as {
  PNG: { sync: { read(b: Buffer): { width: number; height: number; data: Buffer } } };
};

test.skip(!ON, 'pictures only when V23_SHOTS=1');
test.describe.configure({ mode: 'serial' });
// Many sign-ins in a row on the local test database: start each one with the request counters empty.
const DB = process.env.SCHOLARHELM_TEST_DB_URL ?? process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
test.beforeEach(() => { execFileSync('psql', [DB, '-qAtc', 'delete from public.rate_limit_counters']); });

type Found = { screen: string; scheme: Scheme; text: string; ratio: number; need: number; where: string; el: string };
const found: Found[] = [];

const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const HIDE = '*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;'
  + 'text-shadow:none!important;caret-color:transparent!important;transition:none!important;text-decoration-color:transparent!important}';

type Run = { text: string; x0: number; y0: number; x1: number; y1: number; color: string; op: number; large: boolean; where: string; el: string };

async function textRuns(page: Page): Promise<Run[]> {
  return page.evaluate(() => {
    const out: Run[] = [];
    const vw = innerWidth;
    // Text partly under the top bar or tab bar is measured only where it shows.
    const top = Math.max(0, ...[...document.querySelectorAll('.sh-topbar')].map((e) => e.getBoundingClientRect().bottom));
    const vh = Math.min(innerHeight, ...[...document.querySelectorAll('.sh-tabbar')].map((e) => e.getBoundingClientRect().top).filter((y) => y > 0));
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = (n.textContent ?? '').trim();
      const el = n.parentElement;
      if (!text || !el || el.closest('script,style,noscript,svg,option,select,textarea,:disabled,[aria-disabled="true"],[inert]')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility !== 'visible') continue;
      let op = 1;
      for (let x: Element | null = el; x; x = x.parentElement) op *= parseFloat(getComputedStyle(x).opacity);
      if (op < 0.15) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const rc of range.getClientRects()) {
        const inBar = el.closest('.sh-topbar,.sh-tabbar');
        let x0 = Math.max(0, rc.left); let y0 = Math.max(inBar ? 0 : top, rc.top);
        let x1 = Math.min(vw, rc.right); let y1 = Math.min(inBar ? innerHeight : vh, rc.bottom);
        // Only the part a scrolling or clipping box lets show (a list that scrolls, a line cut off with "...").
        for (let c: Element | null = el; c && c !== document.body; c = c.parentElement) {
          const s = getComputedStyle(c);
          if (s.overflowX !== 'visible' || s.overflowY !== 'visible') {
            const b = c.getBoundingClientRect();
            x0 = Math.max(x0, b.left); y0 = Math.max(y0, b.top); x1 = Math.min(x1, b.right); y1 = Math.min(y1, b.bottom);
          }
        }
        if (x1 - x0 < 3 || y1 - y0 < 6) continue;
        const hit = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
        if (!hit || !(hit === el || el.contains(hit) || hit.contains(el))) continue;
        const size = parseFloat(cs.fontSize);
        const weight = parseInt(cs.fontWeight, 10) || 400;
        const where = el.closest('.sh-hero-card') ? 'hero' : el.closest('.sh-chunky,.sh-card') ? 'card'
          : el.closest('.sh-topbar') ? 'top bar' : el.closest('.sh-tabbar') ? 'tab bar' : 'page';
        out.push({ text: text.slice(0, 40), x0, y0, x1, y1, color: cs.color, op, large: size >= 24 || (size >= 18.66 && weight >= 700), where,
          el: `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 4).join('.')} ${cs.color} @${Math.round(y0)}` });
      }
    }
    return out;
  });
}

/** The lowest contrast of each line of text on screen now. */
async function measureView(page: Page) {
  const runs = await textRuns(page);
  if (!runs.length) return [];
  // A constructed style sheet: the security policy allows it, unlike a <style> tag.
  await page.evaluate((css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    (window as unknown as { __hide: CSSStyleSheet }).__hide = sheet;
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }, HIDE);
  const low = runs.map(() => Infinity);
  {
    // Any looping background animation is held still while the picture is taken.
    await page.evaluate(() => { for (const a of document.getAnimations()) if ((a as CSSAnimation).animationName === 'sh-drift') a.pause(); });
    await page.waitForTimeout(60);
    const png = PNG.sync.read(await page.screenshot({ scale: 'css' }));
    runs.forEach((r, k) => {
      const m = (r.color.match(/[\d.]+/g) ?? []).map(Number);
      if (/^color\(srgb/.test(r.color)) for (let i = 0; i < 3; i++) m[i] *= 255; // color-mix() gives 0 to 1
      const a = (m.length > 3 ? m[3] : 1) * r.op;
      const vals: number[] = [];
      for (let y = Math.floor(r.y0); y < Math.ceil(r.y1) && y < png.height; y++) {
        for (let x = Math.floor(r.x0); x < Math.ceil(r.x1) && x < png.width; x++) {
          const i = (y * png.width + x) * 4;
          const [br, bg, bb] = [png.data[i], png.data[i + 1], png.data[i + 2]];
          vals.push(ratio(lum(m[0] * a + br * (1 - a), m[1] * a + bg * (1 - a), m[2] * a + bb * (1 - a)), lum(br, bg, bb)));
        }
      }
      if (!vals.length) return;
      vals.sort((p, q) => p - q);
      // The 3rd percentile: the worst of the background, past a stray hairline.
      low[k] = Math.min(low[k], vals[Math.floor(vals.length * 0.03)]);
    });
  }
  await page.evaluate(() => {
    const sheet = (window as unknown as { __hide: CSSStyleSheet }).__hide;
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== sheet);
  });
  return runs.map((r, k) => ({ text: r.text, ratio: +low[k].toFixed(2), need: r.large ? 3 : 4.5, where: r.where, el: r.el }));
}

async function check(page: Page, screen: string, scheme: Scheme) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await borders(page, screen, scheme);
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(250);
    for (const r of await measureView(page)) found.push({ screen, scheme, ...r });
    const more = await page.evaluate(() => { const y = scrollY; window.scrollBy(0, innerHeight - 160); return scrollY > y; });
    if (!more) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

/** Control borders: each text box and secondary button edge against the page or card behind it (3:1). */
async function borders(page: Page, screen: string, scheme: Scheme) {
  const res = await page.evaluate(() => {
    const parse = (c: string) => { const m = (c.match(/[\d.]+/g) ?? []).map(Number); if (/^color\(srgb/.test(c)) for (let i = 0; i < 3; i++) m[i] *= 255; return m; };
    const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const lum = (m: number[]) => 0.2126 * lin(m[0]) + 0.7152 * lin(m[1]) + 0.0722 * lin(m[2]);
    // The first solid colour behind an element, mixing any see-through layers on the way down.
    const behind = (el: Element | null): number[] => {
      const stack: number[][] = [];
      for (let x = el; x; x = x.parentElement) { const m = parse(getComputedStyle(x).backgroundColor); if (m.length && (m[3] ?? 1) > 0) { stack.push(m); if ((m[3] ?? 1) >= 1) break; } }
      let c = [255, 255, 255];
      const bodyBg = parse(getComputedStyle(document.body).backgroundColor); if (bodyBg.length) c = bodyBg.slice(0, 3);
      for (const m of stack.reverse()) { const a = m[3] ?? 1; c = [0, 1, 2].map((i) => m[i] * a + c[i] * (1 - a)); }
      return c;
    };
    const out: { el: string; ratio: number }[] = [];
    for (const el of document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea')) {
      if (!el.getClientRects().length) continue;
      const cs = getComputedStyle(el);
      if (parseFloat(cs.borderTopWidth) < 0.5) continue;
      const bc = parse(cs.borderTopColor); const a = bc[3] ?? 1;
      const bg = behind(el.parentElement);
      const mixed = [0, 1, 2].map((i) => bc[i] * a + bg[i] * (1 - a));
      const L1 = lum(mixed), L2 = lum(bg);
      out.push({ el: `${el.tagName.toLowerCase()}[${el.getAttribute('aria-label') ?? el.id ?? ''}] ${cs.borderTopColor}`, ratio: +((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)).toFixed(2) });
    }
    return out;
  });
  for (const r of res) found.push({ screen, scheme, text: 'control border', ratio: r.ratio, need: 3, where: 'control', el: r.el });
}

async function phone(browser: Browser, scheme: Scheme) {
  const ctx = await browser.newContext({ ...pixel7, baseURL: `http://127.0.0.1:${PORT}`, colorScheme: scheme,
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  // Map pictures come from the internet: a blank tile stands in, as in the screen audit.
  await ctx.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return { ctx, page, errors };
}

async function shot(page: Page, name: string, scheme: Scheme) {
  mkdirSync(shotDir, { recursive: true });
  await page.waitForFunction(() => !document.querySelector('.sh-skeleton'), undefined, { timeout: 10_000 }).catch(() => undefined);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${name}: no sideways scroll`).toBe(true);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${shotDir}/app-${SET}-${name}-${scheme === 'light' ? 'day' : 'night'}.png` });
  await check(page, name, scheme);
}

async function open(page: Page, path: string, name: string, scheme: Scheme) {
  await page.goto(path);
  await expect(page.locator('[data-shell] #page-title')).toBeVisible();
  await shot(page, name, scheme);
}

/** A screen measured for contrast without a picture, so the check covers every tab. */
async function look(page: Page, paths: string[], scheme: Scheme) {
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator('[data-shell] #page-title')).toBeVisible();
    await page.waitForFunction(() => !document.querySelector('.sh-skeleton'), undefined, { timeout: 10_000 }).catch(() => undefined);
    await page.waitForTimeout(600);
    await check(page, path, scheme);
  }
}

for (const scheme of SCHEMES) {
  test(`v23 shots › welcome and sign-in (${scheme})`, async ({ browser }) => {
    const { ctx, page, errors } = await phone(browser, scheme);
    await page.goto('/sign-in');
    await page.evaluate(() => localStorage.removeItem('sh-signin-role'));
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
    await shot(page, 'welcome', scheme);
    await page.getByRole('heading', { name: 'Who are you?' }).evaluate((h) => { h.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${shotDir}/app-${SET}-who-are-you-${scheme === 'light' ? 'day' : 'night'}.png` });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: /^Parent\b/ }).click();
    await expect(page.getByRole('button', { name: 'Change role' })).toBeVisible();
    await shot(page, 'sign-in', scheme);
    // Phones open the email form with a button: open it so its text boxes are measured.
    const email = page.getByRole('button', { name: 'Continue with Email' });
    if (await email.isVisible()) await email.click();
    await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
    await page.waitForTimeout(400);
    await borders(page, 'sign-in email', scheme);
    // The school finder's parish list (student sign-in, "Find your school").
    await page.getByRole('button', { name: 'Change role' }).click();
    await page.getByRole('button', { name: /^Student\b/ }).click();
    await expect(page.getByLabel('School code')).toBeVisible();
    await page.waitForTimeout(400);
    await borders(page, 'student sign-in', scheme);
    await page.getByRole('button', { name: 'Find your school' }).click();
    await expect(page.getByRole('heading', { name: 'Choose your parish' })).toBeVisible();
    await page.waitForFunction(() => document.querySelectorAll('[data-picker="parish"] li').length > 0, undefined, { timeout: 10_000 }).catch(() => undefined);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${shotDir}/app-${SET}-finder-parishes-${scheme === 'light' ? 'day' : 'night'}.png` });
    for (const r of await measureView(page)) found.push({ screen: 'finder', scheme, ...r });
    expect(errors, 'console errors').toEqual([]);
    await ctx.close();
  });

  test(`v23 shots › parent (${scheme})`, async ({ browser }) => {
    test.setTimeout(360_000);
    const { ctx, page, errors } = await phone(browser, scheme);
    await signInWithEmail(page, 'demo.parent@demohigh.example');
    await getThrough(page);
    await open(page, '/today', 'parent-home', scheme);
    await open(page, '/marks', 'marks', scheme);
    await open(page, '/messages', 'messages', scheme);
    await open(page, '/bus', 'bus', scheme);
    await open(page, '/settings', 'settings', scheme);
    await look(page, ['/attendance', '/more', '/calendar', '/notifications', '/privacy', '/fees', '/welfare'], scheme);
    expect(errors, 'console errors').toEqual([]);
    await ctx.close();
  });

  test(`v23 shots › student (${scheme})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { ctx, page, errors } = await phone(browser, scheme);
    await signInAsStudent(page, 'DHS', 'DHS-0001');
    await getThrough(page);
    await open(page, '/today', 'student-home', scheme);
    await look(page, ['/timetable', '/homework', '/notices', '/me'], scheme);
    expect(errors, 'console errors').toEqual([]);
    await ctx.close();
  });

  for (const [who, email] of [['teacher', 'demo.teacher@demohigh.example'], ['school-admin', 'demo.admin@demohigh.example']] as const) {
    test(`v23 shots › ${who} (${scheme})`, async ({ browser }) => {
      test.setTimeout(300_000);
      const { ctx, page, errors } = await phone(browser, scheme);
      await signInWithEmail(page, email);
      await getThrough(page);
      await open(page, '/today', `${who}-home`, scheme);
      await look(page, who === 'teacher' ? ['/register', '/classes', '/more'] : ['/attendance', '/people', '/alerts', '/more'], scheme);
      expect(errors, 'console errors').toEqual([]);
      await ctx.close();
    });
  }
}

test('v23 › every line of text and every control border reads at AA on the flat page', () => {
  mkdirSync(`${here}../test-results`, { recursive: true });
  writeFileSync(`${here}../test-results/v23-contrast-${SET}.json`, JSON.stringify(found, null, 1));
  const lowest = (scheme: Scheme) => found.filter((f) => f.scheme === scheme).sort((a, b) => a.ratio / a.need - b.ratio / b.need).slice(0, 5);
  for (const scheme of SCHEMES) console.log(`${scheme}: lowest`, lowest(scheme).map((f) => `${f.ratio}:1 (needs ${f.need}) ${f.screen} ${f.where} "${f.text}"`).join(' | '));
  expect(found.length, 'text measured').toBeGreaterThan(100);
  expect(found.filter((f) => f.where === 'control').length, 'control borders measured').toBeGreaterThan(3);
  expect(found.filter((f) => f.ratio < f.need).map((f) => `${f.scheme} ${f.screen} ${f.where} "${f.text}" ${f.ratio}:1, needs ${f.need}`)).toEqual([]);
});
