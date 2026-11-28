// Small accessibility helpers shared by the menu sheet and the lightbox.

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Keep Tab and Shift+Tab inside `container`. Call from a keydown handler. */
export function trapTab(event, container) {
  if (event.key !== 'Tab') return;
  const items = [...container.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && (document.activeElement === first || !container.contains(document.activeElement))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/** Make everything except `keep` inert (unreachable by keyboard and screen readers). */
export function inertOutside(keep, on) {
  for (const el of document.body.children) {
    if (el === keep || el.tagName === 'SCRIPT') continue;
    if (on) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }
}

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
