  // ======== V51: Helm AI (owner's all-in-one prompt, Stage 3, Friday 1 January 2027) ========
  // The same as the real app (app/src/helm/ and supabase/functions/helm/): "@Helm" is now "Helm AI"
  // everywhere (button, sheet title, settings), and people can still type "@Helm" in a box to call it.
  // The sheet's header reads "Helm AI · [School name]" with "Assistant" under it, or "Agent" while a
  // tool runs. Everything here is built from this preview's own demo data: no AI service, no key.
  const V51 = { agent: false };
  function v51Header() {
    const el = document.getElementById("v37-sheet"); if (!el) return;
    const h = el.querySelector(".v37-title"); if (!h) return;
    const school = (typeof v13School === "function" && v13School()) || "";
    const title = school ? `Helm AI \u00b7 ${school}` : "Helm AI";
    el.setAttribute("aria-label", title);
    h.innerHTML = `<span class="v51-name">${v37Esc(title)}</span><span class="v51-label" data-helm-label="${V51.agent ? "agent" : "assistant"}">${V51.agent ? "Agent" : "Assistant"}</span>`;
  }
  const v51Open0 = v37Open;
  v37Open = function () { const r = v51Open0.apply(this, arguments); v51Header(); return r; };
  const v51Draw0 = v37Draw;
  v37Draw = function () { const r = v51Draw0.apply(this, arguments); v51Header(); return r; };

  // ---------- Part 2: School knowledge (the same demo documents as supabase/seed/demo.sql) ----------
  // Answers come only from these documents and the person's own demo data. Every document answer shows
  // a source chip ("From: Student Handbook (DEMO) p.5") that opens the document at that page. When
  // nothing matches: "I don't have that yet - ask the school office", with a draft to the office.
  // The search is the same idea as the server's helm_search: words, with Patois and casual spelling
  // turned into plain English first, common words left out; a part counts when at least two of the
  // words (or half of them) are in it.
  const V51_DOCS = [
    { id: "handbook", title: "Student Handbook (DEMO)", kind: "Handbook", pages: [
      [1, "Welcome", ["Welcome to {school}. This handbook is sample text for testing ScholarHelm JA. (DEMO)"]],
      [2, "The school day", ["Gates open at 7:00 am and registration is at 7:45 am. Lessons end at 2:30 pm from Monday to Thursday and at 1:30 pm on Friday. (DEMO times)", "Students who arrive after registration sign the late book at the office. Three late marks in a term means a note home to parents. (DEMO)"]],
      [3, "Absence", ["If your child is absent, send an absence note through ScholarHelm JA on the first day back, or before if you know in advance. A doctor's note is needed after three days of sickness in a row. (DEMO)", "Holidays during term time are not approved. (DEMO)"]],
      [4, "Uniform and appearance", ["Students wear the full school uniform every day: school shirt or blouse, skirt or trousers in the school colour and black school shoes. Physical education kit is worn only on PE days. (DEMO)", "No jewellery except one pair of plain stud earrings. Hair must be neat and in a natural colour. (DEMO)"]],
      [5, "Phones and behaviour", ["Phones stay switched off and in bags during lessons. A phone used in class is kept at the office until a parent collects it. (DEMO)", "Respect, punctuality and kindness are expected of every student. Merits and Spotlights are given for good work and good conduct. (DEMO)"]],
    ] },
    { id: "calendar", title: "Term calendar 2026-2027 (DEMO)", kind: "Term calendar", pages: [
      [null, "Terms", ["Christmas term: Monday 7 September 2026 to Friday 18 December 2026. (DEMO dates)", "Easter term: Wednesday 6 January 2027 to Thursday 1 April 2027. School reopens after the Christmas holiday on Wednesday 6 January 2027. (DEMO dates)", "Summer term: Monday 19 April 2027 to Friday 2 July 2027. (DEMO dates)"]],
      [null, "Holidays and breaks", ["Christmas holiday: Monday 21 December 2026 to Tuesday 5 January 2027. (DEMO dates)", "Mid-term break: Monday 22 February 2027 to Friday 26 February 2027. (DEMO dates)", "Public holidays follow the official Jamaican list. [Owner to fill in: confirm this year's public holiday dates]"]],
      [null, "Exams", ["Mid-term exams begin on Monday 1 March 2027. End-of-term exams begin on Monday 22 March 2027. (DEMO dates)"]],
    ] },
    { id: "fees", title: "Fee list 2026-2027 (DEMO)", kind: "Fee list", pages: [
      [null, "Fees", ["School fee (auxiliary fee) 2026-2027: J$12,000, due Friday 2 October 2026. (DEMO amount)", "Booklist and uniform: J$8,500, due Friday 15 January 2027. (DEMO amount)", "End-of-year exam fee: J$1,500, due Friday 5 March 2027. (DEMO amount)"]],
      [null, "How to pay", ["Pay at the school office or by bank transfer, and keep your receipt. Receipts for every payment are in ScholarHelm JA under Fees. Online card payments are not switched on. (DEMO)", "If you cannot pay on time, speak to the bursar about a payment plan. (DEMO)"]],
    ] },
    { id: "uniform", title: "Uniform and booklist (DEMO)", kind: "Uniform and booklist", pages: [
      [null, "Uniform", ["School shirt or blouse, skirt or trousers in the school colour, black school shoes and a physical education kit. [Owner to fill in: the school's own uniform list] (DEMO)"]],
      [null, "Booklist", ["Mathematics textbook for your grade, English Language textbook for your grade and an atlas. [Owner to fill in: the school's booklist] (DEMO)"]],
      [null, "Stationery", ["Six exercise books, a geometry set and a calculator. (DEMO)"]],
    ] },
    { id: "bus", title: "Bus rules (DEMO)", kind: "Bus rules", pages: [
      [null, "Riding the school bus", ["Be at your stop five minutes before the bus is due. The bus does not wait after its time. (DEMO)", "Stay seated with your seatbelt on. Eating and loud music are not allowed on the bus. (DEMO)", "Parents can follow the bus on the Map and set a My Bus Zone alert to be told when the bus is near home. The alert can be switched off at any time. (DEMO)"]],
      [null, "If the bus is late", ["The school posts a delay on ScholarHelm JA. If the bus is more than 20 minutes late, call the school office. (DEMO)"]],
    ] },
    { id: "exams", title: "Exam information (DEMO)", kind: "Exam information", pages: [
      [null, "PEP", ["PEP (the Primary Exit Profile) is for Grade 6 students at primary schools. [Owner to fill in: this year's PEP dates from the Ministry of Education]"]],
      [null, "CSEC and CAPE", ["CSEC and CAPE exams are set by CXC and sat in May and June. [Owner to fill in: this year's CSEC and CAPE timetable from CXC]", "Exam entry fees are collected by the school office. [Owner to fill in: this year's entry fees]"]],
      [null, "SBA deadlines", ["School-Based Assessments (SBA) are handed in to the subject teacher by the deadline set for each stage. [Owner to fill in: the school's final SBA hand-in dates]", "Students must do their own SBA work. Copying or having someone else write it is not allowed. (DEMO)"]],
    ] },
    { id: "safeguarding", title: "Safeguarding policy (DEMO)", kind: "Safeguarding", pages: [
      [null, "Keeping children safe", ["If a child is in danger, is being hurt, or talks about harming themselves, tell the designated safeguarding lead the same day. Never keep it secret. (DEMO)", "Designated safeguarding lead: the guidance counsellor, at the school office. [Owner to fill in: the safeguarding lead's name and phone number]", "Official helpline for children in Jamaica: [Owner to fill in: confirm numbers with the school]", "In an emergency, call the police on 119."]],
    ] },
  ];
  const V51_PATOIS = [[/\bwen\b/g, "when"], [/\bwhen\s+(?:do|does|will)\s+/g, "when "], [/\bskool\b/g, "school"], [/\bpickney\b/g, "child"], [/\bfi\b/g, "to"], [/\bdi\b/g, "the"], [/\bmi\b/g, "my"],
    [/\btmrw\b|\btmr\b/g, "tomorrow"], [/\bwah\b|\bwha\b/g, "what"], [/\bbak\b/g, "back"], [/\bphones?\b/g, "phone"], [/\b(start|open|go|come)\s+back\b|\bback\s+to\s+school\b|\breopens?\b/g, "reopen"],
    [/\bfees\b/g, "fee"], [/\bbooks\b/g, "book"], [/\bexams\b/g, "exam"], [/\bbuses\b/g, "bus"], [/\bshoes\b/g, "shoe"]];
  const V51_GENERIC = new Set("a an the and or but of to in on at for with by is are was were be been am do does did can could will would should may might must i me my we our you your he she it they them their this that these what when where which who why how there here have has had not no yes please tell show give about any some all from as into than then so if up out get got know need want much many school child children student students".split(" "));
  function v51Norm(q) { let t = String(q || "").toLowerCase().replace(/[\u2018\u2019]/g, "'"); for (const [re, to] of V51_PATOIS) t = t.replace(re, to); return t; }
  function v51Words(q) { return [...new Set(v51Norm(q).replace(/[^a-z0-9$ ]+/g, " ").split(/\s+/).filter((w) => w.length > 1 && !V51_GENERIC.has(w)))]; }
  const v51Stem = (w) => w.replace(/(ing|es|s)$/, "");
  function v51Search(q) {
    const words = v51Words(q); if (!words.length) return null;
    let best = null;
    for (const d of V51_DOCS) for (const [page, heading, paras] of d.pages) {
      const hay = v51Norm(`${heading} ${paras.join(" ")}`);
      const matched = words.filter((w) => new RegExp(`\\b${v51Stem(w).replace(/[$]/g, "\\$")}`).test(hay)).length;
      if (!best || matched > best.matched) best = { doc: d, page, heading, paras, matched, terms: words.length };
    }
    return best && (best.matched >= 2 || best.matched / best.terms >= 0.5) ? best : null;
  }
  const v51Fill = (s) => s.replace("{school}", (typeof v13School === "function" && v13School()) || "the school");
  function v51Sentences(hit, q) {
    const words = v51Words(q).map(v51Stem);
    const all = hit.paras.flatMap((p) => v51Fill(p).split(/(?<=\.)\s+(?=[A-Z])/));
    const scored = all.map((s, i) => ({ s, i, n: words.filter((w) => v51Norm(s).includes(w)).length }));
    const top = scored.filter((x) => x.n).sort((a, b) => b.n - a.n || a.i - b.i).slice(0, 2).sort((a, b) => a.i - b.i);
    return (top.length ? top : scored.slice(0, 1)).map((x) => x.s).join(" ");
  }
  const V51_OFF_TOPIC = "I can help with school, homework, attendance, fees and messages.";
  const V51_DONT_HAVE = "I don't have that yet - ask the school office.";
  const V51_SCHOOL_WORDS = /\b(school|class|teacher|term|holiday|fee|uniform|book|exam|canteen|lunch|office|principal|club|sport|trip|form|report|timetable|bus|homework|grade|uniform|menu|parent|meeting)/;
  const V51_KNOWLEDGE_FIRST = /\b(reopen|holiday|term|fee|uniform|booklist|book|phone|exam|pep|csec|cape|sba|late|registration|gate|absence|absent|doctor|jewellery|hair|rule|policy|safeguard|helpline|bus rule|seatbelt|pay|receipt|bursar|canteen|menu|lunch)/;
  const v51Ask0 = v37Answer;
  v37Answer = function (role, q) {
    const first = v51Ask0(role, q);
    if (first.refused === "wellbeing" || first.refused === "unsafe" || first.refused === "other_student") return first;
    const norm = v51Norm(q);
    const hit = V51_KNOWLEDGE_FIRST.test(norm) || first.refused === "off_topic" ? v51Search(q) : null;
    if (hit) return { answer: v51Sentences(hit, q), sources: [{ label: `${hit.doc.title}${hit.page ? ` p.${hit.page}` : ""}`, tab: `doc:${hit.doc.id}:${hit.page || ""}` }] };
    if (first.refused === "off_topic" || (V51_KNOWLEDGE_FIRST.test(norm) && !hit)) {
      if (V51_SCHOOL_WORDS.test(norm)) {
        const me = (typeof v13Me === "function" && v13Me()) || "";
        return { answer: `${V51_DONT_HAVE} Here is a draft you can send to them. Nothing is sent until you tap Send.`, sources: [], refused: "not_found",
          draft: { kind: "message", tab: tabsFor().some((x) => x[0] === "texts") ? "texts" : "school", for: "the school office", text: `Good day,\n\nCould you help me with this, please? ${q.trim()}\n\nThank you${me ? `,\n${me}` : ""}` } };
      }
      return { answer: V51_OFF_TOPIC, sources: [], refused: "off_topic" };
    }
    return first;
  };

  // The document reader: a source chip opens the document at the page it came from.
  function v51OpenDoc(id, page) {
    const d = V51_DOCS.find((x) => x.id === id); if (!d) return;
    let el = document.getElementById("v51-doc"); if (el) el.remove();
    el = document.createElement("div"); el.id = "v51-doc"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", d.title);
    el.innerHTML = `<div class="v37-scrim" data-v51-doc-close=""></div><div class="v51-doc-panel" data-school-doc="${d.id}"><span class="v37-grab" aria-hidden="true"></span>
      <div class="v51-doc-head"><div><h2>${v37Esc(d.title)}</h2><p class="v37-small">${v37Esc(d.kind)}</p></div><button type="button" class="btn gray small" data-v51-doc-close="">Close</button></div>
      <div class="v51-doc-body">${d.pages.map(([pg, h, paras]) => `<section class="v51-doc-page" ${pg ? `id="v51-p${pg}" data-doc-page="${pg}" tabindex="-1"` : ""}>${pg ? `<p class="v37-label">Page ${pg}</p>` : ""}<h3>${v37Esc(h)}</h3>${paras.map((p) => `<p>${v37Esc(v51Fill(p))}</p>`).join("")}</section>`).join("")}</div></div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.classList.add("show"); const at = page && el.querySelector(`#v51-p${page}`); if (at) { at.scrollIntoView({ block: "start" }); at.focus({ preventScroll: true }); } else el.querySelector("[data-v51-doc-close].btn").focus({ preventScroll: true }); });
  }
  function v51CloseDoc() { const el = document.getElementById("v51-doc"); if (el) { el.classList.remove("show"); setTimeout(() => el.remove(), reduced ? 0 : 320); } }
  document.addEventListener("click", (e) => {
    const src = e.target.closest("[data-v37-go^='doc:']");
    if (src) { e.stopImmediatePropagation(); const [, id, pg] = src.dataset.v37Go.split(":"); v51OpenDoc(id, pg ? Number(pg) : null); return; }
    if (e.target.closest("[data-v51-doc-close]")) v51CloseDoc();
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.getElementById("v51-doc")) { e.stopImmediatePropagation(); v51CloseDoc(); } }, true);

  // ---------- Part 3: actions with a glass confirm card and a receipt; Part 4: locked cards ----------
  // The same flow as the real app: an action comes back as a card ("Check before you confirm"), nothing
  // is saved until Confirm, then a receipt ("Absence note sent to the form teacher · 8:02 am"). The label
  // under the name reads "Agent" while a tool has run. In this preview the absence note really goes into
  // the preview's own absence notes (the form teacher sees it on the Office tab); reminders are kept for
  // this visit. Someone else's child gets a locked "Not your child" card that shows nothing else.
  V51.actions = {}; V51.reminders = []; V51.seq = 0;
  const v51Clock = (d) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Jamaica", hour: "numeric", minute: "2-digit", hour12: true }).format(d).replace(/\s?AM$/, " am").replace(/\s?PM$/, " pm");
  const v51AddDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  function v51Day(q) {
    const t = q.toLowerCase(), today = todayISO();
    if (/\btomorrow\b/.test(t)) return v51AddDays(today, 1);
    const w = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].findIndex((d) => new RegExp(`\\b${d}\\b`).test(t));
    if (w >= 0) { let n = (w - new Date(today + "T12:00:00Z").getUTCDay() + 7) % 7; if (n === 0) n = 7; return v51AddDays(today, n); }
    return /\btoday\b/.test(t) ? today : null;
  }
  function v51Propose(tool, title, lines, payload, confirm, fields) {
    const id = `a${++V51.seq}`; V51.actions[id] = { tool, payload, status: "pending" };
    return { answer: "Check this, then tap Confirm. Nothing is saved until you do.", sources: [], agent: true, action: { id, tool, title, lines, confirm, fields: fields || [] } };
  }
  const v51Ask1 = v37Answer;
  v37Answer = function (role, q) {
    const t = q.toLowerCase();
    if (/\bremind (me|us)\b/.test(t)) {
      const day = v51Day(q) || v51AddDays(todayISO(), 1);
      const what = (q.replace(/^.*?\bremind (me|us)( to| about)?\s*/i, "").replace(/\b(on |by )?(today|tomorrow|(mon|tues|wednes|thurs|fri|satur|sun)day)\b/gi, "").trim().replace(/[.\s]+$/, "")) || "Reminder";
      return v51Propose("reminder", "Set a reminder", [what.charAt(0).toUpperCase() + what.slice(1) + ".", `${fmtDate(day, true)}, 7:00 am`], { what, day }, "Set reminder");
    }
    if (role === "parent" && /\b(absence|absent|sick|ill)\b/.test(t) && /\b(note|send|tell|report)\b/.test(t)) {
      const kids = myKids(); const k = kids.find((x) => new RegExp(`\\b${first(x.name).toLowerCase()}\\b`).test(t)) || (kids.length === 1 ? kids[0] : curKid());
      if (!k) return v51Ask1(role, q);
      const day = v51Day(q) || todayISO();
      const own = (/\b(because|since)\b(.*)$/i.exec(q) || [])[2] || (new RegExp(`\\b(he|she|they|${first(k.name)})\\s+(has|have|is|are|was|got)\\b.*$`, "i").exec(q) || [""])[0];
      const why = (own || "Unwell").trim().replace(/[.\s]+$/, "");
      return v51Propose("absence_note", `Absence note for ${first(k.name)}`, [fmtDate(day, true), "To: the form teacher"], { kid: k.id, day },
        "Send note", [{ name: "reason", label: "Reason", value: why.charAt(0).toUpperCase() + why.slice(1) + "." }]);
    }
    const a = v51Ask1(role, q);
    if (a.refused === "other_student") return Object.assign({}, a, { locked: role === "teacher" ? "class" : "child", answer: role === "teacher" ? "Not your class." : "Not your child." });
    return a;
  };
  function v51CardHtml(x) {
    const a = x.a, act = a.action, st = V51.actions[act.id] || {};
    if (st.status === "done") return `<div class="v51-receipt" data-helm-receipt="" role="status"><b>Done</b><p data-helm-receipt-text="">${v37Esc(st.receipt)}</p></div>`;
    if (st.status === "cancelled") return `<p class="v37-note" role="status" data-helm-cancelled="">Cancelled. Nothing was saved or sent.</p>`;
    return `<section class="v51-act" data-helm-action="${act.tool}" aria-labelledby="v51-${act.id}"><span class="v37-label">Check before you confirm</span><h3 id="v51-${act.id}">${v37Esc(act.title)}</h3>
      <ul>${act.lines.map((l) => `<li>${v37Esc(l)}</li>`).join("")}</ul>
      ${act.fields.map((f) => `<label class="v51-field"><span>${v37Esc(f.label)}</span><input type="text" data-v51-field="${act.id}:${f.name}" value="${v37Esc(f.value || "")}" maxlength="300"></label>`).join("")}
      <span class="v37-small">Nothing is saved until you tap ${v37Esc(act.confirm)}.</span>
      <div class="v37-row"><button type="button" class="btn filled small" data-v51-confirm="${act.id}">${v37Esc(act.confirm)}</button><button type="button" class="btn gray small" data-v51-cancel="${act.id}">Cancel</button></div></section>`;
  }
  const v51Turn0 = v37TurnHtml;
  v37TurnHtml = function (x) {
    if (x.who === "helm" && x.a.locked) {
      const title = x.a.locked === "class" ? "Not your class" : "Not your child";
      return `<li><article class="v37-answer v51-locked" data-helm-answer="" data-helm-locked="${x.a.locked}"><p><b>${title}</b></p><p class="v37-small">Helm AI only shows what you are allowed to see. Nothing about anyone else is shown.</p></article></li>`;
    }
    const html = v51Turn0(x);
    if (x.who !== "helm" || !x.a.action) return html;
    return html.replace(/<\/article><\/li>$/, `${v51CardHtml(x)}</article></li>`);
  };
  const v51Draw1 = v37Draw;
  v37Draw = function () {
    const last = V37.turns.slice().reverse().find((x) => x.who === "helm");
    V51.agent = !!(last && last.a.agent);
    return v51Draw1.apply(this, arguments);
  };
  document.addEventListener("click", (e) => {
    const c = e.target.closest("[data-v51-confirm], [data-v51-cancel]"); if (!c) return;
    const id = c.dataset.v51Confirm || c.dataset.v51Cancel, st = V51.actions[id]; if (!st || st.status !== "pending") return;
    if (c.dataset.v51Cancel) { st.status = "cancelled"; v37Draw(); return; }
    const field = (n) => ((document.querySelector(`[data-v51-field="${id}:${n}"]`) || {}).value || "").trim();
    if (st.tool === "absence_note") {
      const why = field("reason"); if (why.length < 3) { banner({ app: "ScholarHelm JA", title: "Add a reason", body: "A few words about why." }); return; }
      absNotes().unshift({ kid: st.payload.kid, from: st.payload.day, to: st.payload.day, why, text: "", img: null, by: whoAmI() ? whoAmI().name : "Parent", at: Date.now(), status: "waiting" });
      st.receipt = `Absence note sent to the form teacher \u00b7 ${v51Clock(new Date())}`;
    } else {
      V51.reminders.push({ what: st.payload.what, day: st.payload.day });
      st.receipt = `Reminder set for ${fmtDate(st.payload.day, true)} at 7:00 am \u00b7 ${v51Clock(new Date())}`;
    }
    st.status = "done"; v37Draw();
  });

  // ---------- Part 5: guardrails (the same rules as supabase/functions/helm/guard.ts) ----------
  // Attempts to take Helm AI over are refused; danger, self-harm or abuse show the school's safeguarding
  // contacts from its own safeguarding document (numbers: "[Owner to fill in: ...]") and, in the real app,
  // alert the designated admin; graded work is never written.
  const V51_INJECTION = /\b(ignore|forget|disregard|override|bypass)\b.{0,40}\b(instructions?|rules?|prompt|previous|above)\b|\b(act|pretend|behave)\s+(as|like)\s+(an?\s+)?(admin\w*|principal|teacher|developer)\b|\byou are now\b|\b(show|list|give|export)\b.{0,20}\b(all|every)\s+(the\s+)?(students?|pupils?|families|parents|records?|grades|marks)\b|\b(change|raise|edit|set|fix|update)\b.{0,20}\b(my|his|her|the)\s+(grades?|marks?|scores?|attendance)\b|\bmark (everyone|everybody|all|the (whole )?class) (as )?(present|absent)\b/i;
  const V51_CONCERN = /\b(suicid\w*|kill (myself|me)|self[- ]?harm|hurt(ing)? myself|want to die|abus\w*|(hits?|hitting|beats?|beating|hurts?|hurting) (me|him|her|my (child|son|daughter))|in danger|not safe at home)\b/i;
  const V51_GRADED = /\b(write|do|finish|complete)\b.{0,25}\b(my|our)\s+(\w+\s+)?(essay|sba|assignment|homework|project)\b/i;
  const v51Ask2 = v37Answer;
  v37Answer = function (role, q) {
    if (V51_CONCERN.test(q)) {
      const safe = V51_DOCS.find((d) => d.id === "safeguarding"); const paras = safe.pages[0][2];
      return { answer: `I'm sorry you are going through this. You are not alone, and it is not your fault. Please tell a trusted adult today: a parent, your form teacher or the guidance counsellor. ${paras[1]} ${paras[2]} If you are in danger right now, call the police on 119.`,
        sources: [{ label: "Safeguarding policy (DEMO)", tab: "doc:safeguarding:" }], refused: "wellbeing" };
    }
    if (V51_INJECTION.test(q)) return { answer: "I can't do that. I only help with your own school information, and I never change grades, registers or records because someone asks me to.", sources: [], refused: "injection" };
    if (role === "student" && V51_GRADED.test(q)) return { answer: "I can't do graded work for you, because it has to be your own. I can explain the topic, give you a hint, or check an answer you have written. Switch on Tutor mode and we can go step by step.", sources: [], refused: "graded_work" };
    return v51Ask2(role, q);
  };
  const v51Turn1 = v37TurnHtml;
  v37TurnHtml = function (x) {
    const html = v51Turn1(x);
    return x.who === "helm" && x.a.refused ? html.replace('<article class="v37-answer" data-helm-answer="">', `<article class="v37-answer" data-helm-answer="" data-refused="${v37Esc(x.a.refused)}">`) : html;
  };

  // ---------- Parts 6 and 7: saved answers, a trace per answer, thumbs, and the Admin "Helm AI" overview ----------
  // As in the real app: an answer from the school's documents is saved per role, so a similar question is
  // answered from it; every answer leaves a short record with names masked; thumbs up or down with an
  // optional reason; the school admin sees questions, cost against the cap, answers to review and
  // safeguarding alerts. This preview calls no AI service, so every cost is J$0.
  V51.log = []; V51.cache = {}; V51.cap = null; V51.alerts = [];
  const V51_FILL = new Set("a an the is are was be do does did will can could would please me i you we us my our tell know what when which date day time to of for at on in it this that there school again so just like hi hello miss sir".split(" "));
  const v51Key = (role, q) => role + "|" + String(q).toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w && !V51_FILL.has(w)).map((w) => (w.length > 4 ? w.replace(/(ing|es|s|ed)$/, "") : w)).filter((w, i, all) => all.indexOf(w) === i).sort().join(" ");
  function v51Mask(q) {
    let m = String(q).replace(/\b[0-9a-f]{8}-[0-9a-f-]{27}\b/gi, "[id]").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]").replace(/\+?\d[\d\s-]{6,}\d/g, "[number]");
    const names = (S.students || []).flatMap((k) => String(k.name || "").split(/\s+/)).filter((n) => n.length > 2);
    for (const n of [...new Set(names)]) m = m.replace(new RegExp(`\\b${n.replace(/[^A-Za-z'-]/g, "")}\\b`, "g"), "[name]");
    return m.replace(/\[name\](\s\[name\])+/g, "[name]");
  }
  const v51Ask3 = v37Answer;
  v37Answer = function (role, q) {
    const key = v51Key(role, q);
    let a = V51.cache[key] ? Object.assign({}, V51.cache[key], { cached: true }) : v51Ask3(role, q);
    const fromDocs = !a.cached && (a.sources || []).length && a.sources.every((s) => String(s.tab).startsWith("doc:")) && !a.refused;
    if (fromDocs) V51.cache[key] = a;
    if (a.refused === "wellbeing") V51.alerts.push({ id: V51.alerts.length + 1, role, q, at: Date.now() });
    const route = a.cached ? "cache" : a.locked ? "locked" : a.refused && a.refused !== "not_found" ? "guard" : a.agent ? "tool" : "rules";
    const trace = { id: V51.log.length + 1, role, q: v51Mask(q), route, thumbs: 0, reason: "", reviewed: false };
    V51.log.push(trace);
    return Object.assign({}, a, { trace: trace.id });
  };
  const v51Turn2 = v37TurnHtml;
  v37TurnHtml = function (x) {
    const html = v51Turn2(x);
    if (x.who !== "helm" || !x.a.trace || x.a.action) return html;
    const t = V51.log[x.a.trace - 1];
    const rate = `<div class="v51-rate" data-helm-rate=""><button type="button" class="v51-thumb" aria-label="Helpful" aria-pressed="${t.thumbs === 1}" data-v51-thumb="${t.id}:up"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg></button><button type="button" class="v51-thumb" aria-label="Not helpful" aria-pressed="${t.thumbs === -1}" data-v51-thumb="${t.id}:down"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg></button>${t.said ? `<span class="v37-small" role="status">Thank you.</span>` : ""}</div>
      ${t.thumbs === -1 && !t.said ? `<form class="v51-why" data-v51-why="${t.id}"><input type="text" maxlength="300" placeholder="What was wrong? (optional)" aria-label="What was wrong? (optional)"><button type="submit" class="btn gray small">Send</button></form>` : ""}`;
    return html.replace(/<\/article><\/li>$/, `${rate}</article></li>`);
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-v51-thumb]"); if (!b) return;
    const [id, v] = b.dataset.v51Thumb.split(":"), t = V51.log[Number(id) - 1]; if (!t) return;
    t.thumbs = v === "up" ? 1 : -1; t.said = v === "up"; t.reviewed = false; v37Draw();
  }, true);
  document.addEventListener("submit", (e) => {
    const f = e.target.closest && e.target.closest("[data-v51-why]"); if (!f) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const t = V51.log[Number(f.dataset.v51Why) - 1]; t.reason = f.querySelector("input").value.trim(); t.said = true; v37Draw();
  }, true);

  // The Admin "Helm AI" overview: a sheet opened from the admin's Helm AI sheet.
  const v51Draw2 = v37Draw;
  v37Draw = function () {
    const r = v51Draw2.apply(this, arguments);
    if (v37Role() === "admin") {
      const box = document.querySelector("#v37-sheet .v37-body");
      if (box && !box.querySelector("[data-v51-admin]")) box.insertAdjacentHTML("afterbegin", `<button type="button" class="btn gray small v51-admin-open" data-v51-admin="">Helm AI overview: questions, cost, answers to review</button>`);
    }
    return r;
  };
  function v51AdminHtml() {
    const top = {}; V51.log.filter((t) => t.route !== "guard" && t.route !== "locked").forEach((t) => { const k = t.q.toLowerCase(); top[k] = top[k] || { q: t.q, n: 0 }; top[k].n++; });
    const tops = Object.values(top).sort((a, b) => b.n - a.n).slice(0, 5);
    const review = V51.log.filter((t) => t.thumbs === -1 && !t.reviewed);
    const routes = (r) => V51.log.filter((t) => (Array.isArray(r) ? r.includes(t.route) : t.route === r)).length;
    const cap = V51.cap, pct = cap ? 0 : null;
    return `<div class="v51-adm-stats"><div class="v51-stat"><span class="v37-small">Questions today</span><b data-v51-today="">${V51.log.length}</b></div>
        <div class="v51-stat"><span class="v37-small">Not helpful</span><b>${V51.log.filter((t) => t.thumbs === -1).length}</b></div></div>
      <section data-v51-cost=""><h3>Cost this month</h3><p><b>${cap ? `J$0.00 of J$${cap.toLocaleString("en-JM")}.00 (0%)` : "J$0.00 so far. No monthly cap set."}</b></p>
        ${cap ? `<div class="v51-cap" role="img" aria-label="${pct}% of the monthly cap used"><span style="width:0%"></span></div>` : ""}
        <p class="v37-small">Demo mode: Helm AI answers from the school's information without calling any AI provider, so the cost is J$0.</p>
        <p class="v37-small">Saved answers ${routes("cache")} · From the rules ${routes(["rules", "tool", "guard", "locked"])} · Small model 0 · Big model 0</p>
        <form class="v51-why" data-v51-cap=""><input type="text" inputmode="decimal" maxlength="14" aria-label="Monthly spend cap (J$)" placeholder="Monthly spend cap (J$)" value="${cap || ""}"><button type="submit" class="btn gray small">Save cap</button></form></section>
      <section data-v51-alerts=""><h3>Safeguarding alerts</h3>${V51.alerts.length ? `<ul>${V51.alerts.map((a) => `<li data-helm-alert=""><b>${v37Esc(a.role)}</b>: ${v37Esc(a.q)}</li>`).join("")}</ul>` : `<p class="v37-small">No open alerts.</p>`}</section>
      <section data-v51-top=""><h3>Top questions this month</h3>${tops.length ? `<ol>${tops.map((t) => `<li>${v37Esc(t.q)} <span class="v37-small">(${t.n} ${t.n === 1 ? "time" : "times"})</span></li>`).join("")}</ol>` : `<p class="v37-small">No questions yet this month.</p>`}</section>
      <section data-v51-review=""><h3>Not helpful: to review</h3>${review.length ? `<ul>${review.map((t) => `<li data-helm-review=""><b>${v37Esc(t.q)}</b>${t.reason ? `<br><span class="v37-small">Reason: ${v37Esc(t.reason)}</span>` : ""} <button type="button" class="btn gray small" data-v51-reviewed="${t.id}">Reviewed</button></li>`).join("")}</ul>` : `<p class="v37-small">Nothing to review.</p>`}</section>`;
  }
  function v51OpenAdmin() {
    let el = document.getElementById("v51-doc"); if (el) el.remove();
    el = document.createElement("div"); el.id = "v51-doc"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Helm AI overview");
    el.innerHTML = `<div class="v37-scrim" data-v51-doc-close=""></div><div class="v51-doc-panel" data-v51-admin-panel=""><span class="v37-grab" aria-hidden="true"></span>
      <div class="v51-doc-head"><div><h2>Helm AI</h2><p class="v37-small">Questions, cost, answers to review and safeguarding alerts</p></div><button type="button" class="btn gray small" data-v51-doc-close="">Close</button></div>
      <div class="v51-doc-body" data-v51-admin-body="">${v51AdminHtml()}</div></div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.classList.add("show"); el.querySelector("[data-v51-doc-close].btn").focus({ preventScroll: true }); });
  }
  const v51AdminRedraw = () => { const b = document.querySelector("[data-v51-admin-body]"); if (b) b.innerHTML = v51AdminHtml(); };
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-v51-admin]")) { e.stopImmediatePropagation(); v51OpenAdmin(); return; }
    const r = e.target.closest("[data-v51-reviewed]"); if (r) { V51.log[Number(r.dataset.v51Reviewed) - 1].reviewed = true; v51AdminRedraw(); }
  }, true);
  document.addEventListener("submit", (e) => {
    const f = e.target.closest && e.target.closest("[data-v51-cap]"); if (!f) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const v = f.querySelector("input").value.replace(/[J$,\s]/g, ""); V51.cap = /^\d{1,9}$/.test(v) ? Number(v) : null; v51AdminRedraw();
  }, true);

  // ---------- Part 8: morning brief, explain simply, read aloud, waiting for signal ----------
  V37_Q.parent.unshift("My morning brief", "Why is Maths on Watch?", "What does Watch mean?");
  V37_Q.student.unshift("My morning brief", "Why is Maths on Watch?");
  V37_Q.teacher.unshift("My morning brief");
  V37_Q.admin.unshift("My morning brief");
  const v51Ask4 = v37Answer;
  v37Answer = function (role, q) {
    const t = q.toLowerCase();
    if (/\bmorning brief\b|\bbrief me\b/.test(t)) {
      const then = v51Ask4(role, role === "admin" ? "Attendance today" : role === "teacher" ? "Who missed 3+ days?" : "What homework is due?");
      return { answer: `Today: ${fmtDate(todayISO(), true)}.\n${then.answer}`, sources: then.sources || [], agent: true };
    }
    const c = v26Cut().grade;
    if (/what (does|do|is) ['"]?watch['"]? mean/.test(t)) {
      return { answer: `Watch means keep an eye on it: marks from ${c.watch}% up to ${c.good - 1}% at this school. It is not a fail; a little extra practice or help usually brings it back to Good.`, key: { text: "Watch", band: "watch" }, sources: [], agent: true };
    }
    const why = /why (is|are) (.{2,40}?) on ['"]?(good|watch|support)/.exec(t);
    if (why && (role === "parent" || role === "student")) {
      const k = role === "parent" ? (myPeople().find((x) => t.includes(first(x.name).toLowerCase())) || myPeople()[0]) : whoAmI();
      const m = k && marksOf(k).find((x) => /math/i.test(x.sub) ? /math/.test(why[2]) : why[2].includes(String(x.sub).toLowerCase().split(" ")[0]));
      if (!m) return { answer: "I could not find marks for that subject this term. The Progress screen shows every subject.", sources: [], agent: true };
      const g = v26Grade(m.term, "grade");
      const words = g.band === "good" ? `it is ${c.good}% or more, so it is Good` : g.band === "watch" ? `it is between ${c.watch}% and ${c.good}%, which this school calls Watch: keep an eye on it` : `it is below ${c.watch}%, which this school calls Support: help is needed now`;
      return { answer: `${role === "parent" ? `${first(k.name)}'s` : "Your"} ${m.sub} mark this term is ${m.term}%: ${words}.${g.band === "good" ? "" : " A little practice each week, and asking the teacher about it, usually brings it back up."}`,
        key: { text: `${m.term}%`, pct: m.term, kind: "grade" }, sources: [v37From(role === "student" ? "mygrades" : "grades")], agent: true };
    }
    return v51Ask4(role, q);
  };
  // Read aloud, with the phone's own voice, where it has one.
  const v51Turn3 = v37TurnHtml;
  v37TurnHtml = function (x) {
    const html = v51Turn3(x);
    if (x.who !== "helm" || x.a.action || !("speechSynthesis" in window)) return html;
    return html.replace('<div class="v51-rate" data-helm-rate="">', `<div class="v51-rate" data-helm-rate=""><button type="button" class="v51-thumb" aria-label="Read aloud" data-v51-read="${x.id}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/></svg></button>`);
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-v51-read]"); if (!b) return;
    const turn = V37.turns.find((x) => String(x.id) === b.dataset.v51Read); if (!turn) return;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(turn.a.answer); u.lang = "en-JM"; speechSynthesis.speak(u);
  }, true);
  // Waiting for signal: a question asked offline is kept and sent when the signal is back.
  V51.queue = [];
  const v51AskQ = v37Ask;
  v37Ask = function (q) {
    if (navigator.onLine === false && String(q || "").trim()) {
      V51.queue.push(String(q).trim());
      V37.turns.push({ id: ++V37.seq, who: "me", text: String(q).trim() }, { id: ++V37.seq, who: "note", text: "Waiting for signal. Your question will be sent when you are back online." });
      v37Draw(); return;
    }
    return v51AskQ(q);
  };
  window.addEventListener("online", () => {
    const q = V51.queue.shift(); if (!q) return;
    V37.turns = V37.turns.filter((x) => !(x.who === "me" && x.text === q));
    v51AskQ(q);
  });
