// Lighthouse, mobile (default config: Moto G Power, simulated slow 4G, 4x CPU) and desktop,
// for every page of the built site, plus a timespan with real interactions to measure INP
// (a navigation run cannot measure INP; TBT is its lab stand-in there).
//
//   npm run build && npm run preview &
//   node qa/lighthouse.mjs [baseURL]
//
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
      const result = await lighthouse(`${BASE}${url}`, { port: chrome.port, output: 'html', logLevel: 'error' },
        formFactor === 'desktop' ? desktopConfig : undefined);
      const { lhr, report } = result;
      fs.writeFileSync(path.join(OUT, `${name}-${formFactor}.html`), report);
      const a = lhr.audits;
      const score = (k) => Math.round((lhr.categories[k]?.score ?? 0) * 100);
      rows.push({
        name, formFactor,
        performance: score('performance'), accessibility: score('accessibility'),
        bestPractices: score('best-practices'), seo: score('seo'),
        fcp: a['first-contentful-paint']?.numericValue, lcp: a['largest-contentful-paint']?.numericValue,
        cls: a['cumulative-layout-shift']?.numericValue, tbt: a['total-blocking-time']?.numericValue,
        si: a['speed-index']?.numericValue,
        failing: Object.values(lhr.categories).flatMap((c) => c.auditRefs)
          .map((r) => a[r.id]).filter((x) => x && x.score !== null && x.score < 0.9 && x.scoreDisplayMode !== 'informative' && x.scoreDisplayMode !== 'notApplicable' && x.scoreDisplayMode !== 'manual')
          .map((x) => x.id),
      });
      console.log(`${name} ${formFactor}: P${score('performance')} A${score('accessibility')} BP${score('best-practices')} SEO${score('seo')}  LCP ${sec(a['largest-contentful-paint']?.numericValue)}  CLS ${a['cumulative-layout-shift']?.numericValue?.toFixed(3)}  TBT ${ms(a['total-blocking-time']?.numericValue)}`);
    } finally {
      await chrome.kill();
    }
  }
}

// INP: a mobile timespan on the home page with real taps (menu, disclosure, lightbox).
let inp = null;
{
  const browser = await puppeteer.launch({ executablePath: CHROME, args: FLAGS, headless: true });
  try {
    const page = await browser.newPage();
    const flow = await startFlow(page, { name: 'Home interactions' });
    await flow.navigate(`${BASE}/`);
    await flow.startTimespan({ name: 'Taps' });
    await page.click('[data-menu-open]');
    await new Promise((r) => setTimeout(r, 700));
    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 500));
    await page.evaluate(() => document.querySelector('#products').scrollIntoView());
    await page.click('[data-disclosure] summary');
    await new Promise((r) => setTimeout(r, 900));
    await page.evaluate(() => document.querySelector('[data-gallery-item]').scrollIntoView());
    await new Promise((r) => setTimeout(r, 400));
    await page.click('[data-gallery-item]');
    await new Promise((r) => setTimeout(r, 1200));
    await page.keyboard.press('ArrowRight');
    await new Promise((r) => setTimeout(r, 800));
    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 900));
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
  '| Page | Form factor | Performance | Accessibility | Best practices | SEO | FCP | LCP | CLS | TBT | Speed Index |',
  '|---|---|---|---|---|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.name} | ${r.formFactor} | ${r.performance} | ${r.accessibility} | ${r.bestPractices} | ${r.seo} | ${sec(r.fcp)} | ${sec(r.lcp)} | ${r.cls?.toFixed(3)} | ${ms(r.tbt)} | ${sec(r.si)} |`),
].join('\n');
const notes = rows.filter((r) => r.failing.length).map((r) => `- ${r.name} ${r.formFactor}: ${r.failing.join(', ')}`).join('\n') || '- none';
const md = `# Lighthouse results

Run against the production build (\`vite preview\`, gzip on), Lighthouse ${lighthouse.version ?? '13'}, Chromium headless.
Mobile = Lighthouse default (Moto G Power, simulated slow 4G, 4x CPU slowdown). Desktop = Lighthouse desktop preset.

${table}

**INP** (mobile timespan on the home page: open and close the menu, open a product list, open the lightbox, next photo, close): ${ms(inp)}.
A navigation run cannot measure INP; TBT above is its lab stand-in.

Audits scoring under 90:
${notes}
`;
fs.writeFileSync(path.join(OUT, 'summary.md'), md);
console.log(`\nINP (timespan): ${ms(inp)}\nWrote ${path.relative(process.cwd(), path.join(OUT, 'summary.md'))}`);
