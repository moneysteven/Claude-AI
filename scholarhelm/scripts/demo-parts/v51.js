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
