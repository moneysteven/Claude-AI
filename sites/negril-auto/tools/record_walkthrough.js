// usage: node tools/record_walkthrough.js <out_dir>   (run from the site folder)
// Records a desktop and a phone walkthrough of the site with Playwright, plus three title cards (PNG).
// Then tools/make_walkthrough.sh stitches them into one MP4.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = process.cwd(), out = path.resolve(process.argv[2] || 'qa/walkthrough'); fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p);
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(0);
const wait = ms => new Promise(r => setTimeout(r, ms));
async function glide(page, target, ms = 1800, offset = 70) {
  await page.evaluate(async ([t, ms, off]) => {
    const y0 = scrollY, el = typeof t === 'number' ? null : document.querySelector(t);
    const max = document.documentElement.scrollHeight - innerHeight;
    const y1 = Math.max(0, Math.min(max, el ? el.getBoundingClientRect().top + scrollY - off : t)), s = performance.now();
    await new Promise(res => { const f = now => { const k = Math.min(1, (now - s) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      window.scrollTo(0, y0 + (y1 - y0) * e); k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
  }, [target, ms, offset]);
}
const card = (title, sub, small) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(/assets/fonts/archivo-latin.woff2)}@font-face{font-family:M;src:url(/assets/fonts/manrope-latin.woff2)}
html,body{margin:0;height:100%;background:#0D0E10;color:#fff}body{display:grid;place-content:center;justify-items:center;gap:26px;text-align:center;
background:radial-gradient(ellipse 60% 50% at 50% 45%,rgba(210,31,38,.28),transparent 70%),#0D0E10}
img{width:440px;filter:drop-shadow(0 0 30px rgba(210,31,38,.45))}h1{margin:0;font:800 expanded 54px/1.05 A;text-transform:uppercase;letter-spacing:-.01em}
p{margin:0;font:700 15px/1 M;letter-spacing:.34em;text-transform:uppercase;color:#FFC21A}i{display:block;width:90px;height:4px;background:#D21F26;border-radius:2px}
small{font:500 16px/1.4 M;color:#A3A8AE}</style><img src="/assets/img/logo-white.png" alt=""><i></i><h1>${title}</h1><p>${sub}</p>${small ? `<small>${small}</small>` : ''}`;

(async () => {
  const base = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch();
  // title cards
  const cp = await b.newPage({ viewport: { width: 1440, height: 900 } });
  for (const [n, t, s, sm] of [['card-start', 'Website walkthrough', 'Parts &amp; accessories · Little London', 'Negril Auto · negrilauto.com'],
                               ['card-mobile', 'On your phone', 'The same site, built for mobile', ''],
                               ['card-end', 'Negril Auto', 'Call (876) 955-7861', 'Website by Steven Scale Solutions · stevenscalesolutions.com']]) {
    await cp.setContent(card(t, s, sm), { waitUntil: 'load' }); await cp.goto(base + 'qa/blank'); await cp.setContent(card(t, s, sm));
    await cp.evaluate(() => document.fonts.ready); await wait(300); await cp.screenshot({ path: `${out}/${n}.png` });
  }
  await cp.close();

  const setup = async (ctx) => {
    await ctx.addInitScript(() => { window.NO_MAP = true; document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.scrollBehavior = 'auto'; }); });
    await ctx.route(/google\.com/, r => r.abort());
  };
  // ---------- desktop ----------
  let ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: out, size: { width: 1440, height: 900 } } });
  await setup(ctx); let p = await ctx.newPage();
  await p.goto(base); await wait(7600);                                    // opening intro
  await wait(2800);                                                         // hero
  await glide(p, '#about', 2200, 0); await wait(3200);
  await glide(p, '#carry', 2000); await wait(1200);
  for (const i of [0, 1, 2]) { await p.hover(`#carry .card >> nth=${i}`); await wait(1100); }
  await glide(p, '#carry .card >> nth=3', 1400, 300).catch(() => {}); await glide(p, 400 + await p.evaluate(() => scrollY), 1400);
  for (const i of [3, 4, 5]) { await p.hover(`#carry .card >> nth=${i}`); await wait(1000); }
  await glide(p, '.promo', 2000, 0); await wait(2600);
  await glide(p, '#departments', 2000); await wait(1800);
  await p.click('#departments .vcard__img >> nth=0'); await wait(1600);
  for (let k = 0; k < 3; k++) { await p.keyboard.press('ArrowRight'); await wait(1200); }
  await p.keyboard.press('Escape'); await wait(900);
  await glide(p, '.cat__tools', 1800, 120); await wait(800);
  await p.click('#cat-search'); await p.keyboard.type('gearbox', { delay: 140 }); await wait(2200);
  await p.fill('#cat-search', ''); await wait(500);
  await p.click('.chip >> text=Accessories'); await wait(2600);
  await p.click('.chip >> text=Electrical'); await wait(2200);
  await p.click('.chip >> text=All'); await wait(1200);
  await glide(p, '.spot', 2000); await wait(1600);
  await p.click('#tab-accessories'); await wait(2600); await p.click('#tab-service'); await wait(2600);
  await glide(p, '#gallery', 2000); await wait(1200);
  await glide(p, 900 + await p.evaluate(() => scrollY), 3500); await wait(800);
  await p.click('.g__btn >> nth=5'); await wait(1500);
  for (let k = 0; k < 2; k++) { await p.keyboard.press('ArrowRight'); await wait(1200); }
  await p.keyboard.press('Escape'); await wait(800);
  await glide(p, '#visit', 2200); await wait(4200);
  await glide(p, 99999, 2600); await wait(3200);
  await glide(p, 0, 2400); await wait(1200);
  await p.click('.nav__cta'); await wait(1200);
  await p.fill('input[name=vehicle]', ''); await p.click('input[name=vehicle]'); await p.keyboard.type('Toyota Hiace', { delay: 110 });
  await p.click('input[name=year]'); await p.keyboard.type('2015', { delay: 130 });
  await p.fill('#quote-part', ''); await p.click('#quote-part'); await p.keyboard.type('Seat covers', { delay: 110 }); await wait(2600);
  await p.keyboard.press('Escape'); await wait(1500);
  const dv = p.video(); await ctx.close(); fs.renameSync(await dv.path(), `${out}/desktop.webm`);

  // ---------- phone ----------
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, recordVideo: { dir: out, size: { width: 390, height: 844 } } });
  await setup(ctx); p = await ctx.newPage();
  await p.goto(base); await wait(7600); await wait(2200);
  for (const sel of ['#about', '#carry']) { await glide(p, sel, 1800, sel === '#about' ? 0 : 60); await wait(2000); }
  await glide(p, 700 + await p.evaluate(() => scrollY), 2200); await wait(1200);
  await glide(p, '#departments', 2200); await wait(1800);
  await glide(p, '.cat__tools', 1600, 100); await wait(600);
  await p.tap('.chip >> text=Accessories'); await wait(2400);
  await glide(p, '.spot', 2000); await wait(1400); await p.tap('#tab-accessories'); await wait(2200);
  await glide(p, '#gallery', 2000); await wait(1200); await glide(p, 900 + await p.evaluate(() => scrollY), 2600); await wait(800);
  await glide(p, '#visit', 2200); await wait(3200);
  await p.tap('.burger'); await wait(2400); await p.tap('.drawer__close'); await wait(900);
  await glide(p, '.footer', 2000, 0); await wait(1200); await p.tap('.footer__big .btn'); await wait(2800); await p.keyboard.press('Escape'); await wait(1200);
  const mv = p.video(); await ctx.close(); fs.renameSync(await mv.path(), `${out}/phone.webm`);
  await b.close(); srv.close(); console.log('recorded to', out);
})();
