// usage: node tools/render_logo.js   -> assets/img/logo.png (light text, for dark backgrounds) and logo-on-light.png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const font = f => 'data:font/woff2;base64,' + fs.readFileSync(path.join('assets/fonts', f)).toString('base64');
const mark = fs.readFileSync('assets/img/logo-mark.svg', 'utf8');
const page = (ink) => `<style>@font-face{font-family:O;font-weight:100 900;font-stretch:62% 125%;src:url(${font('archivo-latin.woff2')})}@font-face{font-family:I;src:url(${font('manrope-latin.woff2')})}
html,body{margin:0;background:transparent}.l{display:inline-flex;align-items:center;gap:26px;padding:24px 34px;font-size:120px}
.l svg{width:136px;height:136px}.t{display:flex;flex-direction:column}.n{font:800 expanded 1em/.86 O;letter-spacing:.01em;color:${ink}}
.s{font:800 .32em/1 I;letter-spacing:.46em;color:#FF5A1F;margin-top:.42em;padding-left:.1em}</style>
<div class="l">${mark}<div class="t"><span class="n">BLAKE</span><span class="s">PARTS SHOP</span></div></div>`;
(async () => { const b = await chromium.launch(), p = await b.newPage({ deviceScaleFactor: 2 });
  for (const [ink, out] of [['#FFFFFF', 'logo.png'], ['#0D0E10', 'logo-on-light.png']]) {
    await p.setContent(page(ink)); await p.evaluate(() => document.fonts.ready);
    await (await p.$('.l')).screenshot({ path: 'assets/img/' + out, omitBackground: true }); }
  await b.close(); })();
