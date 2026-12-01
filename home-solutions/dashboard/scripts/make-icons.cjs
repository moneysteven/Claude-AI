// Renders the PWA icons from the logo's house mark (navy tile, sky house). Run: node scripts/make-icons.cjs
const { chromium } = require("playwright");
const path = require("path");
const house = (scale) => `<g transform="translate(256 256) scale(${scale}) translate(-45 10)"><path d="M28 -13.9 45 -20.6 62 -13.9 56.2 .6H33.8Z" fill="#26A8E0" stroke="#182333" stroke-width="1.3" stroke-linejoin="round" paint-order="stroke"/><rect x="42" y="-7.4" width="6" height="8" fill="#182333"/></g>`;
const svg = (scale, rounded) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" ${rounded ? 'rx="96"' : ""} fill="#182333"/>${house(scale)}</svg>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const out = (n) => path.join(__dirname, "..", "public", "icons", n);
  const shot = async (markup, size, file) => {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0;background:transparent">${markup.replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
    await p.locator("svg").screenshot({ path: out(file), omitBackground: true });
  };
  await shot(svg(7.5, true), 512, "icon-512.png");
  await shot(svg(7.5, true), 192, "icon-192.png");
  await shot(svg(5.5, false), 512, "icon-maskable-512.png"); // safe zone: full bleed, smaller mark
  await shot(svg(7, false), 180, "apple-touch-icon.png");
  await b.close();
})();
