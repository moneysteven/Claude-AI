// #create · Create: the Studio. Owned by the Create builder. Contract: docs/VIEW-CONTRACT.md. CSS: css/views/create.css (.v-create).
//   The composer ("What should I make for {business}?" + ideas for THIS business + the brand colour circle + Tall / Square
//   + "Make it", with "Studio style on · What's this?") → spotlight tabs IMAGE · VIDEO · 3D · EDIT CLIP → the result stage.
//   Every "Make" runs through the Studio style (js/house-style.js):
//     with AI (js/ai.js)  the art director answers with a JSON design spec (headline, sub-line, call to action, palette,
//                         layout, mood and the full image-model prompt);
//     without AI          a local spec is read from the person's words and their business (localSpec below).
//   The spec is set on a canvas at full size (1080 × 1350 or 1080 × 1080, plus a 9:16 Story) with one of six premium
//   templates (editorial, bold type, luxe minimal, night neon, island sunset, split): gradients, light, grain, shape and
//   strong type, never clip art. Each design is saved for the active business with js/made.js (Library shows it) and
//   downloads as PNG / JPG / the other shape / a Story.
//     IMAGE      the Studio design (the sample salon opens on its real sample poster) with tilt + parallax depth
//     VIDEO      the sample clip (sample salon) · your design in motion, recorded on this device (any other business)
//     3D         a turntable box with the design on the front (glTF ZIP + preview PNG)
//     EDIT CLIP  the sample clip or the person's own video, with trim handles; the trim is cut on this device
//   Each tab shows the Studio prompt it would send to an image / video / 3D / clip model ("What Conroy sends").
//   No artificial waits: results appear as soon as the real work is done (the AI call is the only thing that can take
//   time, and it shows an honest "designing" state with a way out). Auto Post imports MEDIA, mediaInfo and
//   renderBoxPreview from here; mediaInfo('made:<id>') describes a Studio design saved with made.js.
import { canvasToBlob, fetchBlob, makeZip, slug, fmtBytes } from '../downloads.js';
import { ask, available, lastError } from '../ai.js';
import * as AQ from '../ask.js';
import { get as getBusinessById } from '../business.js';
import { imagePrompt, videoPrompt, model3DPrompt, clipPrompt, artDirectorPrompt, localDesign, palette, LAYOUTS, GOLD, openStudioStyleSheet } from '../house-style.js';
import { colorWheel } from '../color-wheel.js';
import { normHex, textOn, ensureContrast, contrast, mix, rgba, hexToOklch, oklchToHex, maxChroma } from '../color.js';
import { addMade, listMade, getMadeBlob, removeMade, thumbFrom } from '../made.js';
import { store } from '../ui.js';
import { rulesFor } from '../advice.js';
import { createThinking, withThinking, idleWait, retryable, WORDS as TB } from '../thinking.js';

export const meta = { title: 'Create' };

/* ------------------------------------------------------------------ media + constants (sample files, real) */
export const MEDIA = {
  'promo-silk-press': { kind: 'image', title: 'Silk Press Sunday promo', short: 'Promo, tall', w: 1080, h: 1350, ratio: '4:5', best: 'Instagram post (4:5)',
    thumb: 'assets/img/promo-silk-press-480.webp', w960: 'assets/img/promo-silk-press-960.webp', jpg: 'assets/img/promo-silk-press.jpg',
    file: { url: 'assets/img/promo-silk-press.png', ext: 'png', mime: 'image/png' } },
  'promo-silk-press-square': { kind: 'image', title: 'Silk Press Sunday, square', short: 'Promo, square', w: 1080, h: 1080, ratio: '1:1', best: 'Facebook and WhatsApp (1:1)',
    thumb: 'assets/img/promo-silk-press-square-480.webp', w960: 'assets/img/promo-silk-press-square-960.webp', jpg: 'assets/img/promo-silk-press-square.jpg',
    file: { url: 'assets/img/promo-silk-press-square.png', ext: 'png', mime: 'image/png' } },
  'promo-clip': { kind: 'video', title: 'Silk Press Sunday clip', short: 'Promo clip', w: 1080, h: 1350, secs: 9,
    thumb: 'assets/img/promo-clip-poster.jpg', poster: 'assets/img/promo-clip-poster.jpg',
    file: { url: 'assets/video/promo-clip.mp4', ext: 'mp4', mime: 'video/mp4' } },
};
export const FINISH = {
  gold: { name: 'Gold', side: ['#F6DE9C', '#E2B85E', '#A8783C', '#E9C677'], ink: '#3A2408', rule: 'rgba(58,36,8,.42)' },
  midnight: { name: 'Midnight', side: ['#3A2F6B', '#1E2136', '#10111A', '#2C2358'], ink: '#F3D58C', rule: 'rgba(243,213,140,.5)' },
};
/**
 * Media for a key: 'promo-silk-press' | 'promo-silk-press-square' | 'promo-clip' | 'box3d:gold' | 'box3d:midnight' |
 * 'made:<id>' (a Studio design saved with made.js: thumb from the record, render() → its PNG, re-drawn if the file is gone).
 */
export function mediaInfo(key) {
  if (MEDIA[key]) return { key, ...MEDIA[key] };
  const m = /^box3d:(gold|midnight)$/.exec(key || '');
  if (m) return { key, kind: 'image', title: `Silk Press box, 3D (${FINISH[m[1]].name})`, short: '3D box', w: 1080, h: 1350, finish: m[1], thumb: null,
    file: { ext: 'png', mime: 'image/png' }, render: async () => canvasToBlob(await renderBoxPreview({ finish: m[1] }), 'image/png') };
  const mm = /^made:(.+)$/.exec(key || '');
  if (mm) {
    const r = listMade().find(x => x.id === mm[1]);
    if (r) {
      const d = (store.get(`create-designs-${r.businessId}`, []) || []).find(x => x && x.madeId === r.id);
      const [w, h] = ASPECTS[d?.aspect] || [1080, 1350];
      const moving = r.kind === 'video' || r.kind === 'clip' || /^video\//.test(r.mime || '');
      return { key, kind: moving ? 'video' : 'image', made: true, title: r.title, short: r.title, w, h, thumb: r.thumb, file: { ext: r.ext || (moving ? 'mp4' : 'png'), mime: r.mime || (moving ? 'video/mp4' : 'image/png') },
        render: async () => {
          const b = await getMadeBlob(r.id); if (b) return b;
          if (!d || moving) throw new Error('That file is no longer on this device');
          await fontsReady();
          return canvasToBlob(renderDesign(d.spec, { w, h, brand: d.brand, template: d.template, seed: d.seed, name: d.name || '', mono: d.mono || '', sample: !!d.sample }), 'image/png');
        } };
    }
  }
  return { key: 'promo-silk-press', ...MEDIA['promo-silk-press'] };
}

