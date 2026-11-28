// usage (from the site folder): node tools/record_walkthrough.js . walkthrough desktop     -> walkthrough-desktop.mp4 (1920x1080)
//                               node tools/record_walkthrough.js . walkthrough phone       -> walkthrough-phone.mp4   (1080x1920)
// Records a real-time walkthrough video of the site: the opening intro, then an eased scroll through every section with
// a visible cursor (or touch dot) for the hover, menu search, chips, spotlight tabs and gallery viewer. Needs Playwright + ffmpeg.
// The section steps below match this site's markup; adjust the selectors for another site.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(process.argv[2]), MODE = process.argv[4] || 'desktop', OUT = path.resolve(process.argv[3] || 'walkthrough') + '-frames-' + MODE;
const { execFileSync } = require('child_process');
const PHONE = MODE === 'phone';
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm', '.ico': 'image/x-icon' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);

// a visible cursor (desktop) or touch dot (phone), injected into the page
const CURSOR = (phone) => {
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div'); c.id = '__cur';
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .25s;will-change:transform';
    c.innerHTML = phone
      ? '<div style="width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 0 0 2px rgba(20,35,47,.35),0 6px 18px rgba(0,0,0,.25)"></div>'
      : '<svg width="30" height="30" viewBox="0 0 24 24" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,.35))"><path d="M4 2.5 19.5 12l-6.8 1.6 3.9 7.4-2.7 1.4-3.9-7.5L4 19.7z" fill="#fff" stroke="#14232F" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    const ring = document.createElement('div');
    ring.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483646;pointer-events:none;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:3px solid #FFC72C;opacity:0;transform:scale(.3)';
    document.body.append(ring, c);
    addEventListener('mousemove', e => { c.style.opacity = 1; c.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, true);
    addEventListener('mousedown', e => {
      ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px';
      ring.animate([{ opacity: 1, transform: 'scale(.3)' }, { opacity: 0, transform: 'scale(1.4)' }], { duration: 550, easing: 'ease-out' });
    }, true);
    window.__hideCursor = () => { c.style.opacity = 0; };
  });
};

