  /* V44, the cap glyph (owner, 31 December 2026: "Undo the green rounded-square graduation cap tile ...
     Use a simple graduation cap glyph"). The top bar's "ScholarHelm JA" pill gets a plain solid cap
     before the name, the same drawing as the real app's top bar (app/src/design/CapGlyph.tsx): no tile,
     box or border, 20 x 20, near-black by Day and white by Night, decorative (aria-hidden). On a screen
     that already shows the big app icon (Find your school, Welcome, sign-in, Settings) the cap is hidden
     and the pill shows only the name, so the logo never appears twice. The pill's words are set elsewhere
     with textContent, so the cap is put back whenever the pill reads "ScholarHelm JA". */
  (() => {
    const BRAND = "ScholarHelm JA";
    const CAP = '<svg class="v44-cap" data-cap-glyph="" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 4 23 9 12 14 1 9Z" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/><path d="M5.5 12.6v3.9c0 2 2.9 3.6 6.5 3.6s6.5-1.6 6.5-3.6v-3.9L12 15.6Z"/><path d="M20.4 9.9h1.2v5.3h.2a.6.6 0 0 1 .6.6v1.7a.6.6 0 0 1-.6.6h-1.6a.6.6 0 0 1-.6-.6v-1.7a.6.6 0 0 1 .6-.6h.2Z"/></svg>';
    const bar = document.getElementById("navbar");
    const shown = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
    // The big app icon: the crest medallion above "Find your school" (drawn on its title) or the app icon.
    const bigIcon = () => (document.body.classList.contains("lv-finding") && [...document.querySelectorAll("#view .largetitle")].some(shown))
      || [...document.querySelectorAll(".app-icon.brand")].some(shown);
    let queued = false;
    const sync = () => {
      queued = false;
      const ns = bar && bar.querySelector(".nav-school");
      if (!ns) return;
      const brand = ns.textContent.trim() === BRAND;
      const mark = ns.querySelector(":scope > .v44-cap");
      if (brand && !mark) ns.insertAdjacentHTML("afterbegin", CAP);
      else if (!brand && mark) mark.remove();
      const on = brand && !bigIcon();
      if (ns.classList.contains("v44-brand") !== brand) ns.classList.toggle("v44-brand", brand);
      if (ns.classList.contains("v44-cap-on") !== on) ns.classList.toggle("v44-cap-on", on);
    };
    const later = () => { if (!queued) { queued = true; requestAnimationFrame(sync); } };
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden"] });
    sync();
  })();
