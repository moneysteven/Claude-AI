/* Marquee ribbon. Drifts slowly, speeds up with scrolling and follows the
   scroll direction, then settles back. Has a pause button (moving content
   must be stoppable), and stays still with reduced motion. */

import { $, prefersReducedMotion, state } from "./utils.js";

export function initMarquee(root, items) {
  if (!root) return;
  const track = $("[data-marquee-track]", root);
  const toggle = $("[data-marquee-toggle]", root);
  if (!track) return;

  // Text from site.config.js (MARQUEE)
  if (Array.isArray(items) && items.length) {
    const group = () => {
      const g = document.createElement("div");
      g.className = "marquee__group";
      items.forEach((text) => {
        const item = document.createElement("span");
        item.className = "marquee__item";
        item.textContent = text;
        const sep = document.createElement("span");
        sep.className = "marquee__sep";
        sep.setAttribute("aria-hidden", "true");
        sep.textContent = "•";
        g.append(item, sep);
      });
      return g;
    };
    const first = group();
    track.replaceChildren(first);
    const label = $("[data-marquee-label]", root);
    if (label) label.textContent = items.join(". ") + ".";
  }

  if (prefersReducedMotion() || !track.animate) {
    root.classList.add("is-static");
    if (toggle) toggle.hidden = true;
    return;
  }

  // Repeat the group until it is wider than two screens, then loop it seamlessly
  const first = track.firstElementChild;
  const fill = () => {
    while (track.children.length > 1) track.lastElementChild.remove();
    const need = Math.max(2, Math.ceil((window.innerWidth * 2) / Math.max(1, first.offsetWidth)));
    for (let i = 1; i < need; i++) {
      const copy = first.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      track.append(copy);
    }
  };
  fill();

  const groupWidth = () => first.offsetWidth;
  let anim = null;
  const build = () => {
    anim?.cancel();
    const w = groupWidth();
    const duration = Math.max(12000, w * 22);
    anim = track.animate(
      [{ transform: "translate3d(0, 0, 0)" }, { transform: `translate3d(${-w}px, 0, 0)` }],
      { duration, iterations: Infinity },
    );
    // Start deep into the loop so scrolling back up (reverse play) never
    // reaches the very beginning, where an animation would stop.
    anim.currentTime = duration * 1000;
    if (root.classList.contains("is-paused")) anim.pause();
  };
  build();

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { fill(); build(); }, 200);
  });

  // Scroll-linked speed, only while the ribbon is on screen
  let visible = false;
  let rate = 1;
  let direction = 1;
  let lastY = window.scrollY;
  let raf = 0;
  const loop = () => {
    const y = window.scrollY;
    const dy = y - lastY;
    lastY = y;
    if (Math.abs(dy) > 0.5) direction = dy > 0 ? 1 : -1;
    const boost = Math.min(4, Math.abs(state.lenis ? state.lenis.velocity : dy) * 0.12);
    const target = direction * (1 + boost);
    rate += (target - rate) * 0.08;
    if (anim && !root.classList.contains("is-paused")) anim.playbackRate = rate;
    raf = visible ? requestAnimationFrame(loop) : 0;
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !raf) {
      lastY = window.scrollY;
      raf = requestAnimationFrame(loop);
    }
  }).observe(root);

  toggle?.addEventListener("click", () => {
    const paused = root.classList.toggle("is-paused");
    paused ? anim.pause() : anim.play();
    toggle.setAttribute("aria-pressed", String(paused)); // the name stays "Pause the moving text"
    toggle.querySelector("use")?.setAttribute("href", `img/icons.svg#${paused ? "play" : "pause"}`);
  });
}
