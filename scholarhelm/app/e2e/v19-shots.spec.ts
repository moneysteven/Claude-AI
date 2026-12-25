// Pictures and a pixel contrast check for the V19 background (owner,
// Wednesday 16 December 2026: "the background on the app when you open it,
// it's still white and it still looks blank ... I need it to look luxurious
// and perfect", then "Add to real app") into docs/design/v19/: 390 px wide,
// device scale 2, Day and Night. Runs only with V19_SHOTS=1 (otherwise
// skipped). Fake demo accounts only; nothing is changed.
//
// 25 December 2026: Stage 2 of the owner's master prompt removed the V19 light (the page is
// flat now); e2e/v23-shots.spec.ts is the current picture and contrast check. This one still
// runs, and text is measured only where a scrolling or clipping box lets it show.
//
// The contrast check looks at what is really painted: every line of text on
// the screen is measured against the pixels behind it (the light, the grain,
// the glass), with the drifting light stopped at eight points of its path,
// at the top of the screen and a screen further down each time. axe cannot
// see a background drawn by a CSS layer, so this is the check for V19.
// Text needs 4.5:1, large text 3:1, everywhere and at every point.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { getThrough, signInAsStudent, signInWithEmail } from './helpers';

const here = fileURLToPath(new URL('.', import.meta.url));
const shotDir = `${here}../../docs/design/v19`;
const PORT = Number(process.env.E2E_PORT ?? 4173);
const ON = process.env.V19_SHOTS === '1';
const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];
const { defaultBrowserType: _p, ...pixel7 } = devices['Pixel 7'];
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
// The PNG reader that ships inside Playwright (no extra package).
const { PNG } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle') as {
  PNG: { sync: { read(b: Buffer): { width: number; height: number; data: Buffer } } };
};

test.skip(!ON, 'pictures only when V19_SHOTS=1');
test.describe.configure({ mode: 'serial' });

type Found = { screen: string; scheme: Scheme; text: string; ratio: number; need: number; where: string; el: string };
const found: Found[] = [];

const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
// Eight points of the light's 70 second path (the animation runs from -23 s, both ways).
const TIMES = [47, 57, 67, 77, 87, 97, 107, 117].map((s) => s * 1000);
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
        // Only the part a scrolling or clipping box lets show (a row that scrolls sideways, hidden screen-reader text).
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

/** The lowest contrast of each line of text on screen now, over the eight points of the light's path. */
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
  for (const t of TIMES) {
    await page.evaluate((ms) => {
      for (const a of document.getAnimations()) if ((a as CSSAnimation).animationName === 'sh-drift') { a.pause(); a.currentTime = ms; }
    }, t);
    await page.waitForTimeout(60);
    const png = PNG.sync.read(await page.screenshot({ scale: 'css' }));
    runs.forEach((r, k) => {
      const m = (r.color.match(/[\d.]+/g) ?? []).map(Number);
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
      // The 3rd percentile: the worst of the background, past a stray hairline or a pixel of grain.
      low[k] = Math.min(low[k], vals[Math.floor(vals.length * 0.03)]);
    });
  }
  await page.evaluate(() => {
    const sheet = (window as unknown as { __hide: CSSStyleSheet }).__hide;
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== sheet);
  });
  await page.evaluate(() => { for (const a of document.getAnimations()) if ((a as CSSAnimation).animationName === 'sh-drift') a.play(); });
  return runs.map((r, k) => ({ text: r.text, ratio: +low[k].toFixed(2), need: r.large ? 3 : 4.5, where: r.where, el: r.el }));
}

async function check(page: Page, screen: string, scheme: Scheme) {
  await page.evaluate(() => window.scrollTo(0, 0));
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(250);
    for (const r of await measureView(page)) found.push({ screen, scheme, ...r });
    const more = await page.evaluate(() => { const y = scrollY; window.scrollBy(0, innerHeight - 160); return scrollY > y; });
    if (!more) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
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
  await page.screenshot({ path: `${shotDir}/${name}-${scheme === 'light' ? 'day' : 'night'}.png` });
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
  test(`v19 shots › welcome and sign-in (${scheme})`, async ({ browser }) => {
    const { ctx, page, errors } = await phone(browser, scheme);
    await page.goto('/sign-in');
    await page.evaluate(() => localStorage.removeItem('sh-signin-role'));
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible();
    await shot(page, 'welcome', scheme);
    await page.getByRole('button', { name: /^Parent\b/ }).click();
    await expect(page.getByRole('button', { name: 'Change role' })).toBeVisible();
    await shot(page, 'sign-in', scheme);
    expect(errors, 'console errors').toEqual([]);
    await ctx.close();
  });

  test(`v19 shots › parent (${scheme})`, async ({ browser }) => {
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

  test(`v19 shots › student (${scheme})`, async ({ browser }) => {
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
    test(`v19 shots › ${who} (${scheme})`, async ({ browser }) => {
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

test('v19 › every line of text reads at AA over the light', () => {
  mkdirSync(`${here}../test-results`, { recursive: true });
  writeFileSync(`${here}../test-results/v19-contrast.json`, JSON.stringify(found, null, 1));
  const lowest = (scheme: Scheme) => found.filter((f) => f.scheme === scheme).sort((a, b) => a.ratio / a.need - b.ratio / b.need).slice(0, 5);
  for (const scheme of SCHEMES) console.log(`${scheme}: lowest`, lowest(scheme).map((f) => `${f.ratio}:1 (needs ${f.need}) ${f.screen} ${f.where} "${f.text}"`).join(' | '));
  expect(found.length, 'text measured').toBeGreaterThan(100);
  expect(found.filter((f) => f.ratio < f.need).map((f) => `${f.scheme} ${f.screen} ${f.where} "${f.text}" ${f.ratio}:1, needs ${f.need}`)).toEqual([]);
});
