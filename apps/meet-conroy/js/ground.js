// Meet Conroy · the ground: the person picks the app's background colour (CHANGES 0.4).
// ONLY the ground changes: the page background and its surface layers (--ink --char --char-2 --char-3) plus the glass
// and scrim tints. Gold, the metallic gradient, white text, the neural blue/violet and every other token stay.
//
//   import { getGround, setGround, applyGround, resetGround, groundColors, groundHex, contrastReport } from './ground.js';
//   getGround()                       → { h, c } (c = 0 is the logo's own near-black #0C0D13)
//   setGround({ h: 190, c: .7 })      → applies now + saves 'mc-ground' (pass { persist: false } while a finger is moving)
//   resetGround()                     → back to the logo black
//   groundHex({ h, c })               → the Night page colour for that choice (what the colour circle shows)
//   contrastReport()                  → { ok, worst, checked, failures } across every hue × richness (used by tools/qa.js)
//
// How: each surface keeps its original OKLab lightness; its hue/chroma move from the logo's own blue-black tint (c = 0)
// toward the chosen hue at that layer's maximum richness (c = 1), clamped to sRGB. Night lightness is fixed, so white
// text, muted text and gold text keep AA contrast on every layer for every hue (contrastReport proves it). In Day the
// same hue gives a pale tint of the light page and the raised layer; cards stay white.
// Saved as JSON in localStorage 'mc-ground': { h, c, v, css, ink, dayInk }. The <head> script injects `css` before
// first paint (no flash); this module recomputes it on boot, so a stale cache heals itself.
import { hexToOklab, oklabToHex, maxChroma, contrast, rgba } from './color.js';

export const VERSION = 1;
const KEY = 'mc-ground';
const STYLE_ID = 'mc-ground';

/* The logo's ground (tokens.css). c = 0 reproduces these exactly. `max` = chroma at full richness. */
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
/* Text that must stay AA (4.5:1) on every surface layer. */
export const TEXT_NIGHT = { text: '#F5F3EE', muted: '#ABA7B8', 'gold-text': '#E2B85E', 'gold-hi': '#F3D58C', 'danger-text': '#FF9C9C' };
export const TEXT_DAY = { text: '#16151C', muted: '#5C586A', 'gold-text': '#8A5F2E', 'danger-text': '#B42318' };
export const AA = 4.5;

const norm = g => {
  let h = Number(g && g.h); let c = Number(g && g.c);
  if (!isFinite(h)) h = 0; if (!isFinite(c)) c = 0;
  h = ((h % 360) + 360) % 360; c = Math.min(1, Math.max(0, c));
  return { h: Math.round(h * 10) / 10, c: Math.round(c * 1000) / 1000 };
};
function layer({ hex, max }, h, c, dL = 0) {
  const o = hexToOklab(hex);
  const r = h * Math.PI / 180;
  const L = o.L + dL;
  let a = o.a + (max * Math.cos(r) - o.a) * c, b = o.b + (max * Math.sin(r) - o.b) * c;
  // keep inside sRGB without shifting the hue: lower chroma if needed
  const C = Math.hypot(a, b), hh = Math.atan2(b, a) * 180 / Math.PI;
  const cm = maxChroma(L, hh, C);
  if (cm < C) { const k = cm / C; a *= k; b *= k; }
  return oklabToHex({ L, a, b });
}

/** The colours for a choice: { night: { ink, char, char2, char3, glass, scrim }, day: { ink, char, char2, char3 } } */
export function groundColors(g) {
  const { h, c } = norm(g);
  if (c === 0) {
    return { night: { ink: NIGHT.ink.hex, char: NIGHT.char.hex, char2: NIGHT.char2.hex, char3: NIGHT.char3.hex, glass: 'rgba(17,19,28,.72)', scrim: 'rgba(4,5,9,.66)' },
      day: { ink: DAY.ink.hex, char: '#FFFFFF', char2: '#FFFFFF', char3: DAY.char3.hex } };
  }
  const night = {
    ink: layer(NIGHT.ink, h, c), char: layer(NIGHT.char, h, c), char2: layer(NIGHT.char2, h, c), char3: layer(NIGHT.char3, h, c),
  };
  night.glass = rgba(layer(NIGHT.char, h, c, -0.009), 0.72);
  night.scrim = rgba(layer({ hex: '#040509', max: 0.03 }, h, c), 0.66);
  const day = { ink: layer(DAY.ink, h, c), char: '#FFFFFF', char2: '#FFFFFF', char3: layer(DAY.char3, h, c) };
  return { night, day };
}
/** The Night page colour of a choice (what the colour circle shows for the ground). */
export const groundHex = g => groundColors(g).night.ink;

/** The CSS that applies a choice (higher specificity than tokens.css, so its place in <head> does not matter). */
export function groundCSS(g) {
  const { night: n, day: d } = groundColors(g);
  const { h, c } = norm(g);
  return `:root:root{--ink:${n.ink};--char:${n.char};--char-2:${n.char2};--char-3:${n.char3};--glass:${n.glass};--scrim:${n.scrim};--day-ink:${d.ink};--ground-h:${h};--ground-c:${c}}`
    + `:root body.day{--ink:${d.ink};--char:${d.char};--char-2:${d.char2};--char-3:${d.char3}}`;
}

/* ------------------------------------------------------------------ state (browser) */
const hasDOM = typeof document !== 'undefined';
function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; }
}
/** The saved choice, { h, c } (c = 0 → the logo black). */
export function getGround() { const v = read(); return v ? norm(v) : { h: 0, c: 0 }; }
/** True when the person picked something other than the logo black. */
export const isCustom = () => getGround().c > 0;

/** The record the <head> script reads before first paint. */
export function groundRecord(g) {
  const n = norm(g), cols = groundColors(n);
  return { h: n.h, c: n.c, v: VERSION, css: groundCSS(n), ink: cols.night.ink, dayInk: cols.day.ink };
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
    try { if (n.c === 0) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(groundRecord(n))); } catch (e) {}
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
 * Every hue (0..359 step `hStep`) × richness (0..1 step `cStep`): text, muted and gold text against every surface
 * layer, in Night and Day. → { ok, worst: { ratio, theme, text, surface, h, c }, checked, failures: [...] }
 */
export function contrastReport({ hStep = 5, cStep = 0.1, min = AA } = {}) {
  let worst = { ratio: Infinity }, checked = 0; const failures = [];
  for (let h = 0; h < 360; h += hStep) {
    for (let i = 0; i <= Math.round(1 / cStep); i++) {
      const c = Math.min(1, i * cStep);
      const { night, day } = groundColors({ h, c });
      const sets = [['night', night, TEXT_NIGHT, ['ink', 'char', 'char2', 'char3']], ['day', day, TEXT_DAY, ['ink', 'char', 'char2', 'char3']]];
      for (const [theme, surf, texts, layers] of sets) {
        for (const L of layers) for (const [name, fg] of Object.entries(texts)) {
          const r = contrast(fg, surf[L]); checked++;
          if (r < worst.ratio) worst = { ratio: +r.toFixed(2), theme, text: name, surface: L, h, c };
          if (r < min) failures.push({ ratio: +r.toFixed(2), theme, text: name, surface: L, h, c, bg: surf[L] });
        }
      }
    }
  }
  return { ok: !failures.length, worst, checked, failures };
}
