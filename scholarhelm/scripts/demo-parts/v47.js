  // ======== V47: smooth scrolling and going back (owner, Thursday 31 December 2026) ========
  // "i need everytime i want to scrool i scrool and there is no lag or bug" and "there should be a back
  // button on all pages to go back and allow mobille users to be able to swipe just like iphone to go back".
  // The same as the real app (app/src/shell/edgeSwipe.ts, app/src/lib/scrollIdle.ts):
  //  1. timed redraws never land in the middle of a scroll: they wait until the page has been still for
  //     300 ms (window.__v47Idle);
  //  2. going back to a screen puts it back where you were scrolled (go() remembers each screen's place);
  //  3. the swipe back from the left edge starts only in a 20 px strip at the left edge (#v47-edge, shown on
  //     touch screens on an inner screen), so no other touch listener has to hold up a scroll. A tap on the
  //     strip still reaches what is under it.
  (() => {
    // ---------- 1. Wait for a still page ----------
    let lastScroll = -1e9, touching = false;
    addEventListener("scroll", () => { lastScroll = performance.now(); }, { passive: true, capture: true });
    addEventListener("touchstart", () => { touching = true; }, { passive: true, capture: true });
    const lift = () => { touching = false; lastScroll = performance.now(); };
    addEventListener("touchend", lift, { passive: true, capture: true });
    addEventListener("touchcancel", lift, { passive: true, capture: true });
    const waiting = new Set();
    window.__v47Idle = (fn) => {
      if (waiting.has(fn)) return;
      waiting.add(fn);
      const check = () => {
        const quiet = performance.now() - lastScroll;
        if (touching || quiet < 300) { setTimeout(check, Math.max(40, 320 - quiet)); return; }
        waiting.delete(fn); fn();
      };
      check();
    };

    // ---------- 2. Back puts each screen back where you were ----------
    const place = {};
    let restore = null;
    const v47Go0 = go;
    go = function (tab, back) {
      if (tab !== S.tab) {
        place[S.tab] = window.scrollY;
        restore = back && place[tab] > 0 ? { tab, y: place[tab] } : null;
      }
      return v47Go0.apply(this, arguments);
    };
    const v47Render0 = render;
    render = function () {
      const r = v47Render0.apply(this, arguments);
      const p = restore;
      if (p && S.tab === p.tab) {
        restore = null;
        // go() scrolls to the top right after it draws; this runs just after that.
        Promise.resolve().then(() => window.scrollTo(0, p.y));
        requestAnimationFrame(() => { if (S.tab === p.tab && Math.abs(window.scrollY - p.y) > 2) window.scrollTo(0, p.y); });
      }
      return r;
    };

    // A screen's own "back to Home" link is for when it was opened from Home; opened from another tab (the
    // parent's Messages from Notes), the round back button and the swipe return to that tab instead.
    if (typeof zBackAction === "function") {
      const v47ZBack0 = zBackAction;
      zBackAction = function () {
        const own = typeof zInPageBack === "function" ? zInPageBack() : null;
        if (own && own.hasAttribute("data-back-home") && S.role) {
          const tabs = tabsFor().map((t) => t[0]), hist = (S.hist || []).filter((t) => t !== S.tab && tabs.includes(t));
          const prev = hist[hist.length - 1];
          if (prev && prev !== own.dataset.go) return () => { S.hist = S.hist.slice(0, S.hist.lastIndexOf(prev)); go(prev, true); };
        }
        return v47ZBack0.apply(this, arguments);
      };
    }

    // ---------- 3. The 20 px edge strip for the swipe back ----------
    const edge = document.createElement("div");
    edge.id = "v47-edge"; edge.setAttribute("aria-hidden", "true");
    document.body.appendChild(edge);
    const under = (x, y) => { edge.style.pointerEvents = "none"; const el = document.elementFromPoint(x, y); edge.style.pointerEvents = ""; return el; };
    const OPEN = ".sso-sheet.show, .sheet-wrap.show, #panel.show, #v37-sheet.show, .bio-sheet.show, .ios-alert-wrap.show";
    const sideways = (el) => {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        if (n.scrollWidth > n.clientWidth + 1) { const o = getComputedStyle(n).overflowX; if (o === "auto" || o === "scroll") return true; }
      }
      return false;
    };
    // May a swipe start here? Not with a sheet open, on the map, in a field or in a row that scrolls sideways.
    window.__v47EdgeOK = (x, y) => {
      if (document.querySelector(OPEN) || document.body.classList.contains("map-full")) return false;
      const el = under(x, y);
      return !(el && (el.closest(".map, .maplibregl-canvas, input, textarea, select") || sideways(el)));
    };
    // What back does: the round back button's own action (v20), else the older swipe target.
    window.__v47Back = () => (typeof zBackAction === "function" && !document.body.classList.contains("map-full") ? zBackAction() : null);
    // A tap on the strip goes to whatever is under it.
    edge.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      const el = under(e.clientX, e.clientY); if (!el) return;
      if (el.matches("input, textarea, select")) { el.focus(); return; }
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY }));
    });
  })();
