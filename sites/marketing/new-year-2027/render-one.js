// node render-one.js → new-year-2027-all-in-one.png (2160x4800) and .jpg; prints how the text fits
const { chromium } = require('playwright'); const path = require('path'); const { execFileSync } = require('child_process');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 2400 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + path.resolve('one-page.html'), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready); await p.waitForFunction(() => document.body.dataset.ready === '1'); await p.waitForTimeout(700);
  console.log(JSON.stringify(await p.evaluate(() => ({
    leadBottom: Math.round(document.querySelector('.lead').getBoundingClientRect().bottom),
    bodyBottom: Math.round(document.querySelector('.body').getBoundingClientRect().bottom),
    bandTop: Math.round(document.querySelector('.band').getBoundingClientRect().top) }))));
  await p.screenshot({ path: 'new-year-2027-all-in-one.png', clip: { x: 0, y: 0, width: 1080, height: 2400 } });
  execFileSync('python3', ['-c', "from PIL import Image; im=Image.open('new-year-2027-all-in-one.png').convert('RGB'); im.save('new-year-2027-all-in-one.jpg',quality=93,optimize=True,progressive=True)"]);
  await b.close();
})();
