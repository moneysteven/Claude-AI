// Meet Conroy · colour maths shared by the ground (js/ground.js) and the colour circle (js/color-wheel.js).
// OKLab / OKLCH (Björn Ottosson) ↔ sRGB hex, gamut clamping, WCAG contrast, and plain colour names.
// Pure functions, no DOM: also runs in Node (tools/qa.js checks the ground contrast with it).
//
//   import { hexToOklch, oklchToHex, contrast, colorName, clampChroma, mix, rgba } from './color.js';
//   oklchToHex({ l: .62, c: .14, h: 200 })  → '#00A3B4'-ish (gamut-clamped)
//   contrast('#F5F3EE', '#0C0D13')          → 17.4
//   colorName('#0F3D3E')                     → 'Dark teal'      colorName('#001E99') → 'Royal blue' (vivid: a jewel name)
//   cusp(264) → { L, C } of the most vivid blue sRGB can show · darkAtLuminance(Y, h, f) → the vivid dark colour with luminance Y

const clamp01 = v => Math.min(1, Math.max(0, v));
const toLin = v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const toGam = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

/** '#abc' | '#aabbcc' | 'aabbcc' → [r, g, b] (0..255) or null */
export function parseHex(hex) {
  let s = String(hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.split('').map(ch => ch + ch).join('');
  if (!/^[0-9a-f]{6}$/i.test(s)) return null;
  return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16));
}
export const isHex = hex => !!parseHex(hex);
export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}
/** Normalise any hex to '#RRGGBB' (uppercase), or null. */
export function normHex(hex) { const p = parseHex(hex); return p ? rgbToHex(p) : null; }

/* ------------------------------------------------------------------ OKLab */
function linToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
function oklabToLin([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
}
const inGamut = lin => lin.every(v => v >= -1e-4 && v <= 1 + 1e-4);

/** hex → { L, a, b } (OKLab) */
export function hexToOklab(hex) {
  const p = parseHex(hex) || [0, 0, 0];
  const [L, a, b] = linToOklab(p.map(v => toLin(v / 255)));
  return { L, a, b };
}
/** OKLab → hex. Out-of-gamut colours are brought in by lowering chroma (hue and lightness kept). */
export function oklabToHex({ L, a, b }) {
  let lin = oklabToLin([L, a, b]);
  if (!inGamut(lin)) {
    const C = Math.hypot(a, b), h = Math.atan2(b, a);
    const c = maxChroma(L, h * 180 / Math.PI, C);
    lin = oklabToLin([L, c * Math.cos(h), c * Math.sin(h)]);
  }
  return rgbToHex(lin.map(v => toGam(clamp01(v)) * 255));
}
/** hex → { l, c, h } (OKLCH: l 0..1, c ≈ 0..0.37, h degrees 0..360) */
export function hexToOklch(hex) {
  const { L, a, b } = hexToOklab(hex);
  let h = Math.atan2(b, a) * 180 / Math.PI; if (h < 0) h += 360;
  return { l: L, c: Math.hypot(a, b), h };
}
/** { l, c, h } → hex (gamut-clamped) */
export function oklchToHex({ l, c, h }) {
  const r = (h || 0) * Math.PI / 180;
  return oklabToHex({ L: l, a: c * Math.cos(r), b: c * Math.sin(r) });
}
/** The largest chroma ≤ want that is inside sRGB at lightness l and hue h (binary search). */
export function maxChroma(l, h, want = 0.4) {
  const r = h * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r);
  if (inGamut(oklabToLin([l, want * ca, want * sa]))) return want;
  let lo = 0, hi = want;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (inGamut(oklabToLin([l, mid * ca, mid * sa]))) lo = mid; else hi = mid; }
  return lo;
}
export const clampChroma = (l, c, h) => Math.min(c, maxChroma(l, h, c));

/* ------------------------------------------------------------------ the gamut cusp (round 3: vivid colours) */
// The most chroma sRGB can show at a hue sits on the RGB cube's hue hexagon (one channel 1, one 0). Below the cusp the
// gamut edge is EXACTLY the straight line from black to the cusp: scaling linear RGB by k scales OKLab by k^(1/3). So
// "the most chroma at lightness L" is cusp.C × L / cusp.L there, and luminance is (L / cusp.L)³ × the cusp-line luminance:
// a vivid dark colour can be solved in closed form, with no searching (js/ground.js paints whole wheels with it).
const HEX6 = [[1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1], [1, 0, 1]];
const hueOfLin = lin => { const [, a, b] = linToOklab(lin); let h = Math.atan2(b, a) * 180 / Math.PI; return h < 0 ? h + 360 : h; };
const HEX6_H = HEX6.map(hueOfLin);                                     // ≈ red 29, yellow 110, green 142, cyan 195, blue 264, magenta 328
const cuspTable = new Map();
function cuspExact(h) {
  let i = 0;
  for (let k = 0; k < 6; k++) {
    const a = HEX6_H[k], b = HEX6_H[(k + 1) % 6] + (k === 5 ? 360 : 0);
    const hh = h < a && k === 5 ? h + 360 : h;
    if (hh >= a && hh <= b) { i = k; break; }
  }
  const A = HEX6[i], B = HEX6[(i + 1) % 6], ha = HEX6_H[i];
  const rel = x => { let d = x - ha; if (d < -180) d += 360; if (d > 180) d -= 360; return d; };
  const want = rel(h);
  let lo = 0, hi = 1;
  for (let n = 0; n < 30; n++) {
    const s = (lo + hi) / 2, lin = A.map((v, j) => v + (B[j] - v) * s);
    if (rel(hueOfLin(lin)) < want) lo = s; else hi = s;
  }
  const s = (lo + hi) / 2, [L, a, b] = linToOklab(A.map((v, j) => v + (B[j] - v) * s));
  return { L, C: Math.hypot(a, b) };
}
const cuspAt = q => { let v = cuspTable.get(q); if (!v) { v = cuspExact((q / 4) % 360); cuspTable.set(q, v); } return v; };
/**
 * { L, C } of the most chromatic sRGB colour at hue h (degrees). cusp(264) → pure-ish blue, L ≈ .49, C ≈ .29.
 * Exact at every quarter degree (searched once, then cached: at most 1440 entries), linear in between.
 */
