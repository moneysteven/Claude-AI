// The accent colour (ARCHITECTURE.md §4.3, UI.md §0, §2.3; PHASE-1-BRIEF.md §7.8). One module for the browser (the
// instant preview on the fitted logo) and the server (the stored value, re-checked on every save). Pure ES module:
// no Node or browser APIs.
//
//   pickAccent(rgba, width, height) → { color, raw, adjusted, others }
//       1. skip transparent pixels and near-greys (OKLCH chroma under 0.04);
//       2. group the rest into 36 hue buckets of 10°, each pixel weighing its chroma (so the score is pixel count ×
//          chroma), smoothed over the two neighbouring buckets so a colour on a bucket edge is not split;
//       3. take the strongest bucket's average colour (raw), then make it usable (color, adjusted);
//       4. others: up to three more colours found in the logo (well apart in hue), for the colour step's swatches.
//       A logo with no colour (black, white, greys) gives the dark neutral #1f2937.
//   fixContrast(hex)  → { color, adjusted }: darkened in OKLCH lightness (hue kept, chroma reduced only to stay a
//                        real sRGB colour) until white text on it reaches 4.5 : 1. So the accent also reads as text
//                        and links on a white page.
//   textOn(hex)       → '#ffffff' or '#111827', whichever reads better on that colour (initials logo letters).
//   onAccent(hex)     → the text colour for buttons in that accent (after fixContrast this is always white).
//   tint(hex)         → a light tint of the accent for highlights (the active menu item).
//   brandColors(hex)  → { accent, onAccent, tint, adjusted }
export const DEFAULT_ACCENT = '#334155';   // slate: before a logo or colour is chosen (brief §10)
export const NEUTRAL_ACCENT = '#1f2937';   // a logo with no colour
export const WHITE = '#ffffff';
export const NEAR_BLACK = '#111827';
export const MIN_CONTRAST = 4.5;
export const GREY_CHROMA = 0.04;

// The 12 standard swatches (the colour step, the initials logo, Settings): each one passes 4.5 : 1 with white.
export const SWATCHES = Object.freeze([
  '#334155', '#1d4ed8', '#0369a1', '#0f766e', '#15803d', '#4d7c0f',
  '#b45309', '#c2410c', '#b91c1c', '#be123c', '#a21caf', '#6d28d9',
]);
// Lighter swatches for the initials logo only (its letters switch to near-black on these).
export const LIGHT_SWATCHES = Object.freeze(['#fde68a', '#bbf7d0', '#bae6fd', '#fbcfe8']);

const HEX = /^#[0-9a-f]{6}$/;
export const isHex = (v) => typeof v === 'string' && HEX.test(v);

