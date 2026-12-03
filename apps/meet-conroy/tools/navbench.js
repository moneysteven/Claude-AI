// Meet Conroy · navigation timing (CHANGES 0.2: median tab-to-tab < 120 ms once warmed, first visit < 300 ms locally).
//   node tools/navbench.js [--width=375] [--rounds=4] [--idle=1500] [--reduce]   (--reduce: prefers-reduced-motion)
// Serves the app, opens #home (launch + welcome marked as seen), waits --idle ms (so the idle prefetch can run),
// then taps the tab bar (phones) or sidebar (computers) through every tab, several rounds. Each sample is the time from
// the tap to the new view being mounted (its section exists, aria-busy is gone) and painted (next animation frame).
// Prints first-visit and warmed medians.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find(x => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const W = Number(opt('width', 375)), ROUNDS = Number(opt('rounds', 4)), IDLE = Number(opt('idle', 1500));
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
const median = a => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN; };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const phone = W < 1024;
  const ctx = await browser.newContext({ viewport: { width: W, height: phone ? 812 : 900 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, reducedMotion: args.includes('--reduce') ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('mc-launch-seen', '1'); localStorage.setItem('mc-welcomed', 'true'); } catch (e) {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + 'index.html#home', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => { const v = document.querySelector('#view > [data-view="home"]'); return v && !v.hasAttribute('aria-busy'); });
  await page.waitForTimeout(IDLE);
  const tabs = ['conroy', 'create', 'library', 'tools', 'home'];
  const sel = id => phone ? `.tabbar__item[data-tab="${id}"]` : `.sidebar__link[data-nav="${id}"]`;
  const first = [], warm = [];
  for (let r = 0; r < ROUNDS; r++) {
    for (const id of tabs) {
      const ms = await page.evaluate(({ id, s }) => new Promise(res => {
        const el = document.querySelector(s);
        const t0 = performance.now();
        const done = () => { const v = document.querySelector(`#view > [data-view="${id}"]`); return v && !v.hasAttribute('aria-busy'); };
        const poll = () => { if (done()) requestAnimationFrame(() => res(performance.now() - t0)); else requestAnimationFrame(poll); };
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        el.click();
        poll();
      }), { id, s: sel(id) });
      (r === 0 && id !== 'home' ? first : warm).push(ms);
      await page.waitForTimeout(250);
    }
  }
  console.log(`width ${W}: first visit median ${median(first).toFixed(0)} ms (${first.map(n => n.toFixed(0)).join(', ')})`);
  console.log(`width ${W}: warmed tab-to-tab median ${median(warm).toFixed(0)} ms over ${warm.length} taps (max ${Math.max(...warm).toFixed(0)})`);
  if (errors.length) console.log('page errors:', errors.join(' | '));
  await browser.close(); server.close();
})().catch(e => { console.error(e); server.close(); process.exit(2); });
