// Makes the logo test pictures in test/fixtures/ (PHASE-1-BRIEF.md §9 "Fixtures"). Run once; the files are kept in the
// repository so every test run uses the same bytes:
//   node tools/make-logo-fixtures.mjs
// Everything is drawn here from a fixed seed (no outside pictures). logo.jpg needs a browser's JPEG encoder, so this
// tool uses the machine's preinstalled Playwright (never an app dependency).
//   logo.png             800 × 300, a teal mark and orange lines on a transparent background
//   logo.jpg             about 1.9 MB, photo-like (a sunset with grain), 1024 × 1024; its fitted PNG is over 2 MB
//   logo.svg             a purple mark, with a <script> and an external entity that must never run or load
//   logo.gif             a GIF (the wrong type for the browser check)
//   too-big.png          a real PNG of 2,149,800 bytes ("2.1 MB" however you count it; over the 2 MB limit)
//   wrong-magic.png      a GIF named .png
//   polyglot.png         a valid PNG with an HTML page in a text chunk and after IEND
//   bomb.png             1024 × 1024 header, image data that inflates to 256 MB
//   bad-crc.png          a valid PNG with one wrong CRC
//   huge-dimensions.png  a 30000 × 30000 header
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, createDeflate, crc32 } from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { encodePng, SIGNATURE } from '../server/services/png.js';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'test', 'fixtures');
mkdirSync(out, { recursive: true });
const save = (name, bytes) => { writeFileSync(join(out, name), bytes); console.log(`${name}  ${bytes.length} bytes`); };

// A small fixed-seed generator (mulberry32), so the files are the same every time.
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}
function ihdr(w, h, colour = 6) {
  const d = Buffer.alloc(13);
  d.writeUInt32BE(w, 0); d.writeUInt32BE(h, 4); d[8] = 8; d[9] = colour;
  return chunk('IHDR', d);
}
const iend = () => chunk('IEND', Buffer.alloc(0));

// ---- logo.png: shapes with soft (anti-aliased) edges ----
function drawLogo(w, h) {
  const px = Buffer.alloc(w * h * 4);
  const put = (x, y, [r, g, b], cover) => {
    if (cover <= 0) return;
    const i = (y * w + x) * 4;
    const a0 = px[i + 3] / 255, a1 = Math.min(1, cover);
    const a = a1 + a0 * (1 - a1);
    const mix = (c0, c1) => Math.round((c1 * a1 + c0 * a0 * (1 - a1)) / (a || 1));
    px[i] = mix(px[i], r); px[i + 1] = mix(px[i + 1], g); px[i + 2] = mix(px[i + 2], b); px[i + 3] = Math.round(a * 255);
  };
  const teal = [15, 157, 138], orange = [249, 115, 22], dark = [17, 94, 89];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x + 0.5 - 150, y + 0.5 - 150);
      put(x, y, teal, 120.5 - d);                                    // the round mark
      put(x, y, [255, 255, 255], Math.min(70.5 - d, d - 40 + 0.5));  // a ring cut in it
      const bar = (x0, x1, y0, y1, c) => put(x, y, c, Math.min(x + 0.5 - x0, x1 - x - 0.5, y + 0.5 - y0, y1 - y - 0.5) + 0.5);
      bar(310, 760, 95, 140, dark);                                   // "text" lines
      bar(310, 640, 165, 200, orange);
      bar(310, 520, 220, 245, teal);
    }
  }
  return px;
}
save('logo.png', await encodePng(drawLogo(800, 300), 800, 300));

// ---- too-big.png: noise, stored without compression, padded to exactly 2,149,800 bytes ----
{
  const r = rng(7);
  const w = 730, h = 730;
  const rows = Buffer.alloc(h * (1 + w * 4));
  for (let i = 0; i < rows.length; i++) rows[i] = (i % (1 + w * 4)) === 0 ? 0 : Math.floor(r() * 256);
  const idat = chunk('IDAT', deflateSync(rows, { level: 0 }));
  const base = SIGNATURE.length + ihdr(w, h).length + idat.length + iend().length;
  const pad = 2_149_800 - base - 12 - 'Comment'.length - 1;
  if (pad < 0) throw new Error(`too-big.png base is ${base}`);
  const text = chunk('tEXt', Buffer.concat([Buffer.from('Comment\0', 'latin1'), Buffer.alloc(pad, 0x2e)]));
  const png = Buffer.concat([SIGNATURE, ihdr(w, h), text, idat, iend()]);
  if (png.length !== 2_149_800) throw new Error(`too-big.png is ${png.length}`);
  save('too-big.png', png);
}

// ---- logo.gif and wrong-magic.png ----
const gif = Buffer.from('474946383961010001008000000000ffffff21f90401000000002c00000000010001000002024401003b', 'hex');
save('logo.gif', gif);
save('wrong-magic.png', Buffer.concat([gif, Buffer.from('\nThis is not a PNG.\n')]));

