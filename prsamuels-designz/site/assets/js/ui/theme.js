/* The sun and moon switch. The new theme spreads in a circle from the switch
   itself. Browsers without view transitions, and people who prefer less
   motion, get a quick fade. assets/js/theme.js sets the theme on arrival. */
import { onChange, read, write } from '../core/storage.js';

const html = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const isDark = () => html.classList.contains('dark');
const wanted = () => read('look') === 'dark'; // light unless chosen; the device's setting is not followed

function apply(dark) {
  html.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]').content = dark ? '#221D19' : '#F7F4EE';
  document.querySelectorAll('[data-theme-switch]').forEach((b) => b.setAttribute('aria-checked', String(dark)));
  dispatchEvent(new CustomEvent('themechange', { detail: { dark } })); // the 3D scene repaints itself at once
}

let running = null;
const fade = (dark) => { apply(dark); document.body.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }); };

function spread(dark, from) {
  running?.skipTransition();
  if (!document.startViewTransition || document.hidden) { fade(dark); return; }
  // A dot in the switch travels with the pictures the browser takes, so the
  // circle starts on it even where the address bar shifts everything down.
  const dot = from.querySelector('.theme-dot');
  html.classList.add('theming'); dot.style.viewTransitionName = 'theme-dot';
  const t = running = document.startViewTransition(() => apply(dark));
  t.ready.then(() => {
    if (calm.matches) return;
    const at = new DOMMatrix(getComputedStyle(html, '::view-transition-group(theme-dot)').transform), x = at.e + 1, y = at.f + 1;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, Math.max(innerHeight, outerHeight) - y));
    html.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${Math.ceil(far)}px at ${x}px ${y}px)`] }, { duration: 500, easing: 'cubic-bezier(.22, .8, .3, 1)', fill: 'both', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => { /* skipped: the theme has changed all the same */ });
  t.finished.finally(() => { dot.style.viewTransitionName = ''; if (running === t) { running = null; html.classList.remove('theming'); } });
}

/* Shows the switches on the page as they stand now. */
export const readySwitches = () => document.querySelectorAll('[data-theme-switch]').forEach((b) => { b.hidden = false; b.setAttribute('aria-checked', String(isDark())); });

export function initTheme() {
  readySwitches();
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme-switch]'); if (!b) return;
    const dark = !isDark();
    spread(dark, b); write('look', dark ? 'dark' : 'light');
  });
  // Changed in another tab.
  onChange('look', () => { if (!running && wanted() !== isDark()) fade(wanted()); });
}
