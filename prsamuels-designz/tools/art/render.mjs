/* Draws the sample charts and writes low-resolution, watermarked WebP
   previews into site/assets/previews. Needs Playwright.
     node tools/art/render.mjs            all
     node tools/art/render.mjs k-shapes   only these ids
     node tools/art/render.mjs --hero     the 14 classroom charts
   Three files each:  id.webp (800px long edge), id-s.webp (400px),
   id-wall.webp (angled on a classroom wall). */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { wallLayout } from '../../site/assets/js/scene/journey.js';
import { charts } from './charts.mjs';
import { products } from '../../site/data/products.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const out = new URL('../../site/assets/previews/', import.meta.url);
const { readFileSync } = await import('node:fs');
const face = (family, file, w) => `@font-face{font-family:'${family}';font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(new URL(file, import.meta.url)).toString('base64')})}`;
const fonts = face('Chewy', 'fonts/chewy-latin-400-normal.woff2', 400) + face('Titan One', 'fonts/titan-one-latin-400-normal.woff2', 400) + face('Baloo 2', 'fonts/baloo-2-latin-wght-normal.woff2', '400 800') + face('Fredoka', 'fonts/fredoka-latin-wght-normal.woff2', '300 700');

const borders = {
  solid: (a, b) => `background:${a};box-shadow:inset 0 0 0 5px ${a}, inset 0 0 0 9px ${b}`,
  ruler: (a) => `background:repeating-linear-gradient(90deg,#2B2B3A 0 1.5px,transparent 1.5px 10px) 0 0/100% 7px no-repeat,repeating-linear-gradient(90deg,#2B2B3A 0 1.5px,transparent 1.5px 10px) 0 100%/100% 7px no-repeat,repeating-linear-gradient(0deg,#2B2B3A 0 1.5px,transparent 1.5px 10px) 0 0/7px 100% no-repeat,repeating-linear-gradient(0deg,#2B2B3A 0 1.5px,transparent 1.5px 10px) 100% 0/7px 100% no-repeat,#FFD24A`,
  stripe: (a, b) => `background:repeating-linear-gradient(45deg,${a} 0 14px,${b} 14px 28px)`,
  dots: (a, b) => `background:radial-gradient(${b} 4px,transparent 4.5px) 0 0/20px 20px,${a}`,
  scallop: (a) => `background:${a}`,
};
const scallop = (bg) => `background:radial-gradient(circle at 12.500px 12.500px,${bg} 12px,transparent 12.500px) -12.500px -12.500px/25px 25px;`;

