  // ======== V24, Stage 3 of the owner's master prompt (25 December 2026): motion and micro-interactions ========
  // "Make motion feel smooth and expensive, never busy." The last part of the app's script (styles: v24.css;
  // build pass: scripts/demo-v24-patches.py). Ten rules from the prompt:
  //  1 only two curves  2 screens fade and rise (V20's open-from-the-card stays)  3 lists arrive in order, then
  //  the delays go  4 rows go grey, buttons press to 0.97 and spring back  5 numbers count up once, rings and bars
  //  draw once  6 sheets slide up, the dim fades, swipe down to close  7 transform and opacity only  8 safe areas
  //  9 Reduce Motion (phone or Settings), live  10 nothing moves in the background.
  const V24_EASE = "cubic-bezier(0.22, 1, 0.36, 1)", V24_SPRING = "cubic-bezier(0.34, 1.36, 0.64, 1)";
  // A cubic-bezier as a function of progress (for counting numbers on the same curve as everything else).
  function v24Bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const X = (s) => ((ax * s + bx) * s + cx) * s, Y = (s) => ((ay * s + by) * s + cy) * s, dX = (s) => (3 * ax * s + 2 * bx) * s + cx;
    return (t) => {
      if (t <= 0) return 0; if (t >= 1) return 1;
      let s = t;
      for (let i = 0; i < 8; i++) { const e = X(s) - t, d = dX(s); if (Math.abs(e) < 1e-6) return Y(s); if (Math.abs(d) < 1e-6) break; s -= e / d; }
      let lo = 0, hi = 1; s = t;
      for (let i = 0; i < 40; i++) { const x = X(s); if (Math.abs(x - t) < 1e-6) break; if (x < t) lo = s; else hi = s; s = (lo + hi) / 2; }
      return Y(s);
    };
  }
  const v24EaseAt = v24Bezier(0.22, 1, 0.36, 1); // immersive Checkpoint 1: the owner's ease
  const v24MQ = matchMedia("(prefers-reduced-motion: reduce)");
  const v24Reduced = () => reduced || v24MQ.matches || document.documentElement.dataset.motion === "reduce";
  const V24_ROWS = ".row.tap, a.row, button.row, .pick .row, .convo, .sheet-btn, .ios-alert button, .pk-row, .v12-row, .v12-les, .v13-row, .v13-menu button, .kid-card, .home-bus, .pb-summary, .pd-tile, .ts2-row, .tday-row, #reg-list .reg2-row";

  // ---------- Rules 1, 7 and 9 for Web Animations started anywhere in the page ----------
  // Every element.animate() call: the curve becomes --ease or --spring (an overshooting curve is the
  // spring), properties other than transform and opacity are left out (V20's clip-path reveal on the
  // screen and its frozen copy is the one exception, see CHANGES-2026-12-25-stage3.md), and with
  // Reduce Motion it jumps straight to its end.
  const V24_PROPS = new Set(["transform", "opacity", "translate", "scale", "rotate", "offset", "easing", "composite"]);
  function v24Curve(e) {
    const m = /^cubic-bezier\(([^)]*)\)$/.exec(String(e || "").trim());
    if (m) { const n = m[1].split(",").map(Number); return n[1] > 1 || n[3] > 1 ? V24_SPRING : V24_EASE; }
    return V24_EASE;
  }
  const v24Animate0 = Element.prototype.animate;
  if (typeof v24Animate0 === "function") {
    Element.prototype.animate = function (keyframes, options) {
      const clipOK = this.id === "view" || (this.classList && this.classList.contains("z-freeze"));
      const ok = (k) => V24_PROPS.has(k) || (clipOK && k === "clipPath");
      let kf = keyframes;
      if (Array.isArray(kf)) kf = kf.map((f) => { const o = {}; for (const k in f) if (ok(k)) o[k] = k === "easing" ? v24Curve(f[k]) : f[k]; return o; });
      else if (kf && typeof kf === "object") { const o = {}; for (const k in kf) if (ok(k)) o[k] = k === "easing" ? [].concat(kf[k]).map(v24Curve) : kf[k]; kf = o; }
      const opt = typeof options === "number" ? { duration: options } : { ...(options || {}) };
      opt.easing = v24Curve(opt.easing);
      const moves = Array.isArray(kf) ? kf.some((f) => Object.keys(f).some((k) => k !== "offset" && k !== "easing" && k !== "composite")) : kf && Object.keys(kf).some((k) => k !== "offset" && k !== "easing" && k !== "composite");
      if (!moves) { kf = []; opt.duration = 0; opt.delay = 0; opt.iterations = 1; }
      if (v24Reduced()) { opt.duration = 0; opt.delay = 0; opt.endDelay = 0; opt.iterations = 1; }
      return v24Animate0.call(this, kf, opt);
    };
  }

  // ---------- Rule 2: plain tab changes fade and rise; going back reverses it ----------
  // The browser's whole-page cross-fade (View Transitions) moved the tab bar too and used a third curve;
  // it steps aside for screen changes (it still cross-fades a Day/Night switch).
  if (document.startViewTransition) {
    const v24Vt0 = document.startViewTransition.bind(document);
    document.startViewTransition = function (cb) {
      if (document.documentElement.dataset.nav === "theme" && !v24Reduced()) return v24Vt0(cb);
      const fn = typeof cb === "function" ? cb : cb && cb.update;
      try { if (fn) fn(); } catch (err) { console.error(err); }
      const done = Promise.resolve();
      return { finished: done, ready: done, updateCallbackDone: done, skipTransition() {} };
    };
  }
  const V24 = { back: false, t: 0, sig: null, sigs: [], drawn: new Set() };
  // The entrance ends at 0.3 s + 5 x 50 ms; then the class (with every delay) comes off.
  function v24EnterEnd() { const v = $("#view"); if (v) v.classList.remove("enter", "v24-back"); clearTimeout(V24.t); }
  function v24Enter(back) {
    const v = $("#view"); if (!v || v24Reduced() || S.tab === "bus" || document.body.classList.contains("z-moving")) return;
    v.classList.remove("enter", "v24-back"); void v.offsetWidth;
    v.classList.add("enter"); v.classList.toggle("v24-back", !!back);
    clearTimeout(V24.t); clearTimeout(go.t); V24.t = setTimeout(v24EnterEnd, 600);
  }
  const v24Go0 = go;
  go = function (tab, back) {
    const was = S.tab;
    const r = v24Go0.apply(this, arguments);
    if (S.tab !== was) { V24.sig = v24Sig(); v24Enter(back); }
    return r;
  };
  // Screens inside a tab (a pupil, a thread, a sub-page): the same entrance when no card opened them
  // (V20 moves those), and the reverse when the screen is one we came from.
  function v24Sig() {
    const st = S.stu || {};
    return [S.role || "", S.tab || "", S.tab === "students" ? `${st.view || ""}:${st.id || ""}` : "", S.tab === "texts" ? String(S.thread || "") : "", S.grSub || ""].join("|");
  }
  const v24Render0 = render;
  render = function () {
    const before = V24.sig, v = $("#view");
    // A re-render while the entrance is still running (a tap): the entrance ends first, so the new
    // rows never wait for a delay.
    if (v && v.classList.contains("enter") && v24Sig() === before) v24EnterEnd();
    const r = v24Render0.apply(this, arguments);
    const after = v24Sig(); V24.sig = after;
    if (before != null && after !== before && before.split("|")[1] === after.split("|")[1]) {
      const back = V24.sigs.lastIndexOf(after) >= 0;
      if (back) V24.sigs = V24.sigs.slice(0, V24.sigs.lastIndexOf(after)); else { V24.sigs.push(before); if (V24.sigs.length > 20) V24.sigs.shift(); }
      // V20 decides in a microtask whether it moves this change; only if it does not, the entrance plays.
      Promise.resolve().then(() => Promise.resolve()).then(() => { if (!document.body.classList.contains("z-moving")) v24Enter(back); });
    } else if (before == null || before.split("|")[1] !== after.split("|")[1]) V24.sigs = [];
    // The keyboard is down once the box being typed in has gone (fixes the tab bar staying hidden
    // after "Send to Every Parent's Phone" on the teacher's Register).
    const a = document.activeElement;
    if (!a || !a.isConnected || !a.matches("input, textarea, select")) document.body.classList.remove("typing");
    return r;
  };
  // "Send to Every Parent's Phone": the message is sent, so the keyboard closes and the tab bar is back at once.
  document.addEventListener("click", (e) => {
    if (!e.target.closest || !e.target.closest("#bc-send")) return;
    const a = document.activeElement; if (a && a.matches && a.matches("input, textarea")) a.blur();
    document.body.classList.remove("typing");
  }, true);

  // ---------- Rule 5: numbers count up once, rings and bars draw once ----------
  // A number counts from 0 over 0.6 s on the --ease curve and always ends on its own text.
  function v24Count(el, to, render1) {
    if (v24Reduced() || !(to > 0)) { render1(to); return; }
    const t0 = performance.now(), dur = 600;
    const step = (t) => { const p = Math.min(1, (t - t0) / dur); render1(p < 1 ? Math.round(to * v24EaseAt(p)) : to); if (p < 1 && el.isConnected) requestAnimationFrame(step); else if (p < 1) render1(to); };
    render1(0); requestAnimationFrame(step);
  }
  // A ring's arc is revealed by a sweep from its start: two half masks that turn (transform only), the
  // arc itself never changes length. Its total turn follows the --ease curve exactly.
  let v24Ids = 0;
  function v24Sweep(c) {
    if (!c || v24Reduced() || !c.ownerSVGElement || c.closest(".z-copy")) return;
    const svg = c.ownerSVGElement, NS = "http://www.w3.org/2000/svg";
    const r = Number(c.getAttribute("r")), cx = Number(c.getAttribute("cx") || 0), cy = Number(c.getAttribute("cy") || 0); if (!(r > 0)) return;
    const C = 2 * Math.PI * r, da = String(c.getAttribute("stroke-dasharray") || getComputedStyle(c).strokeDasharray || "").split(/[\s,]+/).map(parseFloat).filter((x) => !isNaN(x));
    const off = parseFloat(c.getAttribute("stroke-dashoffset") || getComputedStyle(c).strokeDashoffset) || 0;
    const len = da.length ? (Math.abs(da[0] - C) < 1 ? C - off : da[0] - off) : C;
    const deg = Math.max(0, Math.min(360, (360 * len) / C)); if (deg < 2) return;
    const rot = /rotate\(\s*(-?[\d.]+)/.exec(c.getAttribute("transform") || ""), start = rot ? Number(rot[1]) : 0;
    const sw = parseFloat(getComputedStyle(c).strokeWidth) || 4, R = r + sw + 2, id = "v24s" + ++v24Ids;
    const defs = document.createElementNS(NS, "defs");
    defs.innerHTML = `<clipPath id="${id}l" clipPathUnits="userSpaceOnUse"><rect x="${cx - R}" y="${cy}" width="${2 * R}" height="${R}"/></clipPath>`
      + `<clipPath id="${id}u" clipPathUnits="userSpaceOnUse"><rect x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${R}"/></clipPath>`
      + `<mask id="${id}" maskUnits="userSpaceOnUse" x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${2 * R}"><g transform="rotate(${start} ${cx} ${cy})">`
      + `<g clip-path="url(#${id}l)"><rect class="a" x="${cx - R}" y="${cy - R}" width="${2 * R}" height="${R}" fill="#fff" style="transform-box:fill-box;transform-origin:50% 100%"/></g>`
      + `<g clip-path="url(#${id}u)"><rect class="b" x="${cx - R}" y="${cy}" width="${2 * R}" height="${R}" fill="#fff" style="transform-box:fill-box;transform-origin:50% 0%"/></g></g></mask>`;
    const g = document.createElementNS(NS, "g"); g.setAttribute("mask", `url(#${id})`); g.setAttribute("class", "v24-sweep-g");
    svg.appendChild(defs); c.parentNode.insertBefore(g, c); g.appendChild(c);
    const s = Math.min(1, 180 / deg), opt = { duration: 800, easing: V24_EASE, delay: 80, fill: "backwards" };
    const a = defs.querySelector(".a").animate(deg <= 180 ? [{ transform: "rotate(0deg)" }, { transform: `rotate(${deg}deg)` }]
      : [{ transform: "rotate(0deg)", offset: 0 }, { transform: "rotate(180deg)", offset: s }, { transform: "rotate(180deg)", offset: 1 }], opt);
    if (deg > 180) defs.querySelector(".b").animate([{ transform: "rotate(0deg)", offset: 0 }, { transform: "rotate(0deg)", offset: s }, { transform: `rotate(${deg - 180}deg)`, offset: 1 }], opt);
    else defs.querySelector(".b").style.transform = "rotate(0deg)";
    const undo = () => { if (g.parentNode) { g.parentNode.insertBefore(c, g); g.remove(); } defs.remove(); };
    a.finished.then(undo, undo);
  }
  // Bars grow from the left (transform), once.
  function v24Bar(b, i) {
    if (v24Reduced() || b.closest(".z-copy")) return;
    b.style.transformOrigin = "0 50%";
    b.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 650, easing: V24_EASE, delay: 80 + (i || 0) * 30, fill: "backwards" });
  }
  // The V13 home cards: hero number, rings and bars, the first time each screen shows in this visit.
  function v24Draw(v, key) {
    if (V24.drawn.has(key)) return; V24.drawn.add(key);
    v.querySelectorAll(".v13-hero-num[data-n]").forEach((el) => {
      const to = Number(el.dataset.n), small = el.querySelector("small"), unit = small ? small.outerHTML : "", rest = el.innerHTML;
      v24Count(el, to, (n) => { el.innerHTML = n === to ? rest : n + unit; });
    });
    v.querySelectorAll(".v13-ring-fg").forEach(v24Sweep);
    v.querySelectorAll(".v13-hero-bar i, .v13-lbar i").forEach(v24Bar);
  }

  // ---------- Rule 6: swipe a sheet down to close it ----------
  // Drag from the top of a bottom sheet (or anywhere on it while it is scrolled to the top): it follows
  // the finger; let go past 90 px (or with a flick) and it slides away, otherwise it springs back.
  function v24Drag(el, start, close) {
    if (el.classList.contains("v24-dragging")) return;
    let dy = 0, t0 = performance.now();
    el.classList.add("v24-dragging");
    return {
      move(y) { dy = Math.max(0, y - start); el.style.transform = `translateY(${dy}px)`; },
      end() {
        const v = dy / Math.max(1, performance.now() - t0);
        el.classList.remove("v24-dragging"); el.style.transform = "";
        if (dy > 90 || (dy > 24 && v > 0.6)) close();
      },
    };
  }
  function v24SheetOf(t) {
    const box = t.closest && t.closest(".sso-sheet.show .sso-box");
    if (box) return { el: box, close: () => closeSheet(box.closest(".sso-sheet")), top: box.scrollTop <= 0 };
    const bar = t.closest && t.closest("#panel.show .panel-bar");
    if (bar) return { el: bar.closest("#panel"), close: () => closePanel(), top: true, mouseOnly: true };
    const sh = t.closest && t.closest(".sheet-wrap.show .sheet");
    if (sh) return { el: sh, close: () => { const c = sh.querySelector(".sheet-btn.cancel"); if (c) c.click(); }, top: true };
    return null;
  }
  const V24_NODRAG = "button, a, input, select, textarea, label, .chip, [contenteditable]";
  let v24D = null;
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    const s = v24SheetOf(e.target); if (!s || !s.top || e.target.closest(V24_NODRAG)) return;
    v24D = { s, y0: e.clientY, d: null };
  }, true);
  document.addEventListener("pointermove", (e) => {
    if (!v24D) return;
    if (!v24D.d) { if (e.clientY - v24D.y0 < 6) return; v24D.d = v24Drag(v24D.s.el, v24D.y0, v24D.s.close); if (!v24D.d) { v24D = null; return; } }
    v24D.d.move(e.clientY);
  }, true);
  document.addEventListener("pointerup", () => { if (v24D && v24D.d) v24D.d.end(); v24D = null; }, true);
  document.addEventListener("pointercancel", () => { if (v24D && v24D.d) v24D.d.end(); v24D = null; }, true);
  // Touch: the same, but only once the finger moves down from the sheet's top (a scroll otherwise).
  // V47 (smooth scrolling, decision 363): the listener is passive, so it never holds up a scroll anywhere
  // else. The action sheet takes the finger itself (touch-action: none in v47.css) and the tall sheet only
  // scrolls inside itself (overscroll-behavior: contain), so nothing behind moves while it is dragged.
  let v24T = null;
  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) { v24T = null; return; }
    const s = v24SheetOf(e.target); if (!s || s.mouseOnly || !s.top || e.target.closest(V24_NODRAG)) { v24T = null; return; }
    v24T = { s, y0: e.touches[0].clientY, d: null };
  }, { passive: true, capture: true });
  document.addEventListener("touchmove", (e) => {
    if (!v24T) return;
    const y = e.touches[0].clientY;
    if (!v24T.d) { if (y - v24T.y0 < 6) { if (y < v24T.y0) v24T = null; return; } v24T.d = v24Drag(v24T.s.el, v24T.y0, v24T.s.close); if (!v24T.d) { v24T = null; return; } }
    v24T.d.move(y);
  }, { passive: true, capture: true });
  document.addEventListener("touchend", () => { if (v24T && v24T.d) v24T.d.end(); v24T = null; }, { capture: true });

  // ---------- Rule 1: something that opens in place pushes what is below it smoothly ----------
  // Rows that expand (a subject's marks, an SBA, a calendar day): what follows slides to its new place
  // (transform), instead of the old height animation.
  document.addEventListener("click", (e) => {
    if (v24Reduced()) return;
    const t = e.target.closest && e.target.closest("[aria-expanded], summary, [data-open-sba], .cal-d");
    if (!t || !t.closest("#view, #panel-body")) return;
    const root = t.closest("#view, #panel-body"), moved = [];
    let n = t.closest("li, .card, details, section, .group") || t;
    for (let depth = 0; n && n !== root && depth < 6; depth++, n = n.parentElement) {
      for (let s = n.nextElementSibling, k = 0; s && k < 14; s = s.nextElementSibling, k++) moved.push(s);
    }
    if (!moved.length) return;
    const top0 = moved.map((m) => m.getBoundingClientRect().top), y0 = window.scrollY;
    requestAnimationFrame(() => {
      moved.forEach((m, i) => {
        if (!m.isConnected) return;
        const dy = top0[i] - m.getBoundingClientRect().top - (y0 - window.scrollY);
        if (Math.abs(dy) > 1 && Math.abs(dy) < 1200) m.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 380, easing: V24_EASE });
      });
    });
  }, true);

  // ---------- Rule 9: Reduce Motion reacts at once ----------
  // When the phone's setting or Settings > Reduce Motion changes, whatever is moving jumps to its end
  // and loops stop (the CSS does the rest for every new state).
  function v24Settle() {
    if (!v24Reduced()) return;
    v24EnterEnd();
    document.getAnimations().forEach((a) => {
      try { const tm = a.effect && a.effect.getComputedTiming(); if (tm && tm.iterations === Infinity && !(window.CSSAnimation && a instanceof CSSAnimation)) a.cancel(); else a.finish(); } catch (_) { try { a.cancel(); } catch (__) { /* gone */ } }
    });
  }
  v24MQ.addEventListener("change", () => { applyLook(); v24Settle(); if (S.tab === "settings") rerenderKeepScroll(); });
  new MutationObserver(v24Settle).observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });

  // ---------- Rule 10: in the background nothing moves ----------
  // A class pauses every CSS animation and stops transitions; Web Animations are paused and picked up
  // again when the app is back. (The test bus may keep its own clock; it does not animate while hidden.)
  function v24Visible() {
    const hid = document.visibilityState === "hidden";
    document.documentElement.classList.toggle("v24-hidden", hid);
    document.getAnimations().forEach((a) => {
      if ((window.CSSAnimation && a instanceof CSSAnimation) || (window.CSSTransition && a instanceof CSSTransition)) return;
      try { if (hid && a.playState === "running") { a.pause(); a.v24Paused = true; } else if (!hid && a.v24Paused) { a.v24Paused = false; a.play(); } } catch (_) { /* gone */ }
    });
  }
  document.addEventListener("visibilitychange", v24Visible);
  v24Visible();
