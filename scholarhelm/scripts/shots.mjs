/**
 * Screenshots for the stage report.
 *
 *   node scripts/shots.mjs [baseUrl]
 *
 * - Each mockup screen at 390×844 (device scale 2), light and dark:
 *     design/screens/<id>-<theme>.png
 * - Side by side with the approved mockup (mockup | light | dark):
 *     design/compare/<id>.png
 * - The screens most likely used on a laptop at 1280×800, light and dark:
 *     design/wide/<id>-<theme>.png
 * - The design page at 390 and 1280 wide, light and dark (full length, not kept in git;
 *   the static export is the page itself):
 *     design/page/design-page-<width>-<theme>.png
 *
 * Fonts: the render machine has no SF Pro, so the system font stack resolves to
 * Inter here, the same stand-in the mockups were rendered with. The app itself
 * bundles no fonts.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv[2] ?? 'http://localhost:5199/';
const only = process.argv[3];

const SCREENS = [
  ['signin', '01-sign-in.png'],
  ['parent-today', '02-parent-home.png'],
  ['child-detail', '03-child-detail.png'],
  ['parent-bus', '04-bus.png'],
  ['teacher-register', '05-teacher-register.png'],
  ['admin-today', '06-admin-overview.png'],
  ['signin-email', null],
  ['ministry-overview', null],
  ['ministry-attendance', null],
  ['ministry-transport', null],
  ['ministry-safety', null],
  ['ministry-reports', null],
];

mkdirSync(resolve(root, 'design/screens'), { recursive: true });
mkdirSync(resolve(root, 'design/compare'), { recursive: true });
mkdirSync(resolve(root, 'design/wide'), { recursive: true });
mkdirSync(resolve(root, 'design/page'), { recursive: true });

// Admin, teacher and Ministry screens are the ones likely to be opened on a laptop.
const WIDE = ['teacher-register', 'admin-today', 'ministry-overview', 'ministry-attendance', 'ministry-transport', 'ministry-safety', 'ministry-reports'];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

for (const [id, mockup] of SCREENS) {
  if (only && only !== id) continue;
  for (const theme of ['light', 'dark']) {
    await page.goto(`${base}#/s/${id}?chrome=1&theme=${theme}`);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
    await page.screenshot({ path: resolve(root, `design/screens/${id}-${theme}.png`) });
  }
  // Side by side: mockup | light | dark
  const img = (p) => `data:image/png;base64,${readFileSync(p).toString('base64')}`;
  const cells = [
    mockup ? ['Approved mockup', img(resolve(root, 'design/mockups', mockup))] : null,
    ['Rebuilt, light', img(resolve(root, `design/screens/${id}-light.png`))],
    ['Rebuilt, dark', img(resolve(root, `design/screens/${id}-dark.png`))],
  ].filter(Boolean);
  const html = `<!doctype html><html><body style="margin:0;background:#E6E8E6;font:600 14px Inter,system-ui;color:#0F1412">
    <div style="display:flex;gap:24px;padding:20px">${cells
      .map(([t, src]) => `<figure style="margin:0"><figcaption style="margin:0 0 8px">${t}</figcaption><img src="${src}" width="390" height="844" style="display:block;border-radius:24px;box-shadow:0 2px 12px rgba(0,0,0,.12)"></figure>`)
      .join('')}</div></body></html>`;
  const cmp = await ctx.newPage();
  await cmp.setViewportSize({ width: cells.length * 414 + 16, height: 920 });
  await cmp.setContent(html);
  await cmp.screenshot({ path: resolve(root, `design/compare/${id}.png`), fullPage: true });
  await cmp.close();
}

for (const id of WIDE) {
  if (only && only !== id) continue;
  for (const theme of ['light', 'dark']) {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(`${base}#/s/${id}?theme=${theme}`);
    await p.waitForLoadState('networkidle');
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(350);
    await p.screenshot({ path: resolve(root, `design/wide/${id}-${theme}.png`) });
    await p.close();
  }
}

if (!only || only === 'design') {
  for (const width of [390, 1280]) {
    for (const theme of ['light', 'dark']) {
      const p = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      p.on('pageerror', (e) => errors.push(String(e)));
      await p.goto(`${base}#/design?theme=${theme}`);
      await p.waitForLoadState('networkidle');
      await p.waitForTimeout(500);
      await p.screenshot({ path: resolve(root, `design/page/design-page-${width}-${theme}.png`), fullPage: true });
      await p.close();
    }
  }
}

await browser.close();
if (errors.length) {
  console.error('Console errors:\n' + errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Screenshots written. No console errors.');
}
