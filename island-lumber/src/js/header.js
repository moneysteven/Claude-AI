// Header (3.16): transparent over the hero, then on the page colour; hides on scroll down after
// 120 px (yPercent -100, 0.5 s power3.out) and returns on scroll up.
import gsap from 'gsap';
import { MODE, $ } from './util.js';
import { scrollState } from './scroll.js';

export const headerState = { hidden: false, locked: false };

export function initHeader() {
  const header = $('[data-header]');
  if (!header) return;
  const hero = $('[data-hero]');
  let lastY = window.scrollY;
  let travel = 0;
  let solidFrom = hero ? hero.offsetHeight * 0.85 : 40;
  addEventListener('resize', () => { solidFrom = hero ? hero.offsetHeight * 0.85 : 40; });
  const show = (hide) => {
    if (headerState.hidden === hide) return;
    headerState.hidden = hide;
    gsap.to(header, { yPercent: hide ? -100 : 0, duration: MODE.reduced ? 0 : 0.5, ease: 'power3.out', overwrite: true });
  };
  gsap.ticker.add(() => {
    const y = scrollState.y;
    const dy = y - lastY;
    lastY = y;
    header.classList.toggle('is-solid', y > solidFrom);
    if (headerState.locked) return show(false);
    if (Math.abs(dy) < 0.5) return;
    travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy;
    if (y <= 120) show(false);
    else if (travel > 8) show(true);
    else if (travel < -8) show(false);
  });
  // Keyboard users must always reach the header.
  header.addEventListener('focusin', () => show(false));
}
