  // ======== V48 (owner, Thursday 31 December 2026): the Board Pack, the Map, the count-up ========
  // The same three changes as the real app (app/src/screens/boardpack/BoardPack.tsx,
  // app/src/screens/bus/LiveMap.tsx, app/src/lib/countUp.ts). Runs after V47.
  // Part 3, the count-up: one shared v48Animate for every number that counts up (the V24 hero
  //   numbers and tiles, the Progress ring and subjects, the Board Pack). 900 ms for a percentage,
  //   600 ms for a small count under 20, never more than 1200 ms; the owner's ease; whole numbers
  //   while counting, then exactly the true value; the ring, the bar and the number move on the same
  //   progress in the same frame; 80 ms between cards; Reduce Motion shows the final number at once.
  // Part 1, the Board Pack: a cover, four key numbers, one numbered glass card per section, a calm
  //   "Downloads are turned off for launch" note and Copy summary. Only numbers the preview has.
  // Part 2, the Map: warm colours with gentle hills, a teardrop pin with the cap, one glass column of
  //   SF Symbol-style buttons, the school as a glass capsule, a glass sheet with three heights (the
  //   school, its details and Directions, My Bus Zone for families). Real pins only, no buses.

  // ---------- Part 3: one count-up ----------
  const V48C = { at: 0, n: 0 };
  const v48Reduce = () => (typeof v24Reduced === "function" ? v24Reduced() : !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches));
  const v48Dec = (v) => (!isFinite(v) || Number.isInteger(v) ? 0 : Math.abs(v * 10 - Math.round(v * 10)) < 1e-9 ? 1 : 2);
  function v48Fmt(v, fmt, final) {
    const n = isFinite(v) ? v : 0;
    if (fmt === "jmd") { const d = final ? 2 : 0; return "J$" + (final ? n : Math.round(n)).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }); }
    const body = (final ? n : Math.round(n)).toFixed(final ? v48Dec(n) : 0);
    return fmt === "percent" ? body + "%" : body;
  }
  function v48Dur(to, from, fmt) {
    const d = Math.abs(to - (from || 0));
    if (fmt === "percent") return 900;
    if (Math.abs(to) < 20 && d < 20) return 600;
    return Math.min(1200, Math.round(900 + 60 * Math.log10(Math.max(1, d / 20))));
  }
  // The 80 ms stagger: counts that start together (within 48 ms) wait 80 ms more each, at most 8 steps.
  function v48Stagger() { const t = performance.now(); if (t - V48C.at > 48) V48C.n = 0; V48C.at = t; return Math.min(8, V48C.n++) * 80; }
  /** Counts from `from` to `to`; onFrame(value, progress) every frame; returns a function that stops it. */
  function v48Animate(o) {
    const to = Number(o.to), from = Number(o.from || 0), fmt = o.format || "int";
    const dur = o.duration != null ? o.duration : v48Dur(to, from, fmt);
    if (v48Reduce() || !dur || from === to || !isFinite(to) || typeof requestAnimationFrame !== "function") { o.onFrame(to, 1); if (o.onDone) o.onDone(); return () => {}; }
    let id = 0, t0 = -1, stopped = false;
    o.onFrame(from, 0);
    const step = (t) => {
      if (stopped) return;
      if (t0 < 0) t0 = t + (o.delay || 0);
      const k = Math.max(0, Math.min(1, (t - t0) / dur));
      if (k >= 1 || v48Reduce()) { o.onFrame(to, 1); if (o.onDone) o.onDone(); return; }
      const p = v24EaseAt(k);
      o.onFrame(Math.round(from + (to - from) * p), p);
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => { stopped = true; cancelAnimationFrame(id); };
  }
  window.__v48 = { animate: v48Animate, fmt: v48Fmt, dur: v48Dur };
  // The V24 count (hero numbers, tiles) now uses the one count-up.
  v24Count = function (el, to, render1) {
    v48Animate({ to, delay: v48Stagger(), onFrame: (v, p) => { if (el.isConnected || p === 1) render1(v); } });
  };
  // A number with a bar and/or a ring that should count once it is 30% in view (IntersectionObserver).
  function v48WhenSeen(el, run) {
    if (!el || el.dataset.v48Seen) return; el.dataset.v48Seen = "1";
    if (v48Reduce() || typeof IntersectionObserver !== "function") return run();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); run(); } }, { threshold: 0.3 });
    io.observe(el);
  }
  // [data-v48-count="value|format"] → counts; a [data-v48-fill] inside the same [data-v48-unit] moves with it.
  function v48CountUnits(root) {
    (root || document).querySelectorAll("[data-v48-unit]:not([data-v48-seen])").forEach((u) => {
      const num = u.querySelector("[data-v48-count]"), fill = u.querySelector("[data-v48-fill]"), ring = u.querySelector("[data-v48-ring]");
      const [v, fmt] = String((num && num.dataset.v48Count) || "").split("|"), to = Number(v);
      if (!num || !isFinite(to)) return;
      const len = ring ? Number(ring.dataset.v48Ring) : 0;
      const paint = (val, p, final) => {
        num.textContent = v48Fmt(val, fmt || "int", final);
        if (fill) fill.style.transform = final ? "" : `translateX(${(-(1 - p) * 100).toFixed(2)}%)`;
        if (ring) { ring.style.strokeDashoffset = final ? "0" : String((len * (1 - p)).toFixed(2)); ring.style.opacity = !final && len * p < 0.5 ? "0" : ""; }
      };
      if (!v48Reduce()) paint(0, 0, false);
      v48WhenSeen(u, () => { const delay = v48Stagger(); v48Animate({ to, format: fmt, delay, onFrame: (val, p) => paint(val, p, p === 1) }); });
    });
  }

  // ---------- Part 3 on Progress: the ring, the number and each subject on one progress ----------
  const v48Render0 = render;
  render = function () {
    // 1 January 2027 (owner: "this says 0"): the value is set during the draw, so read it after; reading it
    // before left the centre number at 0.
    S.v48enter = null;
    const t0 = performance.now();
    v48Render0();
    const enter = S.v48enter; S.v48enter = null;
    const prog = $("#view .v29-prog");
    // Master fix Checkpoint 1: when the phone is busy (the draw took long) the exact value shows straight away.
    if (prog && enter != null) v48Progress(prog, enter, performance.now() - t0 > 120);
    v48CountUnits($("#view"));
  };
  function v48Progress(prog, avg, busy) {
    prog.classList.add("v48-driven");
    const n = prog.querySelector("[data-count]"), arc = prog.querySelectorAll(".v29-arc, .v29-shine");
    const len = arc.length ? parseFloat(arc[0].getAttribute("stroke-dasharray")) || 0 : 0;
    // Master fix Checkpoint 1: one loop from about two thirds of the value (never 0), the last frame is the exact
    // value; busy phone or Reduce Motion: the exact value at once.
    const from = Math.round(avg * 0.65);
    v48Animate({ from, to: avg, format: "percent", duration: busy ? 0 : 450, onFrame: (v, p) => {
      if (n) n.textContent = String(p === 1 ? avg : v);
      const frac = p === 1 ? 1 : (from + (avg - from) * p) / (avg || 1);
      arc.forEach((c) => { c.style.strokeDashoffset = p === 1 ? "" : String((len * (1 - frac)).toFixed(2)); });
    } });
    prog.querySelectorAll(".v29-row").forEach((row, i) => {
      const pct = row.querySelector(".v29-pct"), bar = row.querySelector(".v29-track-bar i"), tn = pct && pct.firstChild;
      if (!tn || tn.nodeType !== 3) return;
      const to = parseFloat(tn.nodeValue); if (!isFinite(to)) return;
      v48Animate({ to, format: "percent", delay: 120 + i * 80, onFrame: (v, p) => {
        tn.nodeValue = p === 1 ? `${to}%` : `${v}%`;
        if (bar) bar.style.transform = p === 1 ? "" : `translateX(${(-(1 - p) * 100).toFixed(2)}%)`;
      } });
    });
  }

  // ---------- Part 1: the Board Pack ----------
  const V48_IC = {
    crest: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10 12 4l9 6"/><path d="M5 10v9M19 10v9M9 10v9M15 10v9M3 21h18"/></svg>',
    att: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4M16 3v4M8.5 13.5l2.5 2.5 5-5"/></svg>',
    grade: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 22 9 12 14 2 9z"/><path d="M6 11.2v4.3c0 1.6 2.7 3 6 3s6-1.4 6-3v-4.3"/></svg>',
    shield: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.6 3 8.6 7 10 4-1.4 7-5.4 7-10V6z"/></svg>',
    staff: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.5 3.5 5.2"/></svg>',
    fees: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M7 15h3"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
  };
  const v48Mean = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);
  function v48Board() {
    const kids = kidsAll(), subs = {};
    kids.forEach((k) => marksOf(k).forEach((m) => { const s = (subs[m.sub] ||= { all: [], cls: {} }); s.all.push(m.term); (s.cls[k.classId] ||= []).push(m.term); }));
    const inc = incidents(), byType = {}; inc.forEach((x) => { byType[x.type] = (byType[x.type] || 0) + 1; });
    const staff = staffList(), away = staffAway().filter((x) => x.ok);
    const roleOf = (name) => { const t = STAFF().find((x) => x[1] === name); if (t) return `${t[0]} teacher`; const sp = Object.values(STAFF_SPECIAL).find((x) => x[1] === name); return sp ? sp[2] : "Staff member"; };
    let charged = 0, paid = 0;
    try { kids.forEach((k) => feeLines(k).forEach((l) => { charged += l.it.cents; paid += l.paid; })); } catch (_) { charged = 0; }
    const subjects = Object.entries(subs).map(([s, v]) => ({ s, avg: v48Mean(v.all), cls: Object.entries(v.cls).map(([c, a]) => ({ c, avg: v48Mean(a) })).sort((a, b) => b.avg - a.avg) })).sort((a, b) => b.avg - a.avg);
    return {
      kids, att: v48Mean(kids.map((k) => attPct(k))), avg: v48Mean(subjects.map((x) => x.avg)), subjects,
      byType: Object.entries(byType).sort((a, b) => b[1] - a[1]), inc: inc.length, susp: (S.susps || []).length,
      path: pathKids(), staff: staff.length, away: away.map((x) => ({ role: roleOf(x.name), why: x.why })), charged, paid,
    };
  }
  const v48Plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  function v48Kpi(icon, label, value, fmt, note) {
    return `<li class="v48-kpi v48-glass" data-v48-unit=""><span class="v48-kpi-ic">${icon}</span><span class="v48-kpi-label">${label}</span>
      <span class="v48-kpi-num"><span class="sr-only">${v48Fmt(value, fmt, true)}</span><span aria-hidden="true" data-v48-count="${value}|${fmt}">${v48Fmt(value, fmt, true)}</span></span>
      <span class="v48-kpi-note">${note || ""}</span></li>`;
  }
  function v48Card(n, id, icon, title, summary, body) {
    return `<section class="v48-card v48-glass" data-v48-section="${id}" aria-labelledby="${id}-h"><header class="v48-card-head"><span class="v48-badge" aria-hidden="true">${n}</span><span class="v48-card-ic">${icon}</span><h3 id="${id}-h">${title}</h3></header>
      <p class="v48-summary">${summary}</p>${body || ""}</section>`;
  }
  function v48Bar(label, pct, kind, extra) {
    const g = v26Grade(pct, kind) || { fill: "var(--ck2-good)", ink: "var(--ck2-good-ink)" };
    return `<div class="v48-bar" data-v48-unit="" data-v48-pct="${pct}"><span class="v48-bar-name">${esc(label)}</span>
      <span class="v48-track" aria-hidden="true"><i data-v48-fill="" style="width:${Math.max(0, Math.min(100, pct))}%;background:${g.fill}"></i>${extra || ""}</span>
      <b class="v48-bar-pct" style="color:${g.ink}"><span class="sr-only">${pct}%</span><span aria-hidden="true" data-v48-count="${pct}|percent">${pct}%</span></b></div>`;
  }
  boardpackHtml = function () {
    const b = v48Board(), cut = v26Cut(), good = cut.grade.good, today = fmtDate(T11(), true), me = whoAmI();
    const below = b.path.filter((x) => x.att < 85).length;
    let n = 0;
    const cards = [];
    // 1. Attendance (always)
    cards.push(v48Card(++n, "v48-att", V48_IC.att, "Attendance",
      b.att == null ? "No attendance has been taken this term yet." : b.att >= 85 ? "Attendance is above the 85% PATH requirement" : "Attendance is below the 85% PATH requirement",
      b.att == null ? "" : `${v48Bar("All students", b.att, "attendance")}<p class="v48-note">${b.kids.length} students on roll. ${below ? `${v48Plural(below, "PATH student is", "PATH students are")} below 85%.` : "Every PATH student is at 85% or above."}</p>`));
    // 2. Academic results (when there are marks)
    if (b.subjects.length) {
      const top = b.subjects[0], low = b.subjects[b.subjects.length - 1];
      cards.push(v48Card(++n, "v48-acad", V48_IC.grade, "Academic results",
        b.subjects.length > 1 ? `${esc(top.s)} is the strongest subject; ${esc(low.s)} needs the most support` : `${esc(top.s)} averages ${top.avg}%`,
        `<p class="v48-guide-key"><i aria-hidden="true"></i>The Good line is at ${good}%</p><ul class="v48-subjects">${b.subjects.map((x) => `<li data-v48-subject="${esc(x.s)}"><details><summary>${v48Bar(x.s, x.avg, "grade", `<span class="v48-guide" style="left:${good}%"></span>`)}<span class="v48-chev">${V48_IC.chev}</span></summary>
          <ul class="v48-classes">${x.cls.map((c) => { const g = v26Grade(c.avg); return `<li><span>${esc(cname(c.c))}</span><b style="color:${g.ink}">${c.avg}%</b></li>`; }).join("")}</ul></details></li>`).join("")}</ul>`));
    }
    // 3. Discipline
    cards.push(v48Card(++n, "v48-disc", V48_IC.shield, "Discipline",
      b.inc ? `${v48Plural(b.inc, "incident", "incidents")} logged in the last 30 days` : "No incidents logged in the last 30 days",
      `<div class="v48-bigstat" data-v48-unit=""><b data-v48-count="${b.susp}|int">${b.susp}</b><span>${b.susp === 1 ? "suspension" : "suspensions"}</span></div>
        ${b.byType.length ? `<ul class="v48-chips">${b.byType.map(([t, c]) => `<li><span class="v48-chip-ic">${V48_IC.shield}</span>${esc(t)}<b>${c}</b></li>`).join("")}</ul>` : ""}`));
    // 4. Staffing
    const inToday = b.staff - b.away.length, R = 34, C = 2 * Math.PI * R, pIn = b.staff ? (inToday / b.staff) * 100 : 0, gs = v26Grade(pIn, "attendance");
    cards.push(v48Card(++n, "v48-staff", V48_IC.staff, "Staffing", `${inToday} of ${b.staff} staff are in today`,
      `<div class="v48-staffrow" data-v48-unit=""><svg class="v48-ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="${R}" class="v48-ring-track"/><circle cx="40" cy="40" r="${R}" class="v48-ring-arc" data-v48-ring="${((C * pIn) / 100).toFixed(2)}" stroke="${gs.fill}" stroke-dasharray="${((C * pIn) / 100).toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 40 40)"/></svg>
        <div class="v48-staffnum"><b><span class="sr-only">${inToday} of ${b.staff} in today</span><span aria-hidden="true" data-v48-count="${inToday}|int">${inToday}</span></b><span aria-hidden="true">of ${b.staff} in today</span></div></div>
        ${b.away.length ? `<p class="v48-subhead">Away today</p><ul class="v48-away">${b.away.map((x) => `<li><span>${esc(x.role)}</span><span>${esc(x.why)}</span></li>`).join("")}</ul>` : ""}`));
    // 5. Fees (when the school charges fees)
    if (b.charged > 0) {
      cards.push(v48Card(++n, "v48-fees", V48_IC.fees, "Fees", `${v48Fmt(b.paid / 100, "jmd", true)} collected of ${v48Fmt(b.charged / 100, "jmd", true)}`,
        `<div class="v48-pairs"><div data-v48-unit=""><span>Collected</span><b data-v48-count="${b.paid / 100}|jmd">${v48Fmt(b.paid / 100, "jmd", true)}</b></div><div data-v48-unit=""><span>Still to pay</span><b data-v48-count="${(b.charged - b.paid) / 100}|jmd">${v48Fmt((b.charged - b.paid) / 100, "jmd", true)}</b></div></div>`));
    }
    return `<div class="v48-bp" id="board-doc" data-v48-bp="">
      <header class="v48-cover" data-v48-cover=""><span class="v48-crest" aria-hidden="true">${V48_IC.crest}</span>
        <h2 class="v48-bp-title">Board Pack</h2><p class="v48-school">${esc(HOME.name)}</p>
        <p class="v48-meta"><span>Board of Management</span><span>Term 1</span><span>Prepared ${today}</span></p><hr class="v48-rule"></header>
      <h3 class="sr-only">Key numbers</h3>
      <ul class="v48-kpis" data-v48-kpis="">
        ${b.att == null ? "" : v48Kpi(V48_IC.att, "Attendance", b.att, "percent", "")}
        ${b.avg == null ? "" : v48Kpi(V48_IC.grade, "Average grade", b.avg, "percent", "")}
        ${v48Kpi(V48_IC.shield, "Incidents", b.inc, "int", "Last 30 days")}
        ${v48Kpi(V48_IC.staff, "Staff present", inToday, "int", `of ${b.staff} today`)}
      </ul>
      <div class="v48-cards">${cards.join("")}</div>
      <footer class="v48-foot v48-glass" data-v48-foot="">${V48_IC.lock}<p>Confidential · Protected under the Data Protection Act, 2020 · Viewed by ${esc(me ? me.name : "the principal")}, ${today}</p></footer>
      <div class="v48-actions"><span class="v48-off" role="note" data-downloads-off="">${V48_IC.lock}Downloads are turned off for launch</span>
        <button type="button" class="v48-copy" data-board-copy="1">${V48_IC.copy}Copy summary</button></div></div>`;
  };
  // The Board Pack's sections rise in as they scroll into view, and its numbers count once seen.
  function v48BpLife(root) {
    const bp = root.querySelector("[data-v48-bp]:not([data-v48-live])"); if (!bp) return;
    bp.dataset.v48Live = "1";
    const cards = bp.querySelectorAll(".v48-card");
    if (v48Reduce() || typeof IntersectionObserver !== "function") cards.forEach((c) => c.setAttribute("data-in", ""));
    else { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.setAttribute("data-in", ""); io.unobserve(e.target); } }), { threshold: 0.12 }); cards.forEach((c) => io.observe(c)); }
    v48CountUnits(bp);
  }
  let v48Q = false;
  try { new MutationObserver(() => { if (v48Q) return; v48Q = true; requestAnimationFrame(() => { v48Q = false; v48BpLife(document); v48Pins(); }); }).observe(document.body, { childList: true, subtree: true }); } catch (_) { /* render() still does it */ }

  // ---------- Part 2: the Map ----------
  // Warm colours (the real app's --lm-* tokens): ivory land, pale sage parks, blue-grey water; Night a warm charcoal.
  Object.assign(V33_COL.light, { sea: "#c9d9e0", green: "#dce6cf", water: "#a8c3cf", shade: "#b3a38a", highlight: "#fffaf0", accent: "#cbbd9f" });
  Object.assign(V33_COL.dark, { sea: "#10161a", land: "#1c1a17", green: "#1c2219", water: "#1a2a31", border: "#463f35", building: "#2a2621", road: "#34302a", roadMajor: "#433d34",
    casing: "#12100d", casingMajor: "#0d0c0a", label: "#c2b9aa", halo: "rgba(20, 18, 15, 0.9)", shade: "#070605", highlight: "#3a342a", accent: "#12100d" });
  const V48_DEM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
  const v48Style0 = v33Style;
  v33Style = function (dark, sc) {
    const st = v48Style0(dark, sc), p = V33_COL[dark ? "dark" : "light"];
    st.sources.dem = { type: "raster-dem", tiles: [V48_DEM], encoding: "terrarium", tileSize: 256, maxzoom: 12 };
    const at = st.layers.findIndex((l) => l.id === "water");
    st.layers.splice(at, 0, { id: "hills", type: "hillshade", source: "dem", maxzoom: 16, paint: { "hillshade-exaggeration": 0.32, "hillshade-shadow-color": p.shade, "hillshade-highlight-color": p.highlight, "hillshade-accent-color": p.accent, "hillshade-illumination-anchor": "viewport" } });
    return st;
  };
  const V48 = { detent: "collapsed", zoneOpen: false, styleOpen: false, three: false, draft: null, zone: null, msg: "" };
  const V48_SYM = (body, fill) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="${fill ? "currentColor" : "none"}" stroke="${fill ? "none" : "currentColor"}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const V48_LOC = V48_SYM('<path d="M20.2 3.4c.5-.2 1 .3.8.8l-6.7 16.2c-.3.7-1.3.6-1.5-.1l-1.6-6.1a1 1 0 0 0-.7-.7l-6.1-1.6c-.7-.2-.8-1.2-.1-1.5z"/>', true);
  const V48_RADIUS = V48_SYM('<circle cx="12" cy="12" r="8.25" stroke-dasharray="2.6 2.4"/><path d="M12 12h8.25"/><circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none"/>');
  const V48_LAYERS = V48_SYM('<path d="M12 3.6 20.6 8 12 12.4 3.4 8z"/><path d="m3.4 12 8.6 4.4 8.6-4.4"/><path d="m3.4 16 8.6 4.4 8.6-4.4"/>');
  const V48_COMPASS = V48_SYM('<circle cx="12" cy="12" r="9"/><path d="M12 5.2 14.6 12H9.4z" fill="currentColor"/><path d="M12 18.8 9.4 12h5.2z"/>');
  const V48_INFO = V48_SYM('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>');
  const V48_CAP = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 4 23 9 12 14 1 9Z"/><path d="M5.5 12.6v3.9c0 2 2.9 3.6 6.5 3.6s6.5-1.6 6.5-3.6v-3.9L12 15.6Z"/><path d="M20.4 9.9h1.2v5.3h.2a.6.6 0 0 1 .6.6v1.7a.6.6 0 0 1-.6.6h-1.6a.6.6 0 0 1-.6-.6v-1.7a.6.6 0 0 1 .6-.6h.2Z"/></svg>';
  const V48_SCHOOL = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10 12 4l9 6M5 10v9M19 10v9M9 10v9M15 10v9M3 21h18"/></svg>';
  const V48_RADII = [500, 1000, 2000, 3000];
  const v48RadiusLabel = (m) => (m >= 1000 ? `${m / 1000} km` : `${m} m`);
  const v48Family = () => S.role === "parent" || S.role === "student";

  v33Html = function (sc) {
    const fam = v48Family(), turned = !!(V33.live && Math.abs(V33.live.getBearing()) > 1);
    return `<div class="map" id="bz-map"></div><div class="v33-live" id="v33-live" aria-hidden="true"></div>
      <div class="v28-top v48-top"><button type="button" class="v28-pill v48-capsule" data-v48="capsule" aria-expanded="${V48.detent !== "collapsed"}">
        <span class="v48-capsule-crest" aria-hidden="true">${V48_SCHOOL}</span><b>${esc(sc.short || sc.name)}</b><span class="v28-tag">${esc(parishName(sc.parish))}</span><span class="sr-only">, open school info</span><span class="v48-capsule-chev" aria-hidden="true">${V48_IC.chev}</span></button></div>
      <div class="v48-ctrls"><div class="v48-col" role="toolbar" aria-orientation="vertical" aria-label="Map controls">
        <button type="button" class="v48-btn" data-v33="recentre" aria-label="Recentre on my school">${V48_LOC}</button>
        ${fam ? `<button type="button" class="v48-btn" data-v48="zone" aria-label="My Bus Zone" aria-pressed="${V48.zoneOpen}">${V48_RADIUS}</button>` : ""}
        <button type="button" class="v48-btn" data-v48="style" aria-label="Map style" aria-expanded="${V48.styleOpen}">${V48_LAYERS}</button>
        <button type="button" class="v48-btn v48-compass" data-v48="north" aria-label="Face north"${turned ? "" : " hidden"}><span>${V48_COMPASS}</span></button></div>
        <div class="v48-stylemenu" role="group" aria-label="Map style"${V48.styleOpen ? "" : " hidden"}><button type="button" data-v48="flat" aria-pressed="${!V48.three}">Flat map</button><button type="button" data-v48="three" aria-pressed="${V48.three}">3D view with buildings</button></div></div>
      <div id="v33-card-wrap">${v33Card(sc)}</div>`;
  };
  v33Card = function (sc) {
    // The Bus tracking note always opens the sheet (whichever click handler ran first).
    if (V33.busOpen && V48.detent === "collapsed") V48.detent = "half";
    const list = S.role === "parent" ? v25Schools() : [], fam = v48Family(), at = v25HasPin(sc) ? `${(+sc.lat).toFixed(6)},${(+sc.lng).toFixed(6)}` : "";
    const credit = `<details class="v43-mapinfo v48-info" data-map-info=""><summary class="v43-mapinfo-pill">${V48_INFO}<span class="sr-only">Map info</span></summary><p class="v33-credit" data-testid="v33-credits">${V33.live ? `${V33_TILE_CREDIT} · Hills: Terrain Tiles (Mapzen, AWS Open Data) · Borders: geoBoundaries (CC BY 4.0)` : `Offline map · ${V25_MAP_CREDIT}`} · ${V25_CREDIT}</p></details>`;
    const chips = `<div class="v48-chiprow"><ul class="v48-chips">${(list.length ? list : [sc]).map((x) => `<li><button type="button" class="v48-chip" ${x.id === sc.id ? 'data-v48="capsule"' : `data-v25-bz-school="${esc(x.id)}"`} aria-pressed="${x.id === sc.id}"><span class="v48-chip-crest" aria-hidden="true">${V48_SCHOOL}</span>${esc(x.short || x.name)}</button></li>`).join("")}
      <li><button type="button" class="v48-chip v48-chip-quiet" data-v33="bus" aria-expanded="${V33.busOpen}">Bus tracking</button></li></ul>${credit}</div>`;
    let body;
    if (V33.busOpen) body = `<section class="v33-card-in" data-testid="v33-bus-empty" aria-label="Bus tracking"><div class="v33-card-head"><h2>Bus tracking</h2><button type="button" class="v33-x" data-v33="close" aria-label="Close">${V33_X}</button></div><p>${V33_EMPTY}</p></section>`;
    else if (fam && V48.zoneOpen) {
      const z = V48.draft || V48.zone, r = z ? z.r : 1000;
      body = `<section class="v33-card-in" data-v48-zone-panel="" aria-labelledby="v48-zone-h"><h2 id="v48-zone-h">My Bus Zone</h2>
        <p>Choose a spot near home and an alert distance. When your school connects live bus tracking, you will get an alert as the bus comes near. Only you can see your zone.</p>
        <p class="v48-small">${V48.zone ? `Your zone is saved: within ${v48RadiusLabel(V48.zone.r)} of your pin.` : "No zone saved yet."} Tap the map at your lane, scheme or road.</p>
        <p class="v48-subhead">Alert distance</p><div class="v48-radii" role="radiogroup" aria-label="Alert distance">${V48_RADII.map((m) => `<button type="button" role="radio" aria-checked="${m === r}" data-v48-r="${m}">${v48RadiusLabel(m)}</button>`).join("")}</div>
        ${V48.msg ? `<p class="v48-small" role="status">${esc(V48.msg)}</p>` : ""}
        <button type="button" class="v48-cta" data-v48="save"${V48.draft ? "" : " disabled"}>Save my zone</button>${V48.zone ? `<button type="button" class="v48-ghost" data-v48="remove">Remove my zone</button>` : ""}</section>`;
    } else body = `<section class="v33-card-in" aria-label="About this school"><h2>${esc(sc.name)}</h2><p>${esc(parishName(sc.parish))}</p>${v25Status(sc)}
        ${at ? `<p class="v48-subhead">Directions</p><div class="v48-dirs"><a href="https://maps.apple.com/?daddr=${at}&amp;dirflg=d" target="_blank" rel="noopener noreferrer" aria-label="Directions to ${esc(sc.name)} in Apple Maps">Apple Maps</a><a href="https://www.google.com/maps/dir/?api=1&amp;destination=${at}" target="_blank" rel="noopener noreferrer" aria-label="Directions to ${esc(sc.name)} in Google Maps">Google Maps</a></div>` : ""}
        <dl class="v48-facts"><div><dt>Address</dt><dd>Not added yet</dd></div><div><dt>Phone</dt><dd>Not added yet</dd></div><div><dt>School hours</dt><dd>Not added yet</dd></div></dl></section>`;
    return `<section class="v33-card v48-sheet" data-detent="${V48.detent}" aria-label="About this map"><div class="v48-grab" data-v48="grab" role="button" tabindex="0" aria-label="Drag to show more or less"><i></i></div>${chips}<div class="v48-body" tabindex="0">${body}</div></section>`;
  };
  const v48Refresh = () => { const sc = v33School(); if (!sc || !BZ.el) return; const w = $("#v33-card-wrap", BZ.el); if (w) w.innerHTML = v33Card(sc); v48SyncCtl(); };
  function v48SyncCtl() {
    if (!BZ.el) return;
    const q = (s) => BZ.el.querySelector(s);
    const cap = q('.v48-capsule'); if (cap) cap.setAttribute("aria-expanded", String(V48.detent !== "collapsed"));
    const z = q('[data-v48="zone"]'); if (z) z.setAttribute("aria-pressed", String(V48.zoneOpen));
    const st = q('[data-v48="style"]'); if (st) st.setAttribute("aria-expanded", String(V48.styleOpen));
    const m = q(".v48-stylemenu"); if (m) { m.hidden = !V48.styleOpen; m.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.v48 === "three") === V48.three))); }
  }
  function v48Detent(d) { V48.detent = d; v48Refresh(); }
  // My Bus Zone on the map, only while it is open: the live map (a GeoJSON circle) or the bundled map (its own zone ring).
  function v48DrawZone() {
    const z = V48.zoneOpen ? V48.draft || V48.zone : null, host = $("#bz-map", BZ.el || document);
    if (BZ.map) {
      if (host) host.classList.toggle("bz-nozone", !z);
      try { BZ.map.setPlacing(!!V48.zoneOpen); } catch (_) { /* older map */ }
      if (z) BZ.map.setZone({ lat: z.lat, lng: z.lng, r: z.r });
    }
    const map = V33.live; if (!map || !map.isStyleLoaded()) return;
    const ring = z ? Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * 2 * Math.PI, dLat = z.r / 111320, dLng = z.r / (111320 * Math.cos((z.lat * Math.PI) / 180)); return [z.lng + dLng * Math.cos(a), z.lat + dLat * Math.sin(a)]; }) : null;
    const data = { type: "FeatureCollection", features: ring ? [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } }] : [] };
    if (!ring) { ["my-zone-edge", "my-zone-fill"].forEach((id) => map.getLayer(id) && map.removeLayer(id)); if (map.getSource("my-zone")) map.removeSource("my-zone"); return; }
    if (map.getSource("my-zone")) map.getSource("my-zone").setData(data);
    else { map.addSource("my-zone", { type: "geojson", data }); map.addLayer({ id: "my-zone-fill", type: "fill", source: "my-zone", paint: { "fill-color": "#0f5c43", "fill-opacity": 0.12 } }); map.addLayer({ id: "my-zone-edge", type: "line", source: "my-zone", paint: { "line-color": "#0f5c43", "line-width": 2, "line-opacity": 0.7 } }); }
  }
  const v48Tap = (ll) => { if (!V48.zoneOpen) return; V48.draft = { lat: ll.lat, lng: ll.lng, r: (V48.draft || V48.zone || { r: 1000 }).r }; V48.msg = ""; v48DrawZone(); v48Refresh(); };
  // The bundled map: a tap drops the pin while My Bus Zone is open; the live map: the same, plus the compass and the scale pill.
  const v48Mount0 = bzMount;
  bzMount = function () {
    v48Mount0.apply(this, arguments);
    if (BZ.map && !BZ.map.__v48) { BZ.map.__v48 = true; BZ.map.onTap = (spot) => v48Tap(spot); }
  };
  const v48Try0 = v33TryLive;
  v33TryLive = async function (sc) {
    await v48Try0(sc);
    const map = V33.live; if (!map || map.__v48) return;
    map.__v48 = true;
    try { map.addControl(new V33.ml.ScaleControl({ maxWidth: 88, unit: "metric" }), "top-left"); } catch (_) { /* no scale */ }
    let timer = 0;
    map.on("movestart", () => { clearTimeout(timer); if (BZ.el) BZ.el.dataset.v48Scale = "on"; });
    map.on("moveend", () => { clearTimeout(timer); timer = setTimeout(() => { if (BZ.el) delete BZ.el.dataset.v48Scale; }, 3000); });
    map.on("rotate", () => { const c = BZ.el && BZ.el.querySelector(".v48-compass"); if (!c) return; const b = map.getBearing(); c.hidden = Math.abs(b) <= 1; const s = c.querySelector("span"); if (s) s.style.transform = `rotate(${-b}deg)`; });
    map.on("click", (e) => v48Tap(e.lngLat));
    map.on("styledata", () => v48DrawZone());
  };
  // The pin: a rounded emerald glass teardrop with the white cap and a slow breathing halo.
  function v48Pins() {
    document.querySelectorAll("#bz .v33-pin:not([data-v48])").forEach((p) => {
      p.dataset.v48 = "1";
      const i = p.querySelector("i"); if (i) { i.innerHTML = `<span class="v48-cap">${V48_CAP}</span>`; i.insertAdjacentHTML("beforebegin", '<span class="v48-halo" aria-hidden="true"></span>'); }
    });
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("#bz [data-v48], #bz [data-v48-r]"); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    try { v26Tap(); } catch (_) { /* no haptics */ }
    const a = t.dataset.v48, map = V33.live;
    if (t.dataset.v48R) { const r = Number(t.dataset.v48R), base = V48.draft || V48.zone; if (base) V48.draft = { ...base, r }; else V48.msg = "Tap the map to drop your pin first."; v48DrawZone(); return v48Refresh(); }
    if (a === "capsule") { V33.busOpen = false; V48.zoneOpen = false; v48DrawZone(); return v48Detent(V48.detent === "collapsed" ? "half" : "collapsed"); }
    if (a === "grab") { const order = ["collapsed", "half", "full"]; return v48Detent(order[(order.indexOf(V48.detent) + 1) % 3]); }
    if (a === "zone") { V33.busOpen = false; V48.zoneOpen = !V48.zoneOpen; V48.msg = ""; V48.draft = null; v48DrawZone(); return v48Detent(V48.zoneOpen ? "full" : "collapsed"); }
    if (a === "style") { V48.styleOpen = !V48.styleOpen; return v48SyncCtl(); }
    if (a === "flat" || a === "three") { V48.three = a === "three"; V48.styleOpen = false; v48SyncCtl(); if (map) { const o = { pitch: V48.three ? 55 : 0, zoom: V48.three ? Math.max(map.getZoom(), 16) : map.getZoom() }; if (reduced) map.jumpTo(o); else map.easeTo({ ...o, duration: 700 }); } return; }
    if (a === "north") { if (map) { if (reduced) map.jumpTo({ bearing: 0 }); else map.easeTo({ bearing: 0, duration: 500 }); } return; }
    if (a === "save") { if (!V48.draft) return; V48.zone = V48.draft; V48.draft = null; V48.msg = "Your zone is saved."; v48DrawZone(); return v48Refresh(); }
    if (a === "remove") { V48.zone = null; V48.draft = null; V48.msg = "Your zone is removed."; v48DrawZone(); return v48Refresh(); }
  }, true);
  // Bus tracking opens the sheet to show its note; the V33 handler draws it.
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest('#bz [data-v33="bus"]'); if (!t) return;
    // (V33's own handler has already turned the note on or off.)
    V48.zoneOpen = false; v48DrawZone();
    if (V33.busOpen && V48.detent === "collapsed") V48.detent = "half";
    v48Refresh();
  }, true);
