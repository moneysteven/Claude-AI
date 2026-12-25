  // ======== V20 (owner, December 2026): screens open from what you tapped, and close back into it ========
  // Owner: "when you click the parent and you click back ... it shows where I was coming from ... it would
  // just zoom back out ... if I click student, it will show the student expand and just cover the whole
  // screen ... I need a back button for all [screens]."
  // (1) Tap a card or row that opens a new screen: the card grows to fill the screen while the old
  //     screen sinks back and fades (the same idea as opening an app on an iPhone).
  // (2) Go back by any route (the back button, a swipe from the left edge, "Change role"): the screen
  //     shrinks back into the card you came from, on the screen you left, scrolled where you were.
  // (3) Every inner screen gets one round back button at the top left of the bar.
  // Reduce Motion (phone or Settings) skips the movement; the back button stays.
  const Z = { t: 0, pend: null, stack: [], busy: false, last: null };
  // V24 (Stage 3, rule 1): the --ease curve (was cubic-bezier(.22,.9,.24,1)).
  const Z_EASE = "cubic-bezier(0.32, 0.72, 0, 1)", Z_OPEN = 640, Z_CLOSE = 560;
  const zOK = () => !reduced && typeof Element.prototype.animate === "function";
  // Where you are: the parts of the state that make a different screen.
  function zSig() {
    const st = S.stu || {}, pk = S.pk || {};
    return [S.role || "", S.tab || "", S.role ? (signedIn(S.role) ? 1 : 0) : 0,
      S.tab === "students" ? `${st.view || ""}:${st.id || ""}` : "", S.tab === "texts" ? String(S.thread || "") : "",
      S.grSub || "", S.tab === "child" ? String(pk.step || "") : ""].join("|");
  }
  // What counts as "a card or row you tapped": big enough to grow from, not a control.
  const Z_CARD = ".role-card, .row.tap, button.row, a.row, .tile, .card.tap, button.card, .pend-card, .task-card, .lesson-card, .v13-qa > *, .qa, .home-hero, .acad-row, .gr-row, .kid-card, [data-go]";
  const Z_NOT = "#tabbar, #navbar, .seg, .switch, input, select, textarea, .chip, .bz, .map, .sso-sheet, .bio-sheet, .ios-alert-wrap, .z-back";
  function zKey(el) {
    if (el.id) return "#" + CSS.escape(el.id);
    const d = [...el.attributes].filter((a) => a.name.startsWith("data-") && a.value.length < 80);
    if (d.length) return d.map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join("");
    const cls = [...el.classList].filter((c) => !/^(on|show|enter|tap)$/.test(c))[0];
    if (!cls) return null;
    const same = $$("#view ." + CSS.escape(cls)); const i = same.indexOf(el);
    return i < 0 ? null : `::nth:${cls}:${i}`;
  }
  function zFind(key) {
    if (!key) return null;
    if (key.startsWith("::nth:")) { const [, , cls, i] = key.split(":"); return $$("#view ." + CSS.escape(cls))[Number(i)] || null; }
    try { return $("#view " + key) || document.querySelector(key); } catch (_) { return null; }
  }
  // Remember the tap (before the app's own click handler runs).
  window.addEventListener("click", (e) => {
    Z.t = performance.now();
    const t = e.target; if (!(t instanceof Element) || t.closest(Z_NOT) || !t.closest("#view")) { Z.pend = null; return; }
    let el = t.closest(Z_CARD) || t.closest("button, a, [role=button]");
    if (!el || !el.closest("#view")) { Z.pend = null; return; }
    const r = el.getBoundingClientRect(); if (r.width * r.height < 2400 || el.classList.contains("back")) { Z.pend = null; return; }
    const cs = getComputedStyle(el);
    Z.pend = { rect: { top: r.top, left: r.left, width: r.width, height: r.height }, radius: parseFloat(cs.borderTopLeftRadius) || 16, key: zKey(el), sig: zSig(), scroll: window.scrollY };
  }, true);
  for (const ev of ["pointerup", "touchend", "keydown"]) window.addEventListener(ev, () => { Z.t = performance.now(); }, { capture: true, passive: true });
  const zRecent = () => performance.now() - Z.t < 800;
  // Our movement owns tap navigations, so the browser's own cross-fade steps aside for them.
  if (document.startViewTransition) {
    const vt0 = document.startViewTransition.bind(document);
    document.startViewTransition = function (cb) {
      if (zOK() && zRecent()) {
        const fn = typeof cb === "function" ? cb : cb && cb.update;
        try { if (fn) fn(); } catch (err) { console.error(err); }
        const done = Promise.resolve();
        return { finished: done, ready: done, updateCallbackDone: done, skipTransition() {} };
      }
      return vt0(cb);
    };
  }
  // A frozen copy of the screen you're leaving, kept on top or underneath while the new one moves.
  function zFreeze(viewRect) {
    const v = $("#view"); if (!v) return null;
    const box = document.createElement("div"); box.className = "z-freeze"; box.setAttribute("aria-hidden", "true"); box.inert = true;
    const c = v.cloneNode(true); c.removeAttribute("id"); c.classList.remove("enter", "fade-in"); c.classList.add("z-copy");
    c.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    c.style.cssText = `position:absolute;left:${viewRect.left}px;top:${viewRect.top}px;width:${viewRect.width}px;margin:0;`;
    box.appendChild(c); return box;
  }
  function zGhost(rect, radius) {
    const g = document.createElement("div"); g.className = "z-ghost"; g.setAttribute("aria-hidden", "true");
    g.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;border-radius:${radius}px;`;
    return g;
  }
  const zClip = (vr, r, rad) => `inset(${Math.max(0, r.top - vr.top)}px ${Math.max(0, vr.right - (r.left + r.width))}px ${Math.max(0, vr.bottom - (r.top + r.height))}px ${Math.max(0, r.left - vr.left)}px round ${rad}px)`;
  function zCleanup(nodes, v) { nodes.forEach((n) => n && n.remove()); if (v) { v.style.clipPath = ""; v.style.position = ""; v.style.zIndex = ""; } document.body.classList.remove("z-moving"); Z.busy = false; }
  // Opening: the tapped card grows into the new screen.
  function zOpen(p, frozen) {
    const v = $("#view"); if (!v) return zCleanup([frozen]);
    const vr = v.getBoundingClientRect(), H = innerHeight, W = innerWidth;
    const end = { top: Math.max(vr.top, 0), left: 0, width: W, height: H - Math.max(vr.top, 0) };
    const ghost = zGhost(p.rect, p.radius);
    document.body.append(frozen, ghost); document.body.classList.add("z-moving"); Z.busy = true;
    v.style.position = "relative"; v.style.zIndex = "3";
    const from = zClip(vr, p.rect, p.radius), to = `inset(0px 0px ${Math.max(0, vr.bottom - H)}px 0px round 0px)`;
    const sx = end.width / p.rect.width, sy = end.height / p.rect.height;
    const a1 = v.animate([{ clipPath: from, opacity: .25 }, { clipPath: to, opacity: 1, offset: .9 }, { clipPath: to, opacity: 1 }], { duration: Z_OPEN, easing: Z_EASE });
    v.animate([{ transform: `translate(${(p.rect.left + p.rect.width / 2 - W / 2) * .35}px, ${(p.rect.top + p.rect.height / 2 - (end.top + end.height / 2)) * .35}px) scale(.94)` }, { transform: "none" }], { duration: Z_OPEN, easing: Z_EASE });
    // V24 (Stage 3, rule 7): transform and opacity only (the corner no longer animates; the surface fades as it fills the screen).
    ghost.animate([{ transform: "none", opacity: 1 },
      { transform: `translate(${end.left - p.rect.left}px, ${end.top - p.rect.top}px) scale(${sx}, ${sy})`, opacity: 1, offset: .85 },
      { transform: `translate(${end.left - p.rect.left}px, ${end.top - p.rect.top}px) scale(${sx}, ${sy})`, opacity: 0 }], { duration: Z_OPEN, easing: Z_EASE, fill: "forwards" });
    ghost.style.transformOrigin = "0 0";
    frozen.animate([{ transform: "none", opacity: 1 }, { transform: "scale(.92)", opacity: 0 }], { duration: Z_OPEN * .8, easing: Z_EASE, fill: "forwards" });
    a1.finished.then(() => zCleanup([frozen, ghost], v), () => zCleanup([frozen, ghost], v));
  }
  // Closing: the screen you're leaving shrinks back into the card it came from.
  function zClose(entry, frozen) {
    const v = $("#view"); if (!v) return zCleanup([frozen]);
    window.scrollTo(0, entry.scroll);
    const el = zFind(entry.key);
    const H = innerHeight, W = innerWidth, top = Math.max(($("#view") || document.body).getBoundingClientRect().top, 0);
    let r = el ? el.getBoundingClientRect() : null;
    if (!r || !r.width || r.bottom < 0 || r.top > H) r = { top: entry.rect.top, left: entry.rect.left, width: entry.rect.width, height: entry.rect.height };
    const rad = entry.radius;
    document.body.appendChild(frozen); frozen.classList.add("z-top"); document.body.classList.add("z-moving"); Z.busy = true;
    const full = `inset(${top}px 0px 0px 0px round 0px)`, small = `inset(${r.top}px ${Math.max(0, W - (r.left + r.width))}px ${Math.max(0, H - (r.top + r.height))}px ${r.left}px round ${rad}px)`;
    const a = frozen.animate([{ clipPath: full, opacity: 1 }, { clipPath: small, opacity: 1, offset: .8 }, { clipPath: small, opacity: 0 }], { duration: Z_CLOSE, easing: Z_EASE, fill: "forwards" });
    const fc = frozen.firstChild;
    if (fc) fc.animate([{ transform: "none" }, { transform: `translate(${(r.left + r.width / 2 - W / 2) * .5}px, ${(r.top + r.height / 2 - H / 2) * .5}px) scale(.9)` }], { duration: Z_CLOSE, easing: Z_EASE, fill: "forwards" });
    v.animate([{ transform: "scale(.94)", opacity: .35 }, { transform: "none", opacity: 1 }], { duration: Z_CLOSE, easing: Z_EASE });
    // V24 (Stage 3, rules 1 and 7): the card you came back to settles with a small spring (was a glow of its shadow).
    if (el) el.animate([{ scale: "1" }, { scale: "0.97", offset: .75 }, { scale: "1" }], { duration: Z_CLOSE + 200, easing: "cubic-bezier(0.34, 1.36, 0.64, 1)" });
    a.finished.then(() => zCleanup([frozen], v), () => zCleanup([frozen], v));
  }
  // Wrap render(): when a tap changes the screen, open from the card or close back into it.
  const zRender0 = render;
  render = function () {
    const v0 = $("#view"), before = Z.last != null ? Z.last : zSig(), live = zOK() && zRecent() && !Z.busy && v0 && S.tab !== "bus";
    const vr0 = live ? v0.getBoundingClientRect() : null, frozen = live ? zFreeze(vr0) : null;
    zRender0.apply(this, arguments);
    const after = zSig(); Z.last = after;
    try { zRoute(before, after, frozen); } finally { zBackSync(); }
  };
  function zRoute(before, after, frozen) {
    if (before === after) return;
    const back = Z.stack.map((e) => e.sig).lastIndexOf(after);
    if (back >= 0) {
      const entry = Z.stack[back]; Z.stack = Z.stack.slice(0, back); Z.pend = null;
      if (frozen && S.tab !== "bus") { Z.t = 0; Promise.resolve().then(() => zClose(entry, frozen)); }
      return;
    }
    const p = Z.pend; Z.pend = null;
    if (p && p.sig === before) {
      Z.stack.push(p); if (Z.stack.length > 12) Z.stack.shift();
      if (frozen && S.tab !== "bus") { Z.t = 0; Promise.resolve().then(() => zOpen(p, frozen)); }
      return;
    }
    // A move that isn't back along the path (a tab, a sign-out): start a new path.
    if (!S.role || (tabsFor().some((t) => t[0] === S.tab) && !Z.stack.some((e) => e.sig.split("|")[1] === S.tab))) Z.stack = [];
  }

  // ---------- One back button for every inner screen ----------
  const zTabRoot = () => !S.role || (tabsFor().some((t) => t[0] === S.tab) && S.tab !== "settings" && !(S.tab === "texts" && S.thread) && !S.grSub);
  function zInPageBack() { return $("#view .back") || $("#view [data-role-back]"); }
  function zBackAction() {
    const own = zInPageBack(); if (own) return () => own.click();
    const bt = typeof backTarget === "function" ? backTarget() : null;
    if (S.tab === "settings") return () => { const h = (S.hist || []).filter((t) => t !== "settings"); go(h.length ? h[h.length - 1] : (S.role ? tabsFor()[0][0] : "role"), true); };
    if (bt && !zTabRoot()) return bt;
    if (Z.stack.length && bt) return bt;
    return null;
  }
  function zBackSync() {
    const nb = $("#navbar"); if (!nb) return;
    let b = $("#z-back");
    if (!b) {
      b = document.createElement("button"); b.type = "button"; b.id = "z-back"; b.className = "z-back"; b.setAttribute("aria-label", "Back");
      b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;
      b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); Z.t = performance.now(); Z.pend = null; if (navigator.vibrate) navigator.vibrate(6); const f = zBackAction(); if (f) f(); }, true);
      nb.appendChild(b);
    }
    const show = !!zBackAction() && !document.body.classList.contains("map-full");
    b.hidden = !show; document.body.classList.toggle("z-has-back", show);
  }
  // The first screen draws before this file runs; give it its back button too.
  setTimeout(zBackSync, 0);
  // Tools open as full-screen sheets: give their bar the same round back button (it does what Done does).
  function zPanelBack() {
    const bar = $("#panel .panel-bar"); if (!bar || bar.querySelector(".z-back")) return;
    const done = bar.querySelector("[data-panel-close]"); if (!done) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "z-back z-back-sheet"; b.setAttribute("aria-label", "Back");
    b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;
    b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); done.click(); });
    const slot = bar.querySelector(":scope > span:not(.sheet-grab)");
    if (slot) slot.replaceWith(b); else bar.prepend(b);
  }
  const zOpenPanel0 = openPanel;
  openPanel = function () { const r = zOpenPanel0.apply(this, arguments); zPanelBack(); return r; };
  const zRefreshTool0 = refreshTool;
  refreshTool = function () { const r = zRefreshTool0.apply(this, arguments); zPanelBack(); return r; };