function html(id) {
  const { title, look: [bg, edge, a, b, font], body, wide, dark } = charts[id];
  const [W, H] = wide ? [850, 550] : [550, 850];
  const marks = Array.from({ length: 7 }, (_, i) => `<div style="top:${i * 19 + 2}%;left:${i % 2 ? -34 : -12}%">${'PRSamuels Designz - Preview &nbsp; &nbsp; &nbsp; '.repeat(4)}</div>`).join('');
  return `<!doctype html><style>${fonts}
*{box-sizing:border-box;margin:0;padding:0}
body{width:${W}px;height:${H}px;overflow:hidden;font:600 19px/1.2 'Fredoka';color:#2B2B3A}
.chart{position:relative;width:${W}px;height:${H}px;padding:18px;${borders[edge](a, b)}}
.edge{position:absolute;inset:6px;${edge === 'scallop' ? scallop(bg) : ''}}
.in{position:relative;height:100%;padding:12px 14px 14px;border-radius:${edge === 'scallop' ? 4 : 12}px;background:${bg};display:flex;flex-direction:column;gap:10px;${edge === 'scallop' ? '' : 'border:3px solid #2B2B3A;'}}
h1{font:800 66px/1 '${font}';text-align:center;color:${dark ? b : a};paint-order:stroke;-webkit-text-stroke:${dark ? 0 : 7}px #fff;letter-spacing:.01em;text-wrap:balance;padding:2px 0 4px;${dark ? '' : 'filter:drop-shadow(0 3px 0 rgb(43 43 58 / .85))'}}
b{font-weight:700}.big{font-family:'${font}','Baloo 2';font-weight:800;line-height:1}
.grid{display:grid;gap:12px;flex:1;min-height:0;grid-auto-rows:1fr}
.box{flex:1;min-height:0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:8px;border:3px solid var(--c);border-radius:16px;background:#fff;text-align:center;overflow:hidden}
.box>b{font-size:30px}.box>span{font-size:19px;font-weight:500}
.head{align-self:stretch;margin-inline:-8px;padding:7px 6px;color:#fff;font:800 24px/1.1 'Baloo 2'}
.row{display:flex;align-items:center;justify-content:space-evenly;gap:10px;width:100%}
.count{display:flex;flex-wrap:wrap;gap:3px;justify-content:center;max-width:210px}
.mini{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:21px}
.fig{display:block;max-width:100%;max-height:100%;font-family:'Fredoka'}
.tip{padding:8px 14px;border-radius:12px;background:#FFE58A;border:2.500px solid #2B2B3A;text-align:center;font-weight:500;font-size:19px;color:#2B2B3A}
.say{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;width:215px}.say b{font-size:33px;line-height:1.1}.say span{font-weight:500;font-size:20px}
em{font-style:normal;font-weight:500;font-size:19px;padding:3px 10px;border-radius:8px;background:#FFF1BD}
.to{display:flex;flex-direction:column;gap:6px;font-size:25px;width:100px;text-align:left}
ul{list-style:none;font-size:20px;line-height:1.5}
.table{display:grid;grid-template-columns:1.300fr 1fr 1fr;align-items:center;justify-items:center;width:100%;font-size:23px;text-align:center}.table.four{grid-template-columns:repeat(4,1fr);font-size:20px}
.mark{display:grid;place-items:center;flex:none;width:98px;height:98px;border-radius:20px;color:#fff;font:800 76px/1 'Baloo 2'}
.lines{display:flex;flex-direction:column;flex:1;justify-content:space-around;font-size:18px;font-weight:500;white-space:nowrap}.lines.wide{flex:none;gap:4px;padding-bottom:4px}
.frac{display:inline-flex;flex-direction:column;align-items:center;line-height:1.05;font-weight:700;vertical-align:middle}.frac i{font-style:normal;padding:0 6px}.frac i+i{border-top:3px solid #2B2B3A}
.bar{display:flex;flex:1;border:3px solid #2B2B3A;border-radius:6px;overflow:hidden}.bar i{flex:1}.bar i+i{border-left:2px solid #2B2B3A}.eq{font-size:24px!important}
.pair{display:flex;gap:7px;width:100%}.pair b{flex:1;padding:12px 2px;border-radius:9px;font-size:22px}
.pills{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;padding:4px 4px 10px}.pills b{padding:7px 16px;border:3px solid;border-radius:99px;font-size:23px}
.fos{display:flex;flex-direction:column;gap:3px;align-items:flex-start;width:100%;text-align:left}.fos b{font-size:27px;line-height:1}.fos span{font-weight:500}
.work{display:flex;flex-direction:column;align-items:center;gap:8px;font:800 34px/1.1 'Baloo 2'}.work mark{background:#FFE58A;border-radius:8px;padding:0 8px;color:inherit}.work b{color:${a};font-size:42px}
.member{display:flex;align-items:center;gap:10px;width:100%;text-align:left;font-size:19px;line-height:1.05}.member i{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;font-style:normal;font-size:17px}
.crayon{flex:1;display:grid;place-items:center;border:3px solid #2B2B3A;border-radius:10px 54px 54px 10px;color:#fff;box-shadow:inset 26px 0 0 rgb(0 0 0/.14),inset -46px 0 0 rgb(255 255 255/.24)}.crayon b{font:400 45px/1 'Chewy';letter-spacing:.03em}
.bubble{position:relative;display:grid;place-items:center;border:4px solid var(--c);border-radius:30px;background:#fff;text-align:center;color:var(--c)}.bubble b{font:400 33px/1 'Chewy';letter-spacing:.02em}.bubble::after{content:'';position:absolute;bottom:-15px;left:34px;width:22px;height:22px;background:#fff;border:solid var(--c);border-width:0 4px 4px 0;transform:skewX(28deg) rotate(45deg)}
.tags p{position:absolute;padding:5px 11px;border:3px solid var(--c);border-radius:11px;background:#fff;text-align:left;font-weight:500;font-size:16px;line-height:1.15;max-width:172px}.tags b{display:block;color:var(--c);font-size:20px}.box:has(.tags){position:relative}
.space{flex:1;min-height:0;display:grid;place-items:center}
.label{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly}.label>div{display:flex;justify-content:space-between;width:92%}.label strong{font:400 108px/1 'Titan One';color:var(--c);white-space:nowrap;filter:drop-shadow(0 4px 0 #2B2B3A)}
.wm{position:absolute;inset:0;overflow:hidden}.wm div{position:absolute;white-space:nowrap;font:700 21px/1 'Fredoka';color:rgb(31 36 48/.15);text-shadow:0 0 1px rgb(255 255 255/.4);transform:rotate(-28deg);transform-origin:0 0}
</style><div class="chart"><div class="edge"></div><div class="in">${title ? `<h1>${title}</h1>` : ''}${body}</div><div class="wm">${marks}</div></div>`;
}

