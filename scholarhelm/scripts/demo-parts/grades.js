  // ======== Round 5: Grades, calm and minimal ========
  // One summary at the top (the average and a small ring), then one row per subject
  // (mark, a small trend arrow, chevron). A subject opens on its own page with a
  // simple chart and every assessment. Everything else (the full report with
  // strengths, trends and the teacher's comment, the report card, attendance,
  // homework, exams) is one tap away under "More". Nothing was removed.
  const grRing = (pct) => { const r = 26, c = 2 * Math.PI * r;
    return `<svg class="gr-ring" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" class="gr-ring-track"/><circle cx="32" cy="32" r="${r}" class="gr-ring-bar" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - Math.max(0, Math.min(100, pct)) / 100)).toFixed(1)}"/></svg>`; };
  const grTrend = (d) => d >= 2 ? `<span class="gr-tr up" role="img" aria-label="Up ${d} points">↑</span>` : d <= -2 ? `<span class="gr-tr down" role="img" aria-label="Down ${-d} points">↓</span>` : `<span class="gr-tr flat" role="img" aria-label="Steady">→</span>`;
  const grKid = () => S.role === "student" ? findStudent(S.me) || findStudent(S.stu.signedIn) : curKid();
  const grRow = (title, detail, attrs) => `<button type="button" class="row tap gr-more" ${attrs}><span class="main"><span class="title">${title}</span><span class="detail">${detail}</span></span>${I.chev}</button>`;
  function grMain(k) {
    const subs = marksOf(k), avg = Math.round(avgOf(subs, (m) => m.term)), d = avg - Math.round(avgOf(subs, (m) => m.last)), par = S.role === "parent";
    return `<div class="card gr-sum">${grRing(avg)}<div class="gr-sum-txt"><span class="gr-cap">Term 1 average</span><b class="gr-big">${avg}<small>%</small></b><span class="gr-sub">${letter(avg)} · ${d ? `${d > 0 ? "up" : "down"} ${Math.abs(d)} from last term` : "same as last term"}</span></div></div>
      <section class="gr-group"><h2 class="gr-h">Subjects</h2><div class="card list gr-list">${subs.map((m) => `<button type="button" class="row tap gr-row" data-gr-sub="${esc(m.sub)}" aria-label="${esc(m.sub)}: ${m.term}%, ${letter(m.term)}. Open"><span class="main"><span class="title">${esc(m.sub)}</span><span class="detail">${esc(m.teacher)}</span></span><span class="gr-val"><b>${m.term}%</b><small>${letter(m.term)}</small></span>${grTrend(m.term - m.last)}${I.chev}</button>`).join("")}</div></section>
      <section class="gr-group"><h2 class="gr-h">More</h2><div class="card list gr-list">
        ${grRow("Full report", "Strengths, trends, test scores and the form teacher's comment", 'data-gr-more="report"')}
        ${grRow("Report card", "Term 1 report card", `data-open-report="${k.id}"`)}
        ${par ? grRow("Attendance, homework and exams", "Missing work and what's coming up", 'data-gr-more="overview"') : ""}
        ${par ? grRow("Homework", "Assignments handed in and due", 'data-tool="homework"') : ""}
        ${grRow("Exams and calendar", "Dates for tests and exams", 'data-go="timetable" data-ttmode="cal"')}
      </div></section>`;
  }
  function grChart(pts, ca) {
    const W = 320, H = 150, L = 30, R = 12, T = 14, B = 26, lo = Math.max(0, Math.floor((Math.min(...pts.map((p) => p[1]), ca) - 10) / 10) * 10), hi = 100;
    const X = (i) => L + (i / (pts.length - 1)) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    const line = pts.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ");
    const area = `${line} L${X(pts.length - 1).toFixed(1)},${Y(lo).toFixed(1)} L${X(0).toFixed(1)},${Y(lo).toFixed(1)} Z`;
    const ticks = [lo, Math.round((lo + hi) / 2), hi];
    return `<svg class="gr-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Marks over time: ${pts.map((p) => `${p[0]} ${p[1]}%`).join(", ")}. Class average ${ca}%.">
      ${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" class="gr-grid"/><text x="${L - 6}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end" class="gr-axis">${t}</text>`).join("")}
      <line x1="${L}" x2="${W - R}" y1="${Y(ca).toFixed(1)}" y2="${Y(ca).toFixed(1)}" class="gr-avg"/><text x="${W - R}" y="${(Y(ca) - 5).toFixed(1)}" text-anchor="end" class="gr-axis">Class ${ca}%</text>
      <path d="${area}" class="gr-area"/><path d="${line}" class="gr-line" pathLength="1"/>
      ${pts.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${i === pts.length - 1 ? 5 : 3.5}" class="gr-dot${i === pts.length - 1 ? " last" : ""}"/><text x="${X(i).toFixed(1)}" y="${H - 6}" text-anchor="middle" class="gr-axis">${p[3]}</text>`).join("")}
    </svg>`;
  }
  function grSubject(k, sub) {
    const m = marksOf(k).find((x) => x.sub === sub); if (!m) { S.grSub = null; return ""; }
    const ca = Math.round(avgOf(S.students.filter((x) => x.classId === k.classId), (x) => marksOf(x).find((y) => y.sub === sub).term));
    const pts = [["Last term", m.last, null, "Last"], ...m.tests.map((t, i) => [t.name, t.score, addDays(todayISO(), -t.daysAgo), ["T1", "Mid", "T2"][i] || "Test"]), ["Term 1 mark", m.term, null, "Now"]];
    return `<div class="thread-head gr-back-row"><button type="button" class="back" data-gr-back="1">${I.chev}Grades</button></div>
      <div class="largetitle gr-title"><h1>${esc(sub)}</h1><p>${esc(m.teacher)} · ${esc(cname(k.classId))}${S.role === "parent" ? ` · ${esc(first(k.name))}` : ""}</p></div>
      <div class="card gr-sum">${grRing(m.term)}<div class="gr-sum-txt"><span class="gr-cap">Term 1 mark</span><b class="gr-big">${m.term}<small>%</small></b><span class="gr-sub">${letter(m.term)} · class average ${ca}%</span></div></div>
      <section class="gr-group"><h2 class="gr-h">Progress</h2><div class="card pad gr-chart-card">${grChart(pts, ca)}</div></section>
      <section class="gr-group"><h2 class="gr-h">Assessments</h2><div class="card list gr-list">${pts.slice().reverse().map((p) => `<div class="row gr-arow"><span class="main"><span class="title">${esc(p[0])}</span><span class="detail">${p[2] ? fmtDate(p[2]) : p[3] === "Now" ? "This term" : "Previous term"}</span></span><span class="gr-val"><b>${p[1]}%</b><small>${letter(p[1])}</small></span></div>`).join("")}</div></section>
      ${m.by ? `<p class="footnote">Updated by ${esc(m.by)}.</p>` : ""}`;
  }
  function grNav(sub) {
    const run = () => { S.grSub = sub; render(); window.scrollTo(0, 0); };
    if (document.startViewTransition && !reduced) { document.documentElement.dataset.nav = sub ? "push" : "pop"; document.startViewTransition(run).finished.finally(() => delete document.documentElement.dataset.nav); } else run();
  }
  views.grades = () => {
    const k = curKid(), sch = schoolById(k.schoolId);
    if (k.schoolId !== "dhs") return `<div class="largetitle"><h1>Grades</h1></div>${kidSwitch()}<div class="hint">${esc(sch.name)} hasn't put grades on ScholarHelm JA yet. When ${esc(first(k.name))}'s teachers enter marks, they show up here.</div><div class="tab-space"></div>`;
    if (S.grSub) return grSubject(k, S.grSub) + `<div class="tab-space"></div>`;
    return `<div class="largetitle"><h1>Grades</h1><p>${esc(first(k.name))} · ${esc(cname(k.classId))} · Term 1</p></div>${kidSwitch()}${grMain(k)}<div class="tab-space"></div>`;
  };
  views.mygrades = () => {
    const me = findStudent(S.me) || findStudent(S.stu.signedIn), view = S.myGbView === "sba" ? "sba" : "marks";
    if (view === "marks" && S.grSub && me.schoolId === "dhs") return grSubject(me, S.grSub) + `<div class="tab-space"></div>`;
    return `<div class="largetitle"><h1>Grades</h1><p>Term 1 · ${esc(cname(me.classId))}</p></div>
      ${seg("mygbview", "", [["marks", "Marks"], ["sba", "SBAs"]], view, "lg")}
      ${view === "sba" ? views.mysba().replace(/<div class="largetitle">[\s\S]*?<\/div>/, "") : me.schoolId === "dhs" ? grMain(me) : `<div class="hint">${esc(schoolById(me.schoolId).name)} hasn't put marks on ScholarHelm JA yet.</div>`}<div class="tab-space"></div>`;
  };
  // Swipe back from the left edge, or tap the Grades tab again, returns from a subject.
  const grBack0 = backTarget;
  backTarget = function () { if (S.grSub && (S.tab === "grades" || S.tab === "mygrades")) return () => grNav(null); return grBack0(); };
  const grGo0 = go;
  go = function (tab, back) { if (tab === S.tab && S.grSub) return grNav(null); return grGo0(tab, back); };
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-gr-sub], [data-gr-back], [data-gr-more], [data-ttw]"); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    if (t.dataset.ttw) { const [wd, p] = t.dataset.ttw.split("|").map(Number); return ttwSheet(wd, p); }
    if (t.dataset.grSub) return grNav(t.dataset.grSub);
    if (t.dataset.grBack) return grNav(null);
    const k = grKid(); if (!k) return;
    if (t.dataset.grMore === "report") openPanel(`Full report · ${first(k.name)}`, reportFor(k));
    else if (t.dataset.grMore === "overview") openPanel(`${first(k.name)} · attendance and work`, parentDash(k));
  }, true);
