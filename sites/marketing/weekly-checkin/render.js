// node render.js <html> <out-prefix>   → <out>.png (2160x2880), <out>.jpg, <out>.pdf, and reports overflow
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const [src, out] = [path.resolve(process.argv[2]), process.argv[3]];
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1440 }, deviceScaleFactor: 2 });
  await p.goto('file://' + src, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const m = await p.evaluate(() => { const i = document.querySelector('.inner'), c = document.querySelector('.contact'), r = document.querySelector('.regards');
    return { innerScroll: i.scrollHeight, innerClient: i.clientHeight, gapAboveContact: Math.round(c.getBoundingClientRect().top - r.getBoundingClientRect().bottom),
      fonts: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family).filter((v, k, a) => a.indexOf(v) === k) }; });
  console.log(JSON.stringify(m));
  await p.screenshot({ path: out + '.png', clip: { x: 0, y: 0, width: 1080, height: 1440 } });
  await p.pdf({ path: out + '.pdf', width: '1080px', height: '1440px', printBackground: true, pageRanges: '1' });
  await b.close();
})();
