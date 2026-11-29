// Lighthouse (7.6), mobile (default: Moto G Power, simulated slow 4G, 4x CPU) and desktop, for
// every page, plus a mobile timespan with real taps to measure INP (a navigation run cannot).
//   npm run build && npm run preview &   then   node qa/lighthouse.mjs [baseURL]
// Reports: qa/lighthouse/<page>-<mobile|desktop>.html and qa/lighthouse/summary.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lighthouse, { startFlow } from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import * as chromeLauncher from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'lighthouse');
const BASE = process.argv[2] || 'http://localhost:4173';
const CHROME = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const PAGES = [['home', '/'], ['products', '/products/'], ['pro', '/pro/'], ['careers', '/careers/']];
const FLAGS = ['--headless=new', '--no-sandbox', '--disable-gpu', '--mute-audio'];
fs.mkdirSync(OUT, { recursive: true });
const rows = [];
const ms = (v) => (v == null ? 'n/a' : `${Math.round(v)} ms`);
const sec = (v) => (v == null ? 'n/a' : `${(v / 1000).toFixed(2)} s`);

for (const [name, url] of PAGES) {
  for (const formFactor of ['mobile', 'desktop']) {
    const chrome = await chromeLauncher.launch({ chromePath: CHROME, chromeFlags: FLAGS });
    try {
      const { lhr, report } = await lighthouse(`${BASE}${url}`, { port: chrome.port, output: 'html', logLevel: 'error' },
        formFactor === 'desktop' ? desktopConfig : undefined);
      fs.writeFileSync(path.join(OUT, `${name}-${formFactor}.html`), report);
      const a = lhr.audits;
      const score = (k) => Math.round((lhr.categories[k]?.score ?? 0) * 100);
      // Lighthouse 13 reports the LCP element in the LCP breakdown insight (older versions: its own audit).
      const lcpNode = (a['lcp-breakdown-insight']?.details?.items || []).find((x) => x.type === 'node');
      const lcpEl = lcpNode?.selector || lcpNode?.snippet
        || a['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.snippet || '';
      rows.push({
        name, formFactor,
        performance: score('performance'), accessibility: score('accessibility'), bestPractices: score('best-practices'), seo: score('seo'),
        fcp: a['first-contentful-paint']?.numericValue, lcp: a['largest-contentful-paint']?.numericValue,
        cls: a['cumulative-layout-shift']?.numericValue, tbt: a['total-blocking-time']?.numericValue, si: a['speed-index']?.numericValue,
        lcpEl: lcpEl.replace(/\s+/g, ' ').slice(0, 90),
        failing: Object.values(lhr.categories).flatMap((c) => c.auditRefs).map((r) => a[r.id])
          .filter((x) => x && x.score !== null && x.score < 0.9 && !['informative', 'notApplicable', 'manual'].includes(x.scoreDisplayMode)).map((x) => x.id),
      });
      const r = rows.at(-1);
      console.log(`${name} ${formFactor}: P${r.performance} A${r.accessibility} BP${r.bestPractices} SEO${r.seo}  LCP ${sec(r.lcp)}  CLS ${r.cls?.toFixed(3)}  TBT ${ms(r.tbt)}  [${r.lcpEl}]`);
    } finally {
      await chrome.kill();
    }
  }
}

// INP: a mobile timespan on the home page with real taps (menu, lightbox, sound).
let inp = null;
{
  const browser = await puppeteer.launch({ executablePath: CHROME, args: FLAGS, headless: true });
  try {
    const page = await browser.newPage();
    const flow = await startFlow(page, { name: 'Home interactions' });
    await flow.navigate(`${BASE}/`);
    await page.waitForFunction(() => !document.querySelector('[data-preloader]'), { timeout: 30000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 1500));
    await flow.startTimespan({ name: 'Taps' });
    const wait = (t) => new Promise((r) => setTimeout(r, t));
    await page.click('[data-menu-open]');
    await wait(1200);
    await page.keyboard.press('Escape');
    await wait(900);
    await page.evaluate(() => document.querySelector('.portrait .frame img, .entry__photo img, .frame img')?.scrollIntoView({ block: 'center' }));
    await wait(1200);
    await page.click('.portrait .frame img').catch(() => page.click('.frame img'));
    await wait(1400);
    await page.keyboard.press('ArrowRight');
    await wait(900);
    await page.keyboard.press('Escape');
    await wait(1200);
    if (await page.$('[data-sound]:not([hidden])')) {
      await page.click('[data-sound]');
      await wait(900);
      await page.click('[data-sound]');
      await wait(900);
    }
    await flow.endTimespan();
    const flowResult = await flow.createFlowResult();
    const span = flowResult.steps.find((s) => s.lhr.gatherMode === 'timespan');
    inp = span?.lhr.audits['interaction-to-next-paint']?.numericValue ?? null;
    fs.writeFileSync(path.join(OUT, 'home-interactions-flow.html'), await flow.generateReport());
  } finally {
    await browser.close();
  }
}

const table = [
  '| Page | Form factor | Performance | Accessibility | Best practices | SEO | FCP | LCP | CLS | TBT | Speed Index | LCP element |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.name} | ${r.formFactor} | ${r.performance} | ${r.accessibility} | ${r.bestPractices} | ${r.seo} | ${sec(r.fcp)} | ${sec(r.lcp)} | ${r.cls?.toFixed(3)} | ${ms(r.tbt)} | ${sec(r.si)} | \`${r.lcpEl.replace(/\|/g, '/')}\` |`),
].join('\n');
const notes = rows.filter((r) => r.failing.length).map((r) => `- ${r.name} ${r.formFactor}: ${r.failing.join(', ')}`).join('\n') || '- none';
fs.writeFileSync(path.join(OUT, 'summary.md'), `# Lighthouse results

Production build served by \`vite preview\`; Lighthouse ${lighthouse.version ?? '13'} in headless Chromium without a GPU.
Without a GPU the site starts in its lite tier here (static rings image, no WebGL), so on desktop the rings image is the LCP element; on a device with a GPU the rings are drawn by WebGL and the hero H1 is. On phones the four-line sub-line is larger than the two short H1 lines (both hero text, same first frame).
Mobile = Lighthouse default (Moto G Power, simulated slow 4G, 4x CPU slowdown). Desktop = Lighthouse desktop preset.

${table}

**INP** (mobile timespan on the home page: open and close the menu, open a photo in the lightbox, next photo, close, sound on and off): ${ms(inp)}.
A navigation run cannot measure INP; TBT above is its lab stand-in.

Audits scoring under 90:
${notes}
`);
console.log(`\nINP (timespan): ${ms(inp)}\nWrote qa/lighthouse/summary.md`);
