// Meet Conroy · the ground: the person picks the app's background colour (CHANGES 0.4, round 3 §R3.1).
// ONLY the ground changes: the page background and its surface layers (--ink --char --char-2 --char-3) plus the glass
// and scrim tints. Gold, the metallic gradient, white text, the neural blue/violet and every other token stay.
//
//   import { getGround, setGround, applyGround, resetGround, groundColors, groundHex, groundInk, contrastReport } from './ground.js';
//   getGround()                       → { h, c } (c = where on the colour circle: 0 = the centre = the logo's own near-black #0C0D13, 1 = the edge)
//   setGround({ h: 190, c: .7 })      → applies now + saves 'mc-ground' (pass { persist: false } while a finger is moving)
//   resetGround()                     → back to the logo black
//   groundHex({ h, c })               → the Night page colour for that choice
//   groundInk({ h, c }, 'day')        → the page colour in that theme: exactly what the colour circle paints at that point
//   contrastReport()                  → { ok, worst, worstLarge, checked, failures } across every hue × richness (used by tools/qa.js)
//
// The colour circle has two halves (round 3: "keep some calm colours, give me some bright ones"):
//   · the calm inner half (c ≤ CALM): round 2's grounds. Each surface keeps its original OKLab lightness; its hue/chroma move
//     from the logo's blue-black tint toward the chosen hue, up to that layer's calm richness;
//   · the vivid outer half (c > CALM): jewel grounds. The page (--ink) climbs to the most luminance any text token allows and
//     to the most chroma sRGB can show at that lightness (js/color.js darkAtLuminance: a closed form, no searching), so royal
//     blue, emerald, ruby, violet, teal, magenta really are those colours. The panels on it (--char …) go the other way: deep,
//     rich versions of the same hue, so cards, chips and sheets read as dark glass on the jewel page.
// Every surface's luminance is capped, hue by hue, by the words that sit on it: every text token on the plain surface, and the
// words the CSS puts on the soft fills (pills, chips, tinted cards: TINTS_NIGHT / ON_TINT_NIGHT), at 4.5:1; large text and
// non-text tokens at 3:1; with a hair of margin for 8-bit rounding. So AA holds BY CONSTRUCTION, and contrastReport() proves
// it over the whole circle in Night and Day. The hero light (.ambient) softens on a vivid ground (it would lift the page).
// In Day the same choice gives a tint of the light page and of the raised layer: never darker than round 2's calm edge (so
// every Day pair stays where round 2 had it), with a little more tint at the edge; cards stay white.
// Saved as JSON in localStorage 'mc-ground': { h, c, m, v, css, ink, dayInk }. The <head> script injects `css` before first
// paint (no flash); this module recomputes it on boot, so a stale cache heals itself. Records from round 2 (no `m`) meant
// c = 1 at today's CALM edge; they are read as c × CALM, which is the very same colour.
import { hexToOklch, oklabToHex, oklchToHex, maxChroma, contrast, luminance, rgba, cusp, darkAtLuminance, hexToOklab, over } from './color.js';

export const VERSION = 1;          // the <head> script's cache format (index.html reads v === 1 && css): unchanged
export const MODEL = 3;            // round 3: calm centre + vivid edge
export const CALM = 0.5;           // the inner half of the circle: the calm grounds
const KEY = 'mc-ground';
const STYLE_ID = 'mc-ground';

/* The logo's ground (tokens.css). c = 0 reproduces these exactly. `max` = chroma at the calm edge. */
const NIGHT = {
  ink: { hex: '#0C0D13', max: 0.060 },
  char: { hex: '#13151E', max: 0.066 },
  char2: { hex: '#1A1D29', max: 0.072 },
  char3: { hex: '#252838', max: 0.080 },
};
const DAY = {
  ink: { hex: '#F7F5F0', max: 0.026 },
  char3: { hex: '#EEEAE2', max: 0.030 },
};
/* Text that must stay AA (4.5:1) on every surface layer: every token the CSS uses as words (tokens.css). */
export const TEXT_NIGHT = { text: '#F5F3EE', muted: '#ABA7B8', 'gold-text': '#E2B85E', 'gold-hi': '#F3D58C', 'danger-text': '#FF9C9C',
  electric: '#4FB4FF', violet: '#B98CFF', danger: '#FF6B6B', success: '#3DDC97', warn: '#F2C46B' };
