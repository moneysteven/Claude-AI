// Delivery (3.8): the truck frame settles (scale 1.10 -> 1, rotation 1.5 deg -> 0) as it enters, and
// "Free." slides out from behind it: a clip-path wipe that follows the scroll.
import gsap from 'gsap';
import { MODE, $ } from './util.js';

export function initDelivery() {
  const stage = $('[data-delivery]');
  if (!stage || MODE.reduced) return;
  const truck = $('[data-truck]', stage);
  const free = $('[data-free]', stage);
  gsap.fromTo(truck, { scale: 1.1, rotation: 1.5 }, {
    scale: 1, rotation: 0, ease: 'none',
    scrollTrigger: { trigger: stage, start: 'top bottom', end: 'center 55%', scrub: true },
  });
  gsap.fromTo(free, { clipPath: 'inset(0% 100% 0% 0%)', x: () => -innerWidth * 0.08 }, {
    clipPath: 'inset(0% 0% 0% 0%)', x: 0, ease: 'none',
    scrollTrigger: { trigger: stage, start: 'top 65%', end: 'center 40%', scrub: true, invalidateOnRefresh: true },
  });
}
