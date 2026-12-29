/* Keeps the charts and pages from being lifted by a long press, a right-click or a
   drag. Selection itself is handled in guard.css. Boxes people type in, and the
   things they need to copy, keep the normal menus. Scrolling, swiping and the
   turning charts use pointer events, which are not touched here. */
const FREE = 'input, textarea, select, [contenteditable], .code, .bank dl, .legal, .print-sheet, a[href^="tel:"], a[href^="mailto:"], [data-text="phone"], [data-text="email"]';
export function initGuard() {
  const stop = (e) => { const el = e.target.nodeType === 1 ? e.target : e.target.parentElement; if (!el?.closest(FREE) || el.matches('img, canvas')) e.preventDefault(); };
  document.addEventListener('contextmenu', stop);
  document.addEventListener('dragstart', stop);
}
