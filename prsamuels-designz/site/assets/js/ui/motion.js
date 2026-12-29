/* The site's one motion system: the same curves and timings as css/tokens.css. */
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const T = { ui: .28, spring: .56, panel: .64, reveal: .82 };
export const curve = { get out() { return css('--ease-out'); }, get spring() { return css('--ease-spring'); }, get soft() { return css('--ease-soft'); } };
/* Damped spring as a function, for GSAP: passes the mark by about 4% and settles. */
const Z = .7, ZW = 6.4, WD = ZW / Z * Math.sqrt(1 - Z * Z);
export const spring = (t) => (t >= 1 ? 1 : 1 - Math.exp(-ZW * t) * (Math.cos(WD * t) + ZW / WD * Math.sin(WD * t)));
export const glideOut = (t) => 1 - Math.pow(1 - t, 4);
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
