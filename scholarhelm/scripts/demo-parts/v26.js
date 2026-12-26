  // ======== V26: Checkpoint 2 of the owner's FINAL LOCKED DESIGN prompt (26 December 2026) ========
  // Apple fonts, the locked tokens and the Liquid Glass dock live in v26.css. This part adds:
  // - ONE grading function, v26Grade(pct, kind): Good (green) / Watch (orange) / Support (red), one
  //   solid colour each, from the school's cut-offs. Marks and attendance have separate cut-offs,
  //   75 and 55 to start, which the school admin changes in School settings.
  // - v26Paint: after every screen draws, every ring and bar takes its colour from v26Grade and
  //   loses any gradient. Lesson-time bars are always green (time is not a grade). Poll answers and
  //   the weekday absence chart are counts, not percentages, and keep one neutral colour.
  // - Registration colours: Present / On time green, Late orange, Absent red.
  // - A light tap (navigator.vibrate(10), where the phone has it) on tab changes and on signing in.
  //   The same v26Tap is ready for "select a bus" and "Notify me" in later checkpoints.
  const V26_DEF = { grade: { good: 75, watch: 55 }, attendance: { good: 75, watch: 55 } };
  const V26_WORD = { good: "Good", watch: "Watch", support: "Support" };
  function v26Cut() {
    const c = (v21School().cut) || {};
    const one = (k) => { const x = c[k] || {}, g = Number(x.good), w = Number(x.watch); return g > w && w >= 0 && g <= 100 ? { good: g, watch: w } : V26_DEF[k]; };
    return { grade: one("grade"), attendance: one("attendance") };
  }
  function v26Grade(pct, kind = "grade") {
    const p = Number(pct); if (!isFinite(p)) return null;
    const c = v26Cut()[kind === "attendance" ? "attendance" : "grade"];
    const band = p >= c.good ? "good" : p >= c.watch ? "watch" : "support";
    return { band, word: V26_WORD[band], fill: `var(--ck2-${band})`, ink: `var(--ck2-${band}-ink)` };
  }
  const V26_REG = { present: "good", on_time: "good", late: "watch", absent: "support" };
  const v26Reg = (k) => { const band = V26_REG[k] || "good"; return { band, fill: `var(--ck2-${band})`, ink: `var(--ck2-${band}-ink)` }; };
  const v26Legend = (kind = "grade") => { const c = v26Cut()[kind]; return `<ul class="v26-legend" aria-label="What the colours mean">${[["good", `Good · ${c.good}%+`], ["watch", `Watch · ${c.watch}–${c.good - 1}%`], ["support", `Support · under ${c.watch}%`]].map(([b, t]) => `<li><i style="background:var(--ck2-${b})" aria-hidden="true"></i>${t}</li>`).join("")}</ul>`; };
  let v26Last = 0;
  function v26Tap() { const n = Date.now(); if (n - v26Last < 40) return; v26Last = n; try { if (typeof navigator.vibrate === "function") navigator.vibrate(10); } catch (_) { /* no vibration on this phone */ } }

  // ---------- Paint every ring and bar from v26Grade ----------
  const v26Num = (s) => { const m = /(-?\d+(?:\.\d+)?)/.exec(String(s || "")); return m ? Number(m[1]) : NaN; };
  function v26Set(el, g, prop) {
    if (!g) return;
    el.style.setProperty(prop, g.fill, "important");
    if (prop === "background") el.style.setProperty("background-image", "none", "important");
    el.dataset.v26band = g.band; el.dataset.v26pct = el.dataset.v26pct || "";
  }
  function v26Word(after, g, cls = "") {
    if (!after || !g || (after.nextElementSibling && after.nextElementSibling.classList.contains("v26-word"))) return;
    after.insertAdjacentHTML("afterend", `<span class="v26-word ${cls}" style="color:${g.ink}"><i style="background:${g.fill}" aria-hidden="true"></i>${g.word}</span>`);
  }
  function v26BarPct(i) { const w = i.style.getPropertyValue("--w") || i.style.width; return v26Num(w); }
  function v26Paint(root) {
    if (!root || !root.querySelectorAll) return;
    // Rings: the filled share of the circle, read the way Stage 3's sweep reads it.
    const ringPct = (c) => {
      const r = Number(c.getAttribute("r")), C = 2 * Math.PI * r; if (!(r > 0)) return NaN;
      const da = String(c.getAttribute("stroke-dasharray") || "").split(/[\s,]+/).map(parseFloat).filter((x) => !isNaN(x)), off = parseFloat(c.getAttribute("stroke-dashoffset")) || 0;
      return (Math.max(0, da.length ? (Math.abs(da[0] - C) < 1 ? C - off : da[0] - off) : C) / C) * 100;
    };
    // Attendance rings on the home screens; completion rings (registers taken, homework done); grade rings.
    root.querySelectorAll(".v13-ring-fg, .ring .bar, .gr-ring-bar").forEach((el) => {
      const p = Math.round(ringPct(el) * 10) / 10; if (!isFinite(p)) return; // the drawn arc is rounded to 0.1 px
      el.dataset.v26pct = p.toFixed(1); v26Set(el, v26Grade(p, el.classList.contains("v13-ring-fg") ? "attendance" : "grade"), "stroke");
    });
    // The hero bar: attendance (or "here today"), and the lesson clock, which is time.
    root.querySelectorAll(".v13-hero-bar i").forEach((el) => {
      const hero = el.closest(".v13-hero"), p = v26BarPct(el); if (!isFinite(p)) return;
      el.dataset.v26pct = String(p);
      if (hero && (hero.classList.contains("lh") || hero.classList.contains("v13-lesson"))) { v26Set(el, v26Grade(100), "background"); el.dataset.v26kind = "time"; return; }
      const g = v26Grade(p, "attendance"); v26Set(el, g, "background"); v26Word(el.parentElement, g);
    });
    // Lesson time: always green.
    root.querySelectorAll(".v13-lbar i, .tday-prog i").forEach((el) => { el.dataset.v26pct = String(v26BarPct(el)); el.dataset.v26kind = "time"; v26Set(el, v26Grade(100), "background"); });
    // Attendance bars (child profile) and the attendance-by-class bars.
    root.querySelectorAll(".pr-bar i, .rrow .rbar i").forEach((el) => { const p = v26BarPct(el); if (!isFinite(p)) return; el.dataset.v26pct = String(p); v26Set(el, v26Grade(p, "attendance"), "background"); });
    // Marks and averages, plan and hand-in progress.
    root.querySelectorAll(".acad-row .bar i, .gr-bar i, .bar-row .bar-track i, .rbar i, .sip-bar i").forEach((el) => {
      if (el.closest(".sa-card") || el.closest(".rrow") || el.dataset.v26band) return;
      const p = v26BarPct(el); if (!isFinite(p)) return; el.dataset.v26pct = String(p); v26Set(el, v26Grade(p), "background");
    });
    // Subject marks: the number in the band's colour, with the word under it.
    root.querySelectorAll(".gr-val:not([data-v26band])").forEach((el) => {
      const b = el.querySelector("b"), p = v26Num(b && b.textContent); if (!b || !isFinite(p)) return;
      const g = v26Grade(p); el.dataset.v26band = g.band; el.dataset.v26pct = String(p); b.style.color = g.ink;
      el.insertAdjacentHTML("beforeend", `<em class="v26-gw" style="color:${g.ink}"><i style="background:${g.fill}" aria-hidden="true"></i>${g.word}</em>`);
      const row = el.closest("[aria-label]"); if (row && !row.getAttribute("aria-label").includes(g.word)) row.setAttribute("aria-label", row.getAttribute("aria-label").replace(/\. Open$/, `, ${g.word}. Open`));
    });
    // Registration chips: Present / On time green, Late orange, Absent red.
    root.querySelectorAll("[data-att]:not([data-v26band]), .att-pill:not([data-v26band])").forEach((el) => {
      const k = String(el.dataset.att || el.textContent || "").trim().toLowerCase().replace(/\s+/g, "_");
      if (V26_REG[k]) { const g = v26Reg(k); el.dataset.v26band = g.band; el.style.setProperty("--v26-reg", g.fill); }
    });
  }
  let v26Queued = false;
  const v26Run = () => { v26Queued = false; v26Paint(document.getElementById("view")); v26Paint(document.getElementById("panel-body")); v26Paint(document.getElementById("panel")); };
  const v26Soon = () => { if (v26Queued) return; v26Queued = true; requestAnimationFrame(v26Run); };
  try { new MutationObserver(v26Soon).observe(document.body, { childList: true, subtree: true }); } catch (_) { /* old browser: render() below still paints */ }
  const v26Render0 = render;
  render = function () { v26Render0(); v26Run(); };

  // ---------- School settings: colour cut-offs for marks and attendance ----------
  function v26CutHtml() {
    const c = v26Cut(), f = (k, t) => `<fieldset class="v26-fs"><legend class="v26-fs-title">${t}</legend>
        <label class="frow"><span>Good from %</span><input class="ios" name="${k}g" value="${c[k].good}" inputmode="decimal" maxlength="5" aria-label="${t}: Good from %"></label>
        <label class="frow"><span>Watch from %</span><input class="ios" name="${k}w" value="${c[k].watch}" inputmode="decimal" maxlength="5" aria-label="${t}: Watch from %"></label>${v26Legend(k)}</fieldset>`;
    return `<section class="group" id="v26-cutoffs"><div class="group-head"><span class="group-title">Colours for marks and attendance</span></div>
      <form id="v26-cut" class="card list form-card"><p class="sub v26-cut-intro">Every ring, bar and mark is one solid colour with a word: green for Good, orange for Watch, red for Support. Choose where Good and Watch start. Anything below Watch is Support. Attendance has its own cut-offs.</p>
        ${f("grade", "Marks and averages")}${f("attendance", "Attendance")}
        <div class="form-error" id="v26-cut-error" role="alert"></div><div class="tool-actions"><button type="button" class="btn gray small" data-v26-cut="reset">Use the Standard Cut-offs</button><button class="btn filled small" type="submit">Save Colours</button></div></form></section>`;
  }
  const v26Tool0 = toolHtml;
  toolHtml = function () {
    const h = v26Tool0.apply(this, arguments);
    if (!(S.tool && S.tool.kind === "v21settings") || h.includes('id="v26-cutoffs"')) return h;
    const at = h.indexOf('<section class="group"><div class="group-head"><span class="group-title">Incident types');
    return at < 0 ? h + v26CutHtml() : h.slice(0, at) + v26CutHtml() + h.slice(at);
  };
  function v26CutErr(g, w, what) {
    const ok = (s) => /^\d{1,3}(\.\d{1,2})?$/.test(String(s).trim()) && Number(s) >= 0 && Number(s) <= 100;
    if (!ok(g) || !ok(w)) return `${what}: each cut-off must be a number from 0 to 100.`;
    if (!(Number(g) > Number(w))) return `${what}: Good must start above Watch.`;
    return "";
  }
  window.addEventListener("submit", (e) => {
    const f = e.target; if (!f || f.id !== "v26-cut") return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries());
    const err = v26CutErr(v.gradeg, v.gradew, "Marks") || v26CutErr(v.attendanceg, v.attendancew, "Attendance");
    if (err) return formError("v26-cut-error", err);
    v21Set({ cut: { grade: { good: Number(v.gradeg), watch: Number(v.gradew) }, attendance: { good: Number(v.attendanceg), watch: Number(v.attendancew) } } });
    audit(`Colour cut-offs changed: marks ${v.gradeg}/${v.gradew}, attendance ${v.attendanceg}/${v.attendancew}`);
    banner({ app: "ScholarHelm JA", title: "Colours saved", body: "Rings, bars and marks now use the new cut-offs." });
    return refreshTool();
  }, true);
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-v26-cut]"); if (!b) return;
    e.preventDefault(); v21Set({ cut: null }); audit("Colour cut-offs back to the standard 75 and 55"); refreshTool();
  });

  // ---------- A light tap on tab changes and on signing in ----------
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("#tabbar .tab"); if (t && t.getAttribute("aria-selected") !== "true") v26Tap();
  }, true);
  const v26Finish0 = finishSignIn;
  finishSignIn = function () { const r = v26Finish0.apply(this, arguments); v26Tap(); return r; };
  window.v26Tap = v26Tap; window.__v26cut = v26Cut;
