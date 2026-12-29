/* Draws the sample charts and writes low-resolution, watermarked WebP
   previews into site/assets/previews. Needs Playwright.
     node tools/art/render.mjs            all
     node tools/art/render.mjs k-shapes   only these ids
     node tools/art/render.mjs --hero     the classroom charts
   Three files each:  id.webp (800px long edge), id-s.webp (400px),
   id-wall.webp (angled on a classroom wall). */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { charts } from './charts.mjs';
import { products } from '../../site/data/products.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const out = new URL('../../site/assets/previews/', import.meta.url);
const { readFileSync } = await import('node:fs');
const face = (family, file, w) => `@font-face{font-family:'${family}';font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(new URL(`../../site/assets/fonts/${file}`, import.meta.url)).toString('base64')})}`;
const fonts = face('Fraunces', 'fraunces-latin-opsz-normal.woff2', '100 900') + face('Hanken Grotesk', 'hanken-grotesk-latin-wght-normal.woff2', '100 900');

/* Any colour in the artwork becomes a shade of one of the quiet tones. */
const hsl = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
  return [d ? (60 * (hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360 : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
};
const TONES = [[345, 361, '#CB8F70'], [0, 22, '#CB8F70'], [22, 36, '#BC8A69'], [36, 66, '#D2A853'], [66, 168, '#7E9B78'], [168, 292, '#7C9FB6'], [292, 345, '#CFA092']];
const own = new Set(['#7E9B78', '#CB8F70', '#7C9FB6', '#D2A853', '#2F2A25']);
const quieten = (body, keep) => body.replace(/#[0-9A-Fa-f]{6}\b/g, (hex) => {
  hex = hex.toUpperCase();
  const [h, s, l] = hsl(hex);
  if (own.has(hex) || (s < .3 && l > .3 && l < .85)) return hex;
  if (keep) return `hsl(${h.toFixed(0)} ${(s * 62).toFixed(0)}% ${(l * 100 * .9 + 7).toFixed(0)}%)`;
  if (l < .27 && s < .45) return '#2F2A25';
  const tone = TONES.find(([a, b]) => h >= a && h < b)[2];
  const [th, ts, tl] = hsl(tone), lit = l > .85 ? .9 : Math.min(.8, Math.max(.42, tl * .6 + l * .4));
  return `hsl(${th.toFixed(0)} ${(ts * 100).toFixed(0)}% ${(lit * 100).toFixed(0)}%)`;
}).replace(/(<text[^>]*?fill=")(?!#6B6055)[^"]*/g, '$1#2F2A25');

function html(id) {
  const { title, body, wide, keep } = charts[id];
  const [W, H] = wide ? [850, 550] : [550, 850];
  const marks = Array.from({ length: 7 }, (_, i) => `<div style="top:${i * 19 + 2}%;left:${i % 2 ? -34 : -12}%">${'PRSamuels Designz - Preview &nbsp; &nbsp; &nbsp; '.repeat(4)}</div>`).join('');
  return `<!doctype html><style>${fonts}
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;overflow:hidden;font:400 19px/1.3 'Hanken Grotesk';color:#2F2A25}
.chart{position:relative;width:${W}px;height:${H}px;padding:36px 34px 30px;background:#FBF8F2}
.in{position:relative;height:100%;display:flex;flex-direction:column;gap:12px}
h1{font:300 62px/1.06 'Fraunces';letter-spacing:-.02em;text-align:center;text-wrap:balance;padding:0 0 16px}
b,strong{font-weight:500}b,strong,span,em,i{color:#2F2A25!important}.serif,.big{font-family:'Fraunces'!important;font-weight:350!important;line-height:1}
.grid{display:grid;gap:10px;flex:1;min-height:0;grid-auto-rows:1fr}
.box{flex:1;min-height:0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;padding:6px;text-align:center;overflow:hidden}
.in>.box+.box,.in>.tip+.box{border-top:1px solid #E3DACC}
.box>b{font-size:28px;font-weight:450}.box>span{font-size:18px;color:#6B6055!important}
.head{align-self:stretch;padding:4px 6px 9px;background:none!important;border-bottom:1px solid #D6CCBE;font:400 25px/1.1 'Fraunces'}
.row{display:flex;align-items:center;justify-content:space-evenly;gap:10px;width:100%}
.count{display:flex;flex-wrap:wrap;gap:3px;justify-content:center;max-width:210px}
.mini{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:20px}
.fig{display:block;max-width:100%;max-height:100%;font-family:'Hanken Grotesk'}.fig text{font-weight:450}.fig text.serif{font-weight:350}
.tip{padding:12px 6px 0;text-align:center;font-size:17px;color:#6B6055}.tip b{color:inherit!important}
.num{display:flex;align-items:center;gap:16px;border-top:1px solid #E3DACC}.num>.serif{width:62px;font-size:56px;text-align:center;letter-spacing:-.04em}.num b{display:block;font-size:19px;font-weight:400;color:#6B6055!important}
.kick{font-size:18px;color:#6B6055}.kick .serif{font-size:29px;margin-right:8px}
.say{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;width:215px}.say b{font:400 30px/1.12 'Fraunces'}.say span{font-size:18px;color:#6B6055!important}
em{font-style:normal;font-size:18px}
.to{display:flex;flex-direction:column;gap:6px;font-size:23px;width:100px;text-align:left}
ul{list-style:none;font-size:19px;line-height:1.5}
.table{display:grid;grid-template-columns:1.300fr 1fr 1fr;align-items:center;justify-items:center;width:100%;font-size:20px;text-align:center}.table.four{grid-template-columns:repeat(4,1fr);font-size:18px}
.mark{display:grid;place-items:center;flex:none;width:98px;height:98px;background:none!important;font:300 70px/1 'Fraunces'}
.lines{display:flex;flex-direction:column;flex:1;justify-content:space-around;font-size:17px;white-space:nowrap}.lines.wide{flex:none;gap:4px;padding-bottom:4px}
.frac{display:inline-flex;flex-direction:column;align-items:center;line-height:1.12;font-family:'Fraunces';vertical-align:middle}.frac i{font-style:normal;padding:0 6px}.frac i+i{border-top:1.500px solid #2F2A25}
.bar{display:flex;flex:1;border:1.500px solid #2F2A25;overflow:hidden}.bar i{flex:1}.bar i+i{border-left:1px solid #2F2A25}
.pair{display:flex;gap:7px;width:100%;border-top:1px solid #E3DACC}.pair b{flex:1;padding:12px 2px;background:none!important;font-size:20px}
.pills{display:flex;flex-wrap:wrap;gap:6px 26px;justify-content:center;padding:4px 4px 10px}.pills b{font-size:22px;font-weight:400}
.fos{display:flex;flex-direction:column;gap:3px;align-items:flex-start;width:100%;text-align:left}.fos b{font:400 27px/1.1 'Fraunces'}.fos span{color:#6B6055!important}
.work{display:flex;flex-direction:column;align-items:center;gap:8px;font:300 34px/1.1 'Fraunces'}.work mark{background:#EFE6D3;padding:0 8px;color:inherit}.work b{font-size:42px;font-weight:400}
.member{display:flex;align-items:center;gap:12px;width:100%;text-align:left;font-size:18px;line-height:1.1}.member i{flex:none;width:26px;background:none!important;font:300 23px/1 'Fraunces'}
.crayon{flex:1;display:grid;place-items:center;background:none!important;border-top:1px solid #E3DACC}.crayon b{font:300 44px/1 'Fraunces'}
.bubble{display:grid;place-items:center;border-top:1px solid #E3DACC;text-align:center}.bubble b{font:300 32px/1.1 'Fraunces'}
.tags p{position:absolute;padding:5px 9px;background:rgb(251 248 242/.92);text-align:left;font-size:15.500px;line-height:1.2;max-width:172px;color:#6B6055}.tags b{display:block;font:400 20px/1.2 'Fraunces'}.box:has(.tags){position:relative}
.space{flex:1;min-height:0;display:grid;place-items:center}
.label{flex:1;display:grid;place-items:center}.label>div{display:none}.label strong{font:300 112px/1 'Fraunces';letter-spacing:-.03em;white-space:nowrap}
.wm{position:absolute;inset:0;overflow:hidden}.wm div{position:absolute;white-space:nowrap;font:500 20px/1 'Hanken Grotesk';color:rgb(47 42 37/.11);transform:rotate(-28deg);transform-origin:0 0}
</style><div class="chart"><div class="in">${title ? `<h1>${title}</h1>` : ''}${quieten(body, keep)}</div><div class="wm">${marks}</div></div>`;
}

/* A laminated chart on a plain stone wall, in soft daylight. */
function wall(png, wide) {
  const w = wide ? 470 : 344, h = wide ? 304 : 532;
  return `<!doctype html><style>*{margin:0}body{width:600px;height:660px;overflow:hidden;display:grid;place-items:center;background:radial-gradient(90% 80% at 24% 18%,#EDE7DD,transparent),#E6DFD4}
img{width:${w}px;height:${h}px;border-radius:15px;box-shadow:0 0 0 2px rgb(255 255 255/.6),3px 5px 8px rgb(74 59 43/.2),16px 26px 44px rgb(74 59 43/.2)}</style><img src="${png}">`;
}

// --hero: sharper copies (1000px, still watermarked) of the charts in the 3D classroom
const hero = process.argv.includes('--hero');
if (hero) mkdirSync(new URL('../../site/assets/hero/charts/', import.meta.url), { recursive: true });
const only = hero ? ['k-shapes', 'k-numbers-10', 'g3-fractions', 'g2-plant', 'g5-solar', 'g3-compass', 'g4-water'] : process.argv.slice(2);
const jobs = products.map((p, i) => [p.id, i]).filter(([id]) => !only.length || only.includes(id));
for (const [id] of jobs) if (!charts[id]) throw new Error(`No artwork for ${id}`);

const browser = await chromium.launch();
async function shoot(page, cdp, w, h, scale, quality, format = 'webp') {
  const { data } = await cdp.send('Page.captureScreenshot', { format, quality, clip: { x: 0, y: 0, width: w, height: h, scale } });
  return data;
}
async function worker() {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  const cdp = await page.context().newCDPSession(page);
  for (let job; (job = jobs.shift());) {
    const [id] = job, wide = !!charts[id].wide, [W, H] = wide ? [850, 550] : [550, 850];
    await page.setContent(html(id));
    const spill = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.fonts].map((f) => f.load()));
      const h1 = document.querySelector('h1');
      if (h1) for (let s = 66; s > 30 && (h1.offsetHeight > ((h1.querySelector('br') || h1.textContent.length > 19) ? 138 : 86) || h1.scrollWidth > h1.clientWidth); s -= 2) h1.style.fontSize = `${s - 2}px`;
      const bad = [...document.querySelectorAll('.in,.box,.grid,.row,.say,.lines,.head,.label')].filter((e) => e.scrollHeight > e.clientHeight + 3 || e.scrollWidth > e.clientWidth + 3);
      return bad.map((e) => `${e.className} ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}: ${e.textContent.slice(0, 24)}`).slice(0, 3);
    });
    if (spill.length) console.log(`OVERFLOW ${id}\n  ${spill.join('\n  ')}`);
    const save = (name, data) => writeFileSync(new URL(name, out), Buffer.from(data, 'base64'));
    if (hero) { save(`../hero/charts/${id}.webp`, await shoot(page, cdp, W, H, 1000 / 850, 82)); continue; }
    save(`${id}.webp`, await shoot(page, cdp, W, H, 800 / 850, 74));
    save(`${id}-s.webp`, await shoot(page, cdp, W, H, 400 / 850, 72));
    const flat = await shoot(page, cdp, W, H, 1, undefined, 'png');
    await page.setContent(wall(`data:image/png;base64,${flat}`, wide));
    await page.evaluate(() => document.images[0].decode());
    save(`${id}-wall.webp`, await shoot(page, cdp, 600, 660, 1, 76));
  }
  await page.close();
}
await Promise.all([worker(), worker(), worker(), worker()]);
await browser.close();
