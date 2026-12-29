/* The chart lifts off the page and travels in a short arc to the cart. */
import { calm } from './motion.js';

let flight = Promise.resolve();
export const landed = () => flight;

/* The cart link that is on screen now: tab bar on phones, header otherwise. */
const target = () => [...document.querySelectorAll('[data-cart-link] .cart-icon')].filter((el) => {
  const r = el.getBoundingClientRect();
  return r.width && r.bottom > 0 && r.top < innerHeight;
}).pop();

export function flyToCart(img) {
  const cart = target();
  if (!img || !cart || calm() || !img.animate) return;
  const a = img.getBoundingClientRect(), b = cart.getBoundingClientRect();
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
  const steps = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, lift = Math.sin(Math.PI * t) * Math.min(120, 40 + Math.abs(dx) * .15);
    return { transform: `translate(${dx * t}px, ${dy * t - lift}px) scale(${(1.04 + (end - 1.04) * t ** .7).toFixed(3)}) rotate(${(8 * t).toFixed(1)}deg)`, opacity: t > .9 ? .5 : 1 };
  });
  flight = ghost.animate(steps, { duration: 640, easing: 'cubic-bezier(.45,.05,.55,.95)' }).finished
    .catch(() => {}).then(() => ghost.remove());
}
