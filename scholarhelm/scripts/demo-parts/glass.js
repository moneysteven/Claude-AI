  // ======== Round 5: liquid glass (tab bar lens, header, sheets, cards) ========
  // In Chromium the tab bar, its lens and the scrolled header use an SVG
  // displacement filter as their backdrop, so what is under them bends at the
  // edges (and is magnified under the lens). Other browsers get plain blur, and a
  // browser without backdrop-filter gets solid bars (see glass.css).
  const LG = { svg: false, maps: {} };
  (function lgInit() {
    const ua = navigator.userAgent, root = document.documentElement;
    let sup = false; try { sup = CSS.supports("backdrop-filter", "url(#lg-x) blur(2px)"); } catch (_) { sup = false; }
    LG.svg = sup && /(Chrome|Chromium|Edg)\//.test(ua) && !/(iPhone|iPad|iPod)/.test(ua);
    if (LG.svg) root.classList.add("lg-svg");
    let blur = false; try { blur = CSS.supports("backdrop-filter", "blur(2px)") || CSS.supports("-webkit-backdrop-filter", "blur(2px)"); } catch (_) { blur = false; }
    if (!blur) root.classList.add("lg-solid");
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false"); svg.setAttribute("width", "0"); svg.setAttribute("height", "0");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    svg.innerHTML = ["lg-lens", "lg-bar", "lg-head"].map((id) => `<filter id="${id}" x="0" y="0" width="10" height="10" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage x="0" y="0" width="10" height="10" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter>`).join("");
    document.body.appendChild(svg);
  })();
  // A displacement map for a rounded box: near the rim, pixels are taken from further
  // in (so the edge bends); `lens` adds a gentle magnification towards the middle.
  function lgMap(w, h, r, edge, lens) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"); if (!x) return null;
    const im = x.createImageData(w, h), d = im.data, cx = w / 2, cy = h / 2;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = i + 0.5, py = j + 0.5;
      let dist, nx = 0, ny = 0;
      if (r > 0) {
        const qx = Math.max(r, Math.min(w - r, px)), qy = Math.max(r, Math.min(h - r, py)), vx = px - qx, vy = py - qy, len = Math.hypot(vx, vy);
        if (len > 0.001) { dist = r - len; nx = vx / len; ny = vy / len; } else { const dt = py, db = h - py; dist = Math.min(dt, db) + r - Math.min(r, h / 2); ny = dt < db ? -1 : 1; }
      } else { const dt = py, db = h - py; dist = Math.min(dt, db); ny = dt < db ? -1 : 1; }
      const t = Math.max(0, Math.min(1, 1 - dist / edge)), a = t * t;
      let ox = -nx * a, oy = -ny * a;
      if (lens) { ox -= ((px - cx) / cx) * 0.22; oy -= ((py - cy) / cy) * 0.16; }
      ox = Math.max(-1, Math.min(1, ox)); oy = Math.max(-1, Math.min(1, oy));
      const k = (j * w + i) * 4; d[k] = Math.round(128 + ox * 127); d[k + 1] = Math.round(128 + oy * 127); d[k + 2] = 128; d[k + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return c.toDataURL();
  }
  function lgSet(id, w, h, r, edge, lens, scale) {
    if (!LG.svg) return;
    w = Math.round(w); h = Math.round(h); if (w < 8 || h < 8) return;
    const f = document.getElementById(id), key = `${w}x${h}`; if (!f || f.dataset.k === key) return;
    const url = LG.maps[id + key] || (LG.maps[id + key] = lgMap(w, h, Math.min(r, h / 2), edge, lens)); if (!url) return;
    f.dataset.k = key; f.setAttribute("width", w); f.setAttribute("height", h);
    const fi = f.querySelector("feImage"), dm = f.querySelector("feDisplacementMap");
    fi.setAttribute("width", w); fi.setAttribute("height", h); fi.setAttribute("href", url); fi.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", url);
    dm.setAttribute("scale", scale);
  }
  function lgSync() {
    if (!LG.svg) return;
    const bar = $("#tabbar"), lens = bar && $(".tab-thumb", bar), nav = $("#navbar");
    if (bar && !bar.hidden && bar.offsetWidth) lgSet("lg-bar", bar.offsetWidth, bar.offsetHeight, bar.offsetHeight / 2, 16, false, 22);
    if (lens && lens.offsetWidth) lgSet("lg-lens", lens.offsetWidth, lens.offsetHeight, lens.offsetHeight / 2, 12, true, 26);
    if (nav && nav.offsetWidth) lgSet("lg-head", nav.offsetWidth, nav.offsetHeight, 0, 18, false, 26);
  }
  let lgT = 0; window.addEventListener("resize", () => { clearTimeout(lgT); lgT = setTimeout(lgSync, 120); }, { passive: true });

  // ---- The tab bar lens: press and drag it along the bar; icons under it magnify
  //      and lift; let go and it springs to the nearest tab and opens it.
  (function lensDrag() {
    const bar = $("#tabbar"); if (!bar) return;
    let st = null, swallow = false;
    const tabs = () => $$(".tab", bar);
    const geo = () => { const r = bar.getBoundingClientRect(), n = tabs().length || 1, pad = 5; return { r, n, pad, w: (r.width - pad * 2) / n }; };
    const nearest = (g, x) => Math.max(0, Math.min(g.n - 1, Math.round(x / g.w)));
    function mag(g, lensX) {
      tabs().forEach((t, i) => {
        if (lensX == null) { t.style.removeProperty("--mag"); t.classList.remove("lens-over"); return; }
        const d = Math.abs(lensX - i * g.w) / g.w, s = 1 + 0.3 * Math.pow(Math.max(0, 1 - d / 1.15), 1.6);
        t.style.setProperty("--mag", s.toFixed(3));
      });
    }
    bar.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || bar.hidden) return;
      const g = geo(), lens = $(".tab-thumb", bar); if (!lens || !tabs().length) return;
      st = { id: e.pointerId, x0: e.clientX, moved: false, g, lens, over: null };
      const on = e.target.closest(".tab"); if (on && on.getAttribute("aria-selected") === "true") bar.classList.add("lens-press");
    });
    bar.addEventListener("pointermove", (e) => {
      if (!st || e.pointerId !== st.id) return;
      if (!st.moved && Math.abs(e.clientX - st.x0) < 6) return;
      const g = st.g;
      if (!st.moved) { st.moved = true; try { bar.setPointerCapture(e.pointerId); } catch (_) { /* fine */ } bar.classList.add("lens-drag"); lgSync(); }
      const x = Math.max(0, Math.min((g.n - 1) * g.w, e.clientX - g.r.left - g.pad - g.w / 2));
      st.lens.style.transform = `translateX(${x.toFixed(1)}px) scale(1.14, 1.2)`;
      mag(g, x);
      const i = nearest(g, x);
      if (i !== st.over) {
        if (st.over != null) { try { if (navigator.vibrate) navigator.vibrate(8); } catch (_) { /* no vibration */ } }
        st.over = i; tabs().forEach((t, j) => t.classList.toggle("lens-over", j === i));
      }
      e.preventDefault();
    });
    function end(e, cancel) {
      if (!st || e.pointerId !== st.id) return;
      const s = st; st = null; bar.classList.remove("lens-press");
      if (!s.moved) return; // a plain tap: the normal click opens the tab
      swallow = true; setTimeout(() => { swallow = false; }, 450);
      bar.classList.remove("lens-drag"); s.lens.style.transform = ""; mag(s.g, null);
      if (cancel || s.over == null) return;
      const t = tabs()[s.over]; if (!t) return;
      bar.style.setProperty("--i", s.over); // the lens springs onto the tab straight away
      if (t.dataset.tab !== S.tab) go(t.dataset.tab);
    }
    bar.addEventListener("pointerup", (e) => end(e, false));
    bar.addEventListener("pointercancel", (e) => end(e, true));
    // The capture can be taken back mid-drag (1 January 2027: it was, on the first move, so the lens stopped
    // following the finger); the drag goes on and ends on the finger's own lift, wherever it is.
    document.addEventListener("pointerup", (e) => end(e, false), true);
    document.addEventListener("pointercancel", (e) => end(e, true), true);
    document.addEventListener("pointermove", (e) => { if (st && st.moved && !bar.contains(e.target)) bar.dispatchEvent(new PointerEvent("pointermove", e)); }, true);
    bar.addEventListener("click", (e) => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);
    // Keyboard: arrow keys move between tabs (Enter or Space opens one, as before).
    bar.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      const list = tabs(), i = list.indexOf(document.activeElement); if (i < 0) return;
      const j = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + list.length) % list.length;
      list[j].focus(); e.preventDefault();
    });
  })();
  requestAnimationFrame(lgSync);
