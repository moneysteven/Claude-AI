// Screenshots at the brief's moments (7.3b), desktop 1440x900 and mobile 390x844, in three runs:
// normal, reducedMotion "reduce", and WebGL disabled (7.3c). Every capture also logs horizontal
// overflow and console errors to qa/screenshots/checks.txt.
//   npm run build && npm run preview &   then   node qa/shots.cjs [baseURL]
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.argv[2] || 'http://localhost:4173';
const OUT = path.join(__dirname, 'screenshots');
const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const NO_GL_ARGS = ['--disable-gpu', '--disable-webgl', '--disable-webgl2', '--disable-3d-apis'];
const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};
const checks = [];
const log = (line) => { checks.push(line); console.log(line); };

async function pinRange(page, sel) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const spacer = el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : null;
    const top = (spacer || el).getBoundingClientRect().top + scrollY;
    const len = spacer ? spacer.offsetHeight - el.offsetHeight : 0;
    return { top, len };
  }, sel);
}
const scrollTo = (page, y) => page.evaluate((y) => window.scrollTo(0, y), Math.max(0, Math.round(y)));
async function settle(page, ms = 1100) { await page.waitForTimeout(ms); }
async function overflow(page) {
  return page.evaluate(() => {
    const W = innerWidth;
    const bad = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('.yard__track, .rail__track, .walk__big, .trees__big, .visit__map, .pl, .menu, .lb, .gl-canvas, .leaks, .cursor, .delivery__truck, .ft__seal, svg')) continue;
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > W + 1 || r.left < -1) && getComputedStyle(el).position !== 'fixed') bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`);
      if (bad.length > 6) break;
    }
    return { scrollWidth: document.documentElement.scrollWidth, innerWidth: W, bad };
  });
}

async function run(variant, vpName) {
  const browser = await chromium.launch({ args: variant === 'nogl' ? NO_GL_ARGS : GL_ARGS });
  const opts = { ...VIEWPORTS[vpName] };
  if (variant === 'reduced') opts.reducedMotion = 'reduce';
  const ctx = await browser.newContext(opts);
  // Screenshots show overlay scrollbars (as on macOS and phones): headless Chromium hides the
  // scrollbar but would still reserve its gutter (html { scrollbar-gutter: stable }).
  await ctx.addInitScript(() => {
    const s = new CSSStyleSheet();
    s.replaceSync('html { scrollbar-gutter: auto !important; }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, s];
  });
  const page = await ctx.newPage();
  // Record (in the page) the moment the preloader script takes over, to time the first two shots.
  await page.addInitScript(() => {
    new MutationObserver((list, obs) => {
      const pl = document.querySelector('.pl.is-js');
      if (pl) { window.__plStart = performance.now(); obs.disconnect(); }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const dir = path.join(OUT, variant);
  fs.mkdirSync(dir, { recursive: true });
  const mobile = vpName === 'mobile';
  // Normal runs force the mode the device would get, so the slow software GPU here cannot trip the
  // fps watchdog (it would switch to lite and the shots would not show the full build).
  const q = variant === 'normal' ? `?mode=${mobile ? 'touch' : 'full'}` : '';
  const shot = async (name) => {
    const f = path.join(dir, `${vpName}-${name}.jpg`);
    await page.screenshot({ path: f, type: 'jpeg', quality: 78 });
    const o = await overflow(page);
    log(`${variant.padEnd(7)} ${vpName.padEnd(7)} ${name.padEnd(16)} scrollWidth=${o.scrollWidth}/${o.innerWidth}${o.bad.length ? ` OUTSIDE: ${o.bad.join(', ')}` : ''}`);
  };

  // ?qa-hold freezes the page's animations exactly 1.0 s and 2.6 s into the preloader, so the
  // capture time (a few hundred ms here) does not matter. Each in a fresh tab (new session).
  const join = q ? '&' : '?';
  for (const [ms, name] of [[1000, '01-preloader-draw'], [2600, '02-kerf-split']]) {
    const held = await ctx.newPage();
    await held.goto(`${BASE}/${q}${join}qa-hold=${ms}`, { waitUntil: 'commit' });
    await held.waitForFunction(() => document.documentElement.dataset.qaHeld, null, { timeout: 20000 }).catch(() => {});
    await held.waitForTimeout(300);
    await held.screenshot({ path: path.join(dir, `${vpName}-${name}.jpg`), type: 'jpeg', quality: 78 });
    log(`${variant.padEnd(7)} ${vpName.padEnd(7)} ${name.padEnd(16)} (held at ${ms} ms)`);
    await held.close();
  }
  await page.goto(`${BASE}/${q}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => !document.querySelector('[data-preloader]'), null, { timeout: 15000 }).catch(() => {});
  // The mode the page settled on (a device without a usable GPU drops to lite at start-up).
  const mode = await page.evaluate(() => document.documentElement.dataset.mode).catch(() => '?');
  await settle(page, 2000);
  // Hero with the year label (pointer on desktop, a tap on the phone).
  if (mobile) await page.touchscreen.tap(250, 300).catch(() => {});
  else { await page.mouse.move(820, 380); await page.mouse.move(860, 400, { steps: 8 }); }
  await page.waitForTimeout(500);
  await shot('03-hero-year');

  if (!mobile) await page.mouse.move(8, 890);
  const walk = await pinRange(page, '[data-walk-stage]');
  if (walk && walk.len) {
    for (const p of [0.1, 0.5, 0.9]) { await scrollTo(page, walk.top + walk.len * p); await settle(page); await shot(`04-walk-p${String(p * 100).padStart(2, '0')}`); }
  } else {
    await page.evaluate(() => document.querySelector('[data-stills]')?.scrollIntoView());
    await settle(page);
    await shot('04-walk-stills');
  }

  // Odometer: find the scroll positions where the reels read 1975 and 2026.
  const years = await pinRange(page, '[data-years-stage]');
  if (years && years.len) {
    const readYear = () => page.evaluate(() => [...document.querySelectorAll('.reel__col')].map((c) => {
      const m = /translateY\((-?[\d.]+)em\)/.exec(c.style.transform);
      return m ? ((Math.round(-Number(m[1]) / 1.2) % 10) + 10) % 10 : '?';
    }).join(''));
    const found = {};
    for (let p = 0; p <= 1.0001 && !(found['1975'] && found['2026']); p += 0.02) {
      await scrollTo(page, years.top + years.len * p);
      await page.waitForTimeout(mobile ? 520 : 140);
      const y = await readYear();
      if ((y === '1975' || y === '2026') && !found[y]) found[y] = p + 0.06;
    }
    for (const y of ['1975', '2026']) {
      if (found[y] == null) { log(`  ! odometer never showed ${y}`); continue; }
      await scrollTo(page, years.top + years.len * found[y]);
      await settle(page, 1300);
      await shot(`05-odometer-${y}`);
    }
  } else {
    await page.evaluate(() => document.querySelector('[data-years]')?.scrollIntoView());
    await settle(page);
    await shot('05-years-list');
  }

  const yard = await pinRange(page, '[data-yard-pin]');
  if (yard && yard.len) { await scrollTo(page, yard.top + yard.len * 0.5); }
  else {
    await page.evaluate(() => document.querySelector('[data-yard]')?.scrollIntoView());
    await page.evaluate(() => { const v = document.querySelector('[data-yard-viewport]'); if (v) v.scrollLeft = v.scrollWidth / 2; });
  }
  await settle(page, 1400);
  await shot('06-yard-midway');

  // "Free." fully revealed: the stage centre just above 40 % of the viewport.
  await page.evaluate(() => { const s = document.querySelector('[data-delivery]'); const r = s.getBoundingClientRect(); window.scrollTo(0, r.top + scrollY + r.height / 2 - innerHeight * 0.36); });
  await settle(page, 1300);
  await shot('07-free');

  // Merch rail mid-drag.
  await page.evaluate(() => { const r = document.querySelector('[data-rail]'); const b = r.getBoundingClientRect(); window.scrollTo(0, b.top + scrollY - innerHeight * 0.18); });
  await settle(page, 1200);
  const card = await page.evaluate(() => { const b = document.querySelector('[data-card]').getBoundingClientRect(); return { x: b.left + b.width * 0.6, y: b.top + b.height * 0.4 }; });
  await page.mouse.move(card.x, card.y);
  await page.mouse.down();
  await page.mouse.move(card.x - 120, card.y, { steps: 4 });
  await page.mouse.move(card.x - 300, card.y, { steps: 6 });
  await page.waitForTimeout(60);
  await shot('08-rail-drag');
  await page.mouse.up();
  if (!mobile) await page.mouse.move(8, 890);
  await page.waitForTimeout(800);

  // Map with the pin glowing.
  await page.evaluate(() => { const m = document.querySelector('[data-map]'); const r = m.getBoundingClientRect(); window.scrollTo(0, r.top + scrollY + r.height / 2 - innerHeight * 0.42); });
  await settle(page, 2600);
  await shot('09-map-glow');

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await settle(page, 1600);
  await shot('10-footer');

  log(`${variant.padEnd(7)} ${vpName.padEnd(7)} mode=${mode} console errors: ${errors.length ? errors.slice(0, 5).join(' | ') : 'none'}`);
  await browser.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const only = process.argv[3];
  for (const variant of ['normal', 'reduced', 'nogl']) {
    if (only && only !== variant) continue;
    for (const vp of ['desktop', 'mobile']) {
      try { await run(variant, vp); } catch (e) { log(`${variant} ${vp} FAILED: ${e.message.split('\n')[0]}`); }
    }
  }
  fs.writeFileSync(path.join(OUT, `checks${only ? `-${only}` : ''}.txt`), `${checks.join('\n')}\n`);
})();
