/* Every <details> opens and closes smoothly, the way an iOS list does. Without
   this script, or with reduced motion, they still work the plain way. */
import { calm, curve } from './motion.js';

export function fold(d, open, quick) {
  if (d.open === open && !d.moving) return;
  const from = d.offsetHeight;
  d.moving?.cancel(); d.moving = null;
  d.open = open; d.classList.remove('closing');
  if (quick || calm()) return;
  const to = d.offsetHeight;
  if (!open) { d.open = true; d.classList.add('closing'); }
  d.classList.add('folding');
  const run = d.moving = d.animate({ height: [`${from}px`, `${to}px`] }, { duration: Math.min(520, 260 + Math.abs(to - from) * .4), easing: curve.out });
  run.onfinish = () => { d.moving = null; d.open = open; d.classList.remove('closing', 'folding'); };
  run.oncancel = () => d.classList.remove('closing', 'folding');
}
export function initFolds() {
  document.addEventListener('click', (e) => {
    const s = e.target.closest('summary'), d = s?.parentElement;
    if (!d || d.matches('.more-menu') || e.target.closest('a, button')) return;
    e.preventDefault();
    fold(d, !d.open || d.classList.contains('closing'));
  });
  // Paper has no taps: print everything opened.
  // Afterwards the ones that were closed close again.
  let shut = [];
  addEventListener('beforeprint', () => { shut = [...document.querySelectorAll('details.fold')].filter((d) => !d.open || d.classList.contains('closing')); shut.forEach((d) => fold(d, true, true)); });
  addEventListener('afterprint', () => { shut.forEach((d) => fold(d, false, true)); shut = []; });
}
