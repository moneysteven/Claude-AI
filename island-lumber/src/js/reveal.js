// Headline line reveals (3.7: they begin while the colour is still changing) and the headline
// drift (3.15: up to 1.5 % with scroll). Body text never moves.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { MODE, $$, viewport } from './util.js';

function prepare(el) {
  const split = SplitText.create(el, { type: 'lines', mask: 'lines', aria: 'none' });
  gsap.set(split.lines, { yPercent: 110, visibility: 'hidden' });
  ScrollTrigger.create({
    trigger: el, start: 'top 88%', once: true, refreshPriority: -1,
    onEnter: () => gsap.to(split.lines, { yPercent: 0, visibility: 'visible', duration: 1.15, ease: 'expo.out', stagger: 0.08 }),
  });
}

export function initReveals() {
  if (MODE.reduced) return;
  // Split each headline when it comes within a screen and a half (line splitting measures layout).
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      prepare(e.target);
    }
  }, { rootMargin: '150% 0px 150% 0px' });
  for (const el of $$('[data-lines]')) {
    if (!el.getClientRects().length) continue;
    io.observe(el);
    gsap.fromTo(el, { y: () => viewport.h * 0.0075 }, {
      y: () => -viewport.h * 0.0075, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true, refreshPriority: -1, invalidateOnRefresh: true },
    });
  }
}
