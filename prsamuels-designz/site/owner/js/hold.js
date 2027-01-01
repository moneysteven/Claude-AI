/* Hold to confirm. A button with data-hold fills up while it is held, then sends
   "held". Letting go early does nothing. Enter or Space, held, does the same. */
import { calm } from '../../assets/js/ui/motion.js';

const HOLD = 1200;
export function initHold() {
  let on = null, timer;
  const stop = () => { clearTimeout(timer); on?.classList.remove('holding'); on = null; };
  const start = (b) => {
    stop(); on = b; b.classList.add('holding');
    timer = setTimeout(() => { stop(); navigator.vibrate?.(calm() ? 0 : 18); b.dispatchEvent(new CustomEvent('held', { bubbles: true })); }, HOLD);
  };
  const find = (e) => e.target.closest?.('[data-hold]');
  document.addEventListener('pointerdown', (e) => { const b = find(e); if (b && !e.button) start(b); });
  document.addEventListener('pointermove', (e) => { if (!on) return; const r = on.getBoundingClientRect(); if (e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) stop(); });
  ['pointerup', 'pointercancel', 'blur'].forEach((n) => addEventListener(n, stop));
  document.addEventListener('contextmenu', (e) => { if (find(e)) e.preventDefault(); });
  document.addEventListener('keydown', (e) => { const b = find(e); if (!b || !['Enter', ' '].includes(e.key)) { if (on) stop(); return; } e.preventDefault(); if (!e.repeat) start(b); });
  document.addEventListener('keyup', (e) => { if (find(e) && ['Enter', ' '].includes(e.key)) { e.preventDefault(); stop(); } });
  document.addEventListener('focusout', (e) => { if (e.target === on) stop(); });
}
/* The button, and the plain one-tap-then-confirm button that screen readers find next to it. */
export const holdButton = (name, label, sign, spoken) => `<button class="press" type="button" data-hold data-${name}><span>${sign}${label}</span></button><button class="sr-only" type="button" tabindex="-1" data-${name}-ask>${spoken}</button>`;