// ---- polyglot.png: a real logo, HTML in a tEXt chunk and after IEND ----
{
  const small = await encodePng(drawLogo(800, 300), 800, 300);
  const html = '<!doctype html><html><body><script>alert(document.cookie)</script><img src=x onerror=alert(1)></body></html>';
  const endAt = small.length - 12;   // where IEND starts
  const text = chunk('tEXt', Buffer.from(`Comment\0${html}`, 'latin1'));
  save('polyglot.png', Buffer.concat([small.subarray(0, endAt), text, small.subarray(endAt), Buffer.from(html, 'latin1')]));
}

// ---- bomb.png: 256 MB of zeros, which deflates to about 250 KB ----
{
  // One zlib stream over the whole 256 MB, fed 16 MB at a time.
  const zeros = Buffer.alloc(16 * 1024 * 1024);
  const z = createDeflate({ level: 9 });
  const parts = [];
  z.on('data', (c) => parts.push(c));
  const done = new Promise((res) => z.on('end', res));
  for (let i = 0; i < 16; i++) z.write(zeros);
  z.end();
  await done;
  save('bomb.png', Buffer.concat([SIGNATURE, ihdr(1024, 1024), chunk('IDAT', Buffer.concat(parts)), iend()]));
}

// ---- bad-crc.png: a valid 64 × 64 picture with the IDAT CRC changed ----
{
  const sq = Buffer.alloc(64 * 64 * 4);
  for (let i = 0; i < 64 * 64; i++) { sq[i * 4] = 190; sq[i * 4 + 1] = 18; sq[i * 4 + 2] = 60; sq[i * 4 + 3] = 255; }
  const png = Buffer.from(await encodePng(sq, 64, 64));
  const idatAt = png.indexOf(Buffer.from('IDAT', 'latin1')) - 4;
  const len = png.readUInt32BE(idatAt);
  png[idatAt + 8 + len + 3] ^= 0x5a;
  save('bad-crc.png', png);
}

// ---- huge-dimensions.png: 30000 × 30000 in the header, a little data ----
save('huge-dimensions.png', Buffer.concat([SIGNATURE, ihdr(30000, 30000), chunk('IDAT', deflateSync(Buffer.alloc(30000 * 4 + 1))), iend()]));

// ---- logo.svg ----
save('logo.svg', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE svg [
  <!ENTITY outside SYSTEM "http://example.invalid/never-loaded.txt">
]>
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="240" viewBox="0 0 600 240">
  <title>Purple Plum Cafe</title>
  <desc>&outside;</desc>
  <script>document.title = 'the logo script ran'; window.logoScriptRan = true;</script>
  <rect x="10" y="10" width="220" height="220" rx="44" fill="#7c3aed"/>
  <circle cx="120" cy="120" r="58" fill="#ffffff"/>
  <circle cx="120" cy="120" r="30" fill="#7c3aed"/>
  <rect x="262" y="66" width="320" height="42" rx="10" fill="#5b21b6"/>
  <rect x="262" y="132" width="220" height="42" rx="10" fill="#a78bfa"/>
</svg>
`, 'utf8'));

// ---- logo.jpg: a browser encodes it (Chromium's JPEG), aiming for 1.85–1.99 MB ----
{
  const require = createRequire(import.meta.url);
  const browser = await require('playwright').chromium.launch();
  try {
    const page = await browser.newPage();
    const b64 = await page.evaluate(async () => {
      // Square, so the page's fitted 1024 px PNG keeps every grain: that PNG comes out over 2 MB (the brief's "its PNG
      // is larger than 2 MB"), while the JPEG itself stays under the 2 MB limit.
      const w = 1024, h = 1024;
      const draw = (amp) => {
        const c = new OffscreenCanvas(w, h);
        const g = c.getContext('2d');
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#1e3a8a'); sky.addColorStop(0.45, '#f97316'); sky.addColorStop(0.62, '#fde68a'); sky.addColorStop(1, '#0f766e');
        g.fillStyle = sky; g.fillRect(0, 0, w, h);
        g.fillStyle = '#fef3c7'; g.beginPath(); g.arc(w * 0.62, h * 0.55, 120, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#064e3b'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.7); g.bezierCurveTo(w * 0.3, h * 0.6, w * 0.6, h * 0.85, w, h * 0.68); g.lineTo(w, h); g.fill();
        const img = g.getImageData(0, 0, w, h);
        let a = 12345;
        const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
        for (let i = 0; i < img.data.length; i += 4) { img.data[i] += (r() - 0.5) * amp; img.data[i + 1] += (r() - 0.5) * amp; img.data[i + 2] += (r() - 0.5) * amp; }
        g.putImageData(img, 0, 0);
        return c;
      };
      // The grain decides the size at the best quality: search it until the JPEG is 1.85–1.99 MB.
      let lo = 10, hi = 40, best = null;
      for (let k = 0; k < 16; k++) {
        const amp = (lo + hi) / 2;
        const blob = await draw(amp).convertToBlob({ type: 'image/jpeg', quality: 1 });
        if (blob.size > 1_990_000) hi = amp; else { lo = amp; best = blob; if (blob.size > 1_850_000) break; }
      }
      const buf = new Uint8Array(await best.arrayBuffer());
      let s = '';
      for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return btoa(s);
    });
    save('logo.jpg', Buffer.from(b64, 'base64'));
  } finally {
    await browser.close();
  }
}
