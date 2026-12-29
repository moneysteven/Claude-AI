/* The chart lifts off the page and glides to the cart. */
import { calm, curve } from './motion.js';

let flight = Promise.resolve();
export const landed = () => flight;

/* The cart link that is on screen now: tab bar on phones, header otherwise. */
const target = () => [...document.querySelectorAll('[data-cart-link] .cart-icon')].filter((el) => {
  const r = el.getBoundingClientRect();
  return r.width && r.bottom > 0 && r.top < innerHeight;
}).pop();

/* A tucked-away header comes back to receive the chart. Its resting place is
   measured first, because it is still on its way when the chart sets off. */
function untuck() {
  const head = document.querySelector('.site-header.away');
  if (!head) return () => {};
  head.style.transition = 'none'; head.classList.remove('away');
  return () => { head.classList.add('away'); head.getBoundingClientRect(); head.style.transition = ''; head.classList.remove('away'); };
}

export function flyToCart(img) {
  const glide = untuck(), cart = target(), b = cart?.getBoundingClientRect();
  glide();
  if (!img || !cart || calm() || !img.animate) return;
  const a = img.getBoundingClientRect();
  if (!a.width) return;
  const ghost = img.cloneNode();
  ghost.alt = '';
  ghost.removeAttribute('id');
  ghost.className = 'flying';
  Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  // Inside an open dialog the ghost must join it, or it would sit underneath.
  (document.querySelector('dialog[open]:modal') || document.body).append(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const end = Math.max(20 / a.width, .06);
  const steps = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24, lift = Math.sin(Math.PI * t) * Math.min(60, 24 + Math.abs(dx) * .06);
    return { transform: `translate(${dx * t}px, ${dy * t - lift}px) scale(${(1 + (end - 1) * t ** .8).toFixed(3)})`, opacity: Math.min(1, (1 - t) * 6 + .2) };
  });
  flight = ghost.animate(steps, { duration: 900, easing: curve.soft }).finished
    .catch(() => {}).then(() => ghost.remove());
}
