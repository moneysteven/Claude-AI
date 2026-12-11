# v10 master prompt, Stage 1 (critical fixes) for the demo file.
# Run from build-polished-demo.py with exec(), so it shares `html`, rep(), fail() and log.
# Each block names the v10 item it fixes.

def _cut(item, start, end, new, keep_end=True):
    """Replace html[start .. end) (end marker kept) with `new`; both markers must be unique."""
    global html
    a = html.find(start)
    if a < 0 or html.find(start, a + 1) >= 0:
        fail(f"[{item}] start marker not unique: {start[:70]!r}")
    b = html.find(end, a)
    if b < 0:
        fail(f"[{item}] end marker not found: {end[:70]!r}")
    if not keep_end:
        b += len(end)
    html = html[:a] + new + html[b:]
    log.append(f"{item}: cut {b - a} chars")


# ---------------------------------------------------------------------------------------------
# A7. Real schools carry no invented people. The real directory keeps name, parish, type and
# place only; Ministry phone numbers and emails come off the Westmoreland schools. Demo people,
# buses and drivers belong only to invented schools: Demo High School, Demo Primary School and
# Demo Westmoreland High (new, in Westmoreland, with an invented pin on the road into
# Savanna-la-Mar, not on any real school).
rep("v10 A7 no Ministry contacts on real schools",
    '    id: `WML-${i + 1}`, num: i + 1, parish: "WML", type: "high", name, short, category, address, phone, email, town,',
    '    id: `WML-${i + 1}`, num: i + 1, parish: "WML", type: "high", name, short, category, address: "", phone: "", email: "", town, // v10 A7: directory only',
)
_cut("v10 A7 Westmoreland demo bus moves to Demo Westmoreland High",
     '  [\n    ["WML-1", "Bus 3", "PH 4410"',
     "  // Every other parish with its streets loaded",
     '''  // v10 A7: one demo route, for the invented Demo Westmoreland High. The route follows real
  // roads from Negril through Sheffield and Little London; the school's pin is invented, on
  // that road about 1.5 km before Savanna-la-Mar, and the route ends there (R7: within 300 m).
  (() => {
    const full = ROAD_ROUTES.wbus5, back = (k) => { let m = 0; for (let j = full.length - 1; j > k; j--) m += dist({ lat: full[j][0], lng: full[j][1] }, { lat: full[j - 1][0], lng: full[j - 1][1] }); return m; };
    let k = full.length - 1; while (k > 0 && back(k) < 1500) k--;
    const route = full.slice(0, k + 1), end = route[route.length - 1];
    SCHOOLS.push({ id: "DWH", num: 990, parish: "WML", type: "high", name: "Demo Westmoreland High", short: "Demo Westmoreland", category: "Secondary High (demo)", demo: true,
      address: "Savanna-la-Mar, Westmoreland (demo)", phone: "876-555-0300", email: "office@demowestmoreland.example", town: "Savanna-la-Mar", lat: end[0], lng: end[1], exact: true });
    const stops = ["Negril", "Sheffield", "Little London"].map((t, j) => ({ id: "s" + (j + 1), name: t, lat: WTOWN[t][0], lng: WTOWN[t][1] }));
    buses.push({ id: "wbus5", schoolId: "DWH", number: "Bus 9", plate: "PH 9025", description: "White Toyota Coaster", driver: "Mr. Francis", driverPhone: "876-555-0314",
      name: "Negril – Demo Westmoreland", short: "Negril route", demoRoute: true, route, stops, water: [], parks: [] });
  })();
''')
_cut("v10 A7 no demo buses at real schools in other parishes",
     "  // Every other parish with its streets loaded",
     "  const rows = [",
     '''  // v10 A7: the demo buses, drivers and families that sat on real schools in other parishes are gone.
  const schoolNamed = (n) => SCHOOLS.find((x) => x.name === n) || SCHOOLS.find((x) => x.oldName === n);
''')
# A6 and the sibling story: Jaden is Shanique's younger brother, at Demo High, on the same guardian (one phone, one parent record).
rep("v10 A6 Jaden on Marcia's one record",
    '    ["Jaden Brown","c10a","Andrew Brown","876-555-0102","WhatsApp",false,"bus1","s2"],\n  ];',
    '    ["Jaden Brown","c10a","Andrew Brown","876-555-0102","WhatsApp",false,"bus1","s2"],\n    ["Jaden Williams","dhs:7A","Marcia Williams","876-555-0101","SMS",false,"bus2","s1"],\n  ];')
