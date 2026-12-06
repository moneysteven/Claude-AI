# Appendix A: every button and action (generated from the source)

Each row is one `data-*` attribute the app puts on buttons, links, switches or inputs. The **Where it is set** column gives the first JavaScript line (in `app.js`, i.e. the code between `<script>` and `</script>`) that renders it. The **What happens** column is the first handler line that reads it (click, change, input or submit listener). Line numbers are 1-based within the script; add 1471 to get the line in the full HTML file.

| Attribute | Where it is set (js line) | What happens (handler, js line: code) |
|---|---|---|
| `data-acc` | 6542 | 6554: `el.addEventListener("click", (e) => { const a = e.target.closest("[data-acc]"); if (a) pick(a.dataset.acc); else if (e.target.closest(".sso-cancel") \|\| e.target === el) close(); });` |
| `data-acc-level` | 5229 | 8715: `if (e.target.dataset.accLevel) { setAccess(e.target.dataset.accLevel, { level: e.target.value }); audit('Access for ${e.target.dataset.accLevel} set to ${e.target.value}'); return refreshTool(); }` |
| `data-acc-on` | 5230 | 8714: `if (e.target.dataset.accOn) { const n = e.target.dataset.accOn; setAccess(n, { off: !e.target.checked }); audit('${e.target.checked ? "Turned on" : "Turned off"} access for ${n}'); banner({ app: "ScholarHelm JA", title: e.target.c` |
| `data-accent` | 7288 | 8384: `if (el.dataset.accent) { if (navigator.vibrate) navigator.vibrate(6); return setLook({ accent: el.dataset.accent }); }` |
| `data-act-parish` | 2420 | 8301: `if (el.dataset.actParish) { S.act.parish = null; LOC = {}; saveLoc(); return render(); }` |
| `data-act-resend` | 2443 | 8303: `if (el.dataset.actResend) { const a = S.act, st = findStudent(a.id); a.code = String(100000 + Math.floor(Math.random() * 900000)); return banner({ app: "Messages", title: "ScholarHelm JA", body: '${first(st.name)}'s new code is ${` |
| `data-act-school-change` | 2429 | 8302: `if (el.dataset.actSchoolChange) { S.act.school = null; return render(); }` |
| `data-act-start` | 2693 | 8297: `if (el.dataset.actStart) { S.act = { step: 1 }; return stuGo("activate"); }` |
| `data-an-photo` | 5454 | 8706: `if (e.target.dataset.anPhoto \|\| e.target.dataset.lfPhoto) { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const c = docu` |
| `data-any-student` | 7356 | 8290: `if (el.dataset.anyStudent) { enterRole("student", true); S.stu.view = "signin"; render(); window.scrollTo(0, 0); return; }` |
| `data-as-del` | 3905 | 8004: `if (d.asDel) { S.assess = S.assess.filter((x) => x.id !== d.asDel); return rerenderKeepScroll(), true; }` |
| `data-as-id` | 3903 | 8617: `document.addEventListener("toggle", (e) => { const t = e.target; if (t.dataset && t.dataset.asId) { if (t.open) S.asOpen = t.dataset.asId; else if (S.asOpen === t.dataset.asId) S.asOpen = null; } }, true);` |
| `data-as-pub` | 3905 | 8000: `if (d.asPub) { const a = S.assess.find((x) => x.id === d.asPub); if (!a.published) { a.published = true; const studs = S.students.filter((k) => k.classId === a.classId && a.scores[k.id] != null);` |
| `data-as-score` | 3904 | 8828: `if (t.dataset.asScore) { const [aid, sid] = t.dataset.asScore.split("\|"), a = S.assess.find((x) => x.id === aid); if (t.value === "") delete a.scores[sid]; else a.scores[sid] = Math.max(0, Math.min(a.outOf, Number(t.value))); retu` |
| `data-ask` | 1782 | 8030: `if (d.ask !== undefined && d.ask) { if (S.tab !== "home") { S.ask = { q: d.ask }; go("home"); } setTimeout(() => { const f = $("#ask-form"); if (f) { f.q.value = d.ask; f.scrollIntoView({ behavior: reduced ? "auto" : "smooth", blo` |
| `data-assign-driver` | 6780 | 8753: `if (e.target.dataset.assignDriver) { const b = bus(e.target.dataset.assignDriver), name = e.target.value, from = b.driver; if (name === from) return;` |
| `data-assign-stop` | 6790 | 8757: `if (e.target.dataset.assignStop) { const k = findStudent(e.target.dataset.assignStop), b = bus(k.busId), v = e.target.value, p = parentOf(k);` |
| `data-att-msg` | 6705 | 8256: `if (el.dataset.attMsg) { const k = findStudent(el.dataset.attMsg), p = parentOf(k); send(p, '${SCHOOL}: Good day ${p.name}, ${first(k.name)} has missed or been late for several days recently. Please call the school office at 876-5` |
| `data-auth-restart` | 6260 | 8388: `if (el.dataset.authRestart) { S.authCode = null; return render(); }` |
| `data-back-home` | 7899 | 8241: `const target = el.dataset.scroll; go(el.dataset.go, !!el.dataset.backHome);` |
| `data-bin-purge` | 5237 | 8201: `if (el.dataset.binPurge) { const x = bin().find((y) => y.id === el.dataset.binPurge); if (S.role !== "admin") return; S.bin = bin().filter((y) => y !== x); audit('Permanently deleted ${x.label}'); return refreshTool(); }` |
| `data-bin-restore` | 5237 | 8200: `if (el.dataset.binRestore) { const x = bin().find((y) => y.id === el.dataset.binRestore); S.bin = bin().filter((y) => y !== x); (S.binRestore[x.id] \|\| (() => {}))(); audit('Restored ${x.label} from Recently deleted'); banner({ app` |
| `data-bio-enroll` | 2570 | 8391: `if (el.dataset.bioEnroll) return bioEnroll(findStudent(el.dataset.bioEnroll));` |
| `data-bio-off` | 2856 | 8397: `if (el.dataset.bioOff) { const all = bioLoad(); delete all[el.dataset.bioOff]; bioSave(all); banner({ app: "ScholarHelm JA", title: '${bioName()} is off', body: "Sign in with your ID and PIN next time." }); return rerenderKeepScro` |
| `data-bio-signin` | 2564 | 8392: `if (el.dataset.bioSignin) return bioSignIn();` |
| `data-bio-skip` | 2570 | 8396: `if (el.dataset.bioSkip) { S.bioSkip = true; return rerenderKeepScroll(); }` |
| `data-bioa-enroll` | 2663 | 8394: `if (el.dataset.bioaEnroll) return bioaEnroll();` |
| `data-bioa-offer` | 2662 | No direct handler: used for styling, as a value carrier read by a parent handler, or by CSS |
| `data-bioa-signin` | 2649 | 8393: `if (el.dataset.bioaSignin) return bioaSignIn(el.dataset.bioaSignin);` |
| `data-bioa-skip` | 2663 | 8395: `if (el.dataset.bioaSkip) return bioaSkip();` |
| `data-bioa-sw` | 2670 | 8716: `if (e.target.dataset.bioaSw) { return e.target.checked ? bioaEnroll() : bioaOff(e.target.dataset.bioaSw); }` |
| `data-bk` | 5496 | 8216: `if (el.dataset.bk) { const b = roomBook(), me = meNameX(); if (b[el.dataset.bk] === me) delete b[el.dataset.bk]; else if (!b[el.dataset.bk]) { b[el.dataset.bk] = me; audit('Booked ${el.dataset.bk.replace(/\\|/g, " · P").replace(/ ·` |
| `data-board` | 2029 | 8329: `if (el.dataset.board) { const k = findStudent(el.dataset.board); delete S.noShow[k.id]; scan(k, "on"); return renderRoute(true); }` |
| `data-board-copy` | 5351 | 8210: `if (el.dataset.boardCopy) return copyText($("#board-doc").innerText, "The board pack");` |
| `data-board-dl` | 5351 | 8209: `if (el.dataset.boardDl) { const html = '<!doctype html><meta charset="utf-8"><title>Board pack<\/title><body style="font-family:system-ui;max-width:760px;margin:24px auto;line-height:1.5">${$("#board-doc").innerHTML}</body>'; audi` |
| `data-bold-sw` | 7307 | 8813: `if (e.target.dataset.boldSw) return setLook({ bold: e.target.checked });` |
| `data-cal-dl` | 5545 | 8203: `if (el.dataset.calDl) return calSync();` |
| `data-career` | 3824 | 7998: `if (d.career !== undefined) { S.careerOpen = d.career \|\| null; refreshTool(); $("#panel-body").scrollTop = 0; return true; }` |
| `data-case-close` | 4613 | 8069: `if (d.caseClose) { delete cases()[d.caseClose]; secRefresh(); return true; }` |
| `data-class` | 7537 | 8400: `const pre = '${el.dataset.class}\|${el.dataset.wd}\|';` |
| `data-cm-again` | 3509 | 8048: `if (d.cmAgain) { const c = (S.repComments[d.cmAgain] \|\|= { v: 0 }); c.v = (c.v \|\| 0) + 1; c.edited = false; c.ok = false; refreshTool(); return true; }` |
| `data-cm-all` | 3505 | 8050: `if (d.cmAll) { S.students.filter((x) => x.classId === d.cmAll).forEach((k) => { const c = (S.repComments[k.id] \|\|= { v: 0 }), ta = $('[data-cm-text="${k.id}"]'); c.text = ta ? ta.value : commentFor(k, c.v, S.cmLen); c.edited = tru` |
| `data-cm-ok` | 3509 | 8049: `if (d.cmOk) { const k = findStudent(d.cmOk), c = (S.repComments[d.cmOk] \|\|= { v: 0 }), ta = $('[data-cm-text="${d.cmOk}"]'); c.text = ta ? ta.value : commentFor(k, c.v, S.cmLen); c.edited = true; c.ok = !c.ok; c.by = whoAmI() ? wh` |
| `data-cm-text` | 3508 | 8049: `if (d.cmOk) { const k = findStudent(d.cmOk), c = (S.repComments[d.cmOk] \|\|= { v: 0 }), ta = $('[data-cm-text="${d.cmOk}"]'); c.text = ta ? ta.value : commentFor(k, c.v, S.cmLen); c.edited = true; c.ok = !c.ok; c.by = whoAmI() ? wh` |
| `data-con-check` | 4600 | 8067: `if (d.conCheck) { const c = S.contracts.find((x) => x.id === d.conCheck), n = $('#con-note-${c.id}'); c.checks.unshift({ date: todayISO(), rating: Number($('#con-rate-${c.id}').value), note: n ? n.value : "" }); secRefresh(); retu` |
| `data-con-sign` | 4598 | 8066: `if (d.conSign) { const [id, w] = d.conSign.split("\|"), c = S.contracts.find((x) => x.id === id); c.signed[w] = !c.signed[w]; secRefresh(); return true; }` |
| `data-consent` | 5200 | 8194: `if (el.dataset.consent) { ls.set("sc-consent", { ...ls.get("sc-consent", {}), [consentKey()]: Date.now() }); audit("Parent gave consent under the Data Protection Act"); banner({ app: "ScholarHelm JA", title: "Thank you", body: "Yo` |
| `data-copy` | 1661 | 8487: `if (d.copy) {` |
| `data-correct` | 5203 | 8196: `if (el.dataset.correct) return sheet('<b>Ask for a correction</b><span class="sub">Tell the school what's wrong. They must reply and fix it.</span><form id="correct-form" class="group" novalidate><textarea class="ios" name="text" ` |
| `data-cover-enter` | 6314 | 8026: `if (d.coverEnter) { S.coverEntry = true; render(); setTimeout(() => { const i = $("#cover-code-form input"); if (i) i.focus(); }, 50); return true; }` |
| `data-cover-open` | 4130 | 8025: `if (d.coverOpen !== undefined) { S.coverOpen = d.coverOpen \|\| null; refreshTool(); $("#panel-body").scrollTop = 0; return true; }` |
| `data-cp-reset` | 4673 | 8071: `if (d.cpReset) { S.cpContacts = { ...CP_DEFAULT, confirmed: null }; refreshTool(); return true; }` |
| `data-cp-save` | 4660 | 8072: `if (d.cpSave) { const r = S.cpDraft; (S.cpReports \|\| (S.cpReports = [])).unshift({ kid: r.kid \|\| kidsAll()[0].id, date: todayISO(), ref: ($("#cp-ref") \|\| {}).value \|\| "" }); audit("Child protection report recorded (details kept by` |
| `data-cp-step` | 4658 | 8726: `if (e.target.dataset.cpStep) { const r = S.cpDraft \|\| (S.cpDraft = { steps: {} }); if (e.target.checked) r.steps[e.target.dataset.cpStep] = 1; else delete r.steps[e.target.dataset.cpStep]; r.ref = ($("#cp-ref") \|\| {}).value \|\| r.r` |
| `data-cu` | 4020 | 8738: `if (e.target.dataset.cu) { const c = S.covered \|\| (S.covered = {}); if (e.target.checked) c[e.target.dataset.cu] = { date: todayISO(), by: meName() }; else delete c[e.target.dataset.cu]; return refreshTool(); }` |
| `data-d-mins` | 2055 | 8306: `if (el.dataset.dReason \|\| el.dataset.dMins) { const box = el.closest(".sso-box"); $$(el.dataset.dReason ? "[data-d-reason]" : "[data-d-mins]", box).forEach((c) => c.setAttribute("aria-pressed", String(c === el))); if (el.dataset.d` |
| `data-d-reason` | 2054 | 8306: `if (el.dataset.dReason \|\| el.dataset.dMins) { const box = el.closest(".sso-box"); $$(el.dataset.dReason ? "[data-d-reason]" : "[data-d-mins]", box).forEach((c) => c.setAttribute("aria-pressed", String(c === el))); if (el.dataset.d` |
| `data-d-send` | 2057 | 8307: `if (el.dataset.dSend) {` |
| `data-dev-out` | 5142 | 8193: `if (el.dataset.devOut) { const me = bioIdentity() \|\| { key: "student:" + S.stu.signedIn }, all = ls.get("sc-devices", {}); const gone = (all[me.key] \|\| []).filter((d) => !d.me && (el.dataset.devOut === "others" \|\| d.id === el.data` |
| `data-doc` | 5855 | 8354: `if (el.dataset.doc) return openDoc(el.dataset.doc);` |
| `data-doc-form` | 5886 | 7139: `const [did, kid] = f.dataset.docForm.split("\|"), d = S.docs.find((x) => x.id === did), v = Object.fromEntries(new FormData(f).entries());` |
| `data-dv` | 1581 | 8305: `if (el.dataset.dv) return driverAction(el.dataset.dv);` |
| `data-em-done` | 6626 | 8254: `if (el.dataset.emDone) { const e = S.emergencies.find((x) => x.id === el.dataset.emDone); e.resolved = true; audit('Emergency on ${bus(e.busId).number} marked resolved'); return rerenderKeepScroll(); }` |
| `data-em-tell` | 6626 | 8255: `if (el.dataset.emTell) { const e = S.emergencies.find((x) => x.id === el.dataset.emTell), b = bus(e.busId); everyoneOn(b).forEach((p) => send(p, '${SCHOOL}: ${b.number} has stopped because of a ${e.kind.toLowerCase()}. All student` |
| `data-email-cancel` | 6237 | 8390: `if (el.dataset.emailCancel) { S.authEmail = null; return render(); }` |
| `data-ev-del` | 6894 | 8258: `if (el.dataset.evDel) { S.events = S.events.filter((e) => e.id !== el.dataset.evDel); return rerenderKeepScroll(); }` |
| `data-ex-copy` | 3997 | 8022: `if (d.exCopy) { copyText((S.exSched \|\| []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map((x) => '${fmtDate(x.date, true)} ${x.time} · ${gradeShort(x.grade)} · ${x.sub} ${x.paper} · ${x.mins} min · ${` |
| `data-ex-del` | 3996 | 8018: `if (d.exDel) { S.exSched = S.exSched.filter((y) => y.id !== d.exDel); refreshTool(); return true; }` |
| `data-ex-res` | 3996 | 8016: `if (d.exRes) { const x = S.exSched.find((y) => y.id === d.exRes), a = examToAssess(x); if (S.role !== "teacher") { banner({ app: "ScholarHelm JA", title: "Results", body: "Subject teachers enter exam results in Grades, Tests & Exa` |
| `data-ex-share` | 3997 | 8019: `if (d.exShare) { S.exSched.forEach((x) => { x.shared = true; if (!S.events.some((e) => e.exId === x.id)) S.events.push({ id: "ev" + x.id, exId: x.id, date: x.date, type: "exam", title: '${x.sub} ${x.paper}', time: x.time, place: x` |
| `data-ext-done` | 4680 | 8073: `if (d.extDone) { S.extRefs[Number(d.extDone)].done = true; secRefresh(); return true; }` |
| `data-fee-auto` | 4743 | 8729: `if (e.target.dataset.feeAuto) { S.feeAuto = e.target.checked; return; }` |
| `data-fee-f` | 3578 | 8740: `if (e.target.dataset.feeF) { S.feeDraft[e.target.dataset.feeM ? "mlabel" : e.target.dataset.feeF] = e.target.value; return; }` |
| `data-fee-m` | 3580 | 8740: `if (e.target.dataset.feeF) { S.feeDraft[e.target.dataset.feeM ? "mlabel" : e.target.dataset.feeF] = e.target.value; return; }` |
| `data-fee-mark` | 4744 | 8077: `if (d.feeMark) { fees()[d.feeMark] = { amt: FEE, at: Date.now(), via: "Bursary", ref: "B" + Math.floor(1000 + Math.random() * 8999) }; audit('Auxiliary fee paid at the bursary for ${findStudent(d.feeMark).name}'); secRefresh(); re` |
| `data-fee-remind` | 4743 | 8076: `if (d.feeRemind) { const un = kidsAll().filter((k) => !fees()[k.id]); un.forEach((k) => { const p = parentOf(k); if (p) send(p, '${SCHOOL}: ${p.name}, a reminder about the ${jmd(FEE)} auxiliary fee (contribution) for ${first(k.nam` |
| `data-fee-send` | 3582 | 8058: `if (d.feeSend) { sendFees(); return true; }` |
| `data-feedback` | 5039 | 8186: `if (el.dataset.feedback) return feedbackSheet();` |
| `data-forgot` | 5081 | 8189: `if (el.dataset.forgot) { S.reset = { step: 1 }; return forgotSheet(); }` |
| `data-g-del` | 7272 | 8365: `if (el.dataset.gDel !== undefined) { const p = S.parents.find((x) => x.id === S.auth.parent); const g = p.guardians.splice(Number(el.dataset.gDel), 1)[0]; banner({ app: "ScholarHelm JA", title: '${g.name} removed', body: "They won` |
| `data-g-menu` | 5723 | 5787: `if (d.gMenu) { stopTimer(); S.game = { view: "menu" }; refreshTool(); return true; }` |
| `data-g-new` | 5727 | 5786: `if (d.gNew) { gameStart(d.gNew); return true; }` |
| `data-g-revoke` | 6718 | 8247: `if (el.dataset.gVerify \|\| el.dataset.gRevoke) {` |
| `data-g-show` | 5757 | 5815: `if (d.gShow && g.view === "scramble") { g.built = g.word.split("").map((c) => ({ c })); g.over = true; g.shown = true; g.streak = 0; refreshTool(); return true; }` |
| `data-g-undo` | 5757 | 5814: `if (d.gUndo && g.view === "scramble") { const l = g.built.pop(); if (l) l.used = false; refreshTool(); return true; }` |
| `data-g-verify` | 6718 | 8247: `if (el.dataset.gVerify \|\| el.dataset.gRevoke) {` |
| `data-gate-out` | 5579 | 8222: `if (el.dataset.gateOut) { const v = gateLog().find((x) => x.id === el.dataset.gateOut); v.out = Date.now(); audit('Gate: ${v.name} signed out'); banner({ app: "ScholarHelm JA", title: '${first(v.name)} signed out', body: '${fmtTim` |
| `data-gate-refuse` | 5577 | 8221: `if (el.dataset.gateRefuse) return gateSubmit(el.closest("form"), true);` |
| `data-gb` | 7597 | 8776: `if (e.target.dataset.gb) {` |
| `data-gb-file` | 7616 | 8748: `if (e.target.dataset.gbFile) return gbFile(e.target);` |
| `data-gb-grade` | 7598 | 8844: `const v = Number(t.value), g = $('[data-gb-grade="${t.dataset.gb.split("\|")[0]}"]');` |
| `data-gb-import-apply` | 7612 | 8343: `if (el.dataset.gbImportApply) {` |
| `data-gb-import-cancel` | 7612 | 8342: `if (el.dataset.gbImportCancel) { S.gbImport = null; return rerenderKeepScroll(); }` |
| `data-gb-paste` | 7618 | 8341: `if (el.dataset.gbPaste) { const txt = ($("#gb-paste") \|\| {}).value \|\| ""; if (!txt.trim()) return formError("gb-imp-error", "Paste some rows first."); const r = readMarks(parseTable(txt), "Pasted marks"); if (r.err) return formErr` |
| `data-gk` | 5748 | 5803: `if (d.gk && g.view === "math" && !g.over) {` |
| `data-gl` | 5756 | 5809: `if (d.gl !== undefined && g.view === "scramble" && !g.over) {` |
| `data-gm-l` | 5725 | 5788: `if (d.gmL !== undefined && !g.over) { g.pick = d.gmL; g.bad = null; refreshTool(); return true; }` |
| `data-gm-r` | 5726 | 5789: `if (d.gmR !== undefined && !g.over) {` |
| `data-gmode` | 3620 | 7989: `if (d.gmode) S.myGbView = d.gmode; // then the usual data-go takes them there` |
| `data-go` | 1699 | 8178: `if (el.dataset.searchGo && el.dataset.go) closePanel();` |
| `data-gs` | 5735 | 5797: `if (d.gs !== undefined && !g.over) {` |
| `data-handin` | 6014 | 8372: `if (el.dataset.handin) {` |
| `data-handin-redo` | 6055 | 8371: `if (el.dataset.handinRedo) { S.upl["work:" + el.dataset.handinRedo] = {}; return rerenderKeepScroll(); }` |
| `data-handover` | 2067 | 8321: `if (el.dataset.handover) {` |
| `data-hc-sw` | 5028 | 8708: `if (e.target.dataset.hcSw) return setLook({ hc: e.target.checked });` |
| `data-help` | 4984 | 8181: `if (el.dataset.help) return helpSheet(el.dataset.help);` |
| `data-hw-extend` | 3917 | 8010: `if (d.hwExtend) { const p0 = S.posts.find((x) => x.id === d.hwExtend); p0.due = addDays(p0.due < todayISO() ? todayISO() : p0.due, 2); audit('Extended "${p0.title}" to ${fmtDate(p0.due, true)}'); refreshTool(); return true; }` |
| `data-hw-go` | 3699 | 7994: `if (d.hwGo) { closePanel(); go("school"); setTimeout(() => { const t = $("#sec-feed"); if (t) t.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }); }, 380); return true; }` |
| `data-hw-new` | 3913 | 8005: `if (d.hwNew) { closePanel(); S.txMode = "class"; go("texts"); return true; }` |
| `data-hw-remind` | 3917 | 8006: `if (d.hwRemind) { const p0 = S.posts.find((x) => x.id === d.hwRemind), miss = S.students.filter((k) => k.classId === p0.classId && !(S.work[p0.id] \|\| {})[k.id]);` |
| `data-ia` | 4387 | 4389: `el.addEventListener("click", (e) => { const b = e.target.closest("[data-ia]"); if (!b) return; e.stopPropagation(); el.remove();` |
| `data-iep-acc` | 3543 | 8739: `if (e.target.dataset.iepAcc) { const [id, a] = e.target.dataset.iepAcc.split("\|"), x = S.ieps.find((y) => y.id === id); x.acc = e.target.checked ? [...new Set([...x.acc, a])] : x.acc.filter((y) => y !== a); return; }` |
| `data-iep-f` | 3540 | 8832: `if (t.dataset.iepF) { const [id, f] = t.dataset.iepF.split("\|"); S.ieps.find((x) => x.id === id)[f] = t.value; return; }` |
| `data-iep-new` | 3555 | 8051: `if (d.iepNew) { const x = newIep($("#iep-kid").value, $("#iep-area").value); S.iepOpen = x.id; refreshTool(); $("#panel-body").scrollTop = 0; return true; }` |
| `data-iep-note` | 3548 | 8053: `if (d.iepNote) { const x = S.ieps.find((y) => y.id === d.iepNote), t = ($("#iep-note").value \|\| "").trim(); if (t) { x.log.unshift({ at: Date.now(), by: whoAmI() ? whoAmI().name : "Teacher", text: t }); refreshTool(); } return tru` |
| `data-iep-open` | 3538 | 8052: `if (d.iepOpen !== undefined) { S.iepOpen = d.iepOpen \|\| null; refreshTool(); $("#panel-body").scrollTop = 0; return true; }` |
| `data-iep-share` | 3549 | 8054: `if (d.iepShare) { const x = S.ieps.find((y) => y.id === d.iepShare), k = findStudent(x.kid), p = parentOf(k); x.shared = true; audit('Shared ${k.name}'s IEP with their parent');` |
| `data-iep-sign` | 3566 | 8056: `if (d.iepSign) { const x = S.ieps.find((y) => y.id === d.iepSign), name = ($("#iep-sign-name").value \|\| "").trim(); if (name.split(/\s+/).length < 2) { formError("iep-sign-error", "Type your first and last name to sign."); return ` |
| `data-int-act` | 4162 | 8027: `if (d.intAct) { const [kid, what] = d.intAct.split("\|"); S.intDone[kid] = what; audit('${what}: ${findStudent(kid).name}');` |
| `data-key` | 1482 | 2021: `if (!force && el.dataset.key === key) return; el.dataset.key = key;` |
| `data-kid` | 1767 | 3062: `<label class="frow"><span>Student</span><input name="kid" list="kid-list" placeholder="Type the student's name" value="${esc(d.kid \|\| "")}"></label>` |
| `data-kid-track` | 7411 | 8418: `if (el.dataset.kidTrack) {` |
| `data-leave-ok` | 5316 | 8205: `if (el.dataset.leaveOk) { const x = staffAway().find((y) => y.name === el.dataset.leaveOk); x.ok = true; audit('Approved leave for ${x.name}: ${x.why}'); return refreshTool(); }` |
| `data-lf-claim` | 5504 | 8217: `if (el.dataset.lfClaim) { const x = lostItems().find((y) => y.id === el.dataset.lfClaim); x.claimed = whoAmI() ? whoAmI().name : "you"; audit('Lost and found: ${x.what} claimed by ${x.claimed}'); banner({ app: "ScholarHelm JA", ti` |
| `data-lf-photo` | 5503 | 8706: `if (e.target.dataset.anPhoto \|\| e.target.dataset.lfPhoto) { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const c = docu` |
| `data-listen-sw` | 5029 | 8709: `if (e.target.dataset.listenSw) return setLook({ listen: e.target.checked });` |
| `data-ll` | 1060 | 1171: `const placed = $$("[data-ll]", host).map((el) => { const [la, ln] = el.dataset.ll.split(",").map(Number); return { el, x: X(ln), y: Y(la), maxw: el.dataset.maxw ? Number(el.dataset.maxw) : 0 }; });` |
| `data-loc-allow` | 1992 | 8292: `if (el.dataset.locAllow) {` |
| `data-loc-retry` | 1811 | 8285: `if (el.dataset.locRetry) { const k = el.dataset.locRetry; LOC = {}; banner({ app: "ScholarHelm JA", title: "Finding your parish…", body: "Allow location when your phone asks." });` |
| `data-long` | 1060 | 1265: `for (const el of host.querySelectorAll(".plbl")) el.textContent = el.classList.contains("mine") \|\| cam.w < 150000 ? el.dataset.long : el.dataset.short;` |
| `data-look` | 7287 | 8383: `if (el.dataset.look) return setLook({ mode: el.dataset.look });` |
| `data-lowdata` | 7322 | 8766: `if (e.target.dataset.lowdata) { S.mapOk = false; return setLook({ lowData: e.target.checked }); }` |
| `data-lp-copy` | 3459 | 8045: `if (d.lpCopy) { copyText(lessonText(S.lessonPlans.find((x) => x.id === d.lpCopy)), "The lesson plan"); return true; }` |
| `data-lp-d` | 3464 | 8721: `if (e.target.dataset.lpD) { S.lpDraft[e.target.dataset.lpD] = e.target.value; return; }` |
| `data-lp-del` | 3459 | 8047: `if (d.lpDel) { S.lessonPlans = S.lessonPlans.filter((x) => x.id !== d.lpDel); S.lpOpen = null; refreshTool(); return true; }` |
| `data-lp-f` | 3457 | 8830: `if (t.dataset.lpF) { const [id, f] = t.dataset.lpF.split("\|"); S.lessonPlans.find((x) => x.id === id)[f] = t.value; return; }` |
| `data-lp-make` | 3470 | 8042: `if (d.lpMake) { S.lpBusy = true; refreshTool(); aiLesson(S.lpDraft.sub, Number(S.lpDraft.grade), (S.lpDraft.topic \|\| "").trim()).then((x) => { S.lpBusy = false; S.lessonPlans.unshift(x); S.lpOpen = x.id; refreshTool(); const b = $` |
| `data-lp-next` | 3459 | 8046: `if (d.lpNext) { const o = S.lessonPlans.find((x) => x.id === d.lpNext), x = makeLesson(o.sub, o.grade, o.week >= 13 ? Math.min(3, o.term + 1) : o.term, o.week >= 13 ? 1 : o.week + 1); S.lessonPlans.unshift(x); S.lpOpen = x.id; ref` |
| `data-lp-open` | 3455 | 8044: `if (d.lpOpen !== undefined) { S.lpOpen = d.lpOpen \|\| null; refreshTool(); $("#panel-body").scrollTop = 0; return true; }` |
| `data-lp-share` | 3459 | 8043: `if (d.lpShare) { const x = S.lessonPlans.find((y) => y.id === d.lpShare); x.shared = true; x.sharedBy = meName(); audit('Shared the lesson plan "${x.topic}" with staff'); refreshTool(); return true; }` |
| `data-lunch` | 2223 | 8533: `if (d.lunch) { S.lunch[d.lunch] = new Date(); return rerenderKeepScroll(); }` |
| `data-manual` | 2722 | 8405: `if (el.dataset.pk === "parish" && !el.dataset.manual && !S.pk.step) return parishFlow("pk");` |
| `data-map-load` | 1937 | 8364: `if (el.dataset.mapLoad) { S.mapOk = true; return mountBus(); }` |
| `data-maxw` | 1062 | 1171: `const placed = $$("[data-ll]", host).map((el) => { const [la, ln] = el.dataset.ll.split(",").map(Number); return { el, x: X(ln), y: Y(la), maxw: el.dataset.maxw ? Number(el.dataset.maxw) : 0 }; });` |
| `data-mb-slot` | 5441 | 8211: `if (el.dataset.mbSlot) { const [d, sl] = el.dataset.mbSlot.split("\|"), k = myKids().find((x) => x.id === S.mbKid) \|\| myKids()[0], t = $("#mb-teacher").value.replace(/ \(form teacher\)$/, ""), p = S.parents.find((x) => x.id === S.a` |
| `data-mc` | 1073 | 1317: `if (quick) $('[data-mc="full"]', host).click();` |
| `data-meet-done` | 4702 | 8728: `if (e.target.dataset.meetDone) { const [id, i] = e.target.dataset.meetDone.split("\|"); S.meetings.find((m) => m.id === id).actions[Number(i)].done = e.target.checked; return; }` |
| `data-mine` | 6479 | 6437: `S.drivers = S.drivers.filter((d) => !d.mine);` |
| `data-mine-forget` | 7317 | 8291: `if (el.dataset.mineForget) { MINE = null; saveMine(); const tab = S.tab; S = freshState(); S.tab = tab; signOut(); banner({ app: "ScholarHelm JA", title: "Your details were removed", body: "The demo is back to its sample people." ` |
| `data-mine-role` | 6449 | 6468: `const v = Object.fromEntries(new FormData(f).entries()), role = v.role \|\| f.dataset.mineRole, phone = normPhone(v.phone), email = (v.email \|\| "").trim().toLowerCase();` |
| `data-miss-payment` | 7039 | 8277: `if (el.dataset.missPayment) { const st = sub(admSchool().id); st.status = "paused"; banner({ app: "ScholarHelm JA", urgent: true, title: "Payment failed", body: "Access is paused for parents, students, teachers and drivers until t` |
| `data-month-copy` | 4726 | 8074: `if (d.monthCopy) { const ta = $("[data-month-out]"); copyText(ta ? ta.value : "", "The monthly report"); return true; }` |
| `data-month-out` | 4725 | 8074: `if (d.monthCopy) { const ta = $("[data-month-out]"); copyText(ta ? ta.value : "", "The monthly report"); return true; }` |
| `data-motion-auto` | 7308 | 8385: `if (el.dataset.motionAuto) return setLook({ motion: "auto" });` |
| `data-motion-sw` | 7306 | 8812: `if (e.target.dataset.motionSw) return setLook({ motion: e.target.checked ? "on" : "off" });` |
| `data-msg-support` | 7698 | 8336: `if (el.dataset.msgSupport) {` |
| `data-mydata` | 5202 | 8195: `if (el.dataset.mydata) return myDataExport();` |
| `data-ndoc-del` | 6877 | 8259: `if (el.dataset.ndocDel) { S.docs = S.docs.filter((x) => x.id !== el.dataset.ndocDel); return rerenderKeepScroll(); }` |
| `data-newdev` | 5137 | 8192: `if (el.dataset.newdev) { const k = S.newDevice; S.newDevice = null; if (el.dataset.newdev === "no") { const all = ls.get("sc-devices", {}); all[k] = (all[k] \|\| []).filter((d) => d.me); ls.set("sc-devices", all); audit("Reported a ` |
| `data-noshow` | 2029 | 8330: `if (el.dataset.noshow) { const k = findStudent(el.dataset.noshow), b = bus(S.driverBus); S.noShow[k.id] = true; send(parentOf(k), '${brandFor(b)}: ${first(k.name)} wasn't at ${pn(stopOfStudent(k, b))} when ${b.number} came at ${fm` |
| `data-nosignal` | 7321 | 8741: `if (e.target.dataset.nosignal) { S.noSignal = e.target.checked; if (S.noSignal) { offlinePill(); banner({ app: "ScholarHelm JA", title: "No signal (demo)", body: "Keep using the app. Changes are saved on this phone." }); } else sy` |
| `data-notify` | 1646 | 8814: `if (e.target.dataset.notify) { const p = S.parents.find((x) => x.id === S.viewParent); p.notify[e.target.dataset.notify] = e.target.checked; }` |
| `data-ob-back` | 7047 | 8231: `if (el.dataset.obBack) { const o = S.onboard; if (o.step > 1 && o.step < 4) { o.step--; render(); } else { S.onboard = null; if (ROLE_LOCK) S.role = ROLE_LOCK; render(); } window.scrollTo(0, 0); return; }` |
| `data-ob-done` | 7098 | 8235: `if (el.dataset.obDone) { const a = S.staff.find((x) => x.id === S.onboard.adminId); S.onboard = null; enterRole("admin", true); return finishSignIn("admin", a); }` |
| `data-ob-method` | 7084 | 8233: `if (el.dataset.obMethod) { S.onboard.method = el.dataset.obMethod; return rerenderKeepScroll(); }` |
| `data-ob-parish-edit` | 7052 | 8284: `if (el.dataset.obParishEdit) { S.onboard.parishEdit = true; return rerenderKeepScroll(); }` |
| `data-ob-pay` | 7085 | 8234: `if (el.dataset.obPay) return obPay();` |
| `data-ob-school` | 7104 | 8232: `if (el.dataset.obSchool) { S.onboard.schoolId = el.dataset.obSchool; S.onboard.step = 2; render(); window.scrollTo(0, 0); return; }` |
| `data-offline-view` | 7323 | 8363: `if (el.dataset.offlineView) return openPanel("Saved for offline use", offlineHtml(loadOffline()));` |
| `data-onboard` | 6276 | 8230: `if (el.dataset.onboard) { if (ROLE_LOCK && ROLE_LOCK !== "admin") return; S.role = null; S.onboard = { step: 1, parish: LOC.parish \|\| "", q: "" }; render(); window.scrollTo(0, 0); if (!LOC.parish) parishFlow("ob"); return; }` |
| `data-open-notes` | 1700 | 8236: `if (el.dataset.openNotes) return openNotes();` |
| `data-open-report` | 3857 | 7999: `if (d.openReport) { const k = findStudent(d.openReport); openPanel('Term 1 report card · ${first(k.name)}', reportCardHtml(k)); return true; }` |
| `data-open-sba` | 2354 | 8559: `if (d.openSba) {` |
| `data-p-block` | 6716 | 8253: `if (el.dataset.pBlock) { const p = S.parents.find((x) => x.id === el.dataset.pBlock); p.blocked = !p.blocked; audit('${p.blocked ? "Paused" : "Restored"} access for parent ${p.name}'); banner({ app: "ScholarHelm JA", title: p.bloc` |
| `data-panel-close` | 5822 | 8280: `if (el.dataset.panelClose) return closePanel();` |
| `data-path-alert` | 4734 | 8075: `if (d.pathAlert) { const k = findStudent(d.pathAlert), p = parentOf(k); if (p) send(p, '${SCHOOL}: ${p.name}, ${first(k.name)}'s attendance is ${attPct(k)}% this term. PATH requires at least 85%, so please make sure ${first(k.name` |
| `data-pay` | 4751 | 4753: `el.addEventListener("click", (e) => { const b = e.target.closest("[data-pay]"); if (!b) return; el.remove(); if (!b.dataset.pay) return;` |
| `data-pay-fee` | 3856 | 8078: `if (d.payFee) { payFeeSheet(d.payFee); return true; }` |
| `data-pay-month` | 7031 | 8269: `if (el.dataset.payMonth) {` |
| `data-pb-mine` | 1844 | 8287: `if (el.dataset.pbMine) { S.pb = null; S.pbOpen = false; S.pbParishEdit = false; const k = myKids().find((x) => x.busId); if (k) S.driverBus = k.busId; return rerenderKeepScroll(); }` |
| `data-pb-open` | 1833 | 8282: `if (el.dataset.pbOpen) { S.pbOpen = true; if (!LOC.parish) locateParish(() => rerenderKeepScroll()); return rerenderKeepScroll(); }` |
| `data-pb-parish-edit` | 1838 | 8283: `if (el.dataset.pbParishEdit) { S.pbParishEdit = true; return rerenderKeepScroll(); }` |
| `data-pd-reg` | 4189 | 8029: `if (d.pdReg) { const w = S.workshops.find((x) => x.id === d.pdReg), me = meName(); if (w.reg[me]) delete w.reg[me]; else { w.reg[me] = 1; ((S.pdLog \|\|= {})[me] \|\|= []).unshift({ what: w.title + " (booked)", hours: w.hours, date: w` |
| `data-perm` | 6962 | 8752: `if (e.target.dataset.perm) { const n = e.target.dataset.perm; S.perms[n] = { ...(S.perms[n] \|\| {}), broadcast: e.target.checked }; audit('${n}: school-wide messaging ${e.target.checked ? "allowed" : "removed"}'); return banner({ a` |
| `data-pf-kid` | 3938 | 7993: `if (d.toolTo) { if (d.pfKid) S.pfKid = d.pfKid; openTool(d.toolTo); return true; }` |
| `data-pick-parish` | 2714 | 8428: `if (d.pickParish) { setParish(d.pickParish); if (S.reg.parish !== d.pickParish) { S.reg.schoolId = null; S.stu.sq = ""; S.stu.stype = ""; } S.reg.parish = d.pickParish; return stuGo("school"); }` |
| `data-pick-school` | 2738 | 8429: `if (d.pickSchool) { S.reg.schoolId = d.pickSchool; return stuGo("register"); }` |
| `data-pk` | 7424 | 8405: `if (el.dataset.pk === "parish" && !el.dataset.manual && !S.pk.step) return parishFlow("pk");` |
| `data-pk-add` | 7448 | 8409: `if (el.dataset.pkAdd) {` |
| `data-pk-parish` | 7464 | 8407: `if (el.dataset.pkParish) { setParish(el.dataset.pkParish); S.pk.parish = el.dataset.pkParish; S.pk.step = "school"; S.pk.q = ""; render(); window.scrollTo(0, 0); return; }` |
| `data-pk-remove` | 7404 | 8417: `if (el.dataset.pkRemove) { S.myKids = S.myKids.filter((id) => id !== el.dataset.pkRemove); if (S.curKid === el.dataset.pkRemove) S.curKid = null; return render(); }` |
| `data-pk-school` | 7479 | 8408: `if (el.dataset.pkSchool) { S.pk.schoolId = el.dataset.pkSchool; S.pk.step = "find"; S.pk.q = ""; render(); window.scrollTo(0, 0); return; }` |
| `data-pmode` | 4835 | 8238: `if (el.dataset.pmode) S.pMode = el.dataset.pmode; if (el.dataset.ttmode) S.ttMode = el.dataset.ttmode; if (el.dataset.txmode) S.txMode = el.dataset.txmode;` |
| `data-post-del` | 3030 | 8379: `if (el.dataset.postDel) { S.posts = S.posts.filter((p) => p.id !== el.dataset.postDel); banner({ app: "ScholarHelm JA", title: "Post removed", body: "Parents and students no longer see it." }); return rerenderKeepScroll(); }` |
| `data-post-type` | 3042 | 8278: `if (el.dataset.postType) { S.postDraft = { ...S.postDraft, ...Object.fromEntries(new FormData($("#post-form")).entries()), type: el.dataset.postType }; return rerenderKeepScroll(); }` |
| `data-pp-done` | 3730 | 7995: `if (d.ppDone) { S.ppDone[d.ppDone] = !S.ppDone[d.ppDone]; refreshTool(); return true; }` |
| `data-pref` | 7265 | 8764: `if (e.target.dataset.pref) { const p = S.parents.find((x) => x.id === S.auth.parent); prefsOf(p)[e.target.dataset.pref] = e.target.checked; const l = PREFS.find((x) => x[0] === e.target.dataset.pref)[1];` |
| `data-prof` | 4549 | 8061: `if (d.prof && d.toolTo) { S.profKid = d.prof; noteView(findStudent(d.prof)); }` |
| `data-profile` | 2481 | 8430: `if (d.profile) { if (!d.signin) S.stu.signedIn = S.stu.signedIn === d.profile ? d.profile : null; return stuGo("profile", d.profile); }` |
| `data-pu` | 5416 | 8642: `if (e.target.classList.contains("pu-verify")) { e.preventDefault(); const f = e.target, x = pickups().find((y) => y.id === f.dataset.pu), k = findStudent(x.kid), p = parentOf(k);` |
| `data-pu-no` | 5416 | 8223: `if (el.dataset.puOk \|\| el.dataset.puNo) { const x = pickups().find((y) => y.id === (el.dataset.puOk \|\| el.dataset.puNo)), k = findStudent(x.kid), p = parentOf(k); if (el.dataset.puOk) { x.status = "approved"; x.adult = { ...x.adul` |
| `data-pu-ok` | 5416 | 8223: `if (el.dataset.puOk \|\| el.dataset.puNo) { const x = pickups().find((y) => y.id === (el.dataset.puOk \|\| el.dataset.puNo)), k = findStudent(x.kid), p = parentOf(k); if (el.dataset.puOk) { x.status = "approved"; x.adult = { ...x.adul` |
| `data-pub-stop` | 1866 | 8288: `if (el.dataset.pubStop) { endTrip(); return rerenderKeepScroll(); }` |
| `data-pw` | 5255 | 8202: `if (el.dataset.pw) return pwSheet();` |
| `data-q` | 4946 | 8187: `if (el.dataset.q) { const i = $("#q-input"); if (i) { i.value = el.dataset.q; S.q = el.dataset.q; $("#q-results").innerHTML = searchResults(S.q); } return; }` |
| `data-qp-copy` | 4083 | 8023: `if (d.qpCopy) { copyText(S.qpOut[d.qpCopy], d.qpCopy === "paper" ? "The paper" : "The mark scheme"); return true; }` |
| `data-qp-f` | 4081 | 8829: `if (t.dataset.qpF) { S.qpOut[t.dataset.qpF] = t.value; return; }` |
| `data-qp-share` | 4083 | 8024: `if (d.qpShare) { (S.papers \|\| (S.papers = [])).unshift({ exam: "CSEC", sub: S.qpDraft.sub, title: S.qpOut.title, year: String(endYear()), by: meName(), link: "" }); banner({ app: "ScholarHelm JA", title: "Added to Past Papers", bo` |
| `data-quick` | 6145 | 8440: `if (d.quick) { const ta = $("#composer"); ta.value = S.role === "teacher" ? d.quick : ta.value ? ta.value.trimEnd() + " " + d.quick : d.quick; S.drafts[S.thread \|\| "new"] = ta.value; growComposer(ta); $("#send-msg").disabled = fal` |
| `data-rc-issue` | 3975 | 8013: `if (d.rcIssue) { (S.rcIssued \|\| (S.rcIssued = {}))[d.rcIssue] = todayISO(); const studs = S.students.filter((k) => k.classId === d.rcIssue);` |
| `data-rc-kid` | 3969 | 8012: `if (d.rcKid !== undefined) { S.rcKid = d.rcKid \|\| null; refreshTool(); $("#panel-body").scrollTop = 0; return true; }` |
| `data-ready-kid` | 3393 | 8039: `if (d.readyKid !== undefined) { S.readyKid = d.readyKid \|\| null; refreshTool(); $("#panel-body").scrollTop = 0; return true; }` |
| `data-ready-send` | 3399 | 8040: `if (d.readySend) { const k = findStudent(d.readySend); sendPlan(k); banner({ app: "ScholarHelm JA", title: "Plan sent", body: '${first(k.name)} and their parent have the practice plan.' }); return true; }` |
| `data-ready-sendall` | 3413 | 8041: `if (d.readySendall) { const studs = S.students.filter((x) => x.classId === d.readySendall && (topicScores(x).some((t) => t.term < 50) \|\| avgOf(marksOf(x), (m) => m.term) < 58)); studs.forEach(sendPlan); audit('Sent exam practice p` |
| `data-rec` | 6998 | 8246: `if (el.dataset.rec) { const k = findStudent(el.dataset.rec); return openPanel('${k.name} · ${cname(k.classId)}', recordHtml(k)); }` |
| `data-rec-id` | 6726 | 6751: `const k = findStudent(f.dataset.recId), v = Object.fromEntries(new FormData(f).entries()), sch = schoolById(k.schoolId), changes = [];` |
| `data-ref-act` | 4634 | 8068: `if (d.refAct) { const [id, act] = d.refAct.split("\|"), r = referrals().find((x) => x.id === id); r.status = act === "open" ? "closed" : "closed"; if (act === "open" && !cases()[r.kid]) cases()[r.kid] = { since: todayISO(), notes: ` |
| `data-reg-all` | 2214 | 8340: `if (el.dataset.regAll) { S.students.filter((s) => s.classId === S.regClass).forEach((s) => (S.draftReg[s.id] = "present")); return rerenderKeepScroll(); }` |
| `data-relief-del` | 6807 | 8257: `if (el.dataset.reliefDel) { S.relief = S.relief.filter((r) => r.id !== el.dataset.reliefDel); return rerenderKeepScroll(); }` |
| `data-rem` | 5032 | 8710: `if (e.target.dataset.rem) { setRemind({ [e.target.dataset.rem]: e.target.checked }); return rerenderKeepScroll(); }` |
| `data-rem-at` | 5033 | 8711: `if (e.target.dataset.remAt) return setRemind({ summaryAt: e.target.value });` |
| `data-remind` | 3190 | 8349: `if (el.dataset.remind) {` |
| `data-remind-missing` | 6068 | 8331: `if (el.dataset.remindMissing) {` |
| `data-rep-cat` | 3065 | 8279: `if (el.dataset.repCat) { S.repDraft = { ...S.repDraft, ...Object.fromEntries(new FormData($("#report-form")).entries()), cat: el.dataset.repCat }; return rerenderKeepScroll(); }` |
| `data-rep-copy` | 3374 | 8036: `if (d.repCopy) { copyText(reportRows().map(([h, l]) => [h.toUpperCase(), ...l.map(([k, v]) => '${k}: ${v}'), ""].join("\n")).join("\n"), "The report"); return true; }` |
| `data-rep-csv` | 3374 | 8037: `if (d.repCsv) { const sch = toolSchool(); downloadCsv('${sch.name.replace(/[^A-Za-z0-9]+/g, "-")}-${S.repKind === "year" ? "annual" : "term-1"}-report.csv', [["Section", "Item", "Value"], ...reportRows().flatMap(([h, l]) => l.map(` |
| `data-rep-reply` | 6086 | 8381: `if (el.dataset.repReply) { const r = S.reports.find((x) => x.id === el.dataset.repReply); r.seen = true; updateBadge(); rerenderKeepScroll(); const ta = $("#pmsg"); if (ta) { ta.value = 'Re ${first(findStudent(r.kid).name)} (${r.b` |
| `data-rep-seen` | 6086 | 8380: `if (el.dataset.repSeen) { const r = S.reports.find((x) => x.id === el.dataset.repSeen); r.seen = true; updateBadge(); return rerenderKeepScroll(); }` |
| `data-rep-sent` | 3375 | 8038: `if (d.repSent) { (S.repSent \|\| (S.repSent = {}))[S.repKind \|\| "term"] = todayISO(); audit('Marked the ${S.repKind === "year" ? "annual" : "termly"} report as sent to Region ${REGION[toolSchool().parish]}'); refreshTool(); return t` |
| `data-retain` | 5219 | 8713: `if (e.target.dataset.retain) { S.retain = Number(e.target.value); audit('Record keeping set to ${S.retain} years after a student leaves'); return; }` |
| `data-role` | 7347 | 7855: `if (bar.dataset.role !== key) {` |
| `data-role-back` | 6222 | 8387: `if (el.dataset.roleBack) { S.role = null; S.authCode = null; S.authEmail = null; try { localStorage.removeItem("sc-role"); } catch (_) { /* optional */ } render(); return; }` |
| `data-route-file` | 6864 | 6839: `const b = bus(input.dataset.routeFile), f = input.files && input.files[0]; if (!f) return;` |
| `data-sa-admin-copy` | 4477 | 8080: `if (d.saAdminCopy) { copyText(S.saAdmin.out, "The answer"); return true; }` |
| `data-sa-admin-out` | 4476 | 8826: `if (t.dataset.saAdminOut) { S.saAdmin.out = t.value; return; }` |
| `data-sa-copy` | 4310 | 8088: `if (d.saCopy) { copyText(saState().out, saState().title \|\| "The result"); return true; }` |
| `data-sa-new` | 4310 | 8090: `if (d.saNew) { const a = saState(); Object.assign(a, { step: "ask", what: "", title: "", text: "", files: [], out: "", busy: false }); delete S.upl.sa; refreshTool(); $("#panel-body").scrollTop = 0; return true; }` |
| `data-sa-open` | 4320 | 8091: `if (d.saOpen) { const a = saState(), h = a.history[Number(d.saOpen)]; Object.assign(a, { step: "result", what: h.what, title: h.title, out: h.out, busy: false }); refreshTool(); return true; }` |
| `data-sa-out` | 4309 | 8823: `if (t.dataset.saOut) { saState().out = t.value; return; }` |
| `data-sa-pick` | 4292 | 8084: `if (d.saPick) { const ta = $("#sa-ask [name=what]"); if (ta) { ta.value = d.saPick; saState().what = d.saPick; ta.focus(); } return true; }` |
| `data-sa-q` | 4474 | 8059: `if (d.saQ) { schoolAsk(d.saQ); return true; }` |
| `data-sa-rec-copy` | 4481 | 8081: `if (d.saRecCopy \|\| d.saRecCsv) { const a = S.saAdmin, list = allRecords().filter((r) => (!a.kind \|\| r.kind === a.kind) && (!a.days \|\| Date.now() - r.at < a.days * 864e5));` |
| `data-sa-rec-csv` | 4481 | 8081: `if (d.saRecCopy \|\| d.saRecCsv) { const a = S.saAdmin, list = allRecords().filter((r) => (!a.kind \|\| r.kind === a.kind) && (!a.days \|\| Date.now() - r.at < a.days * 864e5));` |
| `data-sa-rmfile` | 4316 | 8087: `if (d.saRmfile) { saState().files.splice(Number(d.saRmfile), 1); const box = $("#sa-files"); if (box) box.outerHTML = saFiles(); return true; }` |
| `data-sa-share` | 4310 | 8089: `if (d.saShare) { const a = saState(); (S.staffPosts \|\| (staffHtml(), S.staffPosts)).unshift({ at: Date.now(), by: meName(), text: 'S Automation · ${a.dept}: ${a.title \|\| a.what}\n\n${a.out.slice(0, 1200)}', link: "" }); banner({ a` |
| `data-sa-step` | 4297 | 8085: `if (d.saStep) { const a = saState(); const ta = $("#sa-run [name=text]"), ti = $("#sa-run [name=title]"); if (ta) a.text = ta.value; if (ti) a.title = ti.value; a.step = d.saStep; refreshTool(); $("#panel-body").scrollTop = 0; ret` |
| `data-sa-textfile` | 4303 | 8731: `if (e.target.dataset.saTextfile) { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const a = saState(), ta = $("#sa-run [name=text]"), ti = $("#sa-run [name=title]"); i` |
| `data-say` | 4966 | 8180: `if (el.dataset.say !== undefined) return sayAloud(el.dataset.say);` |
| `data-sba-wrap` | 2353 | 8560: `const wrap = el.closest("[data-sba-wrap]"), ex = $(".expand", wrap), open = !ex.classList.contains("open");` |
| `data-scroll` | 1701 | 8241: `const target = el.dataset.scroll; go(el.dataset.go, !!el.dataset.backHome);` |
| `data-search-go` | 4950 | 8178: `if (el.dataset.searchGo && el.dataset.go) closePanel();` |
| `data-seat` | 5481 | 8213: `if (el.dataset.seat !== undefined && S.tool && S.tool.kind === "seating") { const i = Number(el.dataset.seat); if (S.seatPick == null) S.seatPick = i; else { const a = seatsOf(S.seatCls); [a[S.seatPick], a[i]] = [a[i], a[S.seatPic` |
| `data-seat-abc` | 5486 | 8214: `if (el.dataset.seatAbc) { S.seats[S.seatCls] = S.students.filter((k) => k.classId === S.seatCls).sort((a, b) => a.name.localeCompare(b.name)).map((k) => k.id); S.seatPick = null; return refreshTool(); }` |
| `data-seat-mix` | 5486 | 8215: `if (el.dataset.seatMix) { const a = seatsOf(S.seatCls); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } S.seatPick = null; return refreshTool(); }` |
| `data-sec-csv` | 5225 | 8197: `if (el.dataset.secCsv) { audit("Exported the activity log"); return downloadCsv("activity-log.csv", [["Time", "Who", "Role", "What"], ...S.audit.map((a) => [new Date(a.at).toISOString(), a.who, a.role \|\| "", a.text])]); }` |
| `data-sec-sim` | 5225 | 8198: `if (el.dataset.secSim) { for (let i = 0; i < 40; i++) noteView(null); return refreshTool(); }` |
| `data-secview` | 1698 | 8179: `if (el.dataset.secview) S.secView = el.dataset.secview;` |
| `data-seg` | 1482 | 1984: `function lockRoute() { const r = $('[data-seg="route"]'); if (r) r.classList.toggle("locked", !!S.trip); }` |
| `data-set-back` | 7291 | 8382: `if (el.dataset.setBack) { const b = backTarget(); return b ? b() : go(tabsFor()[0] ? tabsFor()[0][0] : "role", true); }` |
| `data-sheet-close` | 2037 | 2039: `el.addEventListener("click", (e) => { if (e.target === el \|\| e.target.closest("[data-sheet-close]")) closeSheet(el); });` |
| `data-short` | 1060 | 1265: `for (const el of host.querySelectorAll(".plbl")) el.textContent = el.classList.contains("mine") \|\| cam.w < 150000 ? el.dataset.long : el.dataset.short;` |
| `data-shortcut` | 4842 | 8182: `if (el.dataset.shortcut) { if (el.dataset.shortcut === "guide:cases") return reverify("Counselling notes", () => doShortcut("guide:cases")); return doShortcut(el.dataset.shortcut); }` |
| `data-show` | 1570 | 8161: `if (name === "device") { S.device = v; $("#phones").dataset.show = v; if (S.map) requestAnimationFrame(() => S.map && S.map.setBus(busLoc())); }` |
| `data-signal` | 2001 | 8281: `if (el.dataset.signal) return setSignal(el.dataset.signal === "on");` |
| `data-signin` | 2825 | 8430: `if (d.profile) { if (!d.signin) S.stu.signedIn = S.stu.signedIn === d.profile ? d.profile : null; return stuGo("profile", d.profile); }` |
| `data-simple-sw` | 5027 | 8707: `if (e.target.dataset.simpleSw) return setLook({ simple: e.target.checked });` |
| `data-sip-add` | 3343 | 8034: `if (d.sipAdd) { const x = { id: "p" + Math.random().toString(36).slice(2, 7), area: d.sipAdd, title: "New priority", finding: "Add what the data or your own observation shows.", metric: null, base: 0, target: 100, actions: "", lea` |
| `data-sip-approve` | 3324 | 8033: `if (d.sipApprove) { S.sip.approved = S.sip.approved ? null : todayISO(); audit(S.sip.approved ? "Marked the School Improvement Plan as approved by the board" : "Set the School Improvement Plan back to draft"); refreshTool(); retur` |
| `data-sip-build` | 3320 | 8031: `if (d.sipBuild \|\| d.sipRebuild) { if (d.sipRebuild && !confirm("Rebuild the plan from today's data? Your edits will be replaced.")) return true; buildSip(); refreshTool(); return true; }` |
| `data-sip-copy` | 3324 | 8032: `if (d.sipCopy) { copyText(sipText(), "The improvement plan"); return true; }` |
| `data-sip-del` | 3341 | 8035: `if (d.sipDel) { S.sip.items.splice(Number(d.sipDel), 1); refreshTool(); return true; }` |
| `data-sip-f` | 3335 | 8821: `if (t.dataset.sipF) { const [i, f] = t.dataset.sipF.split("\|"); S.sip.items[Number(i)][f] = f === "target" ? Number(t.value) : t.value; return; }` |
| `data-sip-id` | 3328 | 8618: `document.addEventListener("toggle", (e) => { const t = e.target; if (t.dataset && t.dataset.sipId) { if (t.open) S.sipOpen = t.dataset.sipId; else if (S.sipOpen === t.dataset.sipId) S.sipOpen = null; } }, true);` |
| `data-sip-rebuild` | 3324 | 8031: `if (d.sipBuild \|\| d.sipRebuild) { if (d.sipRebuild && !confirm("Rebuild the plan from today's data? Your edits will be replaced.")) return true; buildSip(); refreshTool(); return true; }` |
| `data-slip` | 5881 | 8356: `if (el.dataset.slip) {` |
| `data-slot` | 8212 | 8639: `"mb-form": (f) => { const [d, sl, t, kid] = f.dataset.slot.split("\|"), p = S.parents.find((x) => x.id === S.auth.parent); bookings().push({ date: d, slot: sl, teacher: t, kid, parentId: p.id, parent: S.guardian ? S.guardian.name :` |
| `data-sn-read` | 5325 | 8207: `if (el.dataset.snRead) { const n = snotices().find((x) => x.id === el.dataset.snRead); n.reads[S.auth.teacher] = Date.now(); audit('Read staff notice: ${n.title}'); refreshTool(); return rerenderKeepScroll(); }` |
| `data-sn-remind` | 5332 | 8208: `if (el.dataset.snRemind) { const n = snotices().find((x) => x.id === el.dataset.snRemind), not = staffList().filter((x) => !n.reads[x]); audit('Reminded ${not.length} staff to read: ${n.title}'); return banner({ app: "ScholarHelm ` |
| `data-sos` | 2061 | 8314: `if (el.dataset.sos) {` |
| `data-sso` | 6527 | 8389: `if (el.dataset.sso) { if (el.dataset.sso === "email") { S.authEmail = { email: "", code: null }; render(); window.scrollTo(0, 0); return; } return ssoPicker(el.dataset.sso); }` |
| `data-staff-away` | 5317 | 8206: `if (el.dataset.staffAway) { const n = el.dataset.staffAway, x = staffAway().find((y) => y.name === n && y.ok); if (x) S.staffAway = staffAway().filter((y) => y !== x); else staffAway().push({ name: n, why: "Away today", ok: true }` |
| `data-staff-del` | 6959 | 8261: `if (el.dataset.staffDel) {` |
| `data-staff-role` | 6945 | 8260: `if (el.dataset.staffRole) { S.admDraft = { ...S.admDraft, ...Object.fromEntries(new FormData($("#staff-form")).entries()) }; S.admStaffRole = el.dataset.staffRole; return rerenderKeepScroll(); }` |
| `data-start` | 1628 | 8425: `if (d.start) { startTrip(d.start); if ($("#pub-map")) { rerenderKeepScroll(); return; } if (d.test && S.trip) { S.trip.test = true; logTrip(bus(S.trip.busId), "Test run started"); renderDriver(); } return; }` |
| `data-stu` | 2398 | 8426: `if (d.stu === "parish" && !d.manual) return parishFlow("stu");` |
| `data-stu-locate` | 2680 | 8300: `if (el.dataset.stuLocate) { el.textContent = "Finding you…"; return locateParish((c) => { if (c) S.stuParish = c; else { el.textContent = "Couldn't find you here: choose your parish below"; return; } render(); }); }` |
| `data-stu-parish-change` | 2679 | 8299: `if (el.dataset.stuParishChange) { S.stuParish = null; LOC = {}; saveLoc(); return render(); }` |
| `data-stu-school-change` | 2676 | 8298: `if (el.dataset.stuSchoolChange) { S.stuSchool = null; try { localStorage.removeItem("sc-stuschool"); } catch (_) { /* optional */ } return render(); }` |
| `data-subs-toggle` | 6067 | 8370: `if (el.dataset.subsToggle) { S.openSubs = S.openSubs === el.dataset.subsToggle ? null : el.dataset.subsToggle; return rerenderKeepScroll(); }` |
| `data-susp-board` | 4583 | 8727: `if (e.target.dataset.suspBoard) { S.susps.find((x) => x.id === e.target.dataset.suspBoard).board = e.target.checked; return; }` |
| `data-susp-copy` | 4580 | 8065: `if (d.suspCopy) { copyText(S.susps.find((y) => y.id === d.suspCopy).letter, "The letter"); return true; }` |
| `data-susp-f` | 4579 | 8824: `if (t.dataset.suspF) { const [id, f] = t.dataset.suspF.split("\|"); S.susps.find((x) => x.id === id)[f] = t.value; return; }` |
| `data-susp-new` | 4549 | 8062: `if (d.suspNew) { const k = findStudent(d.suspNew), from = weekdayAfter(1), reason = incidents().filter((x) => x.kid === k.id).map((x) => '${x.type.toLowerCase()} (${fmtDate(x.date)})').join(", ");` |
| `data-susp-send` | 4580 | 8064: `if (d.suspSend) { const x = S.susps.find((y) => y.id === d.suspSend), k = findStudent(x.kid), p = parentOf(k); x.sent = true; if (p) send(p, '${SCHOOL}: ${p.name}, a letter about ${first(k.name)}'s suspension is in ScholarHelm JA.` |
| `data-sv` | 5515 | 8218: `if (el.dataset.sv) { const [id, o] = el.dataset.sv.split("\|"), v = surveys().find((x) => x.id === id); if (v.mine[myKey11()]) return; v.mine[myKey11()] = o; v.votes[o] = (v.votes[o] \|\| 0) + 1; return refreshTool(); }` |
| `data-ta-exp` | 6784 | 8750: `if (e.target.dataset.taNo \|\| e.target.dataset.taExp) { const id = e.target.dataset.taNo \|\| e.target.dataset.taExp, ta = S.taLic[id] = S.taLic[id] \|\| { no: "", exp: "" };` |
| `data-ta-no` | 6783 | 8750: `if (e.target.dataset.taNo \|\| e.target.dataset.taExp) { const id = e.target.dataset.taNo \|\| e.target.dataset.taExp, ta = S.taLic[id] = S.taLic[id] \|\| { no: "", exp: "" };` |
| `data-tab` | 7857 | 7864: `$$(".tab", bar).forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === S.tab)));` |
| `data-temp-end` | 5236 | 8199: `if (el.dataset.tempEnd) { const g = tempGrants().find((x) => x.id === el.dataset.tempEnd); S.temp = tempGrants().filter((x) => x !== g); S.covers = (S.covers \|\| []).filter((c) => c.id !== g.cover); audit('Ended temporary access fo` |
| `data-test` | 2004 | 8425: `if (d.start) { startTrip(d.start); if ($("#pub-map")) { rerenderKeepScroll(); return; } if (d.test && S.trip) { S.trip.test = true; logTrip(bus(S.trip.busId), "Test run started"); renderDriver(); } return; }` |
| `data-tfa-app` | 5114 | 8190: `if (el.dataset.tfaApp) { S.tfaCtx.app = !S.tfaCtx.app; render(); return banner({ app: S.tfaCtx.app ? "Authenticator" : "Messages", title: "ScholarHelm JA", body: '${S.tfaCtx.app ? "Authenticator app code" : "Your verification code` |
| `data-tfa-cancel` | 5115 | 8191: `if (el.dataset.tfaCancel) { S.tfaCtx = null; tfaDone = null; return render(); }` |
| `data-tfa-opt` | 5252 | 8712: `if (e.target.dataset.tfaOpt) { const me = bioIdentity(); if (me) ls.set("sc-tfa-opt", { ...ls.get("sc-tfa-opt", {}), [me.key]: e.target.checked }); return; }` |
| `data-thread` | 2990 | 8437: `if (d.thread) return openThread(d.thread);` |
| `data-tone` | 1482 | 8172: `segEl.dataset.tone = el.dataset.tone;` |
| `data-tool` | 1698 | 7988: `if (d.tool === "games") { S.game = { view: "menu" }; }` |
| `data-tool-to` | 3962 | 7993: `if (d.toolTo) { if (d.pfKid) S.pfKid = d.pfKid; openTool(d.toolTo); return true; }` |
| `data-tour` | 4999 | 8183: `if (el.dataset.tour !== undefined) return tourStep(Number(el.dataset.tour));` |
| `data-tour-again` | 5037 | 8185: `if (el.dataset.tourAgain) { try { localStorage.removeItem(tourKey()); } catch (_) { /* optional */ } S.tourHide = false; go(tabsFor()[0][0]); setTimeout(() => tourStep(0), 400); return; }` |
| `data-tour-skip` | 4999 | 8184: `if (el.dataset.tourSkip) { try { localStorage.setItem(tourKey(), "1"); } catch (_) { S.tourHide = true; } return rerenderKeepScroll(); }` |
| `data-tpl` | 2243 | 8542: `if (d.tpl) { const ta = $("#bc-body"); ta.value = d.tpl; S.bcDraft = d.tpl; growBox(ta); ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); return; }` |
| `data-track` | 2878 | 8431: `if (d.track) {` |
| `data-tt-dismiss` | 7541 | 8793: `if (e.target.dataset.ttDismiss !== undefined) {` |
| `data-tt-edit` | 7539 | 8786: `if (e.target.dataset.ttEdit) {` |
| `data-tt-mine` | 7567 | 8398: `if (el.dataset.ttMine) { S.ttClass = el.dataset.ttMine; return rerenderKeepScroll(); }` |
| `data-tt-mode` | 3209 | 8348: `if (el.dataset.ttMode) { S.ttMode = el.dataset.ttMode; render(); window.scrollTo(0, 0); return; }` |
| `data-tta-alldis` | 4219 | 8094: `if (d.ttaAlldis) { const [, wdS] = d.ttaAlldis.split("\|"), t = ttDraft().dismiss[d.ttaAlldis] ?? (S.ttDismiss[d.ttaAlldis] \|\| "3:25"); activeClasses().forEach((c) => (ttDraft().dismiss['${c.id}\|${wdS}'] = t)); refreshTool(); retur` |
| `data-tta-discard` | 4226 | 8093: `if (d.ttaDiscard) { S.ttDraft = { edits: {}, dismiss: {}, note: "" }; refreshTool(); return true; }` |
| `data-tta-dismiss` | 4217 | 8733: `if (e.target.dataset.ttaDismiss) { ttDraft().dismiss[e.target.dataset.ttaDismiss] = e.target.value; return refreshTool(); }` |
| `data-tta-edit` | 4215 | 8732: `if (e.target.dataset.ttaEdit) { ttDraft().edits[e.target.dataset.ttaEdit] = e.target.value; return refreshTool(); }` |
| `data-tta-issue` | 4226 | 8092: `if (d.ttaIssue) { const n = $("#tta-note"); if (n) ttDraft().note = n.value; ttIssue(); return true; }` |
| `data-tta-req` | 4222 | 8096: `if (d.ttaReq) { const [id, act] = d.ttaReq.split("\|"), r = S.ttRequests.find((x) => x.id === id); if (act === "open") { S.tta.cls = r.cls; S.tta.wd = r.wd; } else r.done = true; refreshTool(); return true; }` |
| `data-tta-reset` | 4219 | 8095: `if (d.ttaReset) { const [cid, wdS] = d.ttaReset.split("\|"), dr = ttDraft(); timetable(cid, Number(wdS), true).forEach((l) => (dr.edits['${cid}\|${wdS}\|${l.period}'] = l.sub)); dr.dismiss[d.ttaReset] = "3:25"; refreshTool(); return ` |
| `data-ttmode` | 1771 | 8238: `if (el.dataset.pmode) S.pMode = el.dataset.pmode; if (el.dataset.ttmode) S.ttMode = el.dataset.ttmode; if (el.dataset.txmode) S.txMode = el.dataset.txmode;` |
| `data-tutor-clear` | 3749 | 7997: `if (d.tutorClear) { const t = tutorState(); t.msgs = []; t.local = null; refreshTool(); return true; }` |
| `data-tutor-go` | 3746 | 3756: `function tutorRefresh() { const el = $("#tutor-log"); if (el) { el.innerHTML = tutorLog(); el.lastElementChild && el.lastElementChild.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" }); } $$("#tutor-form b` |
| `data-tutor-mode` | 3732 | 7991: `if (d.tutorMode) { const t = tutorState(); if (t.mode !== d.tutorMode \|\| t.sub !== (d.tutorSub \|\| t.sub)) t.msgs = []; t.mode = d.tutorMode; if (d.tutorSub) t.sub = d.tutorSub; t.topic = d.tutorTopic \|\| ""; }` |
| `data-tutor-q` | 3830 | 7992: `openTool(d.tool); if (d.tool === "sauto") saCaps().then(() => S.tool && S.tool.kind === "sauto" && refreshTool()); if (d.tutorQ) { const t = tutorState(); t.mode = "chat"; refreshTool(); tutorAsk(d.tutorQ, "chat"); } else if (d.tu` |
| `data-tutor-sub` | 3732 | 7991: `if (d.tutorMode) { const t = tutorState(); if (t.mode !== d.tutorMode \|\| t.sub !== (d.tutorSub \|\| t.sub)) t.msgs = []; t.mode = d.tutorMode; if (d.tutorSub) t.sub = d.tutorSub; t.topic = d.tutorTopic \|\| ""; }` |
| `data-tutor-topic` | 4045 | 7991: `if (d.tutorMode) { const t = tutorState(); if (t.mode !== d.tutorMode \|\| t.sub !== (d.tutorSub \|\| t.sub)) t.msgs = []; t.mode = d.tutorMode; if (d.tutorSub) t.sub = d.tutorSub; t.topic = d.tutorTopic \|\| ""; }` |
| `data-txmode` | 2195 | 8238: `if (el.dataset.pmode) S.pMode = el.dataset.pmode; if (el.dataset.ttmode) S.ttMode = el.dataset.ttmode; if (el.dataset.txmode) S.txMode = el.dataset.txmode;` |
| `data-upl-clear` | 6013 | 8366: `if (el.dataset.uplClear) { delete S.upl[el.dataset.uplClear]; return refreshUploader(el.dataset.uplClear); }` |
| `data-upl-input` | 6017 | 6027: `const key = input.dataset.uplInput, file = input.files && input.files[0]; if (!file) return;` |
| `data-upl-key` | 6020 | 6023: `const el = document.querySelector('[data-upl-key="${CSS.escape(key)}"]'); if (!el) return;` |
| `data-upl-label` | 6020 | 6024: `el.outerHTML = uploader(key, el.dataset.uplLabel);` |
| `data-v` | 1484 | 8169: `if (segEl && el.dataset.v !== undefined) {` |
| `data-view-att` | 3028 | 8368: `if (el.dataset.viewAtt) { const p = S.posts.find((x) => x.id === el.dataset.viewAtt); return openViewer(attImages(p.att), p.title); }` |
| `data-view-doc` | 5872 | 8355: `if (el.dataset.viewDoc) { const d = S.docs.find((x) => x.id === el.dataset.viewDoc); return openViewer(attImages(d.att), d.title); }` |
| `data-view-pending` | 6011 | 8367: `if (el.dataset.viewPending) { const u = S.upl[el.dataset.viewPending]; return openViewer(attImages(u && u.att), "Preview"); }` |
| `data-view-work` | 6055 | 8369: `if (el.dataset.viewWork) { const [pid, sid] = el.dataset.viewWork.split("\|"); const w = (S.work[pid] \|\| {})[sid]; return openViewer(attImages(w), '${findStudent(sid).name}'s work'); }` |
| `data-viewer-close` | 6039 | 6043: `if (e.target.closest("[data-viewer-close]")) { el.classList.remove("show"); setTimeout(() => el.remove(), 250); return; }` |
| `data-vis-csv` | 5421 | 8220: `if (el.dataset.visCsv) { audit("Exported the gate log"); return downloadCsv("gate-log.csv", [["Name", "ID type", "TRN or ID number", "Reason", "Visiting", "Vehicle", "Pass", "In", "Out", "Refused", "Logged by"], ...gateLog().map((` |
| `data-vis-out` | 5420 | 8219: `if (el.dataset.visOut) { const v = visitors().find((x) => x.id === el.dataset.visOut); v.out = Date.now(); audit('Visitor ${v.name} signed out'); return refreshTool(); }` |
| `data-voice` | 4794 | 4783: `const SR = window.SpeechRecognition \|\| window.webkitSpeechRecognition, btn = form && form.querySelector("[data-voice]");` |
| `data-voice-q` | 4954 | 8188: `if (el.dataset.voiceQ) { const i = $("#q-input"); if (i) { voiceInput(i, null); } return; }` |
| `data-wd` | 7537 | 8400: `const pre = '${el.dataset.class}\|${el.dataset.wd}\|';` |
| `data-well-ans` | 1780 | 8079: `if (d.wellAns) { const [mood, bullied, stress] = d.wellAns.split("\|"), k = findStudent(S.me), w = wellbeing(); w.answers.push({ grade: getClass(k.classId).grade, mood: Number(mood), bullied: bullied === "1", stress: stress === "1"` |
| `data-well-toggle` | 4627 | 8070: `if (d.wellToggle) { const w = wellbeing(); w.open = !w.open; if (w.open) { w.done = {}; notifyStudents(kidsAll(), "Wellbeing check-in", "Three quick questions on your Home screen. It's anonymous.", "announcements"); } audit(w.open` |
| `data-zone` | 6788 | 8761: `if (e.target.dataset.zone) { const [bid, sid] = e.target.dataset.zone.split("\|"), b = bus(bid), r = Number(e.target.value); if (!r) return;` |
