  // ======== V49 (Friday 1 January 2027): Stage 1, Checkpoints 3 and 4 of the owner's all-in-one prompt ========
  // The same pilot features as the real app, with invented demo data kept on this phone only:
  //  1. a parent sends an absence OR LATE note, also from Home; the teacher and office see "Late: ...";
  //  3. the Medical & Safety card: allergies, medical notes, two emergency contacts with tappable phone
  //     pills. Parents read it and tap "Request update"; only the school admin edits it;
  //  4. the shared-phone quick lock: a 4-digit PIN in Settings (kept only on this phone, as a salted hash);
  //  5. the homework tracker: Assigned, Due soon, Submitted, Graded or Overdue on every piece of work,
  //     the teacher's feedback on graded work, and countdowns to exams;
  //  6. a teacher logs a Spotlight, merit points or a concern from the register in two taps; a Spotlight
  //     shows on the parent's Home, a concern is for staff only;
  //  7. one list of term dates, breaks, Jamaican public holidays and exams; the admin sets the terms, and
  //     every Home follows them (the preview's own term list, V10_TERMS);
  //  8. fees by kind (auxiliary, exam, uniform and booklist, other) and a receipt view for each payment;
  //  9. the PATH watchlist filters by "below 85%" and "approaching", and by class.
  // Every name and value a person types is shown through esc() (Checkpoint 2, item 4).
  const V49S = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* this phone won't remember */ } } };
  const V49_STAR = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  const V49_PHONE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6.6 3.5h3l1.4 4-2 1.4a11 11 0 0 0 6.1 6.1l1.4-2 4 1.4v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  const v49Kid = (name) => S.students.find((s) => s.name === name);
  const v49Tel = (p) => "tel:" + String(p).replace(/[^\d+]/g, "");
  const v49Days = (n) => (n === 0 ? "Today" : n === 1 ? "1 day to go" : `${n} days to go`);

  // ---------- 1. Absence and late notes ----------
  const v49AbsNote0 = absnoteHtml;
  absnoteHtml = function () {
    const pend = S.v49PendingKind, top = absNotes()[0];
    if (pend && top && !top.v49kind && top.kid === pend.kid && top.from === pend.from && Date.now() - top.at < 60000) {
      top.v49kind = pend.kind; if (pend.kind === "late") { top.to = top.from; top.why = "Late: " + top.why; }
    }
    S.v49PendingKind = null;
    const h = v49AbsNote0.apply(this, arguments);
    if (S.role !== "parent" && S.role !== "pparent") return h;
    return h.replace("Send an absence note", "Send an absence or late note")
      .replace('<label class="frow"><span>First day</span>', `<label class="frow"><span>What happened?</span><select name="v49kind" data-v49-kind=""><option value="absence">Away from school</option><option value="late">Arrived late</option></select></label><label class="frow"><span data-v49-from-label="">First day</span>`)
      .replace('<label class="frow"><span>Last day</span>', '<label class="frow" data-v49-to=""><span>Last day</span>');
  };
  document.addEventListener("change", (e) => {
    const sel = e.target.closest && e.target.closest("[data-v49-kind]"); if (!sel) return;
    const late = sel.value === "late", f = sel.form, lab = f.querySelector("[data-v49-from-label]"), to = f.querySelector("[data-v49-to]");
    if (lab) lab.textContent = late ? "Day they were late" : "First day";
    if (to) to.hidden = late;
  }, true);
  // The click on Send (also made by the Enter key) comes before V21's submit handler saves the note.
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest('#an-form [type="submit"], #an-form button:not([type])'); if (!b) return;
    const f = b.form, v = Object.fromEntries(new FormData(f).entries());
    S.v49PendingKind = { kind: v.v49kind === "late" ? "late" : "absence", kid: v.kid, from: v.from };
  }, true);

  // ---------- 6. Spotlight, merit points and concerns (2 taps from the register) ----------
  function v49Notes() {
    let list = V49S.get("sc-v49-notes", null);
    if (!list) {
      const k = v49Kid("Shanique Williams");
      list = k ? [{ id: "sp-seed", kid: k.id, kind: "spotlight", text: "Helped two classmates with simultaneous equations and explained each step clearly.", by: "Mr. Campbell", sub: "Mathematics", at: Date.parse("2026-12-17T14:10:00-05:00") }] : [];
      V49S.set("sc-v49-notes", list);
    }
    return list;
  }
  const v49Reg0 = regList;
  regList = function () {
    const kids = S.students.filter((s) => s.classId === S.regClass), parts = v49Reg0.apply(this, arguments).split('<div class="row reg2-row">');
    return parts.map((p, i) => {
      if (!i) return p; const k = kids[i - 1]; if (!k) return '<div class="row reg2-row">' + p;
      return '<div class="row reg2-row">' + p.replace("</span></div>", `</span><button type="button" class="v49-star" data-v49-star="${esc(k.id)}" aria-label="Note for ${esc(k.name)}">${V49_STAR}</button></div>`);
    }).join("");
  };
  function v49StarSheet(kid) {
    const k = findStudent(kid); if (!k) return;
    S.v49Star = { kid, kind: "spotlight", pts: 1 };
    sheet(`<div class="v49-star-sheet" data-v49-star-sheet=""><b>Note for ${esc(k.name)}</b>
      <div class="chips" role="group" aria-label="What kind of note?">${[["spotlight", "Spotlight"], ["merit", "Merit points"], ["concern", "Concern"]].map(([v, l]) => `<button type="button" class="chip" data-v49-kind-pick="${v}" aria-pressed="${v === "spotlight"}">${l}</button>`).join("")}</div>
      <span class="sub" data-v49-kind-help="">Something to celebrate. Parents see it on Home.</span>
      <div class="chips" data-v49-pts="" hidden>${[1, 2, 3].map((n) => `<button type="button" class="chip" data-v49-pt="${n}" aria-pressed="${n === 1}">${n} point${n === 1 ? "" : "s"}</button>`).join("")}</div>
      <label class="field"><span class="field-label">Note</span><textarea class="ios" id="v49-star-text" maxlength="400" rows="3"></textarea></label>
      <div class="form-error" id="v49-star-error" role="alert"></div>
      <button type="button" class="btn filled big" data-v49-star-save="">Save Note</button></div>`);
  }
  const V49_KIND_HELP = { spotlight: "Something to celebrate. Parents see it on Home.", merit: "1 to 3 points with a reason. The family is told.", concern: "For staff only. Parents do not see it." };
  function v49StarSave() {
    const st = S.v49Star, k = st && findStudent(st.kid); if (!k) return;
    const text = (($("#v49-star-text") || {}).value || "").trim(), by = S.auth.teacher || S.meTeacherName || "Class teacher";
    if (text.length < 3) return formError("v49-star-error", st.kind === "merit" ? "Write the reason in a few words." : "Write the note in a few words.");
    if (st.kind === "merit") {
      if (typeof x11Merits === "function") x11Merits().unshift({ id: "m-" + Date.now(), kid: k.id, pts: st.pts, reason: text, sub: "", by, date: todayISO() });
    } else {
      const list = v49Notes(); list.unshift({ id: "n-" + Date.now(), kid: k.id, kind: st.kind, text, by, sub: "", at: Date.now() }); V49S.set("sc-v49-notes", list);
    }
    audit(`${st.kind === "merit" ? "Merit points" : st.kind === "spotlight" ? "Spotlight" : "Concern"} logged for ${k.name}`);
    closeSheet();
    banner({ app: "ScholarHelm JA", title: st.kind === "spotlight" ? "Spotlight saved" : st.kind === "merit" ? "Merit points given" : "Concern saved for staff", body: st.kind === "concern" ? "Parents do not see it." : `${first(k.name)}'s family can see it.` });
  }

  // ---------- Home: the note link and the Spotlight card ----------
  const v49NoteCard0 = v27NoteCard;
  v27NoteCard = function (k) {
    const base = v49NoteCard0.apply(this, arguments);
    if (S.role !== "parent" || !k) return base;
    const sp = v49Notes().filter((x) => x.kid === k.id && x.kind === "spotlight" && Date.now() - x.at < 30 * 86400e3)[0];
    const spot = sp ? `<div class="v49-spot" data-home-spotlight=""><span class="v49-spot-bar" aria-hidden="true"></span><span class="v49-spot-text"><b>Spotlight from ${esc(sp.by)}</b><span class="v49-spot-quote">“${esc(sp.text)}”</span><span class="v49-spot-date">${fmtDate(jmISO(sp.at), true)}</span></span></div>` : "";
    return `<button type="button" class="v27-quiet v49-note-link" data-tool="absnote" data-home-note="">Send an absence or late note${V27_CHEV}</button><div class="v49-cards">${spot}${base}</div>`;
  };

  // ---------- 3. Medical & Safety ----------
  function v49Safety() {
    let all = V49S.get("sc-v49-safety", null);
    if (!all) {
      all = {};
      const a = v49Kid("Shanique Williams"), b = v49Kid("Jaden Williams"), c = v49Kid("Tia Williams");
      const mum = { name: "Marcia Williams", rel: "Mother", phone: "876-555-0101" }, nan = { name: "Joan Williams", rel: "Grandmother", phone: "876-555-0190" };
      if (a) all[a.id] = { allergies: "Peanuts", medical: "Mild asthma. Her inhaler is in her school bag.", contacts: [mum, nan], at: "2026-12-10" };
      if (b) all[b.id] = { allergies: "", medical: "", contacts: [mum, nan], at: "2026-12-10" };
      if (c) all[c.id] = { allergies: "Penicillin", medical: "", contacts: [mum], at: "2026-12-10" };
      V49S.set("sc-v49-safety", all);
    }
    return all;
  }
  const v49SafetyReqs = () => V49S.get("sc-v49-safety-req", []);
  function v49SafetyCard(k, canEdit) {
    const s = v49Safety()[k.id] || { allergies: "", medical: "", contacts: [] }, open = v49SafetyReqs().filter((r) => r.kid === k.id && !r.done).length;
    return `<div class="card pad v49-safety" data-safety-card="${esc(k.id)}">
      <div class="v49-kv"><span class="v49-k">Allergies</span><span class="v49-v" data-safety-allergies="">${s.allergies ? esc(s.allergies) : "None recorded"}</span></div>
      <div class="v49-kv"><span class="v49-k">Medical notes</span><span class="v49-v">${s.medical ? esc(s.medical) : "None recorded"}</span></div>
      <div class="v49-kv"><span class="v49-k">Emergency contacts</span>${s.contacts.length ? `<div class="v49-contacts">${s.contacts.map((c) => `<div class="v49-contact"><span><b>${esc(c.name)}</b>${c.rel ? ` · ${esc(c.rel)}` : ""}</span><a class="v49-tel" data-tel="" href="${esc(v49Tel(c.phone))}" aria-label="Call ${esc(c.name)}, ${esc(c.phone)}">${V49_PHONE}<span>${esc(c.phone)}</span></a></div>`).join("")}</div>` : `<span class="v49-v">No emergency contacts yet. Ask the school office to add two.</span>`}</div>
      <p class="footnote">${s.at ? `Updated ${fmtDate(s.at, true)} · ` : ""}Only the school office changes this card.</p>
      ${canEdit ? `<button type="button" class="btn tinted small" data-v49-safety-edit="${esc(k.id)}">Edit Card</button>`
        : open ? `<p class="v49-open" role="status">Your request is with the school office.</p>` : `<button type="button" class="btn tinted small" data-v49-safety-ask="${esc(k.id)}">Request Update</button>`}</div>`;
  }
  function v49SafetyHtml() {
    if (S.role === "admin") {
      const sch = admSchool(), kids = schoolStudents(sch.id).slice().sort((a, b) => a.name.localeCompare(b.name)), reqs = v49SafetyReqs().filter((r) => !r.done && kids.some((k) => k.id === r.kid));
      const pick = kids.find((k) => k.id === S.v49SafetyKid) || kids.find((k) => v49Safety()[k.id]) || kids[0];
      const ed = S.v49SafetyEdit === (pick && pick.id);
      return `${toolIntro(I.people, "Medical & Safety", "Allergies, medical notes and emergency contacts. Only admins change a card; parents see their own child's and can ask for an update.")}
        ${reqs.length ? `<section class="group"><div class="group-head"><span class="group-title">Update requests from parents</span></div><div class="card list" data-safety-requests="">${reqs.map((r) => { const k = findStudent(r.kid); return `<div class="row" style="flex-wrap:wrap"><span class="main"><span class="title">${esc(k ? k.name : "")}</span><span class="detail">${esc(r.note)} · ${fmtDate(jmISO(r.at), true)}</span></span><button type="button" class="btn tinted small" data-v49-safety-open="${esc(r.kid)}">Open Card</button></div>`; }).join("")}</div></section>` : ""}
        ${pick ? `<label class="field"><span class="field-label">Student</span><select class="ios" data-v49-safety-pick="">${kids.map((k) => `<option value="${esc(k.id)}" ${k.id === pick.id ? "selected" : ""}>${esc(k.name)} · ${esc(cname(k.classId))}</option>`).join("")}</select></label>
        ${ed ? v49SafetyForm(pick) : v49SafetyCard(pick, true)}` : `<div class="hint">No students yet.</div>`}`;
    }
    const kids = myKids(), cur = (typeof v27Kid === "function" && v27Kid()) || kids[0];
    const list = cur ? [cur, ...kids.filter((k) => k.id !== cur.id)] : kids;
    return `${toolIntro(I.people, "Medical & Safety", "What the school knows in an emergency. Tap a phone number to call. Ask the office if anything needs changing.")}
      ${list.map((k) => `<section class="group"><div class="group-head"><span class="group-title">${esc(k.name)}</span></div>${v49SafetyCard(k, false)}</section>`).join("")}`;
  }
  function v49SafetyForm(k) {
    const s = v49Safety()[k.id] || { allergies: "", medical: "", contacts: [] }, c = (i, f) => esc(((s.contacts[i] || {})[f]) || "");
    const person = (i) => `<div class="group-head"><span class="group-title">${i ? "Second" : "First"} emergency contact</span></div><div class="card list form-card">
      <label class="frow"><span>Name</span><input class="ios" name="n${i}" maxlength="80" value="${c(i, "name")}"></label>
      <label class="frow"><span>Relationship</span><input class="ios" name="r${i}" maxlength="40" value="${c(i, "rel")}"></label>
      <label class="frow"><span>Phone</span><input class="ios" name="p${i}" type="tel" inputmode="tel" maxlength="20" value="${c(i, "phone")}"></label></div>`;
    return `<form id="v49-safety-form" class="group" novalidate data-kid="${esc(k.id)}" data-safety-form=""><div class="card list form-card">
      <label class="frow"><span>Allergies</span><input class="ios" name="allergies" maxlength="300" value="${esc(s.allergies)}"></label>
      <label class="frow"><span>Medical notes</span><input class="ios" name="medical" maxlength="600" value="${esc(s.medical)}"></label></div>
      ${person(0)}${person(1)}
      <div class="form-error" id="v49-safety-error" role="alert"></div>
      <div class="tool-actions"><button type="button" class="btn gray small" data-v49-safety-cancel="">Cancel</button><button class="btn filled small" type="submit" data-safety-save="">Save Card</button></div></form>`;
  }

  // ---------- 4. Quick lock (a 4-digit PIN on this phone) ----------
  const V49_LOCK = "sc-v49-lock";
  async function v49Hash(pin, salt) {
    if (window.crypto && crypto.subtle) {
      const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
      const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 150000 }, key, 256);
      return btoa(String.fromCharCode(...new Uint8Array(bits)));
    }
    let h = 0; for (const ch of salt + pin) h = (h * 31 + ch.charCodeAt(0)) | 0; return "x" + h; // no Web Crypto here: a plain mix (preview only)
  }
  const v49PinWeak = (p) => !/^\d{4}$/.test(p) || /^(\d)\1{3}$/.test(p) || "0123456789".includes(p) || "9876543210".includes(p);
  function v49LockHtml() {
    const on = !!V49S.get(V49_LOCK, null);
    return `${toolIntro(I.office, "Quick lock", "For families who share one phone: a 4-digit PIN to open ScholarHelm JA. It is kept only on this phone.")}
      <div class="card pad" data-quick-lock-card=""><b data-quick-lock-state="${on ? "on" : "off"}">${on ? "On. The app asks for the PIN when it opens, and after 1 minute away." : "Off"}</b>
      ${on ? `<button type="button" class="btn gray small" data-v49-lock-off="">Turn Off Quick Lock</button>` : `<form id="v49-lock-form" class="group" novalidate>
        <label class="field"><span class="field-label">New 4-digit PIN</span><input class="big-input" name="a" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" data-lock-new=""></label>
        <label class="field"><span class="field-label">Type the PIN again</span><input class="big-input" name="b" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" data-lock-confirm=""></label>
        <div class="form-error" id="v49-lock-error" role="alert"></div><button class="btn filled big" type="submit" data-lock-save="">Save PIN</button></form>`}
      <p class="footnote">Face ID or fingerprint stays in Sign-in and security.</p></div>`;
  }
  function v49ShowLock() {
    if (document.querySelector(".v49-lock") || !V49S.get(V49_LOCK, null)) return;
    const el = document.createElement("div"); el.className = "v49-lock"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "v49-lock-h"); el.dataset.quickLock = "";
    el.innerHTML = `<form class="v49-lock-box" id="v49-unlock" novalidate><div class="app-icon brand" aria-hidden="true"></div><h1 id="v49-lock-h">Enter your PIN</h1><p>This phone is shared. Type the 4-digit PIN to open ScholarHelm JA.</p>
      <input class="big-input" name="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="Enter your PIN" data-quick-lock-pin="">
      <div class="form-error" id="v49-unlock-error" role="alert"></div><button class="btn filled big" type="submit" data-quick-lock-open="">Open</button>
      <button type="button" class="link-btn" data-v49-lock-forgot="">Forgot the PIN? Sign out</button></form>`;
    document.body.appendChild(el); setTimeout(() => { const i = el.querySelector("input"); if (i) i.focus(); }, 30);
  }
  let v49Away = null;
  document.addEventListener("visibilitychange", () => { if (document.hidden) { v49Away = Date.now(); return; } if (v49Away && Date.now() - v49Away >= 60000) v49ShowLock(); v49Away = null; });

  // ---------- 5. Homework tracker ----------
  function v49Feedback() {
    let fb = V49S.get("sc-v49-feedback", null);
    if (!fb) { fb = {}; V49S.set("sc-v49-feedback", fb); S.v49SeedFb = true; }
    return fb;
  }
  const V49_PILL = { assigned: ["Assigned", ""], dueSoon: ["Due soon", "o"], submitted: ["Submitted", "b"], graded: ["Graded", "g"], overdue: ["Overdue", "r"] };
  const v49HwState = (x, fb) => (fb ? "graded" : x.done ? "submitted" : x.d != null && x.d < 0 ? "overdue" : x.d != null && x.d <= 2 ? "dueSoon" : "assigned");
  const v49Hw0 = homeworkHtml;
  homeworkHtml = function () {
    let h = v49Hw0.apply(this, arguments); const k = toolKid(); if (!k || !h) return h;
    const list = hwItems(k), fb = v49Feedback();
    // Demo: the first piece handed in has been graded by its teacher.
    if (S.v49SeedFb) { const d = list.find((x) => x.done); if (d) { fb[d.p.id + ":" + k.id] = { grade: "8/10", text: "Clear formulas and a tidy chart. Label the axes next time.", by: d.p.teacher || "" }; V49S.set("sc-v49-feedback", fb); } S.v49SeedFb = false; }
    list.forEach((x) => {
      const f = fb[x.p.id + ":" + k.id], st = v49HwState(x, f), [label, tone] = V49_PILL[st];
      const at = h.indexOf(`data-hw-go="${x.p.id}"`); if (at < 0) return;
      const t0 = h.indexOf('<span class="title">', at), t1 = t0 < 0 ? -1 : h.indexOf("</span>", t0); if (t1 < 0) return;
      const pill = `<span class="v49-pill ${tone}" data-track="${st}">${label}</span>`;
      const fbHtml = f ? `<span class="v49-fb" data-hw-feedback=""><b>Teacher feedback${f.grade ? ` · Grade ${esc(f.grade)}` : ""}</b>${f.text ? ` ${esc(f.text)}` : ""}</span>` : "";
      const d1 = h.indexOf("</span>", h.indexOf('<span class="detail">', t1));
      h = h.slice(0, t1) + pill + h.slice(t1, d1 + 7) + fbHtml + h.slice(d1 + 7);
    });
    const ex = S.events.filter((e) => e.type === "exam" && daysUntil(e.date) >= 0 && forKid(e.who, k)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
    const ms = `<section class="group v49-ms" data-milestones=""><div class="group-head"><span class="group-title">Exams and SBA milestones</span></div><div class="card list">${ex.length
      ? ex.map((e) => { const n = daysUntil(e.date); return `<div class="row" data-milestone="exam"><span class="v49-count" aria-hidden="true">${n}</span><span class="main"><span class="title">${esc(e.title)}</span><span class="detail">Exam · ${fmtDate(e.date, true)}</span></span><b class="v49-days">${v49Days(n)}</b></div>`; }).join("")
      : `<div class="empty">No exams or SBA stages on the school calendar yet.</div>`}</div></section>`;
    const at = h.lastIndexOf('<p class="footnote">');
    return at < 0 ? h + ms : h.slice(0, at) + ms + h.slice(at);
  };

  // ---------- 7. Term dates and holidays ----------
  (function v49LoadTerms() { const t = V49S.get("sc-v49-terms", null); if (Array.isArray(t) && t.length === V10_TERMS.length) t.forEach((x, i) => { if (Array.isArray(x) && x.length === 2) V10_TERMS[i] = x; }); })();
  function v49TermsHtml() {
    const admin = S.role === "admin", ed = S.v49TermEdit;
    const range = (a, b) => (a === b ? fmtDate(a, true) : `${fmtDate(a, true)} to ${fmtDate(b, true)}`);
    const breaks = S.events.filter((e) => e.type === "holiday" || /break/i.test(e.title || "")).sort((a, b) => a.date.localeCompare(b.date));
    const exams = S.events.filter((e) => e.type === "exam").sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
    return `${toolIntro(I.clock || I.doc, "Term dates and holidays", "One list for the whole school year. Every Home screen follows it.")}
      <section class="group" data-term-list=""><div class="group-head"><span class="group-title">Terms</span></div><div class="card list">${V10_TERMS.map(([a, b], i) => ed === i && admin
        ? `<form class="row v49-term-form" id="v49-term-form" data-term-form="${i + 1}" data-i="${i}" novalidate style="flex-wrap:wrap"><span class="main"><span class="title">Term ${i + 1}</span></span><label class="frow"><span>First day</span><input class="ios" type="date" name="a" value="${a}"></label><label class="frow"><span>Last day</span><input class="ios" type="date" name="b" value="${b}"></label><div class="form-error" id="v49-term-error" role="alert"></div><span class="tool-actions"><button type="button" class="btn gray small" data-v49-term-cancel="">Cancel</button><button class="btn filled small" type="submit" data-term-save="">Save Term</button></span></form>`
        : `<div class="row" data-term="${i + 1}"><span class="main"><span class="title">Term ${i + 1}</span><span class="detail">${range(a, b)}</span></span>${admin ? `<button type="button" class="btn tinted small" data-term-edit="${i + 1}" data-v49-term="${i}">Edit</button>` : ""}</div>`).join("")}</div></section>
      <section class="group"><div class="group-head"><span class="group-title">Mid-term breaks and school holidays</span></div><div class="card list">${breaks.length ? breaks.map((e) => `<div class="row"><span class="main"><span class="title">${esc(e.title)}</span><span class="detail">${fmtDate(e.date, true)}</span></span></div>`).join("") : `<div class="empty">None yet</div>`}</div>${admin ? `<p class="footnote">Add a break or holiday in the school calendar.</p>` : ""}</section>
      <section class="group"><div class="group-head"><span class="group-title">Jamaican public holidays</span></div><div class="card list">${Object.entries(V10_CLOSED).sort().map(([d, n]) => `<div class="row"><span class="main"><span class="title">${esc(n)}</span><span class="detail">${fmtDate(d, true)}</span></span></div>`).join("")}</div></section>
      <section class="group"><div class="group-head"><span class="group-title">Exams</span></div><div class="card list">${exams.length ? exams.map((e) => `<div class="row"><span class="main"><span class="title">${esc(e.title)}</span><span class="detail">${fmtDate(e.date, true)}</span></span></div>`).join("") : `<div class="empty">None yet</div>`}</div></section>`;
  }

  // ---------- 8. Fees by kind, and receipts ----------
  const V49_CAT = { auxiliary: "Auxiliary fees", exam: "Exam fees (CSEC, CAPE, PEP)", uniform_booklist: "Uniform and booklist", other: "Other" };
  const v49FeeCat = (it) => it.cat || (/exam|csec|cape|pep/i.test(it.label) ? "exam" : /uniform|book/i.test(it.label) ? "uniform_booklist" : /school fee|auxiliary/i.test(it.label) ? "auxiliary" : "other");
  (function v49Fees() {
    [["dhs", "fee-book"], ["DWH", "fee-book-dwh"]].forEach(([sid, id]) => { if (!FEE_ITEMS.some((x) => x.id === id)) FEE_ITEMS.push({ id, schoolId: sid, label: "Booklist and uniform", cents: 850000, due: "2027-01-15", who: "all", cat: "uniform_booklist" }); });
  })();
  const v49FeeCard0 = feeKidCard;
  feeKidCard = function (k) {
    let h = v49FeeCard0.apply(this, arguments);
    FEE_ITEMS.filter((it) => feeApplies(it, k)).forEach((it) => {
      const t = `<span class="title">${esc(it.label)}</span>`, at = h.indexOf(t); if (at < 0) return;
      h = h.slice(0, at) + `<span class="title">${esc(it.label)}</span><span class="v49-cat" data-fee-category="${v49FeeCat(it)}">${V49_CAT[v49FeeCat(it)]}</span>` + h.slice(at + t.length);
    });
    return h.replace(/<span class="detail fee-rcpt">Receipt ([A-Z]+-\d+) · /g, (m, r) => `<span class="detail fee-rcpt"><button type="button" class="link-btn v49-rcpt" data-view-receipt="${r}">Receipt ${r}</button> · `);
  };
  function v49Receipt(no) {
    const p = feeState().pays.find((x) => x.receipt === no); if (!p) return;
    const k = findStudent(p.kid), it = FEE_ITEMS.find((x) => x.id === p.item) || { label: "" }, sch = k ? schoolById(k.schoolId) : null;
    sheet(`<div class="v49-receipt" data-receipt="${esc(no)}"><b>Receipt ${esc(no)}</b>
      <div class="card list kv"><div class="row"><span class="k">School</span><span class="v">${esc(sch ? sch.name : "")}</span></div>
      <div class="row"><span class="k">Student</span><span class="v">${esc(k ? k.name : "")}</span></div>
      <div class="row"><span class="k">For</span><span class="v">${esc(it.label)} · ${V49_CAT[v49FeeCat(it)]}</span></div>
      <div class="row"><span class="k">Amount</span><span class="v">${money(p.cents)}</span></div>
      <div class="row"><span class="k">Paid by</span><span class="v">${esc((FEE_METHODS.find((m) => m[0] === p.method) || ["", p.method])[1])}</span></div>
      <div class="row"><span class="k">Date paid</span><span class="v">${fmtDate(p.date, true)}</span></div></div>
      <p class="footnote">A record of a payment made at the school office or by bank transfer. No online payment was taken.</p></div>`);
  }

  // ---------- 9. PATH watchlist filters ----------
  const v49Path0 = pathwHtml;
  pathwHtml = function () {
    const band = S.v49PathBand || "all", cls = S.v49PathCls || "", all = pathKids();
    const inBand = (att) => band === "all" || (band === "below" ? att < 85 : att >= 85 && att < 90);
    const list = all.filter(({ k, att }) => inBand(att) && (!cls || k.classId === cls));
    const classes = [...new Set(all.map(({ k }) => k.classId))];
    void v49Path0;
    return `${toolIntro(I.check, "PATH attendance watchlist", "PATH students under 85% this term, or close to it (85% to 89%), so the school can support the family early.")}
      <div class="cxc-card card pad"><div><b>${all.filter((x) => x.att < 85).length}</b><span>below 85%</span></div><div><b>${all.filter((x) => x.att >= 85 && x.att < 90).length}</b><span>approaching</span></div><div><b>${all.filter((x) => x.att >= 90).length}</b><span>on track</span></div></div>
      <div class="chips" role="group" aria-label="Group">${[["all", "All"], ["below", "Below 85%"], ["approaching", "Approaching (85% to 89%)"]].map(([v, l]) => `<button type="button" class="chip" data-v49-path="${v}" data-path-band="${v}" aria-pressed="${band === v}">${l}</button>`).join("")}</div>
      ${classes.length > 1 ? `<label class="field"><span class="field-label">Class</span><select class="ios" data-v49-path-cls=""><option value="">All classes</option>${classes.map((c) => `<option value="${esc(c)}" ${c === cls ? "selected" : ""}>${esc(cname(c))}</option>`).join("")}</select></label>` : ""}
      <div class="card list" data-path-watchlist="">${list.map(({ k, att }) => { const [l, c] = pathState(att), g = att < 85 ? "below" : att < 90 ? "approaching" : "ok"; return `<div class="row" style="flex-wrap:nowrap" data-path-row="${g}"><span class="smart-dot ${g === "below" ? "r" : g === "approaching" ? "o" : "g"}"></span><span class="main"><span class="title">${esc(k.name)} · ${esc(cname(k.classId))}</span><span class="detail">${att}% attendance · ${g === "approaching" ? "Approaching" : esc(l)}</span></span>${g !== "ok" || c !== "g" ? `<button class="btn tinted small" data-path-alert="${esc(k.id)}">Alert Parent</button>` : ""}</div>`; }).join("") || `<div class="empty" data-path-empty="">${all.length ? "Nobody in this group." : "No PATH students recorded."}</div>`}</div>`;
  };

  // ---------- Tools, entry points and taps ----------
  TOOL_TITLES.v49safety = "Medical & Safety";
  TOOL_TITLES.v49lock = "Quick lock";
  TOOL_TITLES.v49terms = "Term dates and holidays";
  const v49Tool0 = toolHtml;
  toolHtml = function () { const k = S.tool && S.tool.kind; return k === "v49safety" ? v49SafetyHtml() : k === "v49lock" ? v49LockHtml() : k === "v49terms" ? v49TermsHtml() : v49Tool0(); };
  const v49Sheet0 = v27Sheet;
  v27Sheet = function () {
    const h = v49Sheet0.apply(this, arguments); if (S.role !== "parent") return h;
    const row = (act, label, extra) => `<button type="button" class="row tap v27-srow" ${act} ${extra}><span class="lbl"><span class="main"><span class="title">${label}</span></span></span>${V27_CHEV}</button>`;
    return h.replace(/(<button type="button" class="row tap v27-srow" data-go="v22att"[^>]*>[\s\S]*?<\/button>)/, `$1${row('data-tool="absnote"', "Absence or late note", 'data-sheet-row="note"')}${row('data-tool="v49safety"', "Medical &amp; Safety", 'data-sheet-row="safety"')}${row('data-tool="v49terms"', "Term dates and holidays", 'data-sheet-row="terms"')}`);
  };
  const v49Render0 = render;
  render = function () {
    v49Render0.apply(this, arguments);
    const v = $("#view"); if (!v || !S.role || !signedIn(S.role)) return;
    const row = (tool, title, detail, attr) => `<button class="row tap" data-tool="${tool}" ${attr}><span class="main"><span class="title">${title}</span><span class="detail">${detail}</span></span>${I.chev}</button>`;
    if (S.tab === "settings" && !v.querySelector("[data-v49-lock-open]")) { const acct = v.querySelector(".v21-acct"); if (acct) acct.insertAdjacentHTML("beforeend", row("v49lock", "Quick lock", "A 4-digit PIN for a shared phone", 'data-v49-lock-open="1"')); }
    if (S.role === "admin" && !v.querySelector("[data-v49-admin]") && (S.tab === "v22people" || S.tab === "v22more")) {
      const at = v.querySelector(".largetitle"); if (at) at.insertAdjacentHTML("afterend", `<div class="card list v49-admin" data-v49-admin="">${row("v49safety", "Medical &amp; Safety", "Cards and update requests from parents", 'data-v49-admin-safety=""')}${S.tab === "v22people" ? "" : row("v49terms", "Term dates and holidays", "Terms, breaks, public holidays and exams", 'data-v49-admin-terms=""')}${S.tab === "v22people" ? "" : row("pathw", "PATH attendance watchlist", "Below 85% or approaching", 'data-v49-admin-path=""')}</div>`);
    }
  };
  document.addEventListener("click", (e) => {
    const t = e.target.closest ? e.target : null; if (!t) return;
    const hit = (sel) => t.closest(sel);
    let el;
    if ((el = hit("[data-v49-star]"))) { e.preventDefault(); e.stopImmediatePropagation(); return v49StarSheet(el.dataset.v49Star); }
    if ((el = hit("[data-v49-kind-pick]"))) {
      e.preventDefault(); e.stopImmediatePropagation(); S.v49Star.kind = el.dataset.v49KindPick;
      document.querySelectorAll("[data-v49-kind-pick]").forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
      const help = $("[data-v49-kind-help]"); if (help) help.textContent = V49_KIND_HELP[S.v49Star.kind];
      const pts = $("[data-v49-pts]"); if (pts) pts.hidden = S.v49Star.kind !== "merit"; return;
    }
    if ((el = hit("[data-v49-pt]"))) { e.preventDefault(); e.stopImmediatePropagation(); S.v49Star.pts = Number(el.dataset.v49Pt); document.querySelectorAll("[data-v49-pt]").forEach((b) => b.setAttribute("aria-pressed", String(b === el))); return; }
    if (hit("[data-v49-star-save]")) { e.preventDefault(); e.stopImmediatePropagation(); return v49StarSave(); }
    if ((el = hit("[data-v49-safety-ask]"))) {
      e.preventDefault(); e.stopImmediatePropagation(); S.v49Ask = el.dataset.v49SafetyAsk;
      return sheet(`<b>Ask the office to update the card</b><span class="sub">For example a new phone number or a new allergy. The office checks it and updates the card.</span>
        <label class="field"><span class="field-label">What should change?</span><textarea class="ios" id="v49-ask-text" maxlength="500" rows="3" data-safety-note=""></textarea></label><div class="form-error" id="v49-ask-error" role="alert"></div>
        <button type="button" class="btn filled big" data-v49-ask-send="" data-safety-send="">Send Request</button>`);
    }
    if (hit("[data-v49-ask-send]")) {
      e.preventDefault(); e.stopImmediatePropagation();
      const note = (($("#v49-ask-text") || {}).value || "").trim(); if (note.length < 3) return formError("v49-ask-error", "Say what should change in a few words.");
      V49S.set("sc-v49-safety-req", [...v49SafetyReqs(), { id: "rq-" + Date.now(), kid: S.v49Ask, note, at: Date.now(), done: false }]);
      audit(`Medical & Safety update asked for ${(findStudent(S.v49Ask) || {}).name || ""}`); closeSheet();
      banner({ app: "ScholarHelm JA", title: "Request sent", body: "The school office will update the card." }); return refreshTool();
    }
    if ((el = hit("[data-v49-safety-open]"))) { e.preventDefault(); e.stopImmediatePropagation(); S.v49SafetyKid = el.dataset.v49SafetyOpen; S.v49SafetyEdit = null; return refreshTool(); }
    if ((el = hit("[data-v49-safety-edit]"))) { e.preventDefault(); e.stopImmediatePropagation(); S.v49SafetyKid = el.dataset.v49SafetyEdit; S.v49SafetyEdit = el.dataset.v49SafetyEdit; return refreshTool(); }
    if (hit("[data-v49-safety-cancel]")) { e.preventDefault(); e.stopImmediatePropagation(); S.v49SafetyEdit = null; return refreshTool(); }
    if (hit("[data-v49-lock-off]")) { e.preventDefault(); e.stopImmediatePropagation(); V49S.set(V49_LOCK, null); localStorage.removeItem(V49_LOCK); banner({ app: "ScholarHelm JA", title: "Quick lock is off", body: "" }); return refreshTool(); }
    if (hit("[data-v49-lock-forgot]")) { e.preventDefault(); e.stopImmediatePropagation(); localStorage.removeItem(V49_LOCK); const l = $(".v49-lock"); if (l) l.remove(); const so = $("#sign-out"); if (so) so.click(); return; }
    if ((el = hit("[data-v49-term]"))) { e.preventDefault(); e.stopImmediatePropagation(); S.v49TermEdit = Number(el.dataset.v49Term); return refreshTool(); }
    if (hit("[data-v49-term-cancel]")) { e.preventDefault(); e.stopImmediatePropagation(); S.v49TermEdit = null; return refreshTool(); }
    if ((el = hit("[data-view-receipt]"))) { e.preventDefault(); e.stopImmediatePropagation(); return v49Receipt(el.dataset.viewReceipt); }
    if ((el = hit("[data-v49-path]"))) { e.preventDefault(); e.stopImmediatePropagation(); S.v49PathBand = el.dataset.v49Path; return refreshTool(); }
  }, true);
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches && t.matches("[data-v49-safety-pick]")) { S.v49SafetyKid = t.value; S.v49SafetyEdit = null; return refreshTool(); }
    if (t.matches && t.matches("[data-v49-path-cls]")) { S.v49PathCls = t.value; return refreshTool(); }
  }, true);
  window.addEventListener("submit", async (e) => {
    const f = e.target; if (!f || !f.id || !f.id.startsWith("v49-")) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries());
    if (f.id === "v49-safety-form") {
      const phoneOk = (p) => !p || /^\+?[0-9][0-9 ()-]{6,19}$/.test(p.trim());
      if (!phoneOk(v.p0) || !phoneOk(v.p1)) return formError("v49-safety-error", "Check the phone numbers: digits, spaces and dashes only.");
      const contacts = [0, 1].map((i) => ({ name: (v["n" + i] || "").trim(), rel: (v["r" + i] || "").trim(), phone: (v["p" + i] || "").trim() })).filter((c) => c.name && c.phone);
      const all = v49Safety(); all[f.dataset.kid] = { allergies: (v.allergies || "").trim(), medical: (v.medical || "").trim(), contacts, at: todayISO() }; V49S.set("sc-v49-safety", all);
      V49S.set("sc-v49-safety-req", v49SafetyReqs().map((r) => (r.kid === f.dataset.kid ? { ...r, done: true } : r)));
      audit(`Medical & Safety card updated for ${(findStudent(f.dataset.kid) || {}).name || ""}`); S.v49SafetyEdit = null;
      banner({ app: "ScholarHelm JA", title: "Card saved", body: "Parents can see it now." }); return refreshTool();
    }
    if (f.id === "v49-lock-form") {
      if (v49PinWeak(v.a || "")) return formError("v49-lock-error", "Choose 4 digits that are not all the same or in a row.");
      if (v.a !== v.b) return formError("v49-lock-error", "The two PINs are not the same.");
      const salt = String(Math.random()).slice(2) + Date.now(); V49S.set(V49_LOCK, { salt, hash: await v49Hash(v.a, salt) });
      banner({ app: "ScholarHelm JA", title: "Quick lock is on", body: "The app asks for the PIN when it opens." }); return refreshTool();
    }
    if (f.id === "v49-unlock") {
      const l = V49S.get(V49_LOCK, null), tries = (S.v49Tries || 0);
      if (S.v49Wait && Date.now() < S.v49Wait) return formError("v49-unlock-error", `Too many wrong tries. Try again in ${Math.ceil((S.v49Wait - Date.now()) / 1000)} seconds.`);
      if (l && /^\d{4}$/.test(v.pin || "") && (await v49Hash(v.pin, l.salt)) === l.hash) { S.v49Tries = 0; const box = $(".v49-lock"); if (box) box.remove(); return; }
      S.v49Tries = tries + 1; if (S.v49Tries >= 5) S.v49Wait = Date.now() + 30000 * 2 ** (S.v49Tries - 5);
      f.reset(); return formError("v49-unlock-error", S.v49Tries >= 5 ? "Too many wrong tries. Try again in 30 seconds." : `That PIN is not right. ${5 - S.v49Tries} tries left.`);
    }
    if (f.id === "v49-term-form") {
      const i = Number(f.dataset.i), a = v.a, b = v.b;
      if (!a || !b || b < a) return formError("v49-term-error", "The last day must be on or after the first day.");
      if (V10_TERMS.some(([x, y], j) => j !== i && a <= y && b >= x)) return formError("v49-term-error", "Terms cannot overlap.");
      V10_TERMS[i] = [a, b]; V49S.set("sc-v49-terms", V10_TERMS); S.v49TermEdit = null; audit(`Term ${i + 1} set: ${a} to ${b}`);
      banner({ app: "ScholarHelm JA", title: "Term saved", body: "Every Home screen now follows the new dates." }); return refreshTool();
    }
  }, true);
  setTimeout(v49ShowLock, 0);