/* A laminated chart tacked to a light blue classroom wall. */
function wall(png, wide, i) {
  const turn = [[-17, 3], [15, 2], [-13, 4], [18, 3]][i % 4];
  const w = wide ? 500 : 352, h = wide ? 324 : 544, left = turn[0] < 0;
  return `<!doctype html><style>*{margin:0}body{width:600px;height:660px;overflow:hidden;display:grid;place-items:center;perspective:1300px;background:
radial-gradient(circle at ${left ? '20% 8%' : '80% 8%'},rgb(255 255 255/.75),transparent 60%),linear-gradient(180deg,#DDEBF4,#C9DDEA)}
.c{position:relative;width:${w}px;height:${h}px;transform:rotateY(${turn[0]}deg) rotateX(${turn[1]}deg) rotateZ(${left ? -1.2 : 1.1}deg)}
.s{position:absolute;inset:6px;box-shadow:${left ? 16 : -16}px 22px 34px rgb(38 62 84/.42),${left ? 3 : -3}px 4px 7px rgb(38 62 84/.4)}
img{position:absolute;inset:0;width:100%;height:100%;border-radius:7px;outline:4px solid rgb(255 255 255/.6)}
.g{position:absolute;inset:-4px;border-radius:9px;background:linear-gradient(${left ? 112 : 248}deg,transparent 22%,rgb(255 255 255/.34) 32%,rgb(255 255 255/.12) 40%,transparent 41%,transparent 62%,rgb(255 255 255/.16) 68%,transparent 74%)}
i{position:absolute;width:17px;height:17px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0 12%,${['#E5484D', '#2F78C4', '#FFCF3F', '#3B9B58'][i % 4]} 30%);box-shadow:2px 4px 4px rgb(0 0 0/.35)}</style>
<div class="c"><div class="s"></div><img src="${png}"><div class="g"></div><i style="top:7px;left:7px"></i><i style="top:7px;right:7px"></i><i style="bottom:7px;left:7px"></i><i style="bottom:7px;right:7px"></i></div>`;
}

// --hero: sharper copies (1000px, still watermarked) of the charts in the 3D classroom
const hero = process.argv.includes('--hero');
if (hero) mkdirSync(new URL('../../site/assets/hero/charts/', import.meta.url), { recursive: true });
const only = hero ? wallLayout(false).charts.map((c) => c.id) : process.argv.slice(2);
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
    const [id, i] = job, wide = !!charts[id].wide, [W, H] = wide ? [850, 550] : [550, 850];
    await page.setContent(html(id));
    const spill = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.fonts].map((f) => f.load()));
      const h1 = document.querySelector('h1');
      if (h1) for (let s = 66; s > 30 && (h1.offsetHeight > ((h1.querySelector('br') || h1.textContent.length > 19) ? 104 : 74) || h1.scrollWidth > h1.clientWidth); s -= 2) h1.style.fontSize = `${s - 2}px`;
      const bad = [...document.querySelectorAll('.in,.box,.grid,.row,.say,.lines,.head,.label')].filter((e) => e.scrollHeight > e.clientHeight + 3 || e.scrollWidth > e.clientWidth + 3);
      return bad.map((e) => `${e.className} ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}: ${e.textContent.slice(0, 24)}`).slice(0, 3);
    });
    if (spill.length) console.log(`OVERFLOW ${id}\n  ${spill.join('\n  ')}`);
    const save = (name, data) => writeFileSync(new URL(name, out), Buffer.from(data, 'base64'));
    if (hero) { save(`../hero/charts/${id}.webp`, await shoot(page, cdp, W, H, 1000 / 850, 82)); continue; }
    save(`${id}.webp`, await shoot(page, cdp, W, H, 800 / 850, 74));
    save(`${id}-s.webp`, await shoot(page, cdp, W, H, 400 / 850, 72));
    const flat = await shoot(page, cdp, W, H, 1, undefined, 'png');
    await page.setContent(wall(`data:image/png;base64,${flat}`, wide, i));
    await page.evaluate(() => document.images[0].decode());
    save(`${id}-wall.webp`, await shoot(page, cdp, 600, 660, 1, 76));
  }
  await page.close();
}
await Promise.all([worker(), worker(), worker(), worker()]);
await browser.close();
