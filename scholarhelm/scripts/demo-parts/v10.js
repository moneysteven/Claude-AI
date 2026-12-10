  // ======== v10 master prompt, Stage 1: route, parish and stop rules (R1–R8) ========
  // The same rules the database enforces in the real app, checked here on the demo data and
  // shown in plain words on the admin's Transport screen ("Ready to drive" only when all pass).
  // Demo High's pin is invented (Half Way Tree, demo). Bus 12 picks up in Portmore (St. Catherine)
  // for a school in St. Andrew, so it is an approved cross-parish route.
  if (!isFinite(HOME.lat)) Object.assign(HOME, { lat: 18.01206, lng: -76.79674, exact: true, demoPin: true }); // R6
  {
    const b1 = buses.find((b) => b.id === "bus1");
    if (b1 && b1.crossParish == null) Object.assign(b1, { crossParish: true, crossApprovedBy: "Principal, Demo High School (demo)" });
  }
  const V10_PARISH_CACHE = new Map();
  const stopParish = (s) => { const k = s.lat + "," + s.lng; if (!V10_PARISH_CACHE.has(k)) V10_PARISH_CACHE.set(k, parishAt(s.lat, s.lng)); return V10_PARISH_CACHE.get(k); };
  // Every parish a route serves, in the order the bus meets them, ending with the school's parish.
  function routeParishes(b) {
    const sc = schoolById(b.schoolId), out = [];
    b.stops.forEach((s) => { const p = stopParish(s); if (p && out[out.length - 1] !== p) out.push(p); });
    if (sc && out[out.length - 1] !== sc.parish) out.push(sc.parish);
    return out;
  }
  const routeParishLabel = (b) => routeParishes(b).map(parishName).join(" → ");
  // R1–R7, each in plain words. Returns [ok, label, detail, fix] rows.
  function routeRules(b) {
    const sc = schoolById(b.schoolId), rows = [];
    rows.push([!!sc, "Route belongs to one school", sc ? sc.name : "This route has no school. Choose its school."]); // R1
    const away = sc ? b.stops.filter((s) => stopParish(s) && stopParish(s) !== sc.parish) : [];
    const r3 = !away.length || (b.crossParish && b.crossApprovedBy);
    rows.push([r3, "Stops are in the school's parish", !away.length ? `All stops are in ${parishName(sc.parish)}.`
      : r3 ? `Cross-parish route approved by ${b.crossApprovedBy}: ${routeParishLabel(b)}.`
      : `Stop "${away[0].name}" is in ${parishName(stopParish(away[0]))}. Mark this route as cross-parish or move the stop.`, r3 ? null : "xp"]); // R2, R3
    const riders = everyone().filter((k) => k.busId === b.id), wrong = riders.filter((k) => k.schoolId !== b.schoolId || (k.stopId && !b.stops.some((s) => s.id === k.stopId)));
    rows.push([!wrong.length, "Each student's stop is on this route", wrong.length ? `${first(wrong[0].name)}'s stop isn't on ${b.number}'s route.` : `${plural(riders.length, "student")} checked.`]); // R4
    const acct = S.drivers.find((d) => d.busId === b.id), dbl = acct && S.drivers.filter((d) => d.name === acct.name && d.busId && d.busId !== b.id);
    const r5 = !acct || (acct.schoolId === b.schoolId && !(dbl && dbl.length));
    rows.push([r5, "Driver works for this school only, one run at a time", !acct ? "No driver yet." : r5 ? `${acct.name}, ${sc ? sc.short || sc.name : ""}.` : `${acct.name} is booked on another route at the same time.`]); // R5
    const pin = sc && isFinite(sc.lat) && sc.lat ? sc : null;
    rows.push([!!pin, "School has a map pin", pin ? (sc.demoPin ? "Demo pin at Half Way Tree." : "Pin set.") : `${sc ? sc.name : "The school"} has no pin. Add it in School settings.`]); // R6
    const end = b.route.length ? { lat: b.route[b.route.length - 1][0], lng: b.route[b.route.length - 1][1] } : null, gap = pin && end ? dist(end, pin) : Infinity;
    rows.push([gap <= 300, "Route ends at the school", gap <= 300 ? `Ends ${Math.round(gap)} m from the school pin.` : `The route ends ${gap === Infinity ? "nowhere near" : (gap / 1000).toFixed(1) + " km from"} the school. Upload the route again.`]); // R7
    return rows;
  }
  // R8: "Ready to drive" only when every rule passes, as well as the old checks.
  const v10ReadyChecks0 = readyChecks;
  readyChecks = function (b) { return [...routeRules(b).map(([ok, label, detail]) => [ok, label, detail]), ...v10ReadyChecks0(b)]; };
  // A failing R3 gets a fix button for the admin: approve the route as cross-parish (logged).
  const v10ReadyHtml0 = readyHtml;
  readyHtml = function (b) {
    const html0 = v10ReadyHtml0(b), xp = routeRules(b).find((r) => r[3] === "xp");
    return xp ? html0.replace("</div>", `</div><div class="row"><button type="button" class="btn tinted small" data-v10-xp="${b.id}">Approve as Cross-Parish Route</button></div>`) : html0;
  };
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v10-xp]"); if (!t || S.role !== "admin") return;
    e.preventDefault(); const b = bus(t.dataset.v10Xp), adm = myAdmin();
    b.crossParish = true; b.crossApprovedBy = adm ? `${adm.name}, ${adm.title}` : "School admin";
    audit(`${b.number} approved as a cross-parish route (${routeParishLabel(b)})`); rerenderKeepScroll();
  }, true);

  // Directory problems (admin): schools whose pin sits in a different parish from the one listed.
  // Never moved silently; each needs checking against the Ministry directory. [Owner to fill in: confirm each]
  function directoryProblems() {
    return SCHOOLS.filter((x) => !x.dupOf && !x.demo && x.id !== HOME.id && isFinite(x.lat) && x.lat && !x.directoryVerified)
      .map((x) => ({ x, at: parishAt(x.lat, x.lng) })).filter((r) => r.at && r.at !== r.x.parish);
  }
  let V10_DIR = null;
  const v10Admin0 = views.admin;
  views.admin = () => {
    const out = v10Admin0();
    if (S.role !== "admin" || isPrimRole()) return out;
    V10_DIR = V10_DIR || directoryProblems();
    if (!V10_DIR.length) return out;
    return out + `<section class="group"><div class="group-head"><span class="group-title">Directory problems</span></div>
      <button type="button" class="card pad pend-card" data-v10-dir="1"><b>${plural(V10_DIR.length, "school")} with a pin in another parish</b><span>The listed parish and the map pin disagree. Check each against the Ministry school directory. Nothing has been moved.</span></button></section>`;
  };
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v10-dir]"); if (!t) return;
    e.preventDefault();
    sheet(`<b>Directory problems</b><span class="sub">Listed parish, then where the pin is. [Owner to fill in: confirm each against the Ministry school directory]</span>
      <div class="card list">${(V10_DIR || []).map(({ x, at }) => `<div class="row"><span class="main"><span class="title">${esc(x.name)}</span><span class="detail">Listed: ${esc(parishName(x.parish))} · Pin: ${esc(parishName(at))}</span></span></div>`).join("")}</div>`);
  }, true);

  // ---------------------------------------------------------------------------------------------
  // D1 + D2. A clash-free timetable, and teachers who belong to one school.
  // Classes go in blocks of eight. Each block has its own eight subject teachers, and within a
  // block the eight classes take the eight subjects in a rotation, so no teacher is ever in two
  // rooms at once (checked by v10Clashes()). Demo High's first block keeps the original eight
  // teachers (11B has Mr. Campbell for Mathematics); other blocks use the form teachers.
  // Other schools get their own invented names, never Demo High's.
  const V10_OTHER_NAMES = ["Barrett", "Brooks", "Clarke-Hall", "Dixon", "Ellington", "Ferguson", "Gayle", "Harris", "Ingram", "Jarrett", "Kerr", "Lindo",
    "Malcolm", "Nelson", "Ormsby", "Palmer", "Quest", "Rose", "Sinclair", "Tulloch", "Vassell", "Whyte-Lee", "Archer", "Bogle", "Chin", "Dunkley", "Ebanks", "Foster", "Grey", "Hinds"];
  const V10_TITLES = ["Mr.", "Mrs.", "Ms.", "Miss"];
  let V10_DHS = null;
  function v10Dhs() {
    if (V10_DHS) return V10_DHS;
    const gOrder = [11, 10, 9, 8, 7, 12, 13], legacy = (c) => (/^c\d/.test(c.id) ? 0 : 1);
    const order = classes.filter((c) => c.schoolId === "dhs").sort((a, c) => legacy(a) - legacy(c) || gOrder.indexOf(a.grade) - gOrder.indexOf(c.grade) || a.name.localeCompare(c.name));
    const base = SUBJECTS.map((x) => x[1]), pool = [];
    order.forEach((c) => { if (c.teacher && !base.includes(c.teacher) && !pool.includes(c.teacher)) pool.push(c.teacher); });
    ["Mrs. Daley", "Mr. Ellis", "Ms. Pryce", "Mr. Gooden", "Mrs. Lyn", "Mr. Bent"].forEach((n) => pool.push(n));
    return (V10_DHS = { pos: new Map(order.map((c, i) => [c.id, i])), pool });
  }
  function v10Pos(classId) {
    const c = getClass(classId);
    if (c.schoolId === "dhs") { const i = v10Dhs().pos.get(classId); if (i != null) return { g: Math.floor(i / SUBJECTS.length), j: i % SUBJECTS.length }; }
    const g = /^K/.test(c.name) ? 0 : parseInt(c.name, 10) || 0, L = Math.max(0, "ABCDE".indexOf(String(c.name).slice(-1)));
    const i = g * 5 + L; return { g: Math.floor(i / SUBJECTS.length), j: i % SUBJECTS.length };
  }
  function subjTeacher(classId, sub) {
    const s = Math.max(0, SUBJECTS.findIndex((x) => x[0] === sub)), { g } = v10Pos(classId), sch = getClass(classId).schoolId;
    if (sch === "dhs") return g === 0 ? SUBJECTS[s][1] : v10Dhs().pool[(g - 1) * SUBJECTS.length + s] || SUBJECTS[s][1];
    const k = g * SUBJECTS.length + s, off = Math.floor(rnd(sch + "staff") * V10_OTHER_NAMES.length);
    return `${V10_TITLES[k % 4]} ${V10_OTHER_NAMES[(Math.floor(k / 4) + off) % V10_OTHER_NAMES.length]}`;
  }
  timetable = function (classId, wd = todayWd(), raw) {
    const { j } = v10Pos(classId);
    const base = PERIODS.map(([time, end], i) => { const sub = SUBJECTS[(i + j + wd * 3) % SUBJECTS.length][0]; return { period: i + 1, time, end, sub, teacher: subjTeacher(classId, sub) }; });
    if (raw) return base;
    return base.map((l) => {
      const e = S.ttEdits[`${classId}|${wd}|${l.period}`]; if (!e) return l;
      if (e.sub === "Cancelled") return { ...l, sub: "Cancelled", teacher: "", cancelled: true, changed: true, was: l.sub, by: e.by, note: e.note };
      return { ...l, sub: e.sub, teacher: subjTeacher(classId, e.sub), changed: true, was: l.sub, by: e.by, note: e.note };
    });
  };
  // Any teacher in two places in the same period, across every Demo High class and weekday.
  function v10Clashes() {
    const seen = new Map(), out = [];
    classes.filter((c) => c.schoolId === "dhs").forEach((c) => [0, 1, 2, 3, 4].forEach((wd) => timetable(c.id, wd, true).forEach((l) => {
      const key = `${l.teacher}|${wd}|${l.period}`; if (seen.has(key)) out.push(`${l.teacher}: ${seen.get(key)} and ${c.name}, day ${wd + 1} period ${l.period}`); else seen.set(key, c.name);
    })));
    return out;
  }
  window.v10Clashes = v10Clashes; // for the automatic check
  const v10Marks0 = marksOf;
  marksOf = function (k) { return v10Marks0(k).map((m) => ({ ...m, teacher: subjTeacher(k.classId, m.sub) })); };
  const v10SchoolTeachers0 = schoolTeachers;
  schoolTeachers = function (id) {
    const list = v10SchoolTeachers0(id); if (id !== "dhs") return list;
    const byName = new Map(list.map((t) => [t.name, t]));
    classes.filter((c) => c.schoolId === "dhs").forEach((c) => SUBJECTS.forEach(([sub]) => {
      const n = subjTeacher(c.id, sub), t = byName.get(n) || { name: n, subjects: [], forms: [], email: "", added: null };
      if (!t.subjects.includes(sub)) t.subjects.push(sub); byName.set(n, t);
    }));
    return [...byName.values()].sort((a, c) => a.name.replace(/^\S+\s/, "").localeCompare(c.name.replace(/^\S+\s/, "")));
  };

  // ---------------------------------------------------------------------------------------------
  // D3. Attendance from the register. Each child has a seeded register for every school day of
  // the term so far (the same every time). Attendance = days present (late counts as present)
  // ÷ school days so far. Term dates are a GUESS. [Owner to fill in: 2026–27 term dates]
  const V10_TERMS = [["2026-09-07", "2026-12-18"], ["2027-01-04", "2027-03-31"], ["2027-04-12", "2027-07-02"]];
  const V10_CLOSED = { "2026-10-19": "National Heroes Day", "2026-12-25": "Christmas Day", "2027-01-01": "New Year's Day", "2027-02-10": "Ash Wednesday",
    "2027-03-26": "Good Friday", "2027-03-29": "Easter Monday" };
  const v10Wd = (iso) => new Date(iso + "T12:00:00Z").getUTCDay();
  function v10Term(iso) { return V10_TERMS.find(([a, b]) => iso >= a && iso <= b) || null; }
  function v10DateProblem(iso) {
    const wd = v10Wd(iso);
    if (wd === 0 || wd === 6) return "That date is a weekend.";
    if (V10_CLOSED[iso]) return `That date is a public holiday (${V10_CLOSED[iso]}).`;
    if (!v10Term(iso)) return "That date is in a holiday week, outside term (term dates are a GUESS until the school adds them).";
    return "";
  }
  const V10_REG = new Map();
  function v10Register(k) {
    const today = todayISO(), key = k.id + today; if (V10_REG.has(key)) return V10_REG.get(key);
    const term = v10Term(today) || V10_TERMS.filter(([a]) => a <= today).pop() || V10_TERMS[0];
    const last = addDays(today, -1) < term[1] ? addDays(today, -1) : term[1], chronic = rnd(k.id + "chronic") < 0.2, out = [];
    for (let d = term[0]; d <= last; d = addDays(d, 1)) {
      const wd = v10Wd(d); if (wd === 0 || wd === 6 || V10_CLOSED[d]) continue;
      const r = rnd(k.id + d), edge = wd === 1 || wd === 5 ? 1.6 : 1, pa = (chronic ? 0.14 : 0.025) * edge, pl = chronic ? 0.18 : 0.05;
      out.push({ d, wd, v: r < pa ? "absent" : r < pa + pl ? "late" : "present" });
    }
    V10_REG.set(key, out); return out;
  }
  function v10RegWithToday(k) { const r = v10Register(k).slice(); if (S.attendance[k.id] && v10Term(todayISO())) r.push({ d: todayISO(), wd: v10Wd(todayISO()), v: S.attendance[k.id] }); return r; }
  function attPctV10(k) { const r = v10RegWithToday(k); return r.length ? Math.round((r.filter((x) => x.v !== "absent").length / r.length) * 100) : 100; }
  function attLateV10(k) { return v10RegWithToday(k).filter((x) => x.v === "late").length; }
  attHistory = function (k) {
    const out = v10Register(k).slice(-20).reverse();
    if (S.attendance[k.id]) out.unshift({ d: todayISO(), wd: new Date().getDay(), v: S.attendance[k.id] });
    return out;
  };

  // ---------------------------------------------------------------------------------------------
  // D6. Marks release. A teacher's new mark is a draft; families keep seeing the last released
  // mark until the teacher taps Release, which tells them and is logged.
  function v10VisibleMark(k, sub) {
    const s = S.marks[`${k.id}|${sub}`]; if (!s) return null;
    if (s.released === false && (S.role === "parent" || S.role === "student")) return s.prev || null;
    return s;
  }
  function v10Draft(sid, sub, score, by) {
    const key = `${sid}|${sub}`, was = S.marks[key];
    const prev = was ? (was.released === false ? was.prev : was) : null;
    S.marks[key] = { score, by, at: new Date(), released: false, prev };
  }
  function v10Pending(sid, sub) { const s = S.marks[`${sid}|${sub}`]; return !!(s && s.released === false); }
  function v10ReleaseCard(studs, sub) {
    const n = studs.filter((x) => v10Pending(x.id, sub)).length, log = (S.markReleases || []).filter((r) => r.sub === sub).slice(-1)[0];
    return `<div class="card pad gb-release"><div><b>${n ? `${plural(n, "mark")} not released yet` : "All marks released"}</b><span class="sub">${n ? "Families can't see these marks until you release them." : log ? `Last released ${fmtDate(log.at.slice(0, 10), true)}, ${plural(log.n, "mark")}.` : "Families see every mark in this class."}</span></div>
      ${n ? `<button type="button" class="btn filled small" data-v10-rel="${esc(sub)}" data-v10-rel-ids="${studs.map((x) => x.id).join(",")}">Release ${plural(n, "Mark")}</button>` : ""}</div>`;
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v10-rel]"); if (!t || S.role !== "teacher") return;
    e.preventDefault(); const sub = t.dataset.v10Rel, ids = t.dataset.v10RelIds.split(","), done = [];
    ids.forEach((id) => { const s = S.marks[`${id}|${sub}`]; if (s && s.released === false) { s.released = true; s.relAt = new Date(); delete s.prev; done.push(id); notifyGrade(findStudent(id), sub, s.score); } });
    if (!done.length) return;
    const cls = cname(findStudent(done[0]).classId);
    (S.markReleases || (S.markReleases = [])).push({ sub, cls, n: done.length, by: meTeacher()[1], at: new Date().toISOString() });
    audit(`${sub} marks released for ${cls}: ${plural(done.length, "student")}`);
    banner({ app: "ScholarHelm JA", title: `${plural(done.length, "mark")} released`, body: `${sub} · ${cls}. Students and parents see them now.` });
    rerenderKeepScroll();
  }, true);
  // The classes a teacher teaches this subject to (falls back to every class if none, so the screen never empties).
  function v10MyClasses(sub, name) { const all = activeClasses(), mine = all.filter((c) => subjTeacher(c.id, sub) === name); return mine.length ? mine : all; }
