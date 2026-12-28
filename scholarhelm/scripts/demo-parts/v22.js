  // ======== V22 (26 December 2026): the preview's tabs match the real app, and the missing pieces ========
  // The coordinator's list from DEMO-COVERAGE: each role's tab bar is the real app's (high-school
  // parents and students keep a Bus tab); the preview's own extras (Billing, Transport, the
  // Assistant, Brain Break and others) leave the main screens and wait under Settings › "Ideas not
  // in the app yet". New here: teachers make an SBA and add stages, send permission slips with one
  // reminder, release each pupil's term report on its own and see who opened their notices;
  // messages have a subject and "About which child?"; primary admins get People and Alerts, and
  // primary parents send absence notes that the class teacher approves. Kept on this phone only.
  const V22 = { get: V21.get, set: V21.set };
  const V22_GRID = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/></svg>';
  const V22_BULB = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/></svg>';

  // ---------- Tabs: the same as the real app's (app/src/lib/nav.ts) ----------
  ROLES.parent.tabs = [["home", "Today", I.home], ["v22att", "Attendance", I.check], ["bus", "Bus", I.bus], ["v22msgs", "Messages", I.texts], ["v22more", "More", V22_GRID]];
  // Decision 116: the real student tabs are Today, Timetable, Homework, Notices, Me. The preview keeps a Bus tab for
  // students (the live bus is in the preview only), so Notices moves to the top of Me to keep five tabs.
  ROLES.student.tabs = [["home", "Today", I.home], ["timetable", "Timetable", I.clock], ["v22hw", "Homework", I.doc], ["bus", "Bus", I.bus], ["v22me", "Me", I.idcard]];
  ROLES.teacher.tabs = [["v22today", "Today", I.home], ["office", "Register", I.office], ["gradebook", "Classes", I.people], ["texts", "Messages", I.texts], ["v22more", "More", V22_GRID]];
  ROLES.admin.tabs = [["admin", "Today", I.home], ["v22att", "Attendance", I.check], ["v22people", "People", I.people], ["v21alerts", "Alerts", I.warn], ["v22more", "More", V22_GRID]];
  ROLES.pparent.tabs = [["p_home", "Today", I.home], ["p_progress", "Progress", I.sba], ["p_att", "Attendance", I.check], ["p_msgs", "Messages", I.texts], ["p_more", "More", V22_GRID]];
  ROLES.pteacher.tabs = [["t_class", "Today", I.home], ["t_reg", "Register", I.check], ["t_marks", "Progress", I.sba], ["t_msgs", "Messages", I.texts], ["t_more", "More", V22_GRID]];
  ROLES.padmin.tabs = [["a_over", "Today", I.home], ["a_classes", "Overview", I.office], ["a_people", "People", I.people], ["a_alerts", "Alerts", I.warn], ["a_more", "More", V22_GRID]];
  // Screens reached from a tab (More, Me, Today) rather than the tab bar.
  const V22_SUBS = {
    parent: ["timetable", "grades", "school", "v22conv", "v22ideas"], student: ["mygrades", "school", "mysba", "myid", "v22conv", "v22ideas"],
    teacher: ["timetable", "students", "sba", "v22conv", "v22ideas"], admin: ["people", "notices", "staff", "roster", "transport", "billing", "v22ideas"],
    pparent: ["p_school", "v22ideas"], pteacher: ["v22ideas"], padmin: ["a_msgs", "a_names", "v22ideas"],
  };
  Object.entries(V22_SUBS).forEach(([r, l]) => { SUB_TABS[r] = [...new Set([...(SUB_TABS[r] || []), ...l])]; });
  Object.assign(TITLES, { home: "Today", admin: "Today", gradebook: "Classes", v22today: "Today", v22att: "Attendance", v22msgs: "Messages", v22more: "More", v22me: "Me", v22hw: "Homework", v22people: "People", v21alerts: "Alerts", v22conv: "Message", v22ideas: "Ideas", timetable: "Timetable",
    p_home: "Today", p_att: "Attendance", p_more: "More", t_class: "Today", t_marks: "Progress", t_more: "More", a_over: "Today", a_classes: "Overview", a_people: "People", a_alerts: "Alerts", a_more: "More" });
  const V22_ALL_SUBS = new Set(Object.values(V22_SUBS).flat());

  // ---------- Small builders ----------
  const v22Row = (act, ic, label, detail, color, badge) => {
    const [k, v] = act.split(":"), attr = k === "tool" ? `data-tool="${v}"` : k === "go" ? `data-go="${v}"` : `data-v22="${act.slice(4)}"`;
    return `<button class="row tap" ${attr}><span class="lbl"><span class="ico" style="background:${color || "var(--tint)"}">${ic}</span><span class="main"><span class="title">${label}</span>${detail ? `<span class="detail">${detail}</span>` : ""}</span></span>${badge ? `<span class="tile-badge static">${badge}</span>` : ""}${I.chev}</button>`;
  };
  const v22Group = (title, rows) => { const r = rows.filter(Boolean); return r.length ? `<section class="group"><div class="group-head"><span class="group-title">${title}</span></div><div class="card list tool-rows">${r.join("")}</div></section>` : ""; };
  const v22Title = (h, p) => `<div class="largetitle"><h1>${h}</h1>${p ? `<p>${p}</p>` : ""}</div>`;
  const v22Account = () => v22Group("Account", [
    v22Row("v22:set", I.shield, "Settings", "Privacy, password and sign-in, devices, display and data saver", "var(--green)"),
    v22Row("v22:set-notify", I.bell, "Notifications", "Alerts on the lock screen, and recent alerts", "var(--orange)"),
    v22Row("v22:set-about", I.help || I.doc, "About ScholarHelm JA", "", "var(--label2)")]);
  const v22MeCard = () => { const me = whoAmI(); return me ? `<div class="card set-me v22-me"><span class="set-av">${esc(meInitials(me.name))}</span><span><b>${esc(me.name)}</b><span>${esc(me.sub)}</span></span></div>` : ""; };
  const v22Strip = (html, sel) => { const t = document.createElement("template"); t.innerHTML = html; t.content.querySelectorAll(sel).forEach((el) => el.remove()); return t.innerHTML; };

  // ---------- Ideas not in the app yet (demo-only tools stay in the code, out of the main screens) ----------
  // [tool or view, title, what it is, roles]. Opened from Settings › Ideas not in the app yet.
  const V22_IDEAS = [
    ["sauto", "Assistant", "Ask for a figure or a task in plain words", ["teacher", "admin"]],
    ["games", "Brain Break games", "Puzzles and word games that work offline", ["student"]],
    ["papers", "Past papers", "CSEC past papers by subject", ["student"]], ["tutor", "Study assistant", "Help with homework questions", ["student"]], ["careers", "Career guidance", "Subjects and careers", ["student"]],
    ["pickup", "Early pickup", "Approved adults collect a child at the gate", ["parent"]],
    ["seating", "Seating plan", "With names, for substitutes too", ["teacher"]], ["snotice", "Staff notices", "Notices from the principal to staff", ["teacher", "admin"]],
    ["booking", "Room booking", "Labs, auditorium and projectors", ["teacher", "admin"]], ["leave", "Report absence or leave", "Staff leave for the principal", ["teacher"]],
    ["staffatt", "Staff attendance and leave", "Who is in and who is away", ["admin"]], ["boardpack", "Board meeting pack", "Made each term", ["admin"]],
    ["surveys", "Surveys and polls", "Ask parents, staff or students", ["parent", "student", "teacher", "admin"]], ["lost", "Lost and found", "Items with photos", ["parent", "student", "teacher", "admin"]],
    ["gate", "Front gate", "Visitor log and early pickups from gate security", ["admin"]],
    ["progress", "Performance tracker", "Each student's progress over time", ["teacher", "admin"]], ["analytics", "Class analytics", "Where classes struggle", ["teacher", "admin"]],
    ["ready", "CSEC readiness", "Weak areas and practice plans", ["teacher", "admin"]], ["exams", "Exam management", "Exam timetables and results", ["teacher", "admin"]],
    ["curriculum", "Curriculum tracker", "Syllabus topics covered", ["teacher", "admin"]], ["iep", "Individual Education Plans", "Plans for students with special needs", ["teacher", "admin"]],
    ["cover", "Substitute cover", "Cover packs for absent teachers", ["teacher", "admin"]], ["pd", "Professional development", "Workshops and hours", ["teacher", "admin"]],
    ["comments", "Report comments, written for you", "Draft comments from the marks", ["teacher"]], ["lessons", "Lesson plans", "NSC lesson plans", ["teacher"]],
    ["refer", "Refer to guidance", "One tap to the counsellor", ["teacher"]],
    ["pathw", "PATH attendance", "Families who need 85%", ["admin"]], ["dean", "Discipline", "Incidents, points and suspensions", ["admin"]], ["guide", "Guidance", "Referrals and wellbeing", ["admin"]],
    ["monthly", "Monthly report", "For the principal and the board", ["admin"]], ["cpset", "Child protection contacts", "The CPFSA contacts", ["admin"]], ["compare", "Parish comparison", "How the school compares", ["admin"]],
    ["tta", "Timetable changes", "Change and issue timetables", ["admin"]], ["sip", "School Improvement Plan", "Drafted from your data", ["admin"]], ["reports", "Ministry reports", "Termly and annual reports", ["admin"]],
    ["staff", "Staff room", "Messages and resources for staff", ["admin"]],
    ["view:billing", "Billing and the subscription", "What the school pays for ScholarHelm JA", ["admin"]], ["view:transport", "Transport", "Routes, drivers and handovers", ["admin"]],
  ];
  const V22_IDEA_TOOLS = new Set(V22_IDEAS.filter((x) => !x[0].startsWith("view:")).map((x) => x[0]));
  const V22_IDEA_VIEWS = new Set(V22_IDEAS.filter((x) => x[0].startsWith("view:")).map((x) => x[0].slice(5)));
  const v22BaseRole = () => (PR_BASE[S.role] ? null : S.role);
  views.v22ideas = () => {
    const r = v22BaseRole(), list = V22_IDEAS.filter((x) => r && x[3].includes(r));
    return `${v22Title("Ideas not in the app yet", "These work in this preview only. They are ideas for later: the real app does not have them, so they will not be there at launch.")}
      ${list.length ? `<div class="card list tool-rows v22-ideas">${list.map(([k, l, d]) => k.startsWith("view:") ? v22Row("v22:idea-view:" + k.slice(5), V22_BULB, l, d, "var(--indigo)") : v22Row("v22:idea:" + k, V22_BULB, l, d, "var(--indigo)")).join("")}</div>`
        : `<div class="card"><div class="empty">No ideas for this role. Everything here is in the real app.</div></div>`}
      <p class="footnote">They are listed in DEMO-COVERAGE under "In the demo only, not in the app".</p><div class="tab-space"></div>`;
  };
  function v22HideIdeas() {
    if (S.tab === "v22ideas" || S.tab === "settings") return;
    const v = $("#view"); if (!v) return;
    const sel = [...V22_IDEA_TOOLS].map((k) => `[data-tool="${k}"]`).concat([...V22_IDEA_VIEWS].map((k) => `[data-go="${k}"]`)).join(",");
    v.querySelectorAll(sel).forEach((el) => {
      const box = el.closest(".v13-task, .v13-tasks > *, .row, .tile, .card, button") || el, sec = box.closest("section, .group, .home-group, .v13-group");
      box.remove();
      if (sec && !sec.querySelector(".row, button:not(.link-btn):not(.v13-link), .card, .tile, .v13-task")) sec.remove();
    });
  }

  // ---------- Today (teacher): the real app's Today; the register is its own tab ----------
  const v22Office0 = views.office;
  const v22TeacherPlain = () => S.role === "teacher" && signedIn("teacher") && !S.staffKind;
  views.v22today = () => {
    const h = String(v22Office0());
    const t = document.createElement("template"); t.innerHTML = h;
    const home = t.content.querySelector(".v13-home");
    if (home) home.querySelectorAll('[data-scroll="#reg-anchor"]').forEach((b) => { b.removeAttribute("data-scroll"); b.setAttribute("data-go", "office"); });
    return (home ? home.outerHTML : "") + v22TeacherNeeds() + `<div class="tab-space"></div>`;
  };
  function v22TeacherNeeds() {
    const cls = myTeachClasses(), notes = absNotes().filter((n) => { const k = findStudent(n.kid); return k && cls.includes(k.classId) && (n.status || "waiting") === "waiting"; }).length;
    const slips = v22Slips().filter((s) => s.by === S.auth.teacher && v22SlipCounts(s).waiting > 0 && !s.reminded).length;
    const msgs = v22Convos().filter((c) => v22ConvForMe(c) && c.unreadStaff).length + (S.unread || 0);
    const rows = [notes ? v22Row("tool:absnote", I.doc, `${plural(notes, "absence note")} to review`, "Approve or don't approve", "#5856d6", notes) : "",
      msgs ? v22Row("go:texts", I.texts, `${plural(msgs, "unread message")}`, "From parents", "var(--tint)", msgs) : "",
      slips ? v22Row("v22:slips", I.check, `${plural(slips, "permission slip")} still waiting`, "You can send one reminder", "var(--orange)", slips) : ""];
    return v22Group("Needs doing", rows.some(Boolean) ? rows : [`<div class="row"><span class="smart-dot g"></span><span class="main"><span class="title">Nothing needs you right now.</span></span></div>`]);
  }
  views.office = (...a) => {
    const h = String(v22Office0(...a));
    if (!v22TeacherPlain() || S.tab !== "office") return h;
    return v22Title("Register", `${esc(fmtDate(todayISO(), true))}. Everyone starts present; mark who is absent or late.`) + v22Strip(h, ".v13-home");
  };

  // ---------- Attendance (parent): each child's days, and the absence note ----------
  views.v22att = () => {
    if (S.role === "admin") return v22AdminAtt();
    const kids = myKids();
    const cards = kids.map((k) => {
      // Checkpoint 6: the same status as Home (kidOnApp): no attendance for a child who is not on the app yet.
      if (!kidOnApp(k)) return `<section class="group" aria-label="${esc(k.name)}"><div class="group-head"><span class="group-title">${esc(k.name)}</span><span class="pill">Not on the app yet</span></div>
        <div class="card pad"><span class="sub">${esc((schoolById(k.schoolId) || {}).name || "The school")} isn't on ScholarHelm JA yet. ${esc(first(k.name))}'s attendance shows here once it joins.</span></div></section>`;
      let h = []; try { h = attHistory(k); } catch (_) { h = []; }
      const ab = h.filter((x) => x.v === "absent").length, la = h.filter((x) => x.v === "late").length, ex = h.filter((x) => x.v === "excused").length, days = h.length;
      const recent = h.filter((x) => x.v !== "present").slice(0, 5);
      return `<section class="group" aria-label="${esc(k.name)}"><div class="group-head"><span class="group-title">${esc(k.name)}</span><span class="sub" style="font-size:13px">${esc(cname(k.classId))}</span></div>
        <div class="card pad v22-att"><div class="v22-att-top"><b>${days ? Math.round(((days - ab) / days) * 100) : 100}<small>%</small></b><span>At school on ${days - ab} of the last ${plural(days, "school day")}</span></div>
          <div class="v22-att-counts"><span><i class="dot r"></i>${plural(ab, "day")} missed</span><span><i class="dot o"></i>${la} late</span>${ex ? `<span><i class="dot g"></i>${ex} excused</span>` : ""}</div>
          ${ab || la ? "" : `<span class="sub">Here every day. Well done, ${esc(first(k.name))}.</span>`}</div>
        ${recent.length ? `<div class="card list">${recent.map((x) => `<div class="row"><span class="main"><span class="title">${fmtDate(x.d, true)}</span></span><span class="pill ${x.v === "absent" ? "r" : x.v === "late" ? "o" : "g"}">${x.v === "absent" ? "Absent" : x.v === "late" ? "Late" : "Excused"}</span></div>`).join("")}</div>` : ""}</section>`;
    }).join("");
    return v22Title("Attendance", "The last four weeks for each child. Send a note when your child is away; the form teacher approves it.") + cards + `<div class="v22-embed">${absnoteHtml()}</div><div class="tab-space"></div>`;
  };
  function v22AdminAtt() {
    return v22Title("Attendance", "The whole school's attendance, and absence notes from parents.") + `<div class="v22-embed">${attendanceReport()}</div><div class="v22-embed">${absnoteHtml()}</div><div class="tab-space"></div>`;
  }

  // ---------- People and Alerts (admin) ----------
  views.v22people = () => v22Title("People", "Invite parents, give set-up codes, and look after accounts. Student and staff records are below.") + `<div class="v22-embed">${v22Strip(v21PeopleHtml(), ".tool-intro")}</div>
    ${v22Group("Records", [v22Row("go:people", I.idcard, "Students, staff and parents", "Records, absence patterns and who can see each child", "var(--tint)")])}<div class="tab-space"></div>`;
  views.v21alerts = () => `<div class="v22-embed">${v21AlertsHtml()}</div><div class="tab-space"></div>`;

  // ---------- Homework (student) ----------
  views.v22hw = () => v22Title("Homework", "Coming up and the last two weeks. Mark it done, or add your work.") + `<div class="v22-embed">${v22Strip(homeworkHtml(), ".tool-intro")}</div><div class="tab-space"></div>`;

  // ---------- More (parent, teacher, admin) and Me (student) ----------
  views.v22more = () => {
    const r = S.role;
    if (r === "parent") {
      const kids = myKids();
      return v22Title("More") + v22MeCard()
        + v22Group("Academics", [v22Row("go:grades", I.sba, "Marks", "Each subject and its pieces of work", "var(--tint)"), v22Row("go:child", I.check, "SBA progress", "Which stage each SBA is at", "var(--indigo)"), v22Row("tool:study", I.doc, "What to study", "Topics to revise before a test", "var(--green)"), v22Row("tool:merits", I.check, "Merit points", "This term's points", "#af52de")])
        + v22Group("School life", [v22Row("go:timetable", I.clock, "Timetable and calendar", "Lessons, exams, holidays and events", "var(--tint)"), kids.length ? v22Row("tool:weekly", I.doc, "Weekly summary", "Attendance, homework and marks, week by week", "var(--green)") : "", v22Row("go:school", I.doc, "Permission slips and documents", "Sign slips; term reports and forms", "var(--orange)"), v22Row("tool:meetbook", I.clock, "Meetings", "Book a time with a teacher", "var(--green)"), v22Row("go:school", I.texts, "Notices and homework", "From the school and your children's classes", "var(--tint)").replace('data-go="school"', 'data-go="school" data-scroll="#sec-feed"')])
        + v22Group("School", [v22Row("tool:fees", I.card || I.doc, "Fees", "What you owe, and your receipts", "var(--green)"), v22Row("tool:calsync", I.clock, "Add school dates to my calendar", "Exams, holidays and events", "var(--tint)"), v22Row("tool:v21notes", I.doc, "Notes from the school", "What the school shared with you", "var(--tint)"), v22Row("go:child", I.people, "My children", "Add or manage children", "var(--label2)")])
        + v22Account() + `<div class="tab-space"></div>`;
    }
    if (r === "teacher") {
      const notes = absNotes().filter((n) => { const k = findStudent(n.kid); return k && myTeachClasses().includes(k.classId) && (n.status || "waiting") === "waiting"; }).length;
      return v22Title("More") + v22MeCard()
        + v22Group("Academics", [v22Row("v22:sba", I.sba, "SBAs", "Make an SBA, add stages, tick each student", "var(--indigo)"), v22Row("tool:study", I.doc, "What to study", "Post topics before a test", "var(--green)"), v22Row("tool:merits", I.check, "Merit points", "Give points to your students", "#af52de"), v22Row("tool:warn", I.bell, "Early warning", "Low attendance or marks going down", "var(--red)")])
        + v22Group("School life", [v22Row("go:timetable", I.clock, "Your timetable", "", "var(--tint)"), v22Row("v22:slips", I.check, "Permission slips", "Send a slip; see who answered", "var(--orange)"), v22Row("tool:meetbook", I.clock, "Meetings", "Open times for parents to book", "var(--green)"), v22Row("v22:reports", I.doc, "Term reports", "Write each comment and release each report", "var(--indigo)"), v22Row("v22:notices", I.texts, "Notices", "Post to a class; see who opened it", "var(--tint)"), v22Row("tool:absnote", I.doc, "Absence notes", "Approve or don't approve", "#5856d6", notes || ""), v22Row("go:students", I.idcard, "Find a student", "Only those you teach", "var(--label2)")])
        + v22Group("Care", [v22Row("tool:v21welfare", I.shield, "Welfare and incidents", "Report an incident; counsellor notes", "var(--orange)"), v22Row("tool:fees", I.card || I.doc, "Fees", "For the fees clerk", "var(--green)")])
        + v22Account() + `<div class="tab-space"></div>`;
    }
    if (r === "admin") {
      return v22Title("More") + v22MeCard()
        + v22Group("School", [v22Row("tool:v21bcast", I.bell, "Emergency broadcast", "Urgent message to parents, staff and drivers", "var(--red)"), v22Row("go:notices", I.texts, "Notices", "Post to parents and staff; see who opened them", "var(--tint)"), v22Row("tool:fees", I.card || I.doc, "Fees", "Add a fee, students owing, receipts", "var(--green)"), v22Row("tool:v21settings", I.office, "School settings", "Grading scale, incident types, hours, class names, crest", "var(--green)")])
        + v22Group("Academics", [v22Row("tool:merits", I.check, "Merit points", "Totals by class this term", "#af52de"), v22Row("v22:reports", I.doc, "Term reports", "Every class's reports and releases", "var(--indigo)"), v22Row("tool:calsync", I.clock, "Calendar", "Exams, holidays and events", "var(--tint)")])
        + v22Account() + `<div class="tab-space"></div>`;
    }
    return "";
  };
  views.v22me = () => v22Title("Me") + v22MeCard()
    + v22Group("From the school", [v22Row("go:school", I.texts, "Notices", "Homework, class updates and notices", "var(--tint)", "")])
    + v22Group("Academics", [v22Row("go:mygrades", I.sba, "Marks", "Each subject and its pieces of work", "var(--tint)"), v22Row("go:mysba", I.check, "SBA progress", "Each stage and when it's due", "var(--indigo)"), v22Row("tool:study", I.doc, "What to study", "Topics for your next tests", "var(--green)"), v22Row("tool:merits", I.check, "Merit points", "What you were recognised for", "#af52de")])
    + v22Group("School life", [v22Row("tool:calsync", I.clock, "Calendar", "Exams, holidays and events", "var(--tint)"), v22Row("go:school", I.doc, "Term report", "Your report, once the school releases it", "var(--indigo)").replace('data-go="school"', 'data-go="school" data-scroll="#sec-docs"'), v22Row("go:myid", I.idcard, "My student ID", "", "var(--label2)")])
    + v22Account() + `<div class="tab-space"></div>`;

  // ---------- Taps on the new rows ----------
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-v22]"); if (!el) return;
    const d = el.dataset.v22; if (/^(slip|sba|rc|nt|msg|pa|pr)-/.test(d)) return; // handled below
    e.preventDefault(); e.stopImmediatePropagation();
    if (d === "set") return go("settings");
    if (d === "set-notify" || d === "set-about") { const b = document.createElement("button"); b.dataset.v21Set = d.slice(4); b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); return; }
    if (d === "ideas") return go("v22ideas");
    if (d.startsWith("idea-view:")) return go(d.slice(10));
    if (d.startsWith("idea:")) return openTool(d.slice(5));
    if (d === "sba") { S.gbView = "sba"; return go(S.role === "teacher" ? "sba" : "gradebook"); }
    if (d === "slips") return openTool("v22slips");
    if (d === "reports") return openTool("reportcards");
    if (d === "notices") { S.txMode = "class"; return go("texts"); }
  }, true);
  // From Ideas, back goes to Settings; from Settings' rows the Ideas screen opens.
  const v22BackTarget0 = backTarget;
  backTarget = function () { if (S.tab === "v22ideas") return () => go("settings", true); return v22BackTarget0(); };
  // Tools that are now inside a screen (not a sheet) redraw the screen after a change.
  const V22_EMBEDS = new Set(["v22att", "v22people", "v21alerts", "v22hw"]);
  const v22Refresh0 = refreshTool;
  refreshTool = function () { const open = !!$("#panel-body"); const r = v22Refresh0.apply(this, arguments); if (!open && V22_EMBEDS.has(S.tab)) rerenderKeepScroll(); return r; };

  // ---------- After every draw ----------
  const v22Render0 = render;
  render = function () {
    v22Render0();
    const v = $("#view"); if (!v) return;
    // Screens opened from More or Me go back with the round button, not to Home.
    if (V22_ALL_SUBS.has(S.tab)) v.querySelectorAll(":scope > .thread-head [data-back-home]").forEach((b) => b.closest(".thread-head").remove());
    if (S.role && signedIn(S.role)) v22HideIdeas();
    if (S.tab === "settings" && S.role && signedIn(S.role) && !v.querySelector(".v22-ideas-row") && V22_IDEAS.some((x) => v22BaseRole() && x[3].includes(v22BaseRole()))) {
      const host = v.querySelector(".v21-acct") || v.querySelector("#reset");
      const html = `<div class="list-caption">In this preview only</div><div class="card list v22-ideas-row">${v22Row("v22:ideas", V22_BULB, "Ideas not in the app yet", "Billing, Transport, the Assistant, Brain Break and other tools that are in this preview only", "var(--indigo)")}</div>`;
      const anchor = host && (host.closest(".card") || host);
      if (anchor) anchor.insertAdjacentHTML("beforebegin", html); else v.insertAdjacentHTML("beforeend", html);
    }
  };

  // =====================================================================
  // Teachers: make an SBA with its own stages, and add a stage later (up to 8)
  // =====================================================================
  const V22_SBA_MAX = 8;
  (function v22LoadSbas() { V22.get("sc-v22-sbas", []).forEach((c) => { if (c && c.id && !S.sbas.some((x) => x.id === c.id)) S.sbas.push(c); }); V22.get("sc-v22-stages", []).forEach(([id, st]) => { const c = S.sbas.find((x) => x.id === id); if (c && Array.isArray(st)) c.stages = st; }); })();
  const v22SaveStages = (c) => { const all = V22.get("sc-v22-stages", []).filter(([id]) => id !== c.id); all.push([c.id, c.stages]); V22.set("sc-v22-stages", all); };
  function v22SbaDraft() {
    if (S.v22SbaDraft) return S.v22SbaDraft;
    const t = todayISO();
    return (S.v22SbaDraft = { cls: myTeachClasses()[0] || "", sub: (SUBJECTS[0] || [""])[0], title: "", stages: SBA_STAGES.map((x, i) => ({ title: x, due: x11Weekday(addDays(t, 21 * (i + 1))) })) });
  }
  function v22SbaForm() {
    const d = v22SbaDraft(), cls = myTeachClasses().map((id) => getClass(id)).filter(Boolean);
    return `${toolIntro(I.sba, "New SBA", "Name the SBA and its stages. Students and parents see each stage and when it's due.")}
      <form id="v22-sba" class="card list form-card" novalidate>
        <label class="frow"><span>Class</span><select class="ios" name="cls">${cls.map((c) => `<option value="${c.id}" ${c.id === d.cls ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
        <label class="frow"><span>Subject</span><select class="ios" name="sub">${SUBJECTS.map(([s]) => `<option ${s === d.sub ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>
        <label class="frow"><span>SBA title</span><input class="ios" name="title" maxlength="120" value="${esc(d.title)}" placeholder="e.g. River study"></label>
        ${d.stages.map((s, i) => `<div class="v22-stage"><label class="frow"><span>Stage ${i + 1}</span><input class="ios" name="st${i}" maxlength="60" value="${esc(s.title)}" aria-label="Stage ${i + 1}"></label>
          <label class="frow"><span>Due</span><input class="ios" name="du${i}" type="date" min="${todayISO()}" value="${esc(s.due)}" aria-label="Stage ${i + 1} due"></label>
          ${d.stages.length > 1 ? `<button type="button" class="btn plain small" data-v22="sba-del:${i}" aria-label="Remove stage ${i + 1}">Remove</button>` : ""}</div>`).join("")}
        ${d.stages.length < V22_SBA_MAX ? `<button type="button" class="btn gray small" data-v22="sba-add" style="margin:8px 12px">Add a Stage</button>` : `<p class="footnote" style="margin:8px 12px">8 stages is the most an SBA can have.</p>`}
        <div class="form-error" id="v22-sba-error" role="alert" style="margin:0 12px"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Save SBA</button></form>`;
  }
  function v22StageForm(id) {
    const c = S.sbas.find((x) => x.id === id); if (!c) return `<div class="card"><div class="empty">That SBA isn't here.</div></div>`;
    const n = sbaStagesOf(c).length;
    return `${toolIntro(I.sba, "Add a stage to this SBA", `${esc(c.subject)}: ${esc(c.title)} · ${esc(cname(c.classId))}. It has ${plural(n, "stage")} now.`)}
      ${n >= V22_SBA_MAX ? `<div class="card"><div class="empty">This SBA has 8 stages, the most it can have.</div></div>` : `<form id="v22-stage" data-id="${esc(c.id)}" class="card list form-card" novalidate>
        <label class="frow"><span>Stage name</span><input class="ios" name="title" maxlength="60" placeholder="e.g. Final check"></label>
        <label class="frow"><span>Due date</span><input class="ios" name="due" type="date" min="${todayISO()}" value="${esc(addDays(stageDue(c, n - 1), 14))}"></label>
        <div class="form-error" id="v22-stage-error" role="alert" style="margin:0 12px"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Add Stage</button></form>`}
      <div class="card list">${sbaStagesOf(c).map((s, i) => `<div class="row"><span class="main"><span class="title">Stage ${i + 1} of ${n}: ${esc(s)}</span><span class="detail">Due ${fmtDate(stageDue(c, i), true)}</span></span></div>`).join("")}</div>`;
  }
  const v22SbaBody0 = sbaBody;
  sbaBody = function () {
    let h = v22SbaBody0(); if (S.role !== "teacher") return h;
    const t = document.createElement("template"); t.innerHTML = h;
    t.content.querySelectorAll("[data-sba-wrap]").forEach((w) => { const inner = w.querySelector(".expand-inner"), c = S.sbas.find((x) => x.id === w.dataset.sbaWrap); if (inner && c) inner.insertAdjacentHTML("beforeend", `<div class="tool-actions"><button type="button" class="btn gray small" data-v22="sba-stage:${esc(c.id)}">Add a Stage</button></div>`); });
    return `<div class="tool-actions v22-sba-new"><button type="button" class="btn filled small" data-v22="sba-new">New SBA</button></div>` + t.innerHTML;
  };
  function v22SbaFromForm(f) {
    const v = Object.fromEntries(new FormData(f).entries()), d = v22SbaDraft();
    d.cls = v.cls; d.sub = v.sub; d.title = String(v.title || ""); d.stages = d.stages.map((s, i) => ({ title: String(v["st" + i] ?? s.title), due: String(v["du" + i] || s.due) }));
    return d;
  }

  // =====================================================================
  // Teachers: permission slips to a class, who answered, one reminder
  // =====================================================================
  const v22Slips = () => S.docs.filter((d) => d.type === "slip");
  const v22SlipKids = (d) => S.students.filter((k) => k.active !== false && forKid(d.who, k));
  function v22SlipCounts(d) { const ks = v22SlipKids(d), yes = ks.filter((k) => d.signed[k.id] && d.signed[k.id].ok).length, no = ks.filter((k) => d.signed[k.id] && !d.signed[k.id].ok).length; return { all: ks.length, yes, no, waiting: ks.length - yes - no }; }
  const v22When = (at) => { const dt = new Date(at); return `${fmtDate(v21Day(dt.getTime()), true)}, ${fmtTime(dt)}`; };
  function v22SlipsHtml() {
    const me = S.auth.teacher, cls = myTeachClasses().map((id) => getClass(id)).filter(Boolean), open = S.v22SlipOpen && S.docs.find((x) => x.id === S.v22SlipOpen);
    if (open) {
      const c = v22SlipCounts(open), ks = v22SlipKids(open), ans = ks.filter((k) => open.signed[k.id]), wait = ks.filter((k) => !open.signed[k.id]);
      return `<div class="thread-head"><button class="back" data-v22="slip-back">${I.chev}Slips</button></div>
        <div class="card pad"><b style="display:block">${esc(open.title)}</b><span class="sub">${esc(whoLabel(open.who))}${open.event ? ` · ${fmtDate(open.event, true)}` : ""} · answer by ${fmtDate(open.due, true)}</span>${open.body ? `<p>${esc(open.body)}</p>` : ""}</div>
        <div class="card pad fee-sum"><div><b>${c.yes}</b><span>yes</span></div><div><b>${c.no}</b><span>no</span></div><div><b>${c.waiting}</b><span>still waiting</span></div></div>
        <section class="group"><div class="group-head"><span class="group-title">Still waiting (${wait.length})</span></div><div class="card list">${wait.length ? wait.map((k) => `<div class="row"><span class="main"><span class="title">${esc(k.name)}</span></span></div>`).join("") : `<div class="empty">Every family has answered.</div>`}</div>
          ${wait.length ? open.reminded ? `<p class="footnote">A reminder was sent ${v22When(open.reminded)}. Only one reminder can be sent.</p>` : `<div class="tool-actions"><button type="button" class="btn tinted small" data-v22="slip-remind:${esc(open.id)}">Send One Reminder</button></div>` : ""}</section>
        <section class="group"><div class="group-head"><span class="group-title">Answered (${ans.length})</span></div><div class="card list">${ans.length ? ans.map((k) => { const s = open.signed[k.id]; return `<div class="row"><span class="main"><span class="title">${esc(k.name)}</span><span class="detail">Signed by ${esc(s.by || "the parent")}, ${v22When(s.at)}${s.note ? ` · “${esc(s.note)}”` : ""}</span></span><span class="pill ${s.ok ? "g" : "r"}">${s.ok ? "Yes" : "No"}</span></div>`; }).join("") : `<div class="empty">No answers yet.</div>`}</div></section>`;
    }
    const mine = v22Slips().filter((d) => d.by === me || (cls.some((c) => d.who === "class:" + c.id)));
    const day = addDays(todayISO(), 10);
    return `${toolIntro(I.check, "Permission slips", "Send a slip to a class. Parents answer yes or no and sign it in the app. You see who answered, and can send one reminder.")}
      <section class="group"><div class="group-head"><span class="group-title">Slips sent</span></div><div class="card list">${mine.length ? mine.map((d) => { const c = v22SlipCounts(d); return `<button type="button" class="row tap" data-v22="slip-open:${esc(d.id)}"><span class="main"><span class="title">${esc(d.title)} · ${esc(whoLabel(d.who).replace(/^Class /, ""))}</span><span class="detail">${d.event ? fmtDate(d.event) + " · " : ""}${c.yes} yes, ${c.no} no, ${c.waiting} still waiting</span></span>${I.chev}</button>`; }).join("") : `<div class="empty">No slips sent yet.</div>`}</div></section>
      <section class="group"><div class="group-head"><span class="group-title">Send a permission slip</span></div>
        <form id="v22-slip" class="card list form-card" novalidate>
          <label class="frow"><span>Class</span><select class="ios" name="cls">${cls.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></label>
          <label class="frow"><span>Trip or activity</span><input class="ios" name="title" maxlength="120" placeholder="e.g. Museum visit"></label>
          <label class="field"><span class="field-label">Details for parents</span><textarea class="ios" name="body" rows="3" maxlength="1000" placeholder="Where, when the bus leaves and returns, what to bring"></textarea></label>
          <label class="frow"><span>Day of the trip</span><input class="ios" name="event" type="date" min="${todayISO()}" value="${day}"></label>
          <label class="frow"><span>Answer by</span><input class="ios" name="due" type="date" min="${todayISO()}" value="${addDays(day, -3)}"></label>
          <label class="frow"><span>Cost (J$)</span><input class="ios" name="fee" inputmode="numeric" placeholder="Optional"></label>
          <div class="form-error" id="v22-slip-error" role="alert" style="margin:0 12px"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px" ${cls.length ? "" : "disabled"}>Send to Parents</button></form></section>`;
  }

  // =====================================================================
  // Term reports: the form teacher writes each comment and releases each report on its own
  // =====================================================================
  const v22Rc = () => S.v22Rc || (S.v22Rc = V22.get("sc-v22-rc", {}));
  const v22RcSave = () => V22.set("sc-v22-rc", v22Rc());
  // Who starts as a draft: the form class of the teacher's test account (11B), except the test family's own children.
  function v22RcState(k) {
    if ((S.rcIssued || {})[k.classId]) return "released";
    const s = v22Rc()[k.id]; if (s) return s.status;
    if (k.classId !== "c11b") return "released";
    const p = parentOf(k); if ((p && p.phone === "876-555-0101") || k.name === "Tajay Brown") return "released";
    return x11h(k.id + "v22rc") < 0.5 ? "draft" : "none";
  }
  const V22_RC_PILL = { released: ["Released", "g"], draft: ["Draft", "o"], none: ["Not started", ""] };
  const v22Rc0 = reportcardsHtml;
  reportcardsHtml = function () {
    const h = v22Rc0();
    if (S.rcKid) {
      const k = findStudent(S.rcKid); if (!k) return h;
      const st = v22RcState(k), s = v22Rc()[k.id] || {}, cmt = s.comment != null ? s.comment : (approvedComment(k) || "");
      const form = `<form id="v22-rc" data-kid="${esc(k.id)}" class="card list form-card" novalidate><label class="field"><span class="field-label">Form teacher's comment</span><textarea class="ios" name="c" rows="4" maxlength="1000">${esc(typeof cmt === "string" ? cmt : "")}</textarea></label>
        <div class="form-error" id="v22-rc-error" role="alert" style="margin:0 12px"></div>
        <div class="tool-actions" style="margin:8px 12px 12px"><button type="submit" class="btn gray small" name="act" value="draft">Save Draft</button><button type="submit" class="btn filled small" name="act" value="release" ${st === "released" ? "disabled" : ""}>${st === "released" ? "Released" : "Release to the Family"}</button></div></form>
        <p class="footnote">${st === "released" ? `Released${s.at ? " " + v22When(s.at) : ""}. The family can read and download it.` : "Families can't see a draft. Release sends this one report only; the rest of the class stays as it is."}</p>`;
      return h.replace(/(<div class="thread-head">[\s\S]*?<\/div>)/, `$1<div class="card pad v22-rc-status"><b>Report for ${esc(k.name)}</b><span class="pill ${V22_RC_PILL[st][1]}">${V22_RC_PILL[st][0]}</span></div>${form}`);
    }
    // The class list: each pupil's state on its own line.
    const t = document.createElement("template"); t.innerHTML = h;
    t.content.querySelectorAll("[data-rc-kid]").forEach((b) => { const k = findStudent(b.dataset.rcKid); if (!k || b.querySelector(".v22-rc-pill")) return; const [l, tone] = V22_RC_PILL[v22RcState(k)]; b.querySelector(".main").insertAdjacentHTML("afterend", `<span class="pill ${tone} v22-rc-pill">${l}</span>`); });
    const iss = t.content.querySelector("[data-rc-issue]"); if (iss && !iss.disabled) iss.textContent = "Release Every Report in This Class";
    return t.innerHTML.replace("Check them, then issue them to parents in one go.", "Write each pupil's comment, then release each report when it is ready, or the whole class at once.");
  };
  const v22DocsFor0 = docsFor;
  docsFor = function (kids) { return v22DocsFor0(kids).filter((d) => d.type !== "report" || v22RcState(d.kid) === "released"); };

  // =====================================================================
  // Notices and class updates: "Opened by"
  // =====================================================================
  const v22Opened = () => S.v22Opened || (S.v22Opened = V22.get("sc-v22-opened", {}));
  function v22Open(key, who) { const o = v22Opened(); if (!who) return; const l = o[key] || (o[key] = []); if (!l.includes(who)) { l.push(who); V22.set("sc-v22-opened", o); } }
  const v22Viewer = () => S.role === "parent" ? "p:" + S.auth.parent : S.role === "student" ? "s:" + S.stu.signedIn : null;
  // Opened on this phone, plus the other families as their phones report it.
  function v22OpenedCount(key, total, at) { const real = (v22Opened()[key] || []).length, mins = Math.max(0, (Date.now() - new Date(at || Date.now()).getTime()) / 60000); return Math.min(total, real + Math.round(Math.max(0, total - real) * Math.min(0.85, 1 - Math.exp(-mins / 90)))); }
  const v22PostHtml0 = postHtml;
  postHtml = function (p, mine, extra) {
    const h = v22PostHtml0(p, mine, extra);
    if (!mine) { v22Open("post:" + p.id, v22Viewer()); return h; }
    const fam = parentsOfClass(p.classId).length + S.students.filter((k) => k.classId === p.classId).length, n = v22OpenedCount("post:" + p.id, fam, p.at);
    const i = h.lastIndexOf("</div>");
    return h.slice(0, i) + `<p class="v22-opened">Opened by ${n} of ${fam} ${fam === 1 ? "person" : "people"}</p>` + h.slice(i);
  };
  const v22OpenDoc0 = openDoc;
  openDoc = function (key) { const d = docsFor(myPeople()).find((x) => (x.key || x.id) === key); if (d && d.type === "notice") v22Open("doc:" + d.id, v22Viewer()); return v22OpenDoc0(key); };
  function v22AdminDocsOpened() {
    if (S.role !== "admin" || S.tab !== "notices" || (S.nMode || "announce") !== "docs") return;
    const cards = $$("#view .card.list"), list = cards[cards.length - 1]; if (!list || list.querySelector(".v22-opened")) return;
    [...list.querySelectorAll(":scope > .row")].forEach((row, i) => { const d = S.docs[i]; if (!d || d.type !== "notice") return; const fam = new Set(audienceKids(d.who).map((k) => k.parentId)).size, n = v22OpenedCount("doc:" + d.id, fam, d.at); const det = row.querySelector(".detail"); if (det) det.insertAdjacentHTML("beforeend", `<span class="v22-opened"> · Opened by ${n} of ${fam} ${fam === 1 ? "family" : "families"}</span>`); });
  }

  // =====================================================================
  // Messages: a subject line and "About which child?", as in the real app
  // =====================================================================
  const v22Convos = () => S.v22Convos || (S.v22Convos = V22.get("sc-v22-convos", []));
  const v22SaveConvos = () => V22.set("sc-v22-convos", v22Convos());
  const v22ConvForMe = (c) => S.role === "teacher" ? c.staff === S.auth.teacher : S.role === "parent" ? c.parentId === S.auth.parent : false;
  // The people a parent can write to about a child: the form teacher, each subject teacher, and the office.
  function v22Contacts(k) {
    const out = [], form = getClass(k.classId).teacher; if (form) out.push([form, `${form} (form teacher)`]);
    try { timetable(k.classId).forEach((l) => { if (l.teacher && !out.some((x) => x[0] === l.teacher)) out.push([l.teacher, `${l.teacher} (${l.sub})`]); }); } catch (_) { /* no timetable */ }
    out.push(["School office", "School office"]); return out;
  }
  function v22SeedConvos() {
    if (S.role !== "parent" || S.v22Seeded) return; S.v22Seeded = true;
    const k = myKids()[0]; if (!k || v22Convos().some((c) => c.parentId === S.auth.parent)) return;
    const t = getClass(k.classId).teacher || "Form teacher", ago = (h) => Date.now() - h * 3600e3;
    v22Convos().push({ id: "cv" + Date.now(), parentId: S.auth.parent, kid: k.id, staff: t, subject: `${first(k.name)}'s SBA first draft`, msgs: [
      { from: "staff", by: t, body: `Good afternoon. ${first(k.name)}'s first draft is due on Friday. Please remind ${first(k.name)} to bring the survey sheets.`, at: ago(26) },
      { from: "parent", by: (whoAmI() || {}).name || "Parent", body: "Thank you. We will finish them tonight.", at: ago(24) }] });
    v22SaveConvos();
  }
  const v22Bubble = (m, mineSide) => { const out = m.from === mineSide; return `<div class="tb ${out ? "out" : "in"}">${esc(m.body)}</div><div class="tmeta ${out ? "out" : "in"}">${out ? "" : esc(m.by) + " · "}${fmtDate(v21Day(m.at))} · ${fmtTime(new Date(m.at))}</div>`; };
  function v22ConvRows(list, side) {
    return list.length ? `<div class="card list">${list.slice().sort((a, b) => b.msgs[b.msgs.length - 1].at - a.msgs[a.msgs.length - 1].at).map((c) => { const last = c.msgs[c.msgs.length - 1], k = findStudent(c.kid), who = side === "parent" ? c.staff : ((S.parents.find((p) => p.id === c.parentId) || {}).name || "Parent"), un = side === "parent" ? c.unreadParent : c.unreadStaff;
      return `<button class="convo" data-v22="msg-open:${esc(c.id)}"><span class="avatar" style="--av:${avColor(who)}">${esc(initials(who))}</span>
        <span style="min-width:0;display:grid;gap:1px"><span class="msg-top"><b>${esc(c.subject)}</b><span>${fmtTime(new Date(last.at))}</span></span><span class="msg-body">${esc(who)} · about ${esc(k ? first(k.name) : "")}</span><span class="msg-body" style="-webkit-line-clamp:1">${last.from === side ? "You: " : ""}${esc(last.body)}</span></span>
        <span style="display:flex;align-items:center;gap:6px">${un ? '<span class="unread-dot"></span>' : ""}${I.chev}</span></button>`; }).join("")}</div>` : `<div class="card"><div class="empty">No conversations yet. Tap New Message to write to a teacher or the office.</div></div>`;
  }
  views.v22msgs = () => {
    v22SeedConvos();
    const mine = v22Convos().filter((c) => c.parentId === S.auth.parent);
    return `<div class="largetitle"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h1>Messages</h1><button class="btn filled small" data-v22="msg-new">New Message</button></div>
        <p>Each conversation is about one child, with one teacher or the office.</p></div>
      ${v22ConvRows(mine, "parent")}
      ${v22Group("Earlier", [v22Row("go:school", I.texts, "Messages with the school", "The older conversation with the office", "var(--label2)").replace('data-go="school"', 'data-go="school" data-scroll="#sec-msg"')])}
      <div class="tab-space"></div>`;
  };
  views.v22conv = () => {
    const id = S.v22Conv;
    if (id === "new") {
      const parent = S.role === "parent", kids = parent ? myKids() : visibleKids().slice().sort((a, b) => a.name.localeCompare(b.name)), d = S.v22MsgDraft || (S.v22MsgDraft = { kid: (kids[0] || {}).id || "" });
      const k = findStudent(d.kid) || kids[0];
      const to = parent && k ? v22Contacts(k) : [];
      return `${v22Title("New message")}<form id="v22-msg" class="card list form-card" novalidate>
          <label class="frow"><span>${parent ? "About which child?" : "About which pupil?"}</span><select class="ios" name="kid" data-v22-kid="1">${kids.map((x) => `<option value="${x.id}" ${k && x.id === k.id ? "selected" : ""}>${esc(x.name)}${parent ? "" : ` · ${esc(cname(x.classId))}`}</option>`).join("")}</select></label>
          ${parent ? `<label class="frow"><span>To</span><select class="ios" name="to">${to.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select></label>` : `<div class="frow"><span>To</span><span class="sub">${k && parentOf(k) ? esc(parentOf(k).name) + ", parent" : "The parent"}</span></div>`}
          <label class="frow"><span>Subject</span><input class="ios" name="subject" maxlength="120" placeholder="e.g. Homework this week"></label>
          <label class="field"><span class="field-label">Message</span><textarea class="ios" name="body" rows="4" maxlength="1000"></textarea></label>
          <div class="form-error" id="v22-msg-error" role="alert" style="margin:0 12px"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Send</button></form>
        <p class="footnote">Messages are kept on record and the school can review them. Students cannot be messaged privately.</p><div class="tab-space"></div>`;
    }
    const c = v22Convos().find((x) => x.id === id); if (!c) return `${v22Title("Message")}<div class="card"><div class="empty">That conversation isn't here.</div></div>`;
    const side = S.role === "parent" ? "parent" : "staff", k = findStudent(c.kid), who = side === "parent" ? c.staff : ((S.parents.find((p) => p.id === c.parentId) || {}).name || "Parent");
    if (side === "parent" && c.unreadParent) { c.unreadParent = false; v22SaveConvos(); }
    if (side === "staff" && c.unreadStaff) { c.unreadStaff = false; v22SaveConvos(); }
    return `<div class="thread-view"><div class="thread-who"><span class="avatar" style="--av:${avColor(who)}">${esc(initials(who))}</span><b>${esc(c.subject)}</b><span>With ${esc(who)} · about ${esc(k ? k.name : "")}</span></div>
        <div class="thread">${c.msgs.map((m) => v22Bubble(m, side)).join("")}</div></div>
      <form id="v22-reply" data-id="${esc(c.id)}" class="composer inline"><div class="composer-row"><textarea name="body" rows="1" maxlength="1000" placeholder="Write a reply…" aria-label="Write a reply"></textarea><button class="send" type="submit" aria-label="Send">${I.up}</button></div></form>
      <div class="tab-space"></div>`;
  };
  // The teacher's Messages tab: conversations parents started (with their subject) above the texts.
  const v22Texts0 = views.texts;
  views.texts = (...a) => {
    const h = v22Texts0(...a);
    if (S.role !== "teacher" || S.thread || (S.txMode && S.txMode !== "texts")) return h;
    const mine = v22Convos().filter((c) => c.staff === S.auth.teacher);
    const block = `<section class="group v22-tconv"><div class="group-head"><span class="group-title">About a pupil</span><button class="btn tinted small" data-v22="msg-new">New Message</button></div>${v22ConvRows(mine, "staff")}</section><div class="list-caption">Texts to parents and groups</div>`;
    return h.replace(/(<div class="card list">)/, block + "$1");
  };

  // =====================================================================
  // Primary schools: absence notes (the class teacher approves), People and Alerts for the admin
  // =====================================================================
  // Kept on this phone so the class teacher's test account sees the note after the parent sends it.
  const prNotes = () => {
    if (PR.absNotes) return PR.absNotes;
    PR.absNotes = V22.get("sc-v22-pnotes", []).filter((n) => n && prKid(n.kid));
    PR.absNotes.filter((n) => n.status !== "waiting" && !PR.notes.some((x) => x.id === "pnd-" + n.id)).forEach((n) => PR.notes.push(v22PrDecision(n)));
    return PR.absNotes;
  };
  const prSaveNotes = () => V22.set("sc-v22-pnotes", prNotes());
  function v22PrDecision(n) { const k = prKid(n.kid), ok = n.status === "approved"; return { id: "pnd-" + n.id, parentId: n.parentId, at: n.decidedAt || Date.now(), read: false, title: ok ? `Absence note approved for ${first(k.name)}` : `Absence note not approved for ${first(k.name)}`, body: ok ? `${n.decidedBy} approved your note (${n.why}). The absence shows as excused.` : `${n.decidedBy} did not approve your note (${n.why}). Please message the teacher.` }; }
  const V22_PN = { waiting: ["Waiting for the teacher", "o"], approved: ["Approved: excused", "g"], refused: ["Not approved", "r"] };
  views.p_att = () => {
    const p = prMeParent(); if (!p) return "";
    const kids = prParentKids(p), mine = prNotes().filter((n) => kids.some((k) => k.id === n.kid));
    return v22Title("Attendance", "This term for each child. Send a note when your child is away; the class teacher approves it.")
      + kids.map((k) => `<section class="group" aria-label="${esc(k.name)}"><div class="group-head"><span class="group-title">${esc(k.name)}</span><span class="sub" style="font-size:13px">${esc(prKidLabel(k))}</span></div>${prAttCard(k)}</section>`).join("")
      + `<section class="group"><div class="group-head"><span class="group-title">Send an absence note</span></div><form id="v22-pnote" class="card list form-card" novalidate>
          <label class="frow"><span>Child</span><select class="ios" name="kid">${kids.map((k) => `<option value="${k.id}">${esc(k.name)}</option>`).join("")}</select></label>
          <label class="frow"><span>First day</span><input class="ios" name="from" type="date" max="${todayISO()}" value="${todayISO()}"></label><label class="frow"><span>Last day</span><input class="ios" name="to" type="date" value="${todayISO()}"></label>
          <label class="frow"><span>Reason</span><select class="ios" name="why">${["Sick", "Medical appointment", "Family emergency", "Bereavement", "Other"].map((x) => `<option>${x}</option>`).join("")}</select></label>
          <label class="frow"><span>Details</span><input class="ios" name="text" maxlength="300" placeholder="Optional"></label>
          <div class="form-error" id="v22-pnote-error" role="alert" style="margin:0 12px"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Send Note</button></form>
        <p class="footnote">Photos of notes are off until the school switches them on.</p></section>
      ${mine.length ? `<section class="group"><div class="group-head"><span class="group-title">Notes you sent</span></div><div class="card list">${mine.map((n) => { const [l, tone] = V22_PN[n.status]; return `<div class="row"><span class="main"><span class="title">${esc(prKid(n.kid).name)} · ${esc(n.why)}</span><span class="detail">${fmtDate(n.from)}${n.to !== n.from ? ` to ${fmtDate(n.to)}` : ""} · sent ${fmtTime(new Date(n.at))}</span></span><span class="pill ${tone}">${l}</span></div>`; }).join("")}</div></section>` : ""}
      <div class="tab-space"></div>`;
  };
  function v22PrNotesFor(c) {
    const list = prNotes().filter((n) => { const k = prKid(n.kid); return k && k.classId === c.id; });
    return `<section class="group" id="v22-pr-notes"><div class="group-head"><span class="group-title">Absence notes</span></div><div class="card list">${list.length ? list.map((n) => { const k = prKid(n.kid), [l, tone] = V22_PN[n.status];
      return `<div class="row v21-note" style="flex-wrap:wrap"><span class="main"><span class="title">${esc(k.name)} · ${esc(n.why)}</span><span class="detail">${fmtDate(n.from)}${n.to !== n.from ? ` to ${fmtDate(n.to)}` : ""} · from ${esc(n.by)}${n.text ? ` · “${esc(n.text)}”` : ""}</span></span><span class="pill ${tone}">${l}</span>
        ${n.status === "waiting" ? `<span class="v21-note-btns"><button type="button" class="btn filled small" data-v22="pr-ok:${esc(n.id)}">Approve</button><button type="button" class="btn gray small" data-v22="pr-no:${esc(n.id)}">Do Not Approve</button></span>` : `<span class="detail v21-full">${n.status === "approved" ? "Approved" : "Not approved"} by ${esc(n.decidedBy)}</span>`}</div>`; }).join("") : `<div class="empty">No absence notes from parents.</div>`}</div></section>`;
  }
  const v22TReg0 = views.t_reg;
  views.t_reg = () => { const h = v22TReg0(), c = prMyClass(); if (!c) return h; const i = h.lastIndexOf('<div class="tab-space"></div>'); return i >= 0 ? h.slice(0, i) + v22PrNotesFor(c) + h.slice(i) : h + v22PrNotesFor(c); };
  views.a_people = () => {
    const q = String(S.v22Pq || "").trim().toLowerCase(), m = S.v22Pm || "staff", last = S.v21LastCode && S.v21LastCode.prim ? S.v21LastCode : null;
    const match = (s) => !q || s.toLowerCase().includes(q);
    const staff = PR.teachers.filter((t) => match(t.name)), fams = PR.parents.filter((p) => match(p.name) || prParentKids(p).some((k) => match(k.name))), kids = PR.kids.filter((k) => match(k.name)).sort((a, b) => a.name.localeCompare(b.name));
    return `${v22Title("People", `${esc(PRIM_SCHOOL.name)}: staff, parents and children. Invite a parent with a set-up code.`)}
      ${last ? v21CodeCard(last) : ""}
      <section class="group"><div class="group-head"><span class="group-title">Invite a parent</span></div><form id="v22-pinvite" class="card list form-card" novalidate>
        <label class="frow"><span>First name</span><input class="ios" name="fn" maxlength="40" autocomplete="off"></label><label class="frow"><span>Last name</span><input class="ios" name="ln" maxlength="40" autocomplete="off"></label>
        <label class="frow"><span>Email</span><input class="ios" name="email" type="email" maxlength="80" autocomplete="off"></label>
        <label class="frow"><span>Child</span><select class="ios" name="kid">${PR.kids.slice().sort((a, b) => a.name.localeCompare(b.name)).map((k) => `<option value="${k.id}">${esc(k.name)}</option>`).join("")}</select></label>
        <div class="form-error" id="v22-pinvite-error" role="alert" style="margin:0 12px"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Make a Set-up Code</button></form></section>
      <label class="field"><span class="field-label">Search</span><input class="ios" type="search" data-v22-pq="1" value="${esc(S.v22Pq || "")}" placeholder="A name" aria-label="Search people"></label>
      ${seg("v22pm", "", [["staff", "Staff"], ["parents", "Parents"], ["children", "Children"]], m, "lg")}
      <div class="card list">${m === "staff" ? (staff.length ? staff.map((t) => { const c = prClassesSorted().find((x) => x.teacherId === t.id); return `<div class="row"><span class="lbl">${prAv(t.name)}<span class="main"><span class="title">${esc(t.name)}</span><span class="detail">${esc(c ? "Class teacher of " + prLabel(c) : "Teacher")} · ${esc(t.email)}</span></span></span></div>`; }).join("") : `<div class="empty">No one matches.</div>`)
        : m === "parents" ? (fams.length ? fams.slice(0, 60).map((p) => `<div class="row"><span class="lbl">${prAv(p.name)}<span class="main"><span class="title">${esc(p.name)}</span><span class="detail">Parent of ${esc(prParentKids(p).map((k) => first(k.name)).join(" & ") || "no child yet")} · ${esc(p.phone)}</span></span></span></div>`).join("") : `<div class="empty">No one matches.</div>`)
        : (kids.length ? kids.slice(0, 80).map((k) => `<button type="button" class="row tap" data-pr="child:${k.id}"><span class="lbl">${prAv(k.name)}<span class="main"><span class="title">${esc(k.name)}</span><span class="detail">${esc(prKidLabel(k))}</span></span></span>${I.chev}</button>`).join("") : `<div class="empty">No one matches.</div>`)}</div>
      <div class="tab-space"></div>`;
  };
  views.a_alerts = () => {
    const t = document.createElement("template"); t.innerHTML = v21AlertsHtml();
    t.content.querySelectorAll("section.group").forEach((s) => { const g = s.querySelector(".group-title"); if (g && /^(Bus SOS|Incidents to review)$/.test(g.textContent.trim())) s.remove(); });
    const lt = t.content.querySelector(".largetitle p"); if (lt) lt.textContent = `Things at ${PRIM_SCHOOL.name} that need someone to act.`;
    const bs = t.content.querySelector(".v21-bcast-card .sub"); if (bs && /parents, staff and drivers/.test(bs.textContent)) bs.textContent = "Send an urgent message to parents and staff";
    const waiting = prNotes().filter((n) => n.status === "waiting").length;
    return t.innerHTML + v22Group("Absence notes", [`<div class="row"><span class="smart-dot ${waiting ? "o" : "g"}"></span><span class="main"><span class="title">${waiting ? `${plural(waiting, "note")} waiting for class teachers` : "No notes waiting"}</span><span class="detail">Class teachers approve notes in their Register</span></span></div>`]) + `<div class="tab-space"></div>`;
  };
  // Primary broadcasts reach parents and staff only (no buses, no drivers).
  const v22BcAud0 = v21BcastAudience;
  v21BcastAudience = function (b) { if (!isPrimRole()) return v22BcAud0(b); return (b.who.includes("parents") ? PR.parents.length : 0) + (b.who.includes("staff") ? PR.teachers.length + 1 : 0); };
  views.p_more = () => v22Title("More") + v22MeCard()
    + v22Group("School", [v22Row("go:p_school", I.cap, "School", "Contact the office and the class teacher; coming up", "var(--tint)"), v22Row("go:p_progress", I.sba, "Progress reports", "Marks, comments and reports from the teacher", "var(--green)"), v22Row("go:p_att", I.check, "Absence notes", "Send a note; see if it was approved", "#5856d6")])
    + v22Account() + `<div class="tab-space"></div>`;
  views.t_more = () => { const c = prMyClass(), w = c ? prNotes().filter((n) => n.status === "waiting" && prKid(n.kid).classId === c.id).length : 0;
    return v22Title("More") + v22MeCard()
      + v22Group("My class", [v22Row("go:t_class", I.people, "Send progress to parents", "From your class page", "var(--green)"), v22Row("go:t_reg", I.doc, "Absence notes", "Approve or don't approve", "#5856d6", w || ""), v22Row("go:t_marks", I.sba, "Marks and comments", "They go out with the next progress report", "var(--tint)")])
      + v22Account() + `<div class="tab-space"></div>`; };
  views.a_more = () => v22Title("More") + v22MeCard()
    + v22Group("School", [v22Row("go:a_msgs", I.texts, "Messages", "With parents and staff", "var(--tint)"), v22Row("go:a_names", I.pencil, "Class names", "Name the school's classes", "var(--green)"), v22Row("tool:v21bcast", I.bell, "Emergency broadcast", "Urgent message to parents and staff", "var(--red)")])
    + v22Account() + `<div class="tab-space"></div>`;

  // =====================================================================
  // Sheets, forms and taps
  // =====================================================================
  Object.assign(TOOL_TITLES, { v22sba: "New SBA", v22stage: "Add a Stage", v22slips: "Permission Slips", reportcards: "Term Reports" });
  const v22Tool0 = toolHtml;
  toolHtml = function () {
    const k = S.tool && S.tool.kind;
    if (k === "v22sba") return v22SbaForm();
    if (k === "v22stage") return v22StageForm(S.tool.arg);
    if (k === "v22slips") return v22SlipsHtml();
    const h = v22Tool0();
    return k === "v21bcast" && isPrimRole() ? h.replace(/<label><input type="checkbox" name="drivers"> Drivers<\/label>/, "") : h;
  };
  window.addEventListener("submit", (e) => {
    const f = e.target; if (!f || !/^v22-(sba|stage|slip|rc|msg|reply|pnote|pinvite)$/.test(f.id)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries());
    if (f.id === "v22-sba") {
      const d = v22SbaFromForm(f), title = d.title.trim(), cls = getClass(d.cls);
      if (!cls || !myTeachClasses().includes(d.cls)) return formError("v22-sba-error", "Choose one of your classes.");
      if (!title) return formError("v22-sba-error", "Type the SBA's title.");
      if (d.stages.some((s) => !s.title.trim())) return formError("v22-sba-error", "Every stage needs a name.");
      if (d.stages.some((s, i) => !s.due || (i && s.due < d.stages[i - 1].due))) return formError("v22-sba-error", "Each stage's due date must be on or after the one before.");
      const c = { id: "sba-v22-" + Date.now(), classId: d.cls, subject: d.sub, title, due: d.stages[d.stages.length - 1].due, stages: d.stages.map((s) => ({ title: s.title.trim(), due: s.due })), by: S.auth.teacher };
      S.sbas.push(c); V22.set("sc-v22-sbas", [...V22.get("sc-v22-sbas", []), c]); S.v22SbaDraft = null; S.openSba = c.id;
      audit(`New SBA for ${cls.name}: ${c.subject}, ${title}, ${plural(c.stages.length, "stage")}`);
      banner({ app: "ScholarHelm JA", title: "SBA saved", body: `${cls.name} students and their parents see ${plural(c.stages.length, "stage")}.` });
      closePanel(); return rerenderKeepScroll();
    }
    if (f.id === "v22-stage") {
      const c = S.sbas.find((x) => x.id === f.dataset.id), title = String(v.title || "").trim(); if (!c) return;
      const n = sbaStagesOf(c).length; if (n >= V22_SBA_MAX) return formError("v22-stage-error", "This SBA has 8 stages, the most it can have.");
      if (!title) return formError("v22-stage-error", "Type the stage's name.");
      if (!v.due || v.due < stageDue(c, n - 1)) return formError("v22-stage-error", "The new stage must be due on or after the last one.");
      c.stages = sbaStagesOf(c).map((t, i) => ({ title: t, due: stageDue(c, i) })).concat([{ title, due: v.due }]); c.due = v.due; v22SaveStages(c);
      S.students.filter((k) => k.classId === c.classId).forEach((k) => { const key = c.id + "|" + k.id; if (S.progress[key] === "submitted") { S.progress[key] = "in_progress"; (S.sbaStage || (S.sbaStage = {}))[key] = n; } });
      audit(`Stage added to ${c.subject} SBA: ${title}`); banner({ app: "ScholarHelm JA", title: "Stage added.", body: `Stage ${n + 1} of ${n + 1}: ${title}, due ${fmtDate(v.due, true)}.` });
      refreshTool(); return rerenderKeepScroll();
    }
    if (f.id === "v22-slip") {
      const title = String(v.title || "").trim(), cls = getClass(v.cls), cents = String(v.fee || "").replace(/[J$,\s]/g, "");
      if (!cls) return formError("v22-slip-error", "Choose the class.");
      if (!title) return formError("v22-slip-error", "Type the trip or activity.");
      if (!v.event || !v.due) return formError("v22-slip-error", "Choose the day of the trip and the answer-by date.");
      if (v.due > v.event) return formError("v22-slip-error", "Parents must answer on or before the day of the trip.");
      if (cents && !/^\d+$/.test(cents)) return formError("v22-slip-error", "Type the cost in whole dollars, e.g. 1500.");
      const d = { id: "slip-v22-" + Date.now(), type: "slip", title, who: "class:" + cls.id, due: v.due, event: v.event, fee: cents ? Number(cents) : 0, body: String(v.body || "").trim(), signed: {}, by: S.auth.teacher, at: new Date() };
      S.docs.unshift(d);
      const ps = [...new Set(v22SlipKids(d).map((k) => parentOf(k)).filter(Boolean))]; ps.forEach((p) => send(p, `${SCHOOL}: permission slip for ${title} (${fmtDate(v.event, true)}). Please answer in the app by ${fmtDate(v.due, true)}.`, "Permission slip"));
      audit(`Permission slip sent to ${cls.name}: ${title}`); banner({ app: "ScholarHelm JA", title: "Slip sent", body: `${plural(ps.length, "family")}`.replace("familys", "families") + " told in the app." });
      return refreshTool();
    }
    if (f.id === "v22-rc") {
      const k = findStudent(f.dataset.kid), c = String(v.c || "").trim(), act = (e.submitter && e.submitter.value) || "draft"; if (!k) return;
      if (act === "release" && c.length < 3) return formError("v22-rc-error", "Write the form teacher's comment before releasing.");
      v22Rc()[k.id] = { status: act === "release" ? "released" : "draft", comment: c, at: Date.now(), by: S.auth.teacher || (whoAmI() || {}).name };
      (S.repComments || (S.repComments = {}))[k.id] = { text: c, ok: true };
      v22RcSave(); audit(`Term report for ${k.name}: ${act === "release" ? "released" : "draft saved"}`);
      const par = parentOf(k); if (act === "release" && par) send(par, `${SCHOOL}: ${first(k.name)}'s term report is ready. Open it in Documents.`, "Report card");
      banner({ app: "ScholarHelm JA", title: act === "release" ? "Released" : "Draft saved", body: act === "release" ? "The family is told it is ready." : "Families can't see it yet." });
      return refreshTool();
    }
    if (f.id === "v22-msg") {
      const parent = S.role === "parent", k = findStudent(v.kid), subject = String(v.subject || "").trim(), body = String(v.body || "").trim();
      if (!k) return formError("v22-msg-error", parent ? "Choose your child." : "Choose the pupil.");
      if (!subject) return formError("v22-msg-error", "Type a subject.");
      if (!body) return formError("v22-msg-error", "Type your message.");
      if (typeof v21MsgOpen === "function" && !v21MsgOpen() && S.role !== "admin") return formError("v22-msg-error", "Messaging is closed right now. You can send messages in the school's messaging hours.");
      const me = (whoAmI() || {}).name || (parent ? "Parent" : "Teacher"), par = parentOf(k);
      const c = { id: "cv" + Date.now(), parentId: parent ? S.auth.parent : par && par.id, kid: k.id, staff: parent ? (v.to || "School office") : S.auth.teacher, subject, msgs: [{ from: parent ? "parent" : "staff", by: me, body, at: Date.now() }], unreadStaff: parent, unreadParent: !parent };
      v22Convos().push(c); v22SaveConvos(); S.v22MsgDraft = null; audit(`Message started: ${subject} (about ${k.name})`);
      if (parent) v22AutoReply(c);
      S.v22Conv = c.id; return render();
    }
    if (f.id === "v22-reply") {
      const c = v22Convos().find((x) => x.id === f.dataset.id), body = String(v.body || "").trim(); if (!c || !body) return;
      const parent = S.role === "parent"; c.msgs.push({ from: parent ? "parent" : "staff", by: (whoAmI() || {}).name || "", body, at: Date.now() });
      if (parent) c.unreadStaff = true; else c.unreadParent = true;
      v22SaveConvos(); if (parent) v22AutoReply(c); return rerenderKeepScroll();
    }
    if (f.id === "v22-pnote") {
      const k = prKid(v.kid), p = prMeParent(); if (!k || !p) return formError("v22-pnote-error", "Choose your child.");
      if (!v.from) return formError("v22-pnote-error", "Choose the first day away.");
      if (v.to && v.to < v.from) return formError("v22-pnote-error", "The last day can't be before the first day.");
      prNotes().unshift({ id: "pn" + Date.now(), kid: k.id, from: v.from, to: v.to || v.from, why: v.why, text: String(v.text || "").trim(), by: p.name, parentId: p.id, at: Date.now(), status: "waiting" }); prSaveNotes();
      const t = prTeacherOf(k); audit(`Absence note sent for ${k.name}: ${v.why}`);
      banner({ app: "ScholarHelm JA", title: "Note sent", body: `${t ? t.name : "The class teacher"} will review it. You'll see when it's approved.` });
      return rerenderKeepScroll();
    }
    if (f.id === "v22-pinvite") {
      const fn = String(v.fn || "").trim(), ln = String(v.ln || "").trim(), email = String(v.email || "").trim().toLowerCase(), k = prKid(v.kid);
      if (!fn || !ln) return formError("v22-pinvite-error", "Type the parent's first and last name.");
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) return formError("v22-pinvite-error", "Type an email address like name@example.com.");
      if (!k) return formError("v22-pinvite-error", "Choose the child.");
      S.v21LastCode = v21AddCode({ role: "parent", email, name: `${fn} ${ln}`, kid: k.id, prim: true });
      audit(`Set-up code made for ${fn} ${ln} (parent of ${k.name})`); return rerenderKeepScroll();
    }
  }, true);
  function v22AutoReply(c) {
    setTimeout(() => {
      const office = c.staff === "School office";
      c.msgs.push({ from: "staff", by: c.staff, body: office ? "Thank you. We got your message and the office will get back to you today." : "Thank you. I've read your message and will reply properly after class.", at: Date.now() });
      c.unreadParent = true; v22SaveConvos();
      if (S.role === "parent" && S.tab === "v22conv" && S.v22Conv === c.id) rerenderKeepScroll(); else if (S.role === "parent") banner({ app: "ScholarHelm JA", title: c.staff, body: `Replied about ${c.subject}.` });
    }, 2400);
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-v22]"); if (!el) return;
    const d = el.dataset.v22; if (!/^(slip|sba|rc|nt|msg|pa|pr)-/.test(d)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (d === "sba-new") { S.v22SbaDraft = null; return openTool("v22sba"); }
    if (d === "sba-add") { const f = $("#v22-sba"); if (f) v22SbaFromForm(f); const s = v22SbaDraft().stages; if (s.length < V22_SBA_MAX) s.push({ title: "", due: s.length ? addDays(s[s.length - 1].due, 14) : todayISO() }); return refreshTool(); }
    if (d.startsWith("sba-del:")) { const f = $("#v22-sba"); if (f) v22SbaFromForm(f); v22SbaDraft().stages.splice(Number(d.slice(8)), 1); return refreshTool(); }
    if (d.startsWith("sba-stage:")) return openTool("v22stage", d.slice(10));
    if (d.startsWith("slip-open:")) { S.v22SlipOpen = d.slice(10); return refreshTool(); }
    if (d === "slip-back") { S.v22SlipOpen = null; return refreshTool(); }
    if (d.startsWith("slip-remind:")) {
      const s = S.docs.find((x) => x.id === d.slice(12)); if (!s || s.reminded) return;
      const wait = v22SlipKids(s).filter((k) => !s.signed[k.id]), ps = [...new Set(wait.map((k) => parentOf(k)).filter(Boolean))];
      ps.forEach((p) => send(p, `${SCHOOL}: a reminder to answer the permission slip for ${s.title} by ${fmtDate(s.due, true)}.`, "Permission slip"));
      s.reminded = Date.now(); audit(`Reminder sent for the slip "${s.title}"`);
      banner({ app: "ScholarHelm JA", title: "Reminder sent", body: `Sent to the families of ${plural(wait.length, "child")}.`.replace("childs", "children") }); return refreshTool();
    }
    if (d === "msg-new") { S.v22Conv = "new"; S.v22MsgDraft = null; return go("v22conv"); }
    if (d.startsWith("msg-open:")) { S.v22Conv = d.slice(9); return go("v22conv"); }
    if (d.startsWith("pr-ok:") || d.startsWith("pr-no:")) {
      const n = prNotes().find((x) => x.id === d.slice(6)); if (!n) return; const ok = d.startsWith("pr-ok:"), k = prKid(n.kid), t = prMeTeacher();
      n.status = ok ? "approved" : "refused"; n.decidedBy = t ? t.name : "Class teacher"; n.decidedAt = Date.now();
      PR.notes.push(v22PrDecision(n)); prSaveNotes();
      audit(`Absence note for ${k.name} ${ok ? "approved" : "not approved"}`); banner({ app: "ScholarHelm JA", title: ok ? "Note approved" : "Note not approved", body: `${first(k.name)}'s parent has been told.` });
      return rerenderKeepScroll();
    }
  }, true);
  // The child picked on a new message changes who it can go to.
  document.addEventListener("change", (e) => { const t = e.target; if (t && t.dataset && t.dataset.v22Kid) { S.v22MsgDraft = { kid: t.value }; const f = t.form, keep = f ? { subject: f.subject.value, body: f.body.value } : null; render(); const g = $("#v22-msg"); if (g && keep) { g.subject.value = keep.subject; g.body.value = keep.body; } } });
  document.addEventListener("input", (e) => { const t = e.target; if (t && t.dataset && t.dataset.v22Pq) { S.v22Pq = t.value; clearTimeout(S.v22PqT); S.v22PqT = setTimeout(() => { const pos = t.selectionStart; render(); const n = $("[data-v22-pq]"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) { /* fine */ } } }, 250); } });
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest('[data-seg="v22pm"] button[data-v]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); S.v22Pm = b.dataset.v; rerenderKeepScroll(); }, true);
  // Admin notices: the "Opened by" line on each notice.
  const v22Render1 = render;
  render = function () { v22Render1(); v22AdminDocsOpened(); };
