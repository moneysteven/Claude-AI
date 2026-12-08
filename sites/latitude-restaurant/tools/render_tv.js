// Renders tools/tv-screen.html to _source/web/tv-screen.png (1600 x 900), the picture tools/clean_photos.py puts on the bar TV.
// usage (from the site folder): node tools/render_tv.js
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto('file://' + path.resolve(__dirname, 'tv-screen.html'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.resolve(__dirname, '../_source/web/tv-screen.png') });
  await browser.close();
})();