export const TEXT_DAY = { text: '#16151C', muted: '#5C586A', 'gold-text': '#8A5F2E', 'danger-text': '#B42318', success: '#0F6B41', warn: '#8A5300', violet: '#6A1B9A' };
/* Large text, icons, focus rings and control edges: 3:1 (WCAG 1.4.3 large text, 1.4.11 non-text contrast). */
export const LARGE_NIGHT = { focus: '#F3D58C', gold: '#E2B85E', 'tab-clip': '#FF8A65', 'tab-3d': '#4FB4FF', 'tab-video': '#B98CFF' };
export const LARGE_DAY = { electric: '#1C6FB8', focus: '#8A5F2E' };
export const AA = 4.5;
export const AA_LARGE = 3;
const MARGIN = 1.015;              // aim 1.5 % above the line, so rounding to 8-bit hex can never tip a pair under it

/* Night: the soft fills the CSS lays under words (tokens.css: --gold-soft …, the --sheen on raised buttons), and the words
   that sit on each (components.css pills, chips and tinted cards). Checked composited over every surface layer. */
export const TINTS_NIGHT = { 'gold-soft': ['#E2B85E', 0.13], 'electric-soft': ['#4FB4FF', 0.14], 'violet-soft': ['#B98CFF', 0.15],
  'success-soft': ['#3DDC97', 0.13], 'warn-soft': ['#F2C46B', 0.13], 'danger-soft': ['#FF6B6B', 0.13], sheen: ['#FFFFFF', 0.045] };
const BODY = ['text', 'muted', 'gold-text', 'gold-hi'];
export const ON_TINT_NIGHT = { 'gold-soft': BODY, 'electric-soft': [...BODY, 'electric'], 'violet-soft': [...BODY, 'electric'],
  'success-soft': [...BODY, 'success'], 'warn-soft': [...BODY, 'warn'], 'danger-soft': [...BODY, 'danger-text'], sheen: [...BODY, 'electric', 'success', 'warn'] };
/** Every Night pair: [name, fg, tint | null, minimum ratio]. */
export const NIGHT_PAIRS = [
  ...Object.entries(TEXT_NIGHT).map(([n, fg]) => [n, fg, null, AA]),
  ...Object.entries(LARGE_NIGHT).map(([n, fg]) => [n, fg, null, AA_LARGE]),
  ...Object.entries(ON_TINT_NIGHT).flatMap(([tn, names]) => names.map(n => [n, TEXT_NIGHT[n], tn, AA])),
];
const onSurface = (tn, bg) => (tn ? over(TINTS_NIGHT[tn][0], TINTS_NIGHT[tn][1], bg) : bg);
/* the same test, fast (it runs for every point of the painted circle): an 8-bit → linear table, the text luminances once,
   and each tint composited exactly as color.js over() does it (in sRGB, rounded to 8 bits) */
