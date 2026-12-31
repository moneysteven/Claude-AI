// node render-real.js   → happy-new-year-2027-part1.png/.jpg and -part2.png/.jpg (2160x3840 each) + fit report
const { chromium } = require('playwright'); const path = require('path'); const { execFileSync } = require('child_process');
(async () => {
  const b = await chromium.launch();
  for (const n of [1, 2]) {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1.5 });
    p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto('file://' + path.resolve('photo-card.html') + '#' + n, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready); await p.waitForFunction(() => document.body.dataset.ready === '1'); await p.waitForTimeout(600);
    const m = await p.evaluate(n => { const s = document.getElementById('s' + n), c = s.querySelector('.content'), msg = s.querySelector('.msg');
      return { scroll: c.scrollHeight, client: c.clientHeight, msgTop: Math.round(msg.getBoundingClientRect().top), msgBottom: Math.round(msg.getBoundingClientRect().bottom) }; }, n);
    console.log('part' + n, JSON.stringify(m));
    const out = `new-year-2027-photo-part${n}`;
    await p.screenshot({ path: out + '.png', clip: { x: 0, y: 0, width: 1080, height: 1920 } });
    execFileSync('python3', ['-c', `from PIL import Image; im=Image.open('${out}.png').convert('RGB'); im.save('${out}.jpg',quality=93,optimize=True,progressive=True)`]);
    await p.close();
  }
  await b.close();
})();
