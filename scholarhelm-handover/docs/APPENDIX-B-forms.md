# Appendix B: every form (generated from the source)

| Form id | Rendered at (js line) | Submitted by (js line: code) |
|---|---|---|
| `act-form` | 2428 | 8666: `if (e.target.id === "act-form") actSubmit(e.target);` |
| `an-form` | 5451 | 8636: `"an-form": (f) => { const v = Object.fromEntries(new FormData(f).entries()); absNotes().unshift({ kid: v.kid, from: v.from, to: v.to \|\| v.from, why: v.why, img: S.photo11 \|\| null, by: whoAmI() ? whoAmI().name : "Parent", at: Date.` |
| `ann-form` | 6880 | 6910: `if (f.id === "ann-form") {` |
| `any-form` | 7351 | 8668: `if (e.target.id === "any-form") anySubmit(e.target);` |
| `as-form` | 3897 | 8596: `if (f.id === "as-form") { const [sub] = meTeacher(), cid = activeClasses().some((c) => c.id === S.gbClass) ? S.gbClass : activeClasses()[0].id;` |
| `ask-form` | 3664 | 8646: `if (e.target.id === "ask-form") { e.preventDefault(); return ask(e.target.q.value); }` |
| `auth-form` | 6243 | 8662: `if (e.target.id === "auth-form") { e.preventDefault(); return authSubmit(e.target); }` |
| `auth-form-pin` | 6291 | 8663: `if (e.target.id === "auth-form-pin") { e.preventDefault(); const f = e.target; f.querySelector("#auth-error-pin").id = "auth-error"; const r = authSubmit(f); const er = f.querySelector("#auth-error"); if (er) er.id = "auth-error-p` |
| `case-form` | 4612 | 8585: `if (id === "case-form") { if (!(v.text \|\| "").trim()) return; const c = cases()[v.kid] \|\| (cases()[v.kid] = { since: todayISO(), notes: [] }); c.notes.push({ date: todayISO(), text: v.text.trim() }); return secRefresh(); }` |
| `contract-form` | 4591 | 8584: `if (id === "contract-form") { if (!(v.goals \|\| "").trim()) return; (S.contracts \|\| (S.contracts = [])).unshift({ id: "co" + Date.now(), kid: v.kid, goals: v.goals.trim(), support: (v.support \|\| "").trim(), date: todayISO(), signed` |
| `correct-form` | 8196 | 8623: `"correct-form": (f) => { const t = (f.text.value \|\| "").trim(); if (!t) return formError("correct-error", "Say what's wrong."); (S.corrections \|\| (S.corrections = [])).unshift({ at: Date.now(), from: whoAmI() ? whoAmI().name : "Pa` |
| `cover-code-form` | 6313 | 8614: `if (f.id === "cover-code-form") { const c = (S.covers \|\| []).find((x) => x.code === (v.code \|\| "").trim().toUpperCase() && daysUntil(addDays(x.from, x.days)) >= 0);` |
| `cover-form` | 4132 | 8608: `if (f.id === "cover-form") { if (!(v.sub \|\| "").trim()) return formError("cover-error", "Type the cover teacher's name.");` |
| `cpset-form` | 4667 | 8652: `if (e.target.id === "cpset-form") { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target).entries()); if (!(v.hotline \|\| "").trim()) return;` |
| `doc-form` | 5886 | See the submit listener (search for the id) |
| `dpo-form` | 5244 | 8624: `"dpo-form": (f) => { const v = Object.fromEntries(new FormData(f).entries()); S.dpo = { name: v.name.trim(), email: v.email.trim(), phone: v.phone.trim() }; audit('Data protection officer set to ${S.dpo.name}'); banner({ app: "Sch` |
| `drv-form` | 6796 | 8673: `if (e.target.id === "drv-form") {` |
| `email-form` | 6232 | 8661: `if (e.target.id === "email-form") { e.preventDefault(); return emailSubmit(e.target); }` |
| `ev-form` | 6886 | 6917: `} else if (f.id === "ev-form") {` |
| `ex-form` | 3984 | 8600: `if (f.id === "ex-form") { if (!v.date \|\| !v.time) return formError("ex-error", "Choose the date and start time.");` |
| `ext-form` | 4679 | 8588: `if (id === "ext-form") { (S.extRefs \|\| (S.extRefs = [])).unshift({ kid: v.kid, svc: v.svc, follow: v.follow, done: false }); audit('External referral: ${v.svc}'); return secRefresh(); }` |
| `fb-form` | 5012 | 8620: `const sf = { "fb-form": (f) => { const v = Object.fromEntries(new FormData(f).entries()); if (!(v.text \|\| "").trim()) return formError("fb-error", "Type your idea or problem."); const list = ls.get("sc-feedback", []); list.unshift` |
| `g-form` | 7274 | 8670: `if (e.target.id === "g-form") guardianSubmit(e.target);` |
| `gate-form` | 5566 | 8640: `if (e.target.id === "gate-form") { e.preventDefault(); return gateSubmit(e.target, false); }` |
| `gl-form` | 4623 | 8587: `if (id === "gl-form") { if (!(v.topic \|\| "").trim()) return; (S.gLessons \|\| (S.gLessons = [])).push({ cls: v.cls, topic: v.topic.trim(), date: todayISO() }); audit('Guidance lesson for ${cname(v.cls)}: ${v.topic.trim()}'); return ` |
| `inc-form` | 4562 | 8576: `if (id === "inc-form") { const pts = INC_TYPES.find((x) => x[0] === v.type)[1], k = findStudent(v.kid), before = pointsOf(k.id);` |
| `leave-form` | 5540 | 8628: `"leave-form": (f) => { const v = Object.fromEntries(new FormData(f).entries()); staffAway().push({ name: S.auth.teacher, why: v.why, days: Number(v.days), ok: false }); audit('${S.auth.teacher} reported: ${v.why} (${v.days} day${v` |
| `lf-form` | 5503 | 8637: `"lf-form": (f) => { const v = Object.fromEntries(new FormData(f).entries()); if (!(v.what \|\| "").trim()) return formError("lf-error", "Say what the item is."); lostItems().unshift({ id: "lf" + Date.now(), what: v.what.trim(), wher` |
| `mb-form` | 8212 | 8639: `"mb-form": (f) => { const [d, sl, t, kid] = f.dataset.slot.split("\|"), p = S.parents.find((x) => x.id === S.auth.parent); bookings().push({ date: d, slot: sl, teacher: t, kid, parentId: p.id, parent: S.guardian ? S.guardian.name :` |
| `meet-form` | 4703 | 8589: `if (id === "meet-form") { const acts = (v.actions \|\| "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [t, o] = l.split("\|"); return { text: t.trim(), owner: (o \|\| "").trim() \|\| "Team", done: false }; });` |
| `mine-form` | 6449 | 8667: `if (e.target.id === "mine-form") mineSubmit(e.target);` |
| `ndoc-form` | 6895 | 8672: `if (["ann-form", "ev-form", "ndoc-form"].includes(e.target.id)) noticeSubmit(e.target);` |
| `ob-form` | 7058 | 8691: `if (e.target.id === "ob-form") obSubmit(e.target);` |
| `pd-form` | 4196 | 8607: `if (f.id === "pd-form") { if (!(v.what \|\| "").trim() \|\| !(Number(v.hours) > 0)) return; ((S.pdLog \|\|= {})[meName()] \|\|= []).unshift({ what: v.what.trim(), hours: Number(v.hours), date: todayISO() }); return refreshTool(); }` |
| `pkid-form` | 7436 | 8647: `if (e.target.id === "pkid-form") { e.preventDefault(); return pkIdLookup(e.target.no.value); }` |
| `post-form` | 3037 | 8669: `if (e.target.id === "post-form") postSubmit(e.target);` |
| `pp-add` | 3727 | 8605: `if (f.id === "pp-add") { if (!(v.title \|\| "").trim()) return; (S.papers \|\| (S.papers = [])).unshift({ exam: S.ppExam \|\| "CSEC", sub: $("#pp-sub").value, title: v.title.trim(), year: v.year, by: meName(), link: (v.link \|\| "").trim(` |
| `pu-form` | 5399 | 8631: `"pu-form": (f) => { const v = Object.fromEntries(new FormData(f).entries()), p = S.parents.find((x) => x.id === S.auth.parent), ad = approvedAdults(p); let adult = ad[Number(v.adult)], status = "approved";` |
| `pw-form` | 5271 | 8622: `"reset-form": resetSubmit, "tfa-form": tfaSubmit, "rv-form": rvSubmit, "pw-form": pwSubmit,` |
| `qp-form` | 4073 | 8603: `if (f.id === "qp-form") { S.qpDraft = { sub: v.sub, topics: v.topics \|\| "", diff: v.diff, type: v.type, n: Number(v.n) }; return genPaper(); }` |
| `rec-form` | 6726 | 8671: `if (e.target.id === "rec-form") recordSubmit(e.target);` |
| `refer-form` | 4708 | 8591: `if (id === "refer-form") { if (!(v.reason \|\| "").trim()) return; referrals().push({ id: "rf" + Date.now(), kid: v.kid, from: meName(), reason: v.reason.trim(), urgency: v.urgency, at: Date.now(), status: "new" }); audit('Referred ` |
| `reg-form` | 2761 | 8665: `if (e.target.id === "reg-form") registerStudent(e.target);` |
| `relief-form` | 6808 | 8689: `if (e.target.id === "relief-form") { const v = Object.fromEntries(new FormData(e.target).entries()); if ((v.name \|\| "").trim().split(/\s+/).length < 2 \|\| !/\d{7}/.test((v.phone \|\| "").replace(/\D/g, ""))) return formError("relief-` |
| `report-form` | 3060 | 8694: `if (e.target.id === "report-form") reportSubmit(e.target);` |
| `reset-form` | 5059 | 8622: `"reset-form": resetSubmit, "tfa-form": tfaSubmit, "rv-form": rvSubmit, "pw-form": pwSubmit,` |
| `roster-form` | 6977 | 8693: `if (e.target.id === "roster-form") rosterSubmit(e.target);` |
| `rv-form` | 5160 | 8622: `"reset-form": resetSubmit, "tfa-form": tfaSubmit, "rv-form": rvSubmit, "pw-form": pwSubmit,` |
| `sa-admin-form` | 4472 | 8656: `if (e.target.id === "sa-admin-form") { e.preventDefault(); const q = e.target.q.value.trim(); if (q) schoolAsk(q); return; }` |
| `sa-ask` | 4290 | 8657: `if (e.target.id === "sa-ask") { e.preventDefault(); const a = saState(), w = e.target.what.value.trim(); if (!w) return formError("sa-ask-error", "Type what you'd like S Automation to do.");` |
| `sa-run` | 4298 | 8659: `if (e.target.id === "sa-run") { e.preventDefault(); const a = saState(); a.title = e.target.title.value.trim() \|\| a.what.slice(0, 60); a.text = e.target.text.value; if (S.upl.sa && S.upl.sa.busy) return formError("sa-run-error", "` |
| `sess-form` | 4615 | 8586: `if (id === "sess-form") { (S.sessions \|\| (S.sessions = [])).unshift({ kind: v.kind, who: v.kid ? findStudent(v.kid).name : v.group \|\| "Group", date: v.date, time: v.time, topic: v.topic \|\| "" }); audit('Guidance session booked (${` |
| `signin-form` | 2834 | 8695: `if (e.target.id === "signin-form") signIn(e.target);` |
| `sn-form` | 5328 | 8629: `"sn-form": (f) => { const v = Object.fromEntries(new FormData(f).entries()); if (!(v.title \|\| "").trim()) return formError("sn-error", "Give the notice a title."); const n = { id: "sn" + Date.now(), title: v.title.trim(), body: (v` |
| `staff-form` | 4109 | 8604: `if (f.id === "staff-form") { if (!(v.text \|\| "").trim()) return formError("staff-error", "Write your message first."); S.staffPosts.unshift({ at: Date.now(), by: meName(), text: v.text.trim(), link: (v.link \|\| "").trim() }); retur` |
| `sup-email-form` | 5647 | 8641: `if (e.target.id === "sup-email-form") { e.preventDefault(); return supportEmail(e.target); }` |
| `support-form` | 5652 | 8621: `"support-form": (f) => { const t = (f.text.value \|\| "").trim(); if (t) supportSend(t); },` |
| `sv-form` | 5513 | 8638: `"sv-form": (f) => { const v = Object.fromEntries(new FormData(f).entries()), opts = (v.opts \|\| "").split(",").map((x) => x.trim()).filter(Boolean); if (!(v.q \|\| "").trim() \|\| opts.length < 2) return formError("sv-error", "Type a q` |
| `temp-form` | 5231 | 8625: `"temp-form": (f) => { const v = Object.fromEntries(new FormData(f).entries()); if ((v.name \|\| "").trim().split(/\s+/).length < 2) return formError("temp-error", "Type the substitute's full name."); const cl = getClass(v.cls), days` |
| `tfa-form` | 5109 | 8622: `"reset-form": resetSubmit, "tfa-form": tfaSubmit, "rv-form": rvSubmit, "pw-form": pwSubmit,` |
| `ttreq-form` | 4256 | 8649: `if (e.target.id === "ttreq-form") { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target).entries()); if (!(v.text \|\| "").trim()) return formError("ttreq-error", "Say what change you need.");` |
| `tutor-form` | 3748 | 8648: `if (e.target.id === "tutor-form") { e.preventDefault(); const q = e.target.q.value.trim(); if (!q) return; e.target.q.value = ""; const t = tutorState(); return tutorAsk(q, t.mode === "practice" && (t.local \|\| t.msgs.length) ? "an` |
| `vis-form` | 5419 | 8635: `"vis-form": (f) => { const v = Object.fromEntries(new FormData(f).entries()); if ((v.name \|\| "").trim().split(/\s+/).length < 2) return formError("vis-error", "Type the visitor's full name."); visitors().unshift({ id: "v" + Date.n` |
| `ws-form` | 4190 | 8606: `if (f.id === "ws-form") { if (!(v.title \|\| "").trim()) return; S.workshops.push({ id: "ws" + Date.now(), title: v.title.trim(), date: v.date, time: "2:30 pm", place: "School", hours: Number(v.hours) \|\| 1, by: meName(), reg: {} });` |
