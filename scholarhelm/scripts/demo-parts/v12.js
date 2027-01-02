  // ===================================================================
  // V12 makeover (owner, 14 December 2026): calm and uncluttered.
  // See docs/design/V12-MAKEOVER.md. One idea per screen, plain rows,
  // colour only for status, no noise on open, no emoji, timetable as a
  // day strip and agenda, bus as a map until buses have GPS trackers.
  // ===================================================================

  // ---------- No noise on open ----------
  // Sign-in greetings and "while you were away" digests are dropped; real alerts still show.
  const v12Banner0 = banner;
  banner = function (o) {
    const t = (o && o.title) || "";
    if (/^Welcome( back)?,|while you were away$|^Students who need you$/.test(t)) return;
    return v12Banner0(o);
  };

  // ---------- No emoji in the interface ----------
  const V12_EMO = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|‍(?:\p{Extended_Pictographic})️?)*\s?/gu;
  // Plain copy: no emoji, and no em dashes (a comma reads the same and looks less machine-made).
  const v12Copy = (t) => (/[—\u{1F000}-\u{1FAFF}\u2600-\u27BF]/u.test(t) ? t.replace(V12_EMO, "").replace(/\s+—\s+/g, ", ").replace(/—/g, ", ") : t);
  function v12Strip(root) {
    if (!root) return;
    if (root.nodeType === 3) { const v = v12Copy(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; return; }
    if (root.nodeType !== 1 || root.closest("input, textarea, script, style, noscript")) return;
    // Master fix Checkpoint 1 (1 January 2027): never the words inside a script, style sheet or typing box
    // (the page carries 6 MB of map data in script tags, which this used to scan at start-up).
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (/^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(n.parentNode && n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    for (let n = w.nextNode(); n; n = w.nextNode()) { const v = v12Copy(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
  }
  try {
    new MutationObserver((ms) => ms.forEach((m) => { m.addedNodes.forEach(v12Strip); if (m.type === "characterData") v12Strip(m.target); }))
      .observe(document.body, { childList: true, subtree: true, characterData: true });
    v12Strip(document.body);
  } catch (_) { /* older browsers keep the text as it is */ }

  // ---------- Small building blocks ----------
  const v12Sec = (title, right = "") => `<div class="v12-sec"><h2>${esc(title)}</h2>${right}</div>`;
  const v12Row = (attrs, title, meta = "", tone = "", lead = "") =>
    `<button class="v12-row" ${attrs || ""}>${lead || (tone !== null ? `<i class="v12-dot ${tone || ""}" aria-hidden="true"></i>` : "")}<span class="v12-rt"><b>${title}</b>${meta ? `<small>${meta}</small>` : ""}</span>${I.chev}</button>`;
  const v12Ico = (ic) => `<span class="v12-ico" aria-hidden="true">${ic}</span>`;
  const v12Cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const v12Head = (date, title, sub) => `<header class="v12-head"><span>${date}</span><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</header>`;

  // ---------- Today list (all roles): plain rows, a dot for status ----------
  todayStrip = function () {
    if (!S.role || !signedIn(S.role) || S.role === "driver") return "";
    const items = todayItems(), need = items.filter((x) => x.tone !== "g"), fine = items.filter((x) => x.tone === "g");
    const row = (x) => v12Row(x.attrs, esc(v12Cap(x.text)), "", x.tone);
    return `<section class="v12-group" id="today-strip">${v12Sec("Today")}
      <div class="v12-list">${need.length ? need.map(row).join("") : `<div class="v12-empty">${I.check}<span>Nothing needs you right now.</span></div>`}</div>
      ${fine.length ? `<p class="v12-fine">${fine.map((x) => esc(x.text)).join(" · ")}</p>` : ""}</section>`;
  };

  // ---------- Home for parents and students ----------
  const v12Home0 = views.home;
  function v12NextLesson(k) {
    if (!k || k.schoolId !== "dhs") return null;
    const live = isSchoolDay(), wd = live ? todayWd() : 0, n = live ? jmMins() : -1;
    const ls = daySlots(k.classId, wd).filter((x) => x.kind === "lesson");
    const cur = ls.find((x) => x.start <= n && n < x.end), nx = ls.find((x) => x.start > n);
    return { cur, nx, live, done: live && !cur && !nx };
  }
  function v12UpNext(k) {
    const u = v12NextLesson(k); if (!u) return "";
    const l = u.cur || u.nx;
    if (!l) return `<section class="v12-group">${v12Sec("Up next")}<div class="v12-hero"><b>Classes are over for today</b><span>${esc(DAYS[(todayWd() + 1) % 5])} starts at 7:45 am.</span></div></section>`;
    const room = roomFor(l.sub, getClass(k.classId).name);
    return `<section class="v12-group">${v12Sec(u.cur ? "Now" : u.live ? "Up next" : "Monday", `<button class="v12-link" data-go="timetable" data-ttmode="week">Timetable</button>`)}
      <button class="v12-hero" data-ttw="${u.live ? todayWd() : 0}|${l.period}" style="--c:${SUBJECT_COLORS[l.sub] || "var(--label2)"}">
        <span class="v12-hero-time">${hhmm(l.start)}–${hhmm(l.end)}${u.cur ? ` · ${l.end - jmMins()} min left` : u.live ? ` · in ${l.start - jmMins()} min` : ""}</span>
        <b><i class="v12-dot sub" aria-hidden="true"></i>${esc(l.sub)}</b><span>${esc(l.teacher)} · ${esc(room)}</span></button></section>`;
  }
  function v12KidRow(k) {
    const [al, ac] = attLine(k), nc = nextClass(k), sch = schoolById(k.schoolId);
    return v12Row(`data-go="child" data-kid="${k.id}"`, esc(k.name), `${esc(sch.short || sch.name)} · ${esc(cname(k.classId))}<br><span class="v12-st ${ac}">${esc(al)}</span>${nc ? ` · ${esc(nc)}` : ""}`, null,
      `<span class="v12-av" aria-hidden="true">${esc(initials(k.name))}</span>`);
  }
  views.home = () => {
    if (!(S.role === "parent" || S.role === "student") || !signedIn(S.role)) return v12Home0();
    const me = whoAmI(), kids = myPeople().filter(Boolean), stu = S.role === "student" ? kids[0] : null;
    const name = me ? first(me.name.replace(/^(Mr|Mrs|Ms|Miss|Dr)\.? /, "")) : "";
    const ti = todayItems(), fine = ti.filter((x) => x.tone === "g"), seen = new Set();
    const all = [...attention(kids).map(([text, tone, attrs]) => ({ text, tone, attrs })), ...ti.filter((x) => x.tone !== "g")]
      .sort((a, b) => ({ r: 0, o: 1 }[a.tone] ?? 2) - ({ r: 0, o: 1 }[b.tone] ?? 2))
      .filter((x) => { const k = x.text.replace(/^\d+\s+/, "").slice(0, 12).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    const n = all.length;
    const quick = stu
      ? [[I.doc, "Homework", `data-tool="homework"`], [I.sba, "SBAs", `data-go="mysba"`], [I.doc, "What to study", `data-tool="study"`], [I.texts, "Messages", `data-go="school" data-scroll="#sec-msg"`]]
      : [[I.doc, "Homework", `data-tool="homework"`], [I.doc, "What to study", `data-tool="study"`], [I.doc, "Documents", `data-go="school" data-scroll="#sec-docs"`], [I.texts, "Messages", `data-go="school" data-scroll="#sec-msg"`]];
    return `${v12Head(fmtDate(todayISO(), true), `${greet()}${name ? ", " + esc(name) : ""}`, n ? `${plural(n, "thing")} for you today` : "You're all caught up")}
      ${stu ? v12UpNext(stu) : `<section class="v12-group">${v12Sec(kids.length > 1 ? "Your children" : "Your child")}<div class="v12-list">${kids.map(v12KidRow).join("")}</div></section>`}
      <section class="v12-group" id="today-strip">${v12Sec("Today")}<div class="v12-list">${all.length ? all.map((x) => v12Row(x.attrs, esc(v12Cap(x.text)), "", x.tone)).join("") : `<div class="v12-empty">${I.check}<span>Nothing needs you right now.</span></div>`}</div>
        ${fine.length ? `<p class="v12-fine">${fine.map((x) => esc(x.text)).join(" · ")}</p>` : ""}</section>
      <section class="v12-group">${v12Sec("Quick links")}<div class="v12-quick">${quick.map(([ic, l, a]) => `<button class="v12-q" ${a}>${v12Ico(ic)}<span>${esc(l)}</span></button>`).join("")}</div></section>
      ${S.role === "parent" ? `<button class="v12-plain" data-go="child">Add or manage children</button>` : ""}
      <div class="tab-space"></div>`;
  };

  // Parents with several children: just first names in the switcher.
  kidSwitch = function (busOnly) {
    if (S.role !== "parent") return "";
    const kids = myKids().filter((k) => !busOnly || k.busId);
    if (kids.length < 2) return "";
    return `<div class="kid-switch">${seg("kid", "", kids.map((k) => [k.id, first(k.name)]), curKid().id, "lg")}</div>`;
  };

  // ---------- Timetable: a day strip and that day's lessons ----------
  function v12WeekDates() {
    const d = new Date(), dow = d.getDay(), mon = new Date(d);
    mon.setDate(d.getDate() + (dow === 0 ? 1 : dow === 6 ? 2 : 1 - dow));
    return DAYS.map((_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return x; });
  }
  function v12Agenda(modeSeg) {
    let cid, head, pick = "";
    if (S.role === "teacher") {
      const [, , form] = meTeacher(), view = S.ttClass || form.id, vc = getClass(view);
      pick = v12TtSel();
      cid = view; head = `Class ${esc(vc.name)}${view === form.id ? " · your form class" : ""}`;
    } else {
      const who = S.role === "student" ? findStudent(S.me) : curKid();
      if (S.role === "parent") pick = kidSwitch();
      if (!who || who.schoolId !== "dhs") {
        const sch = who ? schoolById(who.schoolId).name : "The school";
        return `<div class="largetitle"><h1>Timetable</h1></div>${modeSeg}${pick}<div class="v12-empty card">${esc(sch)} hasn't put its timetable on ScholarHelm JA yet.</div><div class="tab-space"></div>`;
      }
      cid = who.classId; head = `${S.role === "student" ? "My lessons" : `${esc(first(who.name))}'s lessons`} · ${esc(cname(who.classId))}`;
    }
    TTW.cid = cid;
    const live = isSchoolDay(), today = todayWd(), wd = S.ttDay ?? (live ? today : 0), dates = v12WeekDates(), n = jmMins();
    const isToday = live && wd === today;
    const strip = `<div class="v12-strip" role="tablist" aria-label="Day">${DAYS.map((d, i) =>
      `<button type="button" role="tab" aria-selected="${i === wd}" class="v12-day${i === wd ? " on" : ""}${live && i === today ? " today" : ""}" data-v12-day="${i}"><span>${d.slice(0, 3)}</span><b>${dates[i].getDate()}</b></button>`).join("")}</div>`;
    const slots = daySlots(cid, wd);
    const rows = slots.map((sl) => {
      if (sl.kind === "lesson" || sl.kind === "free") {
        const cancel = sl.kind === "free", now = isToday && sl.start <= n && n < sl.end, done = isToday && sl.end <= n;
        const room = cancel ? "" : roomFor(sl.sub, getClass(cid).name), col = cancel ? "var(--label3)" : SUBJECT_COLORS[sl.sub] || "var(--label2)";
        return `<button type="button" class="v12-les${now ? " now" : ""}${done ? " done" : ""}${cancel ? " cancel" : ""}" data-ttw="${wd}|${sl.period}" style="--c:${col}">
          <span class="v12-lt"><b>${hhmm(sl.start)}</b><small>${hhmm(sl.end)}</small></span>
          <span class="v12-lm"><b>${esc(cancel ? `Cancelled: ${sl.was}` : sl.sub)}</b><small>${cancel ? "Free period" : `${esc(sl.teacher)} · ${esc(room)}`}${sl.changed && !cancel ? " · changed" : ""}</small></span>
          ${now ? `<span class="v12-now">Now</span>` : ""}</button>`;
      }
      if (sl.kind === "dismiss") return `<div class="v12-brk"><span>${hhmm(sl.start)}</span><em>Home time</em></div>`;
      return `<div class="v12-brk"><span>${hhmm(sl.start)}</span><em>${esc(sl.label.replace("Devotion & register", "Devotion and register"))}</em></div>`;
    }).join("");
    return `<div class="largetitle"><h1>Timetable</h1><p>${head}</p></div>
      ${modeSeg}${pick}${strip}
      <p class="v12-dayname">${DAYS[wd]} ${dates[wd].getDate()} ${dates[wd].toLocaleString("en-GB", { month: "long" })}${isToday ? " · today" : ""}</p>
      <div class="v12-agenda">${rows}</div>${changesNote(slots)}<div class="tab-space"></div>`;
  }
  const v12Tt0 = views.timetable;
  views.timetable = () => {
    const modes = S.role === "parent" ? [["cal", "Calendar"], ["week", "Lessons"]] : S.role === "teacher" ? [["week", "Lessons"], ["day", "Timeline"], ["cal", "Calendar"]] : [["week", "Lessons"], ["cal", "Calendar"]];
    if (!modes.some((m) => m[0] === S.ttMode)) S.ttMode = modes[0][0];
    const modeSeg = seg("ttmode", "", modes, S.ttMode, "lg");
    if (S.ttMode === "week") return v12Agenda(modeSeg);
    if (S.ttMode === "day") return timetableDay(modeSeg);
    return v12Tt0().replace(/<div class="seg lg" role="radiogroup" data-seg="ttmode"[\s\S]*?<\/button><\/div>/, modeSeg);
  };
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v12-day]"); if (!t) return;
    S.ttDay = Number(t.dataset.v12Day); rerenderKeepScroll();
  });

  // Teachers: a short line under the greeting.
  const v12Office0 = views.office;
  views.office = (...a) => String(v12Office0(...a)).replace(/ · parents are texted automatically when you mark someone absent or late/, "");

  function v12TtSel() {
    const view = S.v12TtView || "mine";
    const opts = classes.filter((c) => c.schoolId === "dhs").sort((a, b) => a.grade - b.grade || a.name.localeCompare(b.name));
    const [, , form] = meTeacher();
    return `<label class="v12-selrow"><span>Showing</span><select class="ios v12-sel" data-v12-ttview aria-label="Whose timetable">
      <option value="mine" ${view === "mine" ? "selected" : ""}>My lessons</option>
      ${opts.map((c) => `<option value="${c.id}" ${view === c.id ? "selected" : ""}>Class ${esc(c.name)}${c.id === form.id ? " (form class)" : ""}</option>`).join("")}</select></label>`;
  }
  // Teachers' timetable: their own lessons by default, or any class from one menu.
  const v12Agenda0 = v12Agenda;
  v12Agenda = function (modeSeg) {
    if (S.role !== "teacher") return v12Agenda0(modeSeg);
    const view = S.v12TtView || "mine";
    if (view !== "mine") { S.ttClass = view; return v12Agenda0(modeSeg); }
    const sel = v12TtSel();
    const live = isSchoolDay(), today = todayWd(), wd = S.ttDay ?? (live ? today : 0), dates = v12WeekDates(), n = jmMins(), isToday = live && wd === today;
    const strip = `<div class="v12-strip" role="tablist" aria-label="Day">${DAYS.map((d, i) =>
      `<button type="button" role="tab" aria-selected="${i === wd}" class="v12-day${i === wd ? " on" : ""}${live && i === today ? " today" : ""}" data-v12-day="${i}"><span>${d.slice(0, 3)}</span><b>${dates[i].getDate()}</b></button>`).join("")}</div>`;
    const list = myTeachDay(wd);
    const rows = list.length ? list.map((x) => { const now = isToday && x.start <= n && n < x.end, done = isToday && x.end <= n;
      return `<button type="button" class="v12-les${now ? " now" : ""}${done ? " done" : ""}" data-go="office" style="--c:${SUBJECT_COLORS[x.sub] || "var(--label2)"}">
        <span class="v12-lt"><b>${hhmm(x.start)}</b><small>${hhmm(x.end)}</small></span>
        <span class="v12-lm"><b>${esc(x.sub)} · ${esc(x.cls.name)}</b><small>${esc(roomFor(x.sub, x.cls.name))} · Period ${x.period}</small></span>${now ? `<span class="v12-now">Now</span>` : ""}</button>`; }).join("")
      : `<div class="v12-empty">No lessons this day.</div>`;
    return `<div class="largetitle"><h1>Timetable</h1><p>${plural(list.length, "lesson")} · ${DAYS[wd]}</p></div>
      ${modeSeg}${sel}${strip}<p class="v12-dayname">${DAYS[wd]} ${dates[wd].getDate()} ${dates[wd].toLocaleString("en-GB", { month: "long" })}${isToday ? " · today" : ""}</p>
      <div class="v12-agenda">${rows}</div><div class="tab-space"></div>`;
  };
  document.addEventListener("change", (e) => {
    if (!e.target.matches || !e.target.matches("[data-v12-ttview]")) return;
    S.v12TtView = e.target.value; if (e.target.value !== "mine") S.ttClass = e.target.value; rerenderKeepScroll();
  });

  // Each screen's sections rise in, one after another, when you open a tab (not on every refresh).
  let v12LastTab = null;
  const v12Render0 = render;
  render = function () {
    v12Render0();
    const v = document.getElementById("view"); if (!v) return;
    const key = `${S.role}|${S.tab}|${S.ttMode || ""}`;
    if (key !== v12LastTab) {
      v12LastTab = key;
      [...v.children].slice(0, 8).forEach((el, i) => { el.style.setProperty("--v12-i", i); el.classList.add("v12-in"); });
      setTimeout(() => v.querySelectorAll(".v12-in").forEach((el) => el.classList.remove("v12-in")), 900);
    }
  };
