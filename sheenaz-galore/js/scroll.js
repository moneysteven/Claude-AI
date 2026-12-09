/* Smooth scrolling and scroll-linked animation.
   - Lenis (MIT): mouse/trackpad devices only. Touch devices keep their own
     native momentum scrolling, and reduced motion turns it off entirely.
   - GSAP + ScrollTrigger (free standard licence): loaded only on pages that
     have scroll scenes ([data-scene]), and never with reduced motion. */

import { state, hasFinePointer, prefersReducedMotion, loadScript } from "./utils.js";

const vendor = (file) => new URL(`./vendor/${file}`, import.meta.url).href;

export async function initScroll() {
  const calm = prefersReducedMotion();
  const wantsScenes = !calm && document.querySelector("[data-scene]");

  if (wantsScenes) {
    try {
      await loadScript(vendor("gsap.min.js"));
      await loadScript(vendor("ScrollTrigger.min.js"));
      state.gsap = window.gsap;
      state.ScrollTrigger = window.ScrollTrigger;
      state.gsap.registerPlugin(state.ScrollTrigger);
    } catch (err) {
      console.warn(err);
      state.gsap = state.ScrollTrigger = null;
    }
  }

  if (!calm && hasFinePointer()) {
    try {
      const { default: Lenis } = await import(vendor("lenis.mjs"));
      const lenis = new Lenis({
        lerp: 0.09,
        smoothWheel: true,
        anchors: true,
        autoRaf: !state.gsap,
        // Menus, sheets and anything marked data-lenis-prevent scroll natively
        prevent: (node) => Boolean(node.closest && node.closest("dialog, [data-lenis-prevent]")),
      });
      if (state.gsap) {
        lenis.on("scroll", state.ScrollTrigger.update);
        state.gsap.ticker.add((time) => lenis.raf(time * 1000));
        state.gsap.ticker.lagSmoothing(0);
      }
      state.lenis = lenis;
      if (document.documentElement.classList.contains("is-locked")) lenis.stop();
    } catch (err) {
      console.warn(err);
    }
  }

  return state;
}
