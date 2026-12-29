/* Opens a <dialog> as a panel. Backdrop click, the close button and Esc all
   close it; .sheet panels can also be dragged down by their header. */
export function setupSheet(dialog) {
  if (dialog.dataset.ready) return dialog;
  dialog.dataset.ready = '1';
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
  });
  const handle = dialog.querySelector('.panel-head');
  let startY = null, y = 0, at = 0;
  handle.addEventListener('pointerdown', (e) => {
    // Only when it is docked to the bottom of a phone screen.
    if (e.target.closest('button') || !dialog.classList.contains('sheet') || !matchMedia('(max-width: 767px)').matches) return;
    startY = e.clientY; y = 0; at = e.timeStamp;
    handle.setPointerCapture(e.pointerId);
    dialog.style.transition = 'none';
  });
  handle.addEventListener('pointermove', (e) => {
    if (startY === null) return;
    y = Math.max(0, e.clientY - startY);
    dialog.style.transform = `translateY(${y}px)`;
  });
  const drop = (e) => {
    if (startY === null) return;
    startY = null;
    const speed = y / Math.max(1, e.timeStamp - at);
    dialog.style.transition = '';
    dialog.getBoundingClientRect(); // start the glide from where the finger left it
    dialog.style.transform = '';
    if (y > 120 || speed > .6) dialog.close();
  };
  handle.addEventListener('pointerup', drop);
  handle.addEventListener('pointercancel', drop);
  return dialog;
}
