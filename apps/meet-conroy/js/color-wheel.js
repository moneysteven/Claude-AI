// Meet Conroy · the colour circle (CHANGES 0.5): the ONE way to pick a colour anywhere in the app. Never a grid of swatches.
//
//   import { colorWheel } from '../color-wheel.js';
//   const cw = colorWheel({
//     label: 'Background colour',            // shown beside the swatch and spoken: "Background colour, Deep teal"
//     mode: 'ground',                         // 'ground' | 'ink' | 'paper' | 'any'
//     value: { h: 190, c: .6 },               // ground: { h, c } (or a hex); the others: a hex like '#0F3D3E'
//     onInput: (hex, d) => preview(hex),      // live, every frame while the finger / thumb moves
//     onChange: (hex, d) => save(hex),        // chosen (finger lifted, Done, Enter, a valid hex typed, Reset)
//     constrain: hex => hex,                  // optional: your own rule, e.g. hex => ensureContrast(hex, '#FFFFFF', 4.5)
//     resetTo: '#0C0D13',                     // optional: what "Reset" goes back to (default: the starting value; ground: logo black)
//   });
//   host.append(cw);                          // cw.value → hex · cw.detail → { hex, h, c, l, name } · cw.setValue(v) · cw.open() · cw.destroy()
//
// Compact: a 52 px circular swatch with a thin conic hue ring + its label and the colour's plain name (a button).
// Press, hold and move (or press and drag with a mouse): a 240 px wheel blooms around the finger and the colour under it
// previews live (onInput); lift to choose (onChange). A light haptic tick as the colour name changes.
// Tap: the same wheel as a small popover that stays open: drag the thumb, type a hex, Reset, Done.
// Keyboard: Enter/Space opens it; Left/Right change the hue, Up/Down the richness (Shift = bigger steps), Enter or Esc
// closes. The colour is announced as a plain name + hex ("Deep teal, #0F3D3E").
// Modes (round 3 §R3.1: calm colours near the centre, vivid jewel colours in the outer half, the most chroma sRGB allows):
//   ground = the app background. The circle paints EXACTLY the page colour each point gives in the current theme
//            (js/ground.js groundInk): centre = the logo black, the inner half the calm grounds, the outer half royal blue,
//            emerald, ruby, violet, teal, magenta … as bright as white text allows (AA proven by ground.js contrastReport).
//   ink    = any hue kept dark enough to scan and print on light (at least 7:1 on white at the very edge; centre = near black).
//   paper  = kept light (centre = white, a little more tint at the edge).
//   any    = full colour. The edge is each hue's most vivid colour (pure blue, pure red, yellow …: the sRGB cusp); the
//            Lightness slider moves the centre grey and the edge together: lower = deep vivid colours, higher = pastels.
import { oklchToHex, hexToOklch, maxChroma, normHex, colorName, parseHex, cusp, maxChromaFast, darkAtLuminance, luminance, hueFamily } from './color.js';
import { groundInk, CALM } from './ground.js';
import { haptic, announce, reduceMotion, esc } from './ui.js';
import { t } from './i18n.js';

const R_WHEEL = 120;                 // CSS px radius of the wheel (240 px across)
const RES = 128;                     // the wheel is painted at 128 × 128 and scaled up (the colours are smooth)
let uid = 0;

