  // ---------- Round 8 (owner, 10 December 2026): parish, then school, on ONE screen ----------
  // Once the parish is known, the same screen turns into the school finder:
  // two choices, Primary and High school; tap one and its schools list right
  // there. Used by the student sign-in card, the student sign-up and a parent
  // adding a child. Students who pick a primary school are told their parent
  // uses the app (primary students don't sign in).
  const FS_WANT = { primary: ["primary", "all-age", "early"], high: ["high", "all-age", "unknown"] };
  // Schools the map lists without a type: shown under High school only when the
  // name doesn't say pre-school, institute or similar (not for school children).
  const FS_NOT_SCHOOL = /pre-?school|institute|architecture|training|university|college of/i;
  const fsState = { type: {}, q: {} };
  const fsParish = (ctx) => (ctx === "stu" ? S.reg.parish : ctx === "pk" ? S.pk.parish : S.stuParish || LOC.parish) || null;
  const fsIsStudent = (ctx) => ctx === "stu" || ctx === "card";
  function fsList(ctx) {
    const pc = fsParish(ctx), t = fsState.type[ctx], q = (fsState.q[ctx] || "").trim().toLowerCase();
    if (!pc || !t) return [];
    return SCHOOLS.filter((x) => !x.dupOf && x.parish === pc && FS_WANT[t].includes(x.type || "unknown") && !((x.type || "unknown") === "unknown" && FS_NOT_SCHOOL.test(x.name)) && (!q || x.name.toLowerCase().includes(q)))
      .sort((a, b) => (a.type === t ? 0 : 1) - (b.type === t ? 0 : 1) || a.name.localeCompare(b.name));
  }
  function fsRowAttr(ctx, sc) {
    if (fsIsStudent(ctx) && (sc.type === "primary" || sc.type === "early")) return `data-fs-primary="${ctx}"`;
    if (ctx === "stu") return `data-pick-school="${sc.id}"`;
    if (ctx === "pk") return `data-pk-school="${sc.id}"`;
    return `data-fs-card-school="${sc.id}"`;
  }
  function fsRows(ctx) {
    const list = fsList(ctx), t = fsState.type[ctx];
    if (!list.length) return `<div class="card"><div class="empty">${fsState.q[ctx] ? `No school matches “${esc(fsState.q[ctx])}”.` : `No ${t === "primary" ? "primary" : "high"} schools listed in ${esc(parishName(fsParish(ctx)))} yet.`}</div></div>`;
    return `<div class="card list pick">${list.slice(0, 150).map((sc) => `<button class="row tap" type="button" ${fsRowAttr(ctx, sc)}><span class="main"><span class="title">${esc(sc.name)}</span><span class="detail">${esc(TYPE_LABEL[sc.type] || "School")}${sc.town ? ` · ${esc(sc.town)}` : ""}</span></span><span class="fs-chev" aria-hidden="true">${I.chev}</span></button>`).join("")}</div>`;
  }
  function fsListArea(ctx) {
    const t = fsState.type[ctx];
    if (!t) return `<p class="fs-hint">Tap <b>Primary</b> or <b>High school</b> to see the schools in ${esc(parishName(fsParish(ctx)))}.</p>`;
    return `<input class="search" id="fs-q-${ctx}" type="search" placeholder="Search ${t === "primary" ? "primary" : "high"} schools" value="${esc(fsState.q[ctx] || "")}" autocomplete="off" aria-label="Search schools">
      <div id="fs-rows-${ctx}" class="fs-rows">${fsRows(ctx)}</div>`;
  }
  function fsSeg(ctx) {
    const t = fsState.type[ctx];
    return `<div class="seg lg fs-seg${t ? "" : " fs-none"}" role="radiogroup" aria-label="Type of school" style="--n:2;--i:${t === "high" ? 1 : 0}">
      <span class="seg-thumb" aria-hidden="true"></span>
      ${[["primary", "Primary"], ["high", "High school"]].map(([v, l]) => `<button type="button" role="radio" aria-checked="${t === v}" data-fs-type="${ctx}:${v}">${l}</button>`).join("")}</div>`;
  }
  function fsParishLine(ctx) {
    const pc = fsParish(ctx), gps = LOC.parish === pc && LOC.how === "gps";
    return `<div class="loc-line">${I.locate}<span>${gps ? "From your location: " : "Parish: "}<b>${esc(parishName(pc))}</b></span><button type="button" class="link-btn" data-fs-change="${ctx}">Change</button></div>`;
  }
  function fsSchoolPart(ctx) {
    return `${fsParishLine(ctx)}${fsSeg(ctx)}<div id="fs-list-${ctx}" class="fs-list">${fsListArea(ctx)}</div><div id="fs-note-${ctx}" class="fs-note-slot" aria-live="polite"></div>`;
  }
  const fsParishRowsPk = () => PARISHES.map((pa) => `<button class="row tap" type="button" data-pk-parish="${pa.code}"><span class="lbl"><span class="parish-badge" style="background:${parishColor(pa.code)}">${pa.code}</span><span class="main"><span class="title">${esc(pa.name)}</span><span class="detail">${pa.towns.slice(0, 3).map(esc).join(", ")}</span></span></span></button>`).join("");
  function fsInner(ctx) {
    const pc = fsParish(ctx);
    if (ctx === "stu") return pc
      ? `<div class="largetitle">${steps(2)}<h1>Which school do you attend?</h1><p>Schools in ${esc(parishName(pc))}.</p></div>${fsSchoolPart(ctx)}${REAL_SCHOOLS ? `<p class="footnote">School list and locations © OpenStreetMap contributors.</p>` : ""}`
      : `<div class="largetitle">${steps(1)}<h1>Which parish are you in?</h1><p>Choose once and we'll remember it. Your schools open right here.</p></div>
        ${locAsk("stu")}
        <input class="search" id="parish-search" type="search" placeholder="Search parishes" value="${esc(S.stu.pq)}" autocomplete="off" aria-label="Search parishes">
        <div class="card list pick" id="parish-list">${parishRows()}</div>`;
    if (ctx === "pk") return pc
      ? `<div class="largetitle">${steps(2)}<h1>Which school does your child go to?</h1><p>Schools in ${esc(parishName(pc))}.</p></div>${fsSchoolPart(ctx)}`
      : `<div class="largetitle">${steps(1)}<h1>Which parish is the school in?</h1><p>Choose once and we'll remember it. The schools open right here.</p></div>
        ${locAsk("pk")}<div class="card list pick">${fsParishRowsPk()}</div>`;
    return `<b class="sa-q">Which school do you go to?</b>
      ${pc ? fsSchoolPart(ctx) : `<button type="button" class="btn tinted" data-stu-locate="1">${I.locate}Find My Parish</button><select class="ios" id="stu-parish"><option value="">Or choose your parish…</option>${PARISHES.map((x) => `<option value="${x.code}">${esc(x.name)}</option>`).join("")}</select>`}
      <span class="sub" style="font-size:13px">Demo: St. Andrew → Demo High School, or Westmoreland → Manning's High.</span>`;
  }
  // Swap the screen's contents in place, with a soft fade-up (no page change).
  function fsSwap(ctx, part) {
    const id = part === "list" ? `fs-list-${ctx}` : `fs-wrap-${ctx}`, w = document.getElementById(id);
    if (!w) return render();
    w.innerHTML = part === "list" ? fsListArea(ctx) : fsInner(ctx);
    w.classList.remove("fs-in"); void w.offsetWidth; w.classList.add("fs-in");
  }
  function fsPrimaryNote(ctx) {
    const n = document.getElementById(`fs-note-${ctx}`); if (!n) return;
    n.innerHTML = `<div class="card pad fs-note"><b>Primary school students don't sign in.</b><span>Your parent or guardian uses the app to see how you're doing.</span><button type="button" class="btn tinted small" data-fs-parent="1">I'm a parent or guardian</button></div>`;
    n.classList.remove("fs-in"); void n.offsetWidth; n.classList.add("fs-in");
    n.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }

  const fsParishView0 = parishView, fsAddKid0 = addKidView, fsCard0 = stuSchoolPick;
  parishView = function () { return `${backBtn("Students", "list")}<div id="fs-wrap-stu" class="fs-wrap">${fsInner("stu")}</div>`; };
  schoolView = parishView;
  addKidView = function () {
    if (S.pk.step !== "parish" && S.pk.step !== "school") return fsAddKid0();
    return `<div class="thread-head"><button class="back" data-pk="cancel">${I.chev}${esc(myKids().length ? "My Children" : "Back")}</button></div><div id="fs-wrap-pk" class="fs-wrap">${fsInner("pk")}</div>`;
  };
  stuSchoolPick = function () {
    let sc = S.stuSchool; if (!sc) { try { sc = S.stuSchool = localStorage.getItem("sc-stuschool") || null; } catch (_) { /* optional */ } }
    if (sc && schoolById(sc)) return fsCard0();
    return `<div class="card pad stu-school fs-wrap" id="fs-wrap-card">${fsInner("card")}</div>`;
  };
  void fsParishView0;

  // Taps on this screen are handled here, before the app's own handlers, so
  // the screen changes in place instead of opening a new page.
  window.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-pick-parish],[data-pk-parish],[data-fs-change],[data-fs-type],[data-fs-card-school],[data-fs-primary],[data-fs-parent]");
    if (!el) return;
    const d = el.dataset, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (d.pickParish && document.getElementById("fs-wrap-stu")) {
      stop(); setParish(d.pickParish);
      if (S.reg.parish !== d.pickParish) { S.reg.schoolId = null; fsState.q.stu = ""; }
      S.reg.parish = d.pickParish; S.stu.view = "school"; fsSwap("stu"); window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); return;
    }
    if (d.pkParish && document.getElementById("fs-wrap-pk")) {
      stop(); setParish(d.pkParish); S.pk.parish = d.pkParish; S.pk.step = "school"; S.pk.q = ""; fsState.q.pk = "";
      fsSwap("pk"); window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); return;
    }
    if (d.fsChange) {
      stop(); const c = d.fsChange; fsState.type[c] = ""; fsState.q[c] = "";
      if (c === "stu") { S.reg.parish = null; S.reg.schoolId = null; S.stu.view = "parish"; }
      else if (c === "pk") { S.pk.parish = null; S.pk.step = "parish"; }
      else { S.stuParish = null; LOC = {}; saveLoc(); }
      fsSwap(c); return;
    }
    if (d.fsType) {
      stop(); const [c, v] = d.fsType.split(":"); fsState.type[c] = v; fsState.q[c] = "";
      const seg = el.closest(".fs-seg");
      if (seg) { seg.classList.remove("fs-none"); seg.style.setProperty("--i", v === "high" ? 1 : 0); seg.querySelectorAll("[data-fs-type]").forEach((b) => b.setAttribute("aria-checked", String(b === el))); }
      const note = document.getElementById(`fs-note-${c}`); if (note) note.innerHTML = "";
      fsSwap(c, "list"); return;
    }
    if (d.fsCardSchool) {
      stop(); S.stuSchool = d.fsCardSchool; try { localStorage.setItem("sc-stuschool", d.fsCardSchool); } catch (_) { /* optional */ }
      if (S.act) S.act.school = d.fsCardSchool; return render();
    }
    if (d.fsPrimary) { stop(); return fsPrimaryNote(d.fsPrimary); }
    if (d.fsParent) { stop(); return enterRole("parent"); }
  }, true);
  window.addEventListener("input", (e) => {
    const id = e.target && e.target.id; if (!id || !id.startsWith("fs-q-")) return;
    const c = id.slice(5); fsState.q[c] = e.target.value;
    const r = document.getElementById(`fs-rows-${c}`); if (r) r.innerHTML = fsRows(c);
  }, true);

  // Owner (10 Dec): once you've picked your parish and school, the app is about THAT
  // school. The Demo accounts sheet signs you in at the school you picked: Demo High and
  // Manning's High have their own demo families; for any other school, an invented
  // student (and parent) at that school is made on this device, on that school's bus if
  // it has one. Everything after that — home, bus, the name in the corner — is that school.
  const FS_OWN = { dhs: ["parent", "student"], "WML-5": ["parent2", "student2"] };
  const fsPicked = () => { const sid = S.stuSchool; const sc = sid && schoolById(sid); return sc && sc.id === sid && sc.type !== "primary" ? sc : null; };
  function fsDemoKid(sc) {
    const tag = "fsdemo-" + sc.id;
    let st = everyone().find((x) => x.fsDemo === tag); if (st) return st;
    let parent = S.parents.find((x) => x.phone === "876-555-0188");
    if (!parent) { parent = { id: "p-fsdemo", name: "Mrs. Andrea Campbell", phone: "876-555-0188", channel: "text", radius: 1000, zone: null, notify: { text: true, push: true, sound: true } }; S.parents.push(parent); }
    const grade = gradesFor(sc).includes(9) ? 9 : gradesFor(sc)[0], cls = getClass(classesFor(sc.id, grade)[0].id);
    const b = buses.find((x) => x.schoolId === sc.id);
    S.seq[sc.id] = S.seq[sc.id] || 1;
    st = { id: "st-" + tag, fsDemo: tag, no: makeNo(sc, S.seq[sc.id]++), pin: "1357", active: true, dob: "2012-05-14", schoolId: sc.id, name: "Jordan Campbell", classId: cls.id, parentId: parent.id, path: false, busId: b ? b.id : null, stopId: b ? b.stops[0].id : null };
    S.registry.push(st);
    return st;
  }
  const fsDemoAccounts0 = demoAccounts;
  demoAccounts = function () {
    fsDemoAccounts0();
    const sc = fsPicked(), list = document.querySelector(".demo-acc-sheet .demo-acc-list"); if (!sc || !list) return;
    const rowOf = (k) => { const b = list.querySelector(`[data-demo-acc="${k}"]`); return b && b.closest(".demo-acc-row"); };
    const mine = FS_OWN[sc.id] || ["parent", "student"], others = ["parent", "student", "parent2", "student2"].filter((k) => !mine.includes(k));
    others.forEach((k) => { const r = rowOf(k); if (r) r.remove(); }); // another school's families aren't offered
    [...mine].reverse().forEach((k) => {
      const r = rowOf(k); if (!r) return; list.prepend(r);
      const t = r.querySelector(".title"); if (t) t.innerHTML = `${k.startsWith("parent") ? "Parent" : "Student"} <span class="pill b fs-mine">${esc(sc.short || sc.name)}</span>`;
      if (!FS_OWN[sc.id]) { const d = r.querySelectorAll(".detail"); if (d[0]) d[0].textContent = k === "parent" ? `Mrs. Andrea Campbell, parent of Jordan at ${sc.name}` : `Jordan Campbell, ${sc.name}`; if (d[1]) d[1].textContent = `Invented for this demo. ${buses.some((x) => x.schoolId === sc.id) ? "On the school's bus." : "This school has no bus tracking yet."}`; }
    });
    const sub = document.querySelector(".demo-acc-sheet .sub"); if (sub && !document.querySelector(".fs-acc-note")) sub.insertAdjacentHTML("afterend", `<span class="sub fs-acc-note">Showing accounts for <b>${esc(sc.name)}</b> (${esc(parishName(sc.parish))}), the school you picked.</span>`);
  };
  const fsUseDemo0 = useDemo;
  useDemo = function (k) {
    const sc = fsPicked();
    if (sc && !FS_OWN[sc.id] && (k === "parent" || k === "student")) {
      const st = fsDemoKid(sc); closeSheet();
      S.authCode = null; S.authEmail = null; S.tfaCtx = null; S.onboard = null;
      if (k === "student") { if (S.role !== "student") enterRole("student", true); return finishSignIn("student", st); }
      if (S.role !== "parent") enterRole("parent", true); return finishSignIn("parent", S.parents.find((x) => x.id === st.parentId));
    }
    return fsUseDemo0(k);
  };

  // The top corner names YOUR school (a Manning's High student saw "Demo High School").
  const fsRender0 = render;
  render = function () {
    fsRender0();
    const ns = $(".nav-school"); if (!ns || !signedIn(S.role)) return;
    let sid = null;
    if (S.role === "student") { const me = findStudent(S.me) || findStudent(S.stu.signedIn); sid = me && me.schoolId; }
    else if (S.role === "parent") { const ks = myKids(), k = ks.find((x) => x.id === S.curKid) || ks[0]; sid = k && k.schoolId; }
    const sc = sid && schoolById(sid); if (sc && ns.textContent !== sc.name) ns.textContent = sc.name;
  };
