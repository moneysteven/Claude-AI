// Gallery lightbox, loaded on first use.
//   Open: FLIP zoom from the thumbnail's rect to the centred image on spring.lazy, backdrop
//         fading to rgba(20,23,28,.92). Images are decode()d before anything moves.
//   Move: arrow keys and buttons; horizontal swipe; swipe down to close (distance or velocity).
//   Zoom: pinch with two fingers, double-tap or double-click, ctrl/trackpad wheel; pan when zoomed.
//   A11y: role=dialog + aria-modal, focus trapped and returned, Esc closes, live counter.
import { animate } from 'motion/mini';
import { spring, ease } from './motion-tokens.js';
import { springValue } from './spring-value.js';
import { lockScroll, releaseScroll } from './lenis.js';
import { trapTab, inertOutside, prefersReducedMotion } from './a11y.js';
import { INSTAGRAM_URL } from './config.js';

const ICON = {
  close: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 6.5 11 11"/><path d="m17.5 6.5-11 11"/></svg>',
  prev: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6.5 9 12l5.5 5.5"/></svg>',
  next: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6.5 15 12l-5.5 5.5"/></svg>',
  external: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8.5 7H17v8.5"/></svg>',
};
const PAD = 16;
const MAX_ZOOM = 4;

let ui = null;
let items = [];
let index = 0;
let isOpen = false;
let base = { x: 0, y: 0, w: 0, h: 0 }; // fitted rect inside the stage, at zoom 1
let view = { s: 1, x: 0, y: 0 }; // zoom and pan applied on top of base
let motionJob = null;

/* ----------------------------------------------------------------- helpers */
const thumbImg = (i) => items[i].querySelector('img');

/** Best source for the lightbox: same format the browser picked for the thumbnail, sized to fit. */
function sourceFor(i, cssWidth) {
  const img = thumbImg(i);
  const picture = img.closest('picture');
  const current = img.currentSrc || img.src;
  const ext = (current.match(/\.(avif|webp|jpe?g|png)(?:$|\?)/) || [])[1] || 'jpg';
  const type = { avif: 'image/avif', webp: 'image/webp' }[ext];
  const set = type ? picture.querySelector(`source[type="${type}"]`)?.srcset : img.srcset;
  if (!set) return current;
  const candidates = set.split(',').map((c) => {
    const [url, w] = c.trim().split(/\s+/);
    return { url, w: parseInt(w, 10) };
  }).sort((a, b) => a.w - b.w);
  const need = cssWidth * Math.min(window.devicePixelRatio || 1, 2);
  return (candidates.find((c) => c.w >= need) || candidates[candidates.length - 1]).url;
}

function fit(i) {
  const img = thumbImg(i);
  const stage = ui.stage.getBoundingClientRect();
  const ratio = (img.naturalWidth || img.width) / (img.naturalHeight || img.height) || 0.5625;
  const maxW = stage.width - PAD * 2;
  const maxH = stage.height - PAD * 2;
  const w = Math.min(maxW, maxH * ratio);
  const h = w / ratio;
  return { x: (stage.width - w) / 2, y: (stage.height - h) / 2, w, h, stage };
}

function place(rect) {
  base = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
  Object.assign(ui.img.style, { width: `${rect.w}px`, height: `${rect.h}px`, left: `${rect.x}px`, top: `${rect.y}px` });
}

function apply(t = view) {
  ui.img.style.transform = `translate3d(${t.x}px, ${t.y}px, 0) scale(${t.s})`;
}

/** Tween the view (or any transform) with a spring; onUpdate writes the style. */
function tweenTo(target, transition = spring.snappy, from = { ...view }) {
  motionJob?.stop();
  const start = { ...from };
  ui.img.style.willChange = 'transform'; // only while it moves
  motionJob = springValue({
    from: 0, to: 1, stiffness: transition.stiffness, damping: transition.damping, mass: transition.mass,
    restDelta: 0.001, restSpeed: 0.01,
    onUpdate: (p) => apply({
      s: start.s + (target.s - start.s) * p,
      x: start.x + (target.x - start.x) * p,
      y: start.y + (target.y - start.y) * p,
    }),
  });
  view = { ...target };
  const job = motionJob;
  job.then(() => { if (motionJob === job) ui.img.style.willChange = ''; });
  return motionJob;
}

function clampPan(t) {
  if (t.s <= 1) return { s: 1, x: 0, y: 0 };
  return {
    s: t.s,
    x: Math.min(0, Math.max(base.w * (1 - t.s), t.x)),
    y: Math.min(0, Math.max(base.h * (1 - t.s), t.y)),
  };
}

