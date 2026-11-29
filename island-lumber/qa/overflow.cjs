// No horizontal overflow at 360, 390, 768, 1024, 1440 and 1920 (7.5), on every page, scrolled
// through so every pinned and revealed state is laid out, with real (classic) scrollbars on the
// desktop widths. The root clips overflow-x, so besides scrollWidth === clientWidth (the layout
// width beside the scrollbar) this also reports any element that pokes past it (the intended
// horizontal scrollers and moving type are excluded). Also: 44 px touch targets on phones.
//   node qa/overflow.cjs [baseURL]
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.argv[2] || 'http://localhost:4173';
const WIDTHS = [360, 390, 768, 1024, 1440, 1920];
const PAGES = ['/', '/products/', '/pro/', '/careers/', '/404.html'];
const INTENDED = '.yard__track, .rail__track, .walk__big, .trees__big, .visit__map, .pl, .menu, .lb, .gl-canvas, .leaks, .cursor, .delivery__truck, .ft__seal, svg, .sr-only, .skip';
const lines = [];
const log = (s) => { lines.push(s); console.log(s); };

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ignoreDefaultArgs: ['--hide-scrollbars'] });
  let failures = 0;
  for (const w of WIDTHS) {
    const phone = w < 900;
    const ctx = await browser.newContext(phone
      ? { viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: w, height: 900 } });
    for (const p of PAGES) {
      const page = await ctx.newPage();
      await page.goto(`${BASE}${p}?mode=${phone ? 'touch' : 'lite'}`, { waitUntil: 'load' });
      await page.waitForFunction(() => !document.querySelector('[data-preloader]'), null, { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(600);
      const H = await page.evaluate(() => document.documentElement.scrollHeight);
      const found = new Set();
      let maxScroll = 0;
      let layoutW = 0;
      for (let y = 0; y <= H; y += 700) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await page.waitForTimeout(90);
        const r = await page.evaluate((INTENDED) => {
          const W = document.documentElement.clientWidth;
          const out = [];
          for (const el of document.querySelectorAll('body *')) {
            if (el.closest(INTENDED)) continue;
            const b = el.getBoundingClientRect();
            if (!b.width || !b.height) continue;
            if (b.right > W + 1 || b.left < -1) out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/)[0]}` : ''}`);
          }
          return { sw: document.documentElement.scrollWidth, cw: W, out: out.slice(0, 8) };
        }, INTENDED);
        maxScroll = Math.max(maxScroll, r.sw);
        layoutW = r.cw;
        r.out.forEach((x) => found.add(x));
      }
      // 44 px targets for controls that are not links inside running text.
      let small = [];
      if (phone) {
        small = await page.evaluate(() => [...document.querySelectorAll('a[href], button, input, select, textarea, [role="button"]')]
          .filter((el) => el.getClientRects().length && !el.closest('p, li, figcaption, .sr-only, .skip, [hidden], .pl') && getComputedStyle(el).visibility !== 'hidden')
          .map((el) => ({ el, b: el.getBoundingClientRect() }))
          .filter(({ el, b }) => (b.height < 44 || b.width < 44) && !(el.type === 'radio' && el.closest('label')))
          .map(({ el, b }) => `${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(' ')[0]}` : ''} ${Math.round(b.width)}x${Math.round(b.height)}`)
          .slice(0, 8));
      }
      const ok = maxScroll === layoutW && !found.size && !small.length;
      if (!ok) failures++;
      log(`${ok ? 'PASS' : 'FAIL'}  ${String(w).padStart(4)}  ${p.padEnd(12)} scrollWidth=${maxScroll} layout=${layoutW}${found.size ? `  outside: ${[...found].join(', ')}` : ''}${small.length ? `  small targets: ${small.join('; ')}` : ''}`);
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
  log(`\n${failures ? `${failures} page/width combinations failed` : 'All widths pass: no horizontal overflow, 44 px targets on phones.'}`);
  fs.writeFileSync(path.join(__dirname, 'overflow.txt'), `${lines.join('\n')}\n`);
  process.exit(failures ? 1 : 0);
})();