export function cusp(h) {
  h = ((+h || 0) % 360 + 360) % 360;
  const q = h * 4, q0 = Math.floor(q), w = q - q0;
  const a = cuspAt(q0); if (w < 1e-9) return a;
  const b = cuspAt((q0 + 1) % 1440);
  return { L: a.L + (b.L - a.L) * w, C: a.C + (b.C - a.C) * w };
}
/** The most chroma at lightness l and hue h: exact and instant below the cusp (the black→cusp line), searched above it. */
export function maxChromaFast(l, h) {
  const k = cusp(h);
  return l <= k.L ? k.C * Math.max(0, l) / k.L : maxChroma(l, h, k.C);
}
/** Relative luminance (WCAG Y) of an OKLCH colour, without rounding to 8 bits. The colour must be inside sRGB. */
export function oklchLuminance(l, c, h) {
  const r = h * Math.PI / 180;
  const [R, G, B] = oklabToLin([l, c * Math.cos(r), c * Math.sin(r)]).map(clamp01);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}
/**
 * A dark vivid colour: hue h, chroma fraction f (1 = the most sRGB allows at that lightness), with luminance Y.
 * Closed form below the cusp: L = cusp.L × ∛(Y / Y(cusp.L, f × cusp.C)). → { l, c, h } (l never above the cusp).
 */
export function darkAtLuminance(Y, h, f = 1) {
  const k = cusp(h), Yk = oklchLuminance(k.L, f * k.C, h);
  const l = Yk > 0 ? Math.min(k.L, k.L * Math.cbrt(Math.max(0, Y) / Yk)) : k.L;
  return { l, c: f * k.C * l / k.L, h };
}

