/**
 * Accessibility check with axe-core (WCAG 2.0, 2.1 and 2.2, levels A and AA).
 *
 *   node scripts/a11y.mjs [baseUrl]
 *
 * Runs every screen route and the design page at 390×844 and 1280×800, in light
 * and dark mode, and prints each violation. Exits with 1 if there is any.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv[2] ?? 'http://localhost:5199/';
const axeSource = readFileSync(resolve(root, 'node_modules/axe-core/axe.min.js'), 'utf8');

const routes = [
  's/signin',
  's/signin-email',
  's/parent-today',
  's/child-detail',
  's/parent-bus',
  's/teacher-register',
  's/admin-today',
  's/ministry-overview',
  's/ministry-attendance',
  's/ministry-transport',
  's/ministry-safety',
  's/ministry-reports',
  'design',
];
const viewports = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

const browser = await chromium.launch();
let total = 0;
let runs = 0;
for (const vp of viewports) {
  const ctx = await browser.newContext({ viewport: vp, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const route of routes) {
    for (const theme of ['light', 'dark']) {
      // A fresh load each time: changing only the hash would switch the theme mid-page and catch colours mid-transition.
      await page.goto('about:blank');
      await page.goto(`${base}#/${route}?theme=${theme}`);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      // Let entrance fades finish (a half-faded screen would read as low contrast). Endless ones, like the skeleton pulse, are skipped.
      await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
      await page.evaluate(axeSource);
      const result = await page.evaluate(async () => {
        // eslint-disable-next-line no-undef
        const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => n.target.join(' ') + ' :: ' + n.failureSummary.split('\n').slice(1, 2).join(' ')) , count: v.nodes.length }));
      });
      runs++;
      const label = `${vp.width}×${vp.height} ${theme.padEnd(5)} #/${route}`;
      if (result.length === 0) {
        console.log(`PASS  ${label}`);
      } else {
        total += result.reduce((n, v) => n + v.count, 0);
        console.log(`FAIL  ${label}`);
        for (const v of result) {
          console.log(`      ${v.id} (${v.impact}, ${v.count} nodes): ${v.help}`);
          for (const n of v.nodes) console.log(`        - ${n}`);
        }
      }
    }
  }
  await ctx.close();
}
await browser.close();
console.log(`\n${runs} pages checked. ${total === 0 ? 'No violations.' : `${total} violating nodes.`}`);
process.exitCode = total === 0 ? 0 : 1;
