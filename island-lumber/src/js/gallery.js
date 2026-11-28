// Gallery thumbnails open the lightbox. Without script they link straight to the full JPEG.
// The lightbox module loads on first intent (hover, focus or touch) so the first open is quick.
let lightbox = null;
const load = () => (lightbox ??= import('./lightbox.js'));

export function initGallery() {
  const grid = document.querySelector('[data-gallery]');
  if (!grid) return;
  for (const type of ['pointerenter', 'focusin', 'touchstart']) {
    grid.addEventListener(type, load, { once: true, passive: true });
  }
  grid.addEventListener('click', async (event) => {
    const link = event.target.closest('[data-gallery-item]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    const mod = await load();
    mod.open(link);
  });
}
