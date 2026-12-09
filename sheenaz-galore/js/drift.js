/* Large photographs drift at their own speed while in view
   ([data-parallax] = 0.04 to 0.14). The home page runs parallaxEffect()
   inside its own scroll loop; every other page calls initDrift().
   Never runs with reduced motion. */

import { $$, clamp, prefersReducedMotion } from "./utils.js";

export function parallaxEffect() {
  const items = $$("main [data-parallax]").map((el) => ({
    el,
    box: el.closest(".frame") || el,
    amount: clamp(parseFloat(el.dataset.parallax) || 0.1, 0.04, 0.14),
    top: 0,
    h: 1,
  }));
  // The monogram pattern on plum bands slides 120px against the scroll
  $$("main .pattern").forEach((el) => items.push({ el, box: el.parentElement, amount: 0, pattern: true, top: 0, h: 1 }));
  if (!items.length) return null;
  return {
    measure() {
      const y = window.scrollY;
      items.forEach((it) => {
        const r = it.box.getBoundingClientRect();
        it.top = r.top + y;
        it.h = r.height || 1;
      });
    },
    update(y, vw, vh) {
      items.forEach((it) => {
        const t = (y + vh - it.top) / (vh + it.h); // 0 entering, 1 leaving
        if (t < -0.1 || t > 1.1) return;
        if (it.pattern) {
          it.el.style.transform = `translate3d(0, ${(-60 + 120 * clamp(t, 0, 1)).toFixed(1)}px, 0)`;
          return;
        }
        const shift = -it.amount * 45 + it.amount * 90 * clamp(t, 0, 1);
        it.el.style.transform = `translate3d(0, ${shift.toFixed(2)}%, 0) scale(${(1 + it.amount).toFixed(3)})`;
      });
    },
  };
}

export function initDrift() {
  if (prefersReducedMotion() || !document.documentElement.classList.contains("motion")) return;
  const fx = parallaxEffect();
  if (!fx) return;

  let queued = false;
  const frame = () => {
    queued = false;
    fx.update(window.scrollY, window.innerWidth, window.innerHeight);
  };
  const measure = () => {
    fx.measure();
    frame();
  };
  window.addEventListener("scroll", () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(frame);
    }
  }, { passive: true });
  let timer;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(measure, 120);
  }, { passive: true });
  document.fonts?.ready.then(measure);
  window.addEventListener("load", measure, { once: true });
  measure();
}
