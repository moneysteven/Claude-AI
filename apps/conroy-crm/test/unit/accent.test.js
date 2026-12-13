// accent.* (PHASE-1-BRIEF.md §9.1; ARCHITECTURE.md §4.3): the colour picked from a logo, text on it that stays
// readable, and a dark neutral for a logo with no colour. shared/accent.js is the same module the browser uses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  pickAccent, fixContrast, onAccent, textOn, tint, contrast, hexToOklch, brandColors, normHex,
  DEFAULT_ACCENT, NEUTRAL_ACCENT, SWATCHES, LIGHT_SWATCHES, WHITE,
} from '../../shared/accent.js';
import { readPng, resize, fitSquare } from '../../server/services/png.js';

const fixtures = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures');

// An image made of colour blocks: [[r, g, b, a], share of the pixels], in order.
function blocks(parts, side = 100) {
  const n = side * side;
  const px = new Uint8ClampedArray(n * 4);
  let i = 0;
  for (const [[r, g, b, a = 255], share] of parts) {
    const end = Math.min(n, i + Math.round(share * n));
    for (; i < end; i++) { px[i * 4] = r; px[i * 4 + 1] = g; px[i * 4 + 2] = b; px[i * 4 + 3] = a; }
  }
  return { px, side };
}
const hueOf = (hex) => hexToOklch(hex)[2];
const hueGap = (a, b) => { const d = Math.abs(hueOf(a) - hueOf(b)) % 360; return Math.min(d, 360 - d); };

test('accent.picks_dominant_hue', async () => {
  // Mostly teal, some orange, a transparent background and white and black (which never count).
  const teal = [15, 157, 138], orange = [249, 115, 22];
  const { px, side } = blocks([[[0, 0, 0, 0], 0.3], [teal, 0.35], [[255, 255, 255], 0.1], [orange, 0.12], [[0, 0, 0], 0.13]]);
  const r = pickAccent(px, side, side);
  assert.ok(hueGap(r.raw, '#0f9d8a') < 12, `the teal is picked (got ${r.raw})`);
  assert.ok(hueGap(r.color, '#0f9d8a') < 15, `and stays teal after darkening (got ${r.color})`);
  assert.ok(contrast(r.color, WHITE) >= 4.5, 'white text reads on it');
  assert.equal(r.others.length >= 1, true, 'the orange is offered too');
  assert.ok(hueGap(r.others[0], '#f97316') < 15, `the other colour is the orange (got ${r.others[0]})`);

  // More orange than teal: the orange wins, however the pixels are ordered.
  const swap = blocks([[orange, 0.5], [[0, 0, 0, 0], 0.2], [teal, 0.3]]);
  assert.ok(hueGap(pickAccent(swap.px, swap.side, swap.side).raw, '#f97316') < 12);

  // Chroma counts as well as the number of pixels: a large pale wash loses to a smaller strong colour.
  const wash = blocks([[[214, 222, 236], 0.6], [[200, 30, 40], 0.25], [[0, 0, 0, 0], 0.15]]);
  assert.ok(hueGap(pickAccent(wash.px, wash.side, wash.side).raw, '#c81e28') < 12, 'the strong red, not the pale blue');

  // A colour on a 10° bucket edge is not split in two.
  const edge = blocks([[[30, 140, 220], 0.2], [[40, 120, 230], 0.2], [[230, 60, 60], 0.3]]);
  const e = pickAccent(edge.px, edge.side, edge.side);
  assert.ok(hueGap(e.raw, '#2582dc') < 20, `the two blues together outweigh the red (got ${e.raw})`);

  // The fixture logo (teal mark, orange and dark lines), as the server sees it: the 192 px square.
  const img = await readPng(readFileSync(join(fixtures, 'logo.png')));
  const sq = fitSquare(img.rgba, img.width, img.height, 512);
  const small = resize(sq, 512, 512, 192, 192);
  const f = pickAccent(small, 192, 192);
  assert.ok(hueGap(f.raw, '#0f9d8a') < 15, `logo.png gives teal (got ${f.raw})`);
  assert.ok(contrast(f.color, onAccent(f.color)) >= 4.5);
});

