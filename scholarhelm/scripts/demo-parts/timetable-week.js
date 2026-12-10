  // ======== Round 5: the timetable as a week grid ========
  // Monday to Friday across the top, the periods down the side. Each lesson is a
  // small coloured block with a short subject name and the room. Today's column is
  // highlighted and the lesson on now is outlined. Tap a block for the details.
  // The old day timeline is still there under "Day".
  const TTW_SHORT = { "English A": "English", Mathematics: "Maths", "Information Technology": "IT", "Principles of Business": "POB", "Integrated Science": "Sci.", "Social Studies": "Soc. St.", Spanish: "Span.", "Physical Education": "PE" };
  const ttwShort = (s) => TTW_SHORT[s] || s;
  const ttwRoom = (r) => String(r || "").replace(/^Room /, "Rm ").replace("Science Lab", "Lab").replace("Computer Lab", "Comp.").replace("Sports Field", "Field").replace("Language Room", "Lang.");
  const TTW = { cid: null };
  function timetableWeek(modeSeg) {
    let cid, head, pick = "";
    if (S.role === "teacher") {
      const [, , form] = meTeacher(), view = S.ttClass || form.id, vc = getClass(view);
      pick = `<div class="tt-pick">${seg("ttgrade", "", FORM_GRADES.map((g) => [String(g), g === 12 ? "L6" : g === 13 ? "U6" : String(g)]), String(vc.grade), "lg")}
        ${seg("ttclass", "", FORM_LETTERS.map((L) => [classes.find((c) => c.schoolId === "dhs" && c.name === `${vc.grade}${L}`).id, L]), view, "lg")}
        ${view !== form.id ? `<button class="btn tinted small" data-tt-mine="${form.id}">Back to My Class (${esc(form.name)})</button>` : ""}</div>`;
      cid = view; head = `Class ${esc(vc.name)}${view === form.id ? " (your form class)" : ""}`;
    } else {
      const who = S.role === "student" ? findStudent(S.me) : curKid();
      if (S.role === "parent") pick = kidSwitch();
      if (!who || who.schoolId !== "dhs") {
        const sch = who ? schoolById(who.schoolId).name : "The school";
        return `<div class="largetitle"><h1>Timetable</h1><p>The school week at a glance.</p></div>${modeSeg}${pick}<div class="hint">${esc(sch)} hasn't put its timetable on ScholarHelm JA yet.</div>`;
      }
      cid = who.classId; head = `${S.role === "student" ? "My week" : `${esc(first(who.name))}'s week`} · ${esc(cname(who.classId))}`;
    }
    TTW.cid = cid;
    const live = isSchoolDay(), today = todayWd(), d = new Date(), n = d.getHours() * 60 + d.getMinutes();
    const days = DAYS.map((_, wd) => daySlots(cid, wd));
    const ROWS = [1, 2, 3, "Break", 4, 5, "Lunch", 6, 7, 8];
    const cell = (wd, p) => {
      const sl = days[wd].find((x) => (x.kind === "lesson" || x.kind === "free") && x.period === p), tc = live && wd === today ? " tcol" : "";
      if (!sl) return `<span class="ttw-cell off${tc}" aria-label="${DAYS[wd]}, period ${p}: no class (early dismissal)">–</span>`;
      const now = live && wd === today && sl.start <= n && n < sl.end, cancel = sl.kind === "free";
      const col = cancel ? "#8e8e93" : SUBJECT_COLORS[sl.sub] || "#8e8e93", room = cancel ? "" : roomFor(sl.sub, getClass(cid).name);
      return `<button type="button" class="ttw-cell${tc}${now ? " now" : ""}${cancel ? " cancel" : ""}${sl.changed ? " changed" : ""}" style="--c:${col}" data-ttw="${wd}|${p}"
        aria-label="${DAYS[wd]}, period ${p}, ${hhmm(sl.start)} to ${hhmm(sl.end)}: ${esc(cancel ? `cancelled (was ${sl.was})` : `${sl.sub}, ${room}`)}${now ? ", on now" : ""}">
        <b>${esc(cancel ? "Cancelled" : ttwShort(sl.sub))}</b><span>${esc(cancel ? ttwShort(sl.was) : ttwRoom(room))}</span></button>`;
    };
    const grid = `<div class="ttw-scroll"><div class="ttw" role="grid" aria-label="Timetable for the week">
      <span class="ttw-corner" aria-hidden="true"></span>
      ${DAYS.map((dn, wd) => `<span class="ttw-head${live && wd === today ? " today" : ""}">${live && wd === today ? "Today" : dn.slice(0, 3)}</span>`).join("")}
      ${ROWS.map((p) => {
        if (typeof p === "string") { const [a, b] = p === "Break" ? ["10:25", "10:45"] : ["12:20", "1:00"]; return `<span class="ttw-time ttw-time-thin" aria-hidden="true"></span><span class="ttw-break">${p} · ${a}–${b}</span>`; }
        const [a] = PERIODS[p - 1];
        return `<span class="ttw-time"><b>${a}</b><small>P${p}</small></span>${DAYS.map((_, wd) => cell(wd, p)).join("")}`;
      }).join("")}
    </div></div>`;
    return `<div class="largetitle"><h1>Timetable</h1><p>${head}</p></div>
      ${modeSeg}${pick}${live ? nowCard(days[today], true) : ""}${grid}
      ${live ? changesNote(days[today]) : ""}
      <p class="footnote">Tap a lesson for the teacher, room and time.${live ? " Today's column is blue, and the lesson on now has a blue outline." : ""}${S.role === "teacher" ? " To ask for a change, open Day." : ""}</p><div class="tab-space"></div>`;
  }
  function ttwSheet(wd, p) {
    const cid = TTW.cid; if (!cid) return;
    const sl = daySlots(cid, wd).find((x) => (x.kind === "lesson" || x.kind === "free") && x.period === p); if (!sl) return;
    const cancel = sl.kind === "free", room = cancel ? "" : roomFor(sl.sub, getClass(cid).name), col = cancel ? "#8e8e93" : SUBJECT_COLORS[sl.sub] || "#8e8e93";
    const row = (k, v) => `<div class="row"><span class="k">${k}</span><span class="v">${esc(v)}</span></div>`;
    const el = sheet(`<div class="ttw-sheet-head" style="--c:${col}"><span class="ttw-dot" aria-hidden="true"></span><b>${esc(cancel ? "Cancelled" : sl.sub)}</b></div>
      <span class="sub">${DAYS[wd]} · Period ${p} · ${hhmm(sl.start)}–${hhmm(sl.end)}</span>
      <div class="card list kv">${cancel ? row("Was", sl.was) : row("Teacher", sl.teacher) + row("Room", room)}${row("Time", `${hhmm(sl.start)} to ${hhmm(sl.end)}`)}${row("Class", cname(cid))}</div>
      ${sl.changed ? `<p class="footnote" style="margin:0">Changed${sl.was && !cancel ? ` from ${esc(sl.was)}` : ""}${sl.by ? ` by ${esc(sl.by)}` : ""}${sl.note ? `: ${esc(sl.note)}` : ""}.</p>` : ""}`);
    el.classList.add("ttw-sheet");
    const c = el.querySelector(".sso-cancel"); if (c) c.textContent = "Done";
  }
