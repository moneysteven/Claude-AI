// Cursor (3.13), MODE.full only: an 8 px dot (instant) and a 44 px ring (lerp 0.16), transform only.
// Over [data-cursor] the ring grows to 88 px, fills with ink at 92 % and shows its label. Cream on
// dark grounds. Magnetic pull on buttons and nav links: up to 10 px within 90 px (quickTo,
// power3.out, 0.5 s), back with elastic.out(1, 0.4). Hidden on keyboard navigation.
import gsap from 'gsap';
import { MODE, DATA, root, $, $$, clamp } from './util.js';
import { onDark } from './themes.js';

export function initCursor() {
  const el = $('[data-cursor-el]');
  if (!el || !MODE.full) return;
  const dot = $('.cursor__dot', el);
  const ring = $('.cursor__ring', el);
  const label = $('[data-cursor-label]', el);
  const labels = DATA.cursor || {};
  root.classList.add('has-cursor');
  el.classList.add('is-hidden');
  const pos = { x: innerWidth / 2, y: innerHeight / 2 };
  const ringPos = { ...pos };
  let shown = false;
  let darkCheck = 0;

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pos.x = e.clientX;
    pos.y = e.clientY;
    if (!shown) { shown = true; el.classList.remove('is-hidden'); ringPos.x = pos.x; ringPos.y = pos.y; }
  }, { passive: true });
  addEventListener('keydown', (e) => { if (e.key === 'Tab') { shown = false; el.classList.add('is-hidden'); } });
  document.addEventListener('pointerleave', () => { shown = false; el.classList.add('is-hidden'); });

  gsap.ticker.add(() => {
    ringPos.x += (pos.x - ringPos.x) * 0.16;
    ringPos.y += (pos.y - ringPos.y) * 0.16;
    dot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    ring.style.transform = `translate3d(${ringPos.x.toFixed(2)}px, ${ringPos.y.toFixed(2)}px, 0)`;
    if (++darkCheck % 12 === 0) el.classList.toggle('is-dark', onDark() || Boolean(document.querySelector('.menu:not([hidden]), .lb:not([hidden])')));
  });

  // Labels.
  document.addEventListener('pointerover', (e) => {
    const target = e.target.closest?.('[data-cursor], .frame [data-gl], .frame img');
    if (!target) return;
    const kind = target.dataset.cursor || (target.closest('[data-lightbox]') ? 'view' : null);
    if (!kind || !labels[kind]) return;
    label.textContent = labels[kind];
    el.classList.add('is-label');
  });
  document.addEventListener('pointerout', (e) => {
    const from = e.target.closest?.('[data-cursor], .frame [data-gl], .frame img');
    if (!from) return;
    if (e.relatedTarget && from.contains(e.relatedTarget)) return;
    el.classList.remove('is-label');
  });

  // Magnetic buttons and links.
  for (const m of $$('[data-magnetic]')) {
    const xTo = gsap.quickTo(m, 'x', { duration: 0.5, ease: 'power3.out' });
    const yTo = gsap.quickTo(m, 'y', { duration: 0.5, ease: 'power3.out' });
    let near = false;
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = m.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const reach = 90 + Math.max(r.width, r.height) / 2;
      const d = Math.hypot(dx, dy);
      if (d < reach) {
        near = true;
        xTo(clamp(dx * 0.22, -10, 10));
        yTo(clamp(dy * 0.22, -10, 10));
      } else if (near) {
        near = false;
        gsap.to(m, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)', overwrite: true });
      }
    }, { passive: true });
  }
}
