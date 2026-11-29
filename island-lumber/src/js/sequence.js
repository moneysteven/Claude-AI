// Scroll-scrubbed image sequences (3.4, 4.9). A full-viewport 2D canvas draws the current frame with
// object-fit: cover maths into the window's full-size rect; a clip-path inset is the window (the
// canvas is never resized). Frames load with fetch + createImageBitmap: the first 12 early, the rest
// in idle batches of 8. While a frame is missing, the nearest loaded one is drawn (never a blank).
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MODE, DATA, $$, clamp, lerp, idle } from './util.js';

export function createSequence(name, canvas) {
  const meta = DATA.seq?.[name];
  if (!meta || !canvas) return null;
  const variant = innerWidth < 900 || MODE.coarse ? 'mobile' : 'desktop';
  const info = meta[variant] || meta.desktop || meta.mobile;
  const step = MODE.lite ? 2 : 1; // lite: every second frame (37 for the walk)
  const frames = [];
  for (let n = meta.first; n <= meta.last; n += step) frames.push(n);
  // A frame's URL; the single-file preview lists them instead (data URLs).
  const url = (n) => (info.list ? info.list[n - meta.first] : `${info.base}${String(n).padStart(meta.pad, '0')}.webp`);
  const bitmaps = new Array(frames.length).fill(null);
  const pending = new Map();
  const ctx = canvas.getContext('2d', { alpha: true });
  let wanted = 0;
  let drawn = -1;
  let target = { x: 0, y: 0, w: 1, h: 1 };
  let dpr = 1;

  function load(i) {
    if (bitmaps[i]) return Promise.resolve();
    if (pending.has(i)) return pending.get(i);
    const p = fetch(url(frames[i]))
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(r.status))))
      .then((blob) => createImageBitmap(blob))
      .then((bm) => {
        bitmaps[i] = bm;
        pending.delete(i);
        if (Math.abs(i - wanted) <= Math.abs(drawn - wanted) || drawn < 0) render(true);
      })
      .catch(() => { pending.delete(i); });
    pending.set(i, p);
    return p;
  }
  const preload = (n = 12) => Promise.all(frames.slice(0, n).map((_, i) => load(i)));
  function loadRest(batch = 8) {
    let i = 0;
    const next = () => {
      const chunk = [];
      while (chunk.length < batch && i < frames.length) { if (!bitmaps[i]) chunk.push(load(i)); i++; }
      if (chunk.length) Promise.all(chunk).then(() => idle(next, 400));
    };
    idle(next, 400);
  }
  function nearest(i) {
    if (bitmaps[i]) return i;
    for (let d = 1; d < frames.length; d++) {
      if (bitmaps[i - d]) return i - d;
      if (bitmaps[i + d]) return i + d;
    }
    return -1;
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    render(true);
  }
  function render(force = false) {
    const k = nearest(wanted);
    if (k < 0 || (!force && k === drawn)) return;
    const bm = bitmaps[k];
    const { x, y, w, h } = target;
    const scale = Math.max(w / bm.width, h / bm.height);
    const sw = w / scale;
    const sh = h / scale;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bm, (bm.width - sw) / 2, (bm.height - sh) / 2, sw, sh, x * dpr, y * dpr, w * dpr, h * dpr);
    drawn = k;
  }
  return {
    count: frames.length,
    preload, loadRest, resize,
    /** Frame by eased progress, drawn into `rect` (CSS px inside the canvas). */
    show(p, rect) {
      const i = Math.round(clamp(p, 0, 1) * (frames.length - 1));
      const moved = rect && (rect.x !== target.x || rect.y !== target.y || rect.w !== target.w || rect.h !== target.h);
      if (rect) target = rect;
      if (i !== wanted || moved) { wanted = i; render(Boolean(moved)); }
    },
  };
}

const ease = gsap.parseEase('power1.inOut');
const easeOut = gsap.parseEase('power3.inOut');
const rectLerp = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });

/**
 * Pinned sequence scene: the window grows from a centred 9:16 portrait (26vw, or 72vw on touch)
 * to the full height by progress 0.35; the big line slides from 30vw to -60vw behind it; captions
 * mask in at their progress and out 0.12 later. `endSlot`: the window shrinks into it at the end.
 */
export function pinSequence({ stage, canvas, name, big, captions, endSlot, endText, pinDesktop, pinTouch, seq: given }) {
  const seq = given || createSequence(name, canvas);
  if (!seq || !stage) return null;
  const touch = MODE.coarse || innerWidth < 900;
  const capSpans = captions.map((c) => ({ el: c.el.firstElementChild || c.el, at: c.at }));
  let geo = null;
  function measure() {
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    let start;
    let full;
    if (!touch) {
      let w0 = W * 0.26;
      let h0 = (w0 * 16) / 9;
      if (h0 > H * 0.92) { h0 = H * 0.92; w0 = (h0 * 9) / 16; }
      start = { x: (W - w0) / 2, y: (H - h0) / 2, w: w0, h: h0 };
      const wf = (H * 9) / 16;
      full = { x: (W - wf) / 2, y: 0, w: wf, h: H };
    } else {
      let w0 = W * 0.72;
      let h0 = (w0 * 16) / 9;
      if (h0 > H * 0.86) { h0 = H * 0.86; w0 = (h0 * 9) / 16; }
      start = { x: (W - w0) / 2, y: (H - h0) / 2, w: w0, h: h0 };
      full = { x: 0, y: 0, w: W, h: H };
    }
    let end = null;
    if (endSlot && endSlot.offsetWidth) {
      const s = endSlot.getBoundingClientRect();
      const st = stage.getBoundingClientRect();
      end = { x: s.left - st.left, y: s.top - st.top, w: s.width, h: s.height };
    }
    geo = { W, H, start, full, end };
    seq.resize();
  }
  const clip = (r) => `inset(${r.y.toFixed(1)}px ${(geo.W - r.x - r.w).toFixed(1)}px ${(geo.H - r.y - r.h).toFixed(1)}px ${r.x.toFixed(1)}px)`;
  const shrinkFrom = endSlot ? 0.86 : 2;

  function render(p) {
    if (!geo) measure();
    let win;
    let draw = geo.full;
    if (p < 0.35) win = rectLerp(geo.start, geo.full, p / 0.35);
    else if (p < shrinkFrom || !geo.end) win = geo.full;
    else {
      win = rectLerp(geo.full, geo.end, easeOut(clamp((p - shrinkFrom) / (1 - shrinkFrom), 0, 1)));
      draw = win;
    }
    canvas.style.clipPath = clip(win);
    seq.show(ease(p), draw);
    if (big) gsap.set(big, { x: lerp(0.3, -0.6, p) * geo.W });
    for (const c of capSpans) {
      let y;
      if (p < c.at) y = 110;
      else if (p < c.at + 0.03) y = lerp(110, 0, (p - c.at) / 0.03);
      else if (p < c.at + 0.12) y = 0;
      else if (p < c.at + 0.15) y = lerp(0, -110, (p - c.at - 0.12) / 0.03);
      else y = -110;
      c.el.style.transform = `translateY(${y.toFixed(1)}%)`;
    }
    if (endText) {
      const t = clamp((p - 0.9) / 0.1, 0, 1);
      endText.style.opacity = t.toFixed(3);
      endText.style.transform = `translateY(${((1 - t) * 24).toFixed(1)}px)`;
    }
  }

  const st = ScrollTrigger.create({
    trigger: stage,
    start: 'top top',
    end: `+=${(touch ? pinTouch : pinDesktop) * 100}%`,
    pin: true,
    scrub: touch ? 0.4 : true,
    anticipatePin: 1,
    onUpdate: (self) => render(self.progress),
    onRefresh: (self) => { measure(); render(self.progress); },
  });
  render(0);
  return { seq, st };
}

export const captionsOf = (stage) => $$('.seq-caption', stage).map((el) => ({ el, at: Number(el.dataset.at) }));