(async () => {
  const base = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', ...(PHONE ? [] : ['--force-device-scale-factor=1.3333334'])] });  // desktop: 1440px layout captured at 1920x1080
  const ctx = await b.newContext(PHONE
    ? { viewport: { width: 414, height: 736 }, deviceScaleFactor: 1080 / 414, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 810 } });
  await ctx.addInitScript(CURSOR, PHONE);
  const p = await ctx.newPage();
  const W = PHONE ? 414 : 1440, H = PHONE ? 736 : 810;
  const c = await ctx.newCDPSession(p); const frames = []; let n = 0;
  c.on('Page.screencastFrame', async f => {
    const name = `f${String(++n).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(OUT, name), Buffer.from(f.data, 'base64'));
    frames.push([name, f.metadata.timestamp]);
    c.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: PHONE ? 1080 : 1920, maxHeight: PHONE ? 1920 : 1080, everyNthFrame: 1 });

  const wait = ms => p.waitForTimeout(ms);
  const ease = `t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2`;
  const scrollTo = (y, ms) => p.evaluate(([y, ms, e]) => new Promise(r => {
    const ease = eval(e), s = scrollY, end = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight)), t0 = performance.now();
    (function f(n) { const k = Math.min(1, (n - t0) / ms); scrollTo({ top: s + (end - s) * ease(k), behavior: 'instant' }); k < 1 ? requestAnimationFrame(f) : r(); })(t0);
  }), [y, ms, ease]);
  const top = (sel, off = 0) => p.evaluate(([s, o]) => document.querySelector(s).getBoundingClientRect().top + scrollY - o, [sel, off]);
  const center = sel => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + scrollY + r.height / 2 - innerHeight / 2; }, sel);
  let mx = W * .62, my = H * .7;
  const moveTo = async (x, y, ms = 650) => {
    const steps = Math.max(8, Math.round(ms / 22)), sx = mx, sy = my;
    for (let i = 1; i <= steps; i++) { const k = i / steps, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; await p.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e); await wait(14); }
    mx = x; my = y;
  };
  const boxOf = async (loc) => { const bx = await loc.boundingBox(); return [bx.x + bx.width / 2, bx.y + bx.height / 2]; };
  const point = async (loc, ms) => { const [x, y] = await boxOf(loc); if (!PHONE) await moveTo(x, y, ms); return [x, y]; };
  const press = async (loc, ms) => {
    const [x, y] = await point(loc, ms);
    if (PHONE) { await p.evaluate(([x, y]) => { const c = document.getElementById('__cur'); c.style.transform = `translate(${x}px,${y}px)`; c.style.opacity = 1; }, [x, y]); await wait(300); await p.touchscreen.tap(x, y); await wait(300); await p.evaluate(() => window.__hideCursor && window.__hideCursor()); }
    else { await p.mouse.down(); await wait(90); await p.mouse.up(); }
  };
  const nav = PHONE ? 72 : 66;

  // 1. fresh visit: the opening intro (keys -> quick cuts -> logo -> site)
  await p.goto(base);
  await p.waitForFunction(() => !document.getElementById('opener'), null, { timeout: 12000 });
  await wait(2600);                                                    // hero settles, video plays

  // 2. welcome
  await scrollTo(await top('#welcome', PHONE ? 0 : 0), 1700); await wait(2300);
  if (PHONE) { await scrollTo(await top('.welcome__media', 90), 1200); await wait(1400); }

  // 3. showcase cards
  await scrollTo(await top('#featured', -40), 1700); await wait(900);
  if (!PHONE) {
    await scrollTo(await top('.cards', nav + 24), 900); await wait(300);
    const cards = p.locator('.card');
    await point(cards.nth(0), 800); await wait(1300);
    await point(cards.nth(1), 600); await wait(1300);
    await point(cards.nth(2), 600); await wait(1100);
    await moveTo(W * .9, H * .45, 500);
    await scrollTo(await top('.card:nth-child(4)', nav + 24), 1300); await wait(1400);
  } else {
    for (const i of [1, 3, 5]) { await scrollTo(await top(`.card:nth-child(${i})`, nav + 16), 1300); await wait(1200); }
  }

  // 4. Craving band (Drive video)
  await scrollTo(await center('.promo'), 1800); await wait(2800);

  // 5. menu: search + chips
  await scrollTo(await top('#menu', -40), 1700); await wait(800);
  if (PHONE) { await scrollTo(await top('.menu__tools', nav + 20), 900); await wait(400); }
  await press(p.locator('#menu-search'), 700); await wait(250);
  await p.keyboard.type('fish', { delay: 170 }); await wait(1500);
  for (let i = 0; i < 4; i++) { await p.keyboard.press('Backspace'); await wait(60); }
  await wait(300);
  await press(p.locator('.chip[data-cat="Plates"]'), 650); await wait(1600);
  await press(p.locator('.chip[data-cat="From the Pot"]'), 500); await wait(1300);
  await press(p.locator('.chip[data-cat="All"]'), 600); await wait(700);
  if (PHONE) { await scrollTo(await top('#menu-list', nav + 10) + 700, 2200); await wait(800); }

  // 6. spotlight tabs
  await scrollTo(await top('#spotlight', PHONE ? -10 : -60), 1700); await wait(800);
  if (PHONE) { await scrollTo(await top('.tabs', 300), 1000); await wait(400); }
  await press(p.locator('#tab-plate'), 700); await wait(1700);
  await press(p.locator('#tab-pot'), 500); await wait(1700);
  await press(p.locator('#tab-foil'), 500); await wait(900);

  // 7. gallery: open the viewer, step through, then scroll the wall
  await scrollTo(await top('#gallery', -40), 1700); await wait(900);
  await scrollTo(await top('#masonry', nav + 24), 900); await wait(300);
  await press(p.locator('.tile').nth(1), 800); await wait(1400);   // opening night
  await p.keyboard.press('ArrowRight'); await wait(1300);           // the sign
  await p.keyboard.press('ArrowRight'); await wait(2800);           // the Drive seafood-plate video plays
  await p.keyboard.press('Escape'); await wait(600);
  if (!PHONE) await moveTo(W * .94, H * .5, 400);
  const g0 = await top('#masonry', nav), g1 = await p.evaluate(() => { const m = document.getElementById('masonry'); return m.getBoundingClientRect().bottom + scrollY - innerHeight + 40; });
  await scrollTo(g1, Math.max(2500, (g1 - g0) * (PHONE ? 1.4 : 2.2))); await wait(900);

  // 8. visit
  await scrollTo(await top('#visit', -40), 1700); await wait(2200);
  if (PHONE) { await scrollTo(await top('.visit__media', 200), 1100); await wait(1200); }

  // 9. footer
  await scrollTo(1e6, 2000); await wait(3200);

  await c.send('Page.stopScreencast');
  const tEnd = Date.now() / 1000; await wait(200);
  // concat list with real durations; the last frame holds to the end
  const lines = [];
  for (let i = 0; i < frames.length; i++) {
    const d = i + 1 < frames.length ? frames[i + 1][1] - frames[i][1] : 1.2;
    lines.push(`file '${frames[i][0]}'`, `duration ${Math.max(0.001, d).toFixed(4)}`);
  }
  lines.push(`file '${frames[frames.length - 1][0]}'`);
  fs.writeFileSync(path.join(OUT, 'list.txt'), lines.join('\n'));
  const span = frames[frames.length - 1][1] - frames[0][1];
  console.log(MODE, 'frames', frames.length, 'span', span.toFixed(1), 's', 'avg fps', (frames.length / span).toFixed(1));
  await b.close(); server.close();
  // assemble: real frame timings -> constant 30 fps, 1 s fade-out at the end
  const out = path.resolve(process.argv[3] || 'walkthrough') + `-${MODE}.mp4`, raw = out.replace(/\.mp4$/, '-raw.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'list.txt'), '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', raw]);
  const dur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', raw]).toString());
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-vf', `fade=t=out:st=${(dur - 1).toFixed(2)}:d=1`, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  fs.rmSync(raw); fs.rmSync(OUT, { recursive: true, force: true });
  console.log('saved', out);
})();
