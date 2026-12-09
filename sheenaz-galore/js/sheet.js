/* Drag to dismiss, for the quick view sheet and the bag.
   - The panel follows the finger 1:1 towards closing, with a rubber band
     the other way.
   - On release it closes if dragged past 30% of its size or flicked faster
     than 0.5px per ms, and otherwise springs back.
   - The content still scrolls: a drag starts from the grab handle, or when
     the content is already at the top and the finger moves down.
   - With a mouse, the grab handle can be dragged too.
   axis() returns "y" (pull down), "x" (push right) or null (no dragging). */

import { prefersReducedMotion, clamp } from "./utils.js";

const START = 6;         // px of movement before a gesture is decided
const DISMISS_AT = 0.3;  // share of the panel size
const FLING = 0.5;       // px per ms
const RUBBER_LIMIT = 90; // px the panel can stretch the wrong way

// Rubber band: the further you pull, the less it moves (like iOS)
const rubber = (x, d) => (1 - 1 / ((x * 0.55) / d + 1)) * d;

function readEasing(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function safeAnimate(el, frames, opts) {
  try {
    return el.animate(frames, opts);
  } catch {
    return el.animate(frames, { ...opts, easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
  }
}

export function dragToDismiss({ dialog, panel, scrim, scroller, axis, onDismiss }) {
  let g = null; // the current gesture

  const transformFor = (ax, off) => (ax === "y" ? `translate3d(0, ${off}px, 0)` : `translate3d(${off}px, 0, 0)`);
  const sizeOf = (ax) => (ax === "y" ? panel.offsetHeight : panel.offsetWidth) || 1;
  // The panels float a little off the screen edge: the way out covers that too
  const gapOf = (ax) => {
    const r = panel.getBoundingClientRect();
    return Math.max(0, ax === "y" ? window.innerHeight - r.bottom : window.innerWidth - r.right);
  };

  function start(x, y, target, kind) {
    const ax = axis();
    if (!ax || !dialog.open || !dialog.classList.contains("is-open")) return;
    if (target.closest("[data-sheet-nodrag]")) return;
    g = {
      ax,
      kind,
      x0: x,
      y0: y,
      onHandle: Boolean(target.closest("[data-sheet-handle]")),
      atTop: !scroller || scroller.scrollTop <= 0,
      mode: null,
      off: 0,
      size: sizeOf(ax),
      gap: gapOf(ax),
      samples: [],
    };
  }

  function decide(dx, dy) {
    if (g.ax === "y") {
      const vertical = Math.abs(dy) > Math.abs(dx);
      return vertical && (g.onHandle || (dy > 0 && g.atTop && (!scroller || scroller.scrollTop <= 0)));
    }
    return Math.abs(dx) > Math.abs(dy) && (g.onHandle || dx > 0);
  }

  function move(x, y, e) {
    if (!g) return;
    const dx = x - g.x0;
    const dy = y - g.y0;
    if (g.mode === null) {
      if (Math.abs(dx) < START && Math.abs(dy) < START) return;
      g.mode = decide(dx, dy) ? "drag" : "none";
      if (g.mode === "drag") {
        dialog.classList.add("is-dragging");
        panel.getAnimations().forEach((a) => a.cancel());
        g.x0 = x;
        g.y0 = y;
      }
    }
    if (g.mode !== "drag") return;
    if (e.cancelable) e.preventDefault();
    const d = g.ax === "y" ? y - g.y0 : x - g.x0;
    g.off = d >= 0 ? d : -rubber(-d, RUBBER_LIMIT);
    panel.style.transform = transformFor(g.ax, g.off);
    if (scrim) scrim.style.opacity = String(1 - clamp(g.off / g.size, 0, 1) * 0.85);
    const t = performance.now();
    g.samples.push({ t, off: g.off });
    while (g.samples.length > 2 && t - g.samples[0].t > 100) g.samples.shift();
  }

  function end() {
    if (!g) return;
    const gesture = g;
    g = null;
    if (gesture.mode !== "drag") return;

    const now = performance.now();
    const first = gesture.samples[0];
    const v = first && now - first.t > 0 ? (gesture.off - first.off) / (now - first.t) : 0;
    const shouldClose = (gesture.off > gesture.size * DISMISS_AT && v > -0.3) || v > FLING;
    const calm = prefersReducedMotion();
    const from = transformFor(gesture.ax, gesture.off);
    const scrimFrom = scrim ? Number(scrim.style.opacity || 1) : 1;

    if (shouldClose) {
      if (calm) {
        onDismiss();
        return;
      }
      const remaining = Math.max(0, gesture.size - gesture.off);
      const duration = clamp(remaining / Math.max(v, 1.4), 140, 340);
      const anim = safeAnimate(panel, [{ transform: from }, { transform: transformFor(gesture.ax, gesture.size + gesture.gap + 24) }],
        { duration, easing: "cubic-bezier(0.25, 0.8, 0.4, 1)", fill: "forwards" });
      if (scrim) safeAnimate(scrim, [{ opacity: scrimFrom }, { opacity: 0 }], { duration, easing: "linear", fill: "forwards" });
      anim.finished.catch(() => {}).then(() => onDismiss());
      return;
    }

    // Spring back
    panel.style.transform = "";
    if (scrim) scrim.style.opacity = "";
    if (calm || Math.abs(gesture.off) < 1) {
      dialog.classList.remove("is-dragging");
      return;
    }
    const anim = safeAnimate(panel, [{ transform: from }, { transform: "translate3d(0, 0, 0)" }],
      { duration: 560, easing: readEasing("--ease-spring", "cubic-bezier(0.32, 0.72, 0, 1)") });
    if (scrim) safeAnimate(scrim, [{ opacity: scrimFrom }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
    anim.finished.catch(() => {}).then(() => {
      if (!g) dialog.classList.remove("is-dragging");
    });
  }

  // Touch: the listener must not be passive so a drag can stop the scroll
  panel.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) { g = null; return; }
    const t = e.touches[0];
    start(t.clientX, t.clientY, e.target, "touch");
  }, { passive: true });
  panel.addEventListener("touchmove", (e) => {
    if (!g || g.kind !== "touch") return;
    if (e.touches.length !== 1) { end(); return; }
    const t = e.touches[0];
    move(t.clientX, t.clientY, e);
  }, { passive: false });
  panel.addEventListener("touchend", end);
  panel.addEventListener("touchcancel", end);

  // Mouse: drag the grab handle
  panel.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !e.target.closest("[data-sheet-handle]")) return;
    start(e.clientX, e.clientY, e.target, "mouse");
    if (!g) return;
    const target = e.target.closest("[data-sheet-handle]");
    target.setPointerCapture?.(e.pointerId);
    const onMove = (ev) => move(ev.clientX, ev.clientY, ev);
    const onUp = () => {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerup", onUp);
      target.removeEventListener("pointercancel", onUp);
      end();
    };
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
    target.addEventListener("pointercancel", onUp);
  });

  // Tidy up after any close, however it happened
  dialog.addEventListener("close", () => {
    g = null;
    panel.getAnimations().forEach((a) => a.cancel());
    scrim?.getAnimations().forEach((a) => a.cancel());
    panel.style.transform = "";
    if (scrim) scrim.style.opacity = "";
    dialog.classList.remove("is-dragging");
  });
}
