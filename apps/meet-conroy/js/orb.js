// Meet Conroy · the Conroy mark: <conroy-mark size="160" state="idle"></conroy-mark>
// The owner's real emblem (gold C + neural brain) in a radial mask, with a canvas layer of neural light on top.
//   idle      slow breathing glow, a few orbiting sparks (like the logo's light trails)
//   listening blue ripples from the brain
//   thinking  the brain's nodes light up in travelling pulses, blue → violet; the orbit speeds up
//   speaking  the centre spark pulses with the words (call el.speak(level 0..1) per audio frame, or let it idle-talk)
//   success   a gold glint sweeps across the C (el.success() plays it once, then returns to the previous state)
// DPR-aware, one shared rAF loop, paused off-screen and when the tab is hidden, static emblem under reduced motion.
// Thinking keeps the shared 1.6 s beat; under 100 px a thinking mark shows the Thinking Brain's CSS light (js/thinking.js)
// instead of its canvas, and that light fades slowly under reduced motion. watchVisible() is the one IntersectionObserver.
// Attributes: size (px), state, static (no canvas), label (makes it role="img" with that name; otherwise aria-hidden).

const PAD = 0.2;                                   // canvas extends 20% beyond the emblem on each side
export const GEO = {                               // emblem-normalised geometry, measured on assets/brand/emblem-*.webp
  spark: [0.545, 0.503],
  brain: { cx: 0.553, cy: 0.47, rx: 0.245, ry: 0.19 },
  lobe: { cx: 0.61, cy: 0.635, rx: 0.1, ry: 0.055 },
  ring: { cx: 0.533, cy: 0.502, r0: 0.30, r1: 0.435, gapFrom: -40, gapTo: 36 },
  orbit: { cx: 0.52, cy: 0.565, rx: 0.5, ry: 0.12, rot: -14 },
};
export const COLORS = { electric: [79, 180, 255], violet: [185, 140, 255], spark: [255, 246, 224], gold: [243, 213, 140] };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
const reduce = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const asset = p => new URL('../' + p, import.meta.url).href;

/* ------------------------------------------------------------------ the brain's node graph (deterministic) */
let graphCache = null;
export function brainGraph() {
  if (graphCache) return graphCache;
  let seed = 7; const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const nodes = [];
  const place = (e, n, minD) => {
    let tries = 0;
    while (n > 0 && tries++ < 4000) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd());
      const x = e.cx + Math.cos(a) * r * e.rx, y = e.cy + Math.sin(a) * r * e.ry;
      if (nodes.every(p => Math.hypot(p.x - x, p.y - y) > minD)) { nodes.push({ x, y }); n--; }
    }
  };
  place(GEO.brain, 40, 0.042); place(GEO.lobe, 6, 0.04);
  const [sx, sy] = GEO.spark, x0 = GEO.brain.cx - GEO.brain.rx, span = GEO.brain.rx * 2;
  nodes.forEach((n, i) => { n.i = i; n.d = Math.hypot(n.x - sx, n.y - sy); n.t = Math.max(0, Math.min(1, (n.x - x0) / span)); n.c = mix(COLORS.electric, COLORS.violet, n.t); });
  const seen = new Set(), edges = [];
  nodes.forEach(a => {
    nodes.filter(b => b !== a).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y)).slice(0, 3).forEach(b => {
      const k = a.i < b.i ? `${a.i}-${b.i}` : `${b.i}-${a.i}`; if (seen.has(k)) return; seen.add(k);
      const [p, q] = a.d <= b.d ? [a, b] : [b, a];               // edges run outward from the spark
      edges.push({ a: p, b: q, d: p.d, len: Math.hypot(q.x - p.x, q.y - p.y), c: mix(p.c, q.c, .5) });
    });
  });
  const maxD = Math.max(...nodes.map(n => n.d));
  graphCache = { nodes, edges, maxD };
  return graphCache;
}