test('accent.contrast_4_5', () => {
  // Every standard swatch, the light ones, and many random colours: once fixed, text on them reads at 4.5 : 1.
  let seed = 42;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const colours = [...SWATCHES, ...LIGHT_SWATCHES, '#ffffff', '#000000', '#ffff00', '#00ff00', '#00ffff', '#ff00ff', '#7f7f7f'];
  for (let i = 0; i < 600; i++) colours.push(`#${Math.floor(rnd() * 0xffffff).toString(16).padStart(6, '0')}`);
  for (const c of colours) {
    const f = fixContrast(c);
    assert.match(f.color, /^#[0-9a-f]{6}$/);
    assert.ok(contrast(f.color, onAccent(f.color)) >= 4.5, `${c} → ${f.color}: text on it`);
    assert.ok(contrast(f.color, WHITE) >= 4.5, `${c} → ${f.color}: as text on a white page`);
    if (contrast(c, WHITE) >= 4.5) {
      assert.equal(f.color, c, `${c} already reads: unchanged`);
      assert.equal(f.adjusted, false);
    } else {
      assert.equal(f.adjusted, true, `${c} needed darkening`);
      // The smallest change that works: a little lighter would fail.
      assert.ok(hexToOklch(f.color)[0] < hexToOklch(c)[0], 'it is darker');
      const [, C] = hexToOklch(c);
      if (C > 0.06) assert.ok(hueGap(c, f.color) < 12, `${c} → ${f.color}: the hue is kept`);
    }
    const b = brandColors(c);
    assert.equal(b.accent, f.color);
    assert.equal(b.onAccent, onAccent(f.color));
    assert.equal(b.tint, tint(f.color));
  }
  // The standards are all ready to use as they are, and the light ones are darkened.
  for (const s of SWATCHES) assert.equal(fixContrast(s).adjusted, false, s);
  for (const s of LIGHT_SWATCHES) assert.equal(fixContrast(s).adjusted, true, s);
  // Text on an accent: white on dark colours, near-black on light ones, whichever reads better.
  assert.equal(textOn('#1d4ed8'), '#ffffff');
  assert.equal(textOn('#fde68a'), '#111827');
  assert.equal(onAccent(DEFAULT_ACCENT), '#ffffff');
  for (const c of colours) {
    const t = textOn(c);
    assert.ok(contrast(c, t) >= contrast(c, t === '#ffffff' ? '#111827' : '#ffffff'));
  }
  // The tint is light (dark text reads on it) and stays the accent's hue.
  for (const s of SWATCHES) {
    assert.ok(contrast(tint(s), '#16191d') >= 4.5, `tint of ${s}`);
    assert.ok(contrast(tint(s), s) >= 3, `the accent shows on its tint (${s})`);
  }
  // Bad input never becomes a colour.
  for (const bad of ['', 'red', '#12345', '#1234567', 'javascript:', null, undefined, '#GGGGGG']) {
    assert.equal(normHex(bad), null);
    assert.equal(fixContrast(bad).color, DEFAULT_ACCENT);
  }
  assert.equal(normHex('#ABCDEF'), '#abcdef');
});

test('accent.greyscale_logo_dark_neutral', async () => {
  // Black, white, greys and transparency: no colour at all.
  const grey = blocks([[[0, 0, 0, 0], 0.4], [[0, 0, 0], 0.2], [[128, 128, 128], 0.2], [[250, 250, 250], 0.1], [[60, 62, 64], 0.1]]);
  const r = pickAccent(grey.px, grey.side, grey.side);
  assert.equal(r.color, NEUTRAL_ACCENT);
  assert.equal(r.color, '#1f2937');
  assert.deepEqual(r.others, []);
  assert.ok(contrast(r.color, onAccent(r.color)) >= 4.5);
  assert.equal(onAccent(r.color), '#ffffff');
  // A completely transparent picture, and an empty one, too.
  assert.equal(pickAccent(new Uint8Array(4 * 16), 4, 4).color, NEUTRAL_ACCENT);
  assert.equal(pickAccent(new Uint8Array(0), 0, 0).color, NEUTRAL_ACCENT);
  // A few stray coloured edge pixels in a black logo are not "its colour"... but a real colour is.
  const stray = blocks([[[20, 20, 20], 0.9], [[200, 20, 20, 100], 0.1]]);   // the red pixels are mostly transparent
  assert.equal(pickAccent(stray.px, stray.side, stray.side).color, NEUTRAL_ACCENT);
  // Before a logo the slate default is used, and it is readable too.
  assert.equal(DEFAULT_ACCENT, '#334155');
  assert.ok(contrast(DEFAULT_ACCENT, WHITE) >= 4.5);
});
