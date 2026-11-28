// Brand assets: seal SVGs, island map, rope divider, favicons, Open Graph image, JSON-LD images,
// robots.txt and sitemap.xml.
//
// THE SEAL. The brief supplies the seal as merch/svg/01-heritage-seal-{back-navy,chest-navy,back-cream}.svg.
// Those files were not in the upload. If they are present in src/media-source/merch/svg/ they are used
// as-is (normalised for inline use). Otherwise this script draws a STAND-IN that follows the brief's
// description of the seal: an oval, a twisted-rope border, "Island Lumber Company, Inc." on top,
// "Nantucket, Massachusetts" below, and a line map of Nantucket, Tuckernuck and Muskeget. The stand-in
// sets its lettering in Newsreader and Archivo (never blackletter), outlined to paths, and draws the
// islands from real shoreline data (src/data/nantucket-coast.json, GSHHG). It is a placeholder for the
// owner's real seal, not a redesign of it.
import { promises as fs, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import opentype from 'opentype.js';
import { site } from '../site.config.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BRAND = path.join(ROOT, 'src/brand');
const PUBLIC = path.join(ROOT, 'public');
const MERCH_SVG = path.join(ROOT, 'src/media-source/merch/svg');
const FONTS = path.join(ROOT, 'scripts/assets/fonts');

const INK = '#1E2B45';
const CREAM = '#F6F2EA';
const CEDAR = '#8A5530';
// One decimal is finer than a device pixel at every size the seal is shown.
const f2 = (n) => Math.round(n * 10) / 10;

const loadFont = (file) => {
  const buf = readFileSync(path.join(FONTS, file));
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
};
const NEWS = loadFont('Newsreader-SemiBold-24.ttf');
const NEWS_DISPLAY = loadFont('Newsreader-Medium-72.ttf');
const ARCHIVO = loadFont('Archivo-SemiBold-118.ttf');
const MONO = loadFont('IBMPlexMono-Medium.ttf');

/* ------------------------------------------------------------- geometry */
const CX = 240;
const CY = 180;
const pt = (rx, ry, t) => [CX + rx * Math.cos(t), CY + ry * Math.sin(t)];

/** Cumulative arc length along an ellipse between parameter t0 and t1. */
function arcTable(rx, ry, t0, t1, n = 4000) {
  const ts = [t0];
  const ss = [0];
  let [px, py] = pt(rx, ry, t0);
  let s = 0;
  for (let i = 1; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const [x, y] = pt(rx, ry, t);
    s += Math.hypot(x - px, y - py);
    px = x; py = y;
    ts.push(t); ss.push(s);
  }
  return { ts, ss, total: s };
}
function tAt({ ts, ss }, s) {
  let lo = 0;
  let hi = ss.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ss[mid] < s) lo = mid; else hi = mid;
  }
  const k = (s - ss[lo]) / (ss[hi] - ss[lo] || 1);
  return ts[lo] + (ts[hi] - ts[lo]) * k;
}

const ellipsePath = (rx, ry) =>
  `M${f2(CX - rx)},${CY}A${rx},${ry} 0 1,1 ${f2(CX + rx)},${CY}A${rx},${ry} 0 1,1 ${f2(CX - rx)},${CY}Z`;

