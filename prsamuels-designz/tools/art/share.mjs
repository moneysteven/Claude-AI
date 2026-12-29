/* Draws site/assets/share.jpg, the picture shown when a link is shared.
   Needs the local site running (npm start). Run: node tools/art/share.mjs */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
await p.goto('http://localhost:4173/about.html');
await p.evaluate(() => {
  const crown = document.querySelector('.crown').cloneNode(true), name = document.querySelector('.wordmark span').textContent, line = document.querySelector('.tagline').textContent;
  document.querySelectorAll('.site-header, .tabbar, .site-footer, .loader').forEach((n) => n.remove());
  const main = document.querySelector('main');
  main.style.cssText = 'height:630px;padding:0 0 14px;display:grid;place-content:center;justify-items:center';
  main.innerHTML = '<div class="script" style="font-size:118px;line-height:1.1"></div><p style="font:300 46px/1.3 var(--font-head)"></p>';
  crown.style.cssText = 'width:104px;height:96px;stroke-width:1.5'; main.prepend(crown);
  main.children[1].textContent = name; main.children[2].textContent = line;
});
await p.waitForTimeout(900);
await p.screenshot({ path: new URL('../../site/assets/share.jpg', import.meta.url).pathname, type: 'jpeg', quality: 86 });
await b.close();