_cut("v10 A7 demo families only at Demo Westmoreland High",
     '    [\n      ["WML-1", "wbus1", "s2", "Paulette Gayle"',
     "    ].forEach(([schoolId, busId, stopId, pName, phone, kids], i) => {",
     '''    [
      // v10 A7: invented families at the invented Demo Westmoreland High only.
      ["DWH", "wbus5", "s3", "Michael Forbes", "876-555-0405", [["Daniel Forbes", 11, "B"], ["Danielle Forbes", 9, "A"]]],
      ["DWH", "wbus5", "s1", "Paulette Gayle", "876-555-0401", [["Shanelle Gayle", 10, "B"]]],
      ["DWH", "wbus5", "s2", "Carl Lawrence", "876-555-0402", [["Romario Lawrence", 11, "A"]]],
      ["DWH", null, null, "Beverley Wright", "876-555-0403", [["Toni-Ann Wright", 9, "C"]]],
''')
# A1: every record gets its own id. The old id `w${i}${name[0]}` gave Daniel and Danielle the same one.
rep("v10 A1 unique child ids",
    "registry.push({ id: `w${i}${name[0]}`,",
    "registry.push({ id: `w${i}-${registry.length}`,")
rep("v10 A7 driver hint without removed buses", '["bus1", "wbus5", "jbus1"].map((id) => bus(id))', '["bus1", "wbus5"].map((id) => bus(id))')

# ---------------------------------------------------------------------------------------------
# A2-A4. No hard-coded or shared PINs, no PIN or password hashes on the device. The demo signs in
# with one tap from Demo accounts; typed PIN sign-in says so. The real sign-in is Supabase Auth
# (Stage 2).
rep("v10 A2 admin PIN", 'ADMIN_PIN = "9753";', "ADMIN_PIN = null; // v10 A2: no shared PINs")
rep("v10 A2 gate PIN", '  const GATE_PIN = "1470";', "  const GATE_PIN = null; // v10 A2")
rep("v10 A2 staff and driver PINs", '  const STAFF_PIN = "2468", DRIVER_PIN = "1357"; // demo PINs; real ones are set by each person',
    "  const STAFF_PIN = null, DRIVER_PIN = null; // v10 A2: no shared PINs; real sign-in is Supabase Auth")
rep("v10 A2 Demo High students have no PIN",
    'students.push({ id: "st" + i, no: makeNo(HOME, i + 1), pin: "1234",', 'students.push({ id: "st" + i, no: makeNo(HOME, i + 1), pin: "",')
rep("v10 A2 other students have no PIN", 'no: makeNo(schoolById(schoolId), seq[schoolId]++), pin: "1234",', 'no: makeNo(schoolById(schoolId), seq[schoolId]++), pin: "",')
rep("v10 A3 no PIN hashes on the device",
    '  const pinOk = (sid, pin, def) => { const o = ls.get("sc-pins", {})[String(sid || "").trim().toUpperCase().replace(/\\s/g, "")]; return o ? fnv(pin) === o : pin === def; };',
    "  // v10 A3: nothing about PINs is kept on this device. The demo has no PINs at all.\n  const pinOk = () => false;\n  try { localStorage.removeItem(\"sc-pins\"); localStorage.removeItem(\"sc-pw\"); localStorage.removeItem(\"sc-fails\"); } catch (_) { /* optional */ }")
rep("v10 A3 reset keeps nothing on the device",
    '    const all = ls.get("sc-pins", {}); all[r.sid] = fnv(v.pin); ls.set("sc-pins", all); ls.set("sc-fails", { ...ls.get("sc-fails", {}), [r.sid]: undefined });\n    S.reset = null; closeSheet(); audit(`PIN reset for ${r.sid} (verified by code)`);\n    banner({ app: "ScholarHelm JA", title: "PIN changed", body: "Sign in with your new PIN. We\'ve sent a note to your phone confirming the change." });',
    '    S.reset = null; closeSheet(); audit(`PIN reset for ${r.sid} (verified by code)`);\n    banner({ app: "ScholarHelm JA", title: "Demo: PIN not saved", body: "In the real app the new PIN is saved on the server, never on this phone. This demo signs in with Demo accounts." });')
