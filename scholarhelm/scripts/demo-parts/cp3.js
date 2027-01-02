  // ======== Master fix Checkpoint 3 (owner's "MASTER FIX PROMPT", Saturday 2 January 2027): motion ========
  // The same behaviour as the real app: Appearance opens as a circle from the control tapped, Escape closes a
  // sheet (Your Family and the rest), pull to refresh on the Home feeds, and hold to confirm on delete, unlink and
  // the emergency broadcast. Press, glide, sheet and screen timings are in cp3.css and demo-cp3-patches.py.
  (function cp3() {
    const html = document.documentElement;
    // The guard above (v24) jumps every animation to its end with Reduce Motion; the owner's 150 ms fade is the
    // one thing that should still play then, so the veil uses the browser's own animate.
    const animate0 = typeof v24Animate0 === "function" ? v24Animate0 : Element.prototype.animate;
    const reducedNow = () => html.dataset.motion === "reduce" || !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

    // 4. Appearance: the circle grows from the last control pressed (or focused with the keyboard).
    let at = null;
    document.addEventListener("pointerdown", (e) => { at = { x: e.clientX, y: e.clientY }; }, true);
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const a = document.activeElement; if (!a || a === document.body) return;
      const r = a.getBoundingClientRect(); at = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, true);
    let inVT = false;
    const vt0 = document.startViewTransition ? document.startViewTransition.bind(document) : null;
    if (vt0) {
      document.startViewTransition = function (cb) {
        const theme = html.dataset.nav === "theme";
        const vt = vt0(cb);
        if (theme && vt && vt.ready) {
          inVT = true;
          const p = at || { x: innerWidth / 2, y: 0 };
          const r = Math.hypot(Math.max(p.x, innerWidth - p.x), Math.max(p.y, innerHeight - p.y));
          vt.ready.then(() => {
            html.animate({ clipPath: [`circle(0px at ${p.x}px ${p.y}px)`, `circle(${r}px at ${p.x}px ${p.y}px)`] },
              { duration: 480, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" });
          }).catch(() => {});
          vt.finished.finally(() => { inVT = false; }).catch(() => {});
        }
        return vt;
      };
    }
    // Where there are no View Transitions, or with Reduce Motion, the old look fades away (220 ms, or 150 ms).
    const bg = () => { const b = getComputedStyle(document.body).backgroundColor; return b && b !== "rgba(0, 0, 0, 0)" ? b : getComputedStyle(html).backgroundColor; };
    let lastTheme = html.dataset.theme, lastBg = bg();
    new MutationObserver(() => {
      const now = html.dataset.theme;
      if (now === lastTheme) return;
      const old = lastBg; lastTheme = now;
      if (!inVT && old && old !== "rgba(0, 0, 0, 0)") {
        const veil = document.createElement("div");
        veil.setAttribute("aria-hidden", "true"); veil.dataset.themeVeil = "";
        veil.style.cssText = `position:fixed;inset:0;z-index:2147483646;pointer-events:none;background:${old}`;
        document.body.appendChild(veil);
        const a = animate0 ? animate0.call(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: reducedNow() ? 150 : 220, easing: "ease-out", fill: "forwards" }) : null;
        if (a) a.onfinish = () => veil.remove(); else veil.remove();
      }
      requestAnimationFrame(() => { lastBg = bg(); });
    }).observe(html, { attributes: true, attributeFilter: ["data-theme"] });

    // 3. Escape closes the open sheet (Your Family, and every sheet opened the same way), unless something opened
    // above it has the focus (it closes that first), and focus goes back to the control that opened it.
    let opener = null;
    const open0 = openPanel;
    openPanel = function () { const a = document.activeElement; opener = a && a !== document.body ? a : null; return open0.apply(this, arguments); };
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const p = document.querySelector("#panel.show"); if (!p) return;
      const a = document.activeElement;
      const other = a && a.closest ? a.closest('[role="dialog"], dialog, [aria-modal="true"]') : null;
      if (other && !p.contains(other)) return;
      if (document.querySelector("#v51-doc, #v53-cu, #v34-slip-page, #v35-policy-page, #v31-scan, .v13-menu, dialog[open]")) return;
      e.preventDefault();
      const back = opener; opener = null;
      closePanel();
      if (back && back.isConnected && back.focus) back.focus();
    });

    // 5a. Pull to refresh on the Home feeds (the family's Home, the teacher's and the admin's Today).
    if (window.matchMedia && matchMedia("(pointer: coarse)").matches) {
      const ARM = 64, MAX = 96;
      const pill = document.createElement("div");
      pill.className = "cp3-pull"; pill.setAttribute("aria-hidden", "true"); pill.dataset.pullRefresh = "";
      pill.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg><i></i><span class="sr-only" role="status"></span>';
      document.body.appendChild(pill);
      const say = (t) => { pill.querySelector('[role="status"]').textContent = t; };
      let y0 = -1, x0 = 0, dist = 0, busy = false;
      const paint = (d) => { pill.style.transform = `translate3d(-50%, ${Math.round(d - 48)}px, 0)`; pill.style.opacity = String(Math.min(1, d / 40)); pill.style.setProperty("--pull-turn", `${Math.min(180, (d / ARM) * 180)}deg`); };
      const settle = () => { pill.dataset.settling = ""; paint(0); setTimeout(() => { delete pill.dataset.settling; }, 260); };
      const onHome = () => S.tab === "home" && !document.body.classList.contains("sheet-open") && !document.querySelector("#panel.show");
      window.addEventListener("touchstart", (e) => {
        if (busy || e.touches.length !== 1 || window.scrollY > 0 || !onHome()) { y0 = -1; return; }
        y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dist = 0;
      }, { passive: true });
      window.addEventListener("touchmove", (e) => {
        if (y0 < 0 || busy) return;
        const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
        if (dy <= 0 || window.scrollY > 0 || dx > dy) { if (dist) { dist = 0; settle(); say(""); } return; }
        dist = Math.min(MAX, dy * 0.5); paint(dist);
        say(dist >= ARM ? "Let go to refresh" : "Pull to refresh");
      }, { passive: true });
      const end = () => {
        if (y0 < 0 || busy) return;
        y0 = -1;
        if (dist < ARM) { dist = 0; settle(); say(""); return; }
        busy = true; say("Refreshing");
        pill.dataset.settling = ""; pill.dataset.refreshing = ""; paint(56);
        setTimeout(() => { try { rerenderKeepScroll(); } catch (_) { /* nothing to redraw */ } }, 300);
        setTimeout(() => { busy = false; dist = 0; delete pill.dataset.refreshing; settle(); say(""); }, 900);
      };
      window.addEventListener("touchend", end, { passive: true });
      window.addEventListener("touchcancel", end, { passive: true });
    }

    // 5b. Hold to confirm (900 ms): deleting the account, unlinking (a child, a guardian, accepting a child's
    // unlink request) and the emergency broadcast to the whole school. A quick tap does nothing and says so.
    const HOLD = '[data-v35-del="final"], [data-v31-accept], .v31-danger[data-confirm-remove], [data-confirm-unlink], [data-v21a="bcast-send"]';
    let n = 0;
    const decorate = () => {
      document.querySelectorAll(HOLD).forEach((b) => {
        if (b.dataset.cp3Hold !== undefined) return;
        b.dataset.cp3Hold = "";
        b.insertAdjacentHTML("afterbegin", '<span class="cp3-ring" aria-hidden="true"><b><i></i></b><b><i></i></b></span>');
        const id = `cp3-hint-${++n}`;
        b.setAttribute("aria-describedby", ((b.getAttribute("aria-describedby") || "") + " " + id).trim());
        b.insertAdjacentHTML("afterend", `<span class="cp3-hint" id="${id}" data-hold-hint="">Press and hold to confirm.</span>`);
      });
    };
    let queued = false;
    new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; decorate(); }); }).observe(document.body, { childList: true, subtree: true });
    decorate();
    let timer = 0, held = null, started = 0;
    const hint = (b, on) => { const h = b && document.getElementById((b.getAttribute("aria-describedby") || "").split(" ").pop()); if (h) { if (on) h.dataset.nudge = ""; else delete h.dataset.nudge; } };
    const stop = (early) => {
      if (!held) return;
      const b = held; held = null; clearTimeout(timer); delete b.dataset.cp3Holding;
      if (early && Date.now() - started < 900) { hint(b, true); setTimeout(() => hint(b, false), 2500); }
    };
    const start = (b) => {
      if (held || b.disabled) return;
      held = b; started = Date.now(); hint(b, false); b.dataset.cp3Holding = "";
      timer = setTimeout(() => { const x = held; held = null; if (!x) return; delete x.dataset.cp3Holding; x.dataset.cp3Go = ""; x.click(); delete x.dataset.cp3Go; }, 900);
    };
    window.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest(HOLD);
      if (!b || b.dataset.cp3Go !== undefined) return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    window.addEventListener("pointerdown", (e) => { const b = e.button === 0 && e.target.closest && e.target.closest(HOLD); if (b) start(b); }, true);
    window.addEventListener("pointerup", () => stop(true), true);
    window.addEventListener("pointercancel", () => stop(false), true);
    window.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { const b = e.target.closest && e.target.closest(HOLD); if (b) { e.preventDefault(); start(b); } } }, true);
    window.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") stop(true); }, true);
  })();
