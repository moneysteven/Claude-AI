// Playwright QA: above-the-fold and full-page screenshots for every page at 390, 768 and 1440
// (plus a 1920 max-width check and a reduced-motion run), with layout assertions.
//
//   npm run build && npm run preview &      (serves dist on :4173)
//   node qa/screenshots.cjs [baseURL]
//
// Uses the Playwright that ships with this machine (require('playwright')).
// Full-page captures pin scroll reveals to their end state, because a scroll-linked reveal below
// the fold is, by design, not yet revealed when the page is captured in one piece.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:4173';
const OUT = path.join(__dirname, 'screenshots');
const PAGES = [
  ['home', '/'],
  ['products', '/products/'],
  ['pro', '/pro/'],
  ['careers', '/careers/'],
  ['404', '/404.html'],
];
const VIEWPORTS = [
  { name: '390', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: '768', width: 768, height: 1024, isMobile: true, hasTouch: true },
  { name: '1440', width: 1440, height: 900 },
];
const SETTLE_CSS = `
  [data-reveal] { animation: none !important; opacity: 1 !important; translate: none !important; transform: none !important; }
  .timeline__progress { animation: none !important; scale: 1 1 !important; }
  .site-header { position: relative !important; }
`;

async function scrollThrough(page) {
  // Scroll at a human pace so lazy images and videos start, then wait for every rendered image.
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.6);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 220));
    }
  });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(async () => {
    const imgs = [...document.images].filter((i) => i.getBoundingClientRect().width > 0);
    await Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => {}))));
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(500);
}

async function checks(page, label, problems) {
  const r = await page.evaluate(() => {
    const doc = document.documentElement;
    const wide = [...document.querySelectorAll('body *')]
      .filter((el) => {
        const b = el.getBoundingClientRect();
        return b.width > 0 && (b.right > doc.clientWidth + 1 || b.left < -1) && !el.closest('.rail__track, .lb, .visit__map, [aria-hidden="true"]');
      })
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`);
    const h1 = document.querySelectorAll('h1').length;
    const small = [...document.querySelectorAll('a[href], button, input, summary, select, textarea')]
      .filter((el) => {
        const b = el.getBoundingClientRect();
        if (!b.width || el.closest('p, li, dd, figcaption, td, address, .hours')) return false; // inline text links are exempt
        return b.height < 44 && !(el.type === 'radio' || el.type === 'checkbox');
      })
      .slice(0, 6)
      .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${Math.round(el.getBoundingClientRect().height)}px`);
    return { scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth, wide, h1, small };
  });
  if (r.scrollWidth !== r.innerWidth) problems.push(`${label}: horizontal overflow ${r.scrollWidth} > ${r.innerWidth} (${r.wide.join(', ')})`);
  if (r.h1 !== 1) problems.push(`${label}: ${r.h1} h1 elements`);
  if (r.small.length) problems.push(`${label}: small targets ${r.small.join('; ')}`);
}

/** Interactive states a single capture cannot show: the pinned store scene, lightbox, menu. */
async function captureStates(browser, problems) {
  const desk = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await desk.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  for (const [label, p] of [['1', 0.12], ['2', 0.5], ['3', 0.88]]) {
    await page.evaluate((progress) => {
      const t = document.querySelector('[data-store]');
      const top = t.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, top + (t.offsetHeight - window.innerHeight) * progress);
    }, p);
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(OUT, `state-store-scene-frame${label}-1440.jpg`), type: 'jpeg', quality: 80 });
  }
  const thumb = page.locator('[data-gallery-item]').nth(4);
  await thumb.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await thumb.click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, 'state-lightbox-1440.jpg'), type: 'jpeg', quality: 80 });
  await page.keyboard.press('Escape');
  await desk.close();

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const m = await phone.newPage();
  await m.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await m.waitForTimeout(800);
  await m.locator('[data-menu-open]').tap();
  await m.waitForTimeout(1100);
  await m.screenshot({ path: path.join(OUT, 'state-menu-390.jpg'), type: 'jpeg', quality: 80 });
  await m.keyboard.press('Escape');
  const t2 = m.locator('[data-gallery-item]').first();
  await t2.scrollIntoViewIfNeeded();
  await m.waitForTimeout(600);
  await t2.tap();
  await m.waitForTimeout(1500);
  await m.screenshot({ path: path.join(OUT, 'state-lightbox-390.jpg'), type: 'jpeg', quality: 80 });
  await phone.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const problems = [];
  const runs = [
    ...VIEWPORTS.map((v) => ({ v, reduced: false })),
    { v: { name: '1920', width: 1920, height: 1080 }, reduced: false, foldOnly: true },
    // 200 % browser zoom on a 1440 x 900 window is a 720 x 450 layout at 2x.
    { v: { name: 'zoom200', width: 720, height: 450, scale: 2 }, reduced: false, foldOnly: true },
    { v: VIEWPORTS[0], reduced: true },
    { v: VIEWPORTS[2], reduced: true },
  ];
  for (const run of runs) {
    const { v } = run;
    const context = await browser.newContext({
      viewport: { width: v.width, height: v.height },
      deviceScaleFactor: v.scale || 1,
      isMobile: !!v.isMobile,
      hasTouch: !!v.hasTouch,
      reducedMotion: run.reduced ? 'reduce' : 'no-preference',
    });
    for (const [name, url] of PAGES) {
      const page = await context.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(BASE + url, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2600); // hero seal draw-on (< 2.4 s) and headline settle
      const suffix = `${run.reduced ? '-reduced' : ''}`;
      await page.screenshot({ path: path.join(OUT, `${name}-${v.name}-fold${suffix}.jpg`), type: 'jpeg', quality: 80 });
      const label = `${name} @${v.name}${run.reduced ? ' reduced' : ''}`;
      await checks(page, label, problems);
      if (!run.foldOnly) {
        await scrollThrough(page);
        await page.addStyleTag({ content: SETTLE_CSS });
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(OUT, `${name}-${v.name}-full${suffix}.jpg`), fullPage: true, type: 'jpeg', quality: 72 });
      }
      if (errors.length) problems.push(`${label}: console errors: ${errors.join(' | ')}`);
      await page.close();
    }
    await context.close();
  }
  await captureStates(browser, problems);
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'checks.txt'), problems.length ? problems.join('\n') + '\n' : 'All checks passed.\n');
  console.log(problems.length ? problems.join('\n') : 'All checks passed.');
})();