/* ------------------------------------------------------------------ the colour model per mode (h: degrees, r: 0..1, l: lightness for 'any') */
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const isDay = () => typeof document !== 'undefined' && !!document.body && document.body.classList.contains('day');
/** Invert a model that is monotonic in r (lightness rises or falls with r): the r whose colour has lightness l. */
function rForL(fn, h, l) {
  const a = hexToOklch(fn(h, 0)).l, b = hexToOklch(fn(h, 1)).l, up = b >= a;
  if (up ? l <= a : l >= a) return 0;
  if (up ? l >= b : l <= b) return 1;
  let lo = 0, hi = 1;
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2, L = hexToOklch(fn(h, m)).l; if (up ? L < l : L > l) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const INK_EDGE_Y = 0.095;            // luminance ≤ 0.1 → at least 7:1 on white: scannable, and still clear when printed
function inkAt(h, r) {
  if (r <= CALM) { const k = r / CALM, L = 0.18 + 0.06 * k; return oklchToHex({ l: L, c: k * 0.4 * maxChromaFast(L, h), h }); }
  const k = (r - CALM) / (1 - CALM), L = lerp(0.24, Math.max(0.24, darkAtLuminance(INK_EDGE_Y, h, 1).l), k);
  return oklchToHex({ l: L, c: lerp(0.4, 1, k) * maxChromaFast(L, h), h });
}
function paperAt(h, r) {
  if (r <= CALM) { const k = r / CALM, L = 0.985 - 0.02 * k; return oklchToHex({ l: L, c: Math.min(maxChroma(L, h, 0.03), 0.03 * k), h }); }
  const k = (r - CALM) / (1 - CALM), L = 0.965 - 0.025 * k;
  return oklchToHex({ l: L, c: Math.min(maxChroma(L, h, 0.075), lerp(0.03, 0.075, k)), h });
}
const ANY_LO = 0.3, ANY_HI = 0.92;   // the Lightness slider's range (30 – 92)
const anyEdgeL = (h, v) => { const Lc = cusp(h).L; return v <= 0.5 ? lerp(ANY_LO, Lc, v / 0.5) : lerp(Lc, Math.max(Lc, ANY_HI), (v - 0.5) / 0.5); };
const anyL = (h, r, l) => lerp(l, anyEdgeL(h, clamp((l - ANY_LO) / (ANY_HI - ANY_LO), 0, 1)), r);
const MODES = {
  ground: {
    hex: (h, r) => groundInk({ h, c: r }, isDay() ? 'day' : 'night'),
    key: () => `ground:${isDay() ? 'day' : 'night'}`,
    from: v => {
      if (v && typeof v === 'object') return { h: +v.h || 0, r: clamp(+v.c || 0, 0, 1) };
      const n = normHex(v); if (!n || n === '#0C0D13') return { h: 0, r: 0 };
      const o = hexToOklch(n);
      if (o.c <= 0.06 && o.l < 0.2) return { h: o.h, r: CALM * clamp(o.c / 0.06, 0, 1) };
      let lo = CALM, hi = 1; const Y = luminance(n);                   // vivid: match the page's luminance along the hue
      for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (luminance(groundInk({ h: o.h, c: m })) < Y) lo = m; else hi = m; }
      return { h: o.h, r: (lo + hi) / 2 };
    },
  },
  ink: {
    hex: inkAt,
    from: v => { const o = hexToOklch(normHex(v) || '#16151C'); return { h: o.h, r: rForL(inkAt, o.h, o.l) }; },
  },
  paper: {
    hex: paperAt,
    from: v => { const o = hexToOklch(normHex(v) || '#FFFFFF'); return { h: o.h, r: rForL(paperAt, o.h, o.l) }; },
  },
  any: {
    hex: (h, r, l) => { const L = anyL(h, r, l); return oklchToHex({ l: L, c: r * maxChromaFast(L, h), h }); },
    from: v => {
      const o = hexToOklch(normHex(v) || '#E2B85E'), m = maxChromaFast(o.l, o.h);
      const r = m > 1e-4 ? clamp(o.c / m, 0, 1) : 0;
      if (r < 1e-3) return { h: o.h, r: 0, l: clamp(o.l, ANY_LO, ANY_HI) };
      let lo = 0, hi = 1;                                             // the slider position whose circle holds this colour
      for (let i = 0; i < 24; i++) { const k = (lo + hi) / 2; if (anyL(o.h, r, lerp(ANY_LO, ANY_HI, k)) < o.l) lo = k; else hi = k; }
      return { h: o.h, r, l: lerp(ANY_LO, ANY_HI, (lo + hi) / 2) };
    },
  },
};
/** Names a ground has when its page colour is close to grey: it is still named by its hue ("Deep teal", "Pale teal"). */
const NEUTRAL = new Set(['Black', 'White', 'Charcoal', 'Dark grey', 'Grey', 'Light grey', 'Warm white', 'Cream', 'Stone', 'Slate', 'Colour']);

