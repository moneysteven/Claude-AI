// usage: node tools/shot.js <route|page.html> [widths=375,1440] [outDir=qa/shots] [--day] [--launch] [--wait=ms] [--viewport]
//          [--biz=sample|running|starting|exploring] [--lang=<code>] [--ground=<h>,<c>] [--theme=day|night] [--pin]
//   e.g. node tools/shot.js home            node tools/shot.js library 375          node tools/shot.js docs/kit.html
//        node tools/shot.js home 375 --biz=starting      node tools/shot.js home 375,1440 --lang=ar --ground=190,.8
// Serves apps/meet-conroy on an open local port, marks the launch + welcome as seen, opens #<route>, waits for fonts
// and the view, saves FULL-PAGE screenshots (<outDir>/<route>-<width>[-flags].png), prints console errors / failed requests.
//   --day | --theme=day   Day theme          --launch   keep the cinematic launch (fresh session) instead of skipping it
//   --wait=ms   extra wait before the shot (default 600)       --viewport  viewport-only shot instead of full page
//   --biz=…     the active business: the sample salon (default) or a realistic starter (tools/fixtures.js)
//   --lang=…    the app language (js/i18n.js LANGS; 'ar' is right to left)
//   --ground=h,c  the ground colour (hue 0-359, richness 0-1; ground.js), applied before first paint like the real app
//   --pin       the app PIN is on (246813, tools/fixtures.js pinRecord) and this is a new app session: the shot is the lock
//               screen (CHANGES 0.11); implies --viewport
// Exit code 1 if the page logged errors. Builders: LOOK at your screenshots (Read the PNGs).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const args = process.argv.slice(2);
const flags = new Set(args.filter(a => a.startsWith('--')).map(a => a.split('=')[0]));
const opt = k => (args.find(a => a.startsWith(k + '=')) || '').split('=')[1];
const pos = args.filter(a => !a.startsWith('--'));
const route = (pos[0] || 'home').replace(/^#/, '');
const isPage = /\.html$/.test(route);
const shotName = isPage ? route.replace(/[\/.]+/g, '-').replace(/-html$/, '') : route.replace(/[?&=\/]+/g, '-');
const widths = (pos[1] || '375,1440').split(',').map(Number).filter(Boolean);
const root = path.resolve(__dirname, '..');
const outDir = path.resolve(root, pos[2] || 'qa/shots');
const extraWait = Number(opt('--wait') || 600);
const day = flags.has('--day') || opt('--theme') === 'day';
const bizKind = opt('--biz') || 'sample';
const lang = opt('--lang') || '';
const groundArg = opt('--ground') || '';
const pinOn = flags.has('--pin');
const tag = [bizKind !== 'sample' && bizKind, lang && lang !== 'en' && lang, groundArg && 'g' + groundArg.replace(/[^0-9.]+/g, '_'), day && 'day', pinOn && 'lock'].filter(Boolean).join('-');
fs.mkdirSync(outDir, { recursive: true });

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  const stat = fs.statSync(f);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': 'no-store' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(f).pipe(res);
});

(async () => {
  const { bizStore, pinRecord } = require('./fixtures.js');
  const bizValue = bizStore(bizKind);
  const pinValue = pinOn ? pinRecord('246813', { email: 'owner@example.com' }) : null;
  const viewportOnly = flags.has('--viewport') || pinOn;
  let groundValue = null;
  if (groundArg) {
    const [h, c] = groundArg.split(',').map(Number);
    const g = await import(require('url').pathToFileURL(path.join(root, 'js/ground.js')).href);
    groundValue = JSON.stringify(g.groundRecord({ h, c }));
  }
  const langValue = lang ? JSON.stringify(lang) : null;
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const problems = [];
  for (const w of widths) {
    const h = w < 768 ? 812 : w < 1200 ? 1024 : 900;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 768 ? 2 : 1, hasTouch: w < 768, isMobile: w < 768 });
    const page = await ctx.newPage();
    await page.addInitScript(({ launch, day, bizValue, groundValue, langValue, pinValue }) => {
      try {
        if (!launch) sessionStorage.setItem('mc-launch-seen', '1'); localStorage.setItem('mc-welcomed', 'true'); if (day) localStorage.setItem('mc-theme', '"day"');
        if (bizValue) localStorage.setItem('mc-businesses', bizValue);
        if (groundValue) localStorage.setItem('mc-ground', groundValue);
        if (langValue) localStorage.setItem('mc-lang', langValue);
        if (pinValue) { localStorage.setItem('mc-pin', pinValue); sessionStorage.removeItem('mc-pin-open'); }   // a new app session: the lock
      } catch (e) {}
    }, { launch: flags.has('--launch'), day, bizValue, groundValue, langValue, pinValue });
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${w}] console.${m.type()}: ${m.text()}`); });
    page.on('pageerror', e => problems.push(`[${w}] js error: ${e.message}`));
    page.on('requestfailed', r => { if (r.url().startsWith(base)) problems.push(`[${w}] failed: ${r.url().replace(base, '/')} ${r.failure()?.errorText || ''}`); });
    page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) problems.push(`[${w}] ${r.status()} ${r.url().replace(base, '/')}`); });
    await page.goto(isPage ? base + route : `${base}index.html#${route}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    if (!isPage) await page.waitForFunction(id => { const v = document.querySelector(`#view > [data-view="${id}"]`); return v && !v.hasAttribute('aria-busy'); }, route.split('?')[0].split('/')[0], { timeout: 10000 })
      .catch(() => problems.push(`[${w}] view #${route} did not finish mounting within 10s`));
    if (pinOn) await page.waitForSelector('#lock .pin', { timeout: 10000 }).catch(() => problems.push(`[${w}] the lock screen did not show`));
    if (!viewportOnly) {   // trigger scroll reveals, then come back up
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < total; y += h / 2) { await page.evaluate(v => window.scrollTo(0, v), y); await page.waitForTimeout(90); }
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    await page.waitForTimeout(extraWait);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    if (sw > w + 1) problems.push(`[${w}] horizontal overflow: page is ${sw}px wide`);
    const file = path.join(outDir, `${shotName}-${w}${tag ? '-' + tag : ''}.png`);
    await page.screenshot({ path: file, fullPage: !viewportOnly });
    console.log('saved', path.relative(process.cwd(), file));
    await ctx.close();
  }
  await browser.close(); server.close();
  const uniq = [...new Set(problems)];
  console.log(uniq.length ? uniq.join('\n') : 'console: clean');
  process.exit(uniq.some(p => /error|failed|40\d|50\d|overflow|did not/.test(p)) ? 1 : 0);
})();