const LIN = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const yOf = ([r, g, b]) => 0.2126 * LIN[r] + 0.7152 * LIN[g] + 0.0722 * LIN[b];
const FAST = NIGHT_PAIRS.map(([, fg, tn, need]) => ({ y: luminance(fg), need, tint: tn ? { rgb: rgbOf(TINTS_NIGHT[tn][0]), a: TINTS_NIGHT[tn][1] } : null }));
const SAFE_Y = 0.019;              // below this luminance every Night pair passes on any dark colour (scanned over hue × lightness × chroma)
function nightOK(bg, m = 1) {
  const rgb = rgbOf(bg), y0 = yOf(rgb);
  if (y0 <= SAFE_Y && m <= MARGIN) return true;
  for (const p of FAST) {
    const yb = p.tint ? yOf(rgb.map((v, i) => Math.round(Math.min(255, Math.max(0, p.tint.rgb[i] * p.tint.a + v * (1 - p.tint.a)))))) : y0;
    if ((Math.max(p.y, yb) + 0.05) / (Math.min(p.y, yb) + 0.05) < p.need * m) return false;
  }
  return true;
}
/* The upper bound from the plain text tokens alone (no tints): no Night surface is ever brighter than this. */
const yMaxFor = (texts, min) => Math.min(...Object.values(texts).map(fg => (luminance(fg) + 0.05) / (min * MARGIN) - 0.05));
const yMinFor = (texts, min) => Math.max(...Object.values(texts).map(fg => (min * MARGIN) * (luminance(fg) + 0.05) - 0.05));
export const NIGHT_YMAX = Math.min(yMaxFor(TEXT_NIGHT, AA), yMaxFor(LARGE_NIGHT, AA_LARGE));
export const DAY_YMIN = Math.max(yMinFor(TEXT_DAY, AA), yMinFor(LARGE_DAY, AA_LARGE));
/** The brightest a vivid Night page may be at hue h (every pair above passes, with MARGIN): searched per degree, cached. */
const capCache = new Map();
function capAt(hi) {
  let v = capCache.get(hi); if (v != null) return v;
  let lo = 0, top = NIGHT_YMAX;
  for (let i = 0; i < 18; i++) {
    const m = (lo + top) / 2, p = darkAtLuminance(m, hi, 1);
    if (nightOK(oklchToHex({ l: p.l, c: p.c, h: hi }), MARGIN)) lo = m; else top = m;
  }
  capCache.set(hi, lo);
  return lo;
}
/** A Night surface colour, made just dark enough (OKLab lightness down, hue kept) that every Night pair passes. Cached. */
const guardCache = new Map();
function guardNight(hex) {
  let v = guardCache.get(hex); if (v) return v;
  v = hex;
  if (!nightOK(hex, 1.004)) {
    const o = hexToOklab(hex);
    for (let i = 1; i < 60; i++) { v = oklabToHex({ L: o.L - 0.003 * i, a: o.a, b: o.b }); if (nightOK(v, 1.004)) break; }
  }
  if (guardCache.size > 20000) guardCache.clear();
  guardCache.set(hex, v);
  return v;
}
/** The vivid Night page's luminance ceiling at any hue (the lower of the two neighbouring whole degrees: never optimistic). */
export function nightCap(h) { h = ((h % 360) + 360) % 360; const a = Math.floor(h) % 360; return Math.min(capAt(a), capAt((a + 1) % 360)); }

/* Where each layer ends at the very edge of the circle. Night: y = share of the hue's ceiling, f = share of the most chroma at
   that lightness. The page is the jewel; the panels on it are deep versions of it (their order among themselves is kept). */
const NIGHT_EDGE = { ink: { y: 1, f: 1 }, char: { y: 0.30, f: 0.9 }, char2: { y: 0.42, f: 0.9 }, char3: { y: 0.62, f: 0.9 } };
/* Day: a chroma ceiling for the edge tint (so a tint never turns into a fill); its luminance stays at round 2's calm edge. */
const DAY_EDGE = { ink: { cmax: 0.048 }, char3: { cmax: 0.058 } };

const norm = g => {
  let h = Number(g && g.h); let c = Number(g && g.c);
  if (!isFinite(h)) h = 0; if (!isFinite(c)) c = 0;
  h = ((h % 360) + 360) % 360; c = Math.min(1, Math.max(0, c));
  return { h: Math.round(h * 10) / 10, c: Math.round(c * 1000) / 1000 };
};

/* ------------------------------------------------------------------ the calm half (round 2, unchanged colours) */
function calmLayer({ hex, max }, h, k, dL = 0) {
  const o = hexToOklab(hex);
  const r = h * Math.PI / 180;
  const L = o.L + dL;
  let a = o.a + (max * Math.cos(r) - o.a) * k, b = o.b + (max * Math.sin(r) - o.b) * k;
  // keep inside sRGB without shifting the hue: lower chroma if needed
  const C = Math.hypot(a, b), hh = Math.atan2(b, a) * 180 / Math.PI;
  const cm = maxChroma(L, hh, C);
  if (cm < C) { const s = cm / C; a *= s; b *= s; }
  return oklabToHex({ L, a, b });
}

