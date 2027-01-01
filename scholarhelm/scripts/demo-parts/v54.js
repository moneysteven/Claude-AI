  // ---- V54 (owner, Friday 1 January 2027): the tab bar capsule glides on touch, before the tap ends, so it is
  //      already moving on the graphics chip while the next screen is drawn. A cancelled touch puts it back.
  (function v54Glide() {
    const bar = document.getElementById("tabbar"); if (!bar) return;
    const list = () => Array.prototype.slice.call(bar.querySelectorAll(".tab"));
    const settle = () => { bar.classList.remove("v54-going"); list().forEach((x) => x.classList.remove("v54-lit")); };
    const home = () => { const l = list(), i = l.findIndex((x) => x.getAttribute("aria-selected") === "true"); if (i >= 0) bar.style.setProperty("--i", i); settle(); };
    bar.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const t = e.target.closest && e.target.closest(".tab"); if (!t || t.getAttribute("aria-selected") === "true") return;
      const l = list(), i = l.indexOf(t); if (i < 0) return;
      bar.style.setProperty("--i", i); bar.classList.add("v54-going"); l.forEach((x, j) => x.classList.toggle("v54-lit", j === i));
    }, { passive: true });
    bar.addEventListener("pointercancel", () => { if (!bar.classList.contains("lens-drag")) home(); }, { passive: true });
    // Once the screen has changed, the real selected tab takes over; a touch that never became a tap goes home.
    new MutationObserver(settle).observe(bar, { subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
    document.addEventListener("pointerup", () => { setTimeout(() => { if (bar.classList.contains("v54-going")) home(); }, 700); }, { passive: true });
  })();