/* ------------------------------------------------------------------ drawing primitives (also used by the launch) */
/** The white-gold centre spark with a soft cross flare. amp 0..1 */
export function drawSpark(c, x, y, r, amp = .3, alpha = 1) {
  const R = r * (1 + amp * 1.1);
  const g = c.createRadialGradient(x, y, 0, x, y, R * 3.2);
  g.addColorStop(0, rgba([255, 255, 255], alpha)); g.addColorStop(.18, rgba(COLORS.spark, .9 * alpha));
  g.addColorStop(.45, rgba(COLORS.gold, .35 * alpha)); g.addColorStop(1, rgba(COLORS.gold, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, R * 3.2, 0, Math.PI * 2); c.fill();
  c.lineCap = 'round';
  const flare = (dx, dy, len, a) => {
    const lg = c.createLinearGradient(x - dx * len, y - dy * len, x + dx * len, y + dy * len);
    lg.addColorStop(0, rgba(COLORS.spark, 0)); lg.addColorStop(.5, rgba(COLORS.spark, a)); lg.addColorStop(1, rgba(COLORS.spark, 0));
    c.strokeStyle = lg; c.lineWidth = Math.max(1, R * .22); c.beginPath(); c.moveTo(x - dx * len, y - dy * len); c.lineTo(x + dx * len, y + dy * len); c.stroke();
  };
  flare(1, 0, R * (5 + amp * 4), .55 * alpha); flare(0, 1, R * (3 + amp * 3), .4 * alpha);
}
/** A light comet on the orbit ellipse at angle th (radians), with a tail. S = emblem px size, X/Y map emblem units → px. */
export function drawComet(c, X, Y, S, th, { tail = 12, step = .04, size = 1, alpha = 1, color = COLORS.spark } = {}) {
  const o = GEO.orbit, rot = o.rot * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot);
  for (let k = tail; k >= 0; k--) {
    const a = th - k * step, ex = o.rx * Math.cos(a), ey = o.ry * Math.sin(a);
    const u = o.cx + ex * cr - ey * sr, v = o.cy + ex * sr + ey * cr;
    const behind = Math.sin(a) < 0 ? .35 : 1;                    // dimmer on the far side of the C
    const f = 1 - k / (tail + 1), r = Math.max(.6, S * .0075 * size * (0.35 + .65 * f));
    c.fillStyle = rgba(color, alpha * behind * f * (k === 0 ? 1 : .55));
    c.beginPath(); c.arc(X(u), Y(v), r, 0, Math.PI * 2); c.fill();
    if (k === 0) { c.fillStyle = rgba(COLORS.electric, .25 * alpha * behind); c.beginPath(); c.arc(X(u), Y(v), r * 3.2, 0, Math.PI * 2); c.fill(); }
  }
}
/** The gold glint sweeping across the C. g = progress 0..1 */
export function drawGlint(c, X, Y, S, g, alpha = 1) {
  const R = GEO.ring, cx = X(R.cx), cy = Y(R.cy), d2r = Math.PI / 180;
  c.save();
  c.beginPath(); c.arc(cx, cy, R.r1 * S, R.gapTo * d2r, (360 + R.gapFrom) * d2r, false); c.arc(cx, cy, R.r0 * S, (360 + R.gapFrom) * d2r, R.gapTo * d2r, true); c.closePath(); c.clip();
  const dir = [Math.cos(35 * d2r), Math.sin(35 * d2r)], L = .62 * S;
  const lg = c.createLinearGradient(cx - dir[0] * L, cy - dir[1] * L, cx + dir[0] * L, cy + dir[1] * L);
  const f = Math.max(0, Math.min(1, -0.15 + g * 1.3)), s = v => Math.max(0, Math.min(1, v));
  lg.addColorStop(0, rgba(COLORS.spark, 0)); lg.addColorStop(s(f - .12), rgba(COLORS.gold, 0)); lg.addColorStop(s(f - .03), rgba(COLORS.gold, .55 * alpha));
  lg.addColorStop(s(f), rgba([255, 255, 255], .95 * alpha)); lg.addColorStop(s(f + .03), rgba(COLORS.gold, .55 * alpha)); lg.addColorStop(s(f + .12), rgba(COLORS.gold, 0)); lg.addColorStop(1, rgba(COLORS.spark, 0));
  c.fillStyle = lg; c.fillRect(cx - S, cy - S, S * 2, S * 2);
  c.restore();
}
/** Brain glow behind the light. */
function drawGlow(c, X, Y, S, a, tint = 0) {
  const b = GEO.brain, x = X(b.cx), y = Y(b.cy + .02), r = S * .36;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(mix(COLORS.electric, COLORS.violet, tint), a)); g.addColorStop(.6, rgba(COLORS.violet, a * .45)); g.addColorStop(1, rgba(COLORS.violet, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

/* ------------------------------------------------------------------ shared ticker */
// Low-end phones draw every other frame (30 a second): little memory, few cores, or Data Saver (thinking-brain.md 4.2).
// Safari reports no memory, so iPhones keep 60.
const LOW_END = (() => { try { const n = navigator; return (n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4) || !!n.connection?.saveData; } catch (e) { return false; } })();
const BEAT = 1.6;                                 // the thinking beat in seconds, shared with the CSS brains (js/thinking.js)
const live = new Set(); let raf = 0, odd = false;
function frame(now) {
  raf = 0; if (document.hidden) return;
  let any = false;
  odd = !odd;
  live.forEach(m => { if (m._visible && !m._light) { if (!LOW_END || odd) m._draw(now / 1000); any = true; } });
  if (any) raf = requestAnimationFrame(frame);
}
function kick() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
document.addEventListener('visibilitychange', () => { kick(); live.forEach(m => m._pause?.()); });
/* ONE IntersectionObserver for every mark and every Thinking Brain on the page (40 px margin). */
const watchers = new WeakMap();
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
  const cb = watchers.get(e.target);
  if (cb) cb(e.isIntersecting); else { e.target._visible = e.isIntersecting; if (e.isIntersecting) kick(); }
}), { rootMargin: '40px' }) : null;
/** watchVisible(el, visible => …) → unwatch(). Calls back when el comes on or goes off screen (at once with true without an observer). */
export function watchVisible(el, cb) {
  if (!io) { cb(true); return () => {}; }
  watchers.set(el, cb); io.observe(el);
  return () => { watchers.delete(el); io.unobserve(el); };
}
/* the CSS light for small marks (under 100 px) while thinking: the Thinking Brain's layers, no canvas (js/thinking.js) */
let lightArt = null;
const BEAT_ANIMS = /^(tbGlow|tbHalo|tbFade|cmBreathe)$/;
/**
 * Put an element's brain layers on the page's one 1.6 s beat (TB-1): --tb-sync is the negative delay that makes a layer
 * started at time S read the page clock (S mod 1.6 s). Until the layers exist, a first guess from now; then, once a layer
 * has a start time, the exact value. Layers that only appear later (a mark in a bar that was hidden) are waited for, a
 * frame at a time, for up to 1.5 s; after that, coming back on screen re-joins the beat (watchVisible).
 */
