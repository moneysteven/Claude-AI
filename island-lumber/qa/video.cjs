// Scroll-through recordings (7.3a): desktop 1440x900 for about 60 s and mobile 390x844 (isMobile,
// hasTouch, deviceScaleFactor 3) for about 45 s, smooth wheel steps, into qa/video/.
//   node qa/video.cjs [baseURL]
// Recorded headless with a software GPU (SwiftShader), so frame pacing in these files is slower
// than on a real device; they show the choreography, not the device frame rate.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.argv[2] || 'http://localhost:4173';
const OUT = path.join(__dirname, 'video');
const RUNS = [
  { name: 'desktop-1440x900', seconds: 60, url: '/?mode=full', ctx: { viewport: { width: 1440, height: 900 } } },
  { name: 'mobile-390x844', seconds: 45, url: '/?mode=touch', ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const run of RUNS) {
    const tmp = path.join(OUT, `.tmp-${run.name}`);
    const ctx = await browser.newContext({ ...run.ctx, recordVideo: { dir: tmp, size: run.ctx.viewport } });
    // Screenshots show overlay scrollbars (as on macOS and phones): headless Chromium hides the
    // scrollbar but would still reserve its gutter (html { scrollbar-gutter: stable }).
    await ctx.addInitScript(() => {
      const s = new CSSStyleSheet();
      s.replaceSync('html { scrollbar-gutter: auto !important; }');
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, s];
    });
    const page = await ctx.newPage();
    const t0 = Date.now();
    await page.goto(`${BASE}${run.url}`, { waitUntil: 'commit' });
    await page.waitForFunction(() => !document.querySelector('[data-preloader]'), null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1800);
    if (!run.ctx.isMobile) await page.mouse.move(run.ctx.viewport.width * 0.62, run.ctx.viewport.height * 0.42, { steps: 12 });
    await page.waitForTimeout(800);
    const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const left = run.seconds * 1000 - (Date.now() - t0);
    const stepMs = 110;
    const steps = Math.max(40, Math.floor(left / stepMs));
    const delta = H / steps;
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, delta);
      await page.waitForTimeout(stepMs);
    }
    await page.waitForTimeout(1500);
    const video = page.video();
    await ctx.close();
    const src = await video.path();
    const dest = path.join(OUT, `${run.name}.webm`);
    fs.renameSync(src, dest);
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(`${dest}  ${((Date.now() - t0) / 1000).toFixed(0)} s, ${(fs.statSync(dest).size / 1e6).toFixed(1)} MB`);
  }
  await browser.close();
})();