/* ------------------------------------------------------------------ the vivid half */
const lerp = (a, b, t) => a + (b - a) * t;
/* the vivid half arrives early (ease-out), so most of the outer ring reads as the jewel, not as a dark ramp toward it */
const rise = t => 1 - Math.pow(1 - t, 1.8);
/** chroma of hex as a share of the most sRGB allows at its lightness (dark side: the black → cusp line) */
function chromaShare(hex, h) {
  const o = hexToOklch(hex), k = cusp(h), m = k.C * Math.min(o.l, k.L) / k.L;
  return m > 1e-6 ? Math.min(1, o.c / m) : 1;
}
const vividCache = new Map();
/** Night layer at progress t (0 = the calm edge, 1 = the circle's edge). Luminance never above NIGHT_YMAX. */
function vividNight(name, h, t) {
  const q = Math.round(h * 4), key = `${name}:${q}`;                 // the start and end points, every quarter degree
  let base = vividCache.get(key);
  if (!base) {
    const hq = q / 4, from = calmLayer(NIGHT[name], hq, 1), o = hexToOklch(from), f0 = chromaShare(from, hq);
    const e = NIGHT_EDGE[name], to = darkAtLuminance(nightCap(hq) * e.y, hq, e.f);
    base = { L0: o.l, f0, L1: to.l, f1: e.f };
    vividCache.set(key, base);
  }
  const e = rise(t), f = lerp(base.f0, base.f1, e), Ymax = nightCap(h);
  let L = lerp(base.L0, base.L1, e);
  const cap = darkAtLuminance(Ymax, h, f).l;                       // the brightest this chroma share may be
  if (L > cap) L = cap;
  const k = cusp(h);
  let hex = oklchToHex({ l: L, c: f * k.C * Math.min(L, k.L) / k.L, h });
  for (let i = 0; i < 12 && luminance(hex) > Ymax; i++) { L -= 0.004; hex = oklchToHex({ l: L, c: f * k.C * Math.min(L, k.L) / k.L, h }); }   // never above the cap
  return hex;
}
/** Day: the lightness + chroma of a layer's edge tint at an integer hue (searched once per hue, then cached). */
const dayEdgeCache = new Map();
function dayEdgeAt(name, hi) {
  const key = `${name}:${hi}`; let hit = dayEdgeCache.get(key); if (hit) return hit;
  const { cmax } = DAY_EDGE[name], y = Math.max(DAY_YMIN, luminance(calmLayer(DAY[name], hi, 1)));   // round 2's calm-edge luminance
  const at = L => { const c = Math.min(cmax, maxChroma(L, hi, cmax)); return { L, c, Y: luminance(oklchToHex({ l: L, c, h: hi })) }; };
  let lo = 0.6, top = 1, best = at(1);
  for (let i = 0; i < 26; i++) { const m = (lo + top) / 2, p = at(m); if (p.Y >= y) { best = p; top = m; } else lo = m; }
  hit = { L: best.L, c: best.c };
  dayEdgeCache.set(key, hit);
  return hit;
}
const dayFromCache = new Map();
function vividDay(name, h, t) {
  const fk = `${name}:${Math.round(h * 4)}`;                          // the calm edge, every quarter degree
  let from = dayFromCache.get(fk); if (!from) { from = hexToOklch(calmLayer(DAY[name], Math.round(h * 4) / 4, 1)); dayFromCache.set(fk, from); }
  const h0 = Math.floor(h) % 360, h1 = (h0 + 1) % 360, w = h - Math.floor(h);
  const a = dayEdgeAt(name, h0), b = dayEdgeAt(name, h1);
  const L1 = lerp(a.L, b.L, w), c1 = lerp(a.c, b.c, w);
  const e = rise(t), c = lerp(Math.min(from.c, c1), c1, e);
  let L = lerp(from.l, L1, e), hex = oklchToHex({ l: L, c, h });
  // never darker than the edge allows (text stays AA): lift the lightness just enough, keeping the hue and the tint. A smooth
  // lift (not a jump to the edge colour), so the circle has no seam at the calm edge and no stripes in the outer half.
  const floor = Math.min(luminance(oklchToHex({ l: a.L, c: a.c, h: h0 })), luminance(oklchToHex({ l: b.L, c: b.c, h: h1 })));
  if (luminance(hex) < floor) {
    let lo = L, top = 1;
    for (let i = 0; i < 14; i++) { const m = (lo + top) / 2; if (luminance(oklchToHex({ l: m, c: Math.min(c, maxChroma(m, h, c)), h })) >= floor) top = m; else lo = m; }
    hex = oklchToHex({ l: top, c: Math.min(c, maxChroma(top, h, c)), h });
  }
  return hex;
}

