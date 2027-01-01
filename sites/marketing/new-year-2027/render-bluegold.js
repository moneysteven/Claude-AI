// node render-bluegold.js → new-year-2027-flyer.png/.jpg (1080x1620 @2x) and new-year-2027-full-message.png/.jpg (1080x1920 @2x)
const { chromium } = require('playwright'); const path = require('path'); const { execFileSync } = require('child_process');
(async () => {
  const b = await chromium.launch();
  for (const [n, h, out] of [[1, 1620, 'new-year-2027-flyer'], [2, 1920, 'new-year-2027-full-message']]) {
    const p = await b.newPage({ viewport: { width: 1080, height: h }, deviceScaleFactor: 2 });
    p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto('file://' + path.resolve('blue-gold.html') + '#' + n, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready); await p.waitForFunction(() => document.body.dataset.ready === '1'); await p.waitForTimeout(700);
    const m = await p.evaluate(n => { const pg = document.getElementById('p' + n); const r = {};
      if (n === 1) { const l = pg.querySelector('.left').getBoundingClientRect(); r.leftBottom = Math.round(l.bottom); r.bandTop = Math.round(pg.querySelector('.band').getBoundingClientRect().top); }
      else { const f = pg.querySelector('.full'); r.scroll = f.scrollHeight; r.client = f.clientHeight; }
      return r; }, n);
    console.log(out, JSON.stringify(m));
    await p.screenshot({ path: out + '.png', clip: { x: 0, y: 0, width: 1080, height: h } });
    execFileSync('python3', ['-c', `from PIL import Image; im=Image.open('${out}.png').convert('RGB'); im.save('${out}.jpg',quality=93,optimize=True,progressive=True)`]);
    await p.close();
  }
  await b.close();
})();