/** Zoom to scale s keeping the stage point (px, py) still. */
function zoomAt(s, px, py, current = view) {
  s = Math.min(MAX_ZOOM, Math.max(1, s));
  const rx = px - base.x;
  const ry = py - base.y;
  return clampPan({ s, x: rx - (rx - current.x) * (s / current.s), y: ry - (ry - current.y) * (s / current.s) });
}

/* -------------------------------------------------------------------- build */
function build() {
  const root = document.createElement('div');
  root.className = 'lb';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Photo viewer');
  root.innerHTML = `
    <div class="lb__backdrop" data-lb-backdrop></div>
    <div class="lb__bar" data-lb-chrome>
      <p class="lb__count" aria-live="polite" data-lb-count></p>
      <button class="lb__btn" type="button" data-lb-close>${ICON.close}<span>Close</span></button>
    </div>
    <div class="lb__stage" data-lb-stage><img class="lb__img" alt="" draggable="false" data-lb-img></div>
    <div class="lb__foot" data-lb-chrome>
      <p class="lb__caption" data-lb-caption></p>
      <a class="lb__ig" href="${INSTAGRAM_URL}" rel="noopener">Shared on Instagram ${ICON.external}</a>
      <div class="lb__nav">
        <button class="lb__btn" type="button" data-lb-prev aria-label="Previous photo">${ICON.prev}</button>
        <button class="lb__btn" type="button" data-lb-next aria-label="Next photo">${ICON.next}</button>
      </div>
    </div>`;
  document.body.append(root);
  ui = {
    root,
    backdrop: root.querySelector('[data-lb-backdrop]'),
    chrome: [...root.querySelectorAll('[data-lb-chrome]')],
    stage: root.querySelector('[data-lb-stage]'),
    img: root.querySelector('[data-lb-img]'),
    count: root.querySelector('[data-lb-count]'),
    caption: root.querySelector('[data-lb-caption]'),
    close: root.querySelector('[data-lb-close]'),
  };
  ui.close.addEventListener('click', () => close());
  root.querySelector('[data-lb-prev]').addEventListener('click', () => go(-1));
  root.querySelector('[data-lb-next]').addEventListener('click', () => go(1));
  root.addEventListener('keydown', onKey);
  ui.backdrop.addEventListener('click', () => close());
  bindGestures();
  window.addEventListener('resize', () => {
    if (!isOpen) return;
    place(fit(index));
    view = { s: 1, x: 0, y: 0 };
    apply();
  });
}

function setText(i) {
  const caption = items[i].dataset.caption || '';
  ui.caption.innerHTML = `<span class="caption-index">${String(i + 1).padStart(2, '0')}</span>`;
  ui.caption.append(document.createTextNode(caption));
  ui.count.textContent = `Photo ${i + 1} of ${items.length}`;
  ui.img.alt = thumbImg(i).alt;
}

/* --------------------------------------------------------------- open/close */
export async function open(link) {
  if (isOpen) return;
  if (!ui) build();
  items = [...document.querySelectorAll('[data-gallery-item]')];
  index = Math.max(0, items.indexOf(link));
  const thumb = thumbImg(index);
  isOpen = true;

  ui.img.src = thumb.currentSrc || sourceFor(index, 600);
  setText(index);
  try { await ui.img.decode(); } catch { /* still show it */ }

  ui.root.hidden = false;
  lockScroll();
  inertOutside(ui.root, true);
  const target = fit(index);
  place(target);
  view = { s: 1, x: 0, y: 0 };

  const reduced = prefersReducedMotion();
  const from = thumb.getBoundingClientRect();
  const stage = target.stage;
  const start = {
    s: from.width / target.w,
    x: from.left - stage.left - target.x,
    y: from.top - stage.top - target.y,
  };
  thumb.style.visibility = 'hidden';
  if (reduced) {
    apply();
    ui.backdrop.style.opacity = '1';
    ui.chrome.forEach((el) => { el.style.opacity = '1'; });
  } else {
    apply(start);
    tweenTo({ s: 1, x: 0, y: 0 }, spring.lazy, start);
    animate(ui.backdrop, { opacity: [0, 1] }, { duration: 0.32, ease: ease.outExpo });
    animate(ui.chrome, { opacity: [0, 1] }, { duration: 0.32, delay: 0.12 });
  }
  ui.close.focus({ preventScroll: true });
  upgrade(index, target.w);
}

