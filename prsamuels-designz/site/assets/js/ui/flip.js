/* Reorders a list so items glide to their new places (FLIP). `nodes` are the
   elements that should remain, in order. New ones fade in. */
import { calm } from './motion.js';

export function flip(list, nodes) {
  const quiet = calm() || !list.animate;
  const before = new Map(quiet ? [] : [...list.children].map((n) => [n, n.getBoundingClientRect()]));
  list.replaceChildren(...nodes);
  if (quiet) return;
  const seen = (r) => r.bottom > -100 && r.top < innerHeight + 100;
  nodes.map((n) => [n, before.get(n), n.getBoundingClientRect()]).forEach(([n, a, b], i) => {
    n.getAnimations().forEach((x) => x.cancel());
    if (!seen(b) && !(a && seen(a))) return;
    if (a) {
      const dx = a.left - b.left, dy = a.top - b.top;
      if (dx || dy) n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.22,1,.36,1)' });
    } else {
      n.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: Math.min(i, 8) * 25, easing: 'cubic-bezier(.34,1.4,.64,1)', fill: 'backwards' });
    }
  });
}