const TABS = [
  { id: 'image', label: 'Image', icon: 'image' },
  { id: 'video', label: 'Video', icon: 'video' },
  { id: '3d', label: '3D', icon: 'cube' },
  { id: 'clip', label: 'Edit clip', icon: 'clip' },
];
const POSTERS = ['promo-silk-press', 'promo-silk-press-square'];
const CLIP = MEDIA['promo-clip'];
const SECS = CLIP.secs;
const TRIMS = [[1, 7.5], [0.5, 5.5], [3, 9]];
const MIN_TRIM = 1;
const MOTION_SECS = 6;
const MOVES = ['Slow push-in', 'Gentle drift', 'Soft rise'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtT = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r.toFixed(1).padStart(4, '0')}`; };
const fmtS = s => `${Number.isInteger(s) ? s : s.toFixed(1)} s`;

/* ------------------------------------------------------------------ canvas helpers (shared with Auto Post) */
const imgCache = new Map();
function loadImg(src, { cache = true } = {}) {
  if (!cache) imgCache.delete(src);
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res, rej) => {
    const i = new Image(); i.decoding = 'async';
    i.onload = () => res(i); i.onerror = () => { imgCache.delete(src); rej(new Error('Could not load ' + src)); };
    i.src = src;
  }));
  const p = imgCache.get(src);
  if (!cache) imgCache.delete(src);
  return p;
}
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let fontsP = null;
function fontsReady() {
  if (!fontsP) fontsP = Promise.all(['600 40px Cinzel', '700 40px Cinzel', '500 30px Manrope', '600 30px Manrope', '800 30px Manrope']
    .map(f => document.fonts?.load(f).catch(() => null))).catch(() => null);
  return fontsP;
}
function drawCover(g, img, w, h) {
  const nw = img.videoWidth || img.naturalWidth || img.width, nh = img.videoHeight || img.naturalHeight || img.height;
  const s = Math.max(w / nw, h / nh), iw = nw * s, ih = nh * s;
  g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
}
function once(el, ev, ms = 6000) {
  // A5: a hidden wait (a video loading or seeking): the small floating brain, only if it takes over 300 ms
  return withThinking(new Promise((res, rej) => {
    const t = setTimeout(() => { el.removeEventListener(ev, ok); rej(new Error(ev + ' timeout')); }, ms);
    function ok() { clearTimeout(t); res(); }
    el.addEventListener(ev, ok, { once: true });
  }), { label: TB.ready() });
}

/* ================================================================== the Studio design renderer (canvas) */
export const TEMPLATES = [
  { id: 'editorial', name: 'Editorial' },
  { id: 'bold-type', name: 'Bold type' },
  { id: 'luxe-minimal', name: 'Luxe minimal' },
  { id: 'night-neon', name: 'Night neon' },
  { id: 'island-sunset', name: 'Island sunset' },
  { id: 'split', name: 'Split' },
];
const TPL = Object.fromEntries(TEMPLATES.map(t => [t.id, t]));
/** 'an island sunset', 'a bold type' (alt text reads naturally) */
const aOrAn = w => `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`;
const ORDER = TEMPLATES.map(t => t.id);
const ASPECTS = { '4:5': [1080, 1350], '1:1': [1080, 1080], '9:16': [1080, 1920] };
const FD = 'Cinzel, "Times New Roman", Georgia, serif';
const FS = 'Manrope, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const VIOLET = '#9D7BFF', ELECTRIC = '#4FB4FF';

function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let grainTile = null;
function grain(g, w, h, alpha = .07, mode = 'overlay') {
  if (!grainTile) {
    const s = 256, c = mkCanvas(s, s), x = c.getContext('2d'), d = x.createImageData(s, s), r = rng(11);
    for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (r() - .5) * 230; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); grainTile = c;
  }
  g.save(); g.globalAlpha = alpha; g.globalCompositeOperation = mode; g.fillStyle = g.createPattern(grainTile, 'repeat'); g.fillRect(0, 0, w, h); g.restore();
}
function glow(g, x, y, r, col, a = 1) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(col, a)); gr.addColorStop(.55, rgba(col, a * .35)); gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function lin(g, x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; }
function metal(g, x0, y0, x1, y1) { return lin(g, x0, y0, x1, y1, [[0, '#F6DE9C'], [.38, '#E2B85E'], [.72, '#B5843F'], [1, '#EBC874']]); }
function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function arch(g, x, y, w, h) { const r = w / 2; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + r); g.arc(x + r, y + r, r, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); }
function ring(g, x, y, r, col, lw) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); }
function diamond(g, x, y, s, col) { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fillStyle = col; g.fill(); }
function setFont(g, weight, size, family, track = 0) {
  g.font = `${weight} ${Math.round(size * 10) / 10}px ${family}`;
  try { g.letterSpacing = `${(size * track).toFixed(2)}px`; } catch (e) { /* older engines: no tracking */ }
}
const upper = s => String(s).toLocaleUpperCase();
function wrap(g, text, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (!cur || g.measureText(t).width <= maxW) cur = t; else { lines.push(cur); cur = w; } }
  if (cur) lines.push(cur);
  return lines;
}
const widest = (g, lines) => Math.max(0, ...lines.map(l => g.measureText(l).width));
/** The biggest size where `text` fits maxW × maxH in at most maxLines lines, then the lines balanced (no lonely last word). */
function fit(g, text, { weight = 700, family = FD, maxW, maxH = Infinity, maxLines = 3, max = 140, min = 28, lh = 1.04, track = 0 }) {
  let size = max, lines = [];
  for (; size > min; size *= .95) {
    setFont(g, weight, size, family, track); lines = wrap(g, text, maxW);
    if (lines.length <= maxLines && widest(g, lines) <= maxW && lines.length * size * lh <= maxH) break;
  }
  size = Math.max(size, min); setFont(g, weight, size, family, track); lines = wrap(g, text, maxW);
  if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/[\s,.;:]*$/, '…'); }
  if (lines.length > 1) {                                   // balance: the narrowest width that keeps the same number of lines
    let lo = maxW * .45, hi = maxW, best = lines;
    for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2, L = wrap(g, text, mid); if (L.length <= lines.length && widest(g, L) <= maxW) { best = L; hi = mid; } else lo = mid; }
    lines = best;
  }
  return { size, lines, lh, weight, family, track };
}
function textLine(g, text, x, y, { size, weight = 800, family = FS, track = .3, color, align = 'left', max }) {
  setFont(g, weight, size, family, track); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(upper(text), align === 'center' ? x + size * track / 2 : x, y, max);
}
/** A call-to-action pill. bg may be a colour or (x, y, w, h) => fill. Returns its box. */
function pill(g, text, ax, y, { size, align = 'left', bg, fg, line, track = .14, weight = 800, padX = 1.3, hMul = 2.7, dot } = {}) {
  const t = upper(text);
  setFont(g, weight, size, FS, track);
  const tw = g.measureText(t).width, ph = size * hMul, pw = tw + size * padX * 2 + (dot ? size * 1.1 : 0);
  const x = align === 'center' ? ax - pw / 2 : align === 'right' ? ax - pw : ax;
  rr(g, x, y, pw, ph, ph / 2);
  if (bg) { g.fillStyle = typeof bg === 'function' ? bg(x, y, pw, ph) : bg; g.fill(); }
  if (line) { g.lineWidth = Math.max(1.5, size * .09); g.strokeStyle = line; g.stroke(); }
  let tx = x + size * padX;
  if (dot) { g.beginPath(); g.arc(tx + size * .28, y + ph / 2, size * .26, 0, Math.PI * 2); g.fillStyle = dot; g.fill(); tx += size * 1.1; }
  g.fillStyle = fg; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, tx, y + ph / 2 + size * .06);
  g.textBaseline = 'alphabetic';
  return { x, y, w: pw, h: ph };
}
/**
 * Headline + divider + sub-line + call to action, stacked in a box. The headline takes whatever room is left.
 * o: { align, valign, headFamily, headWeight, headTrack, headMax, headMin, maxLines, lh, caps, headColor, headLine(g, line, x, y, i, hf),
 *      sub, subSize, subWeight, subColor, subW, cta, ctaSize, ctaStyle, divider, drawDivider(g, x, y), gapHead, gapSub }
 */
function textBlock(g, D, box, o) {
  const { u, spec } = D, align = o.align || 'left';
  const ax = align === 'center' ? box.x + box.w / 2 : box.x;
  let sub = null;
  if (spec.subline && o.sub !== false) {
    let size = (o.subSize || 32) * u; setFont(g, o.subWeight || 500, size, FS, 0);
    const sw = box.w * (o.subW || .9);
    let lines = wrap(g, spec.subline, sw);
    while (lines.length > 3 && size > 22 * u) { size *= .92; setFont(g, o.subWeight || 500, size, FS, 0); lines = wrap(g, spec.subline, sw); }
    if (lines.length > 3) { lines = lines.slice(0, 3); lines[2] = lines[2].replace(/[\s,.;:]*$/, '…'); }
    sub = { size, lines, lh: 1.4, hgt: lines.length * size * 1.4 };
  }
  const ctaSize = (o.ctaSize || 24) * u, ctaH = spec.cta && o.cta !== false ? ctaSize * 2.7 : 0;
  const gapA = (o.gapHead ?? 30) * u, gapB = (o.gapSub ?? 44) * u, divH = o.divider ? 56 * u : 0;
  const headMaxH = Math.max(40 * u, box.h - (sub ? sub.hgt + gapA : 0) - (ctaH ? ctaH + gapB : 0) - divH);
  const text = o.caps === false ? spec.headline : upper(spec.headline);
  const hf = fit(g, text, { weight: o.headWeight || 700, family: o.headFamily || FD, maxW: box.w, maxH: headMaxH, maxLines: o.maxLines || 3,
    max: (o.headMax || 140) * u, min: (o.headMin || 40) * u, lh: o.lh || 1.04, track: o.headTrack || 0 });
  const headH = hf.lines.length * hf.size * hf.lh;
  const total = headH + divH + (sub ? gapA + sub.hgt : 0) + (ctaH ? gapB + ctaH : 0);
  let y = o.valign === 'bottom' ? box.y + box.h - total : o.valign === 'center' ? box.y + (box.h - total) / 2 : box.y;
  const out = { top: y };
  setFont(g, hf.weight, hf.size, hf.family, hf.track); g.textAlign = align; g.textBaseline = 'alphabetic';
  const tx = align === 'center' ? ax + hf.size * hf.track / 2 : ax;
  hf.lines.forEach((line, i) => {
    const by = y + hf.size * (i * hf.lh + .8);
    setFont(g, hf.weight, hf.size, hf.family, hf.track); g.textAlign = align;
    if (o.headLine) o.headLine(g, line, tx, by, i, hf);
    else { g.fillStyle = typeof o.headColor === 'function' ? o.headColor(i, hf.lines.length) : o.headColor; g.fillText(line, tx, by); }
  });
  y += headH;
  if (divH) { o.drawDivider?.(g, ax, y + divH / 2); y += divH; }
  if (sub) {
    y += gapA; setFont(g, o.subWeight || 500, sub.size, FS, 0); g.fillStyle = o.subColor; g.textAlign = align;
    sub.lines.forEach((l, i) => g.fillText(l, ax, y + sub.size * (i * sub.lh + .98)));
    y += sub.hgt;
  }
  if (ctaH) { y += gapB; out.cta = pill(g, spec.cta, ax, y, { size: ctaSize, align, ...o.ctaStyle }); y += ctaH; }
  out.bottom = y; out.hf = hf;
  return out;
}
function footer(g, D, { color, line, left = D.spec.detail || D.spec.area || '', right = D.sample ? 'Sample' : '', x0 = D.M, y = D.h - D.M * .8 }) {
  const { u, M, w } = D;
  if (line) { g.fillStyle = line; g.fillRect(x0, y - 40 * u, w - M - x0, Math.max(1, 1.6 * u)); }
  if (left) textLine(g, left, x0, y, { size: 18 * u, track: .24, color, max: (w - M - x0) * (right ? .72 : 1) });
  if (right) textLine(g, right, w - M - 18 * u * .24, y, { size: 18 * u, track: .24, color, align: 'right' });
}
function colorsFor(brand, pal = []) {
  const b = normHex(brand) || GOLD, o = hexToOklch(b), P = palette({ colors: { brand: b } });
  let deep = P.deep, light = P.light;
  const cand = (Array.isArray(pal) ? pal : []).map(normHex).filter(Boolean);
  const dk = cand.find(x => x !== b && hexToOklch(x).l < .3); if (dk) deep = dk;
  const lt = cand.find(x => hexToOklch(x).l > .93); if (lt) light = lt;
  const grey = o.c < .035;
  const vivid = grey ? VIOLET : oklchToHex({ l: .74, c: Math.min(maxChroma(.74, o.h, .22), Math.max(o.c, .14)), h: o.h });
  const ink = ensureContrast(mix(deep, '#000000', .15), light, 9);
  const goldish = !grey && o.h > 55 && o.h < 105 && o.c > .07;
  return { brand: b, deep, light, ink, vivid, grey, goldish, hue: o.h, onBrand: textOn(b),
    muted: ensureContrast(mix(ink, light, .38), light, 4.6), accent: ensureContrast(b, light, 4.6), goldInk: ensureContrast(GOLD, ink, 6) };
}

const DRAW = {
  /* paper, an arched window of brand light, a serif headline: a magazine cover */
  editorial(g, D) {
    const { w, h, u, M, C, r } = D;
    g.fillStyle = C.light; g.fillRect(0, 0, w, h);
    glow(g, w * .2, h * .1, w, C.brand, .07);
    const topY = M + 14 * u;
    textLine(g, D.name, M, topY, { size: 21 * u, track: .32, color: C.ink, max: (w - 2 * M) * .66 });
    diamond(g, w - M - 7 * u, topY - 8 * u, 7 * u, C.accent);
    g.fillStyle = rgba(C.ink, .2); g.fillRect(M, topY + 24 * u, w - 2 * M, 2 * u);
    const side = D.square, left = r() < .5;
    const at = topY + 76 * u;
    let aw, ah;
    if (side) { aw = (w - 2 * M) * .45; ah = h - at - M - 76 * u; }
    else { aw = (w - 2 * M) * (D.story ? .8 : .6); ah = Math.min(aw * 1.32, h * (D.story ? .46 : .43)); }
    const ax = left ? M : w - M - aw;
    // the window: brand light, an orb of gold, rings
    g.save(); arch(g, ax, at, aw, ah); g.clip();
    g.fillStyle = lin(g, ax, at, ax + aw, at + ah, [[0, mix(C.brand, '#FFFFFF', .22)], [.5, C.brand], [1, mix(C.brand, C.deep, .62)]]); g.fillRect(ax, at, aw, ah);
    glow(g, ax + aw * .22, at + aw * .28, aw * 1.05, '#FFFFFF', .34);
    const ox = ax + aw * (.38 + r() * .24), oy = at + ah * (.62 + r() * .08), orr = aw * .26;
    glow(g, ox, oy, orr * 2.6, '#F3D58C', .4);
    g.beginPath(); g.arc(ox, oy, orr, 0, Math.PI * 2); g.fillStyle = metal(g, ox - orr, oy - orr, ox + orr, oy + orr); g.globalAlpha = .9; g.fill(); g.globalAlpha = 1;
    glow(g, ox - orr * .35, oy - orr * .4, orr * .9, '#FFFFFF', .35);
    ring(g, ox, oy, orr * 1.45, rgba('#FFF4D6', .55), 2 * u); ring(g, ox, oy, orr * 1.95, rgba('#FFF4D6', .28), 1.5 * u);
    g.fillStyle = lin(g, ax, at + ah * .7, ax, at + ah, [[0, rgba(C.deep, 0)], [1, rgba(C.deep, .45)]]); g.fillRect(ax, at, aw, ah);
    grain(g, w, h, .1, 'overlay');
    g.restore();
    arch(g, ax - 14 * u, at - 14 * u, aw + 28 * u, ah + 14 * u); g.strokeStyle = rgba('#C9A04E', .9); g.lineWidth = 2 * u; g.stroke();
    const box = side ? { x: left ? ax + aw + 56 * u : M, y: at, w: (w - 2 * M) - aw - 56 * u, h: ah }
      : { x: M, y: at + ah + 64 * u, w: w - 2 * M, h: h - (at + ah + 64 * u) - M - 76 * u };
    textBlock(g, D, box, { valign: side ? 'bottom' : 'center', headMax: side ? 92 : 128, headMin: 40, maxLines: side ? 4 : 3, lh: 1.04,
      headColor: (i, n) => (n > 1 && i === n - 1 ? C.accent : C.ink), subColor: C.muted, subSize: side ? 31 : 35,
      ctaStyle: { bg: C.ink, fg: C.goldInk, dot: GOLD }, ctaSize: 23 });
    footer(g, D, { color: C.muted, line: rgba(C.ink, .16) });
    grain(g, w, h, .05, 'multiply');
  },

  /* the brand colour as a field, huge sans type, the last line on a highlight bar */
  'bold-type'(g, D) {
    const { w, h, u, M, C, r } = D;
    const fg = C.onBrand;
    g.fillStyle = lin(g, 0, 0, w, h, [[0, mix(C.brand, '#FFFFFF', .14)], [.55, C.brand], [1, mix(C.brand, C.deep, .5)]]); g.fillRect(0, 0, w, h);
    const cx = w * (.74 + r() * .14), cy = h * (.14 + r() * .1);
    const bar = C.goldish || contrast(GOLD, C.brand) < 1.7 ? C.ink : GOLD;
    g.beginPath(); g.arc(cx, cy, w * .2, 0, Math.PI * 2); g.fillStyle = bar === GOLD ? metal(g, cx - w * .2, cy - w * .2, cx + w * .2, cy + w * .2) : rgba(C.ink, .9); g.fill();
    glow(g, cx - w * .07, cy - w * .08, w * .17, '#FFFFFF', .35);
    [.3, .42, .56, .72].forEach((k, i) => ring(g, cx, cy, w * k, rgba(fg, .2 - i * .035), 2.4 * u));
    g.save(); g.globalCompositeOperation = 'soft-light';
    g.fillStyle = lin(g, 0, h * .15, w, h * .75, [[0, 'rgba(255,255,255,0)'], [.48, 'rgba(255,255,255,.5)'], [.62, 'rgba(255,255,255,0)']]); g.fillRect(0, 0, w, h);
    g.restore();
    glow(g, w * .1, h * .95, w * .8, C.deep, .35);
    const topY = M + 14 * u;
    textLine(g, D.name, M, topY, { size: 21 * u, track: .32, color: fg, max: (w - 2 * M) * .6 });
    g.fillStyle = rgba(fg, .35); g.fillRect(M, topY + 24 * u, w * .22, 3 * u);
    const barText = textOn(bar === GOLD ? GOLD : C.ink);
    const pillBg = fg === '#16151C' ? '#16151C' : '#F5F3EE';
    textBlock(g, D, { x: M, y: h * (D.square ? .27 : .3), w: w - 2 * M, h: h - h * (D.square ? .27 : .3) - M - 66 * u }, {
      valign: 'bottom', headFamily: FS, headWeight: 800, headTrack: -.03, headMax: 250, headMin: 56, maxLines: 4, lh: .96,
      headLine: (gg, line, x, y, i, hf) => {
        if (hf.lines.length > 1 && i === hf.lines.length - 1) {
          const tw = gg.measureText(line).width - hf.size * hf.track, pad = hf.size * .16;
          gg.fillStyle = bar === GOLD ? metal(gg, x, y - hf.size, x + tw, y) : bar;
          gg.fillRect(x - pad, y - hf.size * .8, tw + pad * 2, hf.size * .96);
          gg.fillStyle = barText;
        } else gg.fillStyle = fg;
        gg.fillText(line, x, y);
      },
      subColor: fg, subWeight: 600, subSize: 36, gapHead: 34,
      ctaStyle: { bg: pillBg, fg: ensureContrast(C.brand, pillBg, 4.6) }, ctaSize: 23 });
    footer(g, D, { color: fg });
    grain(g, w, h, .08, 'overlay');
  },

  /* deep ground, a gold frame, a monogram ring, a centred metallic serif headline: quiet luxury */
  'luxe-minimal'(g, D) {
    const { w, h, u, M, C } = D;
    const base = C.grey ? '#111116' : mix(C.deep, '#09090D', .3);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    glow(g, w / 2, h * .04, h * .8, mix(C.brand, '#FFF2D6', .4), .2);
    glow(g, w / 2, h * .55, w * .7, C.brand, .07);
    const vg = g.createRadialGradient(w / 2, h * .45, w * .3, w / 2, h * .45, h * .85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
    const f = M * .5;
    g.strokeStyle = rgba(GOLD, .7); g.lineWidth = 2 * u; g.strokeRect(f, f, w - 2 * f, h - 2 * f);
    g.strokeStyle = rgba(GOLD, .3); g.lineWidth = 1.2 * u; g.strokeRect(f + 12 * u, f + 12 * u, w - 2 * f - 24 * u, h - 2 * f - 24 * u);
    [[w / 2, f], [w / 2, h - f]].forEach(([x, y]) => { g.fillStyle = base; g.fillRect(x - 22 * u, y - 4 * u, 44 * u, 8 * u); diamond(g, x, y, 9 * u, GOLD); });
    const ry = h * (D.square ? .21 : D.story ? .2 : .2), rr0 = w * (D.square ? .085 : .095);
    ring(g, w / 2, ry, rr0, metal(g, w / 2 - rr0, ry - rr0, w / 2 + rr0, ry + rr0), 3 * u);
    ring(g, w / 2, ry, rr0 * 1.18, rgba(GOLD, .3), 1.2 * u);
    setFont(g, 700, rr0 * .74, FD, .04); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = metal(g, w / 2 - rr0, ry - rr0, w / 2 + rr0, ry + rr0); g.fillText(D.mono, w / 2 + rr0 * .015, ry + rr0 * .05); g.textBaseline = 'alphabetic';
    const top = ry + rr0 * 1.18 + 64 * u, bottom = h - M - 104 * u;
    const gm = metal(g, w * .2, top, w * .8, bottom);
    const subC = ensureContrast('#EDE6D6', base, 8);
    textBlock(g, D, { x: M + 48 * u, y: top, w: w - 2 * M - 96 * u, h: bottom - top }, {
      align: 'center', valign: 'center', headWeight: 600, headTrack: .07, headMax: 104, headMin: 40, maxLines: 3, lh: 1.12,
      headColor: () => gm, divider: true,
      drawDivider: (gg, x, y) => { gg.fillStyle = rgba(GOLD, .75); gg.fillRect(x - 70 * u, y - u, 52 * u, 2 * u); gg.fillRect(x + 18 * u, y - u, 52 * u, 2 * u); diamond(gg, x, y, 6 * u, GOLD); },
      subColor: subC, subSize: 32, gapHead: 0, gapSub: 52,
      ctaStyle: { line: rgba(GOLD, .85), fg: '#F3D58C', track: .24 }, ctaSize: 21 });
    textLine(g, D.sample ? `${D.name} · Sample` : D.name, w / 2, h - f - 40 * u, { size: 17 * u, track: .4, color: ensureContrast('#B9A57A', base, 4.6), align: 'center', max: w - 2 * M });
    grain(g, w, h, .07, 'overlay');
  },

  /* night: brand and violet light, a neon arc, a glowing floor grid */
  'night-neon'(g, D) {
    const { w, h, u, M, C, r } = D;
    const night = C.grey ? '#08080D' : oklchToHex({ l: .12, c: .02, h: C.hue });
    g.fillStyle = night; g.fillRect(0, 0, w, h);
    glow(g, w * (.1 + r() * .1), h * .86, w * .95, C.vivid, .5);
    glow(g, w * .92, h * .1, w * .8, VIOLET, .38);
    glow(g, w * .55, h * .5, w * .45, ELECTRIC, .1);
    const hz = h * (D.square ? .74 : .76);
    g.save(); g.lineWidth = 1.6 * u;
    for (let i = -14; i <= 14; i++) { g.strokeStyle = rgba(C.vivid, .2); g.beginPath(); g.moveTo(w / 2 + i * w * .018, hz); g.lineTo(w / 2 + i * w * .2, h); g.stroke(); }
    for (let k = 1; k <= 9; k++) { const t = (k / 9) ** 2, y = hz + (h - hz) * t; g.strokeStyle = rgba(C.vivid, .08 + t * .2); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = lin(g, 0, hz - 40 * u, 0, hz + 60 * u, [[0, rgba(night, 0)], [.45, rgba(night, .85)], [1, rgba(night, 0)]]); g.fillRect(0, hz - 40 * u, w, 100 * u);
    g.restore();
    const cx = w / 2, cy = h * (D.square ? .5 : .43), R = w * (D.square ? .33 : .39);
    const a0 = Math.PI * .8, a1 = Math.PI * 2.2;
    [[30, .14], [12, .35]].forEach(([lw, a]) => { g.beginPath(); g.arc(cx, cy, R, a0, a1); g.strokeStyle = rgba(C.vivid, a); g.lineWidth = lw * u; g.lineCap = 'round'; g.stroke(); });
    g.save(); g.shadowColor = C.vivid; g.shadowBlur = 26 * u; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.strokeStyle = mix(C.vivid, '#FFFFFF', .6); g.lineWidth = 4 * u; g.stroke(); g.restore();
    [a0, a1].forEach(a => { glow(g, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 26 * u, GOLD, .9); diamond(g, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 7 * u, '#FFE7A8'); });
    const eb = ensureContrast(C.vivid, night, 6);
    textLine(g, D.name, w / 2, M + 18 * u, { size: 21 * u, track: .34, color: eb, align: 'center', max: w - 2 * M });
    textBlock(g, D, { x: cx - R * .86, y: cy - R * .72, w: R * 1.72, h: R * 1.44 }, {
      align: 'center', valign: 'center', headFamily: FS, headWeight: 800, headTrack: -.01, headMax: 150, headMin: 44, maxLines: 3, lh: 1,
      headLine: (gg, line, x, y) => { gg.save(); gg.shadowColor = rgba(C.vivid, .95); gg.shadowBlur = 30 * u; gg.fillStyle = '#FFFFFF'; gg.fillText(line, x, y); gg.restore(); gg.fillStyle = '#FFFFFF'; gg.fillText(line, x, y); },
      subColor: '#ECE9F5', subSize: 34, cta: false });
    if (D.spec.cta) {
      const ph = 23 * u * 2.7;
      pill(g, D.spec.cta, w / 2, h - M - 86 * u - ph, { size: 23 * u, align: 'center', bg: (x, y, pw, ph2) => metal(g, x, y, x + pw, y + ph2), fg: '#0C0D13' });
    }
    footer(g, D, { color: ensureContrast('#BCB6CC', night, 6) });
    grain(g, w, h, .09, 'overlay');
  },

  /* dusk over the sea: an abstract striped sun, a shimmering reflection, the headline in the dark sky */
  'island-sunset'(g, D) {
    const { w, h, u, M, C } = D;
    const hz = h * (D.square ? .66 : D.story ? .64 : .63), R = w * (D.square ? .2 : .23);
    const top = C.grey ? '#17132A' : mix(C.deep, '#17132A', .3);
    const textCol = '#FFF6E8';
    const mid = ensureContrast(mix(mix(C.brand, '#7A2E5A', .6), top, .2), textCol, 5);
    g.fillStyle = lin(g, 0, 0, 0, hz, [[0, top], [.6, mid], [.86, '#E9805A'], [1, '#FFC27A']]); g.fillRect(0, 0, w, hz);
    glow(g, w / 2, hz - R * .2, R * 2.8, '#FFB46A', .5);
    const sun = mkCanvas(w, h), s = sun.getContext('2d');
    s.beginPath(); s.arc(w / 2, hz, R, 0, Math.PI * 2);
    s.fillStyle = lin(s, 0, hz - R, 0, hz, [[0, '#FFEBB5'], [.6, '#FFC56F'], [1, '#F48C5A']]); s.fill();
    s.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 5; k++) { const y = hz - R * .62 + (k / 5) * R * .62, th = (3 + k * 3.4) * u; s.fillRect(0, y, w, th); }
    g.drawImage(sun, 0, 0);
    const sea0 = mix(C.deep, '#0E2C3A', C.grey ? .8 : .55), seaEnd = mix(sea0, '#05070C', .65);
    g.fillStyle = lin(g, 0, hz, 0, h, [[0, mix(sea0, '#E9805A', .18)], [.35, sea0], [1, seaEnd]]); g.fillRect(0, hz, w, h - hz);
    g.save(); g.beginPath(); g.rect(0, hz, w, h - hz); g.clip();
    glow(g, w / 2, hz + 30 * u, R * 1.9, '#FFB46A', .32);
    g.restore();
    g.fillStyle = rgba('#FFE3B0', .75); g.fillRect(0, hz - u, w, 2 * u);
    const ctaTop = D.spec.cta ? h - M - 82 * u - 23 * u * 2.7 : h - M * 1.6;
    for (let i = 0; i < 14; i++) {
      const y = hz + 14 * u + i * 13 * u + i * i * 2.2 * u, bw = R * 2 * (1.08 - i * .07), bh = (4 + i * .9) * u;
      if (y + bh > ctaTop - 30 * u || bw <= 0) break;
      g.fillStyle = rgba('#FFC97A', .62 - i * .045); rr(g, w / 2 - bw / 2 + Math.sin(i * 2.3) * 14 * u, y, bw, bh, bh / 2); g.fill();
    }
    textLine(g, D.name, w / 2, M + 18 * u, { size: 21 * u, track: .34, color: '#F4E4CC', align: 'center', max: w - 2 * M });
    textBlock(g, D, { x: M, y: M + 72 * u, w: w - 2 * M, h: hz * .58 - (M + 72 * u) }, {
      align: 'center', valign: 'top', headWeight: 700, headTrack: .03, headMax: 124, headMin: 42, maxLines: 3, lh: 1.06,
      headColor: textCol, subColor: '#F6E9D6', subSize: 34, cta: false });
    if (D.spec.cta) {
      const ph = 23 * u * 2.7;
      pill(g, D.spec.cta, w / 2, h - M - 82 * u - ph, { size: 23 * u, align: 'center', bg: (x, y, pw, ph2) => metal(g, x, y, x + pw, y + ph2), fg: '#0C0D13' });
    }
    footer(g, D, { color: ensureContrast('#D8C8B0', seaEnd, 6) });
    grain(g, w, h, .08, 'overlay');
  },

  /* a brand column with a giant monogram and a gold seam, the words on warm paper */
  split(g, D) {
    const { w, h, u, M, C } = D;
    const pw = Math.round(w * .38);
    g.fillStyle = C.light; g.fillRect(0, 0, w, h);
    g.fillStyle = lin(g, 0, 0, pw, h, [[0, mix(C.brand, '#FFFFFF', .14)], [.6, C.brand], [1, mix(C.brand, C.deep, .55)]]); g.fillRect(0, 0, pw, h);
    glow(g, pw * .3, h * .2, pw * 1.2, '#FFFFFF', .26);
    setFont(g, 700, pw * .78, FD, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = rgba(C.onBrand, .14); g.fillText(D.mono, pw / 2, h * .56, pw * .96); g.textBaseline = 'alphabetic';
    g.save(); g.translate(M * .78, h - M); g.rotate(-Math.PI / 2);
    textLine(g, D.name, 0, 0, { size: 20 * u, track: .4, color: C.onBrand, max: h - 2 * M });
    g.restore();
    g.fillStyle = metal(g, pw - 3 * u, 0, pw + 3 * u, h); g.fillRect(pw - 3 * u, 0, 6 * u, h);
    const cy = h * .18;
    g.beginPath(); g.arc(pw, cy, 58 * u, 0, Math.PI * 2); g.fillStyle = C.light; g.fill();
    ring(g, pw, cy, 58 * u, metal(g, pw - 58 * u, cy - 58 * u, pw + 58 * u, cy + 58 * u), 3 * u);
    diamond(g, pw, cy, 12 * u, GOLD);
    const x0 = pw + 72 * u;
    if (D.spec.detail) textLine(g, D.spec.detail, x0, M + 14 * u, { size: 19 * u, track: .26, color: C.accent, max: w - M - x0 });
    textBlock(g, D, { x: x0, y: M + 70 * u, w: w - M - x0, h: h - 2 * M - 150 * u }, {
      valign: 'center', headMax: 100, headMin: 34, maxLines: 5, lh: 1.05,
      headColor: (i, n) => (n > 1 && i === n - 1 ? C.accent : C.ink), subColor: C.muted, subSize: 31,
      ctaStyle: { bg: C.ink, fg: C.goldInk }, ctaSize: 21 });
    footer(g, D, { color: C.muted, line: rgba(C.ink, .16), left: D.spec.area || '', x0 });
    grain(g, w, h, .05, 'multiply');
  },
};

/**
 * Draw a Studio design spec on a canvas. spec: { headline, subline, cta, detail?, area?, palette? } (the art director's
 * answer or localSpec()). opts: { canvas?, w, h, brand, template, seed, name, mono, sample }. Synchronous: call after
 * fonts are ready (fontsReady()). → the canvas.
 */
export function renderDesign(spec, { canvas, w = 1080, h = 1350, brand = GOLD, template = 'editorial', seed = 1, name = '', mono = '', sample = false } = {}) {
  const c = canvas || mkCanvas(w, h);
  if (c.width !== w) c.width = w; if (c.height !== h) c.height = h;
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.shadowBlur = 0; g.clearRect(0, 0, w, h);
  const D = { w, h, u: w / 1080, M: Math.round(w * .074), r: rng(seed), C: colorsFor(brand, spec.palette), spec, name: name || ' ', mono: mono || 'M', sample,
    square: h / w < 1.15, story: h / w > 1.6 };
  (DRAW[template] || DRAW.editorial)(g, D);
  return c;
}

/* ------------------------------------------------------------------ reading a design out of plain words (no AI) */
const LEAD = /^\s*(?:please\s+)?(?:can you\s+|could you\s+)?(?:make|create|design|do|build|draw|give me|i (?:want|need)|we need|help me (?:make|with))\s+(?:me\s+|us\s+)?/i;
const MEDIA_W = /\b(?:promo(?:tion)?|post|flyer|poster|ad|advert(?:isement)?|banner|story|stories|reel|image|picture|photo|graphic|design|announcement|carousel|status)\b/i;
const STYLE_W = /\b(?:classy|gold(?:en)?|bright|modern|bold|clean|minimal|dark|light|colou?rful|elegant|luxur(?:y|ious)|fun|vibrant|simple|neon|sunset|calm|warm|cool|soft|loud|premium|style|vibe|look|feel|editorial|split|night)\b/i;
const WHEN = /\b(?:(?:every|this|next)\s+)?(?:mon|tues|wednes|thurs|fri|satur|sun)days?\b(?:,?\s*(?:from\s+)?\d{1,2}(?::\d{2})?(?![\d%])\s?(?:am|pm)?(?:\s*(?:to|-|–)\s*\d{1,2}(?::\d{2})?\s?(?:am|pm))?)?|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;
const NO_EMOJI = s => String(s || '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍]/gu, '').replace(/\s{2,}/g, ' ').trim();
const cap1 = s => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);
const sentences = t => String(t || '').split(/(?<=[.!?])\s+|\n+/).map(s => s.trim().replace(/[.!?]+$/, '')).filter(Boolean);
const words = s => String(s).split(/\s+/).filter(Boolean);
/** The headline and the rest of the first sentence: "Make a Silk Press Sunday promo for Instagram" → "Silk Press Sunday". */
export function headlineFrom(text, biz) {
  const first = sentences(text)[0] || '';
  // clause boundaries first: a colon or a spaced dash ("Lunch special: two beef patties…"), else the first comma. What
  // comes after stays whole for the supporting line (a list like "coffee, sorrel, and sea breeze" is never broken up).
  let head = first, rest = '';
  const colon = /^(.*?\S)\s*(?::|\s[–—-])\s+(\S.*)$/.exec(first);
  if (colon && words(colon[1]).length >= 1) { head = colon[1]; rest = colon[2]; }
  else { const k = first.search(/,\s+/); if (k > 0) { head = first.slice(0, k); rest = first.slice(k).replace(/^,\s+/, ''); } }
  let s = head.replace(LEAD, '').replace(/^(?:a|an|the|some)\s+/i, '');
  s = s.replace(/^(?:we|i)\s*(?:are|am|'re|’re|'m|’m)\s+/i, '');                    // "We are open late…" → "Open late…"
  const m = MEDIA_W.exec(s);
  if (m) {
    // "Silk Press Sunday promo for Instagram" → the words before; "Launch post for my first three candle scents" → the subject
    const before = s.slice(0, m.index).trim(), after = s.slice(m.index + m[0].length).replace(/^\s*(?:for|about|on|of|to|announcing)\s+/i, '').trim();
    s = words(after).length >= 2 && words(before).length <= 1 ? after : (before || after);
  }
  s = s.replace(/^(?:my|our)\s+(?:shop|business|store|salon|page|brand|company|place)\b/i, biz?.name || '');
  s = s.replace(/^(?:my|our)\s+(?=\S+\s+\S)/i, '');                                // "my first three scents" → "first three scents"
  // "… this Saturday in Mandeville": the day and the place go on the detail line, not in the headline
  const cut = (re) => { const k = s.search(re); if (k > 1) s = s.slice(0, k); };
  cut(/\s+(?:on\s+)?(?:this|next|every)\s+(?:mon|tues|wednes|thurs|fri|satur|sun)days?\b/i);
  const area = String(biz?.area || '').split(',').pop().trim();
  if (area) cut(new RegExp(`\\s+(?:in|at|around|across|for)\\s+(?:the\\s+)?${area.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'));
  // still long: cut at the first clause word ("for", "with", a price…) that leaves 2 to 6 words; the rest moves down
  if (words(s).length > 6) {
    const re = /\s+(?=(?:for|with|from|at|because|so|when|until|while|that|which|who|[JU]S?\$|\$)\b|[JU]S?\$|\$\d)/gi;
    let k = -1, mm;
    while ((mm = re.exec(s))) { const n = words(s.slice(0, mm.index)).length; if (n >= 2 && n <= 6) k = mm.index; if (n > 6) break; }
    if (k > 0) { rest = [s.slice(k).trim(), rest].filter(Boolean).join(', '); s = s.slice(0, k); }
    else {                                                            // no clause word: six words, minus a joining word at the end
      const ws = words(s); let n = 6;
      while (n > 2 && /^(?:for|on|to|with|about|of|and|or|but|the|a|an|my|our|your|in|at|this|next|every|from|by)$/i.test(ws[n - 1])) n--;
      rest = [ws.slice(n).join(' '), rest].filter(Boolean).join(', '); s = ws.slice(0, n).join(' ');
    }
  }
  // never end on a joining word ("… two beef patties and")
  for (let i = 0; i < 4; i++) s = s.replace(/\s+(?:for|on|to|with|about|of|and|or|but|the|a|an|my|our|your|in|at|this|next|every|from|by)\s*$/i, '').replace(/[,;:–—-]+$/, '').trim();
  if (s.length < 2 || /^(?:my|our|me|us|it)$/i.test(s)) s = biz?.name && !biz.blank ? biz.name : 'Open today';
  return { head: cap1(NO_EMOJI(s)), rest: rest.trim() };
}
function ctaFor(text, biz) {
  const t = `${text} ${biz?.industry || ''} ${biz?.does || ''}`.toLowerCase(), wa = !!biz?.contact?.whatsapp || /whatsapp/.test(t);
  if (biz?.stage === 'exploring') return 'Tell me what you think';
  // B43: what people should do after seeing it, when they told Conroy ("After people see your post, what should they do?")
  const said = String(AQ.factRec(biz, 'biz.cta')?.id || '');
  if (said) return { whatsapp: 'Message us on WhatsApp', call: 'Call us today', book: 'Book your time', online: 'Buy online', come: 'Come in today' }[said] || AQ.fact(biz, 'biz.cta') || 'Message us on WhatsApp';
  if (/beaut|hair|salon|nail|barber|\bspa\b|lash|makeup|massage|fitness|\bgym|tutor|lesson|\bclass(?:es)?\b|clinic|repair|cleaning|car wash|\bwash(?:ing)?\b|detailing|photograph|photo ?shoot|service|braid/.test(t)) return wa ? 'Book on WhatsApp' : 'Book your spot';
  if (/food|patt|cake|bak|cater|lunch|meal|drink|juice|restaurant|cook|kitchen/.test(t)) return wa ? 'Order on WhatsApp' : 'Order today';
  if (biz?.stage === 'starting') return 'Follow for launch day';
  return wa ? 'Message us on WhatsApp' : 'Shop now';
}
const hash = s => [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 7) >>> 0;
/** A template that suits the words ("classy and gold" → luxe minimal), else one picked from them; `step` moves along the six. */
function templateFor(text, step = 0) {
  const t = String(text).toLowerCase();
  const hit = [['luxe-minimal', /class|gold|luxur|elegant|premium|refined|wedding|luxe/], ['night-neon', /night|party|club|neon|event|dj\b|late|glow|concert|fete/],
    ['island-sunset', /sunset|beach|summer|island|sea\b|evening|dusk/], ['bold-type', /bold|loud|sale|big|deal|offer|launch|grand|opening|now open/],
    ['split', /split|two.?tone|column/], ['editorial', /editorial|magazine|clean|minimal|feature|collection|story/]].find(([, re]) => re.test(t));
  const base = hit ? ORDER.indexOf(hit[0]) : hash(t) % ORDER.length;
  return ORDER[(base + step) % ORDER.length];
}
/** The local design spec (same shape as the art director's answer) from the person's words and their business. */
export function localSpec(text, biz, { aspect = '4:5' } = {}) {
  const base = localDesign(text, biz, { aspect });
  const { head, rest } = headlineFrom(text, biz);
  const all = sentences(text);
  const whenM = WHEN.exec(String(text));
  const when = whenM ? cap1(whenM[0].replace(/^(?:every|this|next)\s+/i, m => m).trim()) : '';
  const pool = [rest, ...all.slice(1)].map(s => NO_EMOJI(String(s || '').replace(WHEN, '').replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, '')))
    .filter(s => words(s).length >= 3 && !(STYLE_W.test(s) && words(s).length <= 6));
  const does = String(biz?.does || '').trim();
  // B43: no stock line ("Made with care, every day.") put in their mouth: their words, what they do, or what they sell
  let sub = pool[0] || (does ? does : biz?.stage === 'exploring' ? 'Something new is on the way.' : AQ.fact(biz, 'biz.product') || biz?.product || '');
  sub = sub ? cap1(sub).replace(/[.!?]*$/, '.') : '';
  if (sub.length > 110) sub = sub.slice(0, 107).replace(/\s+\S*$/, '') + '…';
  const area = String(biz?.area || '').split(',').pop().trim();
  return {
    ...base, headline: head, subline: sub, cta: ctaFor(text, biz), layout: templateFor(text),
    detail: [when, area].filter(Boolean).join(' · '), area,
    alt: `${head}: ${aOrAn(TPL[templateFor(text)].name.toLowerCase())} design for ${biz?.name || 'the business'}. ${sub}`,
    altParts: { head, style: TPL[templateFor(text)].name, name: biz?.name || '', sub },   // the same words, for the app's language
  };
}
/** Merge an art-director answer over the local spec (anything missing or malformed falls back). */
function normSpec(raw, local) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
  const str = (v, max) => (typeof v === 'string' && NO_EMOJI(v) ? NO_EMOJI(v).replace(/\s+/g, ' ').slice(0, max) : '');
  if (!s) return { ...local, source: 'local' };
  const pal = Array.isArray(s.palette) ? s.palette.map(normHex).filter(Boolean).slice(0, 5) : [];
  return {
    ...local,
    headline: str(s.headline, 64) || local.headline, subline: str(s.subline, 120) || local.subline, cta: str(s.cta, 30) || local.cta,
    layout: LAYOUTS.includes(s.layout) ? s.layout : local.layout, palette: pal.length >= 2 ? pal : local.palette,
    mood: str(s.mood, 80) || local.mood, imagePrompt: str(s.imagePrompt, 2400) || local.imagePrompt, alt: str(s.alt, 240) || local.alt, source: 'ai',
    altParts: str(s.alt, 240) || str(s.headline, 64) || str(s.subline, 120) ? null : local.altParts,
  };
}
/** Prompt ideas for THIS business (the composer's chips). */
function ideasFor(biz, { isSample, samplePrompt }) {
  if (isSample) return [
    { label: 'Silk Press Sunday', prompt: samplePrompt },
    { label: 'Knotless braids', prompt: 'Knotless braids for the holidays, book your December chair. Bold.' },
    { label: 'Deep Treatment', prompt: 'Deep Treatment, steam and protein for healthy hair. Calm and editorial.' },
    { label: 'Thank you', prompt: 'Thank you for a beautiful year. Luxe and gold.' },
  ];
  const name = biz.blank ? '' : biz.name, area = String(biz.area || '').split(',').pop().trim();
  const does = String(biz.does || '').trim(), first = cap1(does.split(/,\s*/)[0] || '');
  const L = [];
  const month = new Date().getMonth();
  if (biz.stage === 'exploring') {
    (biz.ai?.matches || []).filter(m => m && m.name).slice(0, 3).forEach((m, i) =>
      L.push({ label: m.name, prompt: `${cap1(m.name)}, coming soon${area ? ` to ${area}` : ''}. Would you use it? ${['Modern and warm.', 'Bold.', 'Night neon.'][i]}` }));
    if (!L.length) L.push({ label: 'Coming soon', prompt: `Something new is coming${area ? ` to ${area}` : ''}. Tell me what you would buy. Bold.` });
    L.push({ label: 'Ask my neighbours', prompt: `What do you need${area ? ` in ${area}` : ''}? I'm starting a business and want to hear from you. Editorial.` });
    return L.slice(0, 4);
  }
  if (first) L.push({ label: words(first).slice(0, 4).join(' '), prompt: `${first} promo for Instagram. Modern and warm.` });
  if (biz.stage === 'starting') L.push({ label: 'Coming soon', prompt: `Coming soon: ${name || 'my business'}. ${does ? cap1(does) + '.' : ''} Bold.` });
  else L.push({ label: 'Open today', prompt: `We're open today, come see us${area ? ` in ${area}` : ''}. Bold.` });
  if (month >= 10) L.push({ label: 'Christmas', prompt: `Christmas at ${name || 'our place'}, ${does ? does.toLowerCase() : 'something special'} for the season. Luxe and gold.` });
  L.push({ label: 'Thank you', prompt: `Thank you for supporting ${name || 'us'}. Night neon.` });
  if (L.length < 4) L.push({ label: 'Sunset special', prompt: `Weekend at ${name || 'our place'}. Island sunset.` });
  return L.slice(0, 4);
}

