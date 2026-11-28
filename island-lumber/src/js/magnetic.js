// Magnetic primary buttons (fine pointers only): within 60 px of a button it leans up to 6 px
// toward the cursor, following spring.snappy (stiffness 420, damping 32, mass 0.8), and settles
// back when the cursor leaves. A tiny integrator on motion's frame loop keeps velocity across
// retargets; it writes the `translate` property, which composes with the press `scale`.
import { frame, cancelFrame } from 'motion';
import { spring } from './motion-tokens.js';

const RADIUS = 60;
const MAX = 6;
const { stiffness: K, damping: C, mass: M } = spring.snappy;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function initMagnetic() {
  if (!matchMedia('(pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const buttons = [...document.querySelectorAll('[data-magnetic]')];
  if (!buttons.length) return;

  const state = new Map(buttons.map((el) => [el, { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 }]));
  const visible = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
  });
  buttons.forEach((b) => io.observe(b));

  let px = -1e4;
  let py = -1e4;
  let running = false;
  let measureQueued = false;

  const measure = () => {
    measureQueued = false;
    for (const el of visible) {
      const r = el.getBoundingClientRect();
      const s = state.get(el);
      const dx = Math.max(r.left - px, 0, px - r.right);
      const dy = Math.max(r.top - py, 0, py - r.bottom);
      const distance = Math.hypot(dx, dy);
      if (distance <= RADIUS) {
        const strength = 0.45 + 0.55 * (1 - distance / RADIUS);
        s.tx = clamp((px - (r.left + r.width / 2)) / (r.width / 2), -1, 1) * MAX * strength;
        s.ty = clamp((py - (r.top + r.height / 2)) / (r.height / 2), -1, 1) * MAX * strength;
      } else {
        s.tx = 0;
        s.ty = 0;
      }
    }
    start();
  };

  const step = ({ delta }) => {
    const dt = Math.min(delta || 16, 40) / 1000;
    const sub = Math.max(1, Math.ceil(dt / 0.004));
    const h = dt / sub;
    let moving = false;
    for (const [el, s] of state) {
      for (let i = 0; i < sub; i++) {
        s.vx += ((-K * (s.x - s.tx) - C * s.vx) / M) * h;
        s.vy += ((-K * (s.y - s.ty) - C * s.vy) / M) * h;
        s.x += s.vx * h;
        s.y += s.vy * h;
      }
      const rest = Math.abs(s.x - s.tx) < 0.01 && Math.abs(s.y - s.ty) < 0.01 && Math.abs(s.vx) < 0.05 && Math.abs(s.vy) < 0.05;
      if (rest) { s.x = s.tx; s.y = s.ty; s.vx = 0; s.vy = 0; } else moving = true;
      el.style.translate = s.x || s.y ? `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px` : '';
    }
    if (!moving) stop();
  };
  const start = () => {
    if (running) return;
    running = true;
    frame.update(step, true);
  };
  const stop = () => {
    running = false;
    cancelFrame(step);
  };
  const queue = () => {
    if (measureQueued) return;
    measureQueued = true;
    frame.read(measure);
  };

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX;
    py = e.clientY;
    queue();
  }, { passive: true });
  window.addEventListener('scroll', queue, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { px = -1e4; py = -1e4; queue(); });
}
