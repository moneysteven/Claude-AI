  // ======== Round 6 (owner, 10 December 2026): primary schools ========
  // A primary school (grades 1 to 6) looks different: children that young have no
  // phone, so there is no student sign-in. Only three versions exist:
  //   - Parent ("pparent"): a warm, simple home for each child, progress (grades,
  //     the teacher's comments, attendance, the progress reports the teacher sent),
  //     messages with the class teacher, and the school's contact details.
  //   - Class teacher ("pteacher"): the class list, the register, marks and comments,
  //     and one prominent "Send progress to parents" button.
  //   - School admin ("padmin"): an overview of every class and child, and "Class names",
  //     where the school names its classes its own way (1 Blue, 1 Yellow, 1 Red...).
  // Everything here is invented demo data for "Demo Primary School" (PRIM_SCHOOL, St. Andrew).
  // The records live in memory like the rest of the demo; only the class names (a school
  // setting, nothing personal) are kept on this device, so a rename survives a reload.
  const PR_SUBJECTS = ["Language Arts", "Mathematics", "Science", "Social Studies", "Reading"];
  const PR_BANDS = [[85, "A", "Excellent", "g"], [70, "B", "Good", "b"], [55, "C", "Satisfactory", "o"], [0, "D", "Needs support", "r"]];
  const PR_KEY = "sc-prim-classes";
  const PR_BASE = { pparent: "parent", pteacher: "teacher", padmin: "admin" };
  const PR_IC = {
    phone: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    mail: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>',
    send: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 3 10 14"/><path d="m21 3-7 18-4-7-7-4z"/></svg>',
    star: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
    plus: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  };

  // ---------- Invented data ----------
  function prRand(seed) { let s = seed; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }
  const PR_COMMENTS = {
    "Language Arts": ["{n} writes neat, lively sentences and uses new words well.", "{n} is building good sentences. Keep practising capital letters and full stops.", "{n} needs help putting ideas into sentences. Short daily writing at home will help."],
    Mathematics: ["{n} works quickly and explains how they got the answer.", "{n} knows the number facts well. Word problems need a little more practice.", "{n} finds number work hard. Counting games at home will build confidence."],
    Science: ["{n} asks great questions and loves our experiments.", "{n} takes part well and is learning to record what they see.", "{n} needs reminders to stay on task during practical work."],
    "Social Studies": ["{n} knows a lot about Jamaica's parishes and shares it with the class.", "{n} is learning about our community and does well in group work.", "{n} needs to read over the notes at home to remember the key facts."],
    Reading: ["{n} reads fluently and with expression, and enjoys chapter books.", "{n} reads at the expected level. Ten minutes of reading aloud each night will help.", "{n} is still sounding out many words. Please read together every evening."],
  };
  const PR_OVERALL = ["{n} is a joy to teach: kind, curious and always ready to help others. Excellent work this term.", "{n} has settled well and is making steady progress. With a little more focus in class {p} will do even better.", "{n} is trying hard. {P} needs extra support with reading and number work, and we will work on this together."];
  const PR_FIRST_G = ["Shanice", "Tianna", "Brianna", "Zoe-Ann", "Kayla", "Ashanti", "Jada", "Khalia", "Rihanna", "Abigail", "Gabrielle", "Monique", "Alicia", "Jodi-Ann", "Chantelle", "Danielle", "Sasha", "Leah"];
  const PR_FIRST_B = ["Kemar", "Javari", "Daniel", "Jaden", "Romaine", "Tyrese", "Rushane", "Akeem", "Joshua", "Dwayne", "Malik", "Shamar", "Nathan", "Jordan", "Ackeem", "Rajay", "Kevaughn", "Isaiah"];
  const PR_LAST = ["Bennett", "Watson", "Rowe", "Edwards", "McKenzie", "Smith", "Allen", "Campbell", "Gayle", "Douglas", "Hylton", "Stewart", "Wright", "Johnson", "Mitchell", "Richards", "Barrett", "Graham", "Simpson", "Lawrence", "Morgan", "Reid", "Walker", "Dixon", "Shaw", "Bryan", "Hall", "Daley"];
  function prPhonePool() { // invented 876-555-01xx numbers that nothing else in the demo uses
    const used = new Set(["00", "01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "50", "60", "61", "70", "87", "88", "90", "91"]), out = [];
    for (let i = 13; i < 100; i++) { const t = String(i).padStart(2, "0"); if (!used.has(t)) out.push("876-555-01" + t); }
    return out;
  }
  function prFresh() {
    const rnd = prRand(20261210), pick = (a) => a[Math.floor(rnd() * a.length)], pool = prPhonePool();
    const T = { "1-Blue": "Miss Andrea Lindo", "1-Yellow": "Mrs. Joy Bailey", "1-Red": "Mr. Kevin Palmer", "2-Blue": "Mrs. Simone Reid", "2-Yellow": "Miss Tamika Gordon", "3-Blue": "Mrs. Sharon Whyte", "3-Yellow": "Mr. Damion Ellis", "3-Red": "Miss Kerry-Ann Gooden",
      "4-Blue": "Mrs. Paula Thompson", "4-Yellow": "Mr. Ricardo Lewis", "5-Blue": "Mrs. Yvonne Francis", "5-Yellow": "Mr. Orville Dunn", "6-Blue": "Mrs. Claudia Spence", "6-Yellow": "Mr. Garfield Morrison" };
    const classes = [], teachers = [], kids = [], parents = [];
    Object.entries(T).forEach(([key, tname], i) => {
      const [g, col] = key.split("-"), id = `p${g}${col[0].toLowerCase()}`, tid = "pt" + (i + 1);
      classes.push({ id, grade: Number(g), name: `${g} ${col}`, teacherId: tid });
      teachers.push({ id: tid, name: tname, staffId: `DPS-${g}${col[0]}`, email: `${tname.replace(/^(Mr|Mrs|Ms|Miss)\.?\s+/, "").toLowerCase().replace(/[^a-z]+/g, ".")}@demoprimary.example` });
    });
    const addParent = (name, phone, email) => { const p = { id: "pp" + (parents.length + 1), name, phone: phone || pool.shift() || "876-555-0199", email: email || `${name.replace(/^(Mr|Mrs|Ms|Miss)\.?\s+/, "").toLowerCase().replace(/[^a-z]+/g, ".")}@example.com` }; parents.push(p); return p; };
    const addKid = (name, classId, parentIds, base) => { const k = { id: "pk" + (kids.length + 1), name, classId, parentIds, base: base == null ? 58 + Math.round(rnd() * 36) : base }; kids.push(k); return k; };
    // The demo family: Mrs. Keisha Powell, with Amani (Grade 3 Blue) and Jaheim (Grade 1 Yellow).
    const kp = addParent("Mrs. Keisha Powell", "876-555-0170", "keisha.powell@example.com"), dp = addParent("Mr. Andre Powell", "876-555-0171", "andre.powell@example.com");
    const amani = addKid("Amani Powell", "p3b", [kp.id, dp.id], 86), jaheim = addKid("Jaheim Powell", "p1y", [kp.id, dp.id], 74);
    // The rest of Grade 3 Blue (the demo teacher's class), then every other class.
    [["Shanice Bennett", 91], ["Kemar Watson", 52], ["Tianna Rowe", 78], ["Daniel Edwards", 69], ["Zoe-Ann McKenzie", 88], ["Javari Smith", 61], ["Brianna Allen", 74]].forEach(([n, b]) => {
      const last = n.split(" ").pop(), p = addParent(`${rnd() < 0.6 ? "Mrs." : "Mr."} ${pick(rnd() < 0.5 ? ["Sophia", "Natalie", "Camille", "Tracy-Ann", "Marsha", "Kerry", "Shauna"] : ["Wayne", "Craig", "Patrick", "Delroy", "Andrew"])} ${last}`);
      addKid(n, "p3b", [p.id], b);
    });
    classes.forEach((c) => {
      const want = c.id === "p3b" ? 0 : 5 + Math.floor(rnd() * 3) - (c.id === "p1y" ? 1 : 0);
      for (let i = 0; i < want; i++) {
        const boy = rnd() < 0.5, last = pick(PR_LAST), name = `${pick(boy ? PR_FIRST_B : PR_FIRST_G)} ${last}`;
        if (kids.some((k) => k.name === name)) { i--; continue; }
        const p = addParent(`${rnd() < 0.65 ? "Mrs." : "Mr."} ${pick(rnd() < 0.65 ? ["Sophia", "Natalie", "Camille", "Tracy-Ann", "Marsha", "Kerry", "Shauna", "Andrea", "Nicole", "Petal"] : ["Wayne", "Craig", "Patrick", "Delroy", "Andrew", "Mark", "Clive"])} ${last}`);
        addKid(name, c.id, [p.id]);
      }
    });
    const st = { seq: 100, classes, teachers, kids, parents, marks: {}, comments: {}, overall: {}, att: {}, today: {}, reports: [], notes: [], msgs: [], sends: [], regSaved: {},
      admin: { id: "pa1", name: "Mrs. Hyacinth Barrett", title: "Principal", adminId: "ADM-DPS-01", phone: "876-555-0161", email: "principal@demoprimary.example" } };
    const he = (k) => /^(Kemar|Javari|Daniel|Jaden|Romaine|Tyrese|Rushane|Akeem|Joshua|Dwayne|Malik|Shamar|Nathan|Jordan|Ackeem|Rajay|Kevaughn|Isaiah|Jaheim)\b/.test(k.name);
    kids.forEach((k) => {
      st.marks[k.id] = {}; st.comments[k.id] = {};
      PR_SUBJECTS.forEach((s) => { const m = Math.max(35, Math.min(98, Math.round(k.base + (rnd() - 0.5) * 18))); st.marks[k.id][s] = m; st.comments[k.id][s] = PR_COMMENTS[s][m >= 80 ? 0 : m >= 60 ? 1 : 2].replace("{n}", k.name.split(" ")[0]); });
      const band = k.base >= 80 ? 0 : k.base >= 62 ? 1 : 2;
      st.overall[k.id] = { text: PR_OVERALL[band].replace("{n}", k.name.split(" ")[0]).replace("{p}", he(k) ? "he" : "she").replace("{P}", he(k) ? "He" : "She"), at: addDays(todayISO(), -2) };
      const low = k.name === "Kemar Watson" || rnd() < 0.06, absent = low ? 9 + Math.floor(rnd() * 4) : Math.floor(Math.pow(rnd(), 3) * 5), late = Math.floor(rnd() * 3);
      st.att[k.id] = { days: 57, absent, late };
      const r = rnd(), tst = k.id === amani.id ? "present" : k.id === jaheim.id ? "late" : r < 0.06 || (low && r < 0.4) ? "absent" : r < 0.12 ? "late" : "present";
      st.today[k.id] = { st: tst, at: tst === "late" ? "8:20 am" : tst === "present" ? `7:${String(40 + Math.floor(rnd() * 19)).padStart(2, "0")} am` : "" };
    });
    // Every family already has the mid-term report from 30 October (sent by the class teacher).
    const mid = new Date(addDays(todayISO(), -41) + "T15:10:00-05:00").getTime();
    kids.forEach((k) => {
      const c = classes.find((x) => x.id === k.classId), t = teachers.find((x) => x.id === c.teacherId);
      st.reports.push({ id: "r" + (++st.seq), kidId: k.id, classLabel: `Grade ${c.name}`, teacher: t.name, at: mid, title: "Mid-term progress report",
        att: { pct: Math.round(((32 - Math.min(4, st.att[k.id].absent)) / 32) * 100), days: 32, absent: Math.min(4, st.att[k.id].absent), late: Math.min(1, st.att[k.id].late) },
        subjects: PR_SUBJECTS.map((s) => ({ sub: s, mark: Math.max(35, st.marks[k.id][s] - 3), comment: st.comments[k.id][s] })), comment: st.overall[k.id].text, note: "Thank you for a lovely start to the school year. Please keep reading with your child every evening.", readBy: Object.fromEntries(k.parentIds.map((id) => [id, 1])) });
    });
    // A short conversation the demo parent already had with Amani's teacher, and one with the office.
    const tw = teachers.find((x) => x.name === "Mrs. Sharon Whyte"), day = (n, h) => new Date(addDays(todayISO(), n) + `T${h}:00-05:00`).getTime();
    st.msgs.push({ tid: `${kp.id}|${tw.id}`, from: "staff", by: tw.name, body: "Good afternoon, Mrs. Powell. Amani read her story aloud to the class today and did very well.", at: day(-2, "14:35") },
      { tid: `${kp.id}|${tw.id}`, from: "parent", by: kp.name, body: "Thank you, Miss. She practised at home all week.", at: day(-2, "16:02") },
      { tid: `${kp.id}|office`, from: "staff", by: "School office", body: "Reminder: Sports Day is next Friday. Children wear their house T-shirt and bring a water bottle.", at: day(-1, "09:10") });
    const kw = parents.find((p) => /Watson$/.test(p.name));
    if (kw) st.msgs.push({ tid: `${kw.id}|office`, from: "parent", by: kw.name, body: "Good morning. Kemar has a doctor's appointment on Monday, so he will come in after lunch.", at: day(-1, "07:31") });
    st.notices = [[addDays(todayISO(), 6), "Christmas concert", "10:00 am in the school hall. Parents and guardians are welcome."], [addDays(todayISO(), 8), "Sports Day", "Children wear their house T-shirt. Term ends at noon."], [addDays(todayISO(), 25), "Term 2 begins", "School opens at 8:00 am."]];
    return st;
  }
  let PR = prFresh();
  function prLoadNames() {
    let saved = null; try { saved = JSON.parse(localStorage.getItem(PR_KEY) || "null"); } catch (_) { saved = null; }
    if (!Array.isArray(saved)) return;
    const seeded = PR.classes, list = saved.filter((c) => c && typeof c.id === "string" && c.grade >= 1 && c.grade <= 6 && typeof c.name === "string" && c.name.trim())
      .map((c) => ({ id: c.id, grade: Number(c.grade), name: String(c.name).slice(0, 30), teacherId: PR.teachers.some((t) => t.id === c.teacherId) ? c.teacherId : null }));
    seeded.forEach((c) => { if (!list.some((x) => x.id === c.id) && PR.kids.some((k) => k.classId === c.id)) list.push(c); }); // a class with children never disappears
    PR.classes = list;
  }
  const prSaveNames = () => { try { localStorage.setItem(PR_KEY, JSON.stringify(PR.classes.map(({ id, grade, name, teacherId }) => ({ id, grade, name, teacherId })))); } catch (_) { /* optional */ } };
  prLoadNames();

  // ---------- Helpers ----------
  function isPrimRole(r) { r = r === undefined ? S.role : r; return !!(r && ROLES[r] && ROLES[r].primary); }
  const prCls = (id) => PR.classes.find((c) => c.id === id);
  const prClassesSorted = () => PR.classes.slice().sort((a, b) => a.grade - b.grade || a.name.localeCompare(b.name, "en", { numeric: true }));
  const prLabel = (c) => !c ? "No class" : new RegExp("^" + c.grade + "\\b").test(c.name.trim()) ? `Grade ${c.name.trim()}` : `Grade ${c.grade} · ${c.name.trim()}`;
  const prKidLabel = (k) => prLabel(prCls(k.classId));
  const prTeacher = (id) => PR.teachers.find((t) => t.id === id);
  const prTeacherOf = (k) => { const c = prCls(k.classId); return c && prTeacher(c.teacherId); };
  const prKid = (id) => PR.kids.find((k) => k.id === id);
  const prParent = (id) => PR.parents.find((p) => p.id === id);
  const prKidsIn = (cid) => PR.kids.filter((k) => k.classId === cid).sort((a, b) => a.name.localeCompare(b.name));
  const prPl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const prFams = (kids) => new Set(kids.map((k) => k.parentIds.slice().sort().join("+"))).size; // a household is the set of a child's parents
  const prFirst = (n) => first(n.replace(/^(Mr|Mrs|Ms|Miss|Dr)\.?\s+/, ""));
  const prShortT = (n) => n.replace(/^(Mr|Mrs|Ms|Miss)\.?\s+(\S+)\s+/, "$1 ").replace(/^(Mr|Mrs|Ms)\s/, "$1. "); // "Mrs. Sharon Whyte" -> "Mrs. Whyte"
  const prBand = (m) => PR_BANDS.find((b) => m >= b[0]);
  const prAvg = (k) => Math.round(PR_SUBJECTS.reduce((a, s) => a + PR.marks[k.id][s], 0) / PR_SUBJECTS.length);
  const prAvgOf = (kids) => kids.length ? Math.round(kids.reduce((a, k) => a + prAvg(k), 0) / kids.length) : 0;
  function prAtt(k) {
    const a = PR.att[k.id], t = PR.today[k.id] || {}, days = a.days + (t.st ? 1 : 0), absent = a.absent + (t.st === "absent" ? 1 : 0), late = a.late + (t.st === "late" ? 1 : 0);
    return { days, absent, late, present: days - absent, pct: Math.round(((days - absent) / days) * 100) };
  }
  const prGradePill = (m, word) => { const b = prBand(m); return `<span class="pill ${b[3]} pr-grade">${b[1]}${word ? " · " + b[2] : ""}</span>`; };
  const prAv = (n, cls = "") => `<span class="avatar ${cls}" style="--av:${avColor(n)}">${esc(initials(n))}</span>`;
  const prWhen = (ms) => { const d = new Date(ms), iso = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); return iso === todayISO() ? `Today, ${fmtTime(d)}` : iso === addDays(todayISO(), -1) ? `Yesterday, ${fmtTime(d)}` : fmtDate(iso, true); };
  function prNeeds(k) {
    const a = prAtt(k), avg = prAvg(k), out = [];
    if (a.pct < 90) out.push([`Attendance ${a.pct}%`, "o"]);
    if (avg < 60) out.push([`Average ${prBand(avg)[1]} · ${avg}%`, "r"]);
    else { const low = PR_SUBJECTS.filter((s) => PR.marks[k.id][s] < 50); if (low.length) out.push([`Low in ${low.join(", ")}`, "r"]); }
    return out;
  }
  const prTodayPill = (k) => { const t = PR.today[k.id] || {}; return t.st === "present" ? `<span class="pill g">Present</span>` : t.st === "late" ? `<span class="pill o">Late</span>` : t.st === "absent" ? `<span class="pill r">Absent</span>` : `<span class="pill">Not taken</span>`; };
  const prAttBar = (pct) => `<span class="pr-bar" role="img" aria-label="${pct}%"><i style="width:${Math.max(2, Math.min(100, pct))}%"></i></span>`;
  // Who is signed in.
  const prMeParent = () => prParent(S.auth.pparent);
  const prMeTeacher = () => prTeacher(S.auth.pteacher);
  const prMyClass = () => { const t = prMeTeacher(); return t && prClassesSorted().find((c) => c.teacherId === t.id); };
  const prParentKids = (p) => p ? PR.kids.filter((k) => k.parentIds.includes(p.id)) : [];
  const prNotesFor = (p) => PR.notes.filter((n) => n.parentId === p.id);
  function prWho() {
    if (S.role === "pparent") { const p = prMeParent(); return p && { name: p.name, sub: `Parent of ${prParentKids(p).map((k) => first(k.name)).join(" & ")} · ${PRIM_SCHOOL.name}` }; }
    if (S.role === "pteacher") { const t = prMeTeacher(), c = prMyClass(); return t && { name: t.name, sub: `Class teacher${c ? " of " + prLabel(c) : ""} · ${PRIM_SCHOOL.name}` }; }
    if (S.role === "padmin") return { name: PR.admin.name, sub: `${PR.admin.title} · ${PRIM_SCHOOL.name}` };
    return null;
  }

  // ---------- The three versions ----------
  ROLES.pparent = { name: "Parent", primary: true, icon: I.people, blurb: "Primary school parent", tabs: [["p_home", "Home", I.home], ["p_progress", "Progress", I.sba], ["p_msgs", "Messages", I.texts], ["p_school", "School", I.cap]] };
  ROLES.pteacher = { name: "Teacher", primary: true, icon: I.office, blurb: "Primary class teacher", tabs: [["t_class", "My Class", I.people], ["t_reg", "Register", I.check], ["t_marks", "Marks", I.sba], ["t_msgs", "Messages", I.texts]] };
  ROLES.padmin = { name: "School Admin", primary: true, icon: I.office, blurb: "Primary school admin", tabs: [["a_over", "Overview", I.office], ["a_classes", "Classes", I.people], ["a_msgs", "Messages", I.texts], ["a_names", "Class names", I.pencil]] };
  Object.assign(TITLES, { p_home: "Home", p_progress: "Progress", p_msgs: "Messages", p_school: "School", t_class: "My Class", t_reg: "Register", t_marks: "Marks", t_msgs: "Messages", a_over: "Overview", a_classes: "Classes", a_msgs: "Messages", a_names: "Class names" });
  function primEnter(role, id) {
    closeSheet(); closePanel();
    S.authCode = null; S.authEmail = null; S.tfaCtx = null; S.onboard = null;
    S.role = role; S.auth[role] = id; S.prThread = null; S.prCls = null; S.prKid = null;
    S.tab = ROLES[role].tabs[0][0]; S.hist = [];
    const who = prWho();
    banner({ app: "ScholarHelm JA", title: `Welcome, ${who.name}`, body: who.sub });
    if (role === "pparent") { const n = prNotesFor(prMeParent()).filter((x) => !x.read); if (n.length) setTimeout(() => banner({ app: "ScholarHelm JA", title: n.length > 1 ? `${n.length} new updates from school` : n[0].title, body: n[0].body }), 1500); }
    render(); window.scrollTo(0, 0);
  }
  const prParentByPhone = (phone) => PR.parents.find((p) => p.phone === phone && PR.kids.some((k) => k.parentIds.includes(p.id)));
  const prTeacherBySid = (sid) => { const id = String(sid || "").trim().toUpperCase(); return PR.teachers.find((t) => t.staffId === id); };
  const prAdminBySid = (sid) => String(sid || "").trim().toUpperCase() === PR.admin.adminId ? PR.admin : null;

  // ---------- Parent: Home ----------
  function prKidCard(k) {
    const t = PR.today[k.id] || {}, te = prTeacherOf(k), ov = PR.overall[k.id], rep = PR.reports.filter((r) => r.kidId === k.id).sort((a, b) => b.at - a.at)[0], p = prMeParent();
    const today = t.st === "present" ? ["g", "Present today", `arrived ${t.at}`] : t.st === "late" ? ["o", "Late today", `arrived ${t.at}`] : t.st === "absent" ? ["r", "Absent today", "the teacher marked the register"] : ["", "Register not taken yet", "usually by 8:15 am"];
    return `<div class="card pr-kid">
      <div class="pr-kid-top">${prAv(k.name)}<span class="main"><b>${esc(k.name)}</b><span>${esc(prKidLabel(k))}${te ? " · " + esc(te.name) : ""}</span></span></div>
      <div class="pr-today"><i class="dot ${today[0]}"></i><span><b>${today[1]}</b> · ${esc(today[2])}</span></div>
      ${ov ? `<div class="pr-quote"><span class="pr-cap">Latest from ${esc(te ? prShortT(te.name) : "the teacher")} · ${esc(fmtDate(ov.at))}</span><p>${esc(ov.text)}</p></div>` : ""}
      ${rep ? `<button type="button" class="pr-rep-row" data-pr="report:${rep.id}"><span class="pr-rep-ico">${I.doc}</span><span class="main"><b>${esc(rep.title)}</b><span>${esc(prWhen(rep.at))}</span></span>${p && !rep.readBy[p.id] ? '<span class="pill b">New</span>' : ""}${I.chev}</button>` : ""}
      <div class="pr-kid-actions"><button type="button" class="btn tinted small" data-pr="progress:${k.id}">${I.sba}Progress</button><button type="button" class="btn gray small" data-pr="thread:${p ? p.id : ""}|${te ? te.id : "office"}">${I.texts}Message ${esc(te ? prShortT(te.name) : "teacher")}</button></div>
    </div>`;
  }
  views.p_home = () => {
    const p = prMeParent(); if (!p) return "";
    const kids = prParentKids(p), un = prNotesFor(p).filter((n) => !n.read);
    return `${heroCard(fmtDate(todayISO(), true), `${greet()}, ${esc(prFirst(p.name))}`, un.length ? `${plural(un.length, "new update")} from school` : "You're all caught up ✓")}
      ${un.length ? `<section class="home-group">${homeSec("New for you")}<div class="card list pr-news">${un.slice(0, 4).map((n) => `<button type="button" class="row tap" data-pr="note:${n.id}"><span class="lbl"><span class="ico" style="background:var(--tint)">${n.reportId ? I.doc : I.bell}</span><span class="main"><span class="title">${esc(n.title)}</span><span class="detail">${esc(n.body)}</span></span></span>${I.chev}</button>`).join("")}</div></section>` : ""}
      <section class="home-group">${homeSec(kids.length > 1 ? "Your children today" : `${first(kids[0].name)} today`)}${kids.map(prKidCard).join("")}</section>
      <section class="home-group">${homeSec("Shortcuts")}<div class="tiles">${tile(I.sba, "Progress", 'data-go="p_progress"')}${tile(I.texts, "Messages", 'data-go="p_msgs"')}${tile(PR_IC.phone, "Call school", 'data-pr="call"')}${tile(I.cap, "School", 'data-go="p_school"')}</div></section>
      <p class="footnote">Children at primary school don't have their own accounts. You see everything here, and the teacher sends progress straight to you.</p>
      <div class="tab-space"></div>`;
  };

  // ---------- Parent: Progress ----------
  function prSubjectsCard(k, editable) {
    return `<div class="card list pr-subs">${PR_SUBJECTS.map((s) => { const m = PR.marks[k.id][s];
      return `<div class="row pr-sub"><span class="main"><span class="pr-sub-top"><span class="title">${esc(s)}</span>${prGradePill(m, true)}</span><span class="detail pr-com">${esc(PR.comments[k.id][s])}</span></span></div>`; }).join("")}</div>`;
  }
  function prAttCard(k) {
    const a = prAtt(k), t = PR.today[k.id] || {};
    return `<div class="card pad pr-att"><div class="pr-att-top"><b class="pr-big">${a.pct}<small>%</small></b><span><b>${a.present} of ${a.days} days</b> at school this term</span></div>${prAttBar(a.pct)}
      <div class="pr-att-counts"><span><i class="dot g"></i>${a.present - a.late} on time</span><span><i class="dot o"></i>${a.late} late</span><span><i class="dot r"></i>${a.absent} absent</span></div>
      <span class="sub pr-small">Today: ${t.st ? `${t.st === "present" ? "present" : t.st}${t.at ? ", " + esc(t.at) : ""}` : "register not taken yet"}</span></div>`;
  }
  function prReportRows(list, p) {
    if (!list.length) return `<div class="card"><div class="empty">No progress reports yet.</div></div>`;
    return `<div class="card list">${list.map((r) => `<button type="button" class="row tap" data-pr="report:${r.id}"><span class="lbl"><span class="ico" style="background:var(--tint)">${I.doc}</span><span class="main"><span class="title">${esc(r.title)}</span><span class="detail">${esc(prWhen(r.at))} · ${esc(r.teacher)}</span></span></span>${p && !r.readBy[p.id] ? '<span class="pill b">New</span>' : ""}${I.chev}</button>`).join("")}</div>`;
  }
  views.p_progress = () => {
    const p = prMeParent(); if (!p) return "";
    const kids = prParentKids(p), k = kids.find((x) => x.id === S.prKid) || kids[0], avg = prAvg(k), b = prBand(avg), te = prTeacherOf(k), ov = PR.overall[k.id];
    const reps = PR.reports.filter((r) => r.kidId === k.id).sort((a, c) => c.at - a.at);
    return `<div class="largetitle"><h1>Progress</h1><p>${esc(k.name)} · ${esc(prKidLabel(k))}</p></div>
      ${kids.length > 1 ? seg("pr-kid", "", kids.map((x) => [x.id, first(x.name)]), k.id, "lg") : ""}
      <div class="card gr-sum pr-sum">${grRing(avg)}<div class="gr-sum-txt"><span class="gr-cap">This term</span><b class="gr-big">${b[1]}<small> · ${esc(b[2])}</small></b><span class="gr-sub">${avg}% across ${PR_SUBJECTS.length} subjects${te ? " · " + esc(te.name) : ""}</span></div></div>
      <section class="group"><div class="group-head"><span class="group-title">Subjects and comments</span></div>${prSubjectsCard(k)}
        <p class="footnote">A: excellent · B: good · C: satisfactory · D: needs support.</p></section>
      ${ov ? `<section class="group"><div class="group-head"><span class="group-title">The teacher's comment</span></div><div class="card pad pr-quote big"><p>${esc(ov.text)}</p><span class="pr-cap">${esc(te ? te.name : "Class teacher")} · ${esc(fmtDate(ov.at, true))}</span></div></section>` : ""}
      <section class="group"><div class="group-head"><span class="group-title">Attendance this term</span></div>${prAttCard(k)}</section>
      <section class="group"><div class="group-head"><span class="group-title">Progress reports</span></div>${prReportRows(reps, p)}
        <p class="footnote">Every report ${esc(te ? prShortT(te.name) : "the teacher")} sends to you is kept here.</p></section>
      <div class="tab-space"></div>`;
  };

  // ---------- A progress report (parent, teacher and admin all read it the same way) ----------
  function prReportHtml(r) {
    const k = prKid(r.kidId), viewer = S.role === "pparent" ? prMeParent() : null, te = k && prTeacherOf(k);
    return `<div class="pr-report">
      <div class="pr-rep-head">${prAv(k ? k.name : "?")}<span class="main"><b>${esc(k ? k.name : "")}</b><span>${esc(r.classLabel)} · ${esc(PRIM_SCHOOL.name)}</span><span>${esc(r.title)} · sent ${esc(prWhen(r.at))} by ${esc(r.teacher)}</span></span></div>
      ${r.note ? `<div class="card pad pr-note"><span class="pr-cap">A note for every family</span><p>${esc(r.note)}</p></div>` : ""}
      <div class="card pad pr-att"><div class="pr-att-top"><b class="pr-big">${r.att.pct}<small>%</small></b><span><b>Attendance</b> · ${r.att.days - r.att.absent} of ${r.att.days} days, ${plural(r.att.late, "late arrival")}, ${plural(r.att.absent, "day")} absent</span></div>${prAttBar(r.att.pct)}</div>
      <div class="card list pr-subs">${r.subjects.map((s) => `<div class="row pr-sub"><span class="main"><span class="pr-sub-top"><span class="title">${esc(s.sub)}</span>${prGradePill(s.mark, true)}</span><span class="detail pr-com">${esc(s.comment)}</span></span></div>`).join("")}</div>
      <div class="card pad pr-quote big"><span class="pr-cap">The teacher's comment</span><p>${esc(r.comment)}</p></div>
      ${viewer && te ? `<button type="button" class="btn tinted" data-pr="thread:${viewer.id}|${te.id}">${I.texts}Reply to ${esc(prShortT(te.name))}</button>` : ""}
      <p class="footnote">Invented demo report. In the real app it also goes by text or WhatsApp to parents who chose that.</p>
    </div>`;
  }
  function prOpenReport(id) {
    const r = PR.reports.find((x) => x.id === id); if (!r) return;
    const p = S.role === "pparent" && prMeParent();
    if (p) { r.readBy[p.id] = 1; PR.notes.filter((n) => n.parentId === p.id && n.reportId === id).forEach((n) => { n.read = true; }); }
    openPanel(r.title, prReportHtml(r));
    if (p) rerenderKeepScroll();
  }

  // ---------- Messages (parent, teacher and office share the same threads) ----------
  // A thread id is "<parent id>|<teacher id or office>".
  function prThreadsFor() {
    if (S.role === "pparent") {
      const p = prMeParent(), ids = [...new Set(prParentKids(p).map((k) => (prTeacherOf(k) || {}).id).filter(Boolean))];
      return [...ids.map((tid) => `${p.id}|${tid}`), `${p.id}|office`];
    }
    if (S.role === "pteacher") { const c = prMyClass(), t = prMeTeacher(); if (!c) return [];
      const ps = [...new Set(prKidsIn(c.id).flatMap((k) => k.parentIds))]; return ps.map((pid) => `${pid}|${t.id}`); }
    const withMsgs = [...new Set(PR.msgs.filter((m) => m.tid.endsWith("|office")).map((m) => m.tid))];
    return withMsgs;
  }
  function prThreadName(tid) {
    const [pid, w] = tid.split("|");
    if (S.role === "pparent") { if (w === "office") return [`${PRIM_SCHOOL.name} office`, "Contact the school"]; const t = prTeacher(w), ks = prParentKids(prParent(pid)).filter((k) => (prTeacherOf(k) || {}).id === w);
      return [t.name, `${ks.map((k) => first(k.name)).join(" & ")}'s class teacher · ${ks.map(prKidLabel).join(", ")}`]; }
    const p = prParent(pid), ks = PR.kids.filter((k) => k.parentIds.includes(pid));
    return [p ? p.name : "Parent", `Parent of ${ks.map((k) => `${first(k.name)} (${prKidLabel(k)})`).join(", ")}`];
  }
  function prMsgsView() {
    if (S.prThread) return prThreadView(S.prThread);
    const list = prThreadsFor().map((tid) => ({ tid, last: PR.msgs.filter((m) => m.tid === tid).sort((a, b) => b.at - a.at)[0] })).sort((a, b) => (b.last ? b.last.at : 0) - (a.last ? a.last.at : 0));
    const intro = S.role === "pparent" ? "Write to your child's teacher or the school office." : S.role === "pteacher" ? "Every family in your class. Parents' phone numbers stay private." : "Messages parents sent to the school office.";
    return `<div class="largetitle"><h1>Messages</h1><p>${intro}</p></div>
      <div class="card list">${list.length ? list.map(({ tid, last }) => { const [n, sub] = prThreadName(tid);
        return `<button type="button" class="msgrow tap pr-thread-row" data-pr="thread:${tid}">${prAv(n.replace(/ office$/, ""))}<span class="main"><span class="msg-top"><b>${esc(n)}</b><span>${last ? esc(prWhen(last.at)) : ""}</span></span><span class="detail">${esc(sub)}</span><span class="msg-body">${last ? esc((last.from === (S.role === "pparent" ? "parent" : "staff") ? "You: " : "") + last.body) : "No messages yet. Tap to write."}</span></span></button>`; }).join("") : `<div class="empty">No messages yet.</div>`}</div>
      <p class="footnote">Messages can't be edited or deleted, so there's always a true record.</p>
      <div class="tab-space"></div>`;
  }
  function prThreadView(tid) {
    const [n, sub] = prThreadName(tid), mine = S.role === "pparent" ? "parent" : "staff", msgs = PR.msgs.filter((m) => m.tid === tid).sort((a, b) => a.at - b.at);
    return `<div class="thread-head"><button class="back" data-pr="thread-back">${I.chev}Messages</button></div>
      <div class="largetitle pr-thread-title"><h1>${esc(n)}</h1><p>${esc(sub)}</p></div>
      <div class="card pad"><div class="thread" id="pr-thread">${msgs.length ? msgs.map((m) => `<div class="tb ${m.from === mine ? "out" : "in"}">${esc(m.body)}</div><div class="tmeta ${m.from === mine ? "out" : "in"}">${m.from === mine ? "" : esc(m.by) + " · "}${esc(prWhen(m.at))}</div>`).join("") : `<div class="empty">No messages yet. Write below.</div>`}</div>
        <div class="composer inline"><div class="composer-row"><textarea id="pr-msg" rows="1" maxlength="480" placeholder="Write a message…" aria-label="Write a message" autocomplete="off"></textarea><button class="send" data-pr="msg-send:${tid}" aria-label="Send">${I.up}</button></div></div></div>
      <div class="tab-space"></div>`;
  }
  function prSendMsg(tid) {
    const ta = $("#pr-msg"), body = ta && ta.value.trim(); if (!body) return;
    const me = S.role === "pparent" ? prMeParent().name : S.role === "pteacher" ? prMeTeacher().name : "School office";
    PR.msgs.push({ tid, from: S.role === "pparent" ? "parent" : "staff", by: me, body, at: Date.now() });
    rerenderKeepScroll();
    if (S.role === "pparent") setTimeout(() => {
      const [pid, w] = tid.split("|"), t = w !== "office" && prTeacher(w);
      PR.msgs.push({ tid, from: "staff", by: t ? t.name : "School office", body: t ? `Thank you, ${prParent(pid).name.replace(/\s\S+\s/, " ")}. I've read your message and will reply properly after class.` : "Thank you. We got your message and the office will get back to you today.", at: Date.now() });
      if (S.role === "pparent" && S.prThread === tid) rerenderKeepScroll(); else banner({ app: "ScholarHelm JA", title: t ? t.name : `${PRIM_SCHOOL.name} office`, body: "Replied to your message." });
    }, 2200);
  }
  views.p_msgs = prMsgsView; views.t_msgs = prMsgsView; views.a_msgs = prMsgsView;

  // ---------- Parent: School ----------
  views.p_school = () => {
    const p = prMeParent(); if (!p) return "";
    const kids = prParentKids(p), sc = PRIM_SCHOOL;
    return `<div class="largetitle"><h1>School</h1><p>Contact the school and your child's teacher.</p></div>
      <div class="card pad pr-school"><span class="pr-school-ico">${I.cap}</span><span class="main"><b>${esc(sc.name)}</b><span>Primary school · Grades 1 to 6</span><span>${esc(sc.address)}</span><span>Office open Monday to Friday, 7:30 am to 3:30 pm</span></span></div>
      <div class="card list">
        <button type="button" class="row tap" data-pr="call"><span class="lbl"><span class="ico" style="background:var(--green)">${PR_IC.phone}</span><span class="main"><span class="title">Call the office</span><span class="detail">${esc(sc.phone)}</span></span></span>${I.chev}</button>
        <button type="button" class="row tap" data-pr="email"><span class="lbl"><span class="ico" style="background:var(--tint)">${PR_IC.mail}</span><span class="main"><span class="title">Email the office</span><span class="detail">${esc(sc.email)}</span></span></span>${I.chev}</button>
        <button type="button" class="row tap" data-pr="thread:${p.id}|office"><span class="lbl"><span class="ico" style="background:var(--orange)">${I.texts}</span><span class="main"><span class="title">Message the office</span><span class="detail">In the app, with a record of every message</span></span></span>${I.chev}</button>
      </div>
      <section class="group"><div class="group-head"><span class="group-title">${kids.length > 1 ? "Class teachers" : "Class teacher"}</span></div>
        <div class="card list">${kids.map((k) => { const t = prTeacherOf(k); return t ? `<button type="button" class="row tap" data-pr="thread:${p.id}|${t.id}"><span class="lbl">${prAv(t.name)}<span class="main"><span class="title">${esc(t.name)}</span><span class="detail">${esc(first(k.name))} · ${esc(prKidLabel(k))}</span></span></span><span class="pr-row-act">Message${I.chev}</span></button>` : ""; }).join("")}</div></section>
      <section class="group"><div class="group-head"><span class="group-title">Coming up</span></div>
        <div class="card list">${PR.notices.map(([d, t, body]) => `<div class="row pr-notice"><span class="pr-date"><b>${esc(new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z")))}</b><span>${esc(new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z")))}</span></span><span class="main"><span class="title">${esc(t)}</span><span class="detail">${esc(fmtDate(d, true))} · ${esc(body)}</span></span></div>`).join("")}</div></section>
      <p class="footnote">The school's phone number and email are invented for this demo.</p>
      <div class="tab-space"></div>`;
  };

  // ---------- Teacher: My Class ----------
  function prNoClass() { return `<div class="largetitle"><h1>My Class</h1></div><div class="card"><div class="empty">You don't have a class this year. The school admin chooses each class's teacher under Class names.</div></div><div class="tab-space"></div>`; }
  views.t_class = () => {
    const c = prMyClass(), t = prMeTeacher(); if (!c) return prNoClass();
    const kids = prKidsIn(c.id), here = kids.filter((k) => (PR.today[k.id] || {}).st && PR.today[k.id].st !== "absent").length, avg = prAvgOf(kids);
    const last = PR.sends.filter((s) => s.classId === c.id).sort((a, b) => b.at - a.at)[0];
    return `<div class="largetitle"><h1>${esc(prLabel(c))}</h1><p>${esc(t.name)} · ${prPl(kids.length, "child", "children")}</p></div>
      <div class="adm-stats">
        <button class="adm-stat" data-go="t_reg"><b>${here}/${kids.length}</b><span>At school today</span></button>
        <div class="adm-stat"><b>${prBand(avg)[1]} · ${avg}%</b><span>Class average</span></div>
      </div>
      <div class="card pad pr-send-card"><b>Send progress to parents</b><span>One tap builds a report for every child, with their attendance, each subject's grade and your comments, and sends it to their parents.</span>
        <button type="button" class="btn filled big pr-send-btn" data-pr="send:all">${PR_IC.send}Send progress to parents</button>
        <span class="sub pr-small">${last ? `Last sent ${esc(prWhen(last.at))} to ${prPl(last.families, "family", "families")}.` : "Last sent: the mid-term report, 30 October."}</span></div>
      <section class="group"><div class="group-head"><span class="group-title">Children</span><span class="pr-head-note">Tap a child</span></div>
        <div class="card list">${kids.map((k) => { const a = prAtt(k), av = prAvg(k);
          return `<button type="button" class="row tap pr-child-row" data-pr="child:${k.id}"><span class="lbl">${prAv(k.name)}<span class="main"><span class="title">${esc(k.name)}</span><span class="detail">Average ${prBand(av)[1]} · ${av}% · attendance ${a.pct}%</span></span></span>${prTodayPill(k)}${I.chev}</button>`; }).join("")}</div></section>
      <div class="tab-space"></div>`;
  };
  // A child's page (teacher and admin): marks, comments, attendance, parents and reports.
  function prChildHtml(k) {
    const te = prTeacherOf(k), reps = PR.reports.filter((r) => r.kidId === k.id).sort((a, b) => b.at - a.at), av = prAvg(k), needs = prNeeds(k);
    return `<div class="pr-child">
      <div class="pr-rep-head">${prAv(k.name)}<span class="main"><b>${esc(k.name)}</b><span>${esc(prKidLabel(k))} · ${esc(te ? te.name : "No class teacher yet")}</span><span>Average ${prBand(av)[1]} · ${av}% · today ${prTodayPill(k)}</span></span></div>
      ${needs.length ? `<div class="pr-needs">${needs.map(([t, c]) => `<span class="pill ${c}">${esc(t)}</span>`).join("")}</div>` : ""}
      ${S.role === "pteacher" ? `<button type="button" class="btn filled" data-pr="send:${k.id}">${PR_IC.send}Send progress to ${esc(first(k.name))}'s parents</button>` : ""}
      <section class="group"><div class="group-head"><span class="group-title">Subjects</span></div>${prSubjectsCard(k)}</section>
      <section class="group"><div class="group-head"><span class="group-title">Attendance this term</span></div>${prAttCard(k)}</section>
      ${PR.overall[k.id] ? `<section class="group"><div class="group-head"><span class="group-title">Teacher's comment</span></div><div class="card pad pr-quote big"><p>${esc(PR.overall[k.id].text)}</p></div></section>` : ""}
      <section class="group"><div class="group-head"><span class="group-title">Parents</span></div><div class="card list">${k.parentIds.map(prParent).map((p) => `<div class="row"><span class="lbl">${prAv(p.name)}<span class="main"><span class="title">${esc(p.name)}</span><span class="detail">${esc(p.phone)} · ${esc(p.email)}</span></span></span><button type="button" class="btn gray small" data-pr="thread:${p.id}|${S.role === "pteacher" ? prMeTeacher().id : "office"}">Message</button></div>`).join("")}</div></section>
      <section class="group"><div class="group-head"><span class="group-title">Progress reports sent</span></div>${prReportRows(reps, null)}</section>
    </div>`;
  }
  const prOpenChild = (id) => { const k = prKid(id); if (k) openPanel(k.name, prChildHtml(k)); };

  // ---------- Teacher: send progress to parents ----------
  function prSendSheet(target) {
    const c = prMyClass(); if (!c) return;
    const kids = prKidsIn(c.id), one = target && target !== "all" ? prKid(target) : null;
    const fams = prFams;
    const el = sheet(`<b>Send progress to parents</b><span class="sub">${esc(prLabel(c))} · ${esc(prMeTeacher().name)}</span>
      <label class="field"><span class="field-label">Send to</span><select class="ios" id="pr-send-who"><option value="all" ${one ? "" : "selected"}>Every child in the class (${prPl(kids.length, "child", "children")})</option>${kids.map((k) => `<option value="${k.id}" ${one && one.id === k.id ? "selected" : ""}>Only ${esc(k.name)}'s parents</option>`).join("")}</select></label>
      <div class="pr-incl"><span class="pr-cap">Each family gets their own child's report</span><span>${TICK}Attendance this term</span><span>${TICK}Every subject's grade</span><span>${TICK}Your comment for each subject</span><span>${TICK}Your overall comment</span></div>
      <label class="field"><span class="field-label">A note for every family (optional)</span><textarea class="ios pr-note-in" id="pr-send-note" rows="3" maxlength="400" placeholder="For example: Thank you for reading with your children every evening."></textarea></label>
      <button type="button" class="btn filled big" data-pr="do-send" id="pr-send-go">${PR_IC.send}<span>${one ? `Send to ${esc(first(one.name))}'s parents` : `Send to ${prPl(fams(kids), "family", "families")}`}</span></button>`);
    el.classList.add("pr-sheet");
  }
  function prDoSend() {
    const c = prMyClass(), t = prMeTeacher(), who = ($("#pr-send-who") || {}).value || "all", note = (($("#pr-send-note") || {}).value || "").trim();
    const kids = who === "all" ? prKidsIn(c.id) : [prKid(who)].filter(Boolean);
    const now = Date.now(), sent = [];
    kids.forEach((k) => {
      const a = prAtt(k), r = { id: "r" + (++PR.seq), kidId: k.id, classLabel: prLabel(c), teacher: t.name, at: now, title: "Progress report",
        att: { pct: a.pct, days: a.days, absent: a.absent, late: a.late }, subjects: PR_SUBJECTS.map((s) => ({ sub: s, mark: PR.marks[k.id][s], comment: PR.comments[k.id][s] })),
        comment: (PR.overall[k.id] || {}).text || "", note, readBy: {} };
      PR.reports.push(r); sent.push(r);
      k.parentIds.forEach((pid) => PR.notes.push({ id: "n" + (++PR.seq), parentId: pid, reportId: r.id, at: now, read: false, title: `New progress report for ${first(k.name)}`, body: `From ${t.name}: attendance ${a.pct}%, average ${prBand(prAvg(k))[1]}. Tap to read.` }));
    });
    const families = prFams(kids), parents = kids.reduce((n, k) => n + k.parentIds.length, 0);
    PR.sends.push({ classId: c.id, teacher: t.name, at: now, kids: kids.length, families, one: who !== "all" ? kids[0].name : null });
    audit(`${t.name} sent progress reports for ${prPl(kids.length, "child", "children")} in ${prLabel(c)}`);
    closeSheet(); closePanel();
    setTimeout(() => {
      const el = sheet(`<div class="pr-done"><span class="pr-done-tick" aria-hidden="true">${TICK}</span><b>Progress sent</b>
        <span class="sub">${who === "all" ? `${plural(kids.length, "report")} went to ${prPl(families, "family", "families")} (${plural(parents, "parent")}).` : `${esc(kids[0].name)}'s report went to ${plural(parents, "parent")}.`} They get a notification now, and a text or WhatsApp if they chose that.</span>
        <div class="card list pr-done-list">${sent.slice(0, 12).map((r) => { const k = prKid(r.kidId); return `<div class="row"><span class="lbl">${prAv(k.name)}<span class="main"><span class="title">${esc(k.name)}</span><span class="detail">Attendance ${r.att.pct}% · ${r.subjects.map((s) => prBand(s.mark)[1]).join(" ")}</span></span></span><span class="pr-sent-tick">${TICK}Sent</span></div>`; }).join("")}</div>
        <button type="button" class="btn tinted" data-pr="report:${sent[0].id}">See ${who === "all" ? "one" : "the"} report as parents see it</button>
        <button type="button" class="btn filled big" data-sheet-close="1">Done</button></div>`);
      el.classList.add("pr-sheet", "pr-done-sheet");
      if (navigator.vibrate) try { navigator.vibrate([10, 40, 10]); } catch (_) { /* optional */ }
      rerenderKeepScroll();
    }, 380);
  }

  // ---------- Teacher: Register ----------
  views.t_reg = () => {
    const c = prMyClass(); if (!c) return prNoClass();
    const kids = prKidsIn(c.id), n = (v) => kids.filter((k) => (PR.today[k.id] || {}).st === v).length, saved = PR.regSaved[c.id];
    return `<div class="largetitle"><h1>Register</h1><p>${esc(fmtDate(todayISO(), true))} · ${esc(prLabel(c))}</p></div>
      <div class="card pad pr-tally"><span><b style="color:var(--green-ink)">${n("present")}</b> present · <b style="color:var(--orange-ink)">${n("late")}</b> late · <b style="color:var(--red-ink)">${n("absent")}</b> absent</span><button type="button" class="btn gray small" data-pr="reg-all">Everyone present</button></div>
      <div class="card list pr-reg">${kids.map((k) => `<div class="row pr-reg-row"><span class="lbl">${prAv(k.name)}<span class="main"><span class="title">${esc(k.name)}</span></span></span>${seg("pr-reg", k.id, [["present", "Present", "g"], ["late", "Late", "o"], ["absent", "Absent", "r"]], (PR.today[k.id] || {}).st || "present")}</div>`).join("")}</div>
      <button type="button" class="btn filled big" data-pr="reg-save">${I.check}Save register</button>
      <p class="footnote">${saved ? `Saved at ${esc(saved)}. ` : ""}Parents of a child marked absent or late get a message straight away.</p>
      <div class="tab-space"></div>`;
  };
  function prRegSave() {
    const c = prMyClass(), t = prMeTeacher(), kids = prKidsIn(c.id), at = fmtTime(new Date());
    let told = 0;
    kids.forEach((k) => { const st = (PR.today[k.id] || {}).st; if (st === "absent" || st === "late") { told++; k.parentIds.forEach((pid) => {
      if (PR.notes.some((n) => n.parentId === pid && n.reg === k.id + st + todayISO())) return;
      PR.notes.push({ id: "n" + (++PR.seq), parentId: pid, reg: k.id + st + todayISO(), at: Date.now(), read: false, title: `${first(k.name)} is marked ${st} today`, body: `${t.name} took the register at ${at}. Please call the office if this isn't right.` }); }); } });
    PR.regSaved[c.id] = at;
    audit(`${t.name} saved the register for ${prLabel(c)}`);
    banner({ app: "ScholarHelm JA", title: "Register saved", body: told ? `${prPl(told, "family", "families")} told about an absence or late arrival.` : "Everyone is here today." });
    rerenderKeepScroll();
  }

  // ---------- Teacher: Marks and comments ----------
  views.t_marks = () => {
    const c = prMyClass(); if (!c) return prNoClass();
    const kids = prKidsIn(c.id), sub = S.prSub && (PR_SUBJECTS.includes(S.prSub) || S.prSub === "overall") ? S.prSub : PR_SUBJECTS[0];
    return `<div class="largetitle"><h1>Marks</h1><p>Marks and comments for ${esc(prLabel(c))}. They go out with the next progress report.</p></div>
      <label class="field"><span class="field-label">Subject</span><select class="ios" id="pr-sub" aria-label="Subject">${PR_SUBJECTS.map((s) => `<option value="${esc(s)}" ${s === sub ? "selected" : ""}>${esc(s)}</option>`).join("")}<option value="overall" ${sub === "overall" ? "selected" : ""}>Overall comment</option></select></label>
      <div class="pr-marks">${kids.map((k) => sub === "overall"
        ? `<div class="card pad pr-mark"><div class="pr-mark-top">${prAv(k.name)}<b>${esc(k.name)}</b></div><textarea class="ios pr-com-in" rows="3" maxlength="400" data-pr-in="overall:${k.id}" aria-label="Overall comment for ${esc(k.name)}">${esc((PR.overall[k.id] || {}).text || "")}</textarea></div>`
        : `<div class="card pad pr-mark"><div class="pr-mark-top">${prAv(k.name)}<b>${esc(k.name)}</b><label class="pr-mark-num"><input type="number" inputmode="numeric" min="0" max="100" value="${PR.marks[k.id][sub]}" data-pr-in="mark:${k.id}" aria-label="${esc(sub)} mark for ${esc(k.name)}"><span>%</span></label><span id="prg-${k.id}">${prGradePill(PR.marks[k.id][sub])}</span></div>
            <textarea class="ios pr-com-in" rows="2" maxlength="300" data-pr-in="com:${k.id}" aria-label="${esc(sub)} comment for ${esc(k.name)}">${esc(PR.comments[k.id][sub])}</textarea></div>`).join("")}</div>
      <button type="button" class="btn filled big" data-pr="marks-save">${I.check}Save</button>
      <p class="footnote">A is 85 and over, B is 70 to 84, C is 55 to 69, D is below 55.</p>
      <div class="tab-space"></div>`;
  };

  // ---------- Admin: Overview ----------
  views.a_over = () => {
    const kids = PR.kids, st = (v) => kids.filter((k) => (PR.today[k.id] || {}).st === v).length, abs = st("absent"), late = st("late"), here = kids.length - abs, avg = prAvgOf(kids);
    const needs = kids.map((k) => [k, prNeeds(k)]).filter(([, n]) => n.length).sort((a, b) => prAtt(a[0]).pct - prAtt(b[0]).pct);
    const sends = PR.sends.slice().sort((a, b) => b.at - a.at).slice(0, 4);
    return `<div class="largetitle"><h1>Overview</h1><p>${esc(PRIM_SCHOOL.name)} · Grades 1 to 6 · ${esc(fmtDate(todayISO(), true))}</p></div>
      <div class="adm-stats">
        <div class="adm-stat"><b>${Math.round((here / kids.length) * 100)}%</b><span>At school today · ${abs} absent, ${late} late</span></div>
        <button class="adm-stat" data-go="a_classes"><b>${kids.length}</b><span>Children in ${prPl(PR.classes.length, "class", "classes")}</span></button>
        <div class="adm-stat"><b>${prBand(avg)[1]} · ${avg}%</b><span>School average</span></div>
        <button class="adm-stat" data-pr="scroll:pr-needs"><b>${needs.length}</b><span>Children needing attention</span></button>
      </div>
      <section class="group"><div class="group-head"><span class="group-title">Classes today</span></div>
        <div class="card list">${prClassesSorted().map((c) => { const ks = prKidsIn(c.id), t = prTeacher(c.teacherId), h = ks.filter((k) => (PR.today[k.id] || {}).st !== "absent").length, a = prAvgOf(ks);
          return `<button type="button" class="row tap pr-cls-row" data-pr="cls:${c.id}"><span class="main"><span class="title">${esc(prLabel(c))}</span><span class="detail">${esc(t ? t.name : "No class teacher yet")} · ${prPl(ks.length, "child", "children")}</span>${ks.length ? prAttBar(Math.round((h / ks.length) * 100)) : ""}</span><span class="pr-cls-right">${ks.length ? `<b>${h}/${ks.length}</b>${prGradePill(a)}` : '<span class="pill">Empty</span>'}</span>${I.chev}</button>`; }).join("")}</div></section>
      <section class="group" id="pr-needs"><div class="group-head"><span class="group-title">Children needing attention</span></div>
        <div class="card list">${needs.length ? needs.map(([k, n]) => `<button type="button" class="row tap" data-pr="child:${k.id}"><span class="lbl">${prAv(k.name)}<span class="main"><span class="title">${esc(k.name)}</span><span class="detail">${esc(prKidLabel(k))}</span><span class="pr-needs">${n.map(([t, c]) => `<span class="pill ${c}">${esc(t)}</span>`).join("")}</span></span></span>${I.chev}</button>`).join("") : `<div class="empty">Nobody needs extra attention right now.</div>`}</div>
        <p class="footnote">Attendance under 90% this term, an average below C, or a subject below 50%.</p></section>
      <section class="group"><div class="group-head"><span class="group-title">Progress sent to parents</span></div>
        <div class="card list">${sends.length ? sends.map((s) => `<div class="row"><span class="main"><span class="title">${esc(s.teacher)} · ${esc(prLabel(prCls(s.classId)))}</span><span class="detail">${esc(prWhen(s.at))} · ${s.one ? `${esc(s.one)}'s parents` : `${plural(s.kids, "report")} to ${prPl(s.families, "family", "families")}`}</span></span></div>`).join("") : `<div class="row"><span class="main"><span class="title">Mid-term progress reports</span><span class="detail">30 October · every class · ${plural(PR.kids.length, "report")}</span></span></div>`}</div></section>
      <div class="tab-space"></div>`;
  };

  // ---------- Admin: Classes (a class, then a child) ----------
  views.a_classes = () => {
    const c = S.prCls && prCls(S.prCls);
    if (c) {
      const ks = prKidsIn(c.id), t = prTeacher(c.teacherId), h = ks.filter((k) => (PR.today[k.id] || {}).st !== "absent").length, a = prAvgOf(ks);
      return `<div class="thread-head"><button class="back" data-pr="cls-back">${I.chev}Classes</button></div>
        <div class="largetitle"><h1>${esc(prLabel(c))}</h1><p>${esc(t ? t.name : "No class teacher yet")} · ${prPl(ks.length, "child", "children")}</p></div>
        <div class="adm-stats"><div class="adm-stat"><b>${h}/${ks.length}</b><span>At school today</span></div><div class="adm-stat"><b>${ks.length ? `${prBand(a)[1]} · ${a}%` : "–"}</b><span>Class average</span></div></div>
        <div class="card list">${ks.length ? ks.map((k) => { const at = prAtt(k), av = prAvg(k), n = prNeeds(k);
          return `<button type="button" class="row tap pr-child-row" data-pr="child:${k.id}"><span class="lbl">${prAv(k.name)}<span class="main"><span class="title">${esc(k.name)}</span><span class="detail">Average ${prBand(av)[1]} · ${av}% · attendance ${at.pct}%${n.length ? " · needs attention" : ""}</span></span></span>${prTodayPill(k)}${I.chev}</button>`; }).join("") : `<div class="empty">No children in this class yet.</div>`}</div>
        <div class="tab-space"></div>`;
    }
    return `<div class="largetitle"><h1>Classes</h1><p>Every class, its teacher and how it is doing. Tap a class to see its children.</p></div>
      ${[1, 2, 3, 4, 5, 6].map((g) => { const cs = prClassesSorted().filter((x) => x.grade === g); return `<div class="list-caption">Grade ${g} · ${prPl(cs.length, "class", "classes")}</div>
        <div class="card list">${cs.length ? cs.map((x) => { const ks = prKidsIn(x.id), t = prTeacher(x.teacherId), a = prAvgOf(ks);
          return `<button type="button" class="row tap pr-cls-row" data-pr="cls:${x.id}"><span class="main"><span class="title">${esc(prLabel(x))}</span><span class="detail">${esc(t ? t.name : "No class teacher yet")} · ${prPl(ks.length, "child", "children")}</span></span><span class="pr-cls-right">${ks.length ? prGradePill(a) : '<span class="pill">Empty</span>'}</span>${I.chev}</button>`; }).join("") : `<div class="empty">No classes in Grade ${g}.</div>`}</div>`; }).join("")}
      <div class="tab-space"></div>`;
  };

  // ---------- Admin: Class names ----------
  views.a_names = () => `<div class="largetitle"><h1>Class names</h1><p>Every school names its classes its own way: 1 Blue, 1 Yellow, 1 Red, or anything else. The new names show everywhere straight away.</p></div>
      ${[1, 2, 3, 4, 5, 6].map((g) => { const cs = prClassesSorted().filter((x) => x.grade === g); return `<section class="group"><div class="group-head"><span class="group-title">Grade ${g}</span></div>
        <div class="card list">${cs.map((x) => { const t = prTeacher(x.teacherId), n = prKidsIn(x.id).length;
          return `<button type="button" class="row tap pr-name-row" data-pr="name:${x.id}"><span class="main"><span class="title">${esc(x.name)}</span><span class="detail">Shows as “${esc(prLabel(x))}” · ${esc(t ? t.name : "no class teacher")} · ${prPl(n, "child", "children")}</span></span><span class="pr-row-act">${I.pencil}Rename</span></button>`; }).join("")}
          <button type="button" class="row tap pr-add-row" data-pr="add:${g}">${PR_IC.plus}<span class="title">Add a class to Grade ${g}</span></button></div></section>`; }).join("")}
      <p class="footnote">Demo: the class names are kept on this device, so they stay after a reload. Reset Demo in Settings puts them back.</p>
      <div class="tab-space"></div>`;
  const PR_COLOURS = ["Blue", "Yellow", "Red", "Green", "Purple", "Orange"];
  function prNameSheet(id, grade) {
    const c = id ? prCls(id) : null, g = c ? c.grade : grade, used = PR.classes.filter((x) => x.grade === g).map((x) => x.name.toLowerCase());
    const sug = c ? c.name : `${g} ${PR_COLOURS.find((col) => !used.includes(`${g} ${col}`.toLowerCase())) || "Class " + (used.length + 1)}`, n = c ? prKidsIn(c.id).length : 0;
    const el = sheet(`<b>${c ? `Rename ${esc(c.name)}` : `Add a class to Grade ${g}`}</b><span class="sub">Grade ${g}. Parents and teachers see “Grade ${g} …”.</span>
      <label class="field"><span class="field-label">Class name</span><input class="ios pr-name-in" id="pr-name" maxlength="30" value="${esc(sug)}" autocomplete="off" aria-label="Class name"></label>
      <div class="pr-chips">${PR_COLOURS.map((col) => `<button type="button" class="chip" data-pr="chip:${g} ${col}">${g} ${col}</button>`).join("")}</div>
      <label class="field"><span class="field-label">Class teacher</span><select class="ios" id="pr-name-t" aria-label="Class teacher"><option value="">No class teacher yet</option>${PR.teachers.map((t) => `<option value="${t.id}" ${c && c.teacherId === t.id ? "selected" : ""}>${esc(t.name)}${PR.classes.some((x) => x.teacherId === t.id && x !== c) ? ` (${esc(PR.classes.filter((x) => x.teacherId === t.id && x !== c).map((x) => x.name).join(", "))})` : ""}</option>`).join("")}</select></label>
      <div class="form-error" id="pr-name-err" role="alert"></div>
      <button type="button" class="btn filled big" data-pr="name-save:${c ? c.id : "new:" + g}">${c ? "Save name" : "Add class"}</button>
      ${c ? n ? `<p class="footnote" style="margin:0">To remove ${esc(c.name)}, first move its ${prPl(n, "child", "children")} to another class.</p>` : `<button type="button" class="btn plain danger" data-pr="name-del:${c.id}">Remove this class</button>` : ""}`);
    el.classList.add("pr-sheet");
  }
  function prNameSave(arg) {
    const name = (($("#pr-name") || {}).value || "").replace(/\s+/g, " ").trim(), tid = ($("#pr-name-t") || {}).value || null;
    const isNew = arg.startsWith("new:"), g = isNew ? Number(arg.slice(4)) : prCls(arg).grade;
    if (!name) return formError("pr-name-err", "Type a name for the class.");
    if (PR.classes.some((x) => x.grade === g && x.name.toLowerCase() === name.toLowerCase() && x.id !== arg)) return formError("pr-name-err", `Grade ${g} already has a class called ${name}.`);
    let c;
    if (isNew) { c = { id: "pc" + Date.now().toString(36), grade: g, name, teacherId: tid }; PR.classes.push(c); }
    else { c = prCls(arg); const was = c.name; c.name = name; c.teacherId = tid; if (was !== name) audit(`Class ${was} renamed to ${name}`); }
    prSaveNames(); closeSheet(); rerenderKeepScroll();
    banner({ app: "ScholarHelm JA", title: isNew ? "Class added" : "Class saved", body: `Shows as “${prLabel(c)}” for parents and teachers.` });
  }

  // ---------- Events ----------
  function prAct(el, e) {
    const [act, ...rest] = el.dataset.pr.split(":"), arg = rest.join(":");
    if (act === "report") return prOpenReport(arg);
    if (act === "note") { const n = PR.notes.find((x) => x.id === arg); if (!n) return; n.read = true; if (n.reportId) return prOpenReport(n.reportId); return rerenderKeepScroll(); }
    if (act === "progress") { S.prKid = arg; return go("p_progress"); }
    if (act === "thread") { closePanel(); closeSheet(); S.prThread = arg; const tab = S.role === "pparent" ? "p_msgs" : S.role === "pteacher" ? "t_msgs" : "a_msgs"; if (S.tab === tab) { render(); window.scrollTo(0, 0); } else go(tab); return; }
    if (act === "thread-back") { S.prThread = null; render(); window.scrollTo(0, 0); return; }
    if (act === "msg-send") return prSendMsg(arg);
    if (act === "call") { const el2 = sheet(`<b>Call ${esc(PRIM_SCHOOL.name)}</b><span class="sub">${esc(PRIM_SCHOOL.phone)} · office open 7:30 am to 3:30 pm</span><button type="button" class="btn filled big" data-pr="call-go">${PR_IC.phone}Call ${esc(PRIM_SCHOOL.phone)}</button><span class="sso-box-demo sub pr-small">Demo: nothing is dialled. The number is invented.</span>`); el2.classList.add("pr-sheet"); return; }
    if (act === "call-go") { closeSheet(); return banner({ app: "ScholarHelm JA", title: "Calling is simulated", body: `In the real app this rings ${PRIM_SCHOOL.name} on ${PRIM_SCHOOL.phone}.` }); }
    if (act === "email") return banner({ app: "ScholarHelm JA", title: "Email is simulated", body: `In the real app this opens your email to ${PRIM_SCHOOL.email}.` });
    if (act === "child") return prOpenChild(arg);
    if (act === "send") return prSendSheet(arg);
    if (act === "do-send") return prDoSend();
    if (act === "reg-all") { const c = prMyClass(); prKidsIn(c.id).forEach((k) => { const t = PR.today[k.id] || (PR.today[k.id] = {}); if (t.st !== "present") { t.st = "present"; t.at = fmtTime(new Date()); } }); return rerenderKeepScroll(); }
    if (act === "reg-save") return prRegSave();
    if (act === "marks-save") { const c = prMyClass(); audit(`${prMeTeacher().name} updated marks for ${prLabel(c)}`); return banner({ app: "ScholarHelm JA", title: "Marks saved", body: "They go out with the next progress report." }); }
    if (act === "cls") { S.prCls = arg; if (S.tab !== "a_classes") return go("a_classes"); render(); window.scrollTo(0, 0); return; }
    if (act === "cls-back") { S.prCls = null; render(); window.scrollTo(0, 0); return; }
    if (act === "scroll") { const t = $("#" + arg); if (t) t.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }); return; }
    if (act === "name") return prNameSheet(arg);
    if (act === "add") return prNameSheet(null, Number(arg));
    if (act === "chip") { const i = $("#pr-name"); if (i) { i.value = arg; i.focus(); } return; }
    if (act === "name-save") return prNameSave(arg);
    if (act === "name-del") { const c = prCls(arg); if (!c || prKidsIn(c.id).length) return; PR.classes = PR.classes.filter((x) => x !== c); prSaveNames(); closeSheet(); rerenderKeepScroll(); return banner({ app: "ScholarHelm JA", title: "Class removed", body: `${c.name} is no longer in Grade ${c.grade}.` }); }
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest("#reset")) { try { localStorage.removeItem(PR_KEY); } catch (_) { /* optional */ } PR = prFresh(); S.prThread = null; S.prCls = null; return; } // Reset Demo puts the primary school back too
    const el = e.target.closest && e.target.closest("[data-pr]"); if (!el) return;
    e.preventDefault(); e.stopPropagation();
    prAct(el, e);
  }, true);
  document.addEventListener("input", (e) => {
    const t = e.target; if (!t.dataset || !t.dataset.prIn) return;
    const [kind, id] = t.dataset.prIn.split(":"), sub = S.prSub && PR_SUBJECTS.includes(S.prSub) ? S.prSub : PR_SUBJECTS[0];
    if (kind === "mark") { const v = Math.max(0, Math.min(100, Math.round(Number(t.value)))); if (t.value === "" || isNaN(v)) return; PR.marks[id][sub] = v; const g = $("#prg-" + id); if (g) g.innerHTML = prGradePill(v); }
    if (kind === "com") PR.comments[id][sub] = t.value;
    if (kind === "overall") PR.overall[id] = { text: t.value, at: todayISO() };
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "pr-sub") { S.prSub = t.value; rerenderKeepScroll(); }
    if (t.id === "pr-send-who") { const kids = prKidsIn(prMyClass().id), b = $("#pr-send-go span"), k = t.value !== "all" && prKid(t.value);
      if (b) b.textContent = k ? `Send to ${first(k.name)}'s parents` : `Send to ${prPl(prFams(kids), "family", "families")}`; }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && e.target.id === "pr-msg") { e.preventDefault(); const b = $('[data-pr^="msg-send:"]'); if (b) b.click(); } });
  // Segmented controls: which child (parent) and the register (teacher).
  const prOnSeg0 = onSeg;
  onSeg = function (name, key, v) {
    if (name === "pr-kid") { S.prKid = v; return rerenderKeepScroll(); }
    if (name === "pr-reg") { const t = PR.today[key] || (PR.today[key] = {}); t.st = v; t.at = v === "absent" ? "" : t.at || fmtTime(new Date()); const tl = $(".pr-tally span"); if (tl) { const kids = prKidsIn(prMyClass().id), n = (x) => kids.filter((k) => (PR.today[k.id] || {}).st === x).length; tl.innerHTML = `<b style="color:var(--green-ink)">${n("present")}</b> present · <b style="color:var(--orange-ink)">${n("late")}</b> late · <b style="color:var(--red-ink)">${n("absent")}</b> absent`; } return; }
    return prOnSeg0(name, key, v);
  };
  // Signing out of a primary version returns to the role picker like any other.
  const prSignOut0 = signOut;
  signOut = function () { const was = S.role; prSignOut0(); if (isPrimRole(was)) { S.prThread = null; S.prCls = null; S.prKid = null; S.lastRole = PR_BASE[was]; render(); } };
  // The navbar names the school you are in.
  const PR_NAV0 = ($(".nav-school") || {}).textContent;
  const prRender0 = render;
  render = function () {
    if (!isPrimRole() && S.prThread) S.prThread = null;
    prRender0();
    const ns = $(".nav-school"); if (ns) { const want = isPrimRole() ? PRIM_SCHOOL.name : PR_NAV0; if (want && ns.textContent !== want) ns.textContent = want; }
  };
  // Leaving the Messages or Classes tab forgets the open thread or class.
  const prGo0 = go;
  go = function (tab, back) { if (isPrimRole() && tab !== S.tab) { if (!/_msgs$/.test(tab)) S.prThread = null; if (tab !== "a_classes") S.prCls = null; } return prGo0(tab, back); };

  // ---------- Demo accounts: the three primary-school logins ----------
  const prDemoAcc0 = demoAccounts;
  demoAccounts = function () {
    prDemoAcc0();
    const list = $(".demo-acc-sheet .demo-acc-list"); if (!list) return;
    const kp = PR.parents.find((p) => p.phone === "876-555-0170"), t = PR.teachers.find((x) => x.staffId === "DPS-3B"), code = (x) => `<code>${esc(x)}</code>`;
    const rows = [
      ["prim-parent", "Parent · Demo Primary", `${kp.name}, mother of Amani (${prLabel(prCls("p3b") || PR.classes[0])}) and Jaheim`, `Phone ${code(kp.phone)}, then the code shown on screen.`],
      ["prim-teacher", "Teacher · Demo Primary", `${t.name}, class teacher`, `Staff ID ${code(t.staffId)}, PIN ${code(STAFF_PIN)}.`],
      ["prim-admin", "Admin · Demo Primary", `${PR.admin.name}, ${PR.admin.title}`, `Admin ID ${code(PR.admin.adminId)}, PIN ${code(ADMIN_PIN)}, then the code shown on screen.`],
    ];
    list.insertAdjacentHTML("afterend", `<div class="list-caption pr-acc-cap">Demo Primary School · grades 1 to 6</div><span class="sub pr-small">Primary children don't sign in. Parents, class teachers and the school admin do.</span>
      <div class="card list demo-acc-list">${rows.map(([k, role, who, how]) => `<div class="row demo-acc-row"><span class="main"><span class="title">${esc(role)}</span><span class="detail">${esc(who)}</span><span class="detail">${how}</span></span><button type="button" class="btn tinted small" data-demo-acc="${k}" aria-label="Use the ${esc(role)} demo account">Use</button></div>`).join("")}</div>`);
  };
  const prUseDemo0 = useDemo;
  useDemo = function (k) {
    if (k === "prim-parent") return primEnter("pparent", PR.parents.find((p) => p.phone === "876-555-0170").id);
    if (k === "prim-teacher") return primEnter("pteacher", PR.teachers.find((x) => x.staffId === "DPS-3B").id);
    if (k === "prim-admin") return primEnter("padmin", PR.admin.id);
    return prUseDemo0(k);
  };