/* ================================================================== the 3D box */
/** Box geometry: the four corners of each face [TL, TR, BR, BL] as seen from outside, plus its normal. */
function boxFaces(hw, hh, hd) {
  return [
    { id: 'front', n: [0, 0, 1], p: [[-hw, hh, hd], [hw, hh, hd], [hw, -hh, hd], [-hw, -hh, hd]] },
    { id: 'right', n: [1, 0, 0], p: [[hw, hh, hd], [hw, hh, -hd], [hw, -hh, -hd], [hw, -hh, hd]] },
    { id: 'back', n: [0, 0, -1], p: [[hw, hh, -hd], [-hw, hh, -hd], [-hw, -hh, -hd], [hw, -hh, -hd]] },
    { id: 'left', n: [-1, 0, 0], p: [[-hw, hh, -hd], [-hw, hh, hd], [-hw, -hh, hd], [-hw, -hh, -hd]] },
    { id: 'top', n: [0, 1, 0], p: [[-hw, hh, -hd], [hw, hh, -hd], [hw, hh, hd], [-hw, hh, hd]] },
    { id: 'bottom', n: [0, -1, 0], p: [[-hw, -hh, hd], [hw, -hh, hd], [hw, -hh, -hd], [-hw, -hh, -hd]] },
  ];
}
function rot([x, y, z], ry, rx) {
  const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
  const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
  return [x1, y * cx - z1 * sx, y * sx + z1 * cx];
}
/** Draw (part of) an image onto a parallelogram (orthographic projection is affine, so this is exact). */
function texQuad(g, img, [sx, sy, sw, sh], [TL, TR, BR, BL]) {
  g.save();
  g.beginPath(); g.moveTo(TL[0], TL[1]); g.lineTo(TR[0], TR[1]); g.lineTo(BR[0], BR[1]); g.lineTo(BL[0], BL[1]); g.closePath(); g.clip();
  g.transform((TR[0] - TL[0]) / sw, (TR[1] - TL[1]) / sw, (BL[0] - TL[0]) / sh, (BL[1] - TL[1]) / sh, TL[0], TL[1]);
  g.drawImage(img, sx, sy, sw, sh, -0.5, -0.5, sw + 1, sh + 1);
  g.restore();
}
function quadPath(g, [TL, TR, BR, BL]) { g.beginPath(); g.moveTo(TL[0], TL[1]); g.lineTo(TR[0], TR[1]); g.lineTo(BR[0], BR[1]); g.lineTo(BL[0], BL[1]); g.closePath(); }