rep("v10 A4 backup password not kept on the device",
    '    let h = fnv(pw); try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw)); h = b64(b); } catch (_) { /* fnv fallback */ }\n    ls.set("sc-pw", { ...ls.get("sc-pw", {}), [me.key]: h }); closeSheet(); audit("Backup password set"); refreshTool();\n    banner({ app: "ScholarHelm JA", title: "Password saved", body: "Only a scrambled copy is kept, never the password itself." });',
    '    closeSheet(); audit("Backup password checked (demo, not saved)"); refreshTool();\n    banner({ app: "ScholarHelm JA", title: "Demo: password not saved", body: "In the real app your password is kept only by the sign-in service, never on this phone." });')
rep("v10 A4 honest password check wording", 'Checked against passwords known to have leaked.</span>', "Checked against common passwords.</span>")
rep("v10 A4 honest password check wording 2", 'r.msg || "Checked against passwords known to have leaked."', 'r.msg || "Checked against common passwords."')
rep("v10 A4 honest leaked message", '"This password has appeared in data leaks. Choose another."', '"This is a common password. Choose another."')
rep("v10 A4 backup password row", '${ls.get("sc-pw", {})[me ? me.key : ""] ? "Set ✓" : "For signing in with email when you don\'t have your pho',
    '${"For signing in with email when you don\'t have your pho')
rep("v10 A2 typed PIN sign-in explains the demo",
    "    const authFail = (id, msg) => { formError(id, msg); noteFail(lkKey); };",
    '    const authFail = (id, msg) => { formError(id, /PIN/.test(msg) ? "This demo has no PINs. Tap Demo accounts to sign in." : msg); noteFail(lkKey); };')
rep("v10 A2 driver ID is not the plate",
    '      const b = buses.find((x) => x.plate.replace(/\\s/g, "") === (v.sid || "").replace(/\\s/g, "").toUpperCase());',
    '      const b = buses.find((x) => ("DRV-" + x.id).toUpperCase() === (v.sid || "").replace(/\\s/g, "").toUpperCase()); // v10 A2: Driver ID is never the plate')
rep("v10 A2 confirm-it's-you is one tap in the demo",
    '    if (!pinOk(key, pin, adm ? ADMIN_PIN : STAFF_PIN)) { formError("rv-error", "That PIN isn\'t right."); return noteFail(key); }',
    "    // v10 A2: the demo has no PINs; the real app confirms with Face ID, fingerprint or the person's own PIN.")
rep("v10 A2 confirm sheet has no PIN field",
    '<form id="rv-form" class="group" novalidate><input class="big-input pin-input" name="pin" type="password" inputmode="numeric" maxlength="4" placeholder="PIN" autofocus>',
    '<form id="rv-form" class="group" novalidate><p class="footnote" style="margin:0">Demo: tap Open. In the real app you confirm with Face ID, fingerprint or your own PIN.</p>')
rep("v10 A7/S3 activation hint names only demo schools",
    '<div class="hint">Demo: choose St. Andrew, then Demo High School, or Westmoreland, then Manning\'s High.</div>',
    '<div class="hint">Demo: choose St. Andrew, then Demo High School, or Westmoreland, then Demo Westmoreland High.</div>')
rep("v10 S3 old student card hint", '<span class="sub" style="font-size:13px">Demo: St. Andrew → Demo High School, or Westmoreland → Manning\'s High.</span>', "")

# ---------------------------------------------------------------------------------------------
# Addendum (10 Dec): every map shows only the user's own school. No other school pins, for any role.
rep("v10 addendum: no other school pins on any map",
    '${/* Parents and students only see the school they picked; staff see every school. */ (S.role === "parent" || S.role === "student" ? [] : SCHOOLS).filter(',
    '${/* v10 addendum: only the user\'s own school is drawn (the school marker below); never other schools. */ [].filter(')


# ---------------------------------------------------------------------------------------------
# D3. Attendance comes from the register: days present (late counts as present) over school
# days so far this term. The same figure everywhere: Home, report card, Ministry totals.
rep("v10 D3 attendance from the register (attPct, report card, report)",
    'clampN(86 + rnd(k.id + "att") * 14, 80, 100)', 'attPctV10(k)', count=3)
