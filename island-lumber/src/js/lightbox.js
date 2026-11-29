// FLIP lightbox (3.12): from the photo to a centred, contain-fit view (0.9 s expo.inOut), backdrop
// to rgba(20,27,43,0.94), caption masked in after. Close with Esc, a click outside, or a swipe down
// faster than 600 px/s, which returns it to the photo. Focus trap, aria-modal, decode() first,
// arrow keys and swipes between photos. Transform and clip-path only.
import gsap from 'gsap';
import { MODE, DATA, $, $$, trapTab, inertOutside } from './util.js';
import { lockScroll, releaseScroll } from './scroll.js';

let lb = null;
let items = [];
let index = 0;
let opener = null;
let busy = false;

function bestSrc(img) {
  const set = img.closest('picture')?.querySelector('source[type="image/webp"]')?.srcset || '';
  const list = set.split(',').map((s) => s.trim().split(/\s+/)).filter((x) => x[0]).map(([u, w]) => [u, parseInt(w, 10)]);
  const need = Math.min(innerWidth, innerHeight * 1.2) * Math.min(window.devicePixelRatio || 1, 2);
  const pick = list.sort((a, b) => a[1] - b[1]).find(([, w]) => w >= need) || list.at(-1);
  return pick ? pick[0] : img.currentSrc || img.src;
}
const captionOf = (img) => (img.closest('figure')?.querySelector('figcaption') || img.closest('[data-card]')?.querySelector('.card__name'))?.textContent.trim() || '';

function build() {
  const labels = DATA.lightbox || { close: 'Close', previous: 'Previous', next: 'Next' };
  lb = document.createElement('div');
  lb.className = 'lb';
  lb.hidden = true;
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.innerHTML = `<div class="lb__backdrop" data-lb-close></div>
<div class="lb__bar"><span class="mono" data-lb-count></span><button class="label" type="button" data-lb-close-btn>${labels.close}</button></div>
<div class="lb__stage" data-lb-stage><div class="lb__frame" data-lb-frame><img class="lb__img" alt="" data-lb-img></div></div>
<div class="lb__foot"><p class="lb__cap mono"><span data-lb-cap></span></p><div class="lb__nav"><button class="label" type="button" data-lb-prev aria-label="${labels.previous}">&larr;</button><button class="label" type="button" data-lb-next aria-label="${labels.next}">&rarr;</button></div></div>`;
  document.body.append(lb);
  $('[data-lb-close-btn]', lb).addEventListener('click', () => close());
  $('[data-lb-prev]', lb).addEventListener('click', () => go(-1));
  $('[data-lb-next]', lb).addEventListener('click', () => go(1));
  $('[data-lb-stage]', lb).addEventListener('click', (e) => { if (e.target === e.currentTarget) close(); });
  $('.lb__backdrop', lb).addEventListener('click', () => close());
  lb.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    trapTab(e, lb);
  });
  // Swipes: sideways moves, down (fast) closes.
  let sx = 0; let sy = 0; let st = 0;
  const stage = $('[data-lb-stage]', lb);
  stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; st = performance.now(); });
  stage.addEventListener('pointerup', (e) => {
    const dx = e.clientX - sx; const dy = e.clientY - sy; const dt = Math.max(1, performance.now() - st) / 1000;
    if (dy > 60 && dy / dt > 600 && Math.abs(dy) > Math.abs(dx)) close();
    else if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  });
}

/** Contain-fit rect for an image of aspect `ar` inside the stage. */
function fitRect(ar) {
  const stage = $('[data-lb-stage]', lb).getBoundingClientRect();
  const pad = 0;
  let w = stage.width - pad * 2;
  let h = w / ar;
  if (h > stage.height) { h = stage.height; w = h * ar; }
  return { x: stage.left + (stage.width - w) / 2, y: stage.top + (stage.height - h) / 2, w, h };
}
/** Transforms + clip that make the frame (at `F`) look like the photo's box `T` (object-fit: cover). */
function fromThumb(F, T) {
  const s = Math.max(T.width / F.w, T.height / F.h);
  const visW = T.width / s;
  const visH = T.height / s;
  return {
    x: T.left + T.width / 2 - (F.x + F.w / 2), y: T.top + T.height / 2 - (F.y + F.h / 2), scale: s,
    clipPath: `inset(${((F.h - visH) / 2).toFixed(2)}px ${((F.w - visW) / 2).toFixed(2)}px ${((F.h - visH) / 2).toFixed(2)}px ${((F.w - visW) / 2).toFixed(2)}px)`,
  };
}

