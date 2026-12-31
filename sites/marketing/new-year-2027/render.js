// node render.js poster.html <out-prefix>   → <out>.png (2160x3840) and <out>.pdf; prints a fit report
const { chromium } = require('playwright'); const path = require('path');
const W = 1080, H = 1920;
(async () => {
  const [src, out] = [path.resolve(process.argv[2]), process.argv[3]];
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await p.goto('file://' + src, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  const m = await p.evaluate(() => { const w = document.querySelector('.wrap'), s = document.querySelector('.sign'), f = document.querySelector('.foot');
    return { scroll: w.scrollHeight, client: w.clientHeight, gapSignToFoot: Math.round(f.getBoundingClientRect().top - s.getBoundingClientRect().bottom),
      fonts: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))] }; });
  console.log(JSON.stringify(m));
  await p.screenshot({ path: out + '.png', clip: { x: 0, y: 0, width: W, height: H } });
  await p.pdf({ path: out + '.pdf', width: W + 'px', height: H + 'px', printBackground: true, pageRanges: '1' });
  await b.close();
})();
