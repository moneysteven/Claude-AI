// Meet Conroy · colour maths shared by the ground (js/ground.js) and the colour circle (js/color-wheel.js).
// OKLab / OKLCH (Björn Ottosson) ↔ sRGB hex, gamut clamping, WCAG contrast, and plain colour names.
// Pure functions, no DOM: also runs in Node (tools/qa.js checks the ground contrast with it).
//
//   import { hexToOklch, oklchToHex, contrast, colorName, clampChroma, mix, rgba } from './color.js';
//   oklchToHex({ l: .62, c: .14, h: 200 })  → '#00A3B4'-ish (gamut-clamped)
//   contrast('#F5F3EE', '#0C0D13')          → 17.4
//   colorName('#0F3D3E')                     → 'Deep teal'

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
/** Every name colorName() can return (the string extractor adds these to the dictionaries). */
export const COLOR_NAMES = (() => {
  const out = ['Logo black', 'Black', 'White', 'Charcoal', 'Dark grey', 'Grey', 'Light grey', 'Warm white', 'Cream', 'Stone', 'Slate', 'Colour'];
  const fams = [...new Set(HUES.map(h => h[1]).concat(['brown', 'bronze', 'tan']))];
  ADJ.forEach(adj => fams.forEach(f => out.push(`${adj} ${f}`)));
  return out;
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
  let fam = HUES[0][1];
  for (const [deg, name] of HUES) if (h >= deg) fam = name;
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