async function show(i, animateFrom) {
  index = (i + items.length) % items.length;
  const thumb = items[index];
  const img = $('[data-lb-img]', lb);
  const frame = $('[data-lb-frame]', lb);
  const cap = $('[data-lb-cap]', lb);
  img.src = bestSrc(thumb);
  img.alt = thumb.alt;
  $('[data-lb-count]', lb).textContent = `${index + 1}/${items.length}`;
  try { await img.decode(); } catch { /* show anyway */ }
  const ar = (img.naturalWidth || thumb.naturalWidth) / (img.naturalHeight || thumb.naturalHeight);
  const F = fitRect(ar);
  gsap.set(frame, { position: 'fixed', left: F.x, top: F.y, width: F.w, height: F.h, x: 0, y: 0, scale: 1, clipPath: 'inset(0px 0px 0px 0px)', transformOrigin: '50% 50%' });
  cap.textContent = captionOf(thumb);
  gsap.fromTo(cap, { yPercent: 100 }, { yPercent: 0, duration: 0.6, ease: 'power3.out', delay: animateFrom ? 0.55 : 0.1 });
  if (animateFrom && !MODE.reduced) {
    const from = fromThumb(F, thumb.getBoundingClientRect());
    await gsap.fromTo(frame, from, { x: 0, y: 0, scale: 1, clipPath: 'inset(0px 0px 0px 0px)', duration: 0.9, ease: 'expo.inOut' });
  } else {
    await gsap.fromTo(frame, { opacity: 0 }, { opacity: 1, duration: 0.35 });
  }
}
async function go(dir) {
  if (busy || items.length < 2) return;
  busy = true;
  await gsap.to($('[data-lb-frame]', lb), { opacity: 0, duration: 0.2 });
  await show(index + dir, false);
  busy = false;
}

/** Open `img`; Previous/Next move through `group` (default: the page's framed photos). */
export async function open(img, group = null) {
  if (busy) return;
  if (!lb) build();
  items = group || $$('main .frame img').filter((x) => x.getClientRects().length && x.closest('.frame').getClientRects().length && !x.closest('.card'));
  index = Math.max(0, items.indexOf(img));
  opener = img.closest('a, button, [tabindex]') || img.closest('.frame');
  busy = true;
  lb.hidden = false;
  lockScroll();
  inertOutside(lb, true);
  gsap.fromTo($('.lb__backdrop', lb), { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' });
  gsap.fromTo([$('.lb__bar', lb), $('.lb__nav', lb)], { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 0.4 });
  $('[data-lb-close-btn]', lb).focus({ preventScroll: true });
  await show(index, true);
  busy = false;
}

export async function close() {
  if (!lb || lb.hidden || busy) return;
  busy = true;
  const frame = $('[data-lb-frame]', lb);
  const thumb = items[index];
  const r = thumb.getBoundingClientRect();
  const onScreen = r.bottom > 0 && r.top < innerHeight && r.width > 0;
  gsap.to([$('.lb__bar', lb), $('.lb__foot', lb)], { opacity: 0, duration: 0.25 });
  gsap.to($('.lb__backdrop', lb), { opacity: 0, duration: 0.6, delay: 0.25 });
  if (onScreen && !MODE.reduced) {
    const F = { x: parseFloat(frame.style.left), y: parseFloat(frame.style.top), w: frame.offsetWidth, h: frame.offsetHeight };
    await gsap.to(frame, { ...fromThumb(F, r), duration: 0.9, ease: 'expo.inOut' });
  } else {
    await gsap.to(frame, { opacity: 0, duration: 0.3 });
  }
  lb.hidden = true;
  gsap.set([$('.lb__bar', lb), $('.lb__foot', lb)], { clearProps: 'opacity' });
  inertOutside(lb, false);
  releaseScroll();
  if (opener) {
    if (!opener.hasAttribute('tabindex') && !/^(A|BUTTON)$/.test(opener.tagName)) opener.setAttribute('tabindex', '-1');
    opener.focus({ preventScroll: true });
  }
  busy = false;
}