/* the wheel picture, painted once per mode (and lightness for 'any') */
const pictures = new Map();
function picture(mode, l = 0.65) {
  const M = MODES[mode];
  const key = mode === 'any' ? `any:${l.toFixed(2)}` : M.key ? M.key() : mode;
  if (pictures.has(key)) return pictures.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = RES;
  const cx = cv.getContext('2d'), img = cx.createImageData(RES, RES), d = img.data;
  const show = M.hex;                                                 // the circle paints exactly the colour each point gives
  for (let y = 0; y < RES; y++) for (let x = 0; x < RES; x++) {
    const dx = (x + 0.5) / RES * 2 - 1, dy = (y + 0.5) / RES * 2 - 1, dist = Math.hypot(dx, dy);
    if (dist > 1.04) continue;
    const h = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
    const rgb = parseHex(show(h, Math.min(1, dist), l)); const i = (y * RES + x) * 4;
    d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  if (pictures.size > 24) pictures.delete(pictures.keys().next().value);
  pictures.set(key, cv);
  return cv;
}
function wheelEl(mode, l) {
  const w = document.createElement('div');
  w.className = 'cw-wheel';
  w.innerHTML = `<canvas class="cw-wheel__paint" width="${RES}" height="${RES}" aria-hidden="true"></canvas><span class="cw-wheel__rim" aria-hidden="true"></span><span class="cw-wheel__thumb" aria-hidden="true"></span>`;
  paint(w, mode, l);
  return w;
}
function paint(w, mode, l) { const c = w.querySelector('canvas'), cx = c.getContext('2d'); cx.clearRect(0, 0, RES, RES); cx.drawImage(picture(mode, l), 0, 0); }

/**
 * colorWheel({ label, value, mode, onInput, onChange, onCancel, constrain, resetTo }) → HTMLElement (see the top of this file).
 * onCancel(hex, detail): a press-and-move bloom ended without a choice (pointercancel: a call, a system gesture). The
 * colour goes back to what it was before the press, and onInput gets that value too, so a live preview is undone.
 */
export function colorWheel({ label = 'Colour', value, mode = 'any', onInput, onChange, onCancel, constrain, resetTo, compact = false } = {}) {
  if (!MODES[mode]) mode = 'any';
  const M = MODES[mode];
  const id = `cw${++uid}`;
  const s = { h: 0, r: 0, l: 0.65 };
  const set = v => { const f = M.from(v); s.h = f.h; s.r = f.r; if (f.l != null) s.l = Math.min(0.92, Math.max(0.3, f.l)); };
  set(value);
  const resetValue = resetTo ?? (mode === 'ground' ? { h: 0, c: 0 } : value);
  // paint this mode's circle while the page is idle, so the first press or tap opens it at once (no waiting on taps)
  const warm = () => { try { picture(mode, s.l); } catch (_) {} };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(warm, { timeout: 1500 }); else setTimeout(warm, 300);
  let pop = null;                    // the open popover, if any

  const raw = () => M.hex(s.h, s.r, s.l);
  const out = () => { const h = raw(); return normHex(constrain ? constrain(h) : h) || h; };
  // a ground is named for the colour the page really becomes ("Royal blue", "Emerald"); near grey it keeps its hue's name
  // ("Deep teal" in Night, "Pale teal" in Day); the centre is "Logo black"
  const nameOf = h => {
    if (mode !== 'ground') return colorName(h);
    if (s.r < 0.04) return colorName('#0C0D13');
    const n = colorName(h);
    return NEUTRAL.has(n) ? `${isDay() ? 'Pale' : 'Deep'} ${hueFamily(s.h)}` : n;
  };
  let hex = out(), name = nameOf(hex);
  const detail = () => ({ hex, h: Math.round(s.h * 10) / 10, c: Math.round(s.r * 1000) / 1000, l: Math.round(s.l * 1000) / 1000, name, mode });

  const el = document.createElement('div');
  el.className = `cw${compact ? ' cw--compact' : ''}`;
  el.dataset.mode = mode;
  el.innerHTML = `<button type="button" class="cw__btn" aria-haspopup="dialog" aria-expanded="false" aria-labelledby="${id}-l ${id}-n">
      <span class="cw__swatch" aria-hidden="true"><span class="cw__fill"></span></span>
      <span class="cw__text"><span class="cw__label" id="${id}-l">${esc(label)}</span><span class="cw__name" id="${id}-n"></span></span>
    </button>`;
  const btn = el.querySelector('.cw__btn'), fill = el.querySelector('.cw__fill'), nameEl = el.querySelector('.cw__name');

  function render() {
    fill.style.background = hex;
    el.style.setProperty('--cw', hex);
    if (nameEl.dataset.src !== name) { nameEl.textContent = name; nameEl.dataset.src = name; }
    nameEl.title = hex;
  }
  render();

  let lastName = name, raf = 0, pendingInput = false;
  function changed({ commit = false, speak = false } = {}) {
    hex = out(); name = nameOf(hex);
    if (name !== lastName) { lastName = name; haptic(4); }
    render();
    pop?.sync();
    if (!pendingInput) { pendingInput = true; raf = requestAnimationFrame(() => { pendingInput = false; onInput?.(hex, detail()); }); }
    if (commit) { cancelAnimationFrame(raf); pendingInput = false; onInput?.(hex, detail()); onChange?.(hex, detail()); }
    if (speak) say();
  }
  let sayT = 0;
  const say = () => { clearTimeout(sayT); sayT = setTimeout(() => announce(`${t(name)}, ${hex}`), 350); };

  /* ---------------- press, hold and move: the bloom */
  let press = null, bloom = null;
  const HOLD = 180, SLOP = 8;
  btn.addEventListener('pointerdown', e => {
    if (e.button !== 0 || pop) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, type: e.pointerType, t: performance.now(), bloomed: false };
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    press.timer = setTimeout(() => { if (press && !press.bloomed) openBloom(); }, HOLD);
  });
  btn.addEventListener('pointermove', e => {
    if (!press || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (!press.bloomed) {
      if (Math.hypot(dx, dy) > SLOP) {
        if (press.type === 'mouse' || press.type === 'pen') openBloom();
        else { clearTimeout(press.timer); press = null; }          // a quick swipe on a phone is a scroll
      }
      return;
    }
    e.preventDefault();
    bloom.move(e.clientX, e.clientY);
  });
  const end = e => {
    if (!press || (e && e.pointerId !== press.id)) return;
    clearTimeout(press.timer);
    const was = press; press = null;
    if (was.bloomed) {
      const commit = !(e && e.type === 'pointercancel');
      closeBloom(commit);
      if (!commit && was.before) {                                 // cancelled: back to the colour before the press
        Object.assign(s, was.before); hex = out(); name = lastName = nameOf(hex); render();
        cancelAnimationFrame(raf); pendingInput = false;
        onInput?.(hex, detail()); onCancel?.(hex, detail());
      }
      if (e) e.preventDefault(); suppress = performance.now();
    }
  };
  let suppress = 0;
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('lostpointercapture', e => { if (press && press.bloomed) end(e); });
  // once the wheel is out, the finger must not scroll the page
  btn.addEventListener('touchmove', e => { if (press && press.bloomed) e.preventDefault(); }, { passive: false });
  btn.addEventListener('contextmenu', e => { if (press || bloom) e.preventDefault(); });
  btn.addEventListener('click', e => {
    if (performance.now() - suppress < 400) { e.preventDefault(); return; }
    open();
  });

  function thumbXY() { const a = s.h * Math.PI / 180; return [Math.sin(a) * s.r * R_WHEEL, -Math.cos(a) * s.r * R_WHEEL]; }
  function placeThumb(w) {
    const [x, y] = thumbXY();
    w.style.setProperty('--tx', `${x.toFixed(1)}px`); w.style.setProperty('--ty', `${y.toFixed(1)}px`);
    w.style.setProperty('--cw', hex);
  }
  function fromXY(x, y) {
    const d = Math.hypot(x, y), r = Math.min(1, d / R_WHEEL);
    if (r > 0.02) s.h = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
    s.r = r;
  }

  function openBloom() {
    if (!press || press.bloomed) return;
    press.bloomed = true; clearTimeout(press.timer);
    press.before = { ...s };                                      // put back if the press is cancelled
    const w = wheelEl(mode, s.l);
    w.classList.add('cw-wheel--bloom');
    w.setAttribute('aria-hidden', 'true');
    const loupe = document.createElement('span'); loupe.className = 'cw-wheel__loupe'; loupe.setAttribute('aria-hidden', 'true');
    loupe.innerHTML = `<span class="cw-wheel__loupe-dot"></span><span class="cw-wheel__loupe-name"></span>`;
    w.appendChild(loupe);
    document.body.appendChild(w);
    // centre the wheel so the current colour sits under the finger; keep it on screen (above the finger near an edge)
    const [tx, ty] = thumbXY(), m = 10, vw = innerWidth, vh = innerHeight, D = R_WHEEL;
    let cx = press.x - tx, cy = press.y - ty;
    cx = Math.min(vw - D - m, Math.max(D + m, cx)); cy = Math.min(vh - D - m, Math.max(D + m + 40, cy));
    w.style.left = `${cx}px`; w.style.top = `${cy}px`;
    const p0 = [tx, ty], s0 = [press.x, press.y];
    placeThumb(w); updateLoupe();
    haptic(8);
    btn.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => w.classList.add('is-open'));
    let mf = 0, next = null;
    bloom = {
      w,
      move(x, y) {
        next = [x, y];
        if (mf) return;
        mf = requestAnimationFrame(() => {
          mf = 0;
          let px = p0[0] + next[0] - s0[0], py = p0[1] + next[1] - s0[1];
          const d = Math.hypot(px, py); if (d > D) { px *= D / d; py *= D / d; }
          fromXY(px, py); changed(); placeThumb(w); updateLoupe();
        });
      },
      cancel() { cancelAnimationFrame(mf); },
    };
    function updateLoupe() { loupe.style.setProperty('--cw', hex); loupe.querySelector('.cw-wheel__loupe-name').textContent = t(name); }
  }
  function closeBloom(commit) {
    if (!bloom) return;
    const { w } = bloom; bloom.cancel(); bloom = null;
    btn.setAttribute('aria-expanded', 'false');
    if (commit) changed({ commit: true, speak: true });
    w.classList.remove('is-open'); w.classList.add('is-closing');
    setTimeout(() => w.remove(), reduceMotion() ? 0 : 200);
  }

  /* ---------------- tap: the popover */
  function open() {
    if (pop) return;
    const before = { h: s.h, r: s.r, l: s.l };
    const layer = document.createElement('div');
    layer.className = 'cw-pop-layer';
    layer.innerHTML = `<div class="cw-pop__catch" aria-hidden="true"></div>
      <div class="cw-pop" role="dialog" aria-labelledby="${id}-pt" aria-describedby="${id}-ph">
        <div class="cw-pop__head">
          <span class="cw-pop__chip" aria-hidden="true"></span>
          <div class="cw-pop__titles"><p class="cw-pop__title" id="${id}-pt">${esc(label)}</p><p class="cw-pop__name"><span data-name></span> <span class="cw-pop__hex" translate="no" data-hex></span></p></div>
        </div>
        <div class="cw-pop__wheel"></div>
        <p class="sr-only" id="${id}-ph">Left and Right change the colour. Up and Down change how rich it is. Enter or Escape closes.</p>
        ${mode === 'any' ? `<div class="cw-pop__light"><label class="label" for="${id}-lt">Lightness</label><input class="cw-range" type="range" id="${id}-lt" min="30" max="92" step="1"></div>` : ''}
        <div class="cw-pop__row">
          <label class="label" for="${id}-hx">Hex</label>
          <input class="input cw-pop__hexin" id="${id}-hx" type="text" inputmode="text" autocomplete="off" spellcheck="false" maxlength="7" translate="no">
        </div>
        <div class="cw-pop__actions">
          <button type="button" class="btn btn--quiet btn--sm" data-reset>Reset</button>
          <button type="button" class="btn btn--solid btn--sm" data-done>Done</button>
        </div>
      </div>`;
    const panel = layer.querySelector('.cw-pop'), host = layer.querySelector('.cw-pop__wheel');
    const w = wheelEl(mode, s.l);
    w.tabIndex = 0;
    w.setAttribute('role', 'slider');
    w.setAttribute('aria-label', label);
    w.setAttribute('aria-describedby', `${id}-ph`);
    w.setAttribute('aria-valuemin', '0'); w.setAttribute('aria-valuemax', '360');
    host.appendChild(w);
    document.body.appendChild(layer);
    const hexIn = layer.querySelector(`#${id}-hx`), lt = layer.querySelector(`#${id}-lt`);
    const nameOut = layer.querySelector('[data-name]'), hexOut = layer.querySelector('[data-hex]'), chip = layer.querySelector('.cw-pop__chip');

    function sync() {
      placeThumb(w);
      chip.style.background = hex;
      nameOut.textContent = name; hexOut.textContent = hex;
      if (document.activeElement !== hexIn) hexIn.value = hex;
      if (lt && document.activeElement !== lt) lt.value = Math.round(s.l * 100);
      w.setAttribute('aria-valuenow', String(Math.round(s.h)));
      w.setAttribute('aria-valuetext', `${t(name)}, ${hex}`);
    }
    // position next to the swatch (below if there is room, else above), always on screen
    function place() {
      const b = btn.getBoundingClientRect(), pw = panel.offsetWidth, ph = panel.offsetHeight, m = 12;
      let top = b.bottom + 10; if (top + ph > innerHeight - m) top = Math.max(m, b.top - ph - 10);
      if (top + ph > innerHeight - m) top = Math.max(m, innerHeight - ph - m);
      const rtl = document.documentElement.dir === 'rtl';
      let left = rtl ? b.right - pw : b.left; left = Math.min(innerWidth - pw - m, Math.max(m, left));
      panel.style.left = `${left}px`; panel.style.top = `${top}px`;
    }
    sync(); place();
    requestAnimationFrame(() => layer.classList.add('is-open'));
    btn.setAttribute('aria-expanded', 'true');
    w.focus({ preventScroll: true });

    // drag the thumb (pointer capture, rAF, no jank; touch-action:none on the wheel only)
    let drag = null, mf = 0, next = null;
    const at = (x, y) => { const r = w.getBoundingClientRect(); return [x - (r.left + r.width / 2), y - (r.top + r.height / 2)]; };
    w.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault(); w.focus({ preventScroll: true });
      drag = e.pointerId; try { w.setPointerCapture(e.pointerId); } catch (_) {}
      w.classList.add('is-dragging');
      const [x, y] = at(e.clientX, e.clientY); fromXY(x, y); changed();
    });
    w.addEventListener('pointermove', e => {
      if (drag !== e.pointerId) return;
      next = [e.clientX, e.clientY];
      if (mf) return;
      mf = requestAnimationFrame(() => { mf = 0; const [x, y] = at(next[0], next[1]); fromXY(x, y); changed(); });
    });
    const up = e => { if (drag !== e.pointerId) return; drag = null; cancelAnimationFrame(mf); mf = 0; w.classList.remove('is-dragging'); changed({ commit: true, speak: true }); };
    w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);

    w.addEventListener('keydown', e => {
      const big = e.shiftKey;
      const k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowLeft') { s.h = (s.h + (k === 'ArrowRight' ? 1 : -1) * (big ? 30 : 6) + 360) % 360; if (s.r < 0.05) s.r = 0.5; }
      else if (k === 'ArrowUp' || k === 'ArrowDown') { s.r = Math.min(1, Math.max(0, s.r + (k === 'ArrowUp' ? 1 : -1) * (big ? 0.2 : 0.05))); }
      else if (k === 'Home') { s.r = 0; }
      else if (k === 'End') { s.r = 1; }
      else return;
      e.preventDefault(); changed({ commit: true, speak: true });
    });
    lt?.addEventListener('input', () => {
      s.l = Math.min(0.92, Math.max(0.3, Number(lt.value) / 100));
      paint(w, mode, s.l); changed();
    });
    lt?.addEventListener('change', () => changed({ commit: true, speak: true }));
    hexIn.addEventListener('input', () => {
      const n = normHex(hexIn.value.startsWith('#') ? hexIn.value : '#' + hexIn.value);
      if (!n || hexIn.value.replace('#', '').length < 6) return;
      set(n); if (mode === 'any') paint(w, mode, s.l);
      changed({ commit: true, speak: true });
    });
    hexIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); close(); } });
    layer.querySelector('[data-reset]').addEventListener('click', () => {
      set(resetValue); if (mode === 'any') paint(w, mode, s.l);
      changed({ commit: true, speak: true });
    });
    layer.querySelector('[data-done]').addEventListener('click', () => close());
    layer.querySelector('.cw-pop__catch').addEventListener('pointerdown', e => { e.preventDefault(); close(); });
    // Esc / Enter close (capture on window, so a sheet underneath does not also close)
    const onKey = e => {
      if (e.key === 'Escape' || (e.key === 'Enter' && e.target === w)) { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Tab') {             // keep Tab inside the popover while it is open
        const f = [...panel.querySelectorAll('[tabindex="0"],button,input')].filter(x => !x.disabled);
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    };
    addEventListener('keydown', onKey, true);
    const onResize = () => place();
    addEventListener('resize', onResize);
    addEventListener('scroll', onResize, { passive: true, capture: true });
    function close() {
      if (!pop) return;
      removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize); removeEventListener('scroll', onResize, { capture: true });
      pop = null;
      btn.setAttribute('aria-expanded', 'false');
      if (s.h !== before.h || s.r !== before.r || s.l !== before.l) { onChange?.(hex, detail()); }
      layer.classList.remove('is-open'); layer.classList.add('is-closing');
      setTimeout(() => layer.remove(), reduceMotion() ? 0 : 180);
      if (btn.isConnected) btn.focus({ preventScroll: true });
    }
    pop = { sync, close, repaint: () => paint(w, mode, s.l) };
    say();
  }

  /* ---------------- element API */
  Object.defineProperties(el, {
    value: { get: () => hex },
    detail: { get: detail },
  });
  el.setValue = (v, { silent = true } = {}) => { set(v); hex = out(); name = lastName = nameOf(hex); render(); pop?.sync(); if (!silent) { onInput?.(hex, detail()); onChange?.(hex, detail()); } };
  el.open = open;
  el.close = () => pop?.close();
  // a ground follows the theme: Night and Day paint different page colours for the same place on the circle
  const themeAC = new AbortController();
  if (mode === 'ground') {
    document.addEventListener('mc:theme', () => requestAnimationFrame(() => {
      hex = out(); name = lastName = nameOf(hex); render();
      if (pop) { pop.repaint(); pop.sync(); }
    }), { signal: themeAC.signal });
  }
  el.destroy = () => { themeAC.abort(); pop?.close(); closeBloom(false); };
  return el;
}

/** The colour a mode gives at a point of the wheel (for screens that want "Surprise me": a random tasteful pick). */
export function wheelColor(mode, { h = Math.random() * 360, c = 0.5 + Math.random() * 0.45, l = 0.62 } = {}) {
  return (MODES[mode] || MODES.any).hex(h, c, l);
}
