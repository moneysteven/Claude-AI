  // ===================================================================
  // Owner feature list (12 December 2026): merit points, SBA stages,
  // and an early-warning list for teachers. Permission slips, meeting
  // booking, the weekly summary, low-data mode and the exam countdown
  // were already in the demo. Fake demo data only, Demo schools only.
  // ===================================================================
  const x11h = (s) => { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } x ^= x >>> 15; x = Math.imul(x, 2246822507) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; };
  const x11Weekday = (iso) => { let d = iso; for (let i = 0; i < 3; i++) { const w = new Date(d + "T12:00:00Z").getUTCDay(); if (w > 0 && w < 6) break; d = addDays(d, -1); } return d; };

  // ---------- Merit points ----------
  const MERIT_REASONS = ["Excellent homework", "Helped a classmate", "Big improvement", "Great effort in class", "Kind and respectful", "Led the group well", "Perfect attendance this week"];
  function x11Merits() {
    if (S.x11Merits) return S.x11Merits;
    const out = [], today = todayISO();
    S.students.filter((k) => k.schoolId === "dhs" || k.schoolId === "dwh").forEach((k) => {
      const n = Math.floor(x11h(k.id + "m") * 4);
      for (let i = 0; i < n; i++) {
        const sub = ["Mathematics", "English Language", "Integrated Science", "Social Studies"][Math.floor(x11h(k.id + "s" + i) * 4)];
        let by = ""; try { by = subjTeacher(k.classId, sub) || ""; } catch (_) { by = ""; }
        out.push({ id: `m-${k.id}-${i}`, kid: k.id, pts: 1 + Math.floor(x11h(k.id + "p" + i) * 3), reason: MERIT_REASONS[Math.floor(x11h(k.id + "r" + i) * MERIT_REASONS.length)], sub, by: by || "Class teacher", date: x11Weekday(addDays(today, -1 - Math.floor(x11h(k.id + "d" + i) * 30))) });
      }
    });
    return (S.x11Merits = out.sort((a, b) => b.date.localeCompare(a.date)));
  }
  const meritsOf = (k) => x11Merits().filter((m) => m.kid === k.id);
  const meritTotal = (k) => meritsOf(k).reduce((a, m) => a + m.pts, 0);
  const meritList = (list, showKid) => list.length ? `<div class="card list">${list.slice(0, 12).map((m) => { const k = findStudent(m.kid); return `<div class="row"><span class="x11-pts">+${m.pts}</span><span class="main"><span class="title">${esc(m.reason)}</span><span class="detail">${showKid && k ? esc(k.name) + " · " : ""}${esc(m.by)} · ${fmtDate(m.date)}</span></span></div>`; }).join("")}</div>` : `<div class="hint">No merit points yet.</div>`;
  function meritsHtml() {
    if (S.role === "parent" || S.role === "student") {
      const kids = S.role === "parent" ? myKids() : visibleKids().slice(0, 1);
      return `${toolIntro(I.check, "Merit points", "Points teachers give for good work and good behaviour.")}
        ${kids.map((k) => `<section class="group"><div class="card pad x11-merit-sum"><div><b>${meritTotal(k)}</b><span>${S.role === "parent" ? `${esc(first(k.name))}'s points` : "your points"} this term</span></div><div><b>${meritsOf(k).length}</b><span>times recognised</span></div></div>${meritList(meritsOf(k), false)}</section>`).join("")}`;
    }
    if (S.role === "admin") {
      const sch = admSchool(), cls = classes.filter((c) => c.schoolId === sch.id);
      const rows = cls.map((c) => { const ks = S.students.filter((k) => k.classId === c.id); const tot = ks.reduce((a, k) => a + meritTotal(k), 0); const top = ks.slice().sort((a, b) => meritTotal(b) - meritTotal(a))[0]; return { c, tot, top }; }).filter((r) => r.tot).sort((a, b) => b.tot - a.tot);
      return `${toolIntro(I.check, "Merit points", "Points given by teachers this term, by class.")}
        ${rows.length ? `<div class="card list">${rows.map((r) => `<div class="row"><span class="main"><span class="title">${esc(r.c.name)}</span><span class="detail">Most points: ${esc(r.top.name)} (${meritTotal(r.top)})</span></span><span class="x11-pts">${r.tot}</span></div>`).join("")}</div>` : `<div class="hint">${esc(sch.name)} hasn't given any merit points yet.</div>`}`;
    }
    const kids = visibleKids().slice().sort((a, b) => a.name.localeCompare(b.name));
    const mine = x11Merits().filter((m) => m.by === (S.auth.teacher || S.meTeacherName));
    return `${toolIntro(I.check, "Merit points", "Give points for good work. The parent and the student see them straight away.")}
      <form id="x11-merit-form" class="group" novalidate><div class="card list form-card">
        <label class="frow"><span>Student</span><select class="ios" name="kid">${kids.map((k) => `<option value="${k.id}">${esc(k.name)} · ${esc(cname(k.classId))}</option>`).join("")}</select></label>
        <label class="frow"><span>Points</span><select class="ios" name="pts"><option value="1">1 point</option><option value="2">2 points</option><option value="3">3 points</option></select></label>
        <label class="frow"><span>For</span><select class="ios" name="reason">${MERIT_REASONS.map((r) => `<option>${r}</option>`).join("")}</select></label></div>
        <div class="form-error" id="x11-merit-error" role="alert"></div>
        <button class="btn filled big" type="submit" ${kids.length ? "" : "disabled"}>Give Points</button></form>
      <section class="group"><div class="group-head"><span class="group-title">You gave recently</span></div>${meritList(mine, true)}</section>`;
  }

  // ---------- Early warning (teachers) ----------
  function x11WarnKids() {
    const name = S.auth.teacher || S.meTeacherName;
    let ids = classes.filter((c) => c.teacher === name).map((c) => c.id);
    const form = ids.length > 0; if (!form) ids = myTeachClasses();
    const out = S.students.filter((k) => ids.includes(k.classId)).map((k) => {
      const why = []; let att = null;
      try { att = attPctV10(k); } catch (_) { att = null; }
      if (att != null && att < 90) why.push(["r", `Attendance ${att}%`]);
      let down = []; try { down = marksOf(k).filter((m) => m.term != null && m.last != null && m.term < m.last); } catch (_) { down = []; }
      if (down.length >= 2) why.push(["o", `Down in ${down.length} subjects: ${down.slice(0, 3).map((m) => m.sub).join(", ")}`]);
      return { k, why, att };
    }).filter((x) => x.why.length).sort((a, b) => b.why.length - a.why.length || (a.att || 100) - (b.att || 100));
    return { form, list: out };
  }
  function warnHtml() {
    const { form, list } = x11WarnKids();
    return `${toolIntro(I.bell, "Early warning", `Children in ${form ? "your form class" : "your classes"} whose attendance is under 90% or who dropped in 2 or more subjects.`)}
      ${list.length ? `<div class="card list">${list.map(({ k, why }) => `<div class="row" style="align-items:flex-start"><span class="main"><span class="title" style="font-weight:600">${esc(k.name)}</span><span class="detail">${esc(cname(k.classId))}</span><span class="x11-why">${why.map(([t, w]) => `<span class="pill ${t}">${esc(w)}</span>`).join("")}</span></span></div>`).join("")}</div>
        <p class="footnote">Talk to the parent early, or refer the child to guidance. Marks count only once the teacher releases them.</p>` : `<div class="hint">Nobody needs attention right now.</div>`}`;
  }

  TOOL_TITLES.merits = "Merit Points";
  TOOL_TITLES.warn = "Early Warning";
  const x11ToolHtml0 = toolHtml;
  toolHtml = function () { const k = S.tool && S.tool.kind; return k === "merits" ? meritsHtml() : k === "warn" ? warnHtml() : x11ToolHtml0(); };
  const x11Life0 = lifeSection;
  lifeSection = function () {
    const h = x11Life0(); if (!h) return h;
    let add = "";
    if (S.role === "teacher") { const n = x11WarnKids().list.length; add = toolRow("warn", I.bell, "Early warning", "Children slipping in attendance or marks", "var(--red)", n || "") + toolRow("merits", I.check, "Merit points", "Give points for good work", "#af52de"); }
    else if (S.role === "parent") add = toolRow("merits", I.check, "Merit points", "What your children were recognised for", "#af52de");
    else if (S.role === "student") add = toolRow("merits", I.check, "My merit points", "What you were recognised for", "#af52de");
    else if (S.role === "admin") add = toolRow("merits", I.check, "Merit points", "Totals by class", "#af52de");
    const i = h.lastIndexOf("</div></section>");
    return add && i > 0 ? h.slice(0, i) + add + h.slice(i) : h;
  };
  document.addEventListener("submit", (e) => {
    const f = e.target; if (f.id !== "x11-merit-form") return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (S.role !== "teacher") return;
    const v = Object.fromEntries(new FormData(f).entries()), k = findStudent(v.kid), pts = Number(v.pts);
    if (!k || !visibleKids().some((x) => x.id === k.id)) return formError("x11-merit-error", "Choose one of your students.");
    if (!(pts >= 1 && pts <= 3) || !MERIT_REASONS.includes(v.reason)) return formError("x11-merit-error", "Choose the points and the reason.");
    const by = S.auth.teacher || S.meTeacherName || "Class teacher";
    x11Merits().unshift({ id: "m-" + Date.now(), kid: k.id, pts, reason: v.reason, sub: "", by, date: todayISO() });
    audit(`Gave ${k.name} ${plural(pts, "merit point")}: ${v.reason}`);
    const par = parentOf(k); if (par) send(par, `${SCHOOL}: ${first(k.name)} got ${plural(pts, "merit point")} from ${by} for "${v.reason}".`, "Merit");
    banner({ app: "ScholarHelm JA", title: `${plural(pts, "point")} for ${first(k.name)}`, body: `${v.reason}. The parent has been told.` });
    refreshTool();
  }, true);

  // ---------- SBA stages ----------
  const SBA_STAGES = ["Plan and topic", "Collect information", "First draft", "Final copy"];
  // V22: a teacher can make an SBA with its own stages (up to 8) and add stages later; others keep the four.
  const sbaStagesOf = (c) => (c && Array.isArray(c.stages) && c.stages.length ? c.stages.map((x) => x.title) : SBA_STAGES);
  const stageDue = (c, i) => (c.stages && c.stages[i] && c.stages[i].due) || x11Weekday(addDays(c.due, -14 * (sbaStagesOf(c).length - 1 - i)));
  function stageOf(c, k) {
    const key = c.id + "|" + k.id, p = S.progress[key] || "not_started", st = (S.sbaStage || {})[key], N = sbaStagesOf(c).length;
    if (p === "submitted") return N;
    if (p === "not_started") return 0;
    return st >= 1 && st <= N - 1 ? st : Math.max(0, Math.min(N - 1, 1 + Math.floor(x11h(key + "stg") * 2)));
  }
  const stageLine = (c, k) => { const n = stageOf(c, k), N = sbaStagesOf(c).length; if (n >= N) return `All ${N} stages done`; const d = stageDue(c, n); return `Stage ${n + 1} of ${N}: ${sbaStagesOf(c)[n]}, due ${fmtDate(d)}`; };
  const stageBar = (n, N = 4) => `<span class="x11-stagebar" aria-label="${n} of ${N} stages done">${Array.from({ length: N }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>`;
  sbaRow = function (c, k) {
    const [label, tone] = SBA_STATUS[S.progress[c.id + "|" + k.id] || "not_started"], d = daysUntil(c.due), n = stageOf(c, k);
    return `<div class="row sba-row"><div class="main"><span class="title" style="font-weight:600">${esc(c.subject)}</span><span class="detail">${esc(c.title)} · <span class="due ${dueClass(d)}">${dueLabel(d)}</span></span><span class="detail x11-stage-line">${stageBar(n, sbaStagesOf(c).length)}${esc(stageLine(c, k))}</span></div><span class="pill ${tone}">${label}</span></div>`;
  };
  sbaBody = function () {
    const list = S.sbas.filter((c) => !S.sbaClass || c.classId === S.sbaClass).sort((a, b) => a.due.localeCompare(b.due));
    return `${sbaCxcHtml()}<section class="group" id="sba-behind">${sbaBehindHtml()}</section>
      <section class="group">
        <div class="group-head"><span class="group-title">All SBAs</span></div>
        <div class="card list">${list.map((c) => {
          const studs = S.students.filter((s) => s.classId === c.classId);
          const done = studs.filter((s) => S.progress[c.id + "|" + s.id] === "submitted").length;
          const d = daysUntil(c.due), open = S.openSba === c.id;
          return `<div class="${open ? "open" : ""}" data-sba-wrap="${c.id}">
            <button class="row tap" data-open-sba="${c.id}" aria-expanded="${open}">
              ${ring(studs.length ? done / studs.length : 0, "ring-" + c.id)}
              <div class="main" style="flex:1"><span class="title" style="font-weight:600">${esc(c.subject)}</span><span class="detail">${esc(c.title)} · ${cname(c.classId)} · <span id="cnt-${c.id}">${done}/${studs.length}</span> in</span></div>
              <span class="due ${dueClass(d)}">${dueLabel(d)}</span>${I.chev}
            </button>
            <div class="expand ${open ? "open" : ""}"><div><div class="expand-inner">
              <div class="x11-stages">${sbaStagesOf(c).map((s, i) => `<span><b>${i + 1}. ${esc(s)}</b><em>${fmtDate(stageDue(c, i))}</em></span>`).join("")}</div>
              ${studs.map((s) => { const n = stageOf(c, s); return `
              <div class="row x11-stu"><span class="title" style="font-size:15px">${esc(s.name)}</span>
                <span class="x11-steps" role="group" aria-label="Stages done for ${esc(s.name)}">${sbaStagesOf(c).map((st, i) => `<button type="button" class="${i < n ? "on" : ""}" data-x11-stage="${c.id}|${s.id}|${i + 1 === n ? i : i + 1}" aria-pressed="${i < n}" title="${esc(st)}">${i + 1}</button>`).join("")}</span></div>`; }).join("")}
              <p class="footnote">Tap a stage when the student finishes it. Parents and the student see the stage straight away.</p></div></div></div>
          </div>`;
        }).join("")}</div>
      </section>`;
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-x11-stage]"); if (!b || S.role !== "teacher") return;
    e.preventDefault(); e.stopPropagation();
    const [cid, kid, nS] = b.dataset.x11Stage.split("|"), n = Number(nS), key = cid + "|" + kid;
    (S.sbaStage || (S.sbaStage = {}))[key] = n;
    const c = S.sbas.find((x) => x.id === cid), k = findStudent(kid), N = c ? sbaStagesOf(c).length : 4;
    S.progress[key] = n === 0 ? "not_started" : n >= N ? "submitted" : "in_progress";
    if (k && c) audit(`SBA ${c.subject}: ${k.name} at stage ${n} of ${N}`);
    rerenderKeepScroll(); if (S.tool) refreshTool();
  }, true);