/* ------------------------------------------------------------------ WCAG */
export function luminance(hex) {
  const p = parseHex(hex) || [0, 0, 0];
  const [r, g, b] = p.map(v => toLin(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG 2 contrast ratio (1..21) */
export function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Composite a translucent colour over an opaque one: over('#FFFFFF', .09, '#0C0D13') */
export function over(fg, alpha, bg) {
  const f = parseHex(fg) || [0, 0, 0], b = parseHex(bg) || [0, 0, 0];
  return rgbToHex(f.map((v, i) => v * alpha + b[i] * (1 - alpha)));
}
/** Mix two hex colours in OKLab (t = 0 → a, 1 → b) */
export function mix(a, b, t = .5) {
  const x = hexToOklab(a), y = hexToOklab(b);
  return oklabToHex({ L: x.L + (y.L - x.L) * t, a: x.a + (y.a - x.a) * t, b: x.b + (y.b - x.b) * t });
}
/** 'rgba(r,g,b,a)' from a hex */
export function rgba(hex, a = 1) { const p = parseHex(hex) || [0, 0, 0]; return `rgba(${p[0]},${p[1]},${p[2]},${+a.toFixed(3)})`; }
/** The readable text colour (near-white or near-black) for a fill. */
export const textOn = hex => (contrast(hex, '#16151C') >= contrast(hex, '#F5F3EE') ? '#16151C' : '#F5F3EE');

/* ------------------------------------------------------------------ plain colour names (announced by the colour circle) */
// Hue families on the OKLCH hue circle (degrees where each band starts), calibrated on common named colours.
const HUES = [[0, 'pink'], [5, 'rose'], [15, 'red'], [35, 'coral'], [50, 'orange'], [70, 'amber'], [80, 'gold'], [96, 'yellow'],
  [106, 'olive'], [120, 'lime'], [140, 'green'], [158, 'emerald'], [180, 'teal'], [205, 'cyan'], [225, 'sky blue'], [250, 'blue'],
  [268, 'indigo'], [290, 'violet'], [312, 'purple'], [330, 'magenta'], [345, 'pink']];
const ADJ = ['Deep', 'Dark', 'Rich', 'Bright', 'Soft', 'Pale', 'Dusty'];
// Round 3: a colour near the most chroma sRGB allows (the colour circle's outer half) gets its plain jewel name:
// [hue family, name when darker, name when lighter (lightness .5 and up)]
const JEWELS = [['pink', 'Ruby', 'Hot pink'], ['rose', 'Ruby', 'Hot pink'], ['red', 'Ruby', 'Scarlet'], ['coral', 'Rust', 'Sunset orange'],
  ['orange', 'Rust', 'Sunset orange'], ['amber', 'Bronze', 'Amber'], ['gold', 'Bronze', 'Gold'], ['yellow', 'Olive', 'Yellow'],
  ['olive', 'Olive', 'Olive'], ['lime', 'Forest green', 'Lime'], ['green', 'Emerald', 'Emerald'], ['emerald', 'Emerald', 'Emerald'], ['teal', 'Teal', 'Teal'],
  ['cyan', 'Teal', 'Turquoise'], ['sky blue', 'Ocean blue', 'Ocean blue'], ['blue', 'Royal blue', 'Royal blue'], ['indigo', 'Indigo', 'Indigo'],
  ['violet', 'Violet', 'Violet'], ['purple', 'Purple', 'Purple'], ['magenta', 'Magenta', 'Magenta']];
/** The plain hue family of a hue in degrees: hueFamily(264) → 'blue' (lower case, as in the names). */
export function hueFamily(h) { h = ((+h || 0) % 360 + 360) % 360; let fam = HUES[0][1]; for (const [deg, name] of HUES) if (h >= deg) fam = name; return fam; }
/** Every name colorName() can return (the string extractor adds these to the dictionaries). */
export const COLOR_NAMES = (() => {
  const out = ['Logo black', 'Black', 'White', 'Charcoal', 'Dark grey', 'Grey', 'Light grey', 'Warm white', 'Cream', 'Stone', 'Slate', 'Colour'];
  const fams = [...new Set(HUES.map(h => h[1]).concat(['brown', 'bronze', 'tan']))];
  ADJ.forEach(adj => fams.forEach(f => out.push(`${adj} ${f}`)));
  JEWELS.forEach(j => out.push(j[1], j[2]));
  return [...new Set(out)];
})();
/**
 * A plain colour name for people and screen readers: 'Deep teal', 'Bright gold', 'Pale pink', 'Charcoal'.
 * colorName('#0C0D13') → 'Logo black'
 */
export function colorName(hex) {
  const n = normHex(hex); if (!n) return 'Colour';
  if (n === '#0C0D13') return 'Logo black';
  const { l, c, h } = hexToOklch(n);
  if (c < 0.022 || (l < 0.2 && c < 0.035)) {
    if (l < 0.17) return 'Black';
    if (l < 0.32) return 'Charcoal';
    if (l < 0.5) return c > 0.012 ? 'Slate' : 'Dark grey';
    if (l < 0.72) return 'Grey';
    if (l < 0.88) return c > 0.01 && h > 40 && h < 110 ? 'Stone' : 'Light grey';
    if (l < 0.97) return c > 0.008 && h > 40 && h < 120 ? 'Cream' : 'Warm white';
    return 'White';
  }
  let fam = hueFamily(h);
  // vivid: at least 78% of the most chroma sRGB allows at this lightness, in the jewel band of lightness
  if (c >= (l < 0.5 ? 0.05 : 0.1) && l >= 0.24 && l <= 0.72 && c >= 0.78 * maxChromaFast(l, h)) {
    const j = JEWELS.find(x => x[0] === fam); if (j) return l < 0.5 ? j[1] : j[2];
  }
  const warm = fam === 'orange' || fam === 'coral' || fam === 'amber';
  if (warm && l < 0.58 && c < 0.13) fam = 'brown';
  else if ((warm || fam === 'gold') && l >= 0.58 && c < 0.09) fam = 'tan';
  else if (fam === 'gold' && l < 0.55) fam = 'bronze';
  else if (fam === 'yellow' && l < 0.66) fam = 'olive';
  const adj = l < 0.3 ? 'Deep' : l < 0.45 ? 'Dark' : c < 0.06 ? (l > 0.82 ? 'Pale' : 'Dusty') : l > 0.9 ? 'Pale'
    : c >= 0.11 && l >= 0.5 ? 'Bright' : l > 0.74 ? 'Soft' : 'Rich';
  return `${adj} ${fam}`;
}

/**
 * Nudge `fg` lighter or darker (OKLab lightness, hue kept) until it reaches `min` contrast on `bg`.
 * For a colour circle's constrain(): colorWheel({ constrain: hex => ensureContrast(hex, '#FFFFFF', 4.5) }).
 */
export function ensureContrast(fg, bg, min = 4.5) {
  const f = normHex(fg) || '#000000'; if (contrast(f, bg) >= min) return f;
  const o = hexToOklch(f), darker = luminance(bg) > 0.18;
  let lo = darker ? 0 : o.l, hi = darker ? o.l : 1, best = darker ? '#000000' : '#FFFFFF';
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2, hex = oklchToHex({ l: mid, c: o.c, h: o.h });
    if (contrast(hex, bg) >= min) { best = hex; if (darker) lo = mid; else hi = mid; } else if (darker) hi = mid; else lo = mid;
  }
  return best;
}