/** Outline a string along the top or bottom of an ellipse. Returns path data. */
function textOnEllipse(font, text, { size, tracking = 0, rx, ry, side }) {
  const scale = size / font.unitsPerEm;
  const glyphs = [...text].map((ch) => font.charToGlyph(ch)); // no shaping needed for caps
  const adv = glyphs.map((g, i) =>
    g.advanceWidth * scale + (i < glyphs.length - 1 ? font.getKerningValue(g, glyphs[i + 1]) * scale : 0));
  const length = adv.reduce((a, b) => a + b, 0) + tracking * size * (glyphs.length - 1);
  const [t0, t1] = side === 'top' ? [Math.PI, 2 * Math.PI] : [Math.PI, 0];
  const table = arcTable(rx, ry, t0, t1);
  let s = table.total / 2 - length / 2;
  let d = '';
  glyphs.forEach((g, i) => {
    const half = (g.advanceWidth * scale) / 2;
    const t = tAt(table, s + half);
    const [x, y] = pt(rx, ry, t);
    let dx = -rx * Math.sin(t);
    let dy = ry * Math.cos(t);
    if (side === 'bottom') { dx = -dx; dy = -dy; }
    const a = Math.atan2(dy, dx);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const tr = (px, py) => `${f2(x + px * cos - py * sin)},${f2(y + px * sin + py * cos)}`;
    for (const c of g.getPath(-half, 0, size).commands) {
      if (c.type === 'M') d += `M${tr(c.x, c.y)}`;
      else if (c.type === 'L') d += `L${tr(c.x, c.y)}`;
      else if (c.type === 'Q') d += `Q${tr(c.x1, c.y1)} ${tr(c.x, c.y)}`;
      else if (c.type === 'C') d += `C${tr(c.x1, c.y1)} ${tr(c.x2, c.y2)} ${tr(c.x, c.y)}`;
      else if (c.type === 'Z') d += 'Z';
    }
    s += adv[i] + tracking * size;
  });
  return d;
}

/** Outline a straight line of text; returns { d, width }. (x, y) is the baseline start. */
function textLine(font, text, { size, tracking = 0, x = 0, y = 0 }) {
  const scale = size / font.unitsPerEm;
  const glyphs = [...text].map((ch) => font.charToGlyph(ch)); // no shaping needed for caps
  let pen = x;
  let d = '';
  glyphs.forEach((g, i) => {
    d += g.getPath(pen, y, size).toPathData(2);
    pen += g.advanceWidth * scale + (i < glyphs.length - 1 ? font.getKerningValue(g, glyphs[i + 1]) * scale : 0);
    if (i < glyphs.length - 1) pen += tracking * size;
  });
  return { d, width: pen - x };
}

/** One rope strand: a slanted lens across a band, centred at p with tangent u and normal n. */
function strand(p, u, n, { width, lean, thick }) {
  const A = [p[0] - n[0] * width / 2 - u[0] * lean, p[1] - n[1] * width / 2 - u[1] * lean];
  const B = [p[0] + n[0] * width / 2 + u[0] * lean, p[1] + n[1] * width / 2 + u[1] * lean];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const v = [-(B[1] - A[1]) / len, (B[0] - A[0]) / len];
  const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const c1 = [m[0] + v[0] * thick, m[1] + v[1] * thick];
  const c2 = [m[0] - v[0] * thick, m[1] - v[1] * thick];
  return `M${f2(A[0])},${f2(A[1])}Q${f2(c1[0])},${f2(c1[1])} ${f2(B[0])},${f2(B[1])}Q${f2(c2[0])},${f2(c2[1])} ${f2(A[0])},${f2(A[1])}Z`;
}
const ROPE = { width: 12, lean: 6.5, thick: 4.4, pitch: 7.2 };

function ropeRing(rx, ry) {
  const table = arcTable(rx, ry, 0, 2 * Math.PI);
  const count = Math.round(table.total / ROPE.pitch);
  let d = '';
  for (let k = 0; k < count; k++) {
    const t = tAt(table, (k * table.total) / count);
    const p = pt(rx, ry, t);
    const tl = Math.hypot(rx * Math.sin(t), ry * Math.cos(t));
    const u = [(-rx * Math.sin(t)) / tl, (ry * Math.cos(t)) / tl];
    const nl = Math.hypot(Math.cos(t) / rx, Math.sin(t) / ry);
    const n = [Math.cos(t) / rx / nl, Math.sin(t) / ry / nl];
    d += strand(p, u, n, ROPE);
  }
  return d;
}

