// Wear the yard (3.9): Draggable on x with inertia, bounded to the track, edgeResistance 0.85,
// snapping to card starts. While dragging, cards skew by velocity (clamp(-6, 6, v / -300)) and
// settle with elastic.out(1, 0.6) over 0.9 s. Arrow keys move one card. With the mockups present,
// hover/focus (or a 300 ms long-press) crossfades to the detail, and a click or Enter opens the
// lightbox.
import gsap from 'gsap';
import { MODE, $, $$, clamp } from './util.js';

export function initMerch() {
  const rail = $('[data-rail]');
  if (!rail) return;
  const track = $('[data-rail-track]', rail);
  const cards = $$('[data-card]', track);
  // With the renderings: a click (not a drag) or Enter opens the card's image in the lightbox (3.12),
  // and Previous/Next move through the four renderings.
  const heroOf = (card) => $('.card__hero img', card);
  const heroes = cards.map(heroOf).filter(Boolean);
  const openCard = (card) => {
    const img = card && heroOf(card);
    if (img) import('./lightbox.js').then((m) => m.open(img, heroes));
  };
  if (heroes.length) {
    track.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !cards.includes(document.activeElement)) return;
      e.preventDefault();
      openCard(document.activeElement);
    });
  }
  if (MODE.reduced) {
    // No drag in reduced motion (the rail is a plain list): a click opens the image.
    if (heroes.length) track.addEventListener('click', (e) => openCard(e.target.closest('[data-card]')));
    return;
  }
  let snaps = [];
  let bounds = { minX: 0, maxX: 0 };
  const measure = () => {
    const pad = parseFloat(getComputedStyle(rail).paddingLeft) || 0;
    const minX = Math.min(0, rail.clientWidth - pad * 2 - track.scrollWidth);
    bounds = { minX, maxX: 0 };
    snaps = cards.map((c) => Math.max(minX, -c.offsetLeft));
  };
  measure();
  addEventListener('resize', measure);
  const nearest = (x) => snaps.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a), snaps[0] ?? 0);

  // Detail crossfade (only when the concept renderings exist).
  for (const card of cards) {
    const detail = $('.card__detail', card);
    if (!detail) continue;
    const on = () => gsap.to(detail, { opacity: 1, duration: 0.9, ease: 'power2.out' });
    const off = () => gsap.to(detail, { opacity: 0, duration: 0.9, ease: 'power2.out' });
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); });
    card.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') off(); });
    card.addEventListener('focus', on);
    card.addEventListener('blur', off);
    let timer = 0;
    card.addEventListener('touchstart', () => { timer = setTimeout(on, 300); }, { passive: true });
    card.addEventListener('touchend', () => { clearTimeout(timer); off(); });
  }

  import('./drag.js').then(({ Draggable, InertiaPlugin }) => {
    const skewTo = cards.map((c) => gsap.quickSetter(c, 'skewX', 'deg'));
    const skew = () => {
      const v = InertiaPlugin.getVelocity(track, 'x') || 0;
      const k = clamp(v / -300, -6, 6);
      skewTo.forEach((set) => set(k));
    };
    const settle = () => gsap.to(cards, { skewX: 0, duration: 0.9, ease: 'elastic.out(1, 0.6)', overwrite: true });
    const [d] = Draggable.create(track, {
      type: 'x', inertia: true, edgeResistance: 0.85, bounds: () => bounds, allowNativeTouchScrolling: true,
      snap: { x: (x) => nearest(x) },
      onPress: measure,
      onDrag: skew,
      onThrowUpdate: skew,
      onRelease() { if (!this.tween) settle(); },
      onClick(e) { openCard(e.target.closest?.('[data-card]')); },
      onThrowComplete: settle,
    });
    // Keyboard: arrow keys move one card.
    track.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = cards.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      const next = clamp(i + (e.key === 'ArrowRight' ? 1 : -1), 0, cards.length - 1);
      cards[next].focus({ preventScroll: true });
      gsap.to(track, { x: snaps[next], duration: 0.6, ease: 'power3.out', onUpdate: () => d.update() });
    });
    // Focus by Tab keeps the focused card in view.
    track.addEventListener('focusin', (e) => {
      const i = cards.indexOf(e.target);
      if (i >= 0) gsap.to(track, { x: snaps[i], duration: 0.6, ease: 'power3.out', onUpdate: () => d.update() });
    });
  });
}
