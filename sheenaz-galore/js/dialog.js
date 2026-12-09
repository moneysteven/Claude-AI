/* Modal dialogs (quick view, bag, size guide) on the native <dialog>.
   showModal() already gives the focus trap, Esc and the top layer. This adds:
   - an animated open and close (CSS classes is-open / is-closing),
   - the scroll lock,
   - focus back on the button that opened it,
   - closing from anything marked [data-dialog-close] (close buttons and the
     dimmed backdrop). */

import { lockScroll, afterTransition, nextFrame, prefersReducedMotion } from "./utils.js";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* The elements Tab can reach, in order (one radio per group, as browsers do) */
function tabbables(root) {
  return Array.from(root.querySelectorAll(FOCUSABLE)).filter((n) => {
    if (n.closest("[inert], [hidden]") || !n.getClientRects().length) return false;
    if (getComputedStyle(n).visibility === "hidden") return false;
    if (n.type === "radio" && n.name) {
      const group = Array.from(root.querySelectorAll(`input[type="radio"][name="${CSS.escape(n.name)}"]`));
      const checked = group.find((r) => r.checked);
      return checked ? n === checked : n === group[0];
    }
    return true;
  });
}

export function createDialog(el, { panel = el, onOpen, onClosed } = {}) {
  let opener = null;
  let restore = true;
  let closing = null;

  const api = {
    el,
    get isOpen() { return el.open; },

    /* Opens at once and starts the CSS transition.
       `instant` skips the transition (used inside a view transition). */
    async open(trigger, { instant = false } = {}) {
      if (el.open) return;
      opener = trigger || (document.activeElement !== document.body ? document.activeElement : null);
      restore = true;
      el.classList.remove("is-closing");
      el.classList.toggle("is-instant", instant);
      el.showModal();
      lockScroll(true);
      onOpen?.();
      if (instant) {
        el.classList.add("is-open");
        return;
      }
      await nextFrame();
      if (el.open) el.classList.add("is-open");
    },

    /* Animates out, then closes. `immediate` closes at once.
       `restoreFocus: false` leaves focus alone (e.g. when another dialog opens next). */
    close({ immediate = false, restoreFocus = true } = {}) {
      if (!el.open) return Promise.resolve();
      restore = restoreFocus;
      if (immediate) {
        el.close();
        return Promise.resolve();
      }
      if (closing) return closing;
      el.classList.remove("is-instant");
      el.classList.add("is-closing");
      el.classList.remove("is-open");
      closing = afterTransition(panel, prefersReducedMotion() ? 260 : 620).then(() => {
        if (el.open) el.close();
      });
      return closing;
    },
  };

  // Esc: animate out instead of vanishing. (If the browser does not let the
  // event be cancelled, the dialog closes at once and "close" tidies up.)
  el.addEventListener("cancel", (e) => {
    e.preventDefault();
    api.close();
  });

  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-dialog-close]")) api.close();
  });

  // Keep Tab inside: from the last control back to the first, and the other
  // way with Shift+Tab (the browser alone would let focus leave the page)
  el.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey) return;
    const list = tabbables(el);
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !el.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !el.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  });

  el.addEventListener("close", () => {
    el.classList.remove("is-open", "is-closing", "is-instant");
    closing = null;
    lockScroll(false);
    const back = opener;
    opener = null;
    onClosed?.();
    if (restore && back && back.isConnected && typeof back.focus === "function") {
      back.focus({ preventScroll: true });
    }
  });

  return api;
}
