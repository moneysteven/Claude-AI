/* Custom cursor, magnetic buttons and pointer light: mouse/trackpad only,
   never with reduced motion. Elements with data-cursor="View" (or "Play")
   turn the cursor into a labelled disc; [data-magnetic] elements pull up to
   12px; [data-glow] cards are lit where the pointer is (--gx/--gy). */

import { $$, hasFinePointer, prefersReducedMotion, clamp } from "./utils.js";

const enabled = () => hasFinePointer() && !prefersReducedMotion();

export function initCursor() {
  if (!enabled()) return;

  const root = document.createElement("div");
  root.className = "cursor is-hidden";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = '<div class="cursor__ring"><span></span></div><div class="cursor__bubble"><span></span></div><div class="cursor__dot"></div>';
  document.body.append(root);
  document.documentElement.classList.add("has-cursor");

  const dot = root.querySelector(".cursor__dot");
  const ring = root.querySelector(".cursor__ring");
  const bubble = root.querySelector(".cursor__bubble");
  const label = bubble.firstElementChild;

  let x = -100, y = -100, rx = x, ry = y, bx = x, by = y;
  let raf = 0;

  const tick = () => {
    rx += (x - rx) * 0.22;
    ry += (y - ry) * 0.22;
    bx += (x - bx) * 0.16;
    by += (y - by) * 0.16;
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    bubble.style.transform = `translate3d(${bx}px, ${by}px, 0)`;
    const moving = Math.abs(x - rx) + Math.abs(y - ry) + Math.abs(x - bx) + Math.abs(y - by) > 0.2;
    raf = moving ? requestAnimationFrame(tick) : 0;
  };

  let lastTarget = null;
  const updateTarget = (target) => {
    if (target === lastTarget || !(target instanceof Element)) return;
    lastTarget = target;
    const media = target.closest("[data-cursor]");
    if (media) {
      label.textContent = media.dataset.cursor;
      root.classList.add("is-media");
      root.classList.remove("is-link");
    } else {
      root.classList.remove("is-media");
      root.classList.toggle("is-link", Boolean(target.closest("a, button, label, summary, [role='button'], input, select")));
    }
  };

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") {
      root.classList.add("is-hidden");
      return;
    }
    x = e.clientX;
    y = e.clientY;
    dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    if (root.classList.contains("is-hidden")) {
      rx = bx = x;
      ry = by = y;
      root.classList.remove("is-hidden");
    }
    updateTarget(e.target);
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });

  document.documentElement.addEventListener("mouseleave", () => root.classList.add("is-hidden"));
  window.addEventListener("blur", () => root.classList.add("is-hidden"));
  window.addEventListener("pointerdown", () => root.classList.add("is-down"), { passive: true });
  window.addEventListener("pointerup", () => root.classList.remove("is-down"), { passive: true });
  // After scrolling the element under the pointer changes without a move
  window.addEventListener("scroll", () => {
    const el = document.elementFromPoint(x, y);
    if (el) updateTarget(el);
  }, { passive: true });
}

export function initMagnetic(root = document) {
  if (!enabled()) return;
  $$("[data-magnetic]", root).forEach(bindMagnetic);
}

export function bindMagnetic(el, max = 12) {
  if (!enabled() || el.dataset.magneticBound) return;
  el.dataset.magneticBound = "1";
  let mx = 0, my = 0;
  el.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    // Work from the element's resting position, not its pulled one
    const cx = r.left - mx + r.width / 2;
    const cy = r.top - my + r.height / 2;
    mx = clamp(((e.clientX - cx) / (r.width / 2)) * max, -max, max);
    my = clamp(((e.clientY - cy) / (r.height / 2)) * max * 0.6, -max, max);
    el.classList.add("is-magnet");
    el.style.setProperty("--mx", `${mx.toFixed(2)}px`);
    el.style.setProperty("--my", `${my.toFixed(2)}px`);
  });
  el.addEventListener("pointerleave", () => {
    mx = my = 0;
    el.classList.remove("is-magnet");
    el.style.setProperty("--mx", "0px");
    el.style.setProperty("--my", "0px");
  });
}

/* A soft light follows the pointer across [data-glow] cards. CSS fades it in
   on hover (--glow-o, once html has .has-glow); this only places it. */
export function initGlow() {
  if (!enabled()) return;
  document.documentElement.classList.add("has-glow");
  let card = null;
  let px = 0;
  let py = 0;
  let queued = false;
  const place = () => {
    queued = false;
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--gx", `${(px - r.left).toFixed(1)}px`);
    card.style.setProperty("--gy", `${(py - r.top).toFixed(1)}px`);
  };
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    card = e.target instanceof Element ? e.target.closest("[data-glow]") : null;
    if (!card) return;
    px = e.clientX;
    py = e.clientY;
    if (!queued) {
      queued = true;
      requestAnimationFrame(place);
    }
  }, { passive: true });
}