function star(x, y, outer, inner = outer * 0.42) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i ? 'L' : 'M'}${f2(x + r * Math.cos(a))},${f2(y + r * Math.sin(a))}`;
  }
  return `${d}Z`;
}

/* ------------------------------------------------------------- islands */
const coast = JSON.parse(readFileSync(path.join(ROOT, 'src/data/nantucket-coast.json'), 'utf8'));
const LAT0 = 41.3;
const KX = Math.cos((LAT0 * Math.PI) / 180);
const project = ([lon, lat]) => [lon * KX, -lat];

function cleanRing(points) {
  const out = [];
  for (const p of points) {
    const q = out.at(-1);
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-9) out.push(p);
  }
  const a = out[0];
  const b = out.at(-1);
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9) out.pop();
  return out;
}

/** Douglas-Peucker simplification of a closed ring (tolerance in output units). */
function simplify(ring, tol) {
  if (ring.length < 8) return ring;
  const keep = new Uint8Array(ring.length);
  keep[0] = 1;
  keep[ring.length - 1] = 1;
  const stack = [[0, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = ring[a];
    const [bx, by] = ring[b];
    const len = Math.hypot(bx - ax, by - ay) || 1e-9;
    let max = 0;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((by - ay) * ring[i][0] - (bx - ax) * ring[i][1] + bx * ay - by * ax) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  const out = ring.filter((_, i) => keep[i]);
  return out.length >= 4 ? out : ring;
}

/** Smooth closed outline: quadratic B-spline through segment midpoints (never overshoots). */
function smoothPath(pts) {
  const n = pts.length;
  const mid = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
  const m0 = mid(0);
  let d = `M${f2(m0[0])},${f2(m0[1])}`;
  for (let i = 1; i <= n; i++) {
    const c = pts[i % n];
    const m = mid(i);
    d += `Q${f2(c[0])},${f2(c[1])} ${f2(m[0])},${f2(m[1])}`;
  }
  return `${d}Z`;
}

/** Fit the islands (and the yard) inside an ellipse or a box; returns a transform function. */
function fitIslands({ rx, ry, box, minArea = 0, tol = 0.4 }) {
  const rings = coast.polygons.filter((p) => p.area_km2 >= minArea).map((p) => cleanRing(p.points).map(project));
  const all = rings.flat();
  const minX = Math.min(...all.map((p) => p[0]));
  const maxX = Math.max(...all.map((p) => p[0]));
  const minY = Math.min(...all.map((p) => p[1]));
  const maxY = Math.max(...all.map((p) => p[1]));
  const cx0 = (minX + maxX) / 2;
  const cy0 = (minY + maxY) / 2;
  let scale;
  let place;
  if (box) {
    scale = Math.min(box.w / (maxX - minX), box.h / (maxY - minY));
    place = ([x, y]) => [box.x + box.w / 2 + (x - cx0) * scale, box.y + box.h / 2 + (y - cy0) * scale];
  } else {
    let lo = 1;
    let hi = 5000;
    const fits = (s) => all.every(([x, y]) => (((x - cx0) * s) / rx) ** 2 + (((y - cy0) * s) / ry) ** 2 <= 1);
    for (let i = 0; i < 60; i++) {
      const m = (lo + hi) / 2;
      if (fits(m)) lo = m; else hi = m;
    }
    scale = lo;
    place = ([x, y]) => [CX + (x - cx0) * scale, CY + (y - cy0) * scale];
  }
  const yard = place(project([coast.yard.lon, coast.yard.lat]));
  return { rings: rings.map((r) => simplify(r.map(place), tol)), yard, scale };
}

/* ---------------------------------------------------------------- seals */
const SEAL = {
  outer: [232, 172],
  ropeC: [222, 162],
  ropeIn: [211, 151],
  topBase: [186, 126],
  bottomBase: [201, 141],
  inner: [171, 111],
};

function standInDetailed() {
  const { rings, yard } = fitIslands({ rx: SEAL.inner[0] - 16, ry: SEAL.inner[1] - 12 });
  const top = textOnEllipse(NEWS, 'ISLAND LUMBER COMPANY, INC.', {
    size: 25, tracking: 0.07, rx: SEAL.topBase[0], ry: SEAL.topBase[1], side: 'top',
  });
  const bottom = textOnEllipse(ARCHIVO, 'NANTUCKET, MASSACHUSETTS', {
    size: 13.5, tracking: 0.2, rx: SEAL.bottomBase[0], ry: SEAL.bottomBase[1], side: 'bottom',
  });
  const midR = [(SEAL.ropeIn[0] + SEAL.inner[0]) / 2, (SEAL.ropeIn[1] + SEAL.inner[1]) / 2];
  const dots = star(CX - midR[0], CY, 5.2, 2.2) + star(CX + midR[0], CY, 5.2, 2.2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360" class="seal seal--detailed" aria-hidden="true" focusable="false">
<g fill="none" stroke="currentColor" stroke-linejoin="round">
<path class="seal-rule" pathLength="1" stroke-width="3" d="${ellipsePath(...SEAL.outer)}"/>
<path class="seal-rule" pathLength="1" stroke-width="1.6" d="${ellipsePath(...SEAL.ropeIn)}"/>
<path class="seal-rule" pathLength="1" stroke-width="1.6" d="${ellipsePath(...SEAL.inner)}"/>
</g>
<g class="seal-rope" fill="currentColor"><path d="${ropeRing(...SEAL.ropeC)}"/></g>
<g class="seal-text" fill="currentColor"><path d="${top}"/><path d="${bottom}"/><path d="${dots}"/></g>
<g class="seal-island" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round">
${rings.map((r) => `<path pathLength="1" d="${smoothPath(r)}"/>`).join('\n')}
</g>
<path class="seal-star" fill="currentColor" d="${star(yard[0], yard[1], 8, 3.4)}"/>
</svg>`;
}

