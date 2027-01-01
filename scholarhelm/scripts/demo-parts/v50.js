  // ======== V50 (Friday 1 January 2027): Stage 2, Checkpoints 2 and 3 of the owner's all-in-one prompt ========
  // The same changes as the real app, with invented demo data kept on this phone only.
  //  Checkpoint 2 (readability):
  //   - Parent Home: TODAY AT A GLANCE (attendance and term average), NEEDS YOUR ATTENTION (the first three
  //     things to do, "See all N" on the right) and a framed TEACHER SPOTLIGHT;
  //   - Child Progress: two stat pills ("Attendance: 100%" | "Term trend: -3%") and a SUBJECTS grouped card;
  //   - teacher Messages: name, a student badge and the time on line 1, then a two-line preview;
  //   - Settings and admin People (with the spreadsheet import): one sentence and a "How this works" accordion.
  //   Screen titles stay 22 px (owner decisions 340 and 343). Type and hairlines are in v50.css.
  //  Checkpoint 3 (store launch):
  //   1. Alert choices (Attendance, Grades, Homework; Urgent always on) and Quiet hours with a start and end;
  //   2. the meeting times as grouped pills (v50.css restyles the existing slot grid);
  //   3. Uniform and booklist per grade (sample items; a real school's list is "[Owner to fill in: ...]");
  //   4. the student's digital ID card (crest, name, grade, ID, the permanent parent-code QR; initials, no
  //      photo) and the PEP / CSEC / CAPE revision checklist (sample topics);
  //   5. class notices that can be scheduled and marked urgent, with "Read by N of M", and a comment bank on
  //      Report comments.
  // Every name and value a person types is shown through esc().
  const V50S = V49S;
  const V50_ICON = {
    shirt: '<path d="M8 4l4 2 4-2 4 3-2 4h-2v9H8v-9H6L4 7z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20"/>',
    pencil: '<path d="M4 20l4-1 11-11-3-3L5 16zM14 6l3 3"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    siren: '<path d="M7 18v-6a5 5 0 0 1 10 0v6M5 18h14v3H5zM12 3v2M4.5 6l1.5 1.5M19.5 6 18 7.5"/>',
    id: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="12" r="2.5"/><path d="M14 10h4M14 14h4"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
    bag: '<path d="M6 8h12l1 13H5zM9 8V6a3 3 0 0 1 6 0v2"/>',
    megaphone: '<path d="M3 10v4h4l8 5V5L7 10zM18 9a4 4 0 0 1 0 6"/>',
    quote: '<path d="M7 17h3l2-4V7H6v6h3M14 17h3l2-4V7h-6v6h3"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
  };
  const v50Ic = (n, size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${V50_ICON[n] || ""}</svg>`;
  const v50Badge = (n, tone = "") => `<span class="v50-badge"${tone ? ` data-tone="${tone}"` : ""} aria-hidden="true">${v50Ic(n)}</span>`;
  const v50Head = (title, right = "", id = "") => `<div class="group-head v50-head"><h2 class="group-title"${id ? ` id="${id}"` : ""}>${title}</h2>${right ? `<span class="v50-head-right">${right}</span>` : ""}</div>`;
  const v50How = (summary, body) => `<div class="v50-how" data-v50-how="">${summary ? `<p class="v50-summary">${summary}</p>` : ""}<details class="v50-acc"><summary>How this works<span class="v50-acc-chev">${v50Ic("chev", 16)}</span></summary><div class="v50-acc-body">${body}</div></details></div>`;
  const v50Seg = (name, label, opts, val) => `<fieldset class="v50-seg" data-v50-seg="${name}"><legend class="sr-only">${label}</legend>${opts.map(([v, l]) => `<label class="v50-seg-opt" data-on="${v === val}"><input type="radio" name="v50-${name}" value="${v}" ${v === val ? "checked" : ""}><span>${l}</span></label>`).join("")}</fieldset>`;
  const v50Long = (ms) => { const d = new Date(ms); return `${fmtDate(jmISO(ms), true)}, ${fmtTime(d)}`; };

  // =====================================================================
  // Checkpoint 2: Parent Home
  // =====================================================================
  const v50Home0 = v27Home;
  v27Home = function () {
    const h = v50Home0.apply(this, arguments);
    if (S.role !== "parent") return h;
    const k = v27Kid(); if (!k) return h;
    let d = null; try { d = v29Data(k); } catch (_) { d = null; }
    const att = d && d.att != null ? d.att : (() => { try { return attPct(k); } catch (_) { return null; } })();
    const avg = d && d.avg != null ? d.avg : null;
    const ga = att == null ? null : v26Grade(att), gv = avg == null ? null : v26Grade(avg);
    const tile = (key, label, icon, val, g, attrs) => `<button type="button" class="v50-tile" data-glance="${key}" ${attrs}>
        <span class="v50-tile-top">${v50Badge(icon)}<span class="v50-tile-label">${label}</span></span>
        <span class="v50-tile-num" ${g ? `style="color:${g.ink}"` : ""}>${val == null ? "Not yet" : val + "%"}</span>${g ? `<span class="v50-tile-word" style="color:${g.ink}">${g.word}</span>` : ""}</button>`;
    const glance = `<section class="v50-home-sec" data-home-glance="" aria-labelledby="v50-glance-h">${v50Head("Today at a glance", "", "v50-glance-h")}
      <div class="v50-glance">${tile("attendance", "Attendance this term", "cal", att, ga, `data-go="child" data-kid="${k.id}"`)}${tile("average", "Term average", "trend", avg, gv, 'data-go="grades"')}</div></section>`;
    let list = []; try { list = v13Todo(myKids()); } catch (_) { list = []; }
    const attention = list.length ? `<section class="v50-home-sec" data-home-attention="" aria-labelledby="v50-attn-h">${v50Head("Needs your attention",
      `<button type="button" class="v50-seeall" data-things="" aria-label="See all ${list.length}: ${list.length === 1 ? "1 thing" : list.length + " things"} to do">See all ${list.length}${v50Ic("chev", 14).replace("M6 9l6 6 6-6", "M9 6l6 6-6 6")}</button>`, "v50-attn-h")}
      <div class="v50-group v13-tasks">${list.slice(0, 3).map(v13Task).join("")}</div></section>` : "";
    return h.replace(/<button type="button" class="v27-quiet" data-things="">[\s\S]*?<\/button>/, glance + attention);
  };
  // The Spotlight card gets a TEACHER SPOTLIGHT header and a champagne quote badge.
  const v50Note0 = v27NoteCard;
  v27NoteCard = function (k) {
    const h = v50Note0.apply(this, arguments);
    if (S.role !== "parent") return h;
    const s = h.indexOf('<div class="v49-spot"'); if (s < 0) return h;
    const e = h.indexOf("</span></span></div>", s); if (e < 0) return h;
    const end = e + "</span></span></div>".length;
    return h.slice(0, s) + `<section class="v50-spot-sec" aria-labelledby="v50-spot-h">${v50Head("Teacher spotlight", "", "v50-spot-h")}<div class="v50-spot-frame"><span class="v50-quote" aria-hidden="true">${v50Ic("quote", 14)}</span>${h.slice(s, end)}</div></section>` + h.slice(end);
  };

  // =====================================================================
  // Checkpoint 2: Child Progress
  // =====================================================================
  const v50Prog0 = v29Progress;
  v29Progress = function (k) {
    const h = v50Prog0.apply(this, arguments);
    let d = null; try { d = v29Data(k); } catch (_) { d = null; }
    if (!d) return h;
    const ga = d.att == null ? null : v26Grade(d.att);
    const trend = d.trend == null ? null : d.trend > 0 ? `+${d.trend}%` : d.trend < 0 ? `\u2212${-d.trend}%` : "Steady";
    const pill = (key, label, val, colour) => `<span class="v50-stat" data-stat-pill="${key}"><span class="v50-stat-label">${label}:</span><span class="v50-stat-val"${colour ? ` style="color:${colour}"` : ""}>${val}</span></span>`;
    const pills = `<p class="v50-stats" data-progress-line="">${d.att == null ? "" : pill("attendance", "Attendance", d.att + "%", ga && ga.ink)}${trend == null ? "" : pill("trend", "Term trend", trend)}</p>`;
    let out = h.replace(/<p class="v29-line" data-progress-line="">[^<]*<\/p>/, pills);
    const s = out.indexOf('<ul class="v29-list" data-subjects=""');
    if (s >= 0) {
      const e = out.indexOf("</ul>", s) + 5;
      out = out.slice(0, s) + `<section class="v50-subjects" aria-labelledby="v50-subj-h">${v50Head("Subjects", '<span class="v50-hint">Tap for SBA &amp; tests</span>', "v50-subj-h")}<div class="v50-group">${out.slice(s, e)}</div></section>` + out.slice(e);
    }
    return out;
  };

  // =====================================================================
  // Checkpoint 2: teacher Messages (name, student badge, time; then two lines of preview)
  // =====================================================================
  const v50Conv0 = v22ConvRows;
  v22ConvRows = function (list, side) {
    if (side !== "staff" || !list.length) return v50Conv0.apply(this, arguments);
    return `<div class="card list v50-msgs">${list.slice().sort((a, b) => b.msgs[b.msgs.length - 1].at - a.msgs[a.msgs.length - 1].at).map((c) => {
      const last = c.msgs[c.msgs.length - 1], k = findStudent(c.kid), who = (S.parents.find((p) => p.id === c.parentId) || {}).name || "Parent", un = c.unreadStaff;
      return `<button class="convo v50-convo" data-v22="msg-open:${esc(c.id)}" data-conversation=""><span class="avatar" style="--av:${avColor(who)}">${esc(initials(who))}</span>
        <span class="v50-convo-main"><span class="v50-convo-l1"><b>${esc(who)}</b>${k ? `<span class="v50-kid-badge" data-student-badge="">${esc(first(k.name))}</span>` : ""}<time>${fmtTime(new Date(last.at))}</time></span>
        <span class="v50-convo-prev"><b>${esc(c.subject)}</b> · ${last.from === "staff" ? "You: " : ""}${esc(last.body)}</span></span>
        <span class="v50-convo-end">${un ? '<span class="unread-dot"></span>' : ""}${I.chev}</span></button>`; }).join("")}</div>`;
  };

  // =====================================================================
  // Checkpoint 2: admin People and the spreadsheet import
  // =====================================================================
  const v50People0 = v21PeopleHtml;
  v21PeopleHtml = function () {
    let h = v50People0.apply(this, arguments);
    h = h.replace('<section class="group"><div class="group-head"><span class="group-title">Invite a parent</span></div>',
      v50How("Invite parents and give each one a set-up code.", "<p>A set-up code lets a parent make their own account and links them to their child. Each code works once and runs out after 7 days.</p><p>Locked accounts open again here after a parent asks the office.</p>") + "$&");
    h = h.replace('<section class="group"><div class="group-head"><span class="group-title">Import from a spreadsheet</span></div>',
      "$&" + v50How("Paste rows from a spreadsheet to invite many parents at once.", "<p>One row per parent: first name, last name, email, student number.</p><ul><li>Nothing is saved until you check the rows and tap Make Accounts.</li><li>A row with a student number the school does not have is left out and listed.</li><li>Each parent gets their own set-up code.</li></ul>"));
    return h;
  };

  // =====================================================================
  // Checkpoint 3, item 1: alert choices and quiet hours (Settings)
  // =====================================================================
  const v50Alerts = () => Object.assign({ attendance: true, grades: true, homework: true, quiet: false, from: "21:00", to: "06:00" }, V50S.get("sc-v50-alerts", {}));
  function v50AlertsHtml() {
    const a = v50Alerts();
    const sw = (key, icon, title, detail, on, dis) => `<label class="row v50-sw-row"><span class="lbl">${v50Badge(icon)}<span class="main"><span class="title">${title}</span><span class="detail">${detail}</span></span></span><input type="checkbox" class="switch" data-v50-alert="${key}" ${on ? "checked" : ""} ${dis ? "disabled" : ""} aria-label="${title}"></label>`;
    const hours = Array.from({ length: 48 }, (_, i) => { const hh = String(Math.floor(i / 2)).padStart(2, "0"), mm = i % 2 ? "30" : "00", v = `${hh}:${mm}`; return [v, fmtTime(new Date(`2027-01-01T${v}:00-05:00`))]; });
    const sel = (key, label, val) => `<label class="frow"><span>${label}</span><select class="ios" data-v50-alert-time="${key}">${hours.map(([v, l]) => `<option value="${v}" ${v === val ? "selected" : ""}>${l}</option>`).join("")}</select></label>`;
    return `<section class="group v50-alerts" data-alert-choices="">${v50Head("Alert choices")}
      <div class="card list">${sw("attendance", "cal", "Attendance", "Absent, late and register alerts", a.attendance)}${sw("grades", "trend", "Grades", "New marks and reports", a.grades)}${sw("homework", "book", "Homework", "New homework and feedback", a.homework)}${sw("urgent", "siren", "Urgent", "Always on: safety and school closures", true, true)}</div></section>
      <section class="group v50-alerts" data-quiet-hours="">${v50Head("Quiet hours")}
      <div class="card list">${sw("quiet", "moon", "Quiet hours", "Only urgent alerts come through", a.quiet)}${a.quiet ? sel("from", "From", a.from) + sel("to", "To", a.to) : ""}</div>
      ${v50How("", "<p>Alerts you turn off are kept, not deleted. Urgent alerts always come through, even in quiet hours.</p><p>Times are Jamaica time. This preview keeps your choices on this phone only.</p>")}</section>`;
  }
  document.addEventListener("change", (e) => {
    const t = e.target; if (!t || !t.closest) return;
    const sw = t.closest("[data-v50-alert]"), tm = t.closest("[data-v50-alert-time]");
    if (!sw && !tm) return;
    e.stopImmediatePropagation();
    const a = v50Alerts();
    if (sw) { if (sw.dataset.v50Alert === "urgent") { sw.checked = true; return; } a[sw.dataset.v50Alert] = sw.checked; }
    if (tm) a[tm.dataset.v50AlertTime] = tm.value;
    if (a.from === a.to) { banner({ app: "ScholarHelm JA", title: "Choose two different times", body: "Quiet hours need a start and an end." }); return; }
    V50S.set("sc-v50-alerts", a);
    if (sw && sw.dataset.v50Alert === "quiet") rerenderKeepScroll();
  }, true);

  // =====================================================================
  // Checkpoint 3, item 3: Uniform and booklist
  // =====================================================================
  const V50_SUPPLIES = [
    ["uniform", "School shirt or blouse", "Sample item. [Owner to fill in: the school's own uniform list]"],
    ["uniform", "Skirt or trousers in the school colour", "Sample item"],
    ["uniform", "Black school shoes", "Sample item"],
    ["uniform", "Physical education kit", "Sample item"],
    ["book", "Mathematics textbook", "Sample title. [Owner to fill in: the school's booklist]"],
    ["book", "English Language textbook", "Sample title"],
    ["book", "Atlas", "Sample title"],
    ["stationery", "Exercise books, 6", "Sample item"],
    ["stationery", "Geometry set and calculator", "Sample item"],
  ];
  const V50_KIND = { uniform: ["Uniform", "shirt"], book: ["Books", "book"], stationery: ["Stationery", "pencil"] };
  const v50Extra = () => V50S.get("sc-v50-supply-extra", {});
  function v50Items(grade) {
    const extra = v50Extra()[grade] || [];
    return [...V50_SUPPLIES.map(([kind, item, detail], i) => ({ id: `g${grade}-${i}`, kind, item: kind === "book" && /textbook/.test(item) ? `${item} for Grade ${grade}` : item, detail })), ...extra];
  }
  const v50GradeOf = (k) => { const g = Number(v27Grade(k)); return Number.isFinite(g) && g > 0 ? g : null; };
  function v50SuppliesHtml() {
    if (S.role === "admin") {
      const g = S.v50SupGrade || 7, items = v50Items(g);
      return `${toolIntro(v50Ic("bag", 22), "Uniform and booklist", "The list for each grade that families see. They tick what they have; you never see their ticks.")}
        <label class="field"><span class="field-label">Grade</span><select class="ios" data-v50-sup-grade="">${Array.from({ length: 13 }, (_, i) => i + 1).map((n) => `<option value="${n}" ${n === g ? "selected" : ""}>Grade ${n}</option>`).join("")}</select></label>
        <section class="group">${v50Head(`Grade ${g} list`, `<span class="v50-count">${items.length}</span>`)}<div class="card list">${items.map((it) => `<div class="row v50-row">${v50Badge(V50_KIND[it.kind][1])}<span class="main"><span class="title">${esc(it.item)}</span><span class="detail">${V50_KIND[it.kind][0]}${it.detail ? " · " + esc(it.detail) : ""}</span></span>${it.mine ? `<button type="button" class="v50-icon-btn" data-v50-sup-del="${esc(it.id)}" aria-label="Remove ${esc(it.item)}">${v50Ic("trash")}</button>` : ""}</div>`).join("")}</div></section>
        <section class="group">${v50Head("Add an item")}<form id="v50-sup-form" class="card list form-card">${v50Seg("supkind", "Kind of item", [["uniform", "Uniform"], ["book", "Books"], ["stationery", "Stationery"]], S.v50SupKind || "uniform")}
          <label class="frow"><span>Item</span><input class="ios" name="item" maxlength="120" autocomplete="off"></label><label class="frow"><span>Detail</span><input class="ios" name="detail" maxlength="200" placeholder="Optional" autocomplete="off"></label>
          <div class="form-error" id="v50-sup-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">Add to the List</button></form></section>`;
    }
    const kids = S.role === "student" ? [findStudent(S.me)].filter(Boolean) : myKids();
    const k = kids.find((x) => x.id === S.v50SupKid) || kids[0]; if (!k) return `<div class="card"><div class="empty">No children linked yet.</div></div>`;
    const g = v50GradeOf(k), items = g ? v50Items(g) : [], ticks = V50S.get("sc-v50-ticks", {}), mine = ticks[k.id] || [];
    const have = items.filter((i) => mine.includes(i.id)).length;
    return `${toolIntro(v50Ic("bag", 22), "Uniform and booklist", "Tick what you already have for each child.")}
      ${kids.length > 1 ? `<div class="chips" role="group" aria-label="Choose a child">${kids.map((x) => `<button type="button" class="chip" data-v50-sup-kid="${x.id}" aria-pressed="${x.id === k.id}">${esc(first(x.name))}</button>`).join("")}</div>` : ""}
      <p class="v50-stats"><span class="v50-stat"><span class="v50-stat-label">Grade:</span><span class="v50-stat-val">${g || "-"}</span></span><span class="v50-stat" data-stat-pill="supply-ready"><span class="v50-stat-label">Ready:</span><span class="v50-stat-val">${have} of ${items.length}</span></span></p>
      ${Object.keys(V50_KIND).map((kind) => { const rows = items.filter((i) => i.kind === kind); if (!rows.length) return "";
        return `<section class="group">${v50Head(V50_KIND[kind][0], `<span class="v50-count">${rows.filter((r) => mine.includes(r.id)).length}/${rows.length}</span>`)}<div class="card list">${rows.map((it) => `<label class="row v50-row v50-check" data-supply-item="${esc(it.item)}">${v50Badge(V50_KIND[kind][1])}<span class="main"><span class="title">${esc(it.item)}</span>${it.detail ? `<span class="detail">${esc(it.detail)}</span>` : ""}</span><input type="checkbox" class="v50-box" data-v50-tick="${esc(it.id)}" data-kid="${k.id}" ${mine.includes(it.id) ? "checked" : ""}></label>`).join("")}</div></section>`; }).join("")}
      ${v50How("", "<p>The school keeps this list. Your ticks are saved for each child on this phone; only your family sees them.</p><p>Buy from any shop you like. Ask the school office if something on the list is not clear.</p>")}`;
  }

  // =====================================================================
  // Checkpoint 3, item 4: the student ID card and the revision checklist
  // =====================================================================
  function v50IdHtml() {
    const k = findStudent(S.me); if (!k) return `<div class="card"><div class="empty">No student record found.</div></div>`;
    const sch = schoolById(k.schoolId) || HOME, code = v31Code(k), g = v50GradeOf(k);
    return `<div class="v50-id" data-id-card="" role="group" aria-label="Student ID card for ${esc(k.name)}">
        <div class="v50-id-head"><span class="v50-id-crest" data-crest="">${V27_CAP}</span><span><b class="v50-id-school">${esc(sch.name || "")}</b><span class="v50-id-kind">Student ID</span></span></div>
        <div class="v50-id-body"><span class="v50-id-av v26-avatar-gold" aria-hidden="true">${esc(v27Initials(k.name))}</span>
          <div class="v50-id-main"><p class="v50-id-name" data-id-name="">${esc(k.name)}</p>
            <dl class="v50-id-facts"><div><dt>Grade</dt><dd>${g || "-"}</dd></div><div><dt>Class</dt><dd>${esc(cname(k.classId))}</dd></div><div><dt>ID</dt><dd data-id-number="">${esc(k.no || "-")}</dd></div></dl></div></div>
        <div class="v50-id-qr"><div class="v31-qr" role="img" aria-label="QR code of your parent code, ${esc(code)}" data-parent-qr="${esc(code)}">${v31Qr(code)}</div><p class="v50-id-code" data-id-code="">${esc(code)}</p></div>
      </div>
      <p class="footnote">The QR is your parent code. Show it only to school staff or your own parent or guardian.</p>
      ${v50How("", "<p>The card shows your initials, not a photo.</p><p>Your ID number comes from the school office. If anything is wrong, tell the office.</p>")}`;
  }
  const V50_TOPICS = {
    PEP: [["Mathematics", ["Number and place value", "Fractions and decimals", "Measurement", "Geometry", "Data and graphs"]], ["Language Arts", ["Reading for meaning", "Grammar", "Spelling and vocabulary", "Writing a story"]], ["Science", ["Living things", "Materials", "Energy and forces"]], ["Social Studies", ["Jamaica and its parishes", "Our government", "Caribbean neighbours"]]],
    CSEC: [["Mathematics", ["Number theory", "Algebra", "Geometry and trigonometry", "Statistics", "Sets", "Consumer arithmetic"]], ["English A", ["Summary writing", "Comprehension", "Argumentative essay", "Short story"]], ["Biology", ["Cells", "Nutrition", "Ecology", "Reproduction"]], ["Caribbean History", ["Indigenous peoples", "Emancipation", "Movements towards independence"]]],
    CAPE: [["Pure Mathematics", ["Functions", "Calculus", "Series and sequences", "Complex numbers"]], ["Communication Studies", ["Gathering and processing information", "Language and community", "Speaking and writing"]], ["Caribbean Studies", ["Caribbean society and culture", "Issues in Caribbean development", "Research project"]]],
  };
  const v50Exam = (g) => (!g ? null : g <= 6 ? "PEP" : g <= 11 ? "CSEC" : "CAPE");
  const v50Key = (exam, sub, t) => `${exam}-${sub}-${t}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function v50RevHtml() {
    const kids = S.role === "student" ? [findStudent(S.me)].filter(Boolean) : myKids();
    const k = kids.find((x) => x.id === S.v50RevKid) || kids[0]; if (!k) return `<div class="card"><div class="empty">No children linked yet.</div></div>`;
    const exam = v50Exam(v50GradeOf(k)); if (!exam) return `<div class="card"><div class="empty">${esc(first(k.name))} is not in a class yet.</div></div>`;
    const done = (V50S.get("sc-v50-rev", {})[k.id]) || [], subs = V50_TOPICS[exam], all = subs.flatMap(([s, ts]) => ts.map((t) => v50Key(exam, s, t)));
    return `${toolIntro(v50Ic("list", 22), "Revision checklist", "Tick each topic once it is revised.")}
      ${kids.length > 1 ? `<div class="chips" role="group" aria-label="Choose a child">${kids.map((x) => `<button type="button" class="chip" data-v50-rev-kid="${x.id}" aria-pressed="${x.id === k.id}">${esc(first(x.name))}</button>`).join("")}</div>` : ""}
      <p class="v50-stats"><span class="v50-stat" data-stat-pill="revision-exam"><span class="v50-stat-label">Exam:</span><span class="v50-stat-val">${exam}</span></span><span class="v50-stat"><span class="v50-stat-label">Revised:</span><span class="v50-stat-val">${all.filter((x) => done.includes(x)).length} of ${all.length}</span></span></p>
      <p class="footnote" data-sample-note="">Sample topics for now. [Owner to fill in: the official syllabus topics for each subject.]</p>
      ${subs.map(([s, ts]) => { const keys = ts.map((t) => v50Key(exam, s, t)); return `<section class="group">${v50Head(esc(s), `<span class="v50-count">${keys.filter((x) => done.includes(x)).length}/${keys.length}</span>`)}<div class="card list">${ts.map((t, i) => `<label class="row v50-row v50-check" data-topic="${keys[i]}"><span class="main"><span class="title">${esc(t)}</span></span><input type="checkbox" class="v50-box" data-v50-rev="${keys[i]}" data-kid="${k.id}" ${done.includes(keys[i]) ? "checked" : ""}></label>`).join("")}</div></section>`; }).join("")}
      ${v50How("", "<p>The exam follows the grade: PEP up to Grade 6, CSEC from Grade 7 to 11, CAPE in Grades 12 and 13.</p><p>Ticks are saved for each child on this phone. Only your family sees them.</p>")}`;
  }

  // =====================================================================
  // Checkpoint 3, item 5: class notices (scheduled, urgent, read counts) and the comment bank
  // =====================================================================
  function v50Notices() {
    let list = V50S.get("sc-v50-notices", null);
    if (!list) {
      const sk = v49Kid("Shanique Williams"), cls = sk ? getClass(sk.classId) : activeClasses()[0], kids = cls ? S.students.filter((s) => s.classId === cls.id) : [];
      const now = Date.now();
      list = cls ? [
        { id: "vn1", classId: cls.id, title: "Early pick-up on Friday", body: "School closes at noon for staff training. Please collect your child at 12:00.", at: now - 3 * 3600e3, urgent: true, by: "Mr. Campbell", reads: kids.slice(0, Math.max(1, Math.floor(kids.length * 0.6))).map((x) => x.id) },
        { id: "vn2", classId: cls.id, title: "Sports day reminder", body: "Sports day is next week. Students wear house colours.", at: now + 2 * 864e5, urgent: false, by: "Mr. Campbell", reads: [] },
      ] : [];
      V50S.set("sc-v50-notices", list);
    }
    return list;
  }
  function v50NoticesHtml() {
    const list = v50Notices(), now = Date.now();
    if (S.role === "parent") {
      const kids = myKids(), mine = list.filter((n) => n.at <= now && kids.some((k) => k.classId === n.classId)).sort((a, b) => b.at - a.at);
      return `${toolIntro(v50Ic("megaphone", 22), "Class notices", "From your children's teachers. Tap Got it on urgent ones so the teacher knows you have read it.")}
        ${mine.length ? `<div class="card list">${mine.map((n) => { const kid = kids.find((k) => k.classId === n.classId), read = kid && n.reads.includes(kid.id);
          return `<div class="row v50-row v50-notice">${v50Badge(n.urgent ? "siren" : "megaphone", n.urgent ? "urgent" : "")}<span class="main"><span class="title">${esc(n.title)}${n.urgent ? '<span class="v49-pill r">Urgent</span>' : ""}</span><span class="detail">${esc(n.body)}</span><span class="detail">${v50Long(n.at)} · ${esc(n.by)}</span></span>${n.urgent ? (read ? '<span class="v49-pill g">Read</span>' : `<button type="button" class="btn filled small" data-v50-got="${esc(n.id)}" data-kid="${kid ? kid.id : ""}">Got It</button>`) : ""}</div>`; }).join("")}</div>` : `<div class="card"><div class="empty">No notices yet.</div></div>`}`;
    }
    const cls = activeClasses(), later = list.filter((n) => n.at > now).sort((a, b) => a.at - b.at), sent = list.filter((n) => n.at <= now).sort((a, b) => b.at - a.at);
    const when = S.v50When || "now";
    return `${toolIntro(v50Ic("megaphone", 22), "Class notices", "Post now or schedule for later. Urgent notices show how many families have read them.")}
      <form id="v50-notice-form" class="card list form-card"><label class="frow"><span>Class</span><select class="ios" name="cls">${cls.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></label>
        <label class="frow"><span>Title</span><input class="ios" name="title" maxlength="120" autocomplete="off"></label>
        <label class="field"><span class="field-label">Notice</span><textarea class="ios" name="body" rows="3" maxlength="1000"></textarea></label>
        ${v50Seg("when", "When", [["now", "Post now"], ["later", "Schedule"]], when)}
        ${when === "later" ? `<label class="frow"><span>Goes out on</span><input class="ios" type="datetime-local" name="at" data-notice-at=""></label>` : ""}
        <label class="row v50-sw-row"><span class="lbl">${v50Badge("siren", "urgent")}<span class="main"><span class="title">Urgent</span><span class="detail">Shows a read count, and comes through in quiet hours</span></span></span><input type="checkbox" class="switch" name="urgent" aria-label="Urgent"></label>
        <div class="form-error" id="v50-notice-error" role="alert"></div><button class="btn filled small" type="submit" style="margin:8px 12px 12px">${when === "later" ? "Schedule" : "Post"}</button></form>
      ${later.length ? `<section class="group" data-scheduled="">${v50Head("Scheduled", `<span class="v50-count">${later.length}</span>`)}<div class="card list">${later.map((n) => `<div class="row v50-row">${v50Badge("cal", "gold")}<span class="main"><span class="title">${esc(n.title)}${n.urgent ? '<span class="v49-pill r">Urgent</span>' : ""}</span><span class="detail">Goes out ${v50Long(n.at)} · ${esc(cname(n.classId))}</span></span></div>`).join("")}</div></section>` : ""}
      <section class="group">${v50Head("Sent", `<span class="v50-count">${sent.length}</span>`)}<div class="card list">${sent.length ? sent.map((n) => { const m = S.students.filter((s) => s.classId === n.classId).length;
        return `<div class="row v50-row">${v50Badge(n.urgent ? "siren" : "megaphone", n.urgent ? "urgent" : "")}<span class="main"><span class="title">${esc(n.title)}${n.urgent ? '<span class="v49-pill r">Urgent</span>' : ""}</span><span class="detail">${v50Long(n.at)} · ${esc(cname(n.classId))}</span>${n.urgent ? `<span class="detail v50-receipt" data-receipt="">Read by ${n.reads.length} of ${m} families</span>` : ""}</span></div>`; }).join("") : `<div class="empty">Nothing sent yet.</div>`}</div></section>`;
  }
  const V50_BANK0 = [
    ["strength", "{name} works carefully and takes pride in neat, accurate work."], ["strength", "{name} explains ideas clearly and helps classmates."],
    ["effort", "{name} tries hard in every lesson and never gives up on a difficult question."], ["effort", "{name} would do even better by handing in homework on time."],
    ["next_step", "Next term, {name} should practise long division a little each week."], ["next_step", "Next term, {name} should read for fifteen minutes every evening."],
    ["general", "A pleasant, respectful member of the class. Well done this term."],
  ];
  const V50_CATS = [["strength", "Strengths"], ["effort", "Effort"], ["next_step", "Next steps"], ["general", "General"]];
  const v50Bank = () => V50S.get("sc-v50-bank", V50_BANK0.map(([c, b], i) => ({ id: "cb" + i, cat: c, body: b, mine: false })));
  function v50BankHtml() {
    const cat = S.v50Cat || "strength", rows = v50Bank().filter((x) => x.cat === cat), who = S.v50CmKid ? findStudent(S.v50CmKid) : null;
    const fill = (b) => b.replace(/\{name\}/g, who ? first(who.name) : "{name}");
    return `<section class="group v50-bank" data-comment-bank="">${v50Head("Comment bank", `<span class="v50-count">${v50Bank().length}</span>`)}
      <div class="card pad v50-bank-body"><p class="v50-summary">${who ? `Tap a comment to add it to ${esc(first(who.name))}'s report.` : "Tap in a student's comment box, then tap a comment to add it."}</p>
        ${v50Seg("cbcat", "Kind of comment", V50_CATS, cat)}
        <ul class="v50-bank-list">${rows.map((x) => `<li><button type="button" class="v50-bank-chip" data-v50-bank="${esc(x.id)}" data-bank-comment="">${v50Ic("plus", 16)}<span>${esc(fill(x.body))}</span></button>${x.mine ? `<button type="button" class="v50-icon-btn" data-v50-bank-del="${esc(x.id)}" aria-label="Delete from the bank: ${esc(x.body)}">${v50Ic("trash")}</button>` : ""}</li>`).join("") || '<li class="sub">No comments of this kind yet.</li>'}</ul>
        <form id="v50-bank-form" class="v50-bank-form"><label class="field"><span class="field-label">New comment (write {name} for the first name)</span><input class="ios" name="body" maxlength="300" autocomplete="off"></label><button class="btn gray small" type="submit">Save to the Bank</button></form></div></section>`;
  }
  const v50Comments0 = commentsHtml;
  commentsHtml = function () {
    const h = v50Comments0.apply(this, arguments);
    return h.replace('<div class="cm-list">', v50BankHtml() + '<div class="cm-list">');
  };

  // =====================================================================
  // Tools, rows, and the one set of listeners
  // =====================================================================
  Object.assign(TOOL_TITLES, { v50supplies: "Uniform and booklist", v50id: "Student ID card", v50rev: "Revision checklist", v50notices: "Class notices" });
  const v50Tool0 = toolHtml;
  toolHtml = function () { const k = S.tool && S.tool.kind; return k === "v50supplies" ? v50SuppliesHtml() : k === "v50id" ? v50IdHtml() : k === "v50rev" ? v50RevHtml() : k === "v50notices" ? v50NoticesHtml() : k === "comments" ? commentsHtml() : v50Tool0(); };
  // (the tool table keeps the first commentsHtml, so the comment bank is added here)
  const v50Sheet0 = v27Sheet;
  v27Sheet = function () {
    const h = v50Sheet0.apply(this, arguments); if (S.role !== "parent") return h;
    const row = (act, label, extra) => `<button type="button" class="row tap v27-srow" ${act} ${extra}><span class="lbl"><span class="main"><span class="title">${label}</span></span></span>${V27_CHEV}</button>`;
    const add = row('data-tool="v50notices"', "Class notices", 'data-sheet-row="notices"') + row('data-tool="v50supplies"', "Uniform and booklist", 'data-sheet-row="supplies"') + row('data-tool="v50rev"', "Revision checklist", 'data-sheet-row="revision"');
    const i = h.indexOf('data-sheet-row="safety"'); if (i < 0) return h;
    const e = h.indexOf("</button>", i) + 9;
    return h.slice(0, e) + add + h.slice(e);
  };
  const v50Render0 = render;
  render = function () {
    v50Render0.apply(this, arguments);
    const v = $("#view"); if (!v || !S.role || !signedIn(S.role)) return;
    const rows = (list) => list.map(([tool, ic, title, detail]) => v22Row("tool:" + tool, v50Ic(ic), title, detail, "var(--tint)")).join("");
    const group = (title, list, mark) => `<section class="group" ${mark}>${v50Head(title)}<div class="card list tool-rows">${rows(list)}</div></section>`;
    if (S.tab === "v22me" && S.role === "student" && !v.querySelector("[data-v50-me]")) {
      const at = v.querySelector(".tab-space"), html = group("School things", [["v50id", "id", "Student ID card", "Your school ID with your QR code"], ["v50rev", "list", "Revision checklist", "PEP, CSEC or CAPE topics to revise"], ["v50supplies", "bag", "Uniform and booklist", "What you need for your grade"]], 'data-v50-me=""');
      if (at) at.insertAdjacentHTML("beforebegin", html); else v.insertAdjacentHTML("beforeend", html);
    }
    if (S.tab === "v22more" && (S.role === "teacher" || S.role === "admin") && !v.querySelector("[data-v50-more]")) {
      const list = S.role === "admin" ? [["v50supplies", "bag", "Uniform and booklist", "Set the list for each grade"], ["v50notices", "megaphone", "Class notices", "Scheduled and urgent notices, with read counts"]] : [["v50notices", "megaphone", "Class notices", "Post now or schedule, with read counts"]];
      const at = v.querySelector("section.group"), html = group("Notices and lists", list, 'data-v50-more=""');
      if (at) at.insertAdjacentHTML("beforebegin", html); else v.insertAdjacentHTML("beforeend", html);
    }
    if (S.tab === "settings" && !v.querySelector("[data-alert-choices]")) {
      const lt = v.querySelector(".largetitle");
      if (lt && !v.querySelector("[data-v50-how]")) lt.insertAdjacentHTML("afterend", v50How("Choose how the app looks, which alerts you get, and how you sign in.", "<p>Larger text makes every word bigger. High contrast gives darker words and clearer edges, easier in bright sun.</p><p>Alert choices and quiet hours decide which alerts reach you. Urgent safety alerts always come through.</p><p>Changes are kept on this phone.</p>"));
      const heads = [...v.querySelectorAll(".group-title")], rem = heads.find((x) => x.textContent.trim() === "Reminders");
      const host = rem ? rem.closest(".group") : null;
      if (host) host.insertAdjacentHTML("beforebegin", v50AlertsHtml());
      else { const how = v.querySelector("[data-v50-how]"); if (how) how.insertAdjacentHTML("afterend", v50AlertsHtml()); }
    }
  };
  document.addEventListener("focusin", (e) => { const t = e.target.closest && e.target.closest("[data-cm-text]"); if (t) { S.v50CmKid = t.dataset.cmText; const p = document.querySelector(".v50-bank .v50-summary"); const k = findStudent(S.v50CmKid); if (p && k) p.textContent = `Tap a comment to add it to ${first(k.name)}'s report.`; } }, true);
  document.addEventListener("change", (e) => {
    const t = e.target; if (!t || !t.closest) return;
    const seg = t.closest("[data-v50-seg]");
    if (seg) {
      e.stopImmediatePropagation();
      const name = seg.dataset.v50Seg, val = t.value;
      seg.querySelectorAll(".v50-seg-opt").forEach((o) => o.dataset.on = String(o.querySelector("input").value === val));
      if (name === "when") { S.v50When = val; const f = $("#v50-notice-form"), keep = f ? Object.fromEntries(new FormData(f).entries()) : {}; refreshTool(); const g = $("#v50-notice-form"); if (g) { ["title", "body", "cls"].forEach((k) => { if (keep[k] && g.elements[k]) g.elements[k].value = keep[k]; }); } }
      if (name === "supkind") S.v50SupKind = val;
      if (name === "cbcat") { S.v50Cat = val; const b = document.querySelector(".v50-bank"); if (b) b.outerHTML = v50BankHtml(); }
      return;
    }
    const tick = t.closest("[data-v50-tick]"), rev = t.closest("[data-v50-rev]"), grade = t.closest("[data-v50-sup-grade]");
    if (tick) { e.stopImmediatePropagation(); const all = V50S.get("sc-v50-ticks", {}), kid = tick.dataset.kid, l = new Set(all[kid] || []); if (tick.checked) l.add(tick.dataset.v50Tick); else l.delete(tick.dataset.v50Tick); all[kid] = [...l]; V50S.set("sc-v50-ticks", all); refreshTool(); }
    if (rev) { e.stopImmediatePropagation(); const all = V50S.get("sc-v50-rev", {}), kid = rev.dataset.kid, l = new Set(all[kid] || []); if (rev.checked) l.add(rev.dataset.v50Rev); else l.delete(rev.dataset.v50Rev); all[kid] = [...l]; V50S.set("sc-v50-rev", all); refreshTool(); }
    if (grade) { e.stopImmediatePropagation(); S.v50SupGrade = Number(grade.value); refreshTool(); }
  }, true);
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v50-sup-kid],[data-v50-rev-kid],[data-v50-got],[data-v50-bank],[data-v50-bank-del],[data-v50-sup-del]"); if (!t) return;
    e.stopImmediatePropagation();
    if (t.dataset.v50SupKid) { S.v50SupKid = t.dataset.v50SupKid; refreshTool(); return; }
    if (t.dataset.v50RevKid) { S.v50RevKid = t.dataset.v50RevKid; refreshTool(); return; }
    if (t.dataset.v50Got) { const list = v50Notices(), n = list.find((x) => x.id === t.dataset.v50Got); if (n && t.dataset.kid && !n.reads.includes(t.dataset.kid)) n.reads.push(t.dataset.kid); V50S.set("sc-v50-notices", list); refreshTool(); return; }
    if (t.dataset.v50SupDel) { const ex = v50Extra(), g = S.v50SupGrade || 7; ex[g] = (ex[g] || []).filter((x) => x.id !== t.dataset.v50SupDel); V50S.set("sc-v50-supply-extra", ex); audit("Removed an item from the Grade " + g + " list"); refreshTool(); return; }
    if (t.dataset.v50BankDel) { V50S.set("sc-v50-bank", v50Bank().filter((x) => x.id !== t.dataset.v50BankDel)); const b = document.querySelector(".v50-bank"); if (b) b.outerHTML = v50BankHtml(); return; }
    if (t.dataset.v50Bank) {
      const x = v50Bank().find((y) => y.id === t.dataset.v50Bank); if (!x) return;
      const box = (S.v50CmKid && document.querySelector(`[data-cm-text="${S.v50CmKid}"]`)) || document.querySelector("[data-cm-text]"); if (!box) return;
      const k = findStudent(box.dataset.cmText), text = x.body.replace(/\{name\}/g, k ? first(k.name) : "");
      box.value = (box.value.trim() ? box.value.trim() + " " : "") + text;
      box.dispatchEvent(new Event("input", { bubbles: true }));
      box.focus();
    }
  }, true);
  document.addEventListener("submit", (e) => {
    const f = e.target; if (!f || !f.id || !/^v50-/.test(f.id)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = Object.fromEntries(new FormData(f).entries());
    if (f.id === "v50-sup-form") {
      const item = String(v.item || "").trim(); if (item.length < 2) return formError("v50-sup-error", "Type the item first.");
      const ex = v50Extra(), g = S.v50SupGrade || 7; (ex[g] ||= []).push({ id: "x" + Date.now(), kind: S.v50SupKind || "uniform", item, detail: String(v.detail || "").trim(), mine: true });
      V50S.set("sc-v50-supply-extra", ex); audit(`Added ${item} to the Grade ${g} list`); refreshTool();
      banner({ app: "ScholarHelm JA", title: "Added to the list", body: `${item} is on the Grade ${g} list.` });
    }
    if (f.id === "v50-notice-form") {
      const title = String(v.title || "").trim(), body = String(v.body || "").trim();
      if (!title || !body) return formError("v50-notice-error", "Add a title and the notice.");
      let at = Date.now();
      if (S.v50When === "later") {
        if (!v.at) return formError("v50-notice-error", "Choose when the notice goes out.");
        at = Date.parse(v.at + ":00-05:00");
        if (!(at > Date.now()) || at > Date.now() + 60 * 864e5) return formError("v50-notice-error", "Choose a time from now to 60 days ahead.");
      }
      const list = v50Notices(); list.push({ id: "vn" + Date.now(), classId: v.cls, title, body, at, urgent: v.urgent === "on", by: S.role === "admin" ? "The office" : (S.auth.teacher || "Teacher"), reads: [] });
      V50S.set("sc-v50-notices", list); S.v50When = "now"; audit(`${at > Date.now() ? "Scheduled" : "Posted"} a class notice: ${title}`); refreshTool();
      banner({ app: "ScholarHelm JA", title: at > Date.now() ? "Notice scheduled" : "Notice posted", body: at > Date.now() ? `Goes out ${v50Long(at)}.` : `Sent to ${cname(v.cls)}.` });
    }
    if (f.id === "v50-bank-form") {
      const body = String(v.body || "").trim(); if (body.length < 5) return;
      V50S.set("sc-v50-bank", [...v50Bank(), { id: "cbx" + Date.now(), cat: S.v50Cat || "strength", body, mine: true }]);
      const b = document.querySelector(".v50-bank"); if (b) b.outerHTML = v50BankHtml();
    }
  }, true);
