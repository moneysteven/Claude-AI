// Merch rail: native horizontal scroll-snap (swipe on touch, arrow keys when focused).
// With a mouse it can also be dragged; on release it carries on with inertia and settles on
// the nearest card.
import { spring } from './motion-tokens.js';
import { springValue } from './spring-value.js';

export function initRail() {
  const rail = document.querySelector('[data-rail]');
  const track = rail?.querySelector('[data-rail-track]');
  if (!track) return;

  let down = false;
  let dragged = false;
  let startX = 0;
  let startLeft = 0;
  let lastX = 0;
  let lastT = 0;
  let velocity = 0; // px per ms
  let glide = null;

  const snapPoints = () => {
    const pad = parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0;
    const max = track.scrollWidth - track.clientWidth;
    return [...track.children].map((li) => Math.min(max, Math.max(0, li.offsetLeft - pad)));
  };

  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    glide?.stop();
    down = true;
    dragged = false;
    startX = lastX = e.clientX;
    startLeft = track.scrollLeft;
    lastT = e.timeStamp;
    velocity = 0;
  });

  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (!dragged && Math.abs(dx) > 4) {
      dragged = true;
      rail.classList.add('is-dragging');
    }
    if (!dragged) return;
    track.scrollLeft = startLeft - dx;
    const dt = e.timeStamp - lastT;
    if (dt > 0) velocity = 0.8 * ((e.clientX - lastX) / dt) + 0.2 * velocity;
    lastX = e.clientX;
    lastT = e.timeStamp;
  });

  window.addEventListener('pointerup', () => {
    if (!down) return;
    down = false;
    if (!dragged) return;
    const from = track.scrollLeft;
    const projected = from - velocity * 260; // inertia: where the throw would coast to
    const points = snapPoints();
    const to = points.reduce((best, p) => (Math.abs(p - projected) < Math.abs(best - projected) ? p : best), points[0] ?? from);
    glide = springValue({
      from, to, velocity: -velocity * 1000, ...spring.soft, restDelta: 0.5, restSpeed: 5,
      onUpdate: (v) => { track.scrollLeft = v; },
    });
    glide.then(() => rail.classList.remove('is-dragging'));
  });

  // A drag must not turn into a click on a card.
  track.addEventListener('click', (e) => {
    if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
  }, true);
}