/** The box's side texture (finish + a name, engraved). Portrait. */
function sideTexture(finish, w = 260, h = 1000, text = "TASHA'S BEAUTY SALON") {
  const F = FINISH[finish] || FINISH.gold, c = mkCanvas(w, h), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, w, h);
  F.side.forEach((col, i) => gr.addColorStop(i / (F.side.length - 1), col));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalAlpha = .07;
  for (let y = 0; y < h; y += 3) { g.fillStyle = (y / 3) % 2 ? '#ffffff' : '#000000'; g.fillRect(0, y, w, 1); }
  g.globalAlpha = 1;
  const m = Math.round(Math.min(w, h) * .07);
  g.strokeStyle = F.rule; g.lineWidth = Math.max(2, m * .16); g.strokeRect(m, m, w - m * 2, h - m * 2);
  if (text) {
    g.save(); g.translate(w / 2, h / 2); if (h > w) g.rotate(-Math.PI / 2);
    const fs = Math.round(Math.min(w, h) * .2);
    g.fillStyle = F.ink; g.font = `700 ${fs}px Cinzel, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    try { g.letterSpacing = `${Math.round(fs * .12)}px`; } catch (e) {}
    g.fillText(text, 0, fs * .04, Math.max(w, h) - m * 4);
    g.restore();
  }
  return c;
}

/**
 * A rendered still of the 3D box (orthographic, lit, with a floor reflection) as a canvas. Used for the 3D preview PNG,
 * the Download-sheet thumb and Auto Post's thumbnail of a 3D draft. Defaults draw the sample salon's box; pass
 * { front, back } (images or canvases), sideText, caption and sample: false for any other business.
 */
export async function renderBoxPreview({ finish = 'gold', width = 1080, height = Math.round(width * 1.25), angle = -0.6, tilt = 0.3,
  front: frontSrc = null, back: backSrc = null, sideText = "TASHA'S BEAUTY SALON", caption = 'SILK PRESS SUNDAY · 3D', sample = true } = {}) {
  const [front, back] = frontSrc ? [frontSrc, backSrc || frontSrc] : await Promise.all([loadImg(MEDIA['promo-silk-press'].jpg), loadImg(MEDIA['promo-silk-press-square'].jpg)]);
  await fontsReady();
  const W = width, H = height, c = mkCanvas(W, H), g = c.getContext('2d');
  let gr = g.createRadialGradient(W * .5, H * .4, 0, W * .5, H * .4, H * .85);
  gr.addColorStop(0, '#1C2033'); gr.addColorStop(1, '#0C0D13'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  [[.32, .3, 'rgba(79,180,255,.20)'], [.72, .42, 'rgba(185,140,255,.18)'], [.5, .82, 'rgba(226,184,94,.14)']].forEach(([x, y, col]) => {
    const r = g.createRadialGradient(W * x, H * y, 0, W * x, H * y, W * .55); r.addColorStop(0, col); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H);
  });
  const hw = .4, hh = .5, hd = .13, S = H * .5, cx = W / 2, cy = H * .45;
  const P = v => { const r = rot(v, angle, tilt); return [cx + r[0] * S, cy - r[1] * S, r[2]]; };
  const faces = boxFaces(hw, hh, hd);
  const side = sideTexture(finish, 260, 1000, sideText), capT = sideTexture(finish, 800, 260, '');
  const L = (() => { const v = [-.45, .55, .7], n = Math.hypot(...v); return v.map(x => x / n); })();
  const visible = f => rot(f.n, angle, tilt)[2] > 0.001;
  const texFor = f => f.id === 'front' ? [front, [0, 0, front.width, front.height]]
    : f.id === 'back' ? [back, [back.width * .1, 0, back.width * .8, back.height]]
    : f.id === 'top' || f.id === 'bottom' ? [capT, [0, 0, capT.width, capT.height]] : [side, [0, 0, side.width, side.height]];
  const drawBox = (gg, pts) => {
    faces.filter(visible).forEach(f => {
      const q = f.p.map(pts); const [img, src] = texFor(f);
      texQuad(gg, img, src, q);
      const n = rot(f.n, angle, tilt), lit = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
      gg.fillStyle = `rgba(6,7,12,${(0.52 * (1 - lit)).toFixed(3)})`; quadPath(gg, q); gg.fill();
      gg.strokeStyle = f.id === 'front' ? 'rgba(255,240,205,.35)' : 'rgba(255,240,205,.18)'; gg.lineWidth = Math.max(1, W / 700); quadPath(gg, q); gg.stroke();
    });
  };
  const fy = P([0, -hh, 0])[1];
  g.save(); g.translate(cx, fy); g.scale(1, .2);
  gr = g.createRadialGradient(0, 0, 0, 0, 0, W * .42); gr.addColorStop(0, 'rgba(0,0,0,.65)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, W * .42, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(226,184,94,.55)'; g.lineWidth = W / 220; g.beginPath(); g.arc(0, 0, W * .36, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(226,184,94,.2)'; g.lineWidth = W / 540; g.beginPath(); g.arc(0, 0, W * .41, 0, Math.PI * 2); g.stroke();
  g.restore();
  const rc = mkCanvas(W, H), rg = rc.getContext('2d');
  drawBox(rg, v => P([v[0], -2 * hh - v[1], v[2]]));
  rg.globalCompositeOperation = 'destination-in';
  const fade = rg.createLinearGradient(0, fy, 0, fy + H * .3); fade.addColorStop(0, 'rgba(0,0,0,.28)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  rg.fillStyle = fade; rg.fillRect(0, 0, W, H);
  g.drawImage(rc, 0, 0);
  drawBox(g, P);
  g.fillStyle = 'rgba(245,243,238,.62)'; g.font = `700 ${Math.round(W * .026)}px Manrope, system-ui, sans-serif`; g.textBaseline = 'alphabetic';
  try { g.letterSpacing = `${Math.round(W * .008)}px`; } catch (e) {}
  g.textAlign = 'left'; g.fillText(caption, W * .07, H * .94, W * (sample ? .66 : .86));
  if (sample) { g.textAlign = 'right'; g.fillText('SAMPLE', W * .93, H * .94); }
  return c;
}

/* ------------------------------------------------------------------ real files */
async function posterJPG(m) {
  const img = await loadImg(m.file.url, { cache: false });
  const c = mkCanvas(img.naturalWidth, img.naturalHeight), g = c.getContext('2d');
  g.fillStyle = '#0C0D13'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
  return canvasToBlob(c, 'image/jpeg', .92);
}
async function storyPNG(m) {
  const img = await loadImg(m.file.url, { cache: false });
  const W = 1080, H = 1920, c = mkCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#0C0D13'; g.fillRect(0, 0, W, H);
  try { g.filter = 'blur(54px) saturate(1.2)'; } catch (e) {}
  drawCover(g, img, W, H); try { g.filter = 'none'; } catch (e) {}
  g.fillStyle = 'rgba(12,13,19,.55)'; g.fillRect(0, 0, W, H);
  const pw = 960, ph = Math.round(pw * img.naturalHeight / img.naturalWidth), x = (W - pw) / 2, y = Math.round((H - ph) / 2 - 20);
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 70; g.shadowOffsetY = 34; g.fillStyle = '#000'; g.fillRect(x, y, pw, ph); g.restore();
  g.drawImage(img, x, y, pw, ph);
  return canvasToBlob(c, 'image/png');
}
/** A real glTF 2.0 model of the box (32 × 40 × 10 cm), its textures, a preview and a read-me, as one ZIP. */
async function box3DZip(finish, { front = null, back = null, base = 'silk-press-box', title = 'Silk Press box', owner = "Tasha's Beauty Salon", sample = true, sideText, caption } = {}, onProgress) {
  const hw = .16, hh = .2, hd = .05;
  const F = Object.fromEntries(boxFaces(hw, hh, hd).map(f => [f.id, f]));
  const groups = [
    { name: 'Front', faces: ['front'], uv: [0, 0, 1, 1], tex: 0, metal: 0, rough: .55 },
    { name: 'Back', faces: ['back'], uv: [.1, 0, .9, 1], tex: 1, metal: 0, rough: .55 },
    { name: 'Sides', faces: ['right', 'left'], uv: [0, 0, 1, 1], tex: 2, metal: finish === 'gold' ? .85 : .4, rough: .35 },
    { name: 'Top and bottom', faces: ['top', 'bottom'], uv: [0, 0, 1, 1], tex: 3, metal: finish === 'gold' ? .85 : .4, rough: .35 },
  ];
  const chunks = [], bufferViews = [], accessors = [], primitives = [];
  let offset = 0;
  const push = (arr, target, comp, type, count, extra = {}) => {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    const pad = (4 - (bytes.length % 4)) % 4;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target });
    chunks.push(bytes); if (pad) chunks.push(new Uint8Array(pad));
    offset += bytes.length + pad;
    accessors.push({ bufferView: bufferViews.length - 1, componentType: comp, count, type, ...extra });
    return accessors.length - 1;
  };
  groups.forEach((G, gi) => {
    const n = G.faces.length * 4, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint16Array(G.faces.length * 6);
    const [u0, v0, u1, v1] = G.uv, UV = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    G.faces.forEach((id, k) => {
      F[id].p.forEach((p, j) => { pos.set(p, (k * 4 + j) * 3); nor.set(F[id].n, (k * 4 + j) * 3); uv.set(UV[j], (k * 4 + j) * 2); });
      idx.set([0, 3, 2, 0, 2, 1].map(x => x + k * 4), k * 6);
    });
    const min = [0, 1, 2].map(a => Math.min(...Array.from({ length: n }, (_, i) => pos[i * 3 + a])));
    const max = [0, 1, 2].map(a => Math.max(...Array.from({ length: n }, (_, i) => pos[i * 3 + a])));
    const aP = push(pos, 34962, 5126, 'VEC3', n, { min, max });
    const aN = push(nor, 34962, 5126, 'VEC3', n);
    const aU = push(uv, 34962, 5126, 'VEC2', n);
    const aI = push(idx, 34963, 5123, 'SCALAR', idx.length);
    primitives.push({ attributes: { POSITION: aP, NORMAL: aN, TEXCOORD_0: aU }, indices: aI, material: gi });
  });
  const bin = new Uint8Array(offset); let o = 0; chunks.forEach(c => { bin.set(c, o); o += c.length; });
  onProgress?.(.25);
  const gltf = {
    asset: { version: '2.0', generator: 'Meet Conroy', copyright: sample ? `Sample for ${owner} (demo)` : `Made for ${owner}` },
    scene: 0, scenes: [{ name: title, nodes: [0] }],
    nodes: [{ name: title, mesh: 0 }],
    meshes: [{ name: 'Box', primitives }],
    materials: groups.map(G => ({ name: G.name, pbrMetallicRoughness: { baseColorTexture: { index: G.tex }, metallicFactor: G.metal, roughnessFactor: G.rough } })),
    textures: [0, 1, 2, 3].map(i => ({ source: i, sampler: 0 })),
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    images: ['front', 'back', 'side', 'top'].map(n => ({ uri: `textures/${n}.jpg`, mimeType: 'image/jpeg' })),
    buffers: [{ uri: `${base}.bin`, byteLength: bin.length }],
    bufferViews, accessors,
  };
  await fontsReady();
  const side = sideText ?? (sample ? "TASHA'S BEAUTY SALON" : '');
  const [frontJ, backJ, sideJ, topJ, preview] = await Promise.all([
    front ? canvasToBlob(front, 'image/jpeg', .9) : fetchBlob(MEDIA['promo-silk-press'].jpg),
    back ? canvasToBlob(back, 'image/jpeg', .9) : fetchBlob(MEDIA['promo-silk-press-square'].jpg),
    canvasToBlob(sideTexture(finish, 260, 1000, side), 'image/jpeg', .9), canvasToBlob(sideTexture(finish, 800, 260, ''), 'image/jpeg', .9),
    renderBoxPreview({ finish, front, back, sideText: side, caption, sample }).then(c => canvasToBlob(c, 'image/png')),
  ]);
  onProgress?.(.6);
  const readme = [
    `${title}, 3D model${sample ? ' (sample)' : ''}`,
    `Made for ${owner}.${sample ? ' This is demo content.' : ''}`,   // their own model (a ZIP of files): no app credit (27 December 2026)
    '',
    `Finish: ${FINISH[finish].name}. Size: 32 x 40 x 10 cm.`,
    '',
    'Files',
    `- ${base}.gltf  the 3D model (glTF 2.0). Open it in any app that reads glTF files.`,
    `- ${base}.bin   the model's shape data (keep it next to the .gltf file).`,
    '- textures/            the pictures on each side of the box.',
    '- preview.png          a still picture of the box, ready to post.',
    '',
    "Yours to keep. Downloading doesn't use your plan.",
  ].join('\r\n');
  return makeZip([
    { name: `${base}/${base}.gltf`, data: JSON.stringify(gltf, null, 2) },
    { name: `${base}/${base}.bin`, data: bin },
    { name: `${base}/textures/front.jpg`, data: frontJ },
    { name: `${base}/textures/back.jpg`, data: backJ },
    { name: `${base}/textures/side.jpg`, data: sideJ },
    { name: `${base}/textures/top.jpg`, data: topJ },
    { name: `${base}/preview.png`, data: preview },
    { name: `${base}/README.txt`, data: readme },
  ], { onProgress: p => onProgress?.(.6 + p * .4) });
}
/** Best recorder type this browser has for a trimmed clip (MP4 first), or null. */
function recorderType() {
  try {
    if (!window.MediaRecorder || !(HTMLMediaElement.prototype.captureStream || HTMLMediaElement.prototype.mozCaptureStream)) return null;
    return pickType();
  } catch (e) { return null; }
}
/** Best recorder type for a canvas animation (your design in motion), or null. */
function canvasRecorderType() {
  try { if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null; return pickType(); } catch (e) { return null; }
}
function pickType() {
  const t = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x));
  return t ? { mime: t, base: t.split(';')[0], ext: t.startsWith('video/mp4') ? 'mp4' : 'webm' } : null;
}
/** One frame of "your design in motion": a slow camera move, a light sweep, a closing glint. t in seconds. */
function drawMotion(g, W, H, src, t, move = 0) {
  const p = clamp(t / MOTION_SECS, 0, 1), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  g.save(); g.fillStyle = '#0C0D13'; g.fillRect(0, 0, W, H);
  const s = 1.015 + .075 * e, dx = move === 1 ? (e - .5) * W * .05 : 0, dy = move === 2 ? (.5 - e) * H * .045 : 0;
  g.translate(W / 2 + dx, H / 2 + dy); g.scale(s, s); g.drawImage(src, -W / 2, -H / 2, W, H);
  g.restore();
  const band = (k, a) => { const x = -W * .6 + k * W * 2.2; g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = lin(g, x - W * .3, 0, x + W * .3, H * .35, [[0, 'rgba(255,246,224,0)'], [.5, `rgba(255,246,224,${a})`], [1, 'rgba(255,246,224,0)']]); g.fillRect(0, 0, W, H); g.restore(); };
  const s1 = (t - .6) / 1.6; if (s1 > 0 && s1 < 1) band(s1, .3);
  const s2 = (t - 4.3) / 1.2; if (s2 > 0 && s2 < 1) band(s2, .16);
}