export function syncBeat(el) {
  if (!el) return;
  const set = ms => { el.style.setProperty('--tb-sync', -(ms % (BEAT * 1000)) / 1000 + 's'); el.style.setProperty('--tb-sync-slow', -(ms % (BEAT * 2000)) / 1000 + 's'); };
  const find = () => el.getAnimations?.({ subtree: true }).find(x => BEAT_ANIMS.test(x.animationName || ''));
  if (!find()) set(performance.now());
  const my = (el._beatRun = (el._beatRun || 0) + 1);
  let tries = 0;
  const fix = () => {
    if (my !== el._beatRun || !el.isConnected) return;
    const a = find();
    if (!a) { if (++tries < 90) requestAnimationFrame(fix); return; }
    a.ready.then(() => { if (my === el._beatRun && a.startTime != null) set(Number(a.startTime)); }).catch(() => {});
  };
  requestAnimationFrame(() => requestAnimationFrame(fix));
}

/* ------------------------------------------------------------------ the element */
const STATES = ['idle', 'listening', 'thinking', 'speaking', 'success'];
class ConroyMark extends HTMLElement {
  static get observedAttributes() { return ['state', 'size', 'label']; }
  constructor() { super(); this._visible = false; this._level = 0; this._levelAt = 0; this._t0 = 0; this._prev = 'idle'; }
  connectedCallback() {
    if (!this._built) this._build();
    this._sync();
    const watch = !this._static || this._light;
    if (watch) this._unwatch = watchVisible(this, vis => { const was = this._visible; this._visible = vis; this._pause(); if (vis) { kick(); if (!was && this._light) syncBeat(this); } });
    if (!this._static) live.add(this);
  }
  disconnectedCallback() { live.delete(this); this._unwatch?.(); this._unwatch = null; this._ro?.disconnect(); this._built = false; this._light = false; this.innerHTML = ''; }
  /** the CSS light pauses off screen and in the background, and re-joins the beat when it comes back */
  _pause() {
    if (!this._light) return;
    const paused = document.hidden || this._visible === false, was = this.hasAttribute('data-paused');
    this.toggleAttribute('data-paused', paused);
    if (was && !paused) { this.setAttribute('data-restart', ''); void this.offsetWidth; this.removeAttribute('data-restart'); syncBeat(this); }
  }
  attributeChangedCallback(name, old, val) {
    if (!this._built) return;
    if (name === 'state' && val === 'success' && old !== 'success') { this._prev = STATES.includes(old) && old !== 'success' ? old : 'idle'; this._t0 = performance.now() / 1000; }
    this._sync();
  }
  get state() { return STATES.includes(this.getAttribute('state')) ? this.getAttribute('state') : 'idle'; }
  set state(v) { this.setAttribute('state', STATES.includes(v) ? v : 'idle'); }
  /** Play the gold glint once, then return to the previous state. */
  success() { this.setAttribute('state', 'success'); }
  /** Feed a speaking level 0..1 (e.g. from an AnalyserNode). Without calls, "speaking" animates by itself. */
  speak(level = .6) { this._level = Math.max(0, Math.min(1, level)); this._levelAt = performance.now(); }