/** The page colour of a choice in a theme: exactly what the colour circle paints at that point. */
export function groundInk(g, theme = 'night') {
  const { h, c } = norm(g);
  if (c === 0) return theme === 'day' ? DAY.ink.hex : NIGHT.ink.hex;
  if (theme === 'day') return c <= CALM ? calmLayer(DAY.ink, h, c / CALM) : vividDay('ink', h, (c - CALM) / (1 - CALM));
  return guardNight(c <= CALM ? calmLayer(NIGHT.ink, h, c / CALM) : vividNight('ink', h, (c - CALM) / (1 - CALM)));
}

/** The colours for a choice: { night: { ink, char, char2, char3, glass, scrim }, day: { ink, char, char2, char3 } } */
export function groundColors(g) {
  const { h, c } = norm(g);
  if (c === 0) {
    return { night: { ink: NIGHT.ink.hex, char: NIGHT.char.hex, char2: NIGHT.char2.hex, char3: NIGHT.char3.hex, glass: 'rgba(17,19,28,.72)', scrim: 'rgba(4,5,9,.66)' },
      day: { ink: DAY.ink.hex, char: '#FFFFFF', char2: '#FFFFFF', char3: DAY.char3.hex } };
  }
  const k = Math.min(1, c / CALM), t = Math.max(0, (c - CALM) / (1 - CALM));
  const N = name => guardNight(t > 0 ? vividNight(name, h, t) : calmLayer(NIGHT[name], h, k));
  const night = { ink: N('ink'), char: N('char'), char2: N('char2'), char3: N('char3') };
  if (t > 0) { const o = hexToOklab(night.char); night.glass = rgba(oklabToHex({ L: o.L - 0.009, a: o.a, b: o.b }), 0.72); }
  else night.glass = rgba(calmLayer(NIGHT.char, h, k, -0.009), 0.72);
  night.scrim = rgba(calmLayer({ hex: '#040509', max: 0.03 }, h, k), 0.66);
  const D = name => (t > 0 ? vividDay(name, h, t) : calmLayer(DAY[name], h, k));
  const day = { ink: D('ink'), char: '#FFFFFF', char2: '#FFFFFF', char3: D('char3') };
  return { night, day };
}
/** The Night page colour of a choice. */
export const groundHex = g => groundColors(g).night.ink;

/** The CSS that applies a choice (higher specificity than tokens.css, so its place in <head> does not matter). */
export function groundCSS(g) {
  const { night: n, day: d } = groundColors(g);
  const { h, c } = norm(g);
  // on a vivid Night page the hero light (.ambient, base.css) would lift the words over it past their ceiling: soften it as
  // the page brightens (to .15 at the edge). --ground-glow carries the same factor for any view's own glow layer.
  const t = Math.max(0, (c - CALM) / (1 - CALM)), glow = +(1 - 0.85 * rise(t)).toFixed(3);
  return `:root:root{--ink:${n.ink};--char:${n.char};--char-2:${n.char2};--char-3:${n.char3};--glass:${n.glass};--scrim:${n.scrim};--day-ink:${d.ink};--ground-h:${h};--ground-c:${c};--ground-glow:${glow}}`
    + `:root body.day{--ink:${d.ink};--char:${d.char};--char-2:${d.char2};--char-3:${d.char3};--ground-glow:1}`
    + (t > 0 ? `:root:root body:not(.day) .ambient{opacity:${glow}}` : '');
}

/* ------------------------------------------------------------------ state (browser) */
const hasDOM = typeof document !== 'undefined';
let healed = false;
function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v || typeof v !== 'object') return null;
    if (v.m !== MODEL) {                                             // a round 2 record: c = 1 was today's calm edge
      const up = { h: v.h, c: (Number(v.c) || 0) * CALM };
      if (!healed && hasDOM) { healed = true; try { localStorage.setItem(KEY, JSON.stringify(groundRecord(up))); } catch (e) {} }
      return up;
    }
    return v;
  } catch (e) { return null; }
}
/** The saved choice, { h, c } (c = 0 → the logo black). */
export function getGround() { const v = read(); return v ? norm(v) : { h: 0, c: 0 }; }
/** True when the person picked something other than the logo black. */
export const isCustom = () => getGround().c > 0;

