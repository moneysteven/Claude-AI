/**
 * Accessibility check with axe-core (WCAG 2.0, 2.1 and 2.2, levels A and AA).
 *
 *   node scripts/a11y.mjs [baseUrl]
 *
 * Runs every screen, tool and message route and the design page at 390×844 and 1280×800, in light
 * and dark mode, and prints each violation. Exits with 1 if there is any.
 *
 * axe cannot judge text that sits over an image (it marks it "needs review"), so
 * every page with the Sign In logo background gets a second check here: the text is
 * hidden, the real background behind each line is photographed, and the text colour
 * is compared with every pixel behind it. The worst pixel must reach 4.5:1
 * (3:1 for large text).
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

// Every screen in the registry, every tool, every message thread and two student records, then the design page.
const src = (f) => readFileSync(resolve(root, f), 'utf8');
const screenIds = [...src('src/screens/registry.tsx').matchAll(/^\s+'?([a-z0-9-]+)'?: (?:\{ title|app\()/gm)].map((m) => `s/${m[1]}`);
const toolIds = ['src/tools/tools.tsx', 'src/tools/platform.tsx'].flatMap((f) => [...src(f).matchAll(/\{ id: '([a-z0-9-]+)', title: '[^']+', icon:/g)].map((m) => `t/${m[1]}`));
// A student's record for staff: one with full demo marks, one without.
const profileIds = ['p/stu-10b-kemar-campbell', 'p/stu-10b-jaheim-ferguson'];
const threadIds = [...src('src/lib/demo/more.ts').matchAll(/id: '(th-[a-z0-9-]+)'/g)].map((m) => `m/${m[1]}`);
const routes = process.env.ROUTES ? process.env.ROUTES.split(',') : [...screenIds, ...toolIds, ...threadIds, ...profileIds, 'design'];
const viewports = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

/** Worst-case contrast of text over the Sign In logo background, line by line. */
async function textOverImage(page) {
  const count = await page.evaluate(() => {
    let n = 0;
    for (const screen of document.querySelectorAll('.sh-scroll--backdrop > .sh-screen')) {
      const walker = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const el = node.parentElement;
        if (!node.textContent.trim() || !el || el.closest('.sr-only')) continue;
        // Text on its own solid surface (a button, the phone field) does not touch the image.
        let onSurface = false;
        for (let a = el; a && a !== screen; a = a.parentElement) {
          const cs = getComputedStyle(a);
          const alpha = cs.backgroundColor.match(/[\d.]+/g)?.[3];
          if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && (alpha === undefined || Number(alpha) >= 0.99)) onSurface = true;
        }
        if (onSurface) continue;
        el.dataset.overImage = String(n++);
      }
      screen.style.visibility = 'hidden';
    }
    return n;
  });
  const lines = [];
  for (let i = 0; i < count; i++) {
    const info = await page.evaluate((i) => {
      const el = document.querySelector(`[data-over-image="${i}"]`);
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = [...range.getClientRects()].filter((x) => x.width > 0 && x.height > 0);
      const cs = getComputedStyle(el);
      const size = parseFloat(cs.fontSize);
      const weight = Number(cs.fontWeight);
      return {
        text: el.textContent.trim().slice(0, 40),
        color: cs.color,
        large: size >= 24 || (size >= 18.66 && weight >= 700),
        rects: r.map((x) => ({ x: Math.max(0, Math.floor(x.x)), y: Math.max(0, Math.floor(x.y)), width: Math.ceil(x.width), height: Math.ceil(x.height) })),
      };
    }, i);
    let worst = Infinity;
    for (const clip of info.rects) {
      const png = (await page.screenshot({ clip })).toString('base64');
      const min = await page.evaluate(
        async ({ png, color }) => {
          const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
          const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
          const canvas = new OffscreenCanvas(bmp.width, bmp.height);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(bmp, 0, 0);
          const data = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
          const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
          const [r, g, b] = color.match(/[\d.]+/g).map(Number);
          const lt = lum(r, g, b);
          let worst = Infinity;
          for (let k = 0; k < data.length; k += 4) {
            const lb = lum(data[k], data[k + 1], data[k + 2]);
            const ratio = (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05);
            if (ratio < worst) worst = ratio;
          }
          return worst;
        },
        { png, color: info.color },
      );
      worst = Math.min(worst, min);
    }
    lines.push({ ...info, worst, pass: worst >= (info.large ? 3 : 4.5) });
  }
  await page.evaluate(() => {
    for (const s of document.querySelectorAll('.sh-scroll--backdrop > .sh-screen')) s.style.visibility = '';
    for (const el of document.querySelectorAll('[data-over-image]')) delete el.dataset.overImage;
  });
  return lines;
}

const browser = await chromium.launch();
let total = 0;
let runs = 0;
let imageRuns = 0;
let imageLines = 0;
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
      if (await page.locator('.sh-scroll--backdrop').count()) {
        await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
        const lines = await textOverImage(page);
        imageRuns++;
        imageLines += lines.length;
        const bad = lines.filter((l) => !l.pass);
        total += bad.length;
        const lowest = lines.reduce((m, l) => Math.min(m, l.worst), Infinity);
        console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${label}  text over the logo background: ${lines.length} lines, lowest ${lowest.toFixed(2)}:1`);
        for (const l of lines) if (!l.pass || process.env.SHOW_LINES) console.log(`        ${l.pass ? 'ok  ' : 'LOW '} ${l.worst.toFixed(2)}:1 ${l.large ? '(large) ' : ''}"${l.text}"`);
      }
    }
  }
  await ctx.close();
}
await browser.close();
console.log(`\n${runs} pages checked with axe; ${imageRuns} of them also checked for text over the logo background (${imageLines} lines). ${total === 0 ? 'No violations.' : `${total} violations.`}`);
process.exitCode = total === 0 ? 0 : 1;
