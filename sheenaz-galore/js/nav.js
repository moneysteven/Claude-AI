/* Header (hides on the way down, returns on the way up) and the mobile menu. */

import { $, lockScroll, afterTransition, nextFrame, prefersReducedMotion } from "./utils.js";

export function initHeader() {
  const header = $("[data-header]");
  if (!header) return;

  let lastY = window.scrollY;
  let queued = false;

  const update = () => {
    queued = false;
    const y = Math.max(0, window.scrollY);
    header.classList.toggle("is-scrolled", y > 24);
    if (document.documentElement.classList.contains("is-locked")) return;
    const delta = y - lastY;
    if (Math.abs(delta) < 6) return;
    const pastHero = y > window.innerHeight * 0.4;
    header.classList.toggle("is-hidden", delta > 0 && pastHero);
    lastY = y;
  };

  window.addEventListener("scroll", () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  update();
}

export function initMenu() {
  const dialog = $("[data-menu]");
  const openBtn = $("[data-menu-open]");
  if (!dialog || !openBtn || typeof dialog.showModal !== "function") return;
  const closeBtn = $("[data-menu-close]", dialog);

  const open = async () => {
    if (dialog.open) return;
    dialog.classList.remove("is-closing");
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
    if (!prefersReducedMotion()) await afterTransition(dialog, 700);
    else await afterTransition(dialog, 250);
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

  // Links to a section of the current page just close the menu
  dialog.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.pathname === location.pathname && url.hash) close();
  });

  // Growing the window to desktop width: the menu is not used there
  window.matchMedia("(min-width: 1024px)").addEventListener("change", (e) => {
    if (e.matches && dialog.open) dialog.close();
  });
}
