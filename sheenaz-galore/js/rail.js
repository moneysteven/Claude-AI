/* Swipe rails: native scroll-snap does the swiping; this adds
   - a small spring bounce when a fling hits either end,
   - drag-to-scroll with a mouse (touch already scrolls natively),
   - a thin rounded progress bar under the rail. */

import { prefersReducedMotion } from "./utils.js";

function springEasing() {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--ease-spring").trim();
  return v || "cubic-bezier(0.32, 0.72, 0, 1)";
}

export function initRail(rail) {
  if (!rail || rail.dataset.railReady) return;
  rail.dataset.railReady = "1";
  const track = rail.firstElementChild;
  const progress = rail.parentElement.querySelector("[data-rail-progress]");
  const calm = prefersReducedMotion();

  let lastLeft = rail.scrollLeft;
  let lastTime = performance.now();
  let velocity = 0;
  let endTimer = 0;

  const max = () => rail.scrollWidth - rail.clientWidth;

  const updateProgress = () => {
    if (!progress) return;
    const m = max();
    const ratio = m > 0 ? rail.scrollLeft / m : 0;
    const visible = rail.clientWidth / rail.scrollWidth;
    progress.style.setProperty("--rail-size", String(Math.min(1, visible)));
    progress.style.setProperty("--rail-pos", String(ratio));
    progress.hidden = m <= 1;
  };

  const bounce = (direction) => {
    if (calm || !track.animate) return;
    const distance = Math.min(14, Math.abs(velocity) * 6) * direction;
    if (Math.abs(distance) < 3) return;
    try {
      track.animate([{ transform: `translateX(${-distance}px)` }, { transform: "translateX(0)" }], { duration: 650, easing: springEasing() });
    } catch {
      track.animate([{ transform: `translateX(${-distance}px)` }, { transform: "translateX(0)" }], { duration: 650, easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
    }
  };

  const onEnd = () => {
    const m = max();
    if (rail.scrollLeft <= 1 && velocity < -0.4) bounce(-1);
    else if (rail.scrollLeft >= m - 1 && velocity > 0.4) bounce(1);
    velocity = 0;
  };

  rail.addEventListener("scroll", () => {
    const now = performance.now();
    const dt = Math.max(1, now - lastTime);
    velocity = (rail.scrollLeft - lastLeft) / dt; // px per ms
    lastLeft = rail.scrollLeft;
    lastTime = now;
    updateProgress();
    clearTimeout(endTimer);
    endTimer = setTimeout(onEnd, 90);
  }, { passive: true });

  // Mouse drag (touch and trackpads already scroll natively)
  let dragging = false;
  let startX = 0;
  let startLeft = 0;
  let moved = false;
  rail.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || max() <= 0) return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    startLeft = rail.scrollLeft;
    rail.classList.add("is-dragging");
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 4) moved = true;
    rail.scrollLeft = startLeft - dx;
  });
  window.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;
    rail.classList.remove("is-dragging");
  });
  // A drag must not count as a click on a card
  rail.addEventListener("click", (e) => {
    if (moved) {
      e.preventDefault();
      e.stopPropagation();
      moved = false;
    }
  }, true);

  // A rail of plain text (reviews) has nothing to Tab to, so when it scrolls
  // the rail itself takes focus: the arrow keys then scroll it.
  const focusable = () => rail.querySelector("a[href], button, input, select, textarea, [tabindex]");
  const updateFocus = () => {
    if (focusable()) return;
    if (max() > 1) {
      rail.tabIndex = 0;
      rail.setAttribute("role", "region");
      rail.setAttribute("aria-label", rail.dataset.railLabel || "Scrolling list");
    } else {
      rail.removeAttribute("tabindex");
      rail.removeAttribute("role");
      rail.removeAttribute("aria-label");
    }
  };

  // Arrows (shown with a mouse): one card at a time, greyed out at either end
  const wrap = rail.parentElement;
  const prev = wrap.querySelector("[data-rail-prev]");
  const next = wrap.querySelector("[data-rail-next]");
  const step = () => {
    const item = track.firstElementChild;
    if (!item) return rail.clientWidth * 0.8;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return item.getBoundingClientRect().width + gap;
  };
  const updateArrows = () => {
    const m = max();
    if (prev) prev.disabled = rail.scrollLeft <= 2;
    if (next) next.disabled = rail.scrollLeft >= m - 2;
    const arrows = wrap.querySelector("[data-rail-arrows]");
    if (arrows) arrows.hidden = m <= 1;
  };
  const go = (dir) => rail.scrollBy({ left: dir * step(), behavior: calm ? "auto" : "smooth" });
  prev?.addEventListener("click", () => go(-1));
  next?.addEventListener("click", () => go(1));
  rail.addEventListener("scroll", updateArrows, { passive: true });

  new ResizeObserver(() => { updateProgress(); updateFocus(); updateArrows(); }).observe(rail);
  updateProgress();
  updateFocus();
  updateArrows();
}
