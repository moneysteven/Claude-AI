// Mobile menu: a full-height sheet that slides from the top on spring.soft, links stagger in
// 40 ms apart, page scroll is locked, Esc closes, focus is trapped and returned.
import { animate } from 'motion/mini';
import { spring, ease, waapi } from './motion-tokens.js';
import { lockScroll, releaseScroll } from './lenis.js';
import { trapTab, inertOutside, prefersReducedMotion } from './a11y.js';

export function initMenu() {
  const menu = document.querySelector('[data-menu]');
  const openBtn = document.querySelector('[data-menu-open]');
  if (!menu || !openBtn) return;
  const panel = menu.querySelector('[data-menu-panel]');
  const closeBtn = menu.querySelector('[data-menu-close]');
  const items = [...menu.querySelectorAll('[data-menu-link]')];
  let isOpen = false;
  let running = [];

  const stopAll = () => { running.forEach((a) => a.stop()); running = []; };

  function open() {
    if (isOpen) return;
    isOpen = true;
    menu.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    lockScroll();
    inertOutside(menu, true);
    closeBtn.focus({ preventScroll: true });
    if (prefersReducedMotion()) return;
    stopAll();
    running.push(animate(panel, { transform: ['translateY(-100%)', 'translateY(0%)'] }, waapi(spring.soft)));
    items.forEach((el, i) => {
      running.push(animate(el, { opacity: [0, 1], transform: ['translateY(-14px)', 'translateY(0px)'] },
        { ...waapi(spring.soft), delay: 0.1 + i * 0.04 }));
    });
  }

  function close({ restoreFocus = true } = {}) {
    if (!isOpen) return;
    isOpen = false;
    openBtn.setAttribute('aria-expanded', 'false');
    // Release first so an in-page link can scroll the page while the sheet slides away.
    releaseScroll();
    inertOutside(menu, false);
    if (restoreFocus) openBtn.focus({ preventScroll: true });
    if (prefersReducedMotion()) { menu.hidden = true; return; }
    stopAll();
    const out = animate(panel, { transform: 'translateY(-100%)' }, { duration: 0.32, ease: ease.inOut });
    running.push(out);
    out.then(() => {
      if (!isOpen) {
        menu.hidden = true;
        items.forEach((el) => { el.style.opacity = ''; el.style.transform = ''; });
      }
    });
  }

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', () => close());
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a[href]')) close({ restoreFocus: false });
  });
  menu.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    trapTab(event, menu);
  });
  matchMedia('(min-width: 960px)').addEventListener('change', (e) => { if (e.matches) close({ restoreFocus: false }); });
}
