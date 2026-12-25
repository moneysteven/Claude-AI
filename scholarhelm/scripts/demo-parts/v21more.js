  // ======== V21 (25 December 2026): functions the real app has, working in the preview ========
  // From the real-app audit (coordinator's decisions): absence notes need the teacher's approval
  // and the photo is off until the school switches it on; merit points can be taken back; a study
  // list can be deleted (with undo); parents can cancel a meeting and teachers open their own
  // meeting times; the weekly summary moves week by week and says what needs the parent;
  // "Mark all read"; About, Switch role and Notifications in Settings. Kept on this phone.
  const V21 = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* this phone won't remember */ } } };
  // A moment as a Jamaica calendar day (UTC−5), the way the rest of the app counts days.
  const v21Day = (ms) => new Date(Number(ms) - 5 * 3600e3).toISOString().slice(0, 10);
  // School settings the admin controls (see v21admin.js for the screen).
  function v21School() { return { absPhoto: false, ...V21.get("sc-v21-school", {}) }; }
  // ---------- Absence notes: sent, then approved or not by the form teacher ----------
  const v21NoteState = (n) => n.status || "waiting";
  const V21_NOTE_PILL = { waiting: ["Waiting for the teacher", "o"], approved: ["Approved: excused", "g"], refused: ["Not approved", "r"] };
  const v21AbsNote0 = absnoteHtml;
  absnoteHtml = function () {
    void v21AbsNote0;
    if (S.role === "teacher" || S.role === "admin") {
      const cls = S.role === "teacher" ? myTeachClasses() : null, list = absNotes().filter((n) => { const k = findStudent(n.kid); return k && (!cls || cls.includes(k.classId)); });
      return `${toolIntro(I.doc, "Absence notes", "Approve a note and the absence shows as excused. If you don't approve it, the parent is told.")}
        <div class="card list">${list.length ? list.map((n, i) => { const k = findStudent(n.kid), [pl, tone] = V21_NOTE_PILL[v21NoteState(n)];
          return `<div class="row v21-note" style="flex-wrap:wrap">${n.img ? `<button type="button" class="v21-thumb" data-v21-photo="${absNotes().indexOf(n)}" aria-label="Open the photo"><img class="note-thumb" src="${n.img}" alt=""></button>` : ""}<span class="main"><span class="title">${esc(k.name)} · ${esc(n.why)}</span><span class="detail">${fmtDate(n.from)}${n.to && n.to !== n.from ? ` to ${fmtDate(n.to)}` : ""} · from ${esc(n.by)}${n.text ? ` · “${esc(n.text)}”` : ""}</span></span><span class="pill ${tone}">${pl}</span>
            ${v21NoteState(n) === "waiting" ? `<span class="v21-note-btns"><button type="button" class="btn filled small" data-v21-note="approve:${absNotes().indexOf(n)}">Approve</button><button type="button" class="btn gray small" data-v21-note="refuse:${absNotes().indexOf(n)}">Do Not Approve</button></span>` : n.decidedBy ? `<span class="detail v21-full">${v21NoteState(n) === "approved" ? "Approved" : "Not approved"} by ${esc(n.decidedBy)}, ${fmtTime(new Date(n.decidedAt))}</span>` : ""}</div>`; void i; }).join("") : `<div class="empty">No absence notes yet.</div>`}</div>`;
    }
    const kids = myKids(), photo = v21School().absPhoto;
    return `${toolIntro(I.doc, "Send an absence note", "Say why your child was away. The form teacher reviews it; once approved, the absence shows as excused.")}
      <form id="an-form" class="card list form-card"><label class="frow"><span>Child</span><select name="kid">${kids.map((k) => `<option value="${k.id}">${esc(k.name)}</option>`).join("")}</select></label>
        <label class="frow"><span>First day</span><input name="from" type="date" value="${T11()}"></label><label class="frow"><span>Last day</span><input name="to" type="date" value="${T11()}"></label>
        <label class="frow"><span>Reason</span><select name="why">${["Sick", "Medical appointment", "Family emergency", "Bereavement", "Other"].map((t) => `<option>${t}</option>`).join("")}</select></label>
        <label class="frow"><span>Details</span><input name="text" maxlength="300" placeholder="Optional"></label>
        ${photo ? `<div class="frow"><span>Photo of the note</span><span class="up-btns"><label class="btn gray small">${I.camera}Take Photo<input name="photo" type="file" accept="image/*" capture="environment" data-an-photo="1" class="vh-input"></label></span></div><div id="an-preview"></div>` : ""}
        <div class="form-error" id="an-error" role="alert" style="margin:0 12px"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Send Note</button></form>
      ${photo ? "" : `<p class="footnote">Photos of notes are off until the school switches them on.</p>`}
      ${(() => { const mine = absNotes().filter((n) => kids.some((k) => k.id === n.kid)); return mine.length ? `<section class="group"><div class="group-head"><span class="group-title">Notes you sent</span></div><div class="card list">${mine.map((n) => { const [pl, tone] = V21_NOTE_PILL[v21NoteState(n)]; return `<div class="row"><span class="main"><span class="title">${esc(findStudent(n.kid).name)} · ${esc(n.why)}</span><span class="detail">${fmtDate(n.from)} · sent ${fmtTime(new Date(n.at))}</span></span><span class="pill ${tone}">${pl}</span></div>`; }).join("")}</div></section>` : ""; })()}`;
  };
  window.addEventListener("submit", (e) => {
    const f = e.target; if (!f || f.id !== "an-form") return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries()), k = findStudent(v.kid); if (!k) return formError("an-error", "Choose your child.");
    if (v.to && v.to < v.from) return formError("an-error", "The last day can't be before the first day.");
    absNotes().unshift({ kid: v.kid, from: v.from, to: v.to || v.from, why: v.why, text: (v.text || "").trim(), img: v21School().absPhoto ? S.photo11 || null : null, by: whoAmI() ? whoAmI().name : "Parent", at: Date.now(), status: "waiting" });
    S.photo11 = null; audit(`Absence note sent for ${k.name}: ${v.why}`);
    banner({ app: "ScholarHelm JA", title: "Note sent", body: `${getClass(k.classId).teacher || "The form teacher"} will review it. You'll see when it's approved.` });
    refreshTool();
  }, true);
  // ---------- Merit points: take back ----------
  const v21Merits0 = meritsHtml;
  meritsHtml = function () {
    let h = v21Merits0(); if (S.role !== "teacher") return h;
    const me = S.auth.teacher || S.meTeacherName || "Class teacher", mine = x11Merits().filter((m) => m.by === me && !m.undone).slice(0, 12);
    const list = mine.length ? `<div class="card list">${mine.map((m) => { const k = findStudent(m.kid); return `<div class="row" style="flex-wrap:nowrap"><span class="x11-pts">+${m.pts}</span><span class="main"><span class="title">${esc(m.reason)}</span><span class="detail">${esc(k ? k.name : "")} · ${fmtDate(m.date)}</span></span><button type="button" class="btn gray small" data-v21-merit="${esc(m.id)}">Take Back</button></div>`; }).join("")}</div>` : `<div class="card"><div class="empty">No points given yet.</div></div>`;
    return h.replace(/<section class="group"><div class="group-head"><span class="group-title">You gave recently<\/span><\/div>[\s\S]*<\/section>\s*$/, `<section class="group"><div class="group-head"><span class="group-title">You gave recently</span></div>${list}</section>`);
  };
  // ---------- What to study: delete a list (undo) ----------
  const v21Study0 = studyHtml;
  studyHtml = function () {
    let h = v21Study0(); if (S.role !== "teacher") return h;
    const cls = myTeachClasses(), mine = v11Study().filter((it) => cls.includes(it.classId) && daysUntil(it.date) >= 0).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
    const undo = S.v21StudyUndo ? `<div class="card pad v21-undo"><span>Deleted “${esc(S.v21StudyUndo.title)}” for ${esc(cname(S.v21StudyUndo.classId))}.</span><button type="button" class="btn tinted small" data-v21-study="undo">Undo</button></div>` : "";
    return h + undo + `<section class="group"><div class="group-head"><span class="group-title">Lists your classes have</span></div><div class="card list">${mine.length ? mine.map((it) => `<div class="row" style="flex-wrap:nowrap"><span class="main"><span class="title">${esc(it.title)} · ${esc(cname(it.classId))}</span><span class="detail">${fmtDate(it.date, true)} · ${it.topics.length} topics</span></span><button type="button" class="btn gray small" data-v21-study="del:${esc(it.id)}">Delete</button></div>`).join("") : `<div class="empty">No lists yet.</div>`}</div></section>`;
  };
  // ---------- Meetings: parents cancel; teachers open and remove their own times ----------
  const v21Open = () => S.v21Open || (S.v21Open = []);
  const v21Meet0 = meetbookHtml;
  meetbookHtml = function () {
    let h = v21Meet0();
    if (S.role === "teacher") {
      const mine = v21Open().filter((o) => o.teacher === S.auth.teacher), days = nextSchoolDays(10);
      return h + `<section class="group"><div class="group-head"><span class="group-title">Open meeting times</span></div>
        <form id="v21-open" class="card list form-card"><label class="frow"><span>Day</span><select name="day">${days.map((d) => `<option value="${d}">${fmtDate(d, true)}</option>`).join("")}</select></label>
          <label class="frow"><span>First time</span><input name="time" type="time" value="15:00"></label><label class="frow"><span>How many</span><select name="n">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${n === 4 ? "selected" : ""}>${n}</option>`).join("")}</select></label>
          <label class="frow"><span>Length</span><select name="len">${[10, 15, 20, 30].map((n) => `<option value="${n}" ${n === 15 ? "selected" : ""}>${n} minutes</option>`).join("")}</select></label><label class="frow"><span>Place</span><input name="place" value="Staff room" maxlength="60"></label>
          <div class="form-error" id="v21-open-error" role="alert" style="margin:0 12px"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Open These Times</button></form>
        ${mine.length ? `<div class="card list">${mine.map((o) => `<div class="row" style="flex-wrap:nowrap"><span class="plan-time">${fmtDate(o.date)}<br>${esc(o.slot)}</span><span class="main"><span class="title">${esc(o.place)}</span><span class="detail">${bookings().some((b) => b.teacher === o.teacher && b.date === o.date && b.slot === o.slot) ? "Booked" : "Free"}</span></span><button type="button" class="btn gray small" data-v21-open="${esc(o.id)}">Remove</button></div>`).join("")}</div>` : ""}</section>`;
    }
    if (S.role === "parent") {
      const mine = bookings().filter((b) => b.parentId === S.auth.parent);
      if (mine.length) h = h.replace(/(<section class="group"><div class="group-head"><span class="group-title">Your meetings<\/span><\/div>)[\s\S]*$/, `$1<div class="card list">${mine.map((b) => `<div class="row" style="flex-wrap:nowrap"><span class="plan-time">${fmtDate(b.date)}<br>${esc(b.slot)}</span><span class="main"><span class="title">${esc(b.teacher)}</span><span class="detail">${esc(b.why || "")}</span></span><button type="button" class="btn gray small" data-v21-cancel="${esc(b.date + "|" + b.slot + "|" + b.teacher)}">Cancel</button></div>`).join("")}</div></section>`);
      // Times a teacher opened show as extra choices.
      const opened = v21Open().filter((o) => !bookings().some((b) => b.teacher === o.teacher && b.date === o.date && b.slot === o.slot));
      if (opened.length) h += `<section class="group"><div class="group-head"><span class="group-title">Times teachers opened</span></div><div class="card list">${opened.map((o) => `<button type="button" class="row tap" data-mb-slot="${esc(o.date + "|" + o.slot)}" data-v21-teacher="${esc(o.teacher)}"><span class="plan-time">${fmtDate(o.date)}<br>${esc(o.slot)}</span><span class="main"><span class="title">${esc(o.teacher)}</span><span class="detail">${esc(o.place)}</span></span>${I.chev}</button>`).join("")}</div></section>`;
    }
    return h;
  };
  window.addEventListener("submit", (e) => {
    const f = e.target; if (!f || f.id !== "v21-open") return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries()), [hh, mm] = String(v.time || "15:00").split(":").map(Number), n = Number(v.n) || 1, len = Number(v.len) || 15;
    if (!(hh >= 7 && hh <= 18)) return formError("v21-open-error", "Choose a time between 7:00 am and 6:00 pm.");
    for (let i = 0; i < n; i++) { const t = hh * 60 + mm + i * len, slot = t12(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`); if (!v21Open().some((o) => o.teacher === S.auth.teacher && o.date === v.day && o.slot === slot)) v21Open().push({ id: "op" + Date.now() + i, teacher: S.auth.teacher, date: v.day, slot, place: (v.place || "Staff room").trim() }); }
    audit(`Opened ${plural(n, "meeting time")} on ${v.day}`); banner({ app: "ScholarHelm JA", title: "Meeting times open", body: `Parents can book ${plural(n, "time")} on ${fmtDate(v.day, true)}.` }); refreshTool();
  }, true);
  // ---------- Weekly summary: week by week, and what needs the parent ----------
  const v21Weekly0 = weeklyHtml;
  weeklyHtml = function () {
    const off = S.v21Week || 0, kids = myKids(); if (!kids.length) return v21Weekly0();
    const k = kids.find((x) => x.id === S.wkKid) || kids[0], end = addDays(T11(), -7 * off), start = addDays(end, -6);
    const needs = [];
    if (absNotes().some((n) => n.kid === k.id && v21NoteState(n) === "refused")) needs.push("An absence note wasn't approved. Message the form teacher.");
    try { const late = hwItems(k).filter((x) => x.d != null && x.d < 0 && !x.done); if (late.length) needs.push(`${plural(late.length, "piece")} of homework ${late.length === 1 ? "is" : "are"} late.`); } catch (_) { /* no homework */ }
    try { const reg = attHistory(k).filter((x) => x.v === "absent" && !absNotes().some((n) => n.kid === k.id && n.from <= x.date && x.date <= (n.to || n.from))); if (reg.length) needs.push(`${plural(reg.length, "absence")} with no note.`); } catch (_) { /* no history */ }
    const nav = `<div class="v21-weeknav"><button type="button" class="btn gray small" data-v21-week="1">Previous Week</button><span>${fmtDate(start)} to ${fmtDate(end)}</span><button type="button" class="btn gray small" data-v21-week="-1" ${off ? "" : "disabled"}>Next Week</button></div>`;
    const need = `<section class="group"><div class="group-head"><span class="group-title">Needs you</span></div><div class="card list">${needs.length ? needs.map((x) => `<div class="row"><span class="smart-dot o"></span><span class="main"><span class="title">${esc(x)}</span></span></div>`).join("") : `<div class="row"><span class="smart-dot g"></span><span class="main"><span class="title">Nothing needs you this week.</span></span></div>`}</div></section>`;
    let h = v21Weekly0();
    if (off) h = h.replace(/<span class="sub" style="margin-right:auto">[^<]*<\/span>/, `<span class="sub" style="margin-right:auto">${fmtDate(start)} to ${fmtDate(end)}</span>`);
    return nav + (off ? `<p class="footnote">Week ending ${fmtDate(end, true)}. Attendance and homework below are this school's records for that week.</p>` : need) + h;
  };
  // ---------- From the school: Mark all read ----------
  const v21Read = () => S.v21Read || (S.v21Read = V21.get("sc-v21-read", {}));
  v13FromSchool = function (kids) {
    const seen = new Set(), all = docsFor(kids).filter((d) => d.type === "notice" && !seen.has(d.id) && seen.add(d.id)), list = all.filter((d) => !v21Read()[d.id]).slice(0, 3);
    return `<section class="v13-group">${v13Sec("From the school", list.length, list.length ? `<button type="button" class="v13-link" data-v21-readall="1">Mark all read</button>` : "")}
      ${list.length ? `<div class="v13-tasks">${list.map((d) => v13Task({ icon: "megaphone", title: d.title, sub: d.at ? `Sent ${fmtDate(d.at, true)}` : "Notice", pill: v13Pill("New"), attrs: `data-go="school" data-scroll="#sec-docs" data-v21-readone="${esc(d.id)}"` })).join("")}</div>`
        : v13Empty("letter", "All caught up", `No new notices from ${v13School()}. We will let you know when there is one.`)}</section>`;
  };
  // ---------- Settings: About, Switch role, Notifications ----------
  const V21_ALERTS = [];
  const v21Banner0 = banner;
  banner = function (o) { try { V21_ALERTS.unshift({ ...o, at: Date.now() }); V21_ALERTS.length = Math.min(V21_ALERTS.length, 30); } catch (_) { /* fine */ } return v21Banner0(o); };
  function v21SettingsRows() {
    if (S.tab !== "settings") return;
    const v = $("#view"); if (!v || v.querySelector(".v21-acct")) return;
    const me = S.role && signedIn(S.role);
    const rows = [me ? `<button class="row tap" data-v21-set="notify"><span class="main"><span class="title">Notifications</span><span class="detail">Alerts on the lock screen, and recent alerts</span></span>${I.chev}</button>` : "",
      me ? `<button class="row tap" data-v21-set="switch"><span class="main"><span class="title">Switch role</span><span class="detail">Use the app as a different role at ${esc(lvAssign().main ? lvAssign().main.short || lvAssign().main.name : "your school")}</span></span>${I.chev}</button>` : "",
      `<button class="row tap" data-v21-set="about"><span class="main"><span class="title">About</span><span class="detail">Version and who makes ScholarHelm JA</span></span>${I.chev}</button>`].filter(Boolean).join("");
    const so = v.querySelector("#sign-out"), host = so ? so.closest(".card") : v.querySelector(".brand-foot");
    const html = `<div class="card list v21-acct">${rows}</div>`;
    if (host) host.insertAdjacentHTML("beforebegin", html); else v.insertAdjacentHTML("beforeend", html);
  }
  function v21Sheet(kind) {
    const el = v21Sheet1(kind), c = el && el.querySelector(".sso-cancel"); if (c && kind !== "switch") c.textContent = "Done";
    return el;
  }
  function v21Sheet1(kind) {
    if (kind === "about") return sheet(`<b>About ScholarHelm JA</b><span class="sub">A smarter school journey for Jamaica.</span><div class="card list"><div class="row"><span class="main"><span class="title">Version</span></span><span>0.4.0</span></div><div class="row"><span class="main"><span class="title">Made by</span></span><span>Steven Lewis</span></div><div class="row"><span class="main"><span class="title">Business</span></span><span>Steven Scale Solutions</span></div><div class="row"><span class="main"><span class="title">Map data</span></span><span>© OpenStreetMap contributors</span></div></div>`);
    if (kind === "notify") {
      const on = V21.get("sc-v21-lockscreen", true);
      return sheet(`<b>Notifications</b><div class="card list toggles"><label class="row"><span class="main"><span class="title">Alerts on the lock screen</span><span class="detail">Show alerts on this phone's lock screen</span></span><input type="checkbox" class="switch" data-v21-lock="1" ${on ? "checked" : ""}></label></div>
        <div class="list-caption">Recent alerts</div>${V21_ALERTS.length ? `<div class="card list">${V21_ALERTS.slice(0, 15).map((a) => `<div class="row"><span class="main"><span class="title">${esc(a.title || "")}</span><span class="detail">${esc(a.body || "")} · ${fmtTime(new Date(a.at))}</span></span></div>`).join("")}</div>` : `<div class="card"><div class="empty">No alerts yet.</div></div>`}`);
    }
    if (kind === "switch") {
      const prim = lvLevel(lvAssign().main) === "primary", list = prim ? [["parent", "Parent"], ["teacher", "Teacher"], ["admin", "School Admin"]] : [["parent", "Parent"], ["student", "Student"], ["teacher", "Teacher"], ["admin", "School Admin"]];
      const cur = PR_BASE[S.role] || S.role;
      return sheet(`<b>Switch role</b><span class="sub">You sign in again as the other role. Each role has its own sign-in.</span><div class="card list">${list.map(([k, l]) => `<button type="button" class="row tap" data-v21-role="${k}" ${k === cur ? "disabled" : ""}><span class="main"><span class="title">${l}</span></span>${k === cur ? `<span class="pill g">Current</span>` : I.chev}</button>`).join("")}</div>`);
    }
  }
  // ---------- Taps ----------
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-v21-note],[data-v21-merit],[data-v21-study],[data-v21-cancel],[data-v21-open],[data-v21-week],[data-v21-readall],[data-v21-set],[data-v21-role],[data-v21-photo],[data-v21-readone]");
    if (!el) return;
    const d = el.dataset;
    if (d.v21Readone) { v21Read()[d.v21Readone] = 1; V21.set("sc-v21-read", v21Read()); return; } // the tap still opens the notice
    e.preventDefault(); e.stopImmediatePropagation();
    if (d.v21Note) {
      const [act, i] = d.v21Note.split(":"), n = absNotes()[Number(i)]; if (!n) return;
      n.status = act === "approve" ? "approved" : "refused"; n.decidedBy = (whoAmI() || {}).name || "Form teacher"; n.decidedAt = Date.now();
      const k = findStudent(n.kid);
      if (act === "approve" && n.from <= T11() && T11() <= (n.to || n.from) && S.attendance[k.id] === "absent") S.attendance[k.id] = "excused";
      audit(`Absence note for ${k.name} ${act === "approve" ? "approved" : "not approved"}`);
      const par = parentOf(k); if (par) send(par, `${SCHOOL}: your absence note for ${first(k.name)} (${n.why}) was ${act === "approve" ? "approved. The absence shows as excused" : "not approved. Please message the form teacher"}.`, "Absence note");
      banner({ app: "ScholarHelm JA", title: act === "approve" ? "Note approved" : "Note not approved", body: `${first(k.name)}'s parent has been told.` });
      return refreshTool();
    }
    if (d.v21Photo) { const n = absNotes()[Number(d.v21Photo)]; if (n && n.img) sheet(`<b>Photo of the note</b><img src="${n.img}" alt="Photo of the absence note" style="width:100%;border-radius:14px">`).querySelector(".sso-cancel").textContent = "Done"; return; }
    if (d.v21Merit) { const m = x11Merits().find((x) => x.id === d.v21Merit); if (!m) return; S.x11Merits = x11Merits().filter((x) => x !== m); const k = findStudent(m.kid); audit(`Took back ${plural(m.pts, "merit point")} from ${k ? k.name : ""}`); banner({ app: "ScholarHelm JA", title: "Points taken back", body: `${plural(m.pts, "point")} for ${k ? first(k.name) : ""} removed.` }); return refreshTool(); }
    if (d.v21Study) {
      if (d.v21Study === "undo") { const it = S.v21StudyUndo; if (it) { v11Study().push(it); S.v21StudyUndo = null; audit(`Put back the study list "${it.title}"`); } return refreshTool(); }
      const id = d.v21Study.slice(4), it = v11Study().find((x) => x.id === id); if (!it) return;
      S.v11Study = v11Study().filter((x) => x !== it); S.v21StudyUndo = it; audit(`Deleted the study list "${it.title}" for ${cname(it.classId)}`); return refreshTool();
    }
    if (d.v21Cancel) { const [dt, sl, t] = d.v21Cancel.split("|"); S.bookings = bookings().filter((b) => !(b.date === dt && b.slot === sl && b.teacher === t && b.parentId === S.auth.parent)); audit(`Meeting with ${t} on ${dt} cancelled`); banner({ app: "ScholarHelm JA", title: "Meeting cancelled", body: `${t} has been told.` }); return refreshTool(); }
    if (d.v21Open) { S.v21Open = v21Open().filter((o) => o.id !== d.v21Open); return refreshTool(); }
    if (d.v21Week) { S.v21Week = Math.max(0, (S.v21Week || 0) + Number(d.v21Week)); return refreshTool(); }
    if (d.v21Readall) { docsFor(myPeople().filter(Boolean)).forEach((x) => { v21Read()[x.id] = 1; }); V21.set("sc-v21-read", v21Read()); return render(); }
    if (d.v21Set) return v21Sheet(d.v21Set);
    if (d.v21Role) { closeSheet(); const r = d.v21Role; try { signOut(); } catch (_) { /* fine */ } enterRole(r); return; }
  }, true);
  document.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.v21Lock) V21.set("sc-v21-lockscreen", e.target.checked); });
  // The opened-time rows reuse the parent's booking form; they name their own teacher.
  document.addEventListener("click", (e) => { const el = e.target.closest && e.target.closest("[data-v21-teacher]"); if (!el) return; const sel = $("#mb-teacher"); if (sel) { [...sel.options].forEach((o) => { if (o.value.replace(/ \(form teacher\)$/, "") === el.dataset.v21Teacher) sel.value = o.value; }); if (sel.value.replace(/ \(form teacher\)$/, "") !== el.dataset.v21Teacher) { const o = document.createElement("option"); o.value = o.textContent = el.dataset.v21Teacher; sel.appendChild(o); sel.value = o.value; } } }, true);
  const v21Render0 = render;
  render = function () { v21Render0(); v21SettingsRows(); };
  // ---------- Term report: principal's comment, Print, Download PDF after "Confirm it's you" ----------
  const v21Rc0 = reportCardHtml;
  reportCardHtml = function (k) {
    let h = v21Rc0(k); if (!k) return h;
    const pc = ((S.v21Principal || {})[k.id]) || `${first(k.name)} has had a steady term. Keep up the good work in the new year.`;
    h = h.replace(/<p class="rc-note">/, `<div class="rc-comment"><span>Principal's comment</span><p>${esc(pc)}</p><b>The Principal</b></div><p class="rc-note">`);
    const dl = V21.get("sc-v21-downloads", []).filter((x) => x.kid === k.id);
    return h + `<div class="tool-actions v21-rc-acts"><button type="button" class="btn gray small" data-v21-rc="print:${esc(k.id)}">Print</button><button type="button" class="btn filled small" data-v21-rc="pdf:${esc(k.id)}">Download PDF</button></div>
      ${dl.length ? `<p class="footnote">Downloaded ${plural(dl.length, "time")}; the last was ${fmtDate(v21Day(dl[0].at), true)} at ${fmtTime(new Date(dl[0].at))}. Each download is recorded.</p>` : `<p class="footnote">Each download is recorded, and you confirm it's you first.</p>`}`;
  };
  function v21RcPage(k, pdf) {
    const name = `${first(k.name).toLowerCase()}-term-1-report.pdf`;
    return `<div class="v21-print"><div class="v21-paper">${v21Rc0(k).replace(/<p class="rc-note">/, `<div class="rc-comment"><span>Principal's comment</span><p>${esc(((S.v21Principal || {})[k.id]) || `${first(k.name)} has had a steady term. Keep up the good work in the new year.`)}</p><b>The Principal</b></div><p class="rc-note">`)}</div>
      ${pdf ? `<div class="card pad"><b>Saved as ${esc(name)}</b><span class="sub">A4, one page. In the app the file goes to your Downloads; this preview shows the page instead of making a file.</span></div>` : `<button type="button" class="btn filled big" data-v21-rc="doprint:${esc(k.id)}">Print</button>`}</div>`;
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-v21-rc]"); if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const [act, id] = el.dataset.v21Rc.split(":"), k = findStudent(id); if (!k) return;
    if (act === "doprint") { try { window.print(); } catch (_) { /* no printer */ } return; }
    if (act === "print") return openPanel("Print Preview", v21RcPage(k, false));
    window.auConfirm(`Download ${first(k.name)}'s term report`, () => {
      const all = V21.get("sc-v21-downloads", []); all.unshift({ kid: k.id, at: Date.now(), by: (whoAmI() || {}).name || "" }); V21.set("sc-v21-downloads", all.slice(0, 50));
      audit(`Downloaded the term report PDF for ${k.name}`);
      openPanel("Term Report PDF", v21RcPage(k, true));
    });
  }, true);