/* ================================================================== the view */
export async function mount(root, ctx) {
  const { DEMO, data, ui, icon, esc } = ctx;
  const business = ctx.business, biz = ctx.biz;
  const isSample = !!business?.isSample?.(biz);
  const tr = (s, named) => (ctx.t ? ctx.t(s, named) : String(s).replace(/\{(\w+)\}/g, (m, k) => (named && k in named ? named[k] : m)));
  const reduce = ctx.reduceMotion;
  const fine = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  const rec = recorderType(), crec = canvasRecorderType();
  const sun = isSample ? (DEMO.hours.sun || [])[0] : null;
  const samplePrompt = `Make a Silk Press Sunday promo for Instagram. Classy and gold${sun ? `, Sundays ${data.fmtTime(sun[0])} to ${data.fmtTime(sun[1])}` : ''}.`;
  const ideas = ideasFor(biz, { isSample, samplePrompt });
  const madeWhen = id => { const it = data.findLibrary(id); return it ? data.relDay(it.made) : 'Recently'; };
  const bytesOf = id => (data.findLibrary(id) || {}).bytes;
  const mono = business?.monogram ? business.monogram(biz.name) : 'M';
  const designsKey = `create-designs-${biz.id}`, promptKey = `create-prompt-${biz.id}`;
  const aliveIds = () => new Set(listMade(biz.id).map(r => r.id));
  const storedDesigns = () => { const a = aliveIds(); return (ui.store.get(designsKey, []) || []).filter(x => x && x.spec && x.madeId && a.has(x.madeId)); };
  const first = storedDesigns()[0] || null;

  const want = String(ctx.params.get('tab') || 'image').toLowerCase();
  const S = {
    tab: Math.max(0, TABS.findIndex(t => t.id === want)), poster: 0, finish: 'gold', trimN: 0,
    versions: { image: first ? first.version || 1 : 1, video: 1, '3d': 1, clip: 1 },
    saved: new Set((ui.store.get('create-saved', []) || []).filter(x => typeof x === 'string')),
    savedMade: new Map(),
    prompt: String(ui.store.get(promptKey, '') || (isSample ? ui.store.get('create-prompt', '') : '') || (isSample ? samplePrompt : ideas[0]?.prompt || '')),
    aspect: first?.aspect === '1:1' ? '1:1' : '4:5', brand: normHex(first?.brand) || normHex(biz.colors?.brand) || GOLD,
    design: null, showSample: isSample && !first,
    making: false, recording: false, ctl: null,
    clip: isSample ? { url: CLIP.file.url, dur: SECS, own: false, name: 'silk-press-sunday-clip.mp4' } : null,
    trim: [...TRIMS[0]], motion: { t: 0, playing: false, move: 0, last: 0 },
  };
  const tabId = () => TABS[S.tab].id;
  const poster = () => MEDIA[POSTERS[S.poster]];
  const DUR = () => S.clip?.dur || SECS;
  const bizNow = () => ({ ...biz, facts: getBusinessById(biz.id)?.facts || biz.facts, colors: { ...(biz.colors || {}), brand: S.brand } });
  const svgTall = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3.5" width="12" height="17" rx="2.2"/></svg>';
  const svgSquare = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2.2"/></svg>';
  const H1 = ['Make it', 'beautiful.'];
  const objectURLs = new Set();
  ctx.onCleanup(() => objectURLs.forEach(u => URL.revokeObjectURL(u)));

  /* ---------------------------------------------------------------- markup */
  root.innerHTML = `
  <header class="cr-head">
    <div class="ambient ambient--gold" aria-hidden="true"></div>
    <div class="cr-head__copy">
      <p class="eyebrow eyebrow--gold eyebrow--diamond">${isSample ? 'Create · Sample' : 'Create · Studio'}</p>
      <h1 class="display cr-title" id="cr-title"><span class="mask"><span>${H1[0]}</span></span><span class="mask"><span class="gold">${H1[1]}</span></span></h1>
      <p class="cr-lede">Say what you need in plain words. Conroy designs it in the Studio style, ready to post.</p>
    </div>
    <form class="cr-compose" data-compose novalidate>
      <div class="cr-compose__top">
        <conroy-mark size="40" static></conroy-mark>
        <label class="cr-compose__k" for="cr-prompt">${esc(tr('What should I make for {name}?', { name: biz.blank ? tr('your business') : biz.name }))}</label>
      </div>
      <textarea class="cr-compose__in" id="cr-prompt" rows="3" translate="no" aria-describedby="cr-prompt-h" data-prompt>${esc(S.prompt)}</textarea>
      <p class="cr-compose__hint" id="cr-prompt-h" data-prompt-h>Plain words or Patois. Add a feeling like "classy and gold" or "night neon".</p>
      <div class="cr-ideas" role="group" aria-label="Ideas for your business">
        ${ideas.map((x, i) => `<button class="chip chip--neural cr-idea" type="button" data-idea="${i}">${icon('sparkle')}<span translate="no">${esc(x.label)}</span></button>`).join('')}
      </div>
      <div class="cr-compose__row">
        <div class="cr-compose__cw" data-cw></div>
        <div class="seg cr-shape" role="radiogroup" aria-label="Shape">
          <button type="button" role="radio" data-aspect="4:5" aria-checked="${S.aspect === '4:5'}" tabindex="${S.aspect === '4:5' ? 0 : -1}">${svgTall}<span>Tall</span></button>
          <button type="button" role="radio" data-aspect="1:1" aria-checked="${S.aspect === '1:1'}" tabindex="${S.aspect === '1:1' ? 0 : -1}">${svgSquare}<span>Square</span></button>
        </div>
      </div>
      <button class="btn btn--neural btn--lg btn--block cr-makeit" type="submit" data-makeit>${icon('sparkle')}<span class="neural-text" data-makeit-l>Make it</span></button>
      <button class="cr-note" type="button" data-studio aria-haspopup="dialog"><span class="cr-note__dot" aria-hidden="true"></span><span>Studio style on</span><span aria-hidden="true">·</span><span class="cr-note__link">What's this?</span></button>
    </form>
  </header>

  <div class="cr-grid">
    <section class="cr-studio" aria-label="Your result" style="--cr-i:${S.tab}">
      <div class="cr-tabs" role="tablist" aria-label="What to make">
        <span class="cr-tabs__spot" aria-hidden="true"></span>
        ${TABS.map((t, i) => `<button class="cr-tab" type="button" role="tab" id="cr-t-${t.id}" aria-controls="cr-p-${t.id}" aria-selected="${i === S.tab}" tabindex="${i === S.tab ? 0 : -1}" style="--tab-accent:var(--tab-${t.id})">${icon(t.icon, { size: 22 })}<span>${t.label}</span></button>`).join('')}
      </div>

      <div class="cr-stage" data-stage>
        <div class="cr-stage__light" aria-hidden="true"><span class="cr-stage__grid"></span><span class="cr-stage__beam"></span><span class="cr-stage__floor"></span><span class="cr-stage__motes">${[[18, 64, 9, 0], [30, 38, 11, 2.5], [72, 30, 10, 1.2], [84, 58, 12, 4], [58, 74, 9, 6], [12, 26, 13, 3.4]].map(([x, y, d, dl]) => `<i style="--x:${x}%;--y:${y}%;--d:${d}s;--dl:${dl}s"></i>`).join('')}</span></div>

        <div class="cr-panel" role="tabpanel" id="cr-p-image" aria-labelledby="cr-t-image" tabindex="0" ${S.tab !== 0 ? 'hidden' : ''}>
          <div class="cr-art${S.showSample ? '' : ' is-loading'}" data-art data-shape="${S.aspect === '1:1' ? 'square' : 'tall'}" style="--ar:${S.aspect === '1:1' ? '1/1' : '4/5'}">
            <div class="cr-art__glow" aria-hidden="true"><img src="${S.showSample ? MEDIA['promo-silk-press'].thumb : 'data:image/gif;base64,R0lGODlhAQABAAAAACw='}" alt="" width="480" height="600" data-art-glow></div>
            <div class="cr-art__card">
              <img src="${MEDIA['promo-silk-press'].w960}" srcset="${MEDIA['promo-silk-press'].thumb} 480w, ${MEDIA['promo-silk-press'].w960} 960w" sizes="(min-width: 1024px) 420px, 62vw" width="960" height="1200" alt="Silk Press Sunday promo poster for Tasha's Beauty Salon, sample" data-art-img ${S.showSample ? '' : 'hidden'}>
              <canvas class="cr-art__cv" width="1080" height="1350" role="img" aria-label="Your design" data-art-cv ${S.showSample ? 'hidden' : ''}></canvas>
              <span class="cr-art__glare" aria-hidden="true"></span>
            </div>
            <span class="cr-chip cr-chip--l"><span class="pill pill--caps" data-art-tag>${isSample ? 'Sample' : 'Studio'}</span></span>
            <span class="cr-chip cr-chip--r"><span class="type-badge">${icon('image')}<span data-art-fmt>PNG · ${S.aspect}</span></span></span>
          </div>
        </div>

        <div class="cr-panel" role="tabpanel" id="cr-p-video" aria-labelledby="cr-t-video" tabindex="0" ${S.tab !== 1 ? 'hidden' : ''}>
          <div class="cr-vid" data-vidwrap data-shape="tall">
            <div class="cr-vid__glow" aria-hidden="true"><img src="${isSample ? CLIP.poster : 'data:image/gif;base64,R0lGODlhAQABAAAAACw='}" alt="" width="1080" height="1350" loading="lazy" data-vid-glow></div>
            <div class="cr-vid__frame">
              ${isSample
                ? `<video class="cr-vid__v" muted playsinline loop preload="none" poster="${CLIP.poster}" width="1080" height="1350" aria-label="Silk Press Sunday promo clip, 9 seconds, no sound, sample" data-vid></video>`
                : `<canvas class="cr-vid__v" width="540" height="675" role="img" aria-label="Your design in motion" data-motion></canvas>`}
              <span class="cr-chip cr-chip--l"><span class="pill pill--caps">${isSample ? 'Sample' : 'In motion'}</span></span>
              <span class="cr-chip cr-chip--r"><span class="type-badge">${icon('video')}<span>${isSample ? 'MP4 · 0:09' : `${(crec ? crec.ext : 'PNG').toUpperCase()} · 0:0${MOTION_SECS}`}</span></span></span>
              <div class="cr-vid__hud">
                <button class="btn btn--icon cr-vid__play" type="button" data-vid-play aria-label="${isSample ? 'Play the clip' : 'Play your design in motion'}">${icon('play', { cls: 'i-play' })}${icon('pause', { cls: 'i-pause' })}</button>
                <span class="cr-vid__bar" aria-hidden="true"><span data-vid-bar></span></span>
                <span class="cr-vid__time tnum" data-vid-time aria-hidden="true">0:00 / 0:0${isSample ? 9 : MOTION_SECS}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="cr-panel" role="tabpanel" id="cr-p-3d" aria-labelledby="cr-t-3d" tabindex="0" ${S.tab !== 2 ? 'hidden' : ''}>
          <div class="cr-3d" data-3d data-finish="gold">
            <div class="cr-3d__scene" data-3d-scene role="img" aria-label="${isSample ? 'A 3D box with the Silk Press Sunday promo on the front, turning on a stand. Sample.' : 'A 3D box with your design on the front, turning on a stand.'}">
              <div class="cr-3d__shadow" aria-hidden="true"></div>
              <div class="cr-3d__cam" aria-hidden="true">
                <div class="cr-3d__spin" data-3d-spin>
                  <div class="cr-3d__plinth"></div>
                  <div class="cr-3d__face cr-3d__face--front" data-face="0"><img src="${isSample ? MEDIA['promo-silk-press'].thumb : 'data:image/gif;base64,R0lGODlhAQABAAAAACw='}" alt="" width="480" height="600" loading="lazy" data-3d-front><span class="cr-3d__gloss"></span></div>
                  <div class="cr-3d__face cr-3d__face--right" data-face="90"><span translate="no" data-3d-r>${esc(isSample ? 'Tasha’s Beauty Salon' : biz.name)}</span></div>
                  <div class="cr-3d__face cr-3d__face--back" data-face="180"><img src="${isSample ? MEDIA['promo-silk-press-square'].thumb : 'data:image/gif;base64,R0lGODlhAQABAAAAACw='}" alt="" width="480" height="480" loading="lazy" data-3d-back></div>
                  <div class="cr-3d__face cr-3d__face--left" data-face="270"><span translate="no" data-3d-l>${isSample ? 'Silk Press Sunday' : ''}</span></div>
                  <div class="cr-3d__face cr-3d__face--top"></div>
                  <div class="cr-3d__face cr-3d__face--bottom"></div>
                </div>
              </div>
            </div>
            <span class="cr-chip cr-chip--l cr-chip--flat"><span class="pill pill--caps">${isSample ? 'Sample' : '3D'}</span></span>
            <span class="cr-chip cr-chip--r cr-chip--flat"><span class="type-badge">${icon('cube')}<span data-3d-fin>Gold</span></span></span>
            <div class="cr-3d__ctrl">
              <button class="btn btn--icon" type="button" data-3d-turn="-1" aria-label="Turn left">${icon('chevron-left')}</button>
              <button class="btn btn--icon" type="button" data-3d-pause aria-pressed="false" aria-label="Pause turning">${icon('pause', { cls: 'i-pause' })}${icon('play', { cls: 'i-play' })}</button>
              <span class="cr-3d__hint">Drag to spin</span>
              <button class="btn btn--icon" type="button" data-3d-turn="1" aria-label="Turn right">${icon('chevron-right')}</button>
            </div>
          </div>
        </div>

        <div class="cr-panel" role="tabpanel" id="cr-p-clip" aria-labelledby="cr-t-clip" tabindex="0" ${S.tab !== 3 ? 'hidden' : ''}>
          <div class="cr-edit${S.clip ? '' : ' is-empty'}" data-edit>
            <div class="cr-edit__view">
              <video class="cr-edit__v" muted playsinline preload="none" ${isSample ? `poster="${CLIP.poster}"` : ''} width="1080" height="1350" aria-label="Preview of your trim, no sound" data-ev></video>
              <span class="cr-chip cr-chip--l"><span class="pill pill--caps" data-ev-tag>${isSample ? 'Sample' : 'Your video'}</span></span>
              <span class="cr-edit__tc tnum" data-ev-tc aria-hidden="true">${fmtT(S.trim[0])}</span>
            </div>
            <div class="cr-tl" data-tl>
              <div class="cr-tl__ruler" aria-hidden="true" data-ruler></div>
              <div class="cr-tl__track" data-tl-track>
                <div class="cr-tl__strip" aria-hidden="true">${Array.from({ length: 9 }, () => '<canvas width="96" height="120"></canvas>').join('')}</div>
                <span class="cr-tl__dim cr-tl__dim--l" aria-hidden="true"></span><span class="cr-tl__dim cr-tl__dim--r" aria-hidden="true"></span>
                <span class="cr-tl__sel" aria-hidden="true"></span>
                <span class="cr-tl__head" aria-hidden="true"></span>
                <span class="cr-tl__h cr-tl__h--in" role="slider" tabindex="0" data-h="0" aria-label="Trim start" aria-valuemin="0" aria-valuemax="${SECS}"></span>
                <span class="cr-tl__h cr-tl__h--out" role="slider" tabindex="0" data-h="1" aria-label="Trim end" aria-valuemin="0" aria-valuemax="${SECS}"></span>
              </div>
            </div>
            <div class="cr-edit__bar">
              <button class="btn btn--icon cr-edit__play" type="button" data-ev-play aria-label="Play your trim">${icon('play', { cls: 'i-play' })}${icon('pause', { cls: 'i-pause' })}</button>
              <p class="cr-edit__sum tnum" data-ev-sum></p>
              <button class="btn btn--quiet btn--sm" type="button" data-ev-reset>Reset</button>
              <button class="btn btn--quiet btn--sm cr-edit__own" type="button" data-pick>${icon('plus')}<span>${isSample ? 'Use my own video' : 'Another video'}</span></button>
            </div>
            <div class="cr-clip-empty" data-clip-empty>
              <span class="icon-tile icon-tile--lg" aria-hidden="true">${icon('clip')}</span>
              <h3 class="cr-clip-empty__h">Trim your own video</h3>
              <p class="cr-clip-empty__p">Pick a clip from your phone and drag the handles to keep the best part. It stays on this phone.</p>
              <button class="btn btn--solid" type="button" data-pick>${icon('video')}<span>Choose a video</span></button>
            </div>
            <input type="file" accept="video/*" class="sr-only" tabindex="-1" aria-hidden="true" data-clip-file>
          </div>
        </div>

        <div class="cr-make" data-make aria-hidden="true"></div>
        <span class="cr-sweep" aria-hidden="true"></span>
      </div>
    </section>

    <aside class="cr-side" aria-label="Your result: details and actions">
      <div class="card card--raised cr-info" data-info>
        <div class="cr-info__top"><p class="eyebrow eyebrow--gold" data-i-kind></p><span class="pill pill--caps" data-i-pill></span></div>
        <h2 class="cr-info__title" data-i-title></h2>
        <p class="cr-info__meta tnum" data-i-meta></p>
        <button class="btn btn--gold btn--lg btn--block cr-dl" type="button" data-dl>${icon('download')}<span data-dl-l>Download</span><span class="tag" data-dl-tag>PNG</span></button>
        <div class="cr-tiles">
          <button class="cr-tile cr-tile--neural" type="button" data-again><span class="cr-tile__ic">${icon('sparkle')}</span><span class="cr-tile__l">Make another</span></button>
          <button class="cr-tile" type="button" data-save aria-pressed="false"><span class="cr-tile__ic">${icon('library', { cls: 'i-off' })}${icon('check', { cls: 'i-on', stroke: 2.6 })}</span><span class="cr-tile__l" data-save-l>Save</span></button>
          <button class="cr-tile" type="button" data-send><span class="cr-tile__ic">${icon('autopost')}</span><span class="cr-tile__l">Send to Auto Post</span></button>
        </div>
        <p class="trust">${icon('shield')}<span>Original quality · No watermark · Doesn't use your plan</span></p>
      </div>

      <section class="card card--flat cr-sends" aria-labelledby="cr-sends-h">
        <div class="cr-sends__head"><span class="cr-sends__ic" aria-hidden="true">${icon('wand')}</span><h2 class="cr-sends__h" id="cr-sends-h" data-sends-h>What Conroy sends to the image model</h2></div>
        <p class="cr-sends__text" translate="no" data-sends></p>
        <button class="btn btn--quiet btn--sm cr-sends__more" type="button" data-sends-open aria-haspopup="dialog">See the full prompt${icon('arrow-right')}</button>
      </section>

      <section class="cr-next" aria-labelledby="cr-next-h">
        <h2 class="eyebrow eyebrow--neural" id="cr-next-h">Conroy suggests</h2>
        <div class="chips" data-next></div>
      </section>

      <section class="card card--flat cr-details" aria-labelledby="cr-det-h">
        <h2 class="eyebrow" id="cr-det-h">Details</h2>
        <dl class="kv cr-kv" data-kv></dl>
      </section>
    </aside>

    <section class="cr-mine" data-mine aria-labelledby="cr-mine-h" hidden>
      <div class="cr-mine__head"><h2 class="eyebrow" id="cr-mine-h">Made on this phone</h2><a class="btn btn--quiet btn--sm" href="#library">See all in Library</a></div>
      <ul class="cr-mine__rail" role="list" data-mine-list></ul>
    </section>
  </div>`;

  const $ = s => root.querySelector(s);
  const studio = $('.cr-studio'), stage = $('[data-stage]'), tablist = $('[role=tablist]');
  const panels = TABS.map(t => $(`#cr-p-${t.id}`));
  const sig = { signal: ctx.signal };
  const ta = $('[data-prompt]'), art = $('[data-art]'), cv = $('[data-art-cv]'), artImg = $('[data-art-img]');

  /* ---------------------------------------------------------------- designs: render, show, save */
  const optsFor = (d, aspect = d.aspect, width = 1080) => {
    const [W, H] = ASPECTS[aspect] || ASPECTS['4:5'], k = width / W;
    return { w: Math.round(W * k), h: Math.round(H * k), brand: d.brand, template: d.template, seed: d.seed, name: biz.blank ? '' : biz.name, mono, sample: isSample };
  };
  const renderFor = (d, aspect, width) => renderDesign(d.spec, optsFor(d, aspect, width));
  const smallURL = (src, w = 240, q = .82) => { const c = mkCanvas(w, Math.round(w * src.height / src.width)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
  const designTitle = d => `${d.spec.headline} · ${TPL[d.template]?.name || 'Studio'}`;
  let dirty3d = true;

  function showDesign(d, { reveal = true, brand } = {}) {
    S.design = d; S.showSample = false;
    const o = optsFor(d); if (brand) o.brand = brand;
    renderDesign(d.spec, { ...o, canvas: cv });
    artImg.hidden = true; cv.hidden = false; art.classList.remove('is-loading');
    const A = document.documentElement.lang !== 'en' && d.spec.altParts;   // English keeps "…: an editorial design for …"
    cv.setAttribute('aria-label', A ? tr('{head}: {style} design for {name}. {sub}', { head: A.head, style: tr(A.style), name: A.name || tr('your business'), sub: A.sub }) : d.spec.alt || d.spec.headline);
    art.style.setProperty('--ar', `${o.w}/${o.h}`); art.dataset.shape = o.w === o.h ? 'square' : 'tall';
    $('[data-art-glow]').src = smallURL(cv, 120, .7);
    $('[data-art-fmt]').textContent = `PNG · ${d.aspect}`;
    $('[data-art-tag]').textContent = isSample ? 'Sample' : 'Studio';
    if (!isSample) { drawMotionFrame(true); dirty3d = true; if (tabId() === '3d') paint3D(); }
    renderInfo(); renderMine();
    if (reveal) sweep();
  }
  function remember(d, oldId) {
    const L = (ui.store.get(designsKey, []) || []).filter(x => x && x.madeId && x.madeId !== oldId && x.madeId !== d.madeId);
    L.unshift({ madeId: d.madeId, spec: d.spec, template: d.template, aspect: d.aspect, brand: d.brand, seed: d.seed, version: d.version, source: d.source, prompt: d.prompt,
      name: biz.blank ? '' : biz.name, mono, sample: isSample, at: Date.now() });
    ui.store.set(designsKey, L.slice(0, 16));
  }
  let saveQ = Promise.resolve();
  /** Keep a design with made.js (Library). replace: the made id it supersedes (recoloured / reshaped). */
  function saveDesign(d, { replace = null, quiet = false } = {}) {
    d.saving = true;                                                     // the pill says "Saving…" until made.js answers
    saveQ = saveQ.then(async () => {
      try {
        await fontsReady();
        const c = renderFor(d);
        const [blob, thumb] = await Promise.all([canvasToBlob(c, 'image/png'), thumbFrom(c, { size: 240 })]);
        if (replace) { try { await removeMade(replace); } catch (e) {} }
        const r = await addMade({ businessId: biz.id, kind: 'image', title: designTitle(d), ext: 'png', mime: 'image/png', thumb }, blob);
        d.madeId = r.id; remember(d, replace);
        if (!ctx.signal.aborted) { renderInfo(); renderMine(); }
        return r;
      } catch (e) {
        console.error(e);
        if (!quiet && !ctx.signal.aborted) ui.toast("Couldn't keep that in your Library. Use Download to save a copy.", { tone: 'warn', icon: 'alert' });
        return null;
      } finally {
        d.saving = false;
        if (!ctx.signal.aborted && S.design === d) renderInfo();
      }
    });
    return saveQ;
  }
  const newDesign = (spec, { template, source, aspect = S.aspect, seed } = {}) => ({
    spec, template: template || spec.layout || templateFor(S.prompt), source: source || spec.source || 'local', aspect, brand: S.brand,
    seed: seed ?? ((Date.now() % 99991) + 1), version: S.versions.image, prompt: S.prompt, madeId: null,
  });
  const starterDesign = () => newDesign(localSpec(S.prompt, bizNow(), { aspect: S.aspect }), { source: 'starter' });

  /* ---------------------------------------------------------------- the composer */
  const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight + 2, 240)}px`; };
  ta.addEventListener('input', () => { grow(); if (ta.getAttribute('aria-invalid')) { ta.removeAttribute('aria-invalid'); $('[data-prompt-h]').textContent = 'Plain words or Patois. Add a feeling like "classy and gold" or "night neon".'; } }, sig);
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } }, sig);
  requestAnimationFrame(grow);
  const submit = () => {
    const v = ta.value.trim();
    if (!v) { ta.setAttribute('aria-invalid', 'true'); $('[data-prompt-h]').textContent = 'Tell Conroy what to make first.'; ta.focus(); return; }
    make({ prompt: v });
  };
  $('[data-compose]').addEventListener('submit', e => { e.preventDefault(); submit(); }, sig);
  root.querySelectorAll('[data-idea]').forEach(b => b.addEventListener('click', () => {
    const it = ideas[Number(b.dataset.idea)]; if (!it) return;
    ta.value = it.prompt; grow(); make({ prompt: it.prompt });
  }, sig));
  $('[data-studio]').addEventListener('click', () => openPromptSheet(), sig);

  // brand colour: the colour circle (live preview while the finger moves, kept on lift)
  let liveRaf = 0;
  const cw = colorWheel({
    label: 'Brand colour', mode: 'any', value: S.brand, resetTo: normHex(biz.colors?.brand) || GOLD,
    onInput: hex => {
      S.brand = hex;
      if (!S.design || S.showSample) { S.design = starterDesign(); S.showSample = false; }
      cancelAnimationFrame(liveRaf);
      liveRaf = requestAnimationFrame(() => {
        if (ctx.signal.aborted) return;
        renderDesign(S.design.spec, { ...optsFor(S.design), brand: hex, canvas: cv });
        artImg.hidden = true; cv.hidden = false; art.classList.remove('is-loading');
        const o = optsFor(S.design); art.style.setProperty('--ar', `${o.w}/${o.h}`); art.dataset.shape = o.w === o.h ? 'square' : 'tall';
      });
    },
    onChange: hex => {
      S.brand = hex;
      try { business.update(biz.id, { colors: { brand: hex } }); } catch (e) {}
      if (!S.design) return;
      const old = S.design, d = { ...old, brand: hex, madeId: null, version: old.source === 'starter' ? old.version : ++S.versions.image };
      showDesign(d, { reveal: false });
      if (old.madeId || old.source !== 'starter') saveDesign(d, { replace: old.madeId });
      ui.announce(tr('Brand colour set. Your design is updated.'));
    },
  });
  $('[data-cw]').append(cw);
  ctx.onCleanup(() => { cancelAnimationFrame(liveRaf); cw.destroy?.(); });

  // shape: Tall 4:5 / Square 1:1
  const shapeBtns = [...root.querySelectorAll('[data-aspect]')];
  const syncShape = () => shapeBtns.forEach(b => { const on = b.dataset.aspect === S.aspect; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  function setAspect(a, { focus = false } = {}) {
    if (a === S.aspect) return;
    S.aspect = a; syncShape();
    if (focus) shapeBtns.find(b => b.dataset.aspect === a)?.focus();
    if (S.showSample) { S.poster = a === '1:1' ? 1 : 0; showPoster(); renderInfo(); sweep(); return; }
    if (!S.design) return;
    const old = S.design, d = { ...old, aspect: a, madeId: null };
    if (tabId() !== 'image') selectTab(0);
    showDesign(d);
    if (old.madeId) saveDesign(d, { replace: old.madeId });
  }
  shapeBtns.forEach(b => {
    b.addEventListener('click', () => setAspect(b.dataset.aspect), sig);
    b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); setAspect(S.aspect === '4:5' ? '1:1' : '4:5', { focus: true }); }, sig);
  });

  /* ---------------------------------------------------------------- Make it: the art director (AI) or the local Studio spec */
  const makeEl = $('[data-make]'), makeBtn = $('[data-makeit]');
  /* A42: the medium Thinking Brain at today's sizes (96 px phone, 128 px laptop) over the canvas, its words (the step) and
     the bar; 17 s (5 s before the 22 s limit): "This is taking longer than usual." with Try again (onRetry: one new
     attempt, the same brain) next to "Use the quick design instead", which stays. The brain's own words are the step
     line, so the slow and offline words and Try again come in reading order: words, bar, Try again, the quick design. */
  function thinking(on, step = '', { onRetry = null } = {}) {
    if (!on) { stage.classList.remove('is-making'); $('[data-info]').classList.remove('is-busy'); makeEl.innerHTML = ''; return; }
    makeEl.innerHTML = `<button class="btn btn--quiet btn--sm cr-make__stop" type="button" data-stop>Use the quick design instead</button>`;
    const tb = createThinking({ size: 'medium', px: ui.isDesktop() ? 128 : 96, label: step, announce: 'off', slowAfter: 17, onRetry });
    tb.addEventListener('slow', () => ui.announce(tb.querySelector('.tb__live')?.textContent || TB.slow()));
    makeEl.prepend(tb);
    const words = tb.querySelector('.tb__live');
    words.classList.add('cr-make__step');
    words.insertAdjacentHTML('afterend', '<span class="cr-make__bar" aria-hidden="true"><span></span></span>');
    makeEl.querySelector('[data-stop]').addEventListener('click', () => S.ctl?.abort(), { once: true });
    stage.classList.add('is-making'); $('[data-info]').classList.add('is-busy');
  }
  function setMaking(on) {
    S.making = on;
    makeBtn.setAttribute('aria-busy', on ? 'true' : 'false'); makeBtn.classList.toggle('is-busy', on);
    $('[data-makeit-l]').textContent = on ? 'Designing…' : 'Make it';
    studio.toggleAttribute('aria-busy', on);
  }
  async function make({ prompt = ta.value.trim() || S.prompt, ai = true } = {}) {
    if (S.making || S.asking) return;
    // B43: the call to action is asked once (a real business), never guessed from the industry
    if (!isSample && !biz.blank && biz.stage !== 'exploring' && !S.ctaAsked) {
      const plan = AQ.needed('mkt.post', { profile: getBusinessById(biz.id) || biz, text: String(prompt), ctx: { keys: ['biz.cta'] } });
      S.ctaAsked = true;
      if (plan) {
        plan.will = tr('Then I’ll make your design with that on it.');
        plan.button = tr('Make it');                                   // the card's main button is Create's own
        const form = makeBtn.closest('form'), box = document.createElement('div'); box.className = 'cr-ask'; form.after(box);
        S.asking = true;
        const { answers, form: f } = await AQ.card(box, plan, { signal: ctx.signal });
        S.asking = false;
        if (ctx.signal.aborted) return;
        const res = AQ.save(getBusinessById(biz.id) || biz, answers, plan); AQ.savedToast(biz, res);
        box.remove();
      }
    }
    S.prompt = String(prompt); ui.store.set(promptKey, S.prompt);                 // what they asked for, whole (no limit)
    if (ta.value.trim() !== S.prompt) { ta.value = S.prompt; grow(); }
    setMaking(true);
    if (tabId() !== 'image') selectTab(0);
    showStage();
    const local = localSpec(S.prompt, bizNow(), { aspect: S.aspect });
    let raw = null, why = null;
    const ctl = new AbortController(); S.ctl = ctl;
    const stop = () => ctl.abort(); ctx.signal.addEventListener('abort', stop, { once: true });
    try {
      if (ai && await available().catch(() => false) && !ctl.signal.aborted) {
        // Try again (brief A.3 check 5): this attempt stops and exactly one new one starts, in the same brain
        const tries = retryable(ctl.signal);
        thinking(true, "Conroy's art director is designing it…", { onRetry: tries.retry });
        ui.announce(tr('Conroy is designing it'));
        const ad = artDirectorPrompt(S.prompt, bizNow(), { aspect: S.aspect, kind: 'promo' });
        // the words on a design sell honestly (CHANGES-2026-12-12 §R3.3): no invented reviews, results, discounts or prices
        const system = `${ad.system}\n\n${rulesFor(bizNow(), { only: ['sales', 'honesty'], country: false, income: false })}`;
        raw = await tries.run(signal => ask({ ...ad, system, signal, timeout: 22000 }));
        if (raw == null) why = lastError()?.code || null;
      }
    } catch (e) { why = 'error'; }
    ctx.signal.removeEventListener('abort', stop);
    if (ctx.signal.aborted) return;
    await fontsReady();
    const spec = normSpec(raw, local);
    S.versions.image = (S.design && S.design.source !== 'starter') || S.showSample ? S.versions.image + 1 : S.versions.image;
    const d = newDesign(spec, { template: raw ? spec.layout : templateFor(S.prompt), source: raw ? 'ai' : 'local' });
    thinking(false); setMaking(false);
    showDesign(d);
    ui.haptic([8, 30, 12]);
    const r = await saveDesign(d);
    if (ctx.signal.aborted) return;
    const lead = why === 'cancelled' ? 'Made with the quick Studio design.' : why && why !== 'unavailable' ? "Conroy's art director is busy, so I designed it on this phone." : 'Your design is ready.';
    ui.toast(r ? `${tr(lead)} ${tr('It’s in your Library.')}` : tr(lead), { tone: 'neural', icon: 'sparkle', action: r ? { label: 'Open', onClick: () => ctx.navigate('#library') } : undefined });
  }

  /* ---------------------------------------------------------------- info, actions, suggestions, "What Conroy sends" */
  const keyNow = () => {
    const t = tabId(), dk = S.design ? (S.design.madeId || `s${S.design.seed}`) : 'none';
    if (t === 'image') return S.showSample ? POSTERS[S.poster] : `design:${dk}`;
    if (t === 'video') return isSample ? 'promo-clip' : `motion:${dk}:${S.motion.move}`;
    if (t === '3d') return isSample ? `box3d:${S.finish}` : `box:${dk}:${S.finish}`;
    return `trim:${S.clip?.own ? S.clip.name : 'sample'}:${S.trim[0]}-${S.trim[1]}`;
  };
  const sampleKey = k => isSample && (MEDIA[k] || /^box3d:|^trim:sample/.test(k));
  const isSaved = () => {
    const k = keyNow();
    if (tabId() === 'image' && !S.showSample) return !!S.design?.madeId;
    if (sampleKey(k)) return S.saved.has(k);
    return S.savedMade.has(k);
  };
  function info() {
    const t = tabId(), v = S.versions[t];
    const head = S.design?.spec?.headline || headlineFrom(S.prompt, biz).head;
    const saving = t === 'image' && !S.showSample && !!S.design?.saving;
    const pillFor = () => (isSample ? ['Sample', 'gold'] : isSaved() ? ['Saved', 'success'] : saving ? ['Saving…', ''] : ['Not saved yet', '']);
    if (t === 'image') {
      if (S.showSample) {
        const m = poster(), id = POSTERS[S.poster];
        return { kind: `Image · version ${v}`, title: m.title, meta: `PNG · ${m.w} × ${m.h}${bytesOf(id) ? ' · ' + fmtBytes(bytesOf(id)) : ''}`, tag: 'PNG', pill: pillFor(),
          kv: [['Made', `${madeWhen(id)} (sample)`], ['Size', `${m.w} × ${m.h} px`], ['Best for', m.best], ['Save as', 'PNG, JPG or a 9:16 Story']],
          next: [['Make it in a Studio style', 'make'], [S.poster === 0 ? 'Make a square one' : 'Make a tall one', 'aspect'], ['Turn it into a video', 'tab:1'], ['Schedule it', 'send']] };
      }
      const d = S.design;
      if (!d) return { kind: 'Image', title: 'Getting your first idea ready…', meta: '', tag: 'PNG', pill: pillFor(), kv: [], next: [] };
      const [w, h] = ASPECTS[d.aspect], tn = TPL[d.template]?.name || 'Studio';
      return { kind: d.source === 'starter' ? 'A first idea' : d.version > 1 ? `Image · version ${d.version}` : 'Image', title: d.spec.headline, own: true,
        meta: `PNG · ${w} × ${h} · ${tn}`, tag: 'PNG', pill: pillFor(),
        kv: [['Style', tn], ['Size', `${w} × ${h} px`], ['Made by', d.source === 'ai' ? "Conroy's art director, Studio style" : 'The Studio style, on this phone'],
          ['Saved', d.madeId ? 'In your Library' : 'Not yet'], ['Save as', `PNG, JPG, ${d.aspect === '1:1' ? 'tall' : 'square'} or a 9:16 Story`]],
        next: [['Try another style', 'style'], [d.aspect === '1:1' ? 'Make a tall one' : 'Make a square one', 'aspect'], ['Turn it into a video', 'tab:1'], ['Schedule it', 'send']] };
    }
    if (t === 'video') {
      if (isSample) return { kind: `Video · version ${v}`, title: CLIP.title, meta: `MP4 · ${CLIP.w} × ${CLIP.h} · 9 s${bytesOf('promo-clip') ? ' · ' + fmtBytes(bytesOf('promo-clip')) : ''}`, tag: 'MP4', pill: pillFor(),
        kv: [['Made', `${madeWhen('promo-clip')} (sample)`], ['Length', '9 seconds, no sound'], ['Size', `${CLIP.w} × ${CLIP.h} px`], ['Save as', 'MP4 or a cover JPG']],
        next: [['Trim the clip', 'tab:3'], ['Make it a 3D box', 'tab:2'], ['Schedule it', 'send']] };
      const [w, h] = ASPECTS[S.design?.aspect || S.aspect];
      return { kind: v > 1 ? `Video · version ${v}` : 'Video', title: tr('{title}, in motion', { title: head }), own: true, meta: `${crec ? crec.ext.toUpperCase() : 'PNG'} · ${w} × ${h} · ${MOTION_SECS} s · ${MOVES[S.motion.move]}`,
        tag: crec ? crec.ext.toUpperCase() : 'PNG', pill: pillFor(),
        kv: [['Move', MOVES[S.motion.move]], ['Length', `${MOTION_SECS} seconds, no sound`], ['Size', `${w} × ${h} px`], ['Made by', 'Your design, moving, made on this phone'],
          ['Save as', crec ? `A ${crec.ext.toUpperCase()} video or a cover PNG` : 'A cover PNG']],
        next: [['Try another move', 'again'], ['Make it a 3D box', 'tab:2'], ['Schedule it', 'send']] };
    }
    if (t === '3d') return { kind: v > 1 || isSample ? `3D · version ${v}` : '3D', title: isSample ? 'Silk Press box, 3D' : tr('{title}, 3D box', { title: head }), own: !isSample,
      meta: `glTF model · ${FINISH[S.finish].name} finish · 32 × 40 × 10 cm`, tag: 'ZIP', pill: pillFor(),
      kv: [['Made', isSample ? 'Just now (sample)' : 'Just now'], ['Finish', FINISH[S.finish].name], ['Front', isSample ? 'Your Silk Press promo' : 'Your design'], ['Save as', 'ZIP with the 3D model, or a PNG']],
      next: [[S.finish === 'gold' ? 'Try a midnight finish' : 'Try a gold finish', 'again'], ['Back to the image', 'tab:0'], ['Schedule it', 'send']] };
    if (!S.clip) return { kind: 'Edit clip', title: 'Your own video', meta: 'Pick a clip from your phone to trim it.', tag: '', dl: 'Choose a video', pill: ['Ready when you are', ''],
      kv: [['Works with', 'Videos on this phone (MP4, MOV, WEBM)'], ['Stays', 'On this phone'], ['Save as', rec ? `Your trim (${rec.ext.toUpperCase()}) or the full video` : 'The full video']],
      next: [['Choose a video', 'pick'], ['Back to the image', 'tab:0']] };
    const len = +(S.trim[1] - S.trim[0]).toFixed(1), d0 = DUR();
    const own = S.clip.own;
    return { kind: v > 1 || !own ? `Edit clip · version ${v}` : 'Edit clip', title: own ? tr('{name}, trimmed', { name: S.clip.name }) : 'Silk Press Sunday clip, trimmed', own,
      meta: `${fmtS(len)} of ${fmtS(+d0.toFixed(1))} · ${fmtT(S.trim[0])} to ${fmtT(S.trim[1])}`, tag: rec ? rec.ext.toUpperCase() : own ? (S.clip.ext || 'MP4').toUpperCase() : 'MP4', pill: own ? (isSaved() ? ['Saved', 'success'] : ['Not saved yet', '']) : pillFor(),
      kv: [['Trim', `${fmtT(S.trim[0])} to ${fmtT(S.trim[1])}`], ['Length', `${fmtS(len)} of ${fmtS(+d0.toFixed(1))}`], ['Made', own ? 'Your video, on this phone' : `${madeWhen('promo-clip')} (sample)`],
        ['Save as', rec ? `Your trim (${rec.ext.toUpperCase()}) or the full video` : 'The full video']],
      next: own ? [['Use the best 5 seconds', 'best5'], ['Use another video', 'pick'], ['Back to the image', 'tab:0']] : [['Use the best 5 seconds', 'best5'], ['Watch the full clip', 'tab:1'], ['Schedule it', 'send']] };
  }
  const SENDS_H = { image: 'What Conroy sends to the image model', video: 'What Conroy sends to the video model', '3d': 'What Conroy sends to the 3D model maker', clip: 'What Conroy sends to the clip editor' };
  function promptInfo(t = tabId()) {
    const B = bizNow(), head = S.design?.spec?.headline || headlineFrom(S.prompt, B).head;
    const said = String(S.prompt || '').replace(/[\s.!?…]+$/u, '') || head; // house-style adds the full stop
    if (t === 'video') return { ...videoPrompt(said, B, { aspect: '9:16', seconds: 8 }),
      note: isSample ? 'The clip here is a sample. When a video model is connected, this is the prompt it gets.' : 'The video here is your design in motion, made on this phone. When a video model is connected, this is the prompt it gets.' };
    if (t === '3d') return { ...model3DPrompt(`A gift box for "${head}", with the design printed on the front`, B), note: 'The box here is drawn on this phone. When a 3D model maker is connected, this is the prompt it gets.' };
    if (t === 'clip') { const len = Math.max(1, Math.round(S.trim[1] - S.trim[0])); return { ...clipPrompt(`Cut my clip to its best ${len} seconds for "${head}"`, B, { seconds: len, aspect: '4:5' }), note: 'Your trim is cut on this phone. When a clip editor is connected, this is what it is asked to do.' }; }
    const ip = imagePrompt(said, B, { aspect: S.aspect, purpose: 'promo' });
    if (S.design?.source === 'ai' && S.design.spec.imagePrompt) {   // the art director's picture, wrapped in the Studio style like everything else
      const ad = imagePrompt(String(S.design.spec.imagePrompt).replace(/[\s.!?…]+$/u, ''), B, { aspect: S.aspect, purpose: 'promo' });
      return { ...ad, note: "Written for this design by Conroy's art director, then wrapped in the Studio style. The words on the design are set by the Studio, so the picture stays clean." };
    }
    return { ...ip, note: 'Built from your words, your business and the Studio style. The words on the design are set by the Studio, so the picture stays clean.' };
  }
  function renderInfo() {
    const I = info();
    $('[data-i-kind]').textContent = I.kind;
    const tt = $('[data-i-title]'); tt.textContent = I.title; if (I.own) tt.setAttribute('translate', 'no'); else tt.removeAttribute('translate');
    $('[data-i-meta]').textContent = I.meta;
    const pl = $('[data-i-pill]'); pl.textContent = I.pill[0]; pl.className = `pill pill--caps${I.pill[1] ? ` pill--${I.pill[1]}` : ''}`;
    const dl = $('[data-dl]'), tag = $('[data-dl-tag]');
    $('[data-dl-l]').textContent = I.dl || 'Download'; tag.textContent = I.tag; tag.hidden = !I.tag;
    dl.setAttribute('aria-label', I.dl ? I.dl : tr('Download {title}, {format}', { title: I.title, format: I.tag }));
    dl.querySelector('svg').outerHTML = icon(I.dl ? 'video' : 'download');
    $('[data-kv]').innerHTML = I.kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    $('[data-next]').innerHTML = I.next.map(([l, go]) => `<button class="chip chip--neural" type="button" data-go="${go}">${icon(go === 'send' ? 'calendar' : go.startsWith('tab') ? 'arrow-right' : go === 'pick' ? 'video' : 'sparkle')}${esc(l)}</button>`).join('');
    const on = isSaved(), sv = $('[data-save]');
    sv.setAttribute('aria-pressed', on); if (!sv.hasAttribute('aria-busy')) $('[data-save-l]').textContent = on ? 'Saved' : 'Save';
    sv.disabled = tabId() === 'clip' && !S.clip;
    const t = tabId(), P = promptInfo(t);
    $('[data-sends-h]').textContent = SENDS_H[t];
    $('[data-sends]').textContent = P.prompt;
  }
  function renderMine() {
    const host = $('[data-mine]'), L = storedDesigns().slice(0, 10);
    if (!L.length) { host.hidden = true; return; }
    host.hidden = false;
    const recs = new Map(listMade(biz.id).map(r => [r.id, r]));
    $('[data-mine-list]').innerHTML = L.map(d => {
      const r = recs.get(d.madeId), on = S.design?.madeId === d.madeId && !S.showSample, [w, h] = ASPECTS[d.aspect] || ASPECTS['4:5'];
      return `<li><button class="cr-mine__it${on ? ' is-on' : ''}" type="button" data-mine-id="${esc(d.madeId)}" aria-pressed="${on}" aria-label="${esc(tr('Show {title}', { title: d.spec.headline }))}" style="--ar:${w}/${h}">${r?.thumb ? `<img src="${esc(r.thumb)}" alt="" width="96" height="${Math.round(96 * h / w)}" loading="lazy">` : `<span class="cr-mine__ph">${icon('image')}</span>`}</button></li>`;
    }).join('');
  }
  $('[data-mine-list]').addEventListener('click', e => {
    const b = e.target.closest('[data-mine-id]'); if (!b) return;
    const d0 = storedDesigns().find(x => x.madeId === b.dataset.mineId); if (!d0) return;
    const d = { spec: d0.spec, template: d0.template, aspect: d0.aspect, brand: d0.brand, seed: d0.seed, version: d0.version || 1, source: d0.source || 'local', prompt: d0.prompt, madeId: d0.madeId };
    S.brand = d.brand; cw.setValue?.(d.brand, { silent: true });
    S.aspect = d.aspect; syncShape();
    if (d0.prompt) { S.prompt = d0.prompt; ta.value = d0.prompt; grow(); }
    if (tabId() !== 'image') selectTab(0);
    fontsReady().then(() => { if (!ctx.signal.aborted) { showDesign(d); showStage(); } });
  }, sig);

  /* ---------------------------------------------------------------- the animation loop (one rAF, only the live tab) */
  let raf = 0, onScreen = true;
  const frames = {};
  const loop = t => { raf = 0; if (!onScreen || document.hidden) return; const f = frames[tabId()]; if (f && f(t)) raf = requestAnimationFrame(loop); };
  const kick = () => { if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(loop); };
  ctx.onCleanup(() => cancelAnimationFrame(raf));

  /* ---------------------------------------------------------------- IMAGE: tilt + parallax */
  const T = { x: 0, y: 0, tx: 0, ty: 0 };
  frames.image = t => {
    if (reduce) return false;
    if (!fine) { T.tx = Math.sin(t / 2700) * .5; T.ty = Math.sin(t / 3500 + 1.3) * .45; }
    T.x += (T.tx - T.x) * .085; T.y += (T.ty - T.y) * .085;
    art.style.setProperty('--px', T.x.toFixed(3)); art.style.setProperty('--py', T.y.toFixed(3));
    return !fine || Math.abs(T.tx - T.x) + Math.abs(T.ty - T.y) > .002;
  };
  if (fine && !reduce) {
    stage.addEventListener('pointermove', e => {
      if (tabId() !== 'image' || S.making) return;
      const r = art.getBoundingClientRect();
      T.tx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * .75), -1, 1);
      T.ty = clamp((e.clientY - (r.top + r.height / 2)) / (r.height * .75), -1, 1);
      kick();
    }, sig);
    stage.addEventListener('pointerleave', () => { T.tx = 0; T.ty = 0; kick(); }, sig);
  }
  function showPoster() {
    const m = poster();
    S.showSample = true; cv.hidden = true; artImg.hidden = false; art.classList.remove('is-loading');
    artImg.srcset = `${m.thumb} 480w, ${m.w960} 960w`; artImg.src = m.w960; artImg.width = 960; artImg.height = Math.round(960 * m.h / m.w);
    artImg.alt = `${m.title} poster for Tasha's Beauty Salon, sample`;
    $('[data-art-glow]').src = m.thumb;
    art.style.setProperty('--ar', `${m.w}/${m.h}`); art.dataset.shape = m.w === m.h ? 'square' : 'tall';
    $('[data-art-fmt]').textContent = `PNG · ${m.ratio}`; $('[data-art-tag]').textContent = 'Sample';
  }

  /* ---------------------------------------------------------------- VIDEO: the sample clip, or your design in motion */
  const vv = $('[data-vid]'), mc = $('[data-motion]'), vPlay = $('[data-vid-play]'), vBar = $('[data-vid-bar]'), vTime = $('[data-vid-time]');
  const syncPlayBtn = (btn, playing, what) => { btn.classList.toggle('is-playing', playing); btn.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${what}`); };
  if (isSample) {
    const loadSrc = () => { if (!vv.getAttribute('src')) { vv.preload = 'auto'; vv.src = CLIP.file.url; } };
    frames.video = () => {
      const d = vv.duration || SECS, t = vv.currentTime || 0;
      vBar.style.transform = `scaleX(${(t / d).toFixed(4)})`;
      vTime.textContent = `0:${String(Math.floor(t)).padStart(2, '0')} / 0:${String(Math.round(d)).padStart(2, '0')}`;
      return !vv.paused;
    };
    ['play', 'pause'].forEach(ev => vv.addEventListener(ev, () => { syncPlayBtn(vPlay, !vv.paused, 'the clip'); kick(); }, sig));
    vv.addEventListener('seeked', () => frames.video(), sig);
    const toggleVideo = () => { loadSrc(); if (vv.paused) vv.play().catch(() => {}); else vv.pause(); };
    vPlay.addEventListener('click', toggleVideo, sig);
    vv.addEventListener('click', toggleVideo, sig);
    S.videoStart = () => { loadSrc(); if (!reduce && onScreen) vv.play().catch(() => {}); };
    S.videoStop = () => vv.pause();
    S.videoAgain = () => { try { vv.currentTime = 0; } catch (e) {} if (!reduce) vv.play().catch(() => {}); return 'Fresh take of the sample clip.'; };
  } else {
    const M = S.motion, mg = mc.getContext('2d');
    S.drawMotionFrame = (cover = false) => {
      if (!S.design || cv.hidden) return;
      const W = 540, H = Math.round(540 * cv.height / cv.width);
      if (mc.width !== W || mc.height !== H) { mc.width = W; mc.height = H; }
      $('[data-vidwrap]').dataset.shape = W === H ? 'square' : 'tall';
      drawMotion(mg, W, H, cv, cover ? .0 : M.t, M.move);
      vBar.style.transform = `scaleX(${(M.t / MOTION_SECS).toFixed(4)})`;
      vTime.textContent = `0:0${Math.min(MOTION_SECS, Math.floor(M.t))} / 0:0${MOTION_SECS}`;
    };
    frames.video = now => {
      if (!M.playing) return false;
      M.t += M.last ? Math.min(.1, (now - M.last) / 1000) : 0; M.last = now;
      if (M.t >= MOTION_SECS) M.t = 0;
      S.drawMotionFrame();
      return true;
    };
    const setPlaying = on => { M.playing = on; M.last = 0; syncPlayBtn(vPlay, on, 'your design in motion'); if (on) kick(); };
    vPlay.addEventListener('click', () => setPlaying(!M.playing), sig);
    mc.addEventListener('click', () => setPlaying(!M.playing), sig);
    S.videoStart = () => { S.drawMotionFrame(); if (!reduce && onScreen) setPlaying(true); };
    S.videoStop = () => setPlaying(false);
    S.videoAgain = () => { M.move = (M.move + 1) % MOVES.length; M.t = 0; S.drawMotionFrame(); if (!reduce) setPlaying(true); return `${MOVES[M.move]}.`; };
  }
  function drawMotionFrame(cover) { S.drawMotionFrame?.(cover); }

  /* ---------------------------------------------------------------- 3D: the turntable */
  const box = $('[data-3d]'), spin = $('[data-3d-spin]'), scene = $('[data-3d-scene]');
  const faceEls = [...root.querySelectorAll('[data-face]')];
  const B = { a: -32, v: 0, paused: false, drag: null, last: 0 };
  const paintBox = () => {
    spin.style.transform = `rotateY(${B.a.toFixed(2)}deg)`;
    faceEls.forEach(f => {
      const ang = (Number(f.dataset.face) + B.a - 4) * Math.PI / 180, lit = Math.max(0, Math.cos(ang));
      f.style.setProperty('--sh', (0.5 * (1 - lit)).toFixed(3));
    });
    box.style.setProperty('--gloss', (((B.a % 360) + 360) % 360 / 360).toFixed(3));
  };
  function paint3D() {
    if (isSample || !S.design || !dirty3d) return;
    dirty3d = false;
    try {
      $('[data-3d-front]').src = renderFor(S.design, '4:5', 480).toDataURL('image/jpeg', .86);
      $('[data-3d-back]').src = renderFor(S.design, '1:1', 480).toDataURL('image/jpeg', .86);
      $('[data-3d-l]').textContent = S.design.spec.headline;
    } catch (e) { dirty3d = true; }
  }
  frames['3d'] = t => {
    const dt = B.last ? Math.min(50, t - B.last) : 16; B.last = t;
    if (!B.drag) {
      if (Math.abs(B.v) > .02) { B.a += B.v; B.v *= .93; }
      else if (!B.paused && !reduce) B.a += dt * .024;
    }
    paintBox();
    return !!B.drag || Math.abs(B.v) > .02 || (!B.paused && !reduce);
  };
  scene.addEventListener('pointerdown', e => {
    if (S.making) return;
    B.drag = { x: e.clientX, a0: B.a, lx: e.clientX }; B.v = 0; scene.setPointerCapture?.(e.pointerId); box.classList.add('is-dragging'); B.last = 0; kick();
  }, sig);
  scene.addEventListener('pointermove', e => {
    if (!B.drag) return;
    B.a = B.drag.a0 + (e.clientX - B.drag.x) * .5; B.v = (e.clientX - B.drag.lx) * .5; B.drag.lx = e.clientX;
    if (reduce) paintBox();
  }, sig);
  const endDrag = () => { if (!B.drag) return; B.drag = null; box.classList.remove('is-dragging'); if (reduce) { B.v = 0; paintBox(); } kick(); };
  scene.addEventListener('pointerup', endDrag, sig); scene.addEventListener('pointercancel', endDrag, sig);
  root.querySelectorAll('[data-3d-turn]').forEach(b => b.addEventListener('click', () => {
    const d = Number(b.dataset['3dTurn']);
    if (reduce) { B.a += d * 45; paintBox(); } else { B.v = d * 3.2; B.last = 0; kick(); }
  }, sig));
  const pauseBtn = $('[data-3d-pause]');
  pauseBtn.addEventListener('click', () => {
    B.paused = !B.paused; pauseBtn.setAttribute('aria-pressed', B.paused); pauseBtn.setAttribute('aria-label', B.paused ? 'Start turning' : 'Pause turning');
    pauseBtn.classList.toggle('is-playing', !B.paused); B.last = 0; kick();
  }, sig);
  pauseBtn.classList.toggle('is-playing', !reduce);
  if (reduce) { B.paused = true; pauseBtn.setAttribute('aria-pressed', 'true'); pauseBtn.setAttribute('aria-label', 'Start turning'); }
  paintBox();
  const setFinish = f => { S.finish = f; box.dataset.finish = f; $('[data-3d-fin]').textContent = FINISH[f].name; };

  /* ---------------------------------------------------------------- EDIT CLIP: timeline + trim handles (sample clip or your own) */
  const editEl = $('[data-edit]'), ev = $('[data-ev]'), evPlay = $('[data-ev-play]'), evTc = $('[data-ev-tc]'), tl = $('[data-tl]'), track = $('[data-tl-track]');
  const fileIn = $('[data-clip-file]');
  const loadClip = () => { if (S.clip && ev.getAttribute('src') !== S.clip.url) { ev.preload = 'auto'; ev.src = S.clip.url; } };
  function buildRuler() {
    const d = DUR(), step = d <= 12 ? 1 : d <= 30 ? 2 : d <= 90 ? 10 : 30, every = d <= 12 ? 3 : d <= 30 ? 3 : 1;
    const n = Math.floor(d / step);
    $('[data-ruler]').innerHTML = Array.from({ length: n + 1 }, (_, i) => `<span style="--x:${(i * step / d).toFixed(4)}">${i % every === 0 ? (i * step < 60 ? `${i * step}s` : fmtT(i * step).replace(/\.0$/, '')) : ''}</span>`).join('');
  }
  frames.clip = () => {
    const t = ev.currentTime || 0;
    if (!S.recording && !ev.paused && t >= S.trim[1] - .02) { ev.currentTime = S.trim[0]; }
    tl.style.setProperty('--t', (clamp(t, 0, DUR()) / DUR()).toFixed(4));
    evTc.textContent = fmtT(t);
    return !ev.paused;
  };
  ['play', 'pause'].forEach(e => ev.addEventListener(e, () => { syncPlayBtn(evPlay, !ev.paused, 'your trim'); kick(); }, sig));
  ev.addEventListener('seeked', () => frames.clip(), sig);
  evPlay.addEventListener('click', () => {
    if (S.recording || !S.clip) return;
    loadClip();
    if (ev.paused) { if (ev.currentTime < S.trim[0] || ev.currentTime >= S.trim[1] - .05) ev.currentTime = S.trim[0]; ev.play().catch(() => {}); } else ev.pause();
  }, sig);
  const seekPreview = t => { loadClip(); try { if (ev.readyState >= 1) ev.currentTime = clamp(t, 0, DUR() - .05); } catch (e) {} tl.style.setProperty('--t', t / DUR()); evTc.textContent = fmtT(t); };
  function renderTrim() {
    const [a, b] = S.trim, d = DUR();
    tl.style.setProperty('--in', a / d); tl.style.setProperty('--out', b / d);
    root.querySelectorAll('.cr-tl__h').forEach((h, i) => {
      const v = S.trim[i]; h.setAttribute('aria-valuenow', v.toFixed(1)); h.setAttribute('aria-valuetext', `${fmtT(v)}, ${v.toFixed(1)} seconds`);
      h.setAttribute('aria-valuemin', i ? (a + MIN_TRIM).toFixed(1) : '0'); h.setAttribute('aria-valuemax', i ? d.toFixed(1) : (b - MIN_TRIM).toFixed(1));
    });
    $('[data-ev-sum]').innerHTML = `<strong>${esc(fmtS(+(b - a).toFixed(1)))}</strong><span> · ${fmtT(a)} to ${fmtT(b)}</span>`;
    if (tabId() === 'clip') renderInfo();
  }
  const setTrim = (i, v) => {
    const r = Math.round(v * 10) / 10, d = DUR();
    if (i === 0) S.trim[0] = clamp(r, 0, S.trim[1] - MIN_TRIM); else S.trim[1] = clamp(r, S.trim[0] + MIN_TRIM, d);
    renderTrim();
  };
  const tAt = x => { const r = track.getBoundingClientRect(); return clamp((x - r.left) / r.width, 0, 1) * DUR(); };
  root.querySelectorAll('.cr-tl__h').forEach(h => {
    const i = Number(h.dataset.h);
    h.addEventListener('pointerdown', e => {
      if (S.making || S.recording || !S.clip) return;
      e.preventDefault(); e.stopPropagation(); h.setPointerCapture?.(e.pointerId); tl.classList.add('is-dragging'); ev.pause();
      const move = m => { setTrim(i, tAt(m.clientX)); seekPreview(S.trim[i]); };
      const up = () => { tl.classList.remove('is-dragging'); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); };
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    }, sig);
    h.addEventListener('keydown', e => {
      if (S.recording || !S.clip) return;
      const step = { ArrowLeft: -.1, ArrowDown: -.1, ArrowRight: .1, ArrowUp: .1, PageDown: -1, PageUp: 1 }[e.key];
      let v = null;
      if (step != null) v = S.trim[i] + (e.shiftKey ? step * 10 : step);
      else if (e.key === 'Home') v = i ? S.trim[0] + MIN_TRIM : 0;
      else if (e.key === 'End') v = i ? DUR() : S.trim[1] - MIN_TRIM;
      if (v == null) return;
      e.preventDefault(); setTrim(i, v); seekPreview(S.trim[i]);
    }, sig);
  });
  track.addEventListener('pointerdown', e => {
    if (e.target.closest('.cr-tl__h') || S.recording || !S.clip) return;
    const t = clamp(tAt(e.clientX), S.trim[0], S.trim[1] - .05); seekPreview(t);
  }, sig);
  $('[data-ev-reset]').addEventListener('click', () => { if (!S.clip) return; glideTrim([0, DUR()]); ui.announce(tr('Trim reset to the whole clip')); }, sig);
  function glideTrim([a, b]) {
    if (!reduce) { tl.classList.add('is-gliding'); setTimeout(() => tl.classList.remove('is-gliding'), 750); }
    S.trim = [a, b]; renderTrim(); seekPreview(a);
  }
  let stripFor = null;
  async function buildStrip() {
    if (!S.clip || stripFor === S.clip.url) return;
    const url = stripFor = S.clip.url, d = DUR();
    const cells = [...root.querySelectorAll('.cr-tl__strip canvas')];
    cells.forEach(c => c.classList.remove('is-ready'));
    const paint = (cvs, img) => { const g = cvs.getContext('2d'); drawCover(g, img, cvs.width, cvs.height); cvs.classList.add('is-ready'); };
    try {
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      await once(v, 'loadeddata', 8000);
      for (let i = 0; i < cells.length; i++) {
        if (ctx.signal.aborted || stripFor !== url) return;
        v.currentTime = Math.min(d - .05, (i + .5) * d / cells.length); await once(v, 'seeked', 4000);
        paint(cells[i], v);
      }
      v.removeAttribute('src'); v.load();
    } catch (e) {
      if (S.clip?.own) return;
      try { const [a, b] = await Promise.all([loadImg(MEDIA['promo-silk-press'].thumb), loadImg(MEDIA['promo-silk-press-square'].thumb)]); cells.forEach((c, i) => paint(c, i < cells.length / 2 ? a : b)); } catch (e2) { /* the strip stays as a shimmer */ }
    }
  }
  const pickVideo = () => { try { fileIn.value = ''; } catch (e) {} fileIn.click(); };
  root.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', pickVideo, sig));
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files && fileIn.files[0]; if (!f) return;
    if (!/^video\//.test(f.type) && !/\.(mp4|mov|m4v|webm|ogv)$/i.test(f.name)) { ui.toast('That file is not a video. Pick a video from your phone.', { tone: 'warn', icon: 'alert' }); return; }
    const url = URL.createObjectURL(f); objectURLs.add(url);
    let dur = 0;
    try { const p = document.createElement('video'); p.muted = true; p.preload = 'metadata'; p.src = url; await once(p, 'loadedmetadata', 8000); dur = p.duration; p.removeAttribute('src'); p.load(); } catch (e) {}
    if (!isFinite(dur) || dur < 1.2) { ui.toast("Couldn't open that video. Try another one.", { tone: 'warn', icon: 'alert' }); URL.revokeObjectURL(url); objectURLs.delete(url); return; }
    ev.pause(); ev.removeAttribute('src');
    const ext = (f.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'mp4';
    S.clip = { url, dur: Math.round(dur * 10) / 10, own: true, name: f.name.slice(0, 80), file: f, ext, mime: f.type || 'video/mp4' };
    S.trim = [0, Math.min(S.clip.dur, 15)];
    editEl.classList.remove('is-empty'); $('[data-ev-tag]').textContent = 'Your video';
    ev.removeAttribute('poster');
    buildRuler(); renderTrim(); loadClip(); buildStrip();
    if (ev.readyState >= 1) seekPreview(0); else ev.addEventListener('loadedmetadata', () => seekPreview(0), { once: true });
    if (tabId() !== 'clip') selectTab(3); else renderInfo();
    ui.toast('Your video is in. Drag the handles to keep the best part.', { tone: 'success', icon: 'check' });
  }, sig);

  /* ---------------------------------------------------------------- tabs: ARIA (shared wireTabs) + crossfade + accent */
  const leaveTimers = new Map();
  function activate(i) {
    const t = TABS[i].id;
    panels.forEach((p, j) => p.classList.toggle('is-current', j === i));
    studio.style.setProperty('--cr-i', i); studio.dataset.tab = t;
    if (t === 'video') S.videoStart?.();
    if (t === 'clip' && S.clip) { loadClip(); buildStrip(); if (ev.readyState >= 1) seekPreview(S.trim[0]); else ev.addEventListener('loadedmetadata', () => seekPreview(S.trim[0]), { once: true }); }
    if (t === '3d') { B.last = 0; paint3D(); }
    kick();
  }
  function deactivate(i) {
    const t = TABS[i].id;
    if (t === 'video') S.videoStop?.();
    if (t === 'clip' && !S.recording) ev.pause();
  }
  const selectTab = ui.wireTabs(tablist, {
    onChange(tab, panel, i) {
      const prev = S.tab;
      if (prev === i) return;
      S.tab = i;
      const old = panels[prev];
      if (old && !reduce) {
        clearTimeout(leaveTimers.get(old));
        old.hidden = false; old.inert = true; old.setAttribute('aria-hidden', 'true'); old.classList.add('is-leaving');
        leaveTimers.set(old, setTimeout(() => { if (panels[S.tab] !== old) old.hidden = true; old.inert = false; old.removeAttribute('aria-hidden'); old.classList.remove('is-leaving'); }, 320));
      }
      clearTimeout(leaveTimers.get(panel)); panel.inert = false; panel.removeAttribute('aria-hidden'); panel.classList.remove('is-leaving');
      deactivate(prev); activate(i); renderInfo();
    },
  });
  ctx.onCleanup(() => leaveTimers.forEach(t => clearTimeout(t)));

  /* ---------------------------------------------------------------- Make another: an instant new version (no fake waiting) */
  const sweep = () => {
    if (reduce) return;
    stage.classList.remove('is-revealing'); void stage.offsetWidth; stage.classList.add('is-revealing');
    clearTimeout(sweep.t); sweep.t = setTimeout(() => stage.classList.remove('is-revealing'), 900);
  };
  ctx.onCleanup(() => clearTimeout(sweep.t));
  /** Bring the stage into view (phones: the composer sits above it). Never waited on. */
  function showStage() {
    const r = stage.getBoundingClientRect(), top = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 76);
    if (r.top >= top - 4 && r.bottom <= innerHeight - 8) return;
    const y = window.scrollY + r.top - Math.max(top, (innerHeight - r.height) / 2);
    window.scrollTo({ top: Math.max(0, y), behavior: reduce ? 'auto' : 'smooth' });
  }
  function makeAnother() {
    if (S.making || S.recording) return;
    const t = tabId();
    let what = '';
    if (t === 'image') {
      if (S.showSample || !S.design) { make(); return; }
      const old = S.design, i = ORDER.indexOf(old.template);
      S.versions.image++;
      const d = { ...old, template: ORDER[(i + 1) % ORDER.length], seed: old.seed + 7, version: S.versions.image, madeId: null, source: old.source === 'starter' ? 'local' : old.source };
      showDesign(d); showStage();
      saveDesign(d).then(r => { if (!ctx.signal.aborted) ui.toast(r ? `${tr('New style: {name}.', { name: tr(TPL[d.template].name) })} ${tr('It’s in your Library.')}` : tr('New style: {name}.', { name: tr(TPL[d.template].name) }), { tone: 'neural', icon: 'sparkle' }); });
      ui.haptic([8, 30, 12]);
      return;
    }
    S.versions[t]++;
    if (t === 'video') what = S.videoAgain?.() || '';
    else if (t === '3d') { setFinish(S.finish === 'gold' ? 'midnight' : 'gold'); what = `${FINISH[S.finish].name} finish.`; }
    else if (!S.clip) { pickVideo(); S.versions[t]--; return; }
    else if (S.clip.own) {
      const d = DUR(), len = Math.min(d, Math.max(MIN_TRIM, Math.min(8, d / 2))), starts = [0, (d - len) / 2, d - len];
      S.trimN = (S.trimN + 1) % 3; const a = Math.round(starts[S.trimN] * 10) / 10; glideTrim([a, Math.round((a + len) * 10) / 10]); what = `New trim: ${fmtT(S.trim[0])} to ${fmtT(S.trim[1])}.`;
    } else { S.trimN = (S.trimN + 1) % TRIMS.length; glideTrim([...TRIMS[S.trimN]]); what = `New trim: ${fmtT(S.trim[0])} to ${fmtT(S.trim[1])}.`; }
    renderInfo(); sweep(); showStage();
    ui.toast(`${tr('New version ready.')} ${what}`, { tone: 'neural', icon: 'sparkle' });
    ui.haptic([8, 30, 12]);
  }
  $('[data-again]').addEventListener('click', makeAnother, sig);

  /* ---------------------------------------------------------------- real files for the current tab */
  const fileBase = () => slug(`${biz.blank ? 'my' : biz.name} ${S.design?.spec?.headline || 'design'}`).slice(0, 60);
  async function recordMotion() {
    if (!crec || !S.design) throw new Error('No recorder');
    await fontsReady();
    const src = renderFor(S.design), W = src.width, H = src.height, c = mkCanvas(W, H), g = c.getContext('2d'), move = S.motion.move;
    drawMotion(g, W, H, src, 0, move);
    const stream = c.captureStream(30);
    const r = new MediaRecorder(stream, { mimeType: crec.mime, videoBitsPerSecond: 8_000_000 });
    const parts = []; r.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    const stopped = new Promise(res => { r.onstop = res; });
    // A44: the phone is recording, Conroy is not working: the calm idle emblem over the stage with the words (read once,
    // the count is not read) and a real progress bar
    const recEl = document.createElement('div');
    recEl.className = 'cr-rec';
    recEl.append(idleWait({ label: TB.recording(MOTION_SECS) }));
    recEl.insertAdjacentHTML('beforeend', '<span class="cr-rec__bar" aria-hidden="true"><i></i></span>');
    stage.append(recEl);
    r.start(250);
    const t0 = performance.now();
    try {
      await new Promise(res => {
        const tick = () => { const t = (performance.now() - t0) / 1000; drawMotion(g, W, H, src, Math.min(t, MOTION_SECS), move); recEl.style.setProperty('--p', Math.min(1, t / MOTION_SECS).toFixed(3)); if (t >= MOTION_SECS || ctx.signal.aborted) res(); else setTimeout(tick, 1000 / 30); };
        tick();
      });
      r.stop(); await stopped; stream.getTracks().forEach(tk => tk.stop());
    } finally { recEl.remove(); }
    return new Blob(parts, { type: crec.base });
  }
  async function recordTrim([a, b]) {
    if (!rec || !S.clip) throw new Error('No recorder');
    S.recording = true; tl.classList.add('is-recording');
    loadClip();
    try {
      if (ev.readyState < 2) await once(ev, 'loadeddata', 8000);
      ev.pause(); ev.currentTime = a; await once(ev, 'seeked', 4000);
      const stream = (ev.captureStream || ev.mozCaptureStream).call(ev);
      const r = new MediaRecorder(stream, { mimeType: rec.mime, videoBitsPerSecond: 6_000_000 });
      const parts = []; r.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
      const stopped = new Promise(res => { r.onstop = res; });
      r.start(200);
      await ev.play();
      await new Promise(res => {
        const end = Date.now() + (b - a + 4) * 1000;
        const tick = () => { tl.style.setProperty('--t', (ev.currentTime / DUR()).toFixed(4)); evTc.textContent = fmtT(ev.currentTime); if (ev.currentTime >= b - .03 || ev.ended || Date.now() > end || ctx.signal.aborted) res(); else requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      });
      r.stop(); ev.pause(); await stopped;
      stream.getTracks().forEach(tk => tk.stop());
      return new Blob(parts, { type: rec.base });
    } finally { S.recording = false; tl.classList.remove('is-recording'); }
  }
  const box3DOpts = () => isSample ? {} : {
    front: renderFor(S.design, '4:5'), back: renderFor(S.design, '1:1'), base: slug(`${biz.name} box`).slice(0, 40) || 'my-box',
    title: `${S.design.spec.headline} box`, owner: biz.name, sample: false, sideText: upper(biz.name), caption: upper(`${S.design.spec.headline} · 3D`),
  };
  /** The Download sheet for what is on the stage, with REAL files. */
  async function openDownload() {
    const t = tabId();
    if (t === 'image') {
      if (S.showSample) {
        const m = poster(), base = slug(m.title);
        return ui.openDownloadSheet({
          title: m.title, subtitle: `Sample · made ${madeWhen(POSTERS[S.poster]).toLowerCase()}`, thumb: { src: m.thumb, alt: '' },
          formats: [
            { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', url: m.file.url, filename: `${base}.png` },
            { id: 'jpg', label: 'JPG', ext: 'jpg', mime: 'image/jpeg', sizeHint: 'made on this device', make: () => posterJPG(m), filename: `${base}.jpg` },
            { id: 'story', label: 'Story 9:16', ext: 'png', mime: 'image/png', sizeHint: '1080 × 1920, made on this device', make: () => storyPNG(m), filename: `${base}-story.png` },
          ], defaultFormat: 'png',
        });
      }
      const d = S.design; if (!d) return null;
      if (!d.madeId) saveDesign(d, { quiet: true });
      await fontsReady();
      const base = fileBase(), other = d.aspect === '1:1' ? '4:5' : '1:1';
      const [w, h] = ASPECTS[d.aspect];
      return ui.openDownloadSheet({
        title: d.spec.headline, subtitle: `${isSample ? 'Sample · ' : ''}${TPL[d.template].name} · made on this device`, thumb: { src: smallURL(cv, 240), alt: '' },
        formats: [
          { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', sizeHint: `${w} × ${h}`, make: () => canvasToBlob(renderFor(d), 'image/png'), filename: `${base}.png` },
          { id: 'jpg', label: 'JPG', ext: 'jpg', mime: 'image/jpeg', sizeHint: `${w} × ${h}`, make: () => canvasToBlob(renderFor(d), 'image/jpeg', .92), filename: `${base}.jpg` },
          { id: 'other', label: other === '1:1' ? 'Square 1:1' : 'Tall 4:5', ext: 'png', mime: 'image/png', sizeHint: other === '1:1' ? '1080 × 1080' : '1080 × 1350', make: () => canvasToBlob(renderFor(d, other), 'image/png'), filename: `${base}-${other === '1:1' ? 'square' : 'tall'}.png` },
          { id: 'story', label: 'Story 9:16', ext: 'png', mime: 'image/png', sizeHint: '1080 × 1920', make: () => canvasToBlob(renderFor(d, '9:16'), 'image/png'), filename: `${base}-story.png` },
        ], defaultFormat: 'png',
      });
    }
    if (t === 'video') {
      if (isSample) return ui.openDownloadSheet({
        title: CLIP.title, subtitle: `Sample · 9 seconds · made ${madeWhen('promo-clip').toLowerCase()}`, thumb: { src: CLIP.poster, alt: '' },
        formats: [
          { id: 'mp4', label: 'MP4', ext: 'mp4', mime: 'video/mp4', url: CLIP.file.url, filename: 'silk-press-sunday-clip.mp4' },
          { id: 'cover', label: 'Cover JPG', ext: 'jpg', mime: 'image/jpeg', url: CLIP.poster, filename: 'silk-press-sunday-clip-cover.jpg' },
        ], defaultFormat: 'mp4',
      });
      const d = S.design; if (!d) return null;
      const base = fileBase(), formats = [];
      if (crec) formats.push({ id: 'video', label: `Video · ${crec.ext.toUpperCase()}`, ext: crec.ext, mime: crec.base, sizeHint: `${MOTION_SECS} seconds, made on this device`,
        make: async () => { const b = await recordMotion(); keepMade('video', b, { title: tr('{title}, in motion', { title: d.spec.headline }), ext: crec.ext, mime: crec.base }); return b; }, filename: `${base}-motion.${crec.ext}` });
      formats.push({ id: 'cover', label: 'Cover PNG', ext: 'png', mime: 'image/png', make: () => canvasToBlob(renderFor(d), 'image/png'), filename: `${base}-cover.png` });
      return ui.openDownloadSheet({
        title: tr('{title}, in motion', { title: d.spec.headline }), subtitle: `${MOVES[S.motion.move]} · ${MOTION_SECS} seconds`, thumb: { src: smallURL(cv, 240), alt: '' }, formats, defaultFormat: formats[0].id,
        note: crec ? `Your video is made on this device while it plays, so it takes about ${MOTION_SECS} seconds.` : "This browser can't make videos yet, so this saves the cover picture.",
      });
    }
    if (t === '3d') {
      let thumb = { icon: 'cube' };
      const fin = S.finish, o = box3DOpts();
      try { thumb = { src: (await renderBoxPreview({ finish: fin, width: 240, ...o })).toDataURL('image/jpeg', .85), alt: '' }; } catch (e) {}
      const base = isSample ? 'silk-press-box-3d' : `${o.base}-3d`;
      return ui.openDownloadSheet({
        title: isSample ? 'Silk Press box, 3D' : tr('{title}, 3D box', { title: S.design.spec.headline }), subtitle: `${isSample ? 'Sample · ' : ''}${FINISH[fin].name} finish`, thumb,
        formats: [
          { id: 'zip', label: '3D model · ZIP', ext: 'zip', mime: 'application/zip', sizeHint: 'glTF + textures + preview', make: () => box3DZip(fin, o), filename: `${base}-${fin}.zip` },
          { id: 'png', label: 'Preview PNG', ext: 'png', mime: 'image/png', sizeHint: '1080 × 1350', make: async () => canvasToBlob(await renderBoxPreview({ finish: fin, ...o }), 'image/png'), filename: `${base}-${fin}.png` },
        ], defaultFormat: 'zip', note: 'The model is glTF 2.0, so it opens in most 3D apps. The ZIP also holds a picture of the box.',
      });
    }
    if (!S.clip) { pickVideo(); return null; }
    const [a, b] = S.trim, len = +(b - a).toFixed(1), own = S.clip.own;
    const base = own ? slug(S.clip.name.replace(/\.[^.]+$/, '')) : 'silk-press-sunday';
    const formats = [];
    if (rec) formats.push({ id: 'trim', label: `Your trim · ${rec.ext.toUpperCase()}`, ext: rec.ext, mime: rec.base, sizeHint: `${fmtS(len)}, made on this device`,
      make: async () => { const blob = await recordTrim([a, b]); if (own) keepMade('clip', blob, { title: tr('{name}, trimmed', { name: S.clip.name }), ext: rec.ext, mime: rec.base }); return blob; },
      filename: `${base}-trim-${String(a).replace('.', '_')}s-${String(b).replace('.', '_')}s.${rec.ext}` });
    if (own) formats.push({ id: 'full', label: `Whole video · ${S.clip.ext.toUpperCase()}`, ext: S.clip.ext, mime: S.clip.mime, make: async () => S.clip.file, filename: `${base}.${S.clip.ext}` });
    else formats.push({ id: 'mp4', label: 'Full clip · MP4', ext: 'mp4', mime: 'video/mp4', url: CLIP.file.url, filename: 'silk-press-sunday-clip.mp4' });
    return ui.openDownloadSheet({
      title: own ? tr('{name}, trimmed', { name: S.clip.name }) : 'Silk Press Sunday clip, trimmed', subtitle: `${own ? '' : 'Sample · '}${fmtT(a)} to ${fmtT(b)}`,
      thumb: own ? { icon: 'clip' } : { src: CLIP.poster, alt: '' }, formats, defaultFormat: formats[0].id,
      note: rec ? `Your trim is cut on this device while it plays, so it takes about ${Math.ceil(len)} seconds.` : "This browser can't cut clips yet, so this saves the whole video.",
    });
  }
  /** Keep a made file (video, 3D preview, trim) for this business. */
  async function keepMade(kind, blob, { title, ext, mime, thumbSrc } = {}) {
    try {
      const src = thumbSrc || (kind === 'clip' ? ev : cv);
      const thumb = kind === 'clip' || S.design || thumbSrc ? await thumbFrom(src, { size: 240 }) : null;
      const r = await addMade({ businessId: biz.id, kind, title, ext, mime, thumb }, blob);
      return r;
    } catch (e) { console.error(e); return null; }
  }
  $('[data-dl]').addEventListener('click', () => { openDownload().catch(e => { console.error(e); ui.toast("Couldn't open that. Try again.", { tone: 'warn', icon: 'alert' }); }); }, sig);

  /* ---------------------------------------------------------------- Save · Send to Auto Post · suggestions */
  const saveBtn = $('[data-save]'), saveL = $('[data-save-l]');
  saveBtn.addEventListener('click', async () => {
    if (saveBtn.hasAttribute('aria-busy') || S.making) return;
    const t = tabId(), k = keyNow();
    if (t === 'image' && !S.showSample) {
      const d = S.design; if (!d) return;
      if (d.madeId) {
        const old = d.madeId; await removeMade(old).catch(() => {}); d.madeId = null; renderInfo(); renderMine();
        ui.toast('Removed from your Library.', { icon: 'info', action: { label: 'Undo', onClick: () => saveDesign(d) } });
        return;
      }
      const r = await saveDesign(d);
      if (r) ui.toast("Saved. It's in your Library.", { tone: 'success', icon: 'check', action: { label: 'Open', onClick: () => ctx.navigate('#library') } });
      return;
    }
    if (sampleKey(k)) {
      const on = !S.saved.has(k);
      if (on) S.saved.add(k); else S.saved.delete(k);
      ui.store.set('create-saved', [...S.saved].slice(-40));
      renderInfo();
      if (!on) { ui.toast('Removed from saved.', { icon: 'info' }); return; }
      const inLib = MEDIA[k] && data.findLibrary(k);
      ui.toast(inLib ? "Saved. It's in your Library." : 'Saved on this device for now (demo). Use Download to keep a copy.', { tone: 'success', icon: 'check', action: inLib ? { label: 'Open', onClick: () => ctx.navigate('#library') } : undefined });
      return;
    }
    if (S.savedMade.has(k)) { const id = S.savedMade.get(k); S.savedMade.delete(k); await removeMade(id).catch(() => {}); renderInfo(); ui.toast('Removed from your Library.', { icon: 'info' }); return; }
    // make the real file now (video and trims take as long as they play), then keep it
    saveBtn.setAttribute('aria-busy', 'true'); saveBtn.setAttribute('aria-disabled', 'true');
    saveL.textContent = t === 'video' || t === 'clip' ? 'Recording…' : 'Saving…';
    try {
      let r = null;
      if (t === 'video') { const b = crec ? await recordMotion() : await canvasToBlob(renderFor(S.design), 'image/png'); r = await keepMade(crec ? 'video' : 'image', b, { title: tr('{title}, in motion', { title: S.design.spec.headline }), ext: crec ? crec.ext : 'png', mime: crec ? crec.base : 'image/png' }); }
      else if (t === '3d') { const c = await renderBoxPreview({ finish: S.finish, ...box3DOpts() }); r = await keepMade('3d', await canvasToBlob(c, 'image/png'), { title: tr('{title}, 3D box', { title: S.design.spec.headline }), ext: 'png', mime: 'image/png', thumbSrc: c }); }
      else if (t === 'clip' && S.clip?.own) { const b = rec ? await recordTrim([...S.trim]) : S.clip.file; r = await keepMade('clip', b, { title: tr('{name}, trimmed', { name: S.clip.name }), ext: rec ? rec.ext : S.clip.ext, mime: rec ? rec.base : S.clip.mime, thumbSrc: ev.readyState >= 2 ? ev : null }); }
      if (r) { S.savedMade.set(k, r.id); ui.toast("Saved. It's in your Library.", { tone: 'success', icon: 'check', action: { label: 'Open', onClick: () => ctx.navigate('#library') } }); }
      else ui.toast("Couldn't save that. Use Download to keep a copy.", { tone: 'warn', icon: 'alert' });
    } catch (e) { console.error(e); ui.toast("Couldn't save that. Use Download to keep a copy.", { tone: 'warn', icon: 'alert' }); }
    finally { saveBtn.removeAttribute('aria-busy'); saveBtn.removeAttribute('aria-disabled'); if (!ctx.signal.aborted) renderInfo(); }
  }, sig);

  async function sendToAutoPost() {
    const t = tabId();
    let media = null, trim = null, caption = '';
    if (isSample && t === 'video') media = 'promo-clip';
    else if (isSample && t === '3d') media = `box3d:${S.finish}`;
    else if (isSample && t === 'clip' && !S.clip?.own) { media = 'promo-clip'; trim = [...S.trim]; }
    else if (t === 'image' && S.showSample) media = POSTERS[S.poster];
    else if (t === '3d' && S.design) {
      const c = await renderBoxPreview({ finish: S.finish, ...box3DOpts() });
      const r = await keepMade('3d', await canvasToBlob(c, 'image/png'), { title: tr('{title}, 3D box', { title: S.design.spec.headline }), ext: 'png', mime: 'image/png', thumbSrc: c });
      if (r) media = `made:${r.id}`;
    } else if (t === 'clip') {
      if (!S.clip) { pickVideo(); return; }
      if (S.clip.own) {   // their own video goes over whole, with the trim to use
        if (!S.clip.madeId) { const r = await keepMade('clip', S.clip.file, { title: S.clip.name, ext: S.clip.ext, mime: S.clip.mime }); if (r) S.clip.madeId = r.id; }
        if (S.clip.madeId) { media = `made:${S.clip.madeId}`; trim = [...S.trim]; }
      }
    } else if (S.design) {
      if (!S.design.madeId) await saveDesign(S.design, { quiet: true });
      if (S.design.madeId) media = `made:${S.design.madeId}`;
    }
    if (S.design && !(t === 'image' && S.showSample) && !(isSample && !media?.startsWith('made:'))) {   // a draft caption from their current design
      const s = S.design.spec; caption = [s.headline.replace(/[.!?]*$/, '.'), s.subline, s.cta ? `${s.cta.replace(/[.!?]*$/, '')}.` : ''].filter(Boolean).join(' ');
    }
    if (!media) { ui.toast("Couldn't get that ready for Auto Post. Try again.", { tone: 'warn', icon: 'alert' }); return; }
    ui.session.set('autopost-handoff', { media, from: 'create', trim, caption, title: S.design?.spec?.headline || '', businessId: biz.id, at: Date.now() });
    ctx.navigate('#autopost?from=create');
  }
  $('[data-send]').addEventListener('click', () => { sendToAutoPost().catch(e => { console.error(e); ui.toast("Couldn't get that ready for Auto Post. Try again.", { tone: 'warn', icon: 'alert' }); }); }, sig);
  $('[data-next]').addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (!b) return;
    const go = b.dataset.go;
    if (go === 'send') return sendToAutoPost();
    if (go === 'pick') return pickVideo();
    if (go === 'make') return make();
    if (go === 'aspect') return setAspect(S.aspect === '1:1' ? '4:5' : '1:1');
    if (go.startsWith('tab:')) { selectTab(Number(go.slice(4)), true); showStage(); return; }
    if (go === 'style' || go === 'again') return makeAnother();
    if (go === 'best5') {
      showStage();
      const d = DUR(), a = S.clip?.own ? Math.max(0, Math.round((d / 2 - 2.5) * 10) / 10) : 2, b2 = Math.min(d, a + 5);
      glideTrim([a, b2]); ui.toast(tr('Conroy picked the best 5 seconds: {a} to {b}.', { a: fmtT(a), b: fmtT(b2) }), { tone: 'neural', icon: 'sparkle' });
    }
  }, sig);

  /* ---------------------------------------------------------------- "Studio style on · What's this?" and "See the full prompt" */
  function openPromptSheet() {
    const t = tabId(), P = promptInfo(t), d = t === 'image' && !S.showSample ? S.design : null;
    const pal = d ? (() => { const C = colorsFor(d.brand, d.spec.palette); return [[C.brand, 'Brand'], [C.deep, 'Deep'], [C.light, 'Light'], [GOLD, 'Gold']]; })() : null;
    const body = document.createElement('div'); body.className = 'cr-ps';
    body.innerHTML = `
      <p class="cr-ps__lede">Conroy adds the Studio style to everything you make, so it comes out modern and beautiful without you asking. You never have to write a "make it pretty" prompt.</p>
      <section class="cr-ps__sec" aria-labelledby="cr-ps-h1">
        <h3 class="cr-ps__h" id="cr-ps-h1">${esc(SENDS_H[t])}</h3>
        <p class="cr-ps__box" translate="no" data-ps-prompt>${esc(P.prompt)}</p>
        <p class="cr-ps__note">${esc(P.note || '')}</p>
      </section>
      <section class="cr-ps__sec" aria-labelledby="cr-ps-h2">
        <h3 class="cr-ps__h" id="cr-ps-h2">What it keeps out</h3>
        <p class="cr-ps__box cr-ps__box--quiet" translate="no">${esc(P.negative || '')}</p>
      </section>
      ${d ? `<section class="cr-ps__sec" aria-labelledby="cr-ps-h3">
        <h3 class="cr-ps__h" id="cr-ps-h3">This design</h3>
        <dl class="kv cr-ps__kv"><dt>Style</dt><dd>${esc(TPL[d.template].name)}</dd><dt>Mood</dt><dd translate="no">${esc(d.spec.mood || '')}</dd><dt>Made by</dt><dd>${d.source === 'ai' ? "Conroy's art director" : 'The Studio style, on this phone'}</dd></dl>
        <ul class="cr-ps__pal" role="list">${pal.map(([hex, n]) => `<li><span class="cr-ps__sw" style="background:${hex}" aria-hidden="true"></span><span class="cr-ps__pn">${n}</span><span class="cr-ps__hex" translate="no">${hex}</span></li>`).join('')}</ul>
      </section>` : ''}
      <div class="cr-ps__acts">
        <button class="btn btn--solid btn--sm" type="button" data-ps-copy>${icon('copy')}<span>Copy the prompt</span></button>
        <button class="btn btn--quiet btn--sm" type="button" data-ps-all>Read the whole Studio style</button>
      </div>`;
    const s = ui.openSheet({ title: 'Studio style', eyebrow: "What's this?", body, size: 'lg', className: 'cr-psheet',
      foot: '<button class="btn btn--solid btn--block" type="button" data-sheet-close>Got it</button>' });
    body.querySelector('[data-ps-copy]').addEventListener('click', async () => {
      const text = `${P.prompt}\n\nAvoid: ${P.negative || ''}`;
      try { await navigator.clipboard.writeText(text); ui.toast('Prompt copied.', { tone: 'success', icon: 'check' }); }
      catch (e) { const el = body.querySelector('[data-ps-prompt]'); const rg = document.createRange(); rg.selectNodeContents(el); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg); ui.toast('Selected. Copy it from here.', { icon: 'info' }); }
    });
    body.querySelector('[data-ps-all]').addEventListener('click', () => { s.close(); s.closed.then(() => openStudioStyleSheet()); });
    return s;
  }
  $('[data-sends-open]').addEventListener('click', () => openPromptSheet(), sig);

  /* ---------------------------------------------------------------- visibility: pause everything off-screen / hidden */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => {
      onScreen = es[0].isIntersecting;
      if (onScreen) { kick(); if (tabId() === 'video' && S.wasPlaying) { S.wasPlaying = false; S.videoStart?.(); } }
      else if (tabId() === 'video' && (isSample ? !vv.paused : S.motion.playing)) { S.wasPlaying = true; S.videoStop?.(); }
    }, { threshold: .05 });
    io.observe(stage); ctx.onCleanup(() => io.disconnect());
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!S.recording) { S.videoStop?.(); ev.pause(); } } else kick(); }, sig);
  ctx.onCleanup(() => { S.ctl?.abort(); S.videoStop?.(); ev.pause(); ev.removeAttribute('src'); try { ev.load(); } catch (e) {} if (vv) { vv.removeAttribute('src'); try { vv.load(); } catch (e) {} } });

  /* ---------------------------------------------------------------- first paint, then the design (after fonts), then the entrance */
  if (S.clip) buildRuler(); else $('[data-ruler]').innerHTML = '';
  renderTrim(); renderInfo(); renderMine(); activate(S.tab);
  if (S.showSample) showPoster();
  else {
    fontsReady().then(() => {
      if (ctx.signal.aborted) return;
      const d = first ? { spec: first.spec, template: first.template, aspect: first.aspect, brand: first.brand, seed: first.seed, version: first.version || 1, source: first.source || 'local', prompt: first.prompt, madeId: first.madeId } : starterDesign();
      showDesign(d, { reveal: false });
      if (tabId() === 'video') S.videoStart?.();
    });
  }
  ctx.launch.then(() => requestAnimationFrame(() => {
    if (ctx.signal.aborted) return;
    root.querySelector('.cr-title')?.classList.add('is-in');
    if (!S.making) sweep();
  }));
}