export function normHex(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim().toLowerCase();
  if (HEX.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return null;
}

export function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

export function rgbToHex(r, g, b) {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

// WCAG relative luminance and contrast ratio.
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => toLinear(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// OKLab / OKLCH (Björn Ottosson's matrices).
function linearToOklab(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}
function oklabToLinear(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

export function hexToOklch(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => toLinear(v / 255));
  const [L, a, bb] = linearToOklab(r, g, b);
  const C = Math.hypot(a, bb);
  let H = (Math.atan2(bb, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return [L, C, H];
}

// OKLCH → hex. A colour outside sRGB keeps its lightness and hue and loses chroma until it fits.
export function oklchToHex(L, C, H) {
  const rad = (H * Math.PI) / 180;
  let lo = 0, hi = C;
  const fits = (c) => oklabToLinear(L, c * Math.cos(rad), c * Math.sin(rad)).every((v) => v >= -1e-6 && v <= 1 + 1e-6);
  if (!fits(C)) {
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
    C = lo;
  }
  const lin = oklabToLinear(L, C * Math.cos(rad), C * Math.sin(rad));
  const [r, g, b] = lin.map((v) => toSrgb(Math.max(0, Math.min(1, v))) * 255);
  return rgbToHex(r, g, b);
}

export function textOn(hex) {
  const c = normHex(hex) || DEFAULT_ACCENT;
  return contrast(c, WHITE) >= contrast(c, NEAR_BLACK) ? WHITE : NEAR_BLACK;
}

export function fixContrast(hex, min = MIN_CONTRAST) {
  const c = normHex(hex);
  if (!c) return { color: DEFAULT_ACCENT, adjusted: true };
  if (contrast(c, WHITE) >= min) return { color: c, adjusted: false };
  const [L, C, H] = hexToOklch(c);
  // The lightest version (largest L) that still reaches the ratio: the smallest change.
  let lo = 0, hi = L, best = oklchToHex(0, C, H);
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const candidate = oklchToHex(mid, C, H);
    if (contrast(candidate, WHITE) >= min) { best = candidate; lo = mid; } else hi = mid;
  }
  // Rounding to 8-bit channels can land a hair under the ratio: step darker until it holds.
  let [l2] = hexToOklch(best);
  while (contrast(best, WHITE) < min && l2 > 0) { l2 -= 0.005; best = oklchToHex(Math.max(l2, 0), C, H); }
  return { color: best, adjusted: true };
}

export function onAccent(hex) {
  return textOn(hex);
}

// A light tint (12 % of the accent over white), for highlights on a white page.
export function tint(hex, amount = 0.12) {
  const c = normHex(hex) || DEFAULT_ACCENT;
  const [r, g, b] = hexToRgb(c);
  return rgbToHex(255 + (r - 255) * amount, 255 + (g - 255) * amount, 255 + (b - 255) * amount);
}

export function brandColors(hex) {
  const fixed = fixContrast(hex);
  return { accent: fixed.color, onAccent: onAccent(fixed.color), tint: tint(fixed.color), adjusted: fixed.adjusted };
}

const BUCKETS = 36;

// rgba: a Uint8Array / Uint8ClampedArray / Buffer of width × height × 4 bytes (straight alpha).
export function pickAccent(rgba, width, height) {
  const score = new Float64Array(BUCKETS);
  const sum = Array.from({ length: BUCKETS }, () => [0, 0, 0, 0]);   // chroma-weighted OKLab sums and weight
  const n = Math.min(width * height, Math.floor(rgba.length / 4));
  for (let i = 0; i < n; i++) {
    const a = rgba[i * 4 + 3];
    if (a < 128) continue;   // transparent (and mostly transparent) pixels
    const r = toLinear(rgba[i * 4] / 255);
    const g = toLinear(rgba[i * 4 + 1] / 255);
    const b = toLinear(rgba[i * 4 + 2] / 255);
    const [L, A, B] = linearToOklab(r, g, b);
    const C = Math.hypot(A, B);
    if (C < GREY_CHROMA) continue;   // near-greys
    let H = (Math.atan2(B, A) * 180) / Math.PI;
    if (H < 0) H += 360;
    const k = Math.floor(H / 10) % BUCKETS;
    score[k] += C;
    const s = sum[k];
    s[0] += L * C; s[1] += A * C; s[2] += B * C; s[3] += C;
  }
  const smooth = (k) => score[(k + BUCKETS - 1) % BUCKETS] + score[k] + score[(k + 1) % BUCKETS];
  const colourOf = (k) => {
    let L = 0, A = 0, B = 0, W = 0;
    for (const j of [(k + BUCKETS - 1) % BUCKETS, k, (k + 1) % BUCKETS]) { L += sum[j][0]; A += sum[j][1]; B += sum[j][2]; W += sum[j][3]; }
    const lin = oklabToLinear(L / W, A / W, B / W);
    return rgbToHex(...lin.map((v) => toSrgb(Math.max(0, Math.min(1, v))) * 255));
  };
  const total = score.reduce((x, y) => x + y, 0);
  if (total <= 0) return { color: NEUTRAL_ACCENT, raw: NEUTRAL_ACCENT, adjusted: false, others: [] };

  const picked = [];
  const taken = new Set();
  for (let round = 0; round < 4; round++) {
    let best = -1, bestScore = 0;
    for (let k = 0; k < BUCKETS; k++) {
      if (taken.has(k) || score[k] <= 0) continue;
      const sc = smooth(k);
      if (sc > bestScore) { bestScore = sc; best = k; }
    }
    // A minor colour must be a real part of the logo (at least 3 % of the colour), not a stray edge pixel.
    if (best < 0 || (round > 0 && bestScore < total * 0.03)) break;
    picked.push(colourOf(best));
    for (let d = -3; d <= 3; d++) taken.add((best + d + BUCKETS) % BUCKETS);   // the next colour at least 40° away
  }
  const main = fixContrast(picked[0]);
  const others = [];
  for (const raw of picked.slice(1)) {
    const c = fixContrast(raw).color;
    if (c !== main.color && !others.includes(c)) others.push(c);
  }
  return { color: main.color, raw: picked[0], adjusted: main.adjusted, others };
}