/** The record the <head> script reads before first paint. */
export function groundRecord(g) {
  const n = norm(g), cols = groundColors(n);
  return { h: n.h, c: n.c, m: MODEL, v: VERSION, css: groundCSS(n), ink: cols.night.ink, dayInk: cols.day.ink };
}

/** Apply a choice to the page now (default: the saved one). Fires 'mc:ground' on document. */
export function applyGround(g = getGround()) {
  if (!hasDOM) return;
  const n = norm(g);
  let st = document.getElementById(STYLE_ID);
  if (n.c === 0) { st?.remove(); }
  else {
    if (!st) { st = document.createElement('style'); st.id = STYLE_ID; document.head.appendChild(st); }
    st.textContent = groundCSS(n);
  }
  themeColor();
  document.dispatchEvent(new CustomEvent('mc:ground', { detail: { ...n, hex: groundHex(n) } }));
}
/** Pick a ground. { persist: false } previews it without saving (while the finger moves); call again to save. */
export function setGround(g, { persist = true } = {}) {
  const n = norm(g);
  applyGround(n);
  if (persist) {
    try { if (n.c === 0) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(groundRecord(n))); } catch (e) {}   // storage full / blocked: the colour still shows this session
  }
  return n;
}
export const resetGround = () => setGround({ h: 0, c: 0 });

/** Keep <meta name="theme-color"> on the current page colour (Night or Day). */
export function themeColor() {
  if (!hasDOM) return;
  const m = document.querySelector('meta[name="theme-color"]'); if (!m) return;
  const cols = groundColors(appliedGround());
  m.content = document.body && document.body.classList.contains('day') ? cols.day.ink : cols.night.ink;
}
let live = null;
function appliedGround() { return live || getGround(); }
if (hasDOM) document.addEventListener('mc:ground', e => { live = { h: e.detail.h, c: e.detail.c }; });

/* ------------------------------------------------------------------ the AA proof */
/**
 * Every hue (0..359 step `hStep`) × place on the circle (0..1 step `cStep`), against every surface layer:
 *   Night: every text token at 4.5:1, every large / non-text token at 3:1, and the words on each soft fill (TINTS_NIGHT,
 *          composited over the layer) at 4.5:1;
 *   Day:   every text token at 4.5:1, every large / non-text token at 3:1.
 * → { ok, worst: { ratio, theme, text, surface, h, c } (4.5:1 pairs), worstLarge (3:1 pairs), checked, failures: [...] }
 */
export function contrastReport({ hStep = 3, cStep = 0.05, min = AA, minLarge = AA_LARGE } = {}) {
  let worst = { ratio: Infinity }, worstLarge = { ratio: Infinity }, checked = 0; const failures = [];
  const layers = ['ink', 'char', 'char2', 'char3'];
  const dayPairs = [...Object.entries(TEXT_DAY).map(([n, fg]) => [n, fg, null, min]), ...Object.entries(LARGE_DAY).map(([n, fg]) => [n, fg, null, minLarge])];
  const nightPairs = NIGHT_PAIRS.map(([n, fg, tn, need]) => [n, fg, tn, need === AA ? min : minLarge]);
  for (let h = 0; h < 360; h += hStep) {
    for (let i = 0; i <= Math.round(1 / cStep); i++) {
      const c = Math.min(1, +(i * cStep).toFixed(4));
      const { night, day } = groundColors({ h, c });
      for (const [theme, surf, pairs] of [['night', night, nightPairs], ['day', day, dayPairs]]) {
        for (const L of layers) for (const [name, fg, tn, need] of pairs) {
          const bg = tn ? onSurface(tn, surf[L]) : surf[L];
          const r = contrast(fg, bg); checked++;
          const rec = { ratio: +r.toFixed(2), theme, text: name, surface: tn ? `${L} + ${tn}` : L, h, c };
          if (need === min) { if (r < worst.ratio) worst = rec; } else if (r < worstLarge.ratio) worstLarge = rec;
          if (r < need) failures.push({ ...rec, need, bg });
        }
      }
    }
  }
  return { ok: !failures.length, worst, worstLarge, checked, failures };
}
