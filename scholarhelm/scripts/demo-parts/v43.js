  // ======== V43: Stage 1, Checkpoint 1 of the owner's all-in-one prompt (Thursday 31 December 2026) ========
  // "Fix every broken UI, layout and console bug", the same fixes as the real app:
  //  1. @Helm is a compact frosted pill in the top bar, never floating over the screen;
  //  2. one shared School Calendar / Term State (shTermState) for every Home screen and the Register:
  //     a holiday or the break between terms shows "No school today", never a live class or a register
  //     reminder, and register reminders never use the grade words (Good, Watch, Support);
  //  3. the offline map never gets a viewBox that is not a finite number (shFiniteBox);
  //  4. Admin Home: the greeting and the attendance hero first, the four tools below; the privacy notice
  //     is a compact banner that can be dismissed (remembered per person on this phone or computer);
  //  5. Settings: "Change" stays on the right of a long school name; "Parent of Shanique, Jaden & Tia"
  //     (shAndJoin: commas, then one "&"); the "Demo data – not real" pill is never clipped;
  //  6. Map: the scale bar shows its distance below the school pill; the credits are in a "Map info" pill;
  //  7. Teacher: the register comes before Teaching tools; the Grades subject card is balanced (subject on
  //     the left, a solid grade ring on the right, the A to F strip underneath);
  //  8. the legacy grade colours are the locked ones (in demo-v43-patches.py);
  //  9. staff downloads are off for launch: "Downloads are turned off for launch" instead of a button.

  // ---------- 5. Lists of names: "A", "A & B", "A, B & C" (used by every list that joined with " & ") ----------
  // A reduce step: names.reduce(shAndJoin, "") gives the same as the real app's andList (lib/andList.ts).
  function shAndJoin(acc, cur, i, arr) { return i === 0 ? String(cur) : `${acc}${i === arr.length - 1 ? " & " : ", "}${cur}`; }

  // ---------- 3. A finite view box for the offline map, or the fallback (the whole island) ----------
  function shFiniteBox(box, fallback) {
    const ok = (b) => !!b && [b.x0, b.y0, b.w, b.h].every((n) => typeof n === "number" && Number.isFinite(n)) && b.w > 0 && b.h > 0;
    return ok(box) ? box : (typeof fallback === "function" ? fallback() : fallback);
  }
  window.shFiniteBox = shFiniteBox; // for the checks in app/e2e/s1-cp1-fixes-preview.spec.ts

  // ---------- 2. The one shared School Calendar / Term State ----------
  // Settings › Test controls › "A school day" still shows a school day on a weekday (decision 175).
  function shTermState(iso) {
    iso = iso || todayISO();
    const dow = new Date(iso + "T12:00:00Z").getUTCDay(), weekday = dow >= 1 && dow <= 5;
    const sim = (S.v27sim || {}).day;
    if (sim === "school" && weekday) return { iso, school: true, reason: null, name: null, next: null, why: "", back: "" };
    const no = typeof v27Closed === "function" ? v27Closed(iso) : (weekday ? null : { reason: "weekend" });
    if (!no) return { iso, school: true, reason: null, name: null, next: null, why: "", back: "" };
    let next = null;
    for (let i = 1; i <= 120 && typeof v27Iso === "function"; i++) { const d = v27Iso(iso, i); if (!v27Closed(d)) { next = d; break; } }
    const why = no.reason === "weekend" ? "It's the weekend" : no.reason === "term_break" ? "Between terms" : (no.name || "No school today");
    return { iso, school: false, reason: no.reason, name: no.name || null, next, why, back: next ? `Back on ${fmtDate(next, true)}` : "" };
  }
  window.shTermState = shTermState; // for the checks

  // Test controls (Day only) for students, teachers and admins too, so the holiday and a school day can both be tried.
  const v43Settings0 = views.settings;
  views.settings = function () {
    const h = v43Settings0.apply(this, arguments);
    if (!(S.role === "student" || S.role === "teacher" || S.role === "admin") || !signedIn(S.role) || h.includes('id="v43-test"')) return h;
    const day = (S.v27sim || {}).day || "", opt = (v, label) => `<button type="button" class="chip" data-v27-sim="day:${v}" aria-pressed="${day === v}">${label}</button>`;
    const block = `<section class="group" id="v43-test"><div class="group-head"><span class="group-title">Test controls: the school day on Home</span></div>
      <div class="card pad v27-test"><div class="v27-test-row"><span>Day</span><div role="group" aria-label="Day">${opt("", "Today as it is")}${opt("school", "A school day")}</div></div></div>
      <p class="footnote">For trying this preview only. The real app always follows the school's calendar.</p></section>`;
    const at = h.lastIndexOf('<div class="tab-space">');
    return at < 0 ? h + block : h.slice(0, at) + block + h.slice(at);
  };

  // ---------- 7 and 2. The Register tab: the note on a day with no school, the register before Teaching tools ----------
  const v43Office0 = views.office;
  views.office = (...a) => {
    const h = String(v43Office0(...a));
    if (S.role !== "teacher" || !signedIn("teacher") || S.staffKind || S.tab !== "office") return h;
    const t = document.createElement("template"); t.innerHTML = h;
    const tools = [...t.content.querySelectorAll(".group-title")].find((x) => x.textContent.trim() === "Teaching tools");
    const toolsSec = tools && tools.closest("section.group"), reg = t.content.querySelector("#reg-anchor"), regBlock = reg && reg.closest(".cols");
    if (toolsSec && regBlock && toolsSec.compareDocumentPosition(regBlock) & Node.DOCUMENT_POSITION_FOLLOWING) regBlock.after(toolsSec);
    const ts = shTermState();
    if (!ts.school) {
      const lt = t.content.querySelector(".largetitle");
      const note = `<div class="card pad v43-noschool" role="status" data-no-school=""><b>No school today</b><span>${esc([ts.why, ts.back].filter(Boolean).join(" · "))}</span><span>There is no register to take today.</span></div>`;
      if (lt) lt.insertAdjacentHTML("afterend", note); else t.content.prepend(document.createRange().createContextualFragment(note));
    }
    return t.innerHTML;
  };

  // ---------- 7. Teacher Grades: the subject card, balanced ----------
  const v43Gb0 = gradebookBody;
  gradebookBody = function () {
    const h = v43Gb0.apply(this, arguments);
    const head = /<div class="card pad gb-head">[\s\S]*?<small>class average<\/small><\/div><\/div>/.exec(h);
    const dist = /<div class="gb-dist">[\s\S]*?<\/div>(?=\s*<div class="card list gb-list">)/.exec(h);
    if (!head || !dist) return h;
    const sub = (/<div><b>([\s\S]*?)<\/b><span>([\s\S]*?)<\/span><\/div>/.exec(head[0]) || []), avg = Number((/<b>(\d+)%<\/b>/.exec(head[0]) || [])[1]);
    const grade = (/<span class="grade ([^"]*)">([^<]*)<\/span>/.exec(head[0]) || []);
    if (!sub[1] || !isFinite(avg)) return h;
    const g = typeof v26Grade === "function" ? v26Grade(avg) : { band: "good", word: "", fill: "var(--grade-good)", ink: "var(--grade-good)" };
    const r = 30, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, avg)) / 100);
    // A solid ring in the band's one colour: no gradient (locked rule).
    const ring = `<span class="v43-gb-ring" data-band="${g.band}" role="img" aria-label="Class average ${avg}%, ${esc(g.word)}">
      <svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true"><circle cx="36" cy="36" r="${r}" class="v43-gb-track"/><circle cx="36" cy="36" r="${r}" class="v43-gb-bar" style="stroke:${g.fill}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 36 36)"/></svg>
      <b style="color:${g.ink}">${avg}<small>%</small></b></span>`;
    const card = `<div class="card pad gb-head v43-gb" data-gb-summary="">
      <div class="v43-gb-top"><div class="v43-gb-info"><b class="v43-gb-sub">${sub[1]}</b><span class="v43-gb-who">${sub[2]}</span>
        <span class="v43-gb-avg"><span class="grade ${grade[1] || ""}">${grade[2] || ""}</span><span class="v43-gb-word" style="color:${g.ink}"><i style="background:${g.fill}" aria-hidden="true"></i>${esc(g.word)}</span><small>class average</small></span></div>${ring}</div>
      ${dist[0].replace('class="gb-dist"', 'class="gb-dist v43-gb-dist" aria-label="Grades in this class"')}</div>`;
    // The class picker first, then the one card for that class.
    return h.replace(head[0], "").replace(dist[0], card);
  };

  // ---------- 6. Map info: the credits fold into one small pill (one tap shows them in full) ----------
  const V43_INFO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  const v43Card0 = v33Card;
  v33Card = function () {
    return String(v43Card0.apply(this, arguments)).replace(/<p class="v33-credit"[\s\S]*?<\/p>/, (m) =>
      `<details class="v43-mapinfo" data-map-info=""><summary class="v43-mapinfo-pill">${V43_INFO}<span>Map info</span></summary>${m}</details>`);
  };

  // ---------- 1. @Helm: a compact frosted pill in the top bar ----------
  function v43HelmDock() {
    const b = document.getElementById("v37-fab"), nav = document.querySelector("#navbar .navbar-inner");
    // The parent's Home has its own top pills (school and child) and no top bar: there the button is a
    // round glass icon between the two pills, as in the real app.
    const head = document.querySelector("#view .v27-headrow"), bar = head && head.offsetParent ? head : nav;
    document.body.classList.toggle("v43-helm", !!(b && nav));
    if (!b || !bar) return;
    // A screen with neither (the parent's Progress): a round glass icon at the top right of the page,
    // which scrolls away with the page and never floats over it.
    const top = !head || !head.offsetParent ? !(nav && nav.offsetParent) : false;
    b.classList.toggle("v43-helm-top", top);
    if (top) {
      if (b.parentElement !== document.body) document.body.appendChild(b);
      b.classList.add("v43-helm-pill", "v43-helm-icon");
      if (b.style.bottom) b.style.removeProperty("bottom");
      return;
    }
    if (bar === head) {
      if (b.parentElement !== head) { const kid = head.querySelector(".v27-kid"); head.insertBefore(b, kid || null); }
      b.classList.add("v43-helm-pill", "v43-helm-icon");
      if (b.style.bottom) b.style.removeProperty("bottom");
      return;
    }
    if (b.parentElement !== bar) bar.appendChild(b);
    b.classList.add("v43-helm-pill");
    // With the child switcher in the middle of a phone's bar, the pill keeps only its icon (the name stays in its label).
    const sw = bar.querySelector(".v13-switch");
    b.classList.toggle("v43-helm-icon", !!(sw && sw.offsetParent && innerWidth < 700));
    if (b.style.bottom) b.style.removeProperty("bottom");
  }
  // V47 (decision 363): the one owner of the button's place. It runs once per frame at most, after the
  // page changes or after v37 adds the button (no 250 ms timer, no measuring in the middle of a change).
  let v43Q = 0;
  const v43Later = () => { if (!v43Q) v43Q = requestAnimationFrame(() => { v43Q = 0; v43HelmDock(); }); };
  try { new MutationObserver(v43Later).observe(document.body, { childList: true }); } catch (_) { /* old browser: v37's check still calls it */ }
  const v43Sync0 = v37Sync;
  v37Sync = function () { const r = v43Sync0.apply(this, arguments); v43Later(); return r; };
  v43Later();

  // ---------- 4. Admin Home order, and the compact privacy banner ----------
  const V43_PN = "sc-s1-privacy-dismissed";
  const v43PnGet = () => { try { return JSON.parse(localStorage.getItem(V43_PN) || "{}"); } catch (_) { return {}; } };
  function v43Tidy() {
    const v = $("#view"); if (!v || !S.role || !signedIn(S.role)) return;
    // Admin: greeting and hero first, then the four tools.
    if (S.role === "admin" && S.tab === "admin") {
      const adm = v.querySelector(".v21-adm"), home = v.querySelector(".v13-home"), bSlot = home && home.querySelector(".v13-b"), slot = bSlot && !bSlot.querySelector(":scope > :not(.v43-adm-tools)") ? bSlot : home && home.querySelector(".v13-a");
      if (adm && slot && adm.parentElement !== slot) { slot.appendChild(adm); adm.classList.add("v43-adm-tools"); }
    }
    // The privacy notice: a compact banner with "Read" and a dismiss button.
    const pn = v.querySelector(".v21-notice-card:not(.v43-pn)");
    if (pn) {
      const key = typeof v21Key === "function" ? v21Key() : S.role;
      if (v43PnGet()[key]) { pn.replaceWith(Object.assign(document.createElement("span"), { className: "v21-notice-card v43-pn v43-pn-gone", hidden: true })); }
      else {
        const box = document.createElement("div");
        box.className = "v21-notice-card v43-pn"; box.setAttribute("role", "region"); box.setAttribute("aria-label", "Privacy notice");
        box.innerHTML = `<button type="button" class="v43-pn-read" data-tool="v21privacy"><b>Privacy notice</b><span>How the school uses your information</span></button>
          <button type="button" class="v43-pn-x" data-v43-pn-x="" aria-label="Dismiss the privacy notice"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
        pn.replaceWith(box);
      }
    }
    // 9. Staff downloads are off for launch.
    v43DownloadsOff(document);
  }
  document.addEventListener("click", (e) => {
    const x = e.target.closest && e.target.closest("[data-v43-pn-x]"); if (!x) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const key = typeof v21Key === "function" ? v21Key() : S.role, d = v43PnGet(); d[key] = Date.now();
    try { localStorage.setItem(V43_PN, JSON.stringify(d)); } catch (_) { /* private mode: hidden for this visit */ }
    const box = x.closest(".v43-pn"); if (box) { box.classList.add("v43-pn-gone"); box.hidden = true; }
  }, true);

  // ---------- 9. Staff downloads off (decision 236 and 247: until the attorney has reviewed exports) ----------
  const V43_DL = "[data-board-dl], [data-rep-csv], [data-sa-rec-csv], [data-sec-csv], [data-vis-csv]";
  const V43_DL_NOTE = '<span class="v43-dl-off" role="note" data-downloads-off="">Downloads are turned off for launch</span>';
  function v43DownloadsOff(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll(V43_DL).forEach((b) => {
      const box = b.parentElement;
      if (box && !box.querySelector("[data-downloads-off]")) b.insertAdjacentHTML("beforebegin", V43_DL_NOTE);
      b.remove();
    });
  }
  // Anything that still reaches a staff download is stopped (a button drawn before this layer ran, say).
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(V43_DL); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    banner({ app: "ScholarHelm JA", title: "Downloads are off", body: "Downloads are turned off for launch." });
  }, true);
  downloadCsv = function () { banner({ app: "ScholarHelm JA", title: "Downloads are off", body: "Downloads are turned off for launch." }); };
  let v43Queued = false;
  try { new MutationObserver(() => { if (v43Queued) return; v43Queued = true; requestAnimationFrame(() => { v43Queued = false; v43DownloadsOff(document); }); }).observe(document.body, { childList: true, subtree: true }); } catch (_) { /* render() below still does it */ }

  const v43Render0 = render;
  render = function () { v43Render0(); v43Tidy(); v43HelmDock(); };
