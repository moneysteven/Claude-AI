/* Opens a <dialog> as a panel. Backdrop click, the close button and Esc all
   close it, and it can be thrown shut in the direction it came from:
   data-side="left" or "right" for drawers; .sheet panels go down on phones. */
export function setupSheet(dialog) {
  if (dialog.dataset.ready) return dialog;
  dialog.dataset.ready = '1';
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
  });
  const phone = matchMedia('(max-width: 767px)');
  /* [axis, direction that closes it] */
  const way = () => (dialog.classList.contains('sheet') && phone.matches ? ['y', 1] : dialog.dataset.side ? ['x', dialog.dataset.side === 'left' ? -1 : 1] : null);
  let from = null, moved = 0, speed = 0, last = 0, at = 0, dragging = false;
  dialog.addEventListener('pointerdown', (e) => {
    const w = way();
    if (!w || e.button || e.target.closest('input, button, textarea, select') || (w[0] === 'y' && !e.target.closest('.panel-head'))) return;
    if (e.pointerType === 'mouse' && !e.target.closest('.panel-head')) return; // leave text and links alone
    from = { x: e.clientX, y: e.clientY, w }; moved = speed = 0; at = e.timeStamp; last = 0; dragging = false;
  });
  dialog.addEventListener('pointermove', (e) => {
    if (!from) return;
    const [axis, sign] = from.w, along = axis === 'x' ? e.clientX - from.x : e.clientY - from.y, across = axis === 'x' ? e.clientY - from.y : e.clientX - from.x;
    if (!dragging) {
      if (Math.abs(across) > 12 && Math.abs(across) > Math.abs(along)) { from = null; return; }
      if (Math.abs(along) < 7) return;
      dragging = true;
      dialog.setPointerCapture(e.pointerId);
      dialog.style.transition = 'none';
    }
    const d = along * sign;
    moved = d > 0 ? d : d * .12; // gives a little the other way
    speed = speed * .6 + (moved - last) / Math.max(1, e.timeStamp - at) * .4; last = moved; at = e.timeStamp;
    dialog.style.transform = `translate${axis.toUpperCase()}(${moved * sign}px)`;
  });
  const drop = () => {
    if (!from) return;
    from = null;
    if (!dragging) return;
    dialog.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); }, { capture: true, once: true });
    setTimeout(() => { dragging = false; }, 0);
    dialog.style.transition = '';
    dialog.getBoundingClientRect(); // carry on from where the finger left it
    dialog.style.transform = '';
    if (moved > 120 || speed > .55) dialog.close();
  };
  dialog.addEventListener('pointerup', drop);
  dialog.addEventListener('pointercancel', drop);
  return dialog;
}
