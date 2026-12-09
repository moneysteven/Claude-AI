/* Page transitions.
   Browsers with cross-document View Transitions use the CSS in base.css
   (@view-transition). Others get a quick 250ms fade: the inline script in
   <head> adds .vt-fallback, and this file fades the page out before leaving. */

export function initTransitions() {
  const html = document.documentElement;

  // Coming back with the back button (page restored from memory): show it
  window.addEventListener("pageshow", () => html.classList.remove("is-leaving"));

  if (!html.classList.contains("vt-fallback")) return;

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]");
    if (!a || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    // Same page (only the #section changes): let the browser handle it
    if (url.pathname === location.pathname && url.search === location.search) return;
    // Only pages, not files
    if (!/(\/|\.html)$/.test(url.pathname)) return;
    e.preventDefault();
    html.classList.add("is-leaving");
    setTimeout(() => { window.location.href = url.href; }, 250);
  });
}
