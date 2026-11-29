// In their words (4.11): one quote at a time, crossfading by scroll (pinned).
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MODE, $, $$ } from './util.js';

export function initReviews() {
  const stage = $('[data-reviews]');
  if (!stage || MODE.reduced) return;
  const items = $$('[data-review]', stage);
  const ticks = $$('[data-review-tick]', stage);
  const touch = MODE.coarse || innerWidth < 900;
  gsap.set(items.slice(1), { autoAlpha: 0, y: 28 });
  const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
  items.forEach((item, i) => {
    if (!i) return;
    const at = i * 1.4;
    tl.to(items[i - 1], { autoAlpha: 0, y: -28, duration: 0.45 }, at - 0.5)
      .fromTo(item, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.55 }, at - 0.2);
  });
  tl.to({}, { duration: 0.8 });
  ScrollTrigger.create({
    trigger: stage, start: 'top top', end: `+=${touch ? 200 : 250}%`,
    pin: true, scrub: touch ? 0.4 : true, anticipatePin: 1, animation: tl,
    onUpdate: (self) => {
      const i = Math.min(items.length - 1, Math.floor((self.progress * tl.duration() + 0.3) / 1.4));
      ticks.forEach((t, k) => t.classList.toggle('is-on', k === i));
    },
  });
  ticks[0]?.classList.add('is-on');
}