rep("v10 D3 report card shows lates separately (1)",
    '<div><span>Attendance</span><b>${present}%</b></div>',
    '<div><span>Attendance</span><b>${present}%${attLateV10(k) ? ` · ${plural(attLateV10(k), "late")}` : ""}</b></div>')
rep("v10 D3 report card shows lates separately (2)",
    '<div><span>Attendance this term</span><b>${present}%</b></div>',
    '<div><span>Attendance this term</span><b>${present}%${attLateV10(k) ? ` · ${plural(attLateV10(k), "late")}` : ""}</b></div>')
rep("v10 D2 report card names the child's own school",
    '<div class="rc-head"><b>Demo High School</b>', '<div class="rc-head"><b>${esc(schoolById(k.schoolId).name)}</b>')

# D4. Calendar events have real, fixed dates in the 2026–27 school year (weekdays, in term,
# not on public holidays). Term dates are a GUESS until the owner supplies the Ministry calendar.
_cut("v10 D4 fixed calendar dates", '      events: [\n        { id: "ev1"', '      docs: [', '''      events: [ // v10 D4: fixed dates. [Owner to fill in: 2026–27 term dates from the Ministry calendar]
        { id: "ev1", date: "2026-12-14", type: "meeting", title: "PTA meeting", time: "4:00 pm", place: "School hall", who: "all" },
        { id: "ev2", date: "2026-12-16", type: "event", title: "Field trip: Hope Gardens", time: "8:30 am", place: "Leaves from the front gate", who: "class:c11b" },
        { id: "ev7", date: "2026-12-18", type: "holiday", title: "Christmas holiday begins", time: "", place: "School closes at 12:00", who: "all" },
        { id: "ev8", date: "2027-01-04", type: "event", title: "Easter term begins (GUESS)", time: "8:00 am", place: "", who: "all" },
        { id: "ev3", date: "2027-01-11", type: "exam", title: "Grade 11 mock exams begin", time: "8:00 am", place: "Exam room", who: "grade:11" },
        { id: "ev5", date: "2027-01-15", type: "deadline", title: "CSEC exam fees due", time: "", place: "Bursary", who: "grade:11" },
        { id: "ev4", date: "2027-02-12", type: "event", title: "Sports Day", time: "9:00 am", place: "School field", who: "all" },
        { id: "ev6", date: "2027-03-15", type: "exam", title: "End-of-term exams begin", time: "8:00 am", place: "", who: "all" },
      ],
''')
rep("v10 D4 field trip slip due before the trip",
    'who: "class:c11b", due: weekday(addDays(t, 3)), fee: 1500,', 'who: "class:c11b", due: "2026-12-15", fee: 1500,')
rep("v10 D4 warn the admin about holidays, weekends and holiday weeks",
    'if (!v.date) return formError("ev-error", "Choose the date.");',
    'if (!v.date) return formError("ev-error", "Choose the date."); { const pb = v.type !== "holiday" && v10DateProblem(v.date); if (pb && S.v10EvWarned !== v.date) { S.v10EvWarned = v.date; return formError("ev-error", `${pb} Tap the button again to keep this date.`); } S.v10EvWarned = null; }')

# D6. Marks are 0–100 (already checked on entry). A new mark is a draft until the teacher
# releases it; families see only released marks; every release is logged.
rep("v10 D6 families see released marks only",
    'set = S.marks[`${k.id}|${sub}`]; // a mark the subject teacher entered wins',
    'set = v10VisibleMark(k, sub); // a mark the subject teacher entered (and, for families, released) wins')
rep("v10 D6 typed mark is a draft",
    '''      S.marks[`${sid}|${sub}`] = { score: v, by: meTeacher()[1], at: new Date() };
      if (!was || was.score !== v) notifyGrade(findStudent(sid), sub, v); // only a real change reaches the parent''',
    '''      v10Draft(sid, sub, v, meTeacher()[1]); // families are told when the teacher releases it''')
rep("v10 D6 typed mark banner",
    'body: `${sub} mark saved. The student and their parents see it now.` });',
    'body: `${sub} mark saved as a draft. Families see it after you tap Release.` });')
