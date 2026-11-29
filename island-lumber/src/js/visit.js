// Visit (3.10): the island draws itself (#nantucket 2.2 s, then #tuckernuck and #muskeget 0.8 s,
// power2.inOut, scrubbed from "top 70%", scrub 1); then #yard pops (scale 0 -> 1, 0.6 s,
// back.out(2.2)) and three rust glow rings loop (scale 1 -> 5, opacity 0.5 -> 0, 2.4 s, stagger
// 0.8 s), paused out of view; the coordinates type in, one character every 28 ms.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MODE, $, $$ } from './util.js';

export function initVisit() {
  const map = $('[data-map]');
  if (!map) return;
  const svg = $('svg', map);
  const outlines = ['#nantucket', '#tuckernuck', '#muskeget'].map((id) => $(id, svg)).filter(Boolean);
  const yard = $('#yard', svg);
  const glows = $$('.map-glow', svg);
  const coords = $('[data-typed]', map);
  if (MODE.reduced) {
    gsap.set(glows, { opacity: 0 });
    return;
  }
  const full = coords.dataset.typed;
  coords.textContent = '';
  const typed = document.createElement('span');
  typed.setAttribute('aria-hidden', 'true');
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = full;
  coords.append(typed, sr);

  gsap.set(outlines, { drawSVG: '0%' });
  gsap.set(yard, { scale: 0, transformOrigin: '50% 50%' });
  let glow = null;
  let popped = false;
  let visible = false;
  const pop = () => {
    if (popped) return;
    popped = true;
    gsap.to(yard, { scale: 1, duration: 0.6, ease: 'back.out(2.2)' });
    glow = gsap.timeline({ repeat: -1, paused: true });
    glows.forEach((g, i) => glow.fromTo(g, { scale: 1, opacity: 0.5, transformOrigin: '50% 50%' }, { scale: 5, opacity: 0, duration: 2.4, ease: 'power1.out' }, i * 0.8));
    if (visible) glow.play();
    let i = 0;
    const id = setInterval(() => {
      typed.textContent = full.slice(0, ++i);
      if (i >= full.length) clearInterval(id);
    }, 28);
  };
  const draw = gsap.timeline()
    .to(outlines[0], { drawSVG: '100%', duration: 2.2, ease: 'power2.inOut' })
    .to(outlines.slice(1), { drawSVG: '100%', duration: 0.8, ease: 'power2.inOut' });
  ScrollTrigger.create({
    trigger: map, start: 'top 70%', end: 'center 45%', scrub: 1, animation: draw,
    onUpdate: (self) => { if (self.progress > 0.985) pop(); },
  });
  ScrollTrigger.create({
    trigger: map, start: 'top bottom', end: 'bottom top',
    onToggle: (self) => { visible = self.isActive; if (!glow) return; if (visible) glow.play(); else glow.pause(); },
  });
}