  _build() {
    this._built = true;
    this._static = this.hasAttribute('static') || reduce();
    const px = Number(this.getAttribute('size')) || 0;
    this.innerHTML = `<img class="cm__img" alt="" decoding="async" draggable="false" width="${px || 256}" height="${px || 256}"
      src="${asset('assets/brand/emblem-256.webp')}"
      srcset="${asset('assets/brand/emblem-256.webp')} 256w, ${asset('assets/brand/emblem-512.webp')} 512w, ${asset('assets/brand/emblem-1024.webp')} 1024w"
      sizes="${px ? px + 'px' : '160px'}">${this._static ? '' : '<canvas class="cm__canvas" aria-hidden="true"></canvas>'}`;
    if (!this._static) {
      this._canvas = this.querySelector('canvas'); this._ctx = this._canvas.getContext('2d');
      const fit = () => {
        const w = this.clientWidth || px || 120, dpr = Math.min(2, window.devicePixelRatio || 1);
        const W = Math.max(8, Math.round(w * (1 + PAD * 2) * dpr));
        if (this._canvas.width !== W) { this._canvas.width = this._canvas.height = W; }
        this._W = W; this._dpr = dpr;
      };
      fit();
      if ('ResizeObserver' in window) { this._ro = new ResizeObserver(fit); this._ro.observe(this); }
    }
  }
  _sync() {
    const px = Number(this.getAttribute('size')); if (px) this.style.setProperty('--cm-size', px + 'px');
    // under 100 px a thinking mark shows the CSS light (glow, halo, spark; the network rings from 44 px) instead of its
    // canvas, on the shared 1.6 s beat; it fades slowly under reduced motion. Static marks never light up.
    const light = this.state === 'thinking' && !this.hasAttribute('static') && (px || this.clientWidth || 120) < 100;
    if (light !== !!this._light) {
      this._light = light;
      this.toggleAttribute('data-light', light);
      if (light) {
        if (!this.querySelector('.tb__glow')) this._addLight(px || this.clientWidth || 40);
        syncBeat(this);
        if (!this._unwatch) this._unwatch = watchVisible(this, vis => { const was = this._visible; this._visible = vis; this._pause(); if (vis) { kick(); if (!was && this._light) syncBeat(this); } });
        this._ctx?.clearRect(0, 0, this._W || 0, this._W || 0);
      }
    } else if (light && this.hasAttribute('data-restart')) syncBeat(this);
    if (this.state === 'thinking' && !light) syncBeat(this);      // the big mark's halo keeps the same beat
    const label = this.getAttribute('label');
    if (label) { this.setAttribute('role', 'img'); this.setAttribute('aria-label', label); this.removeAttribute('aria-hidden'); }
    else { this.setAttribute('aria-hidden', 'true'); this.removeAttribute('role'); }
    kick();
  }
  _addLight(px) {
    if (!lightArt) lightArt = import('./thinking.js');
    lightArt.then(m => {
      if (!this._built || this.querySelector('.tb__glow')) return;
      const tmp = document.createElement('template');
      tmp.innerHTML = m.brainArtHTML({ size: px >= 44 ? 'medium' : 'small', px, img: false });
      const halo = tmp.content.querySelector('.tb__halo');
      this.prepend(halo); this.append(tmp.content);
      syncBeat(this);
    }).catch(() => {});
  }
  _draw(t) {
    const c = this._ctx; if (!c || !this._W) return;
    const W = this._W, S = W / (1 + PAD * 2), X = u => (u + PAD) * S, Y = X, k = this._dpr || 1;
    const st = this.state;
    c.clearRect(0, 0, W, W);
    c.globalCompositeOperation = 'lighter';
    const G = brainGraph();

    // speaking level: fed by speak(), or a natural-looking talk rhythm
    let amp = .12 + .08 * Math.sin(t * 2.3);
    if (st === 'speaking') {
      amp = performance.now() - this._levelAt < 220 ? this._level
        : Math.max(0, Math.min(1, .35 + .45 * Math.sin(t * 9.3) * Math.sin(t * 3.1 + 1.2) + .2 * Math.sin(t * 17)));
    }
    // thinking keeps the 1.6 s beat of the CSS brains: the glow is lowest at 0 and fullest at 0.8 s of each beat
    const beat = (t % BEAT) / BEAT, swell = .5 - .5 * Math.cos(Math.PI * 2 * beat);
    const glow = { idle: .10 + .05 * Math.sin(t * 1.1), listening: .2 + .05 * Math.sin(t * 3), thinking: .16 + .14 * swell, speaking: .14 + amp * .16, success: .1 }[st];
    drawGlow(c, X, Y, S, glow, st === 'thinking' ? swell : 0);

    if (st === 'listening') {
      for (let i = 0; i < 3; i++) {
        const ph = ((t * .8) + i / 3) % 1, r = S * (.1 + .48 * ph);
        c.strokeStyle = rgba(COLORS.electric, (1 - ph) * .6); c.lineWidth = Math.max(1, 1.6 * k * (1 - ph * .5));
        c.beginPath(); c.arc(X(GEO.brain.cx), Y(GEO.brain.cy + .02), r, 0, Math.PI * 2); c.stroke();
      }
    }
    if (st === 'thinking') {
      // one wave per 1.6 s beat, travelling outward from the spark: the inner network peaks at about 0.48 s, the outer
      // at about 0.88 s, as the CSS rings do (each line lights for 0.6 s; no point brightens more than once a second)
      const at = t % BEAT, win = .6, peakAt = d => .48 + .4 * Math.min(1, d / G.maxD);
      c.lineCap = 'round';
      G.edges.forEach(e => {
        const ph = ((at - peakAt(e.d) + win / 2) % BEAT + BEAT) % BEAT / win;
        if (ph > 1) return;
        const a = Math.sin(Math.PI * ph);
        c.strokeStyle = rgba(e.c, .55 * a); c.lineWidth = Math.max(.8, 1.1 * k);
        c.beginPath(); c.moveTo(X(e.a.x), Y(e.a.y)); c.lineTo(X(e.b.x), Y(e.b.y)); c.stroke();
        const px = e.a.x + (e.b.x - e.a.x) * ph, py = e.a.y + (e.b.y - e.a.y) * ph;
        c.fillStyle = rgba(COLORS.spark, .9 * a); c.beginPath(); c.arc(X(px), Y(py), Math.max(.8, 1.4 * k), 0, Math.PI * 2); c.fill();
      });
      G.nodes.forEach(n => {
        const ph = ((at - peakAt(n.d)) % BEAT + BEAT) % BEAT;
        if (ph > .3) return;
        const a = 1 - ph / .3;
        c.fillStyle = rgba(n.c, .7 * a); c.beginPath(); c.arc(X(n.x), Y(n.y), Math.max(1.2, S * .012 * (1 + a)), 0, Math.PI * 2); c.fill();
      });
    } else if (st !== 'success') {
      // idle twinkle: three nodes at a time breathe
      for (let i = 0; i < 3; i++) {
        const slot = Math.floor(t / 1.7 + i * .33), n = G.nodes[(slot * 17 + i * 11) % G.nodes.length], ph = (t / 1.7 + i * .33) % 1;
        const a = Math.sin(Math.PI * ph) * .55;
        c.fillStyle = rgba(n.c, a); c.beginPath(); c.arc(X(n.x), Y(n.y), Math.max(1, S * .011), 0, Math.PI * 2); c.fill();
      }
    }

    // orbiting sparks
    const speed = { idle: .1, listening: .14, thinking: .42, speaking: .16, success: .12 }[st], count = st === 'thinking' ? 3 : 2;
    for (let i = 0; i < count; i++) drawComet(c, X, Y, S, Math.PI * 2 * (t * speed + i / count), { tail: st === 'thinking' ? 16 : 11, step: st === 'thinking' ? .05 : .035, alpha: .9 });

    // centre spark
    drawSpark(c, X(GEO.spark[0]), Y(GEO.spark[1]), S * .018, amp, st === 'speaking' ? 1 : .8);

    if (st === 'success') {
      const g = t - this._t0;
      drawGlint(c, X, Y, S, Math.min(1, g / .9));
      const ga = Math.max(0, 1 - g / 1.1);
      const rg = c.createRadialGradient(X(.5), Y(.5), 0, X(.5), Y(.5), S * .55);
      rg.addColorStop(0, rgba(COLORS.gold, .25 * ga)); rg.addColorStop(1, rgba(COLORS.gold, 0));
      c.fillStyle = rg; c.fillRect(0, 0, W, W);
      if (g > 1.15) this.setAttribute('state', this._prev || 'idle');
    }
    c.globalCompositeOperation = 'source-over';
  }
}
if (!customElements.get('conroy-mark')) customElements.define('conroy-mark', ConroyMark);

/** Make a mark from JS: createMark({ size: 160, state: 'thinking', label: 'Conroy is thinking' }) */
export function createMark({ size = 120, state = 'idle', label = '', isStatic = false } = {}) {
  const el = document.createElement('conroy-mark');
  el.setAttribute('size', size); el.setAttribute('state', state);
  if (label) el.setAttribute('label', label);
  if (isStatic) el.setAttribute('static', '');
  return el;
}
