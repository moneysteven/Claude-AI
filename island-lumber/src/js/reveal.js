// Scroll reveals for [data-reveal]: opacity 0 -> 1 and translateY 24px -> 0, once.
// Where CSS scroll-driven animations exist (animation-timeline: view()), motion.css does the work
// and this module only flags support. Elsewhere motion's inView (amount 0.2) runs them on
// spring.soft, staggered 60 ms between siblings that enter together (max 8).
// Reduced motion: a 150 ms opacity fade, no movement.
import { inView } from 'motion';
import { animate } from 'motion/mini';
import { spring, stagger, waapi } from './motion-tokens.js';

export const supportsScrollTimeline = () =>
  typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: view()');

export function initReveal() {
  const root = document.documentElement;
  const motionOk = root.classList.contains('motion-ok');
  if (supportsScrollTimeline()) root.classList.add('sda');
  if (motionOk && supportsScrollTimeline()) return;

  const els = [...document.querySelectorAll('[data-reveal]')];
  const vh = window.innerHeight;
  const pending = new Set();
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) continue; // already on screen: leave it alone
    el.style.opacity = '0';
    if (motionOk) el.style.transform = 'translateY(24px)';
    pending.add(el);
  }

  let batch = [];
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    batch.forEach((el, i) => {
      if (motionOk) {
        animate(el, { opacity: 1, transform: 'translateY(0px)' },
          { ...waapi(spring.soft), delay: Math.min(i, stagger.max - 1) * stagger.step });
      } else {
        animate(el, { opacity: 1 }, { duration: 0.15, ease: 'linear' });
      }
    });
    batch = [];
  };

  inView([...pending], (el) => {
    if (!pending.delete(el)) return;
    batch.push(el);
    if (!scheduled) { scheduled = true; queueMicrotask(flush); }
  }, { amount: 0.2 });
}
