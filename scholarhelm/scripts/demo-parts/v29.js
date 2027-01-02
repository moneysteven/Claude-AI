  // ======== V29: Checkpoint 5 of the owner's FINAL LOCKED DESIGN prompt (Sunday 27 December 2026) ========
  // SCREEN 3, Progress, the same design as the real app (app/src/screens/progress/Progress.tsx and
  // SubjectSheet.tsx), with this preview's demo marks:
  // - header "Term 1 · Name" on the left and the child's school on the right, over a calm warm backdrop;
  // - the sculpted Term Momentum Ring: a recessed groove, a warm halo, ONE solid colour from v26Grade
  //   (the band of the term average shown inside it), never a gradient; the number counts up while the
  //   ring draws, then the subject rows arrive 40 ms apart (first visit only; Reduce Motion: none);
  // - the legend pill from the school's cut-offs (Settings › colour cut-offs), then "Up N% this term ·
  //   N% attendance";
  // - one rounded bar per subject, bar and number in one solid colour, with the word beside it;
  // - the Teacher Spotlight: the latest demo teacher note on a subject in the Good band;
  // - tapping a subject opens a frosted-glass sheet with its topics (weak topics flagged Watch or
  //   Support, with the word) and every piece of coursework with its grade.
  // Students reach the same screen from More › Marks. Primary schools keep their own Progress screen.
  // Demo data only: the topic names below are made up for the preview.
  const V29_TOPICS = {
    "English A": ["Comprehension", "Essay writing", "Poetry"], Mathematics: ["Number patterns", "Fractions", "Word problems"],
    "Information Technology": ["Spreadsheets", "Word processing", "Internet safety"], "Principles of Business": ["Business types", "Marketing", "Production"],
    "Integrated Science": ["Cells", "Forces", "Mixtures"], "Social Studies": ["Map skills", "Jamaican history", "Government"],
    Spanish: ["Vocabulary", "Listening", "Speaking"], "Physical Education": ["Fitness", "Athletics", "Team games"],
  };
  const V29_KIND = ["Classwork", "Test", "Homework"];
  const V29_CHEV = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  const V29_QUOTE = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M5 18c2.6-1.2 4-3.3 4-6.2V7H4v5h2.6c0 1.6-.8 2.8-2.3 3.6zM15 18c2.6-1.2 4-3.3 4-6.2V7h-5v5h2.6c0 1.6-.8 2.8-2.3 3.6z"/></svg>';

  function v29IsHigh(k) { return !!k && k.schoolId === "dhs" && !(typeof v27IsPrimKid === "function" && v27IsPrimKid(k)); }
  /** Everything the screen shows, from this preview's demo marks (the real app: public.family_progress). */
  function v29Data(k) {
    const subs = marksOf(k).map((m) => {
      const names = V29_TOPICS[m.sub] || ["Unit 1", "Unit 2", "Unit 3"];
      const items = m.tests.map((t, i) => ({ title: `${names[i % names.length]} ${V29_KIND[i % 3].toLowerCase()}`, kind: V29_KIND[i % 3], topic: names[i % names.length], percent: t.score, date: addDays(todayISO(), -t.daysAgo) }))
        .sort((a, b) => b.date.localeCompare(a.date));
      const topics = names.map((n) => { const it = items.filter((x) => x.topic === n); return { topic: n, average: Math.round(avgOf(it, (x) => x.percent)), count: it.length }; })
        .filter((x) => x.count).sort((a, b) => a.average - b.average);
      return { subject: m.sub, teacher: m.teacher, average: m.term, items, topics };
    });
    const avg = subs.length ? Math.round(avgOf(subs, (s) => s.average)) : null;
    // "Up N% this term": the term average now against the first piece of work this term (demo).
    const early = marksOf(k).length ? Math.round(avgOf(marksOf(k), (m) => m.tests[0].score)) : null;
    let att = null; try { att = attPctV10(k); } catch (_) { att = null; }
    let spot = null;
    try {
      const good = new Set(subs.filter((s) => (v26Grade(s.average) || {}).band === "good").map((s) => s.subject));
      spot = (v27Notes(k) || []).filter((n) => n.subject && good.has(n.subject)).sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.m || 0) - (a.m || 0))[0] || null;
    } catch (_) { spot = null; }
    return { subs, avg, trend: avg != null && early != null ? avg - early : null, att, spot };
  }
  const v29Trend = (d) => d == null ? "" : d > 0 ? `Up ${d}% this term` : d < 0 ? `Down ${-d}% this term` : "Steady this term";
  function v29Legend() {
    const c = v26Cut().grade;
    return `<ul class="v29-legend" data-legend="" aria-label="What the colours mean">${[["good", `Good · ${c.good}%+`], ["watch", `Watch · ${c.watch}–${c.good - 1}%`], ["support", `Support · under ${c.watch}%`]]
      .map(([b, t]) => `<li><i style="background:var(--ck2-${b})" aria-hidden="true"></i>${t}</li>`).join("")}</ul>`;
  }
  const v29Word = (g, cls = "v29-word") => `<span class="${cls}" style="color:${g.ink}"><i style="background:${g.fill}" aria-hidden="true"></i>${g.word}</span>`;
  function v29Ring(avg, g) {
    const R = 112, C = 2 * Math.PI * R, p = Math.max(0, Math.min(100, avg));
    return `<svg class="v29-ring" viewBox="0 0 264 264" aria-hidden="true" style="--v29-len:${((C * p) / 100).toFixed(1)}">
      <circle cx="132" cy="132" r="${R}" class="v29-groove" stroke-width="19"/>
      <circle cx="132" cy="132" r="${R}" class="v29-track" stroke-width="15"/>
      <circle cx="132" cy="132" r="${R}" class="v29-arc" data-v29-arc="" stroke-width="15" style="stroke:${g.fill};--v29-c:${C.toFixed(1)}" stroke-dasharray="${((C * p) / 100).toFixed(1)} ${C.toFixed(1)}"/>
      <circle cx="132" cy="132" r="${R}" class="v29-shine" stroke-width="2" stroke-dasharray="${((C * p) / 100).toFixed(1)} ${C.toFixed(1)}"/>
    </svg>`;
  }
  function v29Kid() { return S.role === "student" ? findStudent(S.me) || findStudent(S.stu.signedIn) : curKid(); }
  function v29Progress(k) {
    const d = v29Data(k), sch = schoolById(k.schoolId) || {}, kids = S.role === "parent" ? myKids() : [];
    const enter = !reduced && S.v29seen !== `${S.role}:${k.id}`;
    S.v29seen = `${S.role}:${k.id}`;
    S.v29enter = enter ? d.avg : null;
    const g = d.avg == null ? null : v26Grade(d.avg);
    const line = [v29Trend(d.trend), d.att == null ? "" : `${d.att}% attendance`].filter(Boolean).join(" · ");
    return `<div class="v29-prog${enter ? " v29-enter" : ""}" data-progress="">
      <div class="v29-sky" aria-hidden="true"><span class="v29-glow"></span></div>
      ${S.role === "parent" ? `<span class="demo-pill v29-demo" role="note">Demo data – not real</span>` : ""}
      <p class="v25-school" hidden></p>
      <div class="v29-head"><h1 class="v29-title" data-progress-title="">Term 1 · ${esc(k.name)}</h1><p class="v29-school" data-progress-school="">${esc(sch.name || "")}</p></div>
      ${kids.length > 1 ? `<div class="v27-kidseg v29-kids" role="group" aria-label="Child">${kids.map((x) => `<button type="button" class="chip" data-v27-kid="${x.id}" aria-pressed="${x.id === k.id}">${esc(first(x.name))}</button>`).join("")}</div>` : ""}
      ${!g ? `<div class="hint">No marks have been released this term yet. When a teacher releases a mark, it shows here.</div>` : `
      <section class="v29-hero" data-hero="" data-band="${g.band}" data-ring-pct="${d.avg}" aria-label="Term average ${d.avg}%, ${g.word}">
        <span class="v29-halo" aria-hidden="true"></span><span class="v29-disc" aria-hidden="true"></span>
        ${v29Ring(d.avg, g)}
        <span class="v29-face" aria-hidden="true"></span>
        <span class="v29-centre"><span class="v29-num"><span class="sr-only">${d.avg}%</span><span aria-hidden="true" data-count="">${enter ? Math.round(d.avg * 0.65) : d.avg}</span><small aria-hidden="true">%</small></span>
          <span class="v29-cap">Term average · ${d.subs.length === 1 ? "1 subject" : `${d.subs.length} subjects`}</span>${v29Word(g)}</span>
      </section>
      ${v29Legend()}
      ${line ? `<p class="v29-line" data-progress-line="">${line}</p>` : ""}
      <ul class="v29-list" data-subjects="" aria-label="Subjects">${d.subs.map((s, i) => { const sg = v26Grade(s.average); return `<li class="v29-row" style="--i:${i}">
        <button type="button" class="v29-btn" data-v29-sub="${esc(s.subject)}" data-subject="${esc(s.subject)}" data-band="${sg.band}">
          <span class="v29-name">${esc(s.subject)}</span><span class="sr-only">: </span>
          <span class="v29-track-bar" aria-hidden="true"><i style="width:${Math.max(2, Math.min(100, s.average))}%;background:${sg.fill}"></i></span>
          <span class="v29-pct" style="color:${sg.ink}">${s.average}%<small>${sg.word}</small></span>${V29_CHEV}</button></li>`; }).join("")}</ul>
      ${d.spot ? `<figure class="v29-spot" data-spotlight=""><span class="v29-av v26-avatar-gold" aria-hidden="true">${esc(v27Initials(d.spot.teacher))}<span class="v29-badge">${V29_QUOTE}</span></span>
        <span class="v29-spot-text"><blockquote>“${esc(d.spot.text)}”</blockquote><figcaption>${esc(d.spot.teacher)}, ${esc(d.spot.subject)}</figcaption></span></figure>` : ""}
      <p class="v29-foot">Only marks a teacher has released are shown. Tap a subject for its topics and coursework.</p>`}
      <div class="tab-space"></div></div>`;
  }
  function v29Sheet(k, sub) {
    const s = v29Data(k).subs.find((x) => x.subject === sub); if (!s) return;
    const sg = v26Grade(s.average), weak = s.topics.filter((t) => v26Grade(t.average).band !== "good"), rest = s.topics.filter((t) => v26Grade(t.average).band === "good");
    const topic = (t) => { const tg = v26Grade(t.average); return `<li class="v29-topic" data-topic="${esc(t.topic)}" data-band="${tg.band}"><span class="v29-topic-name">${esc(t.topic)}</span><span class="v29-topic-pct" style="color:${tg.ink}">${t.average}%</span>${v29Word(tg, "v29-word v29-topic-word")}<span class="v29-track-bar" aria-hidden="true"><i style="width:${Math.max(2, t.average)}%;background:${tg.fill}"></i></span></li>`; };
    openPanel(sub, `<div class="v29-subj" data-subject-sheet="">
      <div class="v29-subj-sum" data-band="${sg.band}"><p class="v29-subj-big" style="color:${sg.ink}">${s.average}%${v29Word(sg)}</p>
        <p class="v29-cap">${s.items.length} pieces of work · ${esc(first(k.name))} · ${esc(s.teacher)}</p>
        <span class="v29-track-bar" aria-hidden="true"><i style="width:${Math.max(2, s.average)}%;background:${sg.fill}"></i></span></div>
      <h3 class="v29-h">Topics to work on</h3>
      ${weak.length ? `<ul class="v29-topics" data-weak-topics="">${weak.map(topic).join("")}</ul>` : `<p class="v29-none">Every topic is Good so far.</p>`}
      ${rest.length ? `<h3 class="v29-h">All topics</h3><ul class="v29-topics" data-good-topics="">${rest.map(topic).join("")}</ul>` : ""}
      <h3 class="v29-h">Coursework and grades</h3>
      <ul class="v29-work" data-coursework="">${s.items.map((it) => { const ig = v26Grade(it.percent); return `<li class="v29-item" data-band="${ig.band}"><span class="v29-item-main"><b>${esc(it.title)}</b><span>${esc(it.kind)} · ${esc(it.topic)} · Released ${esc(fmtDate(it.date, true))}</span></span>
        <span class="v29-item-score"><b style="color:${ig.ink}">${it.percent}% · ${letter(it.percent)}</b>${v29Word(ig)}</span></li>`; }).join("")}</ul>
      <p class="v29-foot">Only marks a teacher has released are shown.</p></div>`);
    const p = $("#panel"); if (p) p.classList.add("v29-panel", "v26-glass");
  }

  // ---------- The Progress tab (parents) and More › Marks (students) ----------
  const v29Grades0 = views.grades;
  views.grades = function () { const k = curKid(); return S.role === "parent" && v29IsHigh(k) ? v29Progress(k) : v29Grades0.apply(this, arguments); };
  const v29My0 = views.mygrades;
  views.mygrades = function () {
    const me = v29Kid();
    if (S.myGbView === "sba" || !v29IsHigh(me)) return v29My0.apply(this, arguments);
    return `${seg("mygbview", "", [["marks", "Marks"], ["sba", "SBAs"]], "marks", "lg")}${v29Progress(me)}`;
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-v29-sub]"); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    v26Tap();
    const k = S.role === "student" ? v29Kid() : curKid(); if (k) v29Sheet(k, b.dataset.v29Sub);
  }, true);

  // ---------- The grading colours elsewhere: gradebook, report card, attendance health ----------
  // A mark or rate always shows its number with the band's word beside the colour (v26Grade).
  function v29Mark(pct, kind = "grade") { const g = v26Grade(pct, kind); return g ? `<span class="v29-mark" data-band="${g.band}"><b style="color:${g.ink}">${pct}%</b>${v29Word(g)}</span>` : `${pct}%`; }
  function v29PaintNum(el, kind) {
    const p = parseFloat(String(el.value != null && el.tagName === "INPUT" ? el.value : el.textContent).replace(/[^\d.]/g, "")); const g = isFinite(p) ? v26Grade(p, kind) : null;
    const at = (el.tagName === "INPUT" && el.parentElement && el.parentElement.querySelector("[data-gb-grade]")) || el; // a gradebook row: after the letter
    let w = at.nextElementSibling && at.nextElementSibling.classList.contains("v29-gw") ? at.nextElementSibling : null;
    if (!g) { if (w) w.remove(); return; }
    if (el.tagName !== "INPUT") el.style.color = g.ink;
    const html = `<i style="background:${g.fill}" aria-hidden="true"></i>${g.word}`;
    if (!w) { at.insertAdjacentHTML("afterend", `<span class="v29-gw" data-band="${g.band}" style="color:${g.ink}">${html}</span>`); return; }
    w.dataset.band = g.band; w.style.color = g.ink; w.innerHTML = html;
  }
  function v29Paint() {
    document.querySelectorAll("#view .gb-in").forEach((el) => v29PaintNum(el, "grade"));
    document.querySelectorAll("#view .gb-avg > b").forEach((el) => v29PaintNum(el, "grade"));
    document.querySelectorAll("#view .v22-att-top > b").forEach((el) => v29PaintNum(el, "attendance"));
  }
  document.addEventListener("input", (e) => { if (e.target && e.target.classList && e.target.classList.contains("gb-in")) v29PaintNum(e.target, "grade"); }, true);

  // ---------- After each draw: the page class, the count-up ----------
  const v29Render0 = render;
  render = function () {
    v29Render0();
    v29Paint();
    const on = !!$("#view .v29-prog");
    document.body.classList.toggle("v29-onprog", on && S.role === "parent");
    const n = $("#view .v29-prog [data-count]"), target = S.v29enter;
    S.v29enter = null;
    if (n && target != null && !reduced) {
      const t0 = performance.now(), dur = 900;
      const step = (now) => { const x = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - x, 3); n.textContent = String(Math.round(target * e)); if (x < 1 && n.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  };
  window.__v29 = { data: (id) => v29Data(findStudent(id) || curKid()) };
