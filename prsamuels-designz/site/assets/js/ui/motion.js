/* The site's one motion system: the same curves and timings as css/tokens.css. */
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const T = { ui: .26, move: .48, panel: .56, reveal: .9 };
export const curve = { get out() { return css('--ease-out'); }, get soft() { return css('--ease-soft'); } };
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Elements marked data-reveal rise in as they enter the screen. Call again
   after adding content. Neighbours in one container are staggered. */
let watcher;
export function reveal(root = document) {
  if (!('IntersectionObserver' in window)) return;
  watcher ??= new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty('--i', Math.min(i, 8));
      e.target.classList.add('in');
      watcher.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -6% 0px' });
  document.documentElement.classList.add('reveal-on');
  root.querySelectorAll('[data-reveal]:not(.in)').forEach((el) => watcher.observe(el));
}

export function initLoader() {
  const html = document.documentElement;
  if (!html.classList.contains('show-loader')) return;
  const end = () => {
    html.classList.remove('show-loader');
    removeEventListener('pointerdown', end);
    removeEventListener('keydown', end);
  };
  addEventListener('pointerdown', end);
  addEventListener('keydown', end);
  setTimeout(end, 1000);
}
