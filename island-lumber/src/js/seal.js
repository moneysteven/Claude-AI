// Hero seal draw-on, under 2.4 s, never blocking the poster or the headline:
//   1. ellipse rules: stroke-dashoffset 1 -> 0 over 1600 ms (--ease-in-out), slightly staggered
//   2. island outline: same, starting 200 ms after the rules
//   3. rope and lettering (fills): opacity + 6 px rise, staggered after the strokes
//   4. the yard star pops last on spring.snappy (scale 0.6 -> 1)
// With reduced motion the boot script never sets html.motion-ok, so the finished seal shows.
import { animate } from 'motion/mini';
import { ease, spring, duration, waapi } from './motion-tokens.js';

export function initSeal() {
  const root = document.querySelector('[data-seal-draw]');
  if (!root || !document.documentElement.classList.contains('motion-ok')) return;

  const rules = [...root.querySelectorAll('.seal-rule')];
  const island = [...root.querySelectorAll('.seal-island path')];
  const fills = [...root.querySelectorAll('.seal-rope, .seal-text, .seal-fill')];
  const star = root.querySelector('.seal-star');
  const jobs = [];

  rules.forEach((el, i) => {
    jobs.push(animate(el, { strokeDashoffset: [1, 0] }, { duration: duration.seal, ease: ease.inOut, delay: i * 0.08 }));
  });
  island.forEach((el) => {
    jobs.push(animate(el, { strokeDashoffset: [1, 0] }, { duration: duration.seal - 0.2, ease: ease.inOut, delay: 0.2 }));
  });
  fills.forEach((el, i) => {
    jobs.push(animate(el, { opacity: [0, 1], transform: ['translateY(6px)', 'translateY(0px)'] },
      { duration: 0.6, ease: ease.outExpo, delay: 0.95 + i * 0.12 }));
  });
  if (star) {
    jobs.push(animate(star, { opacity: [0, 1], transform: ['scale(0.6)', 'scale(1)'] }, { ...waapi(spring.snappy), delay: 1.8 }));
  }

  // The CSS fallback (3 s) is no longer needed once the script is running.
  root.classList.add('is-animating');
  Promise.all(jobs.map((j) => j.finished ?? j)).finally(() => {
    root.classList.add('is-drawn');
    root.classList.remove('is-animating');
  });
}
