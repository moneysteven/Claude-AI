// usage: node tools/intro_test.js <out_dir>   checks the opening intro (timing, skip, reduced motion, blocked video)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = process.cwd(), out = path.resolve(process.argv[2] || 'qa'); fs.mkdirSync(out, { recursive: true });
const T = { '.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.webm':'video/webm','.woff2':'font/woff2' };
const server = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p);
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(0);
const gone = p => p.evaluate(() => !document.getElementById('opener') && !document.documentElement.classList.contains('opener-on'));
(async () => {
  const base = `http://127.0.0.1:${server.address().port}/`, b = await chromium.launch(), res = [];
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    const t0 = Date.now(); await p.goto(base);
    await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/intro-${w}-1.5s.png` });
    const playing = await p.evaluate(() => document.querySelector('.opener')?.classList.contains('is-playing'));
    await p.mouse.wheel(0, 800); await p.waitForTimeout(200); const sy = await p.evaluate(() => scrollY);
    await p.waitForTimeout(4800 - (Date.now() - t0)); await p.screenshot({ path: `${out}/intro-${w}-4.8s.png` });
    const logo = await p.evaluate(() => document.querySelector('.opener')?.classList.contains('is-logo'));
    let done = null; for (let i = 0; i < 40; i++) { if (await gone(p)) { done = Date.now() - t0; break; } await p.waitForTimeout(200); }
    await p.waitForTimeout(Math.max(0, 8000 - (Date.now() - t0))); await p.screenshot({ path: `${out}/intro-${w}-8s.png` });
    await p.reload(); await p.waitForTimeout(300); const again = await p.evaluate(() => document.documentElement.classList.contains('opener-on'));
    res.push({ w, playing, scrollWhilePlaying: sy, logoAt4_8: logo, siteInMs: done, introOnReload: again, errs });
    await ctx.close();
  }
  { const ctx = await b.newContext(), p = await ctx.newPage(); await p.goto(base); await p.keyboard.press('Tab');
    const first = await p.evaluate(() => document.activeElement?.className); await p.keyboard.press('Enter'); await p.waitForTimeout(1300);
    res.push({ skipFirstTab: first, skipWorks: await gone(p) }); await ctx.close(); }
  { const ctx = await b.newContext(), p = await ctx.newPage(); await p.goto(base); await p.waitForTimeout(500); await p.keyboard.press('Escape'); await p.waitForTimeout(1300);
    res.push({ escWorks: await gone(p) }); await ctx.close(); }
  { const ctx = await b.newContext({ reducedMotion: 'reduce' }), p = await ctx.newPage(); await p.goto(base);
    res.push({ reducedMotionIntro: await p.evaluate(() => document.documentElement.classList.contains('opener-on')) }); await ctx.close(); }
  { const ctx = await b.newContext({ javaScriptEnabled: false }), p = await ctx.newPage(); await p.goto(base);
    res.push({ noJsOpenerVisible: await p.evaluate(() => getComputedStyle(document.querySelector('.opener')).display !== 'none') }); await ctx.close(); }
  { const ctx = await b.newContext(), p = await ctx.newPage(); await p.route(/intro/, r => r.abort()); const t0 = Date.now(); await p.goto(base);
    let d = null; for (let i = 0; i < 40; i++) { if (await gone(p)) { d = Date.now() - t0; break; } await p.waitForTimeout(100); } res.push({ blockedVideoSiteInMs: d }); await ctx.close(); }
  console.log(JSON.stringify(res, null, 1)); await b.close(); server.close();
})();
