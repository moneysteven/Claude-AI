/* Header, menu and "back to top".
   Header:
   - the plum announcement bar slides away with the first scroll (--bar-shift),
   - over a film ([data-header-over]) it is clear with ivory text (.is-over),
   - past the first screen it hides on the way down and returns on the way up.
   Menu: a <dialog> holding a floating card of links; on wide screens a second
   card beside it holds a photograph that changes as you point at each link. */

import { $, $$, lockScroll, afterTransition, nextFrame, prefersReducedMotion, state } from "./utils.js";

// "Back to top": a smooth scroll, then focus goes to the page's main content
// so the next Tab starts from the top
export function initToTop() {
  document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-to-top]");
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const calm = prefersReducedMotion();
    if (state.lenis) state.lenis.scrollTo(0, { immediate: calm, duration: 1.4 });
    else window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
    $("#main")?.focus({ preventScroll: true });
  });
}

export function initHeader() {
  const header = $("[data-header]");
  if (!header) return;
  const html = document.documentElement;
  const announce = $("[data-announce]", header);
  const over = $$("[data-header-over]");

  let barH = 0;
  let navH = 0;
  let lastY = window.scrollY;
  let hidden = false;
  let queued = false;

  const measure = () => {
    barH = announce ? announce.offsetHeight : 0;
    navH = header.offsetHeight - barH;
  };

  const update = () => {
    queued = false;
    const y = Math.max(0, window.scrollY);
    const shift = Math.min(y, barH);
    header.style.setProperty("--bar-shift", `${shift}px`);

    // Over a film while the bottom of the header is inside it
    const line = barH - shift + navH * 0.5;
    const isOver = over.some((el) => {
      const r = el.getBoundingClientRect();
      return r.top <= line && r.bottom > line;
    });
    header.classList.toggle("is-over", isOver);
    header.classList.toggle("is-scrolled", y > barH);

    if (html.classList.contains("is-locked")) return;
    const delta = y - lastY;
    if (Math.abs(delta) < 6) return;
    // Hide only once the first screen is behind us (the home logo animation
    // ends there), and never while something in the header has focus
    const past = y > Math.max(window.innerHeight * 1.05, 400);
    const hide = delta > 0 && past;
    if (hide !== hidden) {
      hidden = hide;
      header.classList.toggle("is-hidden", hide);
    }
    lastY = y;
  };

  const queue = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };

  measure();
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", () => { measure(); queue(); }, { passive: true });
  update();
  html.classList.add("header-ready");
}

export function initMenu() {
  const dialog = $("[data-menu]");
  const openBtn = $("[data-menu-open]");
  if (!dialog || !openBtn || typeof dialog.showModal !== "function") return;
  const closeBtn = $("[data-menu-close]", dialog);
  const pictures = $$(".menu__media img", dialog);

  const show = (n) => {
    const i = Number(n);
    if (!Number.isFinite(i) || !pictures[i]) return;
    pictures.forEach((img, k) => img.classList.toggle("is-on", k === i));
  };

  const open = async () => {
    if (dialog.open) return;
    dialog.classList.remove("is-closing");
    show(0);
    dialog.showModal();
    openBtn.setAttribute("aria-expanded", "true");
    lockScroll(true);
    await nextFrame();
    dialog.classList.add("is-open");
  };

  const close = async () => {
    if (!dialog.open || dialog.classList.contains("is-closing")) return;
    dialog.classList.add("is-closing");
    dialog.classList.remove("is-open");
    await afterTransition($(".menu__panel", dialog) || dialog, prefersReducedMotion() ? 250 : 800);
    dialog.close();
  };

  dialog.addEventListener("close", () => {
    dialog.classList.remove("is-open", "is-closing");
    openBtn.setAttribute("aria-expanded", "false");
    lockScroll(false);
  });
  // Esc: animate out instead of vanishing
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  openBtn.addEventListener("click", open);
  closeBtn?.addEventListener("click", close);

  // The photograph follows the link under the pointer or with focus
  dialog.addEventListener("pointerover", (e) => {
    const a = e.target.closest("[data-menu-media]");
    if (a) show(a.dataset.menuMedia);
  });
  dialog.addEventListener("focusin", (e) => {
    const a = e.target.closest("[data-menu-media]");
    if (a) show(a.dataset.menuMedia);
  });

  // Links to a section of the current page just close the menu
  dialog.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.pathname === location.pathname && url.hash) close();
  });
}