function standInChest() {
  const { rings } = fitIslands({ rx: 172 - 22, ry: 112 - 18, minArea: 1, tol: 1.6 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360" class="seal seal--chest" aria-hidden="true" focusable="false">
<g fill="none" stroke="currentColor"><path stroke-width="18" d="${ellipsePath(222, 162)}"/><path stroke-width="8" d="${ellipsePath(186, 126)}"/></g>
<g fill="currentColor">${rings.map((r) => `<path d="${smoothPath(r)}"/>`).join('')}</g>
</svg>`;
}

/** Normalise a supplied seal SVG for inline use and tag its parts for the draw-on animation. */
function normaliseSupplied(svg, variant) {
  let s = svg.replace(/<\?xml[^>]*>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE[^>]*>/gi, '').trim();
  s = s.replace(/<svg\b([^>]*)>/, (m, attrs) => {
    const a = attrs.replace(/\s(width|height|class|id)="[^"]*"/g, '');
    return `<svg${a} class="seal seal--${variant} seal--supplied" aria-hidden="true" focusable="false">`;
  });
  // Strokes draw on; fills (outlined text, rope) wipe in.
  s = s.replace(/<(path|ellipse|circle|polyline|polygon|line)\b([^>]*?)(\/?)>/g, (m, tag, attrs, close) => {
    const stroked = /stroke="(?!none)/.test(attrs) && /fill="none"/.test(attrs);
    const cls = stroked ? 'seal-rule' : 'seal-fill';
    return `<${tag}${attrs} class="${cls}"${stroked ? ' pathLength="1"' : ''}${close}>`;
  });
  return s;
}

/* -------------------------------------------------------- island map */
function islandMap() {
  const W = 1200;
  const H = 720;
  const { rings, yard } = fitIslands({ box: { x: 40, y: 40, w: W - 80, h: H - 80 }, tol: 0.9 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="island-map" role="img" aria-labelledby="island-map-title">
<title id="island-map-title">Line map of Nantucket, Tuckernuck and Muskeget, with a star at Island Lumber, 1 Polpis Road</title>
<desc>Shoreline: GSHHG full resolution (Wessel and Smith, NOAA), LGPL.</desc>
<g class="island-map__land" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke">
${rings.map((r) => `<path vector-effect="non-scaling-stroke" d="${smoothPath(r)}"/>`).join('\n')}
</g>
<g class="island-map__yard" transform="translate(${f2(yard[0])} ${f2(yard[1])})">
<circle class="island-map__ring" r="22" fill="none" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/>
<path class="island-map__star" d="${star(0, 0, 11, 4.6)}"/>
<text class="island-map__label" x="34" y="6">1 Polpis Road</text>
</g>
</svg>`;
}

/* ----------------------------------------------------- rope divider */
function ropeDivider() {
  const W = 56;
  const H = 12;
  let d = '';
  for (let x = 6; x <= W - 6; x += 4.4) d += strand([x, H / 2], [1, 0], [0, 1], { width: 9, lean: 4.6, thick: 2.5 });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="rope" aria-hidden="true" focusable="false"><path fill="currentColor" d="${d}"/></svg>`;
}

/* --------------------------------------------------------- raster */
const colour = (svg, c) => svg.replace(/currentColor/g, c);

async function png(svg, size, { background = null, pad = 0 } = {}) {
  const inner = Math.round(size * (1 - 2 * pad));
  const art = await sharp(Buffer.from(svg), { density: 600 })
    .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: background || { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: art, gravity: 'center' }])
    .png()
    .toBuffer();
}

/** Minimal ICO writer: PNG-compressed entries (supported by every current browser). */
function ico(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach(({ size, data }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o); dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2); dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4); dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(data.length, o + 8); dir.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.data)]);
}

async function ogImage(detailed) {
  const W = 1200;
  const H = 630;
  const photo = await sharp(path.join(ROOT, 'src/media-source/photos/ilco-delivery-truck.jpg'))
    .resize(630, 630, { fit: 'cover' }).jpeg({ quality: 90 }).toBuffer();
  const sealPng = await sharp(Buffer.from(colour(detailed, INK)), { density: 400 }).resize({ width: 236 }).png().toBuffer();
  const left = 72;
  let titleSize = 66;
  let title = textLine(NEWS_DISPLAY, 'Island Lumber Co.', { size: titleSize });
  if (title.width > 440) titleSize = Math.floor((titleSize * 440) / title.width);
  title = textLine(NEWS_DISPLAY, 'Island Lumber Co.', { size: titleSize, x: left, y: 392 });
  const sub = textLine(ARCHIVO, 'NANTUCKET, MASSACHUSETTS', { size: 15, tracking: 0.2, x: left, y: 436 });
  const est = textLine(ARCHIVO, 'EST. 1965', { size: 15, tracking: 0.2, x: left, y: 462 });
  const phone = textLine(MONO, '508 228 2600', { size: 22, x: left, y: 554 });
  const addr = textLine(MONO, '1 POLPIS ROAD', { size: 15, tracking: 0.08, x: left, y: 580 });
  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
<path fill="${INK}" d="${title.d}"/>
<path fill="${CEDAR}" d="${sub.d}${est.d}"/>
<rect x="${left}" y="506" width="56" height="1.5" fill="${CEDAR}"/>
<path fill="${INK}" d="${phone.d}"/>
<path fill="${INK}" fill-opacity="0.72" d="${addr.d}"/>
</svg>`;
  return sharp({ create: { width: W, height: H, channels: 3, background: CREAM } })
    .composite([
      { input: photo, left: W - 630, top: 0 },
      { input: sealPng, left: left - 6, top: 84 },
      { input: Buffer.from(overlay), left: 0, top: 0 },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
}

/* -------------------------------------------------------------- main */
await fs.mkdir(BRAND, { recursive: true });
await fs.mkdir(path.join(PUBLIC, 'images'), { recursive: true });

const supplied = {
  detailed: path.join(MERCH_SVG, '01-heritage-seal-back-navy.svg'),
  chest: path.join(MERCH_SVG, '01-heritage-seal-chest-navy.svg'),
  cream: path.join(MERCH_SVG, '01-heritage-seal-back-cream.svg'),
};
const usingSupplied = Object.values(supplied).every((f) => existsSync(f));
let detailed;
let chest;
let cream;
if (usingSupplied) {
  detailed = normaliseSupplied(readFileSync(supplied.detailed, 'utf8'), 'detailed');
  chest = normaliseSupplied(readFileSync(supplied.chest, 'utf8'), 'chest');
  cream = normaliseSupplied(readFileSync(supplied.cream, 'utf8'), 'cream');
} else {
  detailed = standInDetailed();
  chest = standInChest();
  // Cream version is used as an <img> on dark backgrounds, so its colour is baked in.
  cream = colour(detailed.replace('seal--detailed', 'seal--cream'), CREAM);
}
await fs.writeFile(path.join(BRAND, 'seal-detailed.svg'), detailed);
await fs.writeFile(path.join(BRAND, 'seal-chest.svg'), chest);
await fs.writeFile(path.join(BRAND, 'seal-cream.svg'), cream);
await fs.writeFile(path.join(BRAND, 'island-map.svg'), islandMap());
await fs.writeFile(path.join(BRAND, 'rope.svg'), ropeDivider());

// Favicons from the chest seal.
const chestInk = colour(chest, INK);
await fs.writeFile(path.join(PUBLIC, 'favicon.svg'), chest
  .replace(' class="seal seal--chest" aria-hidden="true" focusable="false"', '')
  .replace(/<svg([^>]*)>/, `<svg$1><style>path{stroke:${INK}}g[fill]{fill:${INK}}@media (prefers-color-scheme:dark){path{stroke:${CREAM}}g[fill]{fill:${CREAM}}}</style>`)
  .replace(/currentColor/g, INK));
const tile = (size, pad) => png(chestInk, size, { background: CREAM, pad });
await fs.writeFile(path.join(PUBLIC, 'favicon.ico'), ico([
  { size: 16, data: await png(chestInk, 16) },
  { size: 32, data: await png(chestInk, 32) },
  { size: 48, data: await png(chestInk, 48) },
]));
await fs.writeFile(path.join(PUBLIC, 'apple-touch-icon.png'), await tile(180, 0.12));
await fs.writeFile(path.join(PUBLIC, 'icon-192.png'), await tile(192, 0.12));
await fs.writeFile(path.join(PUBLIC, 'icon-512.png'), await tile(512, 0.12));
await fs.writeFile(path.join(PUBLIC, 'icon-maskable-512.png'), await tile(512, 0.2));
await fs.writeFile(path.join(PUBLIC, 'site.webmanifest'), JSON.stringify({
  name: site.name,
  short_name: site.shortName,
  start_url: '/',
  display: 'browser',
  background_color: CREAM,
  theme_color: CREAM,
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2));

// Open Graph image and the two JSON-LD images (stable public URLs).
await fs.writeFile(path.join(PUBLIC, 'og-image.jpg'), await ogImage(detailed));
await sharp(path.join(ROOT, 'src/media-source/photos/ilco-delivery-truck.jpg'))
  .jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(PUBLIC, 'images/island-lumber-delivery-truck.jpg'));
await sharp(Buffer.from(colour(detailed, INK)), { density: 600 }).resize({ width: 600 }).png()
  .toFile(path.join(PUBLIC, 'images/island-lumber-seal.png'));

// robots.txt + sitemap.xml
const pages = ['/', '/products/', '/pro/', '/careers/'];
await fs.writeFile(path.join(PUBLIC, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site.origin}/sitemap.xml\n`);
await fs.writeFile(path.join(PUBLIC, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${site.origin}${p}</loc></url>`).join('\n')}
</urlset>
`);

console.log(`brand: seal ${usingSupplied ? 'from supplied merch/svg files' : 'STAND-IN (merch/svg not supplied)'}; favicons, og-image, robots, sitemap written`);
