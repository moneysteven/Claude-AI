
  // ===============================================================================================
  // Owner comments, 11 December 2026: the "Today" card and "Your classes today" upgraded.
  // Same items, same taps, same order; a cleaner look. Things that need you come first as clear
  // rows with a count or icon and a plain status; the "all fine" items share one short line.
  const TS_ICON = (t) => /register|at school|absent|late/i.test(t) ? I.people : /homework|due/i.test(t) ? I.doc : /repl|update|message/i.test(t) ? I.bubble
    : /help|flag|risk|referral|incident|points|PATH/i.test(t) ? I.bell : /visitor|pickup|signed in/i.test(t) ? I.shield : I.check;
  const TS_STATE = { r: "Act now", o: "Keep an eye on it", "": "Waiting" };
  todayStrip = function () {
    if (!S.role || !signedIn(S.role) || S.role === "driver") return "";
    const items = todayItems(), good = goodNews(), red = items.filter((x) => x.tone === "r").length, amber = items.filter((x) => x.tone === "o").length;
    const say = items.map((x) => x.text).join(". ") + (good ? ". " + good : "");
    const need = items.filter((x) => x.tone !== "g"), fine = items.filter((x) => x.tone === "g");
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const row = (x) => { const m = x.text.match(/^(\d+)\s+(.+)$/);
      return `<button class="ts2-row ${x.tone || "w"}" ${x.attrs || ""}><span class="ts2-ico">${m ? `<b>${m[1]}</b>` : TS_ICON(x.text)}</span>
        <span class="ts2-txt"><b>${esc(m ? cap(m[2]) : x.text)}</b><small>${TS_STATE[x.tone] || ""}</small></span>${I.chev}</button>`; };
    const head = need.length ? `${plural(need.length, "thing")} to look at` : "Nothing needs you right now";
    return `<section class="today-strip card ts2" id="today-strip"><div class="ts-head"><div class="ts2-title"><b>Today</b><span>${head}</span></div>
        <span class="ts-sum ${red ? "r" : amber ? "o" : "g"}">${red ? "Act now" : amber ? "Keep an eye on" : "All fine"}</span>${listenBtn(say)}${helpQ("Today")}</div>
      ${need.length ? `<div class="ts2-list">${need.map(row).join("")}</div>` : ""}
      ${fine.length ? `<div class="ts2-fine"><span class="ts2-ok">${I.check}</span><span class="ts2-chips">${fine.map((x) => `<button class="ts2-chip" ${x.attrs || ""}>${esc(x.text)}</button>`).join("")}</span></div>` : ""}
      ${good ? `<div class="ts-good">🎉 ${esc(good)}</div>` : ""}</section>`;
  };

  teachDayCard = function () {
    const live = isSchoolDay(), wd = live ? todayWd() : 0, list = myTeachDay(wd), n = jmMins();
    const next = live ? list.find((x) => x.start > n) : list[0], left = live ? list.filter((x) => x.end > n).length : list.length;
    const sub = !list.length ? "" : !live ? plural(list.length, "lesson") : left ? `${plural(list.length, "lesson")} · ${left} to go` : `${plural(list.length, "lesson")} · all done`;
    const short = (s) => (typeof TTW_SHORT !== "undefined" && TTW_SHORT[s]) || s;
    return `<section class="group tday"><div class="group-head"><span class="group-title">${live ? "Your classes today" : "Your classes on Monday"}</span><span class="sub" style="font-size:13px">${sub}</span></div>
      <div class="card tday-list">${list.length ? list.map((x) => {
        const now = live && x.start <= n && n < x.end, done = live && x.end <= n, pct = now ? Math.round(((n - x.start) / (x.end - x.start)) * 100) : 0;
        const state = now ? `<span class="tday-state now">Now</span>` : x === next ? `<span class="tday-state next">${live ? `In ${x.start - n >= 60 ? `${Math.floor((x.start - n) / 60)} h ${(x.start - n) % 60} min` : `${x.start - n} min`}` : "First"}</span>` : done ? `<span class="tday-state done">${I.check}Done</span>` : "";
        return `<button class="tday-row ${now ? "now" : done ? "done" : ""}" data-go="timetable" style="--c:${SUBJECT_COLORS[x.sub] || "var(--tint)"}">
          <span class="tday-time"><b>${hhmm(x.start)}</b><small>${hhmm(x.end)}</small></span>
          <span class="tday-main"><b>${esc(short(x.sub))} · ${esc(x.cls.name)}</b><small>${esc(roomFor(x.sub, x.cls.name))} · Period ${x.period}</small>
            ${now ? `<span class="tday-prog" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Lesson progress"><i style="width:${pct}%"></i></span><small class="tday-left">${x.end - n} min left</small>` : ""}</span>
          ${state}</button>`; }).join("") : `<div class="empty">No lessons.</div>`}</div></section>`;
  };

  // Owner comment: the tools behind Quick actions read "too AI-like" (a big icon, the title said
  // twice, then a paragraph about what the tool does). Now: the panel bar carries the title, and
  // the tool opens with one short, plain line, then straight into the content.
  const TOOL_LINE = {
    hwman: "What you've set, and who still owes work.",
    lessons: "Plan a lesson for any week. It follows the 5E format, and nothing is shared until you've checked it.",
    qpaper: "Practice tests and exam papers in the CXC style, with a mark scheme. Check every question before you set it.",
    alerts: "Students to follow up: absence, missing work or falling marks.",
    staff: "Staff only. Students and parents never see this.",
  };
  function toolIntroV2(icon, title, text, btn) {
    const kind = S.tool && S.tool.kind, barTitle = (kind && TOOL_TITLES[kind]) || "";
    const same = !!(kind && TOOL_LINE[kind]) || barTitle && barTitle.toLowerCase().replace(/[^a-z]/g, "") === String(title).toLowerCase().replace(/[^a-z]/g, "");
    const line = (kind && TOOL_LINE[kind]) || text;
    return `<div class="tool-intro2">${same ? "" : `<h2>${title}</h2>`}${line ? `<p>${line}</p>` : ""}${btn || ""}</div>`;
  }

  // Owner comment: the register, with a more exclusive look. Same controls and the same taps:
  // each child has a photo-style initial, their status in words, and a coloured Present / Late /
  // Absent switch; the row tints with the choice. The tally is three coloured counters.
  regList = function () {
    const l = currentLesson();
    return S.students.filter((s) => s.classId === S.regClass).map((s) => {
      const v = S.draftReg[s.id] || (l ? lessonAtt(s, l) || (S.attendance[s.id] === "absent" ? "absent" : "present") : S.attendance[s.id] || "present");
      return `<div class="row reg2-row"><span class="avatar reg2-av" style="--av:${avColor(s.name)}">${esc(initials(s.name))}</span>
        <div class="main"><span class="title">${esc(s.name)}${s.path ? '<span class="tag path">PATH</span>' : ""}</span></div>
        ${seg("reg", s.id, [["present", "Present", "g"], ["late", "Late", "o"], ["absent", "Absent", "r"]], v, "reg2-seg")}</div>`;
    }).join("");
  };
  regTally = function () {
    const vals = S.students.filter((s) => s.classId === S.regClass).map(regValue), c = (v) => vals.filter((x) => x === v).length;
    return `<span class="reg2-count g"><b>${c("present")}</b>present</span><span class="reg2-count o"><b>${c("late")}</b>late</span><span class="reg2-count r"><b>${c("absent")}</b>absent</span>`;
  };
