  // ======== V52 (Friday 1 January 2027): the owner's decisions on the ID card and School setup ========
  // The same changes as the real app (supabase/migrations/20270101001500_id_code_school_setup.sql), simulated
  // with invented data kept on this phone only:
  //  1. Card corners stay at 24 px.
  //  2. The student's ID card never shows the parent-linking QR. It shows a school-only ID code
  //     (ID-XXXX-XXXX-XXXX) as a QR, for attendance, the library, the canteen and the gate. It can never link a
  //     parent, and the admin can reissue it if the card is lost. The parent code stays on Me and on the
  //     printed linking slip.
  //  3. Uniform, booklist and PEP/CSEC/CAPE topics keep the "[Owner to fill in: ...]" placeholders; the school
  //     admin adds, edits and removes all of them in School setup.
  //  4. A parent sees each child's ID card (initials, name, grade, class, school) with no QR or code, and can
  //     report it lost (a confirm step, then a receipt); the office sees it in School setup, Lost cards.
  // Every name and value a person types is shown through esc().
  const V52S = V50S;
  const V52_PLACE = {
    uniform: "[Owner to fill in: the school's own uniform list]",
    booklist: "[Owner to fill in: the school's booklist]",
    topics: "[Owner to fill in: the official PEP, CSEC and CAPE syllabus topics for each subject]",
  };
  const v52Ver = (k) => (V52S.get("sc-v52-idv", {})[k.id] || 1);
  function v52Code(k) {
    let h = v31Hash("school-id:" + k.id + ":" + v52Ver(k)), out = "";
    for (let i = 0; i < 12; i++) { out += V31_ALPHA[h & 31]; h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; if (h === 0) h = v31Hash(out); }
    return `ID-${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8)}`;
  }
  const v52Lost = () => V52S.get("sc-v52-lost", []);
  const v52Open = (kidId) => v52Lost().find((r) => r.kidId === kidId && r.status === "open");
  const v52When = (ms) => `${fmtDate(jmISO(ms), true)} at ${fmtTime(new Date(ms))}`;
  const v52Shield = v50Ic("check", 16);

  // ---------- The card (student: school ID QR; family: no code at all) ----------
  function v52CardHtml(k, family) {
    const sch = schoolById(k.schoolId) || HOME, g = v50GradeOf(k), code = v52Code(k);
    const facts = family
      ? `<div><dt>Grade</dt><dd>${g || "-"}</dd></div><div><dt>Class</dt><dd>${esc(cname(k.classId))}</dd></div>`
      : `<div><dt>Grade</dt><dd>${g || "-"}</dd></div><div><dt>Class</dt><dd>${esc(cname(k.classId))}</dd></div><div><dt>ID</dt><dd data-id-number="">${esc(k.no || "-")}</dd></div>`;
    const foot = family
      ? `<p class="v52-nocode" data-no-code="">${v52Shield}<span>No code is shown here. The school ID code is only on your child's own card.</span></p>`
      : `<div class="v50-id-qr" data-school-id=""><span class="v50-id-kind v52-qr-kind">School ID</span><div class="v31-qr" role="img" aria-label="School ID QR code ${esc(code)}" data-school-id-qr="${esc(code)}">${v31Qr(code)}</div><p class="v50-id-code" data-id-code="">${esc(code)}</p><p class="v52-uses">For attendance, the library, the canteen and the gate. <span data-id-version="">Card ${v52Ver(k)}</span></p></div>`;
    return `<div class="v50-id${family ? " v52-family" : ""}" data-id-card="" ${family ? `data-family-card="${esc(first(k.name))}"` : ""} role="group" aria-label="${family ? `ID card for ${esc(k.name)}, no code shown` : `Student ID card for ${esc(k.name)}`}">
        <div class="v50-id-head"><span class="v50-id-crest" data-crest="">${V27_CAP}</span><span><b class="v50-id-school">${esc(sch.name || "")}</b><span class="v50-id-kind">Student ID</span></span></div>
        <div class="v50-id-body"><span class="v50-id-av v26-avatar-gold" aria-hidden="true">${esc(v27Initials(k.name))}</span>
          <div class="v50-id-main"><p class="v50-id-name" data-id-name="">${esc(k.name)}</p><dl class="v50-id-facts${family ? " v52-facts-2" : ""}">${facts}</dl></div></div>
        ${foot}
      </div>`;
  }
  function v52LostHtml(k) {
    const st = S.v52Lost && S.v52Lost.kidId === k.id ? S.v52Lost : null, open = v52Open(k.id), name = first(k.name);
    if (st && st.step === "receipt") {
      return `<div class="v52-receipt" role="status" data-lost-receipt=""><b>Reported</b><span>${st.already ? `This card was already reported lost on ${esc(fmtDate(jmISO(st.at), true))}. The office has it.` : `The office was told on ${esc(v52When(st.at))}. They will reissue ${esc(name)}'s school ID code.`}</span></div>`;
    }
    if (st && st.step === "confirm") {
      return `<section class="v52-confirm" role="group" aria-labelledby="v52-lost-t" data-lost-confirm=""><h3 id="v52-lost-t">Report ${esc(name)}'s card lost?</h3>
        <p>The school office gets an alert now. They will give ${esc(name)} a new school ID code, and the old card will stop working.</p>
        <label class="frow v52-frow"><span>Where was it lost? (optional)</span><input class="ios" id="v52-lost-note" maxlength="300" autocomplete="off"></label>
        <div class="v52-actions"><button type="button" class="btn filled small" data-v52-lost-yes="${k.id}">Report lost</button><button type="button" class="btn gray small" data-v52-lost-no="">Cancel</button></div></section>`;
    }
    if (open) return `<p class="v52-lost-on" data-lost-reported="">Reported lost on ${esc(fmtDate(jmISO(open.at), true))}. The office has been told.</p>`;
    return `<button type="button" class="btn gray v52-lost-btn" data-v52-lost="${k.id}" data-report-lost="">Report card lost</button>`;
  }
  function v52IdHtml() {
    if (S.role === "student") {
      const k = findStudent(S.me); if (!k) return `<div class="card"><div class="empty">No student record found.</div></div>`;
      return `${v52CardHtml(k, false)}
        <p class="footnote">This code is for school check-in only. It cannot link a parent. Your parent code is on Me.</p>
        ${v52LostHtml(k)}
        ${v50How("", "<p>Staff scan this QR, or type the code, when you sign in at the gate, borrow a book or buy lunch.</p><p>Lost your phone or a printed card? Report it lost. The office gives you a new code and the old one stops working.</p><p>The card shows your initials, not a photo.</p>")}`;
    }
    const kids = myKids(), k = kids.find((x) => x.id === S.v52Kid) || kids[0];
    if (!k) return `<div class="card"><div class="empty">No children linked yet.</div></div>`;
    return `${toolIntro(v50Ic("id", 22), "Student ID card", "Your child's school ID card.")}
      ${kids.length > 1 ? `<div class="chips" role="group" aria-label="Choose a child">${kids.map((x) => `<button type="button" class="chip" data-v52-kid="${x.id}" aria-pressed="${x.id === k.id}">${esc(first(x.name))}</button>`).join("")}</div>` : ""}
      ${v52CardHtml(k, true)}
      ${v52LostHtml(k)}
      ${v50How("", "<p>The card shows your child's name, grade, class and school. The check-in code stays on your child's own phone, so it cannot be copied from yours.</p><p>If the card is lost, report it here. The school office gets an alert, gives your child a new code, and the old card stops working.</p><p>The app has no student photos, so the card shows initials.</p>")}`;
  }

  // ---------- Uniform and booklist: edits and removals by the admin (the family lists follow) ----------
  const v52Items0 = v50Items;
  v50Items = function (grade) {
    const ed = V52S.get("sc-v52-sup-edit", {}), del = V52S.get("sc-v52-sup-del", []);
    return v52Items0(grade).filter((i) => !del.includes(i.id)).map((i) => (ed[i.id] ? { ...i, ...ed[i.id] } : i));
  };

  // ---------- Exam topics: one list kept by the admin; the family checklist reads it ----------
  function v52Topics() {
    let list = V52S.get("sc-v52-topics", null);
    if (!list) {
      list = [];
      Object.entries(V50_TOPICS).forEach(([exam, subs]) => subs.forEach(([s, ts]) => ts.forEach((t) => list.push({ key: v50Key(exam, s, t), exam, subject: s, topic: t, sample: true }))));
    }
    return list;
  }
  const v52Subjects = (exam) => {
    const out = [];
    v52Topics().filter((x) => x.exam === exam).forEach((x) => { let s = out.find((y) => y.name === x.subject); if (!s) out.push(s = { name: x.subject, topics: [] }); s.topics.push(x); });
    return out;
  };
  function v52RevHtml() {
    const kids = S.role === "student" ? [findStudent(S.me)].filter(Boolean) : myKids();
    const k = kids.find((x) => x.id === S.v50RevKid) || kids[0]; if (!k) return `<div class="card"><div class="empty">No children linked yet.</div></div>`;
    const exam = v50Exam(v50GradeOf(k)); if (!exam) return `<div class="card"><div class="empty">${esc(first(k.name))} is not in a class yet.</div></div>`;
    const done = (V50S.get("sc-v50-rev", {})[k.id]) || [], subs = v52Subjects(exam), all = subs.flatMap((s) => s.topics.map((t) => t.key));
    const sample = v52Topics().some((x) => x.exam === exam && x.sample);
    return `${toolIntro(v50Ic("list", 22), "Revision checklist", "Tick each topic once it is revised.")}
      ${kids.length > 1 ? `<div class="chips" role="group" aria-label="Choose a child">${kids.map((x) => `<button type="button" class="chip" data-v50-rev-kid="${x.id}" aria-pressed="${x.id === k.id}">${esc(first(x.name))}</button>`).join("")}</div>` : ""}
      ${subs.length ? `<p class="v50-stats"><span class="v50-stat" data-stat-pill="revision-exam"><span class="v50-stat-label">Exam:</span><span class="v50-stat-val">${exam}</span></span><span class="v50-stat"><span class="v50-stat-label">Revised:</span><span class="v50-stat-val">${all.filter((x) => done.includes(x)).length} of ${all.length}</span></span></p>` : ""}
      ${sample || !subs.length ? `<p class="footnote" data-sample-note="">${subs.length ? "Sample topics for now. " : `No ${exam} topics yet. `}${V52_PLACE.topics}</p>` : ""}
      ${subs.map((s) => { const keys = s.topics.map((t) => t.key); return `<section class="group">${v50Head(esc(s.name), `<span class="v50-count">${keys.filter((x) => done.includes(x)).length}/${keys.length}</span>`)}<div class="card list">${s.topics.map((t) => `<label class="row v50-row v50-check" data-topic="${esc(t.key)}"><span class="main"><span class="title">${esc(t.topic)}</span></span><input type="checkbox" class="v50-box" data-v50-rev="${esc(t.key)}" data-kid="${k.id}" ${done.includes(t.key) ? "checked" : ""}></label>`).join("")}</div></section>`; }).join("")}
      ${v50How("", "<p>The exam follows the grade: PEP up to Grade 6, CSEC from Grade 7 to 11, CAPE in Grades 12 and 13.</p><p>The school keeps the topics. Ticks are saved for each child on this phone. Only your family sees them.</p>")}`;
  }

  // ---------- School setup (admin) ----------
  const V52_SECS = [["uniform", "Uniform"], ["booklist", "Booklist"], ["topics", "Exam topics"], ["lost", "Lost cards"]];
  const v52Seg = (attr, label, opts, val) => `<div class="v52-seg" role="radiogroup" aria-label="${label}">${opts.map(([v, l]) => `<button type="button" role="radio" class="v52-seg-opt" ${attr}="${v}" aria-checked="${v === val}">${l}</button>`).join("")}</div>`;
  function v52SupplyHtml(sec) {
    const g = S.v52Grade || 7, kinds = sec === "uniform" ? ["uniform"] : ["book", "stationery"];
    const items = v50Items(g).filter((i) => kinds.includes(i.kind)), place = V52_PLACE[sec];
    const sample = items.some((i) => /Sample/.test(i.detail || ""));
    const row = (it) => S.v52Edit === it.id
      ? `<form class="row v50-row v52-edit" id="v52-edit-form" data-id="${esc(it.id)}"><span class="main"><label class="frow v52-frow"><span>Item name</span><input class="ios" name="item" maxlength="120" value="${esc(it.item)}" autocomplete="off"></label><label class="frow v52-frow"><span>Detail</span><input class="ios" name="detail" maxlength="200" value="${esc(it.detail || "")}" autocomplete="off"></label><span class="v52-actions"><button class="btn filled small" type="submit">Save</button><button class="btn gray small" type="button" data-v52-edit-no="">Cancel</button></span></span></form>`
      : `<div class="row v50-row" data-admin-supply="${esc(it.item)}">${v50Badge(V50_KIND[it.kind][1])}<span class="main"><span class="title">${esc(it.item)}</span><span class="detail">${V50_KIND[it.kind][0]}${it.detail ? " · " + esc(it.detail) : ""}</span></span><button type="button" class="v52-text-btn" data-v52-edit="${esc(it.id)}" aria-label="Edit ${esc(it.item)}">Edit</button><button type="button" class="v50-icon-btn" data-v52-del="${esc(it.id)}" aria-label="Remove ${esc(it.item)}">${v50Ic("trash")}</button></div>`;
    return `<label class="field"><span class="field-label">Grade</span><select class="ios" data-v52-grade="">${Array.from({ length: 13 }, (_, i) => i + 1).map((n) => `<option value="${n}" ${n === g ? "selected" : ""}>Grade ${n}</option>`).join("")}</select></label>
      <section class="group">${v50Head(`Grade ${g} list`, `<span class="v50-count">${items.length}</span>`)}<div class="card list">${items.length ? items.map(row).join("") : `<div class="empty">The school has not added a list for Grade ${g} yet.<br><span data-owner-placeholder="">${place}</span></div>`}</div></section>
      ${items.length && sample ? `<p class="footnote" data-owner-placeholder="">Some items are samples. Replace them with the school's own. ${place}</p>` : ""}
      <section class="group">${v50Head("Add an item")}<form id="v52-add-form" class="card list form-card" data-kinds="${kinds.join(" ")}">
        ${kinds.length > 1 ? `<label class="frow"><span>Kind</span><select class="ios" name="kind"><option value="book">Books</option><option value="stationery">Stationery</option></select></label>` : ""}
        <label class="frow"><span>Item</span><input class="ios" name="item" maxlength="120" autocomplete="off"></label><label class="frow"><span>Detail</span><input class="ios" name="detail" maxlength="200" placeholder="Optional" autocomplete="off"></label>
        <div class="form-error" id="v52-add-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Add to the List</button></form></section>`;
  }
  function v52TopicsHtml() {
    const exam = S.v52Exam || "CSEC", subs = v52Subjects(exam), sample = v52Topics().some((x) => x.exam === exam && x.sample);
    const row = (t) => S.v52Edit === t.key
      ? `<form class="row v50-row v52-edit" id="v52-topic-edit" data-key="${esc(t.key)}"><span class="main"><label class="frow v52-frow"><span>Subject name</span><input class="ios" name="subject" maxlength="80" value="${esc(t.subject)}" autocomplete="off"></label><label class="frow v52-frow"><span>Topic name</span><input class="ios" name="topic" maxlength="120" value="${esc(t.topic)}" autocomplete="off"></label><span class="v52-actions"><button class="btn filled small" type="submit">Save</button><button class="btn gray small" type="button" data-v52-edit-no="">Cancel</button></span></span></form>`
      : `<div class="row v50-row" data-admin-topic="${esc(t.key)}"><span class="main"><span class="title">${esc(t.topic)}</span>${t.sample ? `<span class="detail">Sample</span>` : ""}</span><button type="button" class="v52-text-btn" data-v52-tedit="${esc(t.key)}" aria-label="Edit ${esc(t.topic)}">Edit</button><button type="button" class="v50-icon-btn" data-v52-tdel="${esc(t.key)}" aria-label="Remove ${esc(t.topic)}">${v50Ic("trash")}</button></div>`;
    return `${v52Seg("data-v52-exam", "Exam", [["PEP", "PEP"], ["CSEC", "CSEC"], ["CAPE", "CAPE"]], exam)}
      <p class="footnote" data-owner-placeholder="">${sample || !subs.length ? V52_PLACE.topics + " " : ""}Topics come from the official MoEYI (PEP) and CXC (CSEC and CAPE) syllabuses.</p>
      ${subs.length ? subs.map((s) => `<section class="group" data-v52-subject="${esc(s.name)}">${v50Head(esc(s.name), `<span class="v50-count">${s.topics.length}</span>`)}<div class="card list">${s.topics.map(row).join("")}</div></section>`).join("") : `<div class="card"><div class="empty">No ${exam} topics yet.</div></div>`}
      <section class="group">${v50Head("Add a topic")}<form id="v52-topic-form" class="card list form-card">
        <label class="frow"><span>Subject</span><input class="ios" name="subject" maxlength="80" list="v52-subjects" autocomplete="off"></label><datalist id="v52-subjects">${subs.map((s) => `<option value="${esc(s.name)}"></option>`).join("")}</datalist>
        <label class="frow"><span>Topic</span><input class="ios" name="topic" maxlength="120" autocomplete="off"></label>
        <div class="form-error" id="v52-topic-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Add topic</button></form></section>
      ${v50How("", "<p>Families see the topics for their child's exam and tick each one as it is revised. Editing a topic keeps the ticks families already made.</p>")}`;
  }
  function v52LostCardsHtml() {
    const all = v52Lost(), open = all.filter((r) => r.status === "open"), done = all.filter((r) => r.status !== "open").slice(-10).reverse();
    const row = (r) => {
      const k = findStudent(r.kidId); if (!k) return "";
      if (S.v52Reissue === r.id) {
        return `<section class="v52-confirm" role="group" aria-labelledby="v52-re-t" data-reissue-confirm=""><h3 id="v52-re-t">Reissue ${esc(first(k.name))}'s school ID code?</h3><p>The old code stops working at once. ${esc(first(k.name))} sees the new code on their own ID card.</p>
          <label class="frow v52-frow"><span>Reason</span><input class="ios" id="v52-reason" maxlength="200" value="Card reported lost" autocomplete="off"></label><div class="form-error" id="v52-reason-error" role="alert"></div>
          <div class="v52-actions"><button type="button" class="btn filled small" data-v52-re-yes="${r.id}">Reissue ID code</button><button type="button" class="btn gray small" data-v52-re-no="">Cancel</button></div></section>`;
      }
      return `<div class="row v50-row v52-lost-row" data-lost-row="${esc(first(k.name))}"><span class="main"><span class="title">${esc(k.name)} · ${esc(cname(k.classId))}</span><span class="detail">Reported by ${esc(r.by)} on ${esc(fmtDate(jmISO(r.at), true))} · Card ${v52Ver(k)}</span>${r.note ? `<span class="detail">${esc(r.note)}</span>` : ""}
        <span class="v52-actions"><button type="button" class="btn filled small" data-v52-re="${r.id}" aria-label="Reissue ID code for ${esc(k.name)}">Reissue ID code</button><button type="button" class="btn gray small" data-v52-found="${r.id}" aria-label="Card found for ${esc(k.name)}">Card found</button></span></span></div>`;
    };
    return `<section class="group">${v50Head("Reported lost", `<span class="v50-count">${open.length}</span>`)}<div class="card list">${open.length ? open.map(row).join("") : `<div class="empty">No cards reported lost.</div>`}</div></section>
      ${done.length ? `<section class="group">${v50Head("Done", `<span class="v50-count">${done.length}</span>`)}<div class="card list">${done.map((r) => { const k = findStudent(r.kidId); return k ? `<div class="row v50-row" data-lost-done="${esc(first(k.name))}"><span class="main"><span class="title">${esc(k.name)}</span><span class="detail">${r.status === "reissued" ? `New code given (card ${v52Ver(k)})` : "Card found"} · ${esc(fmtDate(jmISO(r.doneAt), true))}</span></span></div>` : ""; }).join("")}</div></section>` : ""}
      ${v50How("", "<p>A parent or student reports a lost card from the ID card screen and you get an alert. Reissuing gives a new code at once; the old card stops working at the gate, library and canteen.</p>")}`;
  }
  function v52SetupHtml() {
    const sec = S.v52Sec || "uniform";
    return `${toolIntro(v50Ic("list", 22), "School setup", "Uniform, booklist, exam topics and lost cards.")}
      <div data-school-setup="${sec}">${v52Seg("data-v52-sec", "Section", V52_SECS, sec)}
      ${sec === "uniform" || sec === "booklist" ? v52SupplyHtml(sec) : sec === "topics" ? v52TopicsHtml() : v52LostCardsHtml()}</div>`;
  }

  // ---------- Tools, rows and listeners ----------
  Object.assign(TOOL_TITLES, { v52setup: "School setup" });
  const v52Tool0 = toolHtml;
  toolHtml = function () { const k = S.tool && S.tool.kind; return k === "v50id" ? v52IdHtml() : k === "v50rev" ? v52RevHtml() : k === "v52setup" ? v52SetupHtml() : v52Tool0(); };
  const v52Sheet0 = v27Sheet;
  v27Sheet = function () {
    const h = v52Sheet0.apply(this, arguments); if (S.role !== "parent") return h;
    const i = h.indexOf('data-sheet-row="supplies"'); if (i < 0) return h;
    const e = h.indexOf("</button>", i) + 9;
    return h.slice(0, e) + `<button type="button" class="row tap v27-srow" data-tool="v50id" data-sheet-row="idcard"><span class="lbl"><span class="main"><span class="title">Student ID card</span></span></span>${V27_CHEV}</button>` + h.slice(e);
  };
  const v52Render0 = render;
  render = function () {
    v52Render0.apply(this, arguments);
    const v = $("#view"); if (!v || !S.role || !signedIn(S.role)) return;
    if (S.tab === "v22more" && S.role === "admin" && !v.querySelector("[data-v52-more]")) {
      const at = v.querySelector("[data-v50-more]") || v.querySelector("section.group");
      const html = `<section class="group" data-v52-more="">${v50Head("School setup")}<div class="card list tool-rows">${v22Row("tool:v52setup", v50Ic("list"), "School setup", "Uniform, booklist, exam topics and lost cards", "var(--tint)")}</div></section>`;
      if (at) at.insertAdjacentHTML("afterend", html); else v.insertAdjacentHTML("beforeend", html);
    }
  };
  const v52Refresh = (focusSel) => { refreshTool(); if (focusSel) { const f = document.querySelector(focusSel); if (f) f.focus(); } };
  document.addEventListener("change", (e) => {
    const t = e.target; if (!t || !t.closest) return;
    const g = t.closest("[data-v52-grade]"); if (!g) return;
    e.stopImmediatePropagation(); S.v52Grade = Number(g.value); S.v52Edit = null; refreshTool();
  }, true);
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v52-kid],[data-v52-lost],[data-v52-lost-yes],[data-v52-lost-no],[data-v52-sec],[data-v52-exam],[data-v52-edit],[data-v52-edit-no],[data-v52-del],[data-v52-tedit],[data-v52-tdel],[data-v52-re],[data-v52-re-yes],[data-v52-re-no],[data-v52-found]");
    if (!t) return;
    e.stopImmediatePropagation();
    const d = t.dataset;
    if (d.v52Kid) { S.v52Kid = d.v52Kid; S.v52Lost = null; return refreshTool(); }
    if (d.v52Lost) { S.v52Lost = { kidId: d.v52Lost, step: "confirm" }; return v52Refresh("#v52-lost-note"); }
    if ("v52LostNo" in d) { S.v52Lost = null; return v52Refresh("[data-report-lost]"); }
    if (d.v52LostYes) {
      const k = findStudent(d.v52LostYes); if (!k) return;
      const list = v52Lost(), open = list.find((r) => r.kidId === k.id && r.status === "open"), note = ($("#v52-lost-note") || {}).value || "";
      if (open) { S.v52Lost = { kidId: k.id, step: "receipt", at: open.at, already: true }; return v52Refresh("[data-lost-receipt]"); }
      const me = S.role === "student" ? k.name : ((typeof v31Me === "function" && v31Me()) || {}).name || "A parent";
      const at = Date.now();
      list.push({ id: "lost" + at, kidId: k.id, at, by: me, note: note.trim().slice(0, 300), status: "open" });
      V52S.set("sc-v52-lost", list);
      audit(`Reported ${k.name}'s ID card lost; the office was told`);
      S.v52Lost = { kidId: k.id, step: "receipt", at, already: false };
      refreshTool();
      banner({ app: "ScholarHelm JA", title: "Card reported lost", body: `The office was told. They will reissue ${first(k.name)}'s school ID code.` });
      return;
    }
    if (d.v52Sec) { S.v52Sec = d.v52Sec; S.v52Edit = null; S.v52Reissue = null; return v52Refresh(`[data-v52-sec="${d.v52Sec}"]`); }
    if (d.v52Exam) { S.v52Exam = d.v52Exam; S.v52Edit = null; return v52Refresh(`[data-v52-exam="${d.v52Exam}"]`); }
    if (d.v52Edit || d.v52Tedit) { S.v52Edit = d.v52Edit || d.v52Tedit; return v52Refresh(".v52-edit input"); }
    if ("v52EditNo" in d) { S.v52Edit = null; return refreshTool(); }
    if (d.v52Del) {
      const g = S.v52Grade || 7, ex = v50Extra(), id = d.v52Del, item = (v50Items(g).find((x) => x.id === id) || {}).item || "The item";
      if ((ex[g] || []).some((x) => x.id === id)) { ex[g] = ex[g].filter((x) => x.id !== id); V52S.set("sc-v50-supply-extra", ex); }
      else V52S.set("sc-v52-sup-del", [...V52S.get("sc-v52-sup-del", []), id]);
      audit(`Removed ${item} from the Grade ${g} list`); refreshTool();
      banner({ app: "ScholarHelm JA", title: "Removed", body: `${item} is off the list.` });
      return;
    }
    if (d.v52Tdel) {
      const list = v52Topics(), x = list.find((y) => y.key === d.v52Tdel);
      V52S.set("sc-v52-topics", list.filter((y) => y.key !== d.v52Tdel)); if (x) audit(`Removed the topic ${x.topic}`); refreshTool();
      if (x) banner({ app: "ScholarHelm JA", title: "Removed", body: `${x.topic} is off the list.` });
      return;
    }
    if (d.v52Re) { S.v52Reissue = d.v52Re; return v52Refresh("#v52-reason"); }
    if ("v52ReNo" in d) { S.v52Reissue = null; return refreshTool(); }
    if (d.v52ReYes) {
      const reason = (($("#v52-reason") || {}).value || "").trim();
      if (reason.length < 3) return formError("v52-reason-error", "Type a reason (at least 3 characters).");
      const list = v52Lost(), r = list.find((x) => x.id === d.v52ReYes); if (!r) return;
      const k = findStudent(r.kidId), vers = V52S.get("sc-v52-idv", {}); vers[r.kidId] = (vers[r.kidId] || 1) + 1; V52S.set("sc-v52-idv", vers);
      list.filter((x) => x.kidId === r.kidId && x.status === "open").forEach((x) => { x.status = "reissued"; x.doneAt = Date.now(); });
      V52S.set("sc-v52-lost", list); S.v52Reissue = null;
      audit(`Reissued ${k ? k.name : "a student"}'s school ID code (card ${vers[r.kidId]}): ${reason}`);
      refreshTool();
      banner({ app: "ScholarHelm JA", title: "New school ID code", body: `${k ? k.name : "The student"} has a new school ID code (card ${vers[r.kidId]}). The old one no longer works.` });
      return;
    }
    if (d.v52Found) {
      const list = v52Lost(), r = list.find((x) => x.id === d.v52Found); if (!r) return;
      r.status = "closed"; r.doneAt = Date.now(); V52S.set("sc-v52-lost", list); audit("Closed a lost-card report: the card was found"); refreshTool();
    }
  }, true);
  document.addEventListener("submit", (e) => {
    const f = e.target; if (!f || !f.id || !/^v52-/.test(f.id)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries()), g = S.v52Grade || 7;
    if (f.id === "v52-add-form") {
      const item = String(v.item || "").trim(); if (item.length < 2) return formError("v52-add-error", "Type the item first.");
      const kind = f.dataset.kinds === "uniform" ? "uniform" : (v.kind === "stationery" ? "stationery" : "book");
      const ex = v50Extra(); (ex[g] ||= []).push({ id: "x" + Date.now(), kind, item, detail: String(v.detail || "").trim(), mine: true });
      V52S.set("sc-v50-supply-extra", ex); audit(`Added ${item} to the Grade ${g} list`); refreshTool();
      banner({ app: "ScholarHelm JA", title: "Added to the list", body: `${item} is on the Grade ${g} list.` });
    }
    if (f.id === "v52-edit-form") {
      const item = String(v.item || "").trim(); if (item.length < 2) return;
      const id = f.dataset.id, ex = v50Extra(), mine = (ex[g] || []).find((x) => x.id === id), detail = String(v.detail || "").trim();
      if (mine) { mine.item = item; mine.detail = detail; V52S.set("sc-v50-supply-extra", ex); }
      else { const ed = V52S.get("sc-v52-sup-edit", {}); ed[id] = { item, detail }; V52S.set("sc-v52-sup-edit", ed); }
      S.v52Edit = null; audit(`Edited ${item} on the Grade ${g} list`); refreshTool();
      banner({ app: "ScholarHelm JA", title: "Saved", body: `${item} is saved.` });
    }
    if (f.id === "v52-topic-form") {
      const subject = String(v.subject || "").trim(), topic = String(v.topic || "").trim(), exam = S.v52Exam || "CSEC";
      if (subject.length < 2 || topic.length < 2) return formError("v52-topic-error", "Type the subject and the topic first.");
      const list = v52Topics(); let key = v50Key(exam, subject, topic); if (list.some((x) => x.key === key)) key += "-" + Date.now().toString(36);
      list.push({ key, exam, subject, topic, sample: false }); V52S.set("sc-v52-topics", list); audit(`Added the ${exam} topic ${topic}`); refreshTool();
      banner({ app: "ScholarHelm JA", title: "Topic added", body: `${topic} is on the ${exam} list.` });
    }
    if (f.id === "v52-topic-edit") {
      const subject = String(v.subject || "").trim(), topic = String(v.topic || "").trim(); if (subject.length < 2 || topic.length < 2) return;
      const list = v52Topics(), x = list.find((y) => y.key === f.dataset.key); if (x) { x.subject = subject; x.topic = topic; x.sample = false; }
      V52S.set("sc-v52-topics", list); S.v52Edit = null; audit(`Edited the topic ${topic}`); refreshTool();
      banner({ app: "ScholarHelm JA", title: "Saved", body: `${topic} is saved.` });
    }
  }, true);