/** Swap in the full-size file once it has decoded. */
async function upgrade(i, width) {
  const url = sourceFor(i, width);
  if (ui.img.src.endsWith(url)) return;
  const hi = new Image();
  hi.src = url;
  try { await hi.decode(); } catch { return; }
  if (isOpen && i === index) ui.img.src = url;
}

export async function close() {
  if (!isOpen) return;
  isOpen = false;
  const thumb = thumbImg(index);
  const link = items[index];
  const r = thumb.getBoundingClientRect();
  const onScreen = r.bottom > 0 && r.top < window.innerHeight;
  const stage = ui.stage.getBoundingClientRect();
  const done = () => {
    ui.root.hidden = true;
    ui.img.style.transform = '';
    items.forEach((el) => { el.querySelector('img').style.visibility = ''; });
    inertOutside(ui.root, false);
    releaseScroll();
    link.focus({ preventScroll: true });
  };
  if (prefersReducedMotion()) { done(); return; }
  animate(ui.chrome, { opacity: 0 }, { duration: 0.16 });
  animate(ui.backdrop, { opacity: 0 }, { duration: 0.32, ease: ease.inOut });
  if (onScreen) {
    // Thumbnails might not be loaded or visible yet for other indexes; reveal this one at the end.
    items.forEach((el, i) => { el.querySelector('img').style.visibility = i === index ? 'hidden' : ''; });
    await tweenTo({ s: r.width / base.w, x: r.left - stage.left - base.x, y: r.top - stage.top - base.y }, spring.lazy);
  } else {
    await animate(ui.img, { opacity: [1, 0] }, { duration: 0.24 });
    ui.img.style.opacity = '';
  }
  done();
}

async function go(step) {
  if (!isOpen || items.length < 2) return;
  const nextIndex = (index + step + items.length) % items.length;
  const reduced = prefersReducedMotion();
  const out = reduced ? null : animate(ui.img, { opacity: [1, 0], transform: [ui.img.style.transform || 'none', `translate3d(${-step * 48}px,0,0) scale(1)`] }, { duration: 0.18, ease: ease.inOut });
  items[index].querySelector('img').style.visibility = '';
  index = nextIndex;
  const target = fit(index);
  const url = sourceFor(index, target.w);
  const pre = new Image();
  pre.src = url;
  try { await pre.decode(); } catch { /* show anyway */ }
  if (out) await out;
  ui.img.src = url;
  setText(index);
  place(target);
  view = { s: 1, x: 0, y: 0 };
  items[index].querySelector('img').style.visibility = 'hidden';
  if (reduced) { apply(); return; }
  apply({ s: 1, x: step * 48, y: 0 });
  ui.img.style.opacity = '0';
  animate(ui.img, { opacity: 1 }, { duration: 0.24 });
  tweenTo({ s: 1, x: 0, y: 0 }, spring.soft, { s: 1, x: step * 48, y: 0 });
}

