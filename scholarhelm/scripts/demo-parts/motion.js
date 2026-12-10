  // ======== Round 5 (owner, 9 December 2026): motion everywhere ========
  // Nothing should "teleport". Tab changes and tools already animate through go().
  // Here: (1) a re-render of the same screen animates only what changed (a short
  // fade and rise, iOS curves, transform and opacity only); (2) segmented-control
  // thumbs glide from where they were; (3) every button, row and tile gives a small
  // spring "press"; (4) numbers count up, rings and bars draw in, the first time a
  // screen shows; (5) the greeting card tilts a little under the pointer.
  // Reduce Motion (phone setting or Settings > Reduce Motion) turns all of it off.
  const MO = { lastTab: null, lastRole: null, seen: {} };
  const MO_EASE = "cubic-bezier(.32,.72,0,1)", MO_SPRING = "cubic-bezier(.34,1.36,.64,1)";
  const moOK = () => !reduced && typeof Element.prototype.animate === "function";
  function moSegRects(root) {
    const m = {};
    $$(".seg[data-seg]", root).forEach((s) => { const t = s.querySelector(".seg-thumb"); if (t) m[s.dataset.seg + "|" + (s.dataset.key || "")] = t.getBoundingClientRect(); });
    return m;
  }
  function moSegFlip(before, root) {
    if (!before) return;
    $$(".seg[data-seg]", root).forEach((s) => {
      const t = s.querySelector(".seg-thumb"), was = before[s.dataset.seg + "|" + (s.dataset.key || "")]; if (!t || !was) return;
      const now = t.getBoundingClientRect(), dx = was.left - now.left; if (Math.abs(dx) < 1 || !now.width) return;
      const cur = getComputedStyle(t).transform, base = cur && cur !== "none" ? cur : "";
      t.animate([{ transform: `translateX(${dx}px) ${base}` }, { transform: base || "none" }], { duration: 420, easing: MO_SPRING });
    });
  }
  // Animate the new nodes that differ from the old ones (matched by position, up to 3 levels deep).
  function moDiff(oldKids, newKids, depth, budget) {
    const oldHtml = oldKids.map((n) => n.outerHTML), seen = new Set(oldHtml);
    newKids.forEach((n, i) => {
      if (budget.n <= 0) return;
      const h = n.outerHTML; if (seen.has(h)) return;
      const o = oldKids[i];
      if (o && depth < 3 && o.tagName === n.tagName && o.className === n.className && o.children.length && n.children.length && o.children.length === n.children.length) {
        return moDiff([...o.children], [...n.children], depth + 1, budget);
      }
      budget.n--;
      n.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: MO_EASE, delay: Math.min(6, 24 - budget.n) * 18, fill: "backwards" });
    });
  }
  function moAnimateChange(container, oldKids) {
    const budget = { n: 24 };
    moDiff(oldKids, [...container.children], 0, budget);
  }
  // Numbers count up, rings and bars draw in (first time a screen shows in this visit).
  function moCount(el) {
    const tn = [...el.childNodes].find((n) => n.nodeType === 3 && /^\s*\d/.test(n.nodeValue)); if (!tn) return;
    const m = tn.nodeValue.match(/^(\s*)(\d{1,6})([\s\S]*)$/); if (!m) return;
    const to = Number(m[2]); if (to < 3) return;
    const t0 = performance.now(), dur = 700;
    const step = (t) => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); tn.nodeValue = m[1] + (p < 1 ? Math.round(to * e) : to) + m[3]; if (p < 1 && tn.isConnected) requestAnimationFrame(step); };
    tn.nodeValue = m[1] + "0" + m[3]; requestAnimationFrame(step);
  }
  function moLife(root) {
    if (!moOK()) return;
    $$(".gr-big, .stat-value, .pd-tile > b, .adm-stat > b, .acad-big > b, .brief > b, .cxc-card b", root).slice(0, 12).forEach(moCount);
    $$(".gr-ring-bar, .ring .bar", root).forEach((c) => { const full = c.getAttribute("stroke-dasharray"), off = c.getAttribute("stroke-dashoffset"); if (!full || off == null) return;
      c.animate([{ strokeDashoffset: full }, { strokeDashoffset: off }], { duration: 900, easing: MO_EASE, delay: 120, fill: "backwards" }); });
    $$(".acad-row .bar i, .gr-bar i", root).forEach((b, i) => b.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 650, easing: MO_EASE, delay: 80 + i * 30, fill: "backwards" }));
  }
  // Wrap render(): same screen re-rendered = animate the change; new screen = life.
  const moRender0 = render;
  render = function () {
    const v = $("#view"), nav = document.documentElement.dataset.nav;
    if (S.tab !== MO.lastTab || S.role !== MO.lastRole) S.grSub = null;
    const same = !!v && S.tab === MO.lastTab && S.role === MO.lastRole && !nav && S.tab !== "bus";
    const old = same && moOK() && v.children.length ? [...v.children] : null, segs = old ? moSegRects(v) : null;
    moRender0();
    const fresh = !same || !!nav;
    MO.lastTab = S.tab; MO.lastRole = S.role;
    if (old) { moAnimateChange(v, old); moSegFlip(segs, v); }
    const key = S.role + ":" + S.tab + ":" + (S.grSub || "");
    if (fresh && !MO.seen[key]) { MO.seen[key] = 1; moLife(v); }
    if (typeof lgSync === "function") lgSync();
  };
  // Tools in the full-screen panel animate their own re-renders the same way.
  const moRefreshTool0 = refreshTool;
  refreshTool = function () {
    const b = $("#panel-body"), old = b && moOK() ? [...b.children] : null, segs = old ? moSegRects(b) : null;
    moRefreshTool0();
    if (old && b.isConnected) { moAnimateChange(b, old); moSegFlip(segs, b); }
  };
  const moOpenPanel0 = openPanel;
  openPanel = function (title, html) { moOpenPanel0(title, html); const b = $("#panel-body"); if (b) requestAnimationFrame(() => moLife(b)); };
  // Press feedback: a small spring scale on everything you can tap. Uses the CSS
  // "scale" property, so it never fights an element's own transform.
  const MO_PRESS = "button, .btn, .row.tap, a.row, .tile, .pd-tile, .adm-stat, .chip, summary, label.btn, .role-card, .kid-card, [data-go], [data-tool]";
  let moPressed = null;
  const moRelease = () => {
    const el = moPressed; moPressed = null; if (!el) return;
    el.animate([{ scale: "0.97" }, { scale: "1" }], { duration: 420, easing: MO_SPRING });
    el.style.scale = "";
  };
  document.addEventListener("pointerdown", (e) => {
    if (!moOK() || e.button !== 0) return;
    const el = e.target.closest(MO_PRESS); if (!el || el.disabled || el.closest("#tabbar") || el.matches("input, select, textarea")) return;
    moPressed = el; el.style.scale = "0.97";
    el.animate([{ scale: "1" }, { scale: "0.97" }], { duration: 140, easing: "cubic-bezier(.2,.8,.2,1)" });
  }, true);
  ["pointerup", "pointercancel", "dragstart"].forEach((t) => document.addEventListener(t, moRelease, true));
  document.addEventListener("pointermove", (e) => { if (moPressed && !moPressed.contains(document.elementFromPoint(e.clientX, e.clientY))) moRelease(); }, { passive: true, capture: true });
  // Life: the greeting card tilts a little (at most 4 degrees) under a mouse or pen,
  // or with the phone's tilt where the browser gives it without asking.
  let moTiltEl = null, moTiltRaf = 0;
  const moTilt = (el, rx, ry) => { cancelAnimationFrame(moTiltRaf); moTiltRaf = requestAnimationFrame(() => { el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`; }); };
  document.addEventListener("pointermove", (e) => {
    if (reduced || e.pointerType === "touch") return;
    const el = e.target.closest && e.target.closest(".home-hero");
    if (moTiltEl && moTiltEl !== el) { moTiltEl.style.transform = ""; moTiltEl.classList.remove("tilting"); moTiltEl = null; }
    if (!el) return;
    moTiltEl = el; el.classList.add("tilting");
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    moTilt(el, -y * 6, x * 8);
  }, { passive: true });
  try {
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== "function" && matchMedia("(pointer: coarse)").matches) {
      window.addEventListener("deviceorientation", (e) => {
        if (reduced || e.gamma == null) return; const el = $(".home-hero"); if (!el) return;
        const ry = Math.max(-4, Math.min(4, e.gamma / 8)), rx = Math.max(-4, Math.min(4, (e.beta - 45) / 10));
        moTilt(el, rx, ry);
      }, { passive: true });
    }
  } catch (_) { /* tilt is optional */ }
  // A link inside a full-screen panel that changes the tab closes the panel first.
  document.addEventListener("click", (e) => { const t = e.target.closest && e.target.closest("#panel [data-go]"); if (t) closePanel(); }, true);