rep("v10 D6 imported marks are drafts",
    'ok.forEach((r) => { S.marks[`${r.st.id}|${sub}`] = { score: r.mark, by: name, at: new Date() }; notifyGrade(r.st, sub, r.mark); });',
    'ok.forEach((r) => v10Draft(r.st.id, sub, r.mark, name));')
rep("v10 D6 imported marks banner",
    'body: `${sub} marks saved. Students and parents see them now.` });',
    'body: `${sub} marks saved as drafts. Families see them after you tap Release.` });')
rep("v10 D6 gradebook row shows drafts",
    '${m.by ? `Entered by ${esc(m.by)}` : "Term 1 mark"}',
    '${m.by ? `Entered by ${esc(m.by)}${v10Pending(x.id, sub) ? " · not released yet" : ""}` : "Term 1 mark"}')
rep("v10 D6 gradebook release card",
    '<p class="footnote">Type a mark out of 100. The grade (A+ to F−) updates as you type, and students and parents see it in their Grades straight away.</p>',
    '${v10ReleaseCard(studs, sub)}<p class="footnote">Type a mark out of 100. The grade (A+ to F−) updates as you type. Students and parents see new marks only after you tap Release.</p>')
rep("v10 D1 gradebook and class report list only the classes this teacher teaches the subject to",
    'const [sub, name] = meTeacher(), cls = activeClasses(), cid',
    'const [sub, name] = meTeacher(), cls = v10MyClasses(sub, name), cid', count=2)

# F1. Fees and balance come back as a tool (no "auxiliary" wording; the owner asked for that to go).
rep("v10 F1 parent tool row",
    ': S.role === "parent" ? [["pickup", I.people, "Early pickup",',
    ': S.role === "parent" ? [["fees", I.doc, "Fees and balance", "What you owe, and your receipts", "var(--green)"], ["pickup", I.people, "Early pickup",')
rep("v10 F1 admin tool row",
    'const rows = S.role === "admin" ? [["staffatt",',
    'const rows = S.role === "admin" ? [["fees", I.doc, "Fees", "Record payments, see balances", "var(--green)"], ["staffatt",')

# Owner comment (11 December 2026): tool panels open with one plain line, not an icon, a repeated title and a paragraph.
rep("owner tool intro",
    'const toolIntro = (icon, title, text, btn) => `<div class="tool-intro">',
    'const toolIntro = (icon, title, text, btn) => toolIntroV2(icon, title, text, btn), toolIntroOld = (icon, title, text, btn) => `<div class="tool-intro">')

# Owner comments (11 December 2026): remove Lunch everywhere. The lunch-collection feature, its
# alerts to parents, its stat and its rows go. The lunch BREAK on the timetable stays (it is part
# of the school day), as do incident times like "Lunch". PATH stays as an attendance programme.
_cut("owner lunch: teacher home section", '        <section class="group">\n          <div class="group-head" id="lunch-anchor">',
     'Here you can tap instead.</p>\n        </section>\n', '', keep_end=False)
drop_line("owner lunch: teaching tools row", '<button class="row tap" data-scroll="#lunch-anchor">')
drop_line("owner lunch: today at a glance stat", '<span class="stat-label">${I.fork}Lunch</span>')
drop_line("owner lunch: student profile row", '<div class="row"><span class="k">Lunch</span>${lunchPill}</div>')
drop_line("owner lunch: parent child card line", '${k.path ? `<div class="kid-line"><span class="k">Lunch</span>')
rep("owner lunch: students page text", 'Their attendance, lunch, bus, SBAs and parent messages are all linked to it.', 'Their attendance, bus, SBAs and parent messages are all linked to it.')
rep("owner lunch: other schools hint", "hasn't switched on attendance, lunch, buses or SBAs", "hasn't switched on attendance, buses or SBAs")
rep("owner lunch: add-student switch", '<span style="width:auto">School lunch programme (PATH)</span>', '<span style="width:auto">PATH programme</span>')
rep("owner lunch: edit-student switch", '<span style="width:auto">PATH (free lunch)</span>', '<span style="width:auto">PATH programme</span>')
rep("owner lunch: summer pause text", "Buses, registers and lunch switch back on in September", "Buses and registers switch back on in September")
