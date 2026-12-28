  // ===================================================================
  // V11 (owner, 14 December 2026): four roles only (parent, student,
  // teacher, school admin); academics first; a parent with children at
  // two schools; "What to study". See docs/design/V11-OWNER-PROMPT.md.
  // ===================================================================
  const V11_GONE = ["dean", "guide", "driver", "security", "ministry"];
  const v11Acc0 = demoAccounts;
  demoAccounts = function () {
    v11Acc0();
    V11_GONE.forEach((k) => { const b = document.querySelector(`.demo-acc-sheet [data-demo-acc="${k}"]`); const r = b && b.closest(".demo-acc-row"); if (r) r.remove(); });
  };
  const v11Use0 = useDemo;
  useDemo = function (k) {
    if (V11_GONE.includes(k)) return;
    const r = v11Use0(k);
    if (k === "parent") { const t = v11Tia(); if (t && !(S.myKids || []).includes(t.id)) { S.myKids = [...(S.myKids || []), t.id]; render(); } }
    return r;
  };

  // ---------- One parent, two schools ----------
  // Marcia Williams has Shanique and Jaden at Demo High (St. Andrew) and Tia at the
  // invented Demo Westmoreland High. Invented people at invented schools only.
  function v11Tia() {
    let t = S.registry.find((x) => x.id === "w-tia"); if (t) return t;
    const m = S.parents.find((p) => p.phone === "876-555-0101"); if (!m) return null;
    t = { id: "w-tia", no: makeNo(schoolById("DWH"), 90) /* Checkpoint 6: the same ID form as every student */, pin: "", dob: "", schoolId: "DWH", name: "Tia Williams", classId: "DWH:9A", parentId: m.id, path: false, busId: "wbus5", stopId: "s2" };
    S.registry.push(t); return t;
  }
  try { v11Tia(); } catch (_) { /* state not ready */ }

  // ---------- What to study ----------
  const V11_TOPICS = {
    Mathematics: ["Simultaneous equations", "Factorising quadratics", "Word problems with fractions"],
    "English A": ["Finding the main idea", "Tone and the writer's purpose", "Summary writing in 120 words"],
    English: ["Nouns, verbs and adjectives", "Finding the main idea", "Writing a short story plan"],
    "Integrated Science": ["Photosynthesis", "Food chains and webs", "Separating mixtures"],
  };
  function v11Study() {
    if (S.v11Study) return S.v11Study;
    const out = [];
    classes.filter((c) => c.schoolId === "dhs" || c.schoolId === "DWH").forEach((c, i) => {
      const hs = (c.grade || 0) >= 10 || /1[01]/.test(c.name || "");
      [[hs ? "English A" : "English", "2027-01-12"], ["Mathematics", "2027-01-14"], ["Integrated Science", "2027-01-19"]].forEach(([sub, date], j) => {
        let by = ""; try { by = subjTeacher(c.id, sub) || ""; } catch (_) { by = ""; }
        out.push({ id: `st-${c.id}-${j}`, classId: c.id, sub, date, title: `${sub} test`, topics: V11_TOPICS[sub], by: by || "Subject teacher", posted: addDays(todayISO(), -2 - j) });
      });
      if (c.id === "c11b") out.push({ id: "st-c11b-q", classId: c.id, sub: "Mathematics", date: "2026-12-16", title: "Mathematics quiz", topics: ["Angles in polygons", "Area of a trapezium"], by: (() => { try { return subjTeacher(c.id, "Mathematics"); } catch (_) { return "Subject teacher"; } })() || "Subject teacher", posted: addDays(todayISO(), -1) });
    });
    return (S.v11Study = out);
  }
  const v11Done = () => S.v11StudyDone || (S.v11StudyDone = {});
  const v11DaysLeft = (iso) => { const d = daysUntil(iso); return d < 0 ? "Done" : d === 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} days`; };
  function v11StudyCard(it, k, canTick) {
    const done = it.topics.filter((_, i) => v11Done()[`${it.id}|${k.id}|${i}`]).length, d = daysUntil(it.date);
    return `<div class="card pad v11-study"><div class="v11-study-head"><span class="main"><b>${esc(it.title)}</b><span class="sub">${fmtDate(it.date, true)} · ${esc(it.by)}</span></span><span class="pill ${d <= 2 ? "o" : ""}">${v11DaysLeft(it.date)}</span></div>
      <div class="v11-topics">${it.topics.map((t, i) => { const on = !!v11Done()[`${it.id}|${k.id}|${i}`]; return canTick ? `<button type="button" class="v11-topic${on ? " on" : ""}" data-v11-topic="${it.id}|${k.id}|${i}" aria-pressed="${on}"><i>${on ? I.check : ""}</i><span>${esc(t)}</span></button>` : `<div class="v11-topic${on ? " on" : ""}"><i>${on ? I.check : ""}</i><span>${esc(t)}</span></div>`; }).join("")}</div>
      <span class="sub v11-prog">${done} of ${it.topics.length} topics revised</span></div>`;
  }
  function studyHtml() {
    const up = (cid) => v11Study().filter((it) => it.classId === cid && daysUntil(it.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
    if (S.role === "student" || S.role === "parent") {
      const kids = S.role === "parent" ? myKids() : visibleKids().slice(0, 1), stu = S.role === "student";
      return `${toolIntro(I.doc, "What to study", stu ? "Topics your teachers set for each test. Tick each one when you've revised it." : "Topics the teachers set for each test, and how many your child has revised.")}
        ${kids.map((k) => { const list = up(k.classId); return `<section class="group">${kids.length > 1 ? `<div class="group-head"><span class="group-title">${esc(first(k.name))} · ${esc(schoolById(k.schoolId).short || schoolById(k.schoolId).name)}</span></div>` : ""}${list.length ? list.map((it) => v11StudyCard(it, k, stu)).join("") : `<div class="hint">No tests coming up for ${esc(cname(k.classId))}.</div>`}</section>`; }).join("")}`;
    }
    const mine = myTeachClasses(), sub = (meTeacher() || [])[0] || "Mathematics";
    const posted = v11Study().filter((it) => mine.includes(it.classId) && daysUntil(it.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
    return `${toolIntro(I.doc, "What to study", "Tell a class what to revise before a test. Students and parents see it straight away.")}
      <form id="v11-study-form" class="group" novalidate><div class="card list form-card">
        <label class="frow"><span>Class</span><select class="ios" name="cls">${mine.map((id) => `<option value="${id}">${esc(cname(id))}</option>`).join("")}</select></label>
        <label class="frow"><span>Subject</span><input class="ios" name="sub" value="${esc(sub)}" autocomplete="off"></label>
        <label class="frow"><span>Test date</span><input class="ios" name="date" type="date" min="${todayISO()}"></label>
        <label class="frow" style="align-items:flex-start"><span>Topics</span><textarea class="ios" name="topics" rows="4" placeholder="One topic on each line"></textarea></label></div>
        <div class="form-error" id="v11-study-error" role="alert"></div>
        <button class="btn filled big" type="submit" ${mine.length ? "" : "disabled"}>Send to the Class</button></form>
      <section class="group"><div class="group-head"><span class="group-title">Coming up in your classes</span></div>
        ${posted.length ? `<div class="card list">${posted.map((it) => { const ks = S.students.filter((k) => k.classId === it.classId); const n = ks.filter((k) => it.topics.every((_, i) => v11Done()[`${it.id}|${k.id}|${i}`])).length; return `<div class="row"><span class="main"><span class="title">${esc(it.title)} · ${esc(cname(it.classId))}</span><span class="detail">${fmtDate(it.date)} · ${plural(it.topics.length, "topic")} · ${n} of ${ks.length} students revised all</span></span><span class="pill">${v11DaysLeft(it.date)}</span></div>`; }).join("")}</div>` : `<div class="hint">Nothing posted yet.</div>`}</section>`;
  }
  TOOL_TITLES.study = "What to Study";
  const v11Tool0 = toolHtml;
  toolHtml = function () { return S.tool && S.tool.kind === "study" ? studyHtml() : v11Tool0(); };
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-v11-topic]"); if (!b || S.role !== "student") return;
    e.preventDefault(); e.stopPropagation();
    const key = b.dataset.v11Topic; v11Done()[key] = !v11Done()[key]; refreshTool();
  }, true);
  document.addEventListener("submit", (e) => {
    const f = e.target; if (f.id !== "v11-study-form") return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (S.role !== "teacher") return;
    const v = Object.fromEntries(new FormData(f).entries()), topics = String(v.topics || "").split("\n").map((x) => x.trim()).filter(Boolean);
    if (!myTeachClasses().includes(v.cls)) return formError("v11-study-error", "Choose one of your classes.");
    if (!String(v.sub || "").trim()) return formError("v11-study-error", "Type the subject.");
    if (!v.date || v.date < todayISO()) return formError("v11-study-error", "Choose the test date (today or later).");
    if (!topics.length) return formError("v11-study-error", "Type at least one topic, one on each line.");
    if (topics.length > 12) return formError("v11-study-error", "Keep it to 12 topics or fewer.");
    const by = S.auth.teacher || S.meTeacherName || "Subject teacher", sub = String(v.sub).trim().slice(0, 40);
    v11Study().push({ id: "st-" + Date.now(), classId: v.cls, sub, date: v.date, title: `${sub} test`, topics: topics.map((t) => t.slice(0, 80)), by, posted: todayISO() });
    const ks = S.students.filter((k) => k.classId === v.cls); let n = 0;
    ks.forEach((k) => { const p = parentOf(k); if (p) { n++; send(p, `${SCHOOL}: ${first(k.name)} has a ${sub} test on ${fmtDate(v.date, true)}. Topics to revise: ${topics.join(", ")}.`, "Study"); } });
    audit(`Posted what to study for ${sub}, ${cname(v.cls)}, test on ${v.date}`);
    banner({ app: "ScholarHelm JA", title: `Sent to ${cname(v.cls)}`, body: `${plural(ks.length, "student")} and ${plural(n, "parent")} can see the topics now.` });
    refreshTool();
  }, true);

  // ---------- Academics first ----------
  // The SBA screens open from Academics, with a Back button.
  SUB_TABS.teacher = [...(SUB_TABS.teacher || []), "sba"]; SUB_TABS.student = [...(SUB_TABS.student || []), "mysba"];
  const v11GoRow = (t, ic, l, d) => toolRow(t, ic, l, d, "var(--fill)").replace(`data-tool="${t}"`, `data-go="${t}"`);
  const v11Life0 = lifeSection;
  lifeSection = function () {
    let h = v11Life0(); if (!h) return h;
    const drop = (t) => { h = h.replace(new RegExp(`<button class="row tap" data-tool="${t}">[\\s\\S]*?</button>`), ""); };
    ["gate", "warn", "merits"].forEach(drop);
    let rows = "";
    if (S.role === "teacher") { const n = x11WarnKids().list.length; rows = v11GoRow("sba", I.sba || I.doc, "SBA tracker", "Every student, stage by stage") + toolRow("study", I.doc, "What to study", "Topics for the next test", "var(--fill)") + toolRow("warn", I.bell, "Early warning", "Children slipping in attendance or marks", "var(--fill)", n || "") + toolRow("merits", I.check, "Merit points", "Give points for good work", "var(--fill)"); }
    else if (S.role === "student") rows = v11GoRow("mysba", I.sba || I.doc, "My SBAs", "Each stage and when it's due") + toolRow("study", I.doc, "What to study", "Topics for your next tests", "var(--fill)") + toolRow("merits", I.check, "My merit points", "What you were recognised for", "var(--fill)");
    else if (S.role === "parent") rows = v11GoRow("child", I.sba || I.doc, "SBAs and progress", "Each child's SBAs, stage by stage") + toolRow("study", I.doc, "What to study", "Topics for the next tests", "var(--fill)") + toolRow("merits", I.check, "Merit points", "What your children were recognised for", "var(--fill)");
    else if (S.role === "admin") rows = toolRow("merits", I.check, "Merit points", "Totals by class", "var(--fill)");
    return rows ? `<section class="group life-sec"><div class="group-head"><span class="group-title">Academics</span></div><div class="card list tool-rows">${rows}</div></section>${h}` : h;
  };
