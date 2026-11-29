// Menu (3.16): a full-screen night sheet. Opens with a vertical clip-path wipe from the top
// (inset 0 0 100% 0 -> 0, 0.9 s expo.inOut); links reveal line by line (stagger 0.06). Hovering a
// link shows its photo in a small frame that follows the cursor. Esc closes; focus is trapped.
import gsap from 'gsap';
import { MODE, $, $$, trapTab, inertOutside } from './util.js';
import { lockScroll, releaseScroll, scrollToEl } from './scroll.js';
import { headerState } from './header.js';

export function initMenu() {
  const menu = $('[data-menu]');
  const openBtn = $('[data-menu-open]');
  if (!menu || !openBtn) return;
  const closeBtn = $('[data-menu-close]', menu);
  const lines = $$('.menu__line', menu);
  const foot = $('.menu__foot', menu);
  const preview = $('[data-menu-preview]', menu);
  const shots = $$('[data-shot]', menu);
  let open = false;
  let tl = null;

  const quick = MODE.reduced;
  function show() {
    if (open) return;
    open = true;
    headerState.locked = true;
    menu.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    lockScroll();
    inertOutside(menu, true);
    // Load the preview photos now (they are lazy until the menu is first opened).
    for (const img of $$('img', menu)) img.loading = 'eager';
    tl?.kill();
    if (quick) {
      gsap.set(menu, { clipPath: 'inset(0 0 0% 0)' });
      gsap.set(lines, { yPercent: 0 });
    } else {
      tl = gsap.timeline()
        .fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.9, ease: 'expo.inOut' })
        .fromTo(lines, { yPercent: 105 }, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06 }, 0.42)
        .fromTo(foot, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.7);
    }
    closeBtn.focus({ preventScroll: true });
  }
  function hide({ restore = true, then } = {}) {
    if (!open) return;
    open = false;
    openBtn.setAttribute('aria-expanded', 'false');
    inertOutside(menu, false);
    releaseScroll();
    headerState.locked = false;
    if (restore) openBtn.focus({ preventScroll: true });
    tl?.kill();
    const done = () => { menu.hidden = true; then?.(); };
    if (quick) return done();
    tl = gsap.timeline({ onComplete: done })
      .to(menu, { clipPath: 'inset(0 0 100% 0)', duration: 0.7, ease: 'expo.inOut' });
  }

  openBtn.addEventListener('click', show);
  closeBtn.addEventListener('click', () => hide());
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); hide(); }
    trapTab(e, menu);
  });
  // Section links: close the sheet, then glide to the section.
  for (const link of $$('[data-menu-link]', menu)) {
    link.addEventListener('click', (e) => {
      const url = new URL(link.href, location.href);
      const target = url.pathname === location.pathname && url.hash ? document.getElementById(url.hash.slice(1)) : null;
      if (!target) { hide({ restore: false }); return; }
      e.preventDefault();
      hide({ restore: false, then: () => { scrollToEl(target); history.pushState(null, '', url.hash); target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); } });
    });
    // Photo preview follows the cursor (pointer devices).
    link.addEventListener('pointerenter', () => {
      if (!preview || !matchMedia('(hover: hover)').matches) return;
      const i = Number(link.dataset.preview);
      shots.forEach((s, k) => s.classList.toggle('is-on', k === i));
      gsap.to(preview, { opacity: 1, duration: 0.3 });
    });
    link.addEventListener('pointerleave', () => preview && gsap.to(preview, { opacity: 0, duration: 0.3 }));
  }
  if (preview) {
    const xTo = gsap.quickTo(preview, 'x', { duration: 0.6, ease: 'power3.out' });
    const yTo = gsap.quickTo(preview, 'y', { duration: 0.6, ease: 'power3.out' });
    menu.addEventListener('pointermove', (e) => { xTo(e.clientX + 32); yTo(e.clientY - 140); });
  }
}
