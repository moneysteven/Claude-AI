// usage: node tools/render_samples.js   (run from apps/meet-conroy)
// Screenshots the sample-output HTML in _source/ with Playwright at deviceScaleFactor 1, using the app's fonts.
const { chromium } = require('playwright');
const path = require('path');
const root = path.resolve(__dirname, '..');
const jobs = [
  ['_source/promo-silk-press.html', '', 1080, 1350, 'assets/img/promo-silk-press.png'],
  ['_source/promo-silk-press.html', '?square=1', 1080, 1080, 'assets/img/promo-silk-press-square.png'],
  ['_source/ebook-salon-pricing.html', '', 1200, 1800, 'assets/img/ebook-salon-pricing.png'],
];
(async () => {
  const browser = await chromium.launch();
  for (const [file, q, w, h, out] of jobs) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.goto('file://' + path.join(root, file) + q, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const fams = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight));
    if (!fams.some(f => f.includes('Cinzel'))) console.warn('WARNING: Cinzel did not load for', file, fams);
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(root, out), clip: { x: 0, y: 0, width: w, height: h } });
    console.log('rendered', out);
    await page.close();
  }
  await browser.close();
})();
