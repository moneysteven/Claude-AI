/* Small shared helpers. No dependencies. */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const mq = (q) => window.matchMedia(q);
export const prefersReducedMotion = () => mq("(prefers-reduced-motion: reduce)").matches;
export const hasFinePointer = () => mq("(hover: hover) and (pointer: fine)").matches;
export const isDesktop = () => mq("(min-width: 1024px)").matches;
export const saveData = () => Boolean(navigator.connection && navigator.connection.saveData);

/* Shared runtime state (Lenis) filled in by scroll.js */
export const state = { lenis: null };

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/* ---- Links to a place on a page (shop.html#faq-delivery) ------------------
   The browser jumps to the place before the products, size guide and FAQ
   are built, so the spot moves. This lands on it again once they are. An
   FAQ answer lands on its question. */
export function scrollToTarget(el, { smooth = false } = {}) {
  const target = el.matches(".faq__a") ? document.querySelector(`[aria-controls="${CSS.escape(el.id)}"]`) || el : el;
  const header = document.querySelector("[data-header]");
  const y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - (header ? header.offsetHeight : 0) - 16);
  const instant = !smooth || prefersReducedMotion();
  if (state.lenis) state.lenis.scrollTo(y, { immediate: instant, force: true });
  else window.scrollTo({ top: y, behavior: instant ? "auto" : "smooth" });
}

export function landOnHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  const el = id && document.getElementById(id);
  if (!el || el.closest("dialog") || el.id === "main") return;
  // Not after Back, Forward or a reload: the browser puts the page back where it was
  const nav = performance.getEntriesByType?.("navigation")[0];
  if (nav && nav.type !== "navigate") return;
  let moved = false;
  const stop = () => { moved = true; };
  const opts = { once: true, passive: true };
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => window.addEventListener(t, stop, opts));
  const fontsIn = document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 800))]) : Promise.resolve();
  fontsIn.then(() => requestAnimationFrame(() => {
    if (!moved) scrollToTarget(el);
  }));
}

/* ---- Owner placeholders ----------------------------------------------- */
// Anything empty, null or written as "[Owner to ...]" counts as not filled in.
export function isPlaceholder(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === "number") return !Number.isFinite(value);
  const v = String(value).trim();
  return v === "" || /^\[owner to/i.test(v);
}

export function placeholder(text) {
  const span = document.createElement("span");
  span.className = "ph";
  span.textContent = text;
  return span;
}

// Read "ADDRESS.town" style keys from the config
export function getPath(obj, key) {
  return String(key).split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

/* ---- Prices ------------------------------------------------------------- */
export function formatPrice(config, price) {
  if (typeof price !== "number" || !Number.isFinite(price)) return null;
  const symbol = isPlaceholder(config.CURRENCY_SYMBOL) ? "$" : config.CURRENCY_SYMBOL;
  return symbol + price.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/* ---- WhatsApp ------------------------------------------------------------- */
export function whatsappNumber(config) {
  if (!config || isPlaceholder(config.WHATSAPP_NUMBER)) return null;
  const digits = String(config.WHATSAPP_NUMBER).replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/* Until the number is set, the link still opens WhatsApp with the message
   written, and the person picks the chat (good for showing the site). With
   SHOW_MISSING_DETAILS on, it gives no link, so the missing number is marked. */
export function whatsappUrl(config, message) {
  const n = whatsappNumber(config);
  if (!n && config?.SHOW_MISSING_DETAILS === true) return null;
  return `https://wa.me/${n || ""}?text=${encodeURIComponent(message || "")}`;
}

/* ---- Scroll lock for menus, sheets and drawers ------------------------------ */
let locks = 0;
export function lockScroll(on) {
  locks = Math.max(0, locks + (on ? 1 : -1));
  const locked = locks > 0;
  document.documentElement.classList.toggle("is-locked", locked);
  document.documentElement.classList.toggle("dialog-open", locked);
  if (state.lenis) locked ? state.lenis.stop() : state.lenis.start();
}

/* Wait for a CSS transition to end (with a timeout in case it never fires) */
export function afterTransition(el, timeout = 800) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.removeEventListener("transitionend", onEnd);
      resolve();
    };
    const onEnd = (e) => { if (e.target === el) finish(); };
    el.addEventListener("transitionend", onEnd);
    setTimeout(finish, timeout);
  });
}

export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

export function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.append(s);
  });
}
