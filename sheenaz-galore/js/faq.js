/* FAQ accordion.
   - Each question is a real <button> with aria-expanded and aria-controls.
   - The answer opens with a smooth height change (CSS grid rows), and a
     closed answer is hidden from screen readers and the Tab key.
   - Up and Down move between questions, Home and End jump to the first
     and last (the usual accordion keys); Enter and Space open and close.
   - Without JavaScript every answer simply shows.
   - A link to an answer (shop.html#faq-delivery) opens it. */

import { $, $$, scrollToTarget } from "./utils.js";

function setOpen(btn, open) {
  const panel = document.getElementById(btn.getAttribute("aria-controls"));
  btn.setAttribute("aria-expanded", String(open));
  btn.closest("[data-faq-item]")?.classList.toggle("is-open", open);
  if (panel) panel.toggleAttribute("data-closed", !open);
}

export function initFaq(root) {
  if (!root || root.dataset.faqReady) return;
  root.dataset.faqReady = "1";
  const buttons = $$(".faq__btn", root);

  // Start closed. No animation for this first pass.
  root.classList.add("is-instant");
  buttons.forEach((btn) => setOpen(btn, false));
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("is-instant")));

  root.addEventListener("click", (e) => {
    const btn = e.target.closest(".faq__btn");
    if (!btn || !root.contains(btn)) return;
    setOpen(btn, btn.getAttribute("aria-expanded") !== "true");
  });

  root.addEventListener("keydown", (e) => {
    const btn = e.target.closest(".faq__btn");
    if (!btn) return;
    const i = buttons.indexOf(btn);
    let next = -1;
    if (e.key === "ArrowDown") next = (i + 1) % buttons.length;
    else if (e.key === "ArrowUp") next = (i - 1 + buttons.length) % buttons.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = buttons.length - 1;
    if (next < 0) return;
    e.preventDefault();
    buttons[next].focus();
  });

  openFromHash(root);
}

/* shop.html#faq-delivery (or #faq-delivery-q) opens that answer */
function openFromHash(root) {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!id) return;
  const target = document.getElementById(id);
  if (!target || !root.contains(target)) return;
  const btn = target.matches(".faq__btn") ? target : $(`.faq__btn[aria-controls="${CSS.escape(target.id)}"]`, root);
  if (btn) setOpen(btn, true);
  return btn;
}

export function initAllFaqs() {
  $$("[data-faq]").forEach(initFaq);
  // A link to another answer on the same page: open it and bring it into view
  window.addEventListener("hashchange", () => {
    $$("[data-faq]").forEach((root) => {
      const btn = openFromHash(root);
      if (btn) requestAnimationFrame(() => scrollToTarget(btn, { smooth: true }));
    });
  });
}