function onKey(e) {
  if (e.key === 'Escape') { e.preventDefault(); close(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  else trapTab(e, ui.root);
}

/* ----------------------------------------------------------------- gestures */
function bindGestures() {
  const pointers = new Map();
  let gesture = null; // 'pan' | 'swipe-x' | 'swipe-y' | 'pinch'
  let start = null;
  let lastTap = { t: 0, x: 0, y: 0 };
  let lastPointerType = 'mouse';
  let suppressClick = false;
  let track = [];

  const stagePoint = (e) => {
    const r = ui.stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const pinchInfo = () => {
    const [a, b] = [...pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  };

  ui.stage.addEventListener('pointerdown', (e) => {
    if (!isOpen) return;
    ui.img.style.willChange = 'transform';
    lastPointerType = e.pointerType;
    suppressClick = false;
    ui.stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, stagePoint(e));
    motionJob?.stop();
    if (pointers.size === 2) {
      gesture = 'pinch';
      const p = pinchInfo();
      start = { ...view, d: p.d, cx: p.cx, cy: p.cy };
    } else if (pointers.size === 1) {
      const p = pointers.get(e.pointerId);
      gesture = view.s > 1 ? 'pan' : null;
      start = { ...view, px: p.x, py: p.y };
      track = [{ x: p.x, y: p.y, t: e.timeStamp }];
    }
  });

  ui.stage.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const p = stagePoint(e);
    pointers.set(e.pointerId, p);
    if (gesture === 'pinch' && pointers.size === 2) {
      const now = pinchInfo();
      const s = start.s * (now.d / start.d);
      const zoomed = zoomAt(s, start.cx, start.cy, { s: start.s, x: start.x, y: start.y });
      view = clampPan({ s: zoomed.s, x: zoomed.x + (now.cx - start.cx), y: zoomed.y + (now.cy - start.cy) });
      apply();
      return;
    }
    if (pointers.size !== 1 || !start) return;
    const dx = p.x - start.px;
    const dy = p.y - start.py;
    track.push({ x: p.x, y: p.y, t: e.timeStamp });
    if (track.length > 6) track.shift();
    if (!gesture && Math.hypot(dx, dy) > 8) gesture = Math.abs(dx) > Math.abs(dy) ? 'swipe-x' : (dy > 0 ? 'swipe-y' : 'swipe-x');
    if (gesture === 'pan') {
      view = clampPan({ s: start.s, x: start.x + dx, y: start.y + dy });
      apply();
    } else if (gesture === 'swipe-x') {
      apply({ s: 1, x: dx, y: 0 });
    } else if (gesture === 'swipe-y') {
      const k = Math.max(0, dy);
      apply({ s: 1 - Math.min(0.2, k / 2000), x: dx * 0.4, y: k });
      ui.backdrop.style.opacity = String(1 - Math.min(0.8, k / 400));
    }
  });

  const end = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const p = stagePoint(e);
    pointers.delete(e.pointerId);
    if (gesture === 'pinch') {
      suppressClick = true;
      if (pointers.size === 1) {
        const rest = [...pointers.values()][0];
        gesture = 'pan';
        start = { ...view, px: rest.x, py: rest.y };
      } else if (pointers.size === 0) {
        gesture = null;
        if (view.s < 1.05) tweenTo({ s: 1, x: 0, y: 0 });
      }
      return;
    }
    if (pointers.size) return;
    const first = track[0] || { x: p.x, y: p.y, t: e.timeStamp };
    const dt = Math.max(1, e.timeStamp - first.t);
    const vx = (p.x - first.x) / dt;
    const vy = (p.y - first.y) / dt;
    const dx = start ? p.x - start.px : 0;
    const dy = start ? p.y - start.py : 0;

    if (gesture === 'swipe-x') {
      if (dx < -80 || vx < -0.5) go(1);
      else if (dx > 80 || vx > 0.5) go(-1);
      else tweenTo({ s: 1, x: 0, y: 0 }, spring.snappy, { s: 1, x: dx, y: 0 });
    } else if (gesture === 'swipe-y') {
      if (dy > 140 || vy > 0.6) {
        view = { s: 1 - Math.min(0.2, dy / 2000), x: dx * 0.4, y: dy };
        close();
      } else {
        animate(ui.backdrop, { opacity: 1 }, { duration: 0.2 });
        tweenTo({ s: 1, x: 0, y: 0 }, spring.snappy, { s: 1 - Math.min(0.2, Math.max(0, dy) / 2000), x: dx * 0.4, y: Math.max(0, dy) });
      }
    } else if (!gesture && e.pointerType !== 'mouse') {
      // A tap: double-tap toggles zoom around the tap point (mouse uses dblclick below).
      const now = e.timeStamp;
      if (now - lastTap.t < 300 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 24) {
        tweenTo(view.s > 1 ? { s: 1, x: 0, y: 0 } : zoomAt(2.5, p.x, p.y));
        lastTap = { t: 0, x: 0, y: 0 };
      } else {
        lastTap = { t: now, x: p.x, y: p.y };
      }
    }
    suppressClick = Boolean(gesture) || view.s > 1;
    gesture = view.s > 1 ? 'pan' : null;
    start = null;
  };
  ui.stage.addEventListener('pointerup', end);
  // A click on the dark space around the photo closes the viewer (never after a drag or pinch).
  ui.stage.addEventListener('click', (e) => {
    if (e.target === ui.stage && !suppressClick) close();
  });
  ui.stage.addEventListener('pointercancel', end);

  // Trackpad pinch (ctrl + wheel) and plain double-click on desktop.
  ui.stage.addEventListener('wheel', (e) => {
    if (!isOpen || !e.ctrlKey) return;
    e.preventDefault();
    const p = stagePoint(e);
    view = zoomAt(view.s * Math.exp(-e.deltaY / 200), p.x, p.y);
    apply();
  }, { passive: false });
  ui.stage.addEventListener('dblclick', (e) => {
    if (lastPointerType !== 'mouse') return;
    const p = stagePoint(e);
    tweenTo(view.s > 1 ? { s: 1, x: 0, y: 0 } : zoomAt(2.5, p.x, p.y));
  });
}
