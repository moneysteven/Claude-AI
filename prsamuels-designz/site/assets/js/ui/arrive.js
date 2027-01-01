/* What comes after the placeholders (css/skeleton.css): cards fade in and rise
   into place one after another, and each picture fades in once it is here. */
import { calm, curve } from './motion.js';

/* Cards on screen rise 8 px, 40 ms apart. Returns the ones still below it. */
export function arrive(nodes) {
  const list = [...nodes].filter(Boolean), quiet = calm(), later = [];
  list.map((n) => [n, n.getBoundingClientRect().top]).forEach(([n, top]) => {
    if (top > innerHeight) { later.push(n); return; }
    const i = list.indexOf(n);
    n.animate?.([{ opacity: 0, ...(quiet ? {} : { transform: 'translateY(8px)' }) }, { opacity: 1, ...(quiet ? {} : { transform: 'none' }) }], { duration: quiet ? 200 : 420, delay: quiet ? 0 : Math.min(i, 16) * 40, easing: curve.out, fill: 'backwards' });
  });
  return later;
}

const ours = /\/previews\/|\/storage\/|^blob:/;
const box = (img) => (img.parentElement?.matches('.preview') ? img.parentElement : img);
const since = new WeakMap();
const seen = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target: img }) => {
  if (!isIntersecting) return;
  seen.unobserve(img);
  if (!img.complete) { since.set(img, performance.now()); box(img).classList.add('wait'); }
}), { rootMargin: '60px' }) : null;
const look = (img) => { if (!img.complete && ours.test(img.getAttribute('src') || '')) seen?.observe(img); };
function here(e) {
  const img = e.target;
  if (img.tagName !== 'IMG') return;
  const at = since.get(img); since.delete(img);
  seen?.unobserve(img); box(img).classList.remove('wait');
  // Only a picture whose placeholder was seen fades in; a quick one is just there.
  if (e.type === 'load' && at !== undefined && performance.now() - at > 150) img.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
}
export function initPictures() {
  document.addEventListener('load', here, true); document.addEventListener('error', here, true);
  const scan = (n) => { if (n.nodeType !== 1) return; if (n.tagName === 'IMG') look(n); else n.querySelectorAll?.('img').forEach(look); };
  scan(document.body);
  new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true });
}
