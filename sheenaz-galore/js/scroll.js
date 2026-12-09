/* Smooth scrolling (Lenis, MIT) on mouse and trackpad devices only.
   Touch devices keep their own momentum scrolling, and reduced motion
   turns it off entirely. Scroll-linked effects read window.scrollY, which
   Lenis keeps up to date, so they work the same with or without it. */

import { state, hasFinePointer, prefersReducedMotion } from "./utils.js";

const vendor = (file) => new URL(`./vendor/${file}`, import.meta.url).href;

export async function initScroll() {
  if (prefersReducedMotion() || !hasFinePointer()) return state;
  try {
    const { default: Lenis } = await import(vendor("lenis.mjs"));
    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      anchors: true,
      autoRaf: true,
      // Menus, sheets and anything marked data-lenis-prevent scroll natively
      prevent: (node) => Boolean(node.closest && node.closest("dialog, [data-lenis-prevent]")),
    });
    state.lenis = lenis;
    if (document.documentElement.classList.contains("is-locked")) lenis.stop();
  } catch (err) {
    console.warn(err);
  }
  return state;
}
