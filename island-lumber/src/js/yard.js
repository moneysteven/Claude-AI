// The yard (3.6): a horizontal index on forest. Desktop: the section pins and the track moves
// with scroll; numerals drift at 0.6 of the track's speed; each list staggers in (0.02) as its
// panel's centre passes 70 % of the viewport; a 1 px rule and "01/09" show progress; the track can
// be grabbed and thrown (Draggable on a proxy that scrubs the scroll). Touch: a native snap scroller.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MODE, $, $$, viewport as win } from './util.js';
import { scrollToY, lenis } from './scroll.js';

const pad = (n) => String(n).padStart(2, '0');

export function initYard() {
  const section = $('[data-yard]');
  if (!section || MODE.reduced) return;
  const pin = $('[data-yard-pin]', section);
  const viewport = $('[data-yard-viewport]', section);
  const track = $('[data-yard-track]', section);
  const fill = $('[data-yard-fill]', section);
  const count = $('[data-yard-count]', section);
  const cats = $$('.panel--cat', track);
  const total = cats.length;
  const reveal = (panel) => {
    const items = $$('.panel__list li', panel);
    if (!items.length || panel.dataset.revealed) return;
    panel.dataset.revealed = '1';
    gsap.fromTo(items, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.02 });
  };
  for (const p of cats) gsap.set($$('.panel__list li', p), { opacity: 0 });

  if (MODE.coarse || innerWidth < 900) {
    section.classList.add('yard--native');
    const update = () => {
      const x = viewport.scrollLeft;
      const max = viewport.scrollWidth - viewport.clientWidth;
      fill.style.transform = `scaleX(${max > 0 ? (x / max).toFixed(4) : 0})`;
      let idx = 0;
      cats.forEach((c, i) => { if (c.offsetLeft - x < viewport.clientWidth * 0.5) idx = i; });
      count.textContent = `${pad(idx + 1)}/${pad(total)}`;
    };
    viewport.addEventListener('scroll', update, { passive: true });
    update();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) reveal(e.target);
    }, { root: viewport, threshold: 0.45 });
    cats.forEach((c) => io.observe(c));
    return;
  }

  const distance = () => Math.max(0, track.scrollWidth - innerWidth);
  const tween = gsap.to(track, { x: () => -distance(), ease: 'none' });
  let centres = [];
  let dist = 0;
  const measure = () => {
    dist = distance();
    centres = cats.map((c) => c.offsetLeft + c.offsetWidth / 2);
  };
  const st = ScrollTrigger.create({
    trigger: pin, start: 'top top', end: () => `+=${distance()}`,
    pin: true, scrub: true, animation: tween, anticipatePin: 1, invalidateOnRefresh: true,
    onRefresh: measure,
    onUpdate: (self) => {
      fill.style.transform = `scaleX(${self.progress.toFixed(4)})`;
      const mid = self.progress * dist + win.w / 2;
      let idx = 0;
      centres.forEach((c, i) => { if (c - win.w * 0.25 < mid) idx = i; });
      const text = `${pad(idx + 1)}/${pad(total)}`;
      if (count.textContent !== text) count.textContent = text;
    },
  });
  measure();
  for (const panel of cats) {
    const num = $('[data-num]', panel);
    const span = () => (innerWidth + panel.offsetWidth) * 0.2;
    gsap.fromTo(num, { x: () => -span() }, {
      x: () => span(), ease: 'none',
      scrollTrigger: { trigger: panel, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true, invalidateOnRefresh: true },
    });
    ScrollTrigger.create({ trigger: panel, containerAnimation: tween, start: 'center 70%', once: true, onEnter: () => reveal(panel) });
  }

  // Grab and throw: loaded when the browser is idle.
  import('./drag.js').then(({ Draggable }) => {
    const proxy = document.createElement('div');
    let startScroll = 0;
    let startX = 0;
    const scrub = (x) => {
      const y = Math.min(st.end, Math.max(st.start, startScroll - (x - startX)));
      scrollToY(y, { immediate: true });
    };
    Draggable.create(proxy, {
      type: 'x', trigger: track, inertia: true, allowContextMenu: true, zIndexBoost: false,
      onPress() { startScroll = lenis ? lenis.scroll : window.scrollY; startX = this.x; },
      onDrag() { scrub(this.x); },
      onThrowUpdate() { scrub(this.x); },
    });
  });
}
