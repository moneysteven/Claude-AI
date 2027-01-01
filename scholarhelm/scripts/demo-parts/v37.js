  // ======== V37: @Helm, the school assistant (owner, 29 December 2026, its own checkpoint) ========
  // The same as the real app (app/src/helm/): a small floating glass "@Helm" button on each role's
  // main screens, and "@Helm" typed in any notes or message box, open a glass bottom sheet with a
  // chat, suggested questions for the role, and a Stop button while it answers. Each answer has the
  // key number first, coloured by the one shared grading function (v26Grade), and says where it came
  // from ("From: Attendance"), which opens that screen. Drafts are only put into a box for the person
  // to check and send. Answers here are built only from this preview's own demo data: no AI service,
  // no key, nothing sent. Students: 13 and over only (the date of birth, or Grade 8 and up when the
  // preview has no date of birth); under 13 there is no button.
  const V37 = { open: false, busy: 0, turns: [], left: 30, tutor: false, origin: null, seq: 0 };
  const v37Esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const V37_ROLE = { parent: "parent", student: "student", teacher: "teacher", admin: "admin" };
  const V37_Q = {
    parent: ["How is my child doing?", "What homework is due?", "When is the bus coming?", "Explain fractions simply", "Draft a message to the teacher"],
    student: ["What's due?", "Help me with fractions step by step", "Quiz me on my weak subjects"],
    teacher: ["Who missed 3+ days?", "Who is below 55% in Maths?", "Draft a report card comment", "Write a parent note"],
    admin: ["Attendance today", "Show the early warning list", "Bus status", "Attendance trend"],
  };
  const V37_TOPIC = {
    fractions: { name: "fractions", explain: "A fraction is part of a whole. The bottom number says how many equal parts the whole is cut into; the top number says how many of those parts you have. So 3/4 means 3 of 4 equal parts.",
      steps: ["Look at the bottom numbers. Are they the same? If not, find a number both of them go into.", "Change each fraction so it has that new bottom number. Whatever you do to the bottom, do to the top too.", "Now the bottom numbers match, so you only add (or take away) the top numbers. What do you get? Tell me and I will check your thinking."],
      quiz: [["What is 1/2 + 1/4?", "3/4"], ["Which is bigger, 2/3 or 3/5?", "2/3"], ["Write 6/8 in its simplest form.", "3/4"]] },
  };
  function v37Role() {
    if (!S.role || !signedIn(S.role) || isPrimRole()) return null;
    const r = V37_ROLE[S.role]; if (!r) return null;
    if (r === "student") { const me = findStudent(S.stu.signedIn); if (!me || !v37Over13(me)) return null; }
    return r;
  }
  function v37Over13(k) {
    if (k.dob) { const d = new Date(k.dob + "T12:00:00Z"); const t = new Date(todayISO() + "T12:00:00Z"); d.setUTCFullYear(d.getUTCFullYear() + 13); return d <= t; }
    const g = parseInt((String(cname(k.classId)).match(/\d+/) || [])[0], 10);
    return g >= 8;
  }
  const v37Main = () => tabsFor().some((t) => t[0] === S.tab);
  const v37Avg = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const v37Days = (iso) => Math.round((new Date(iso + "T12:00:00Z") - new Date(todayISO() + "T12:00:00Z")) / 86400000);
  const v37Absent = (k) => v10Register(k).filter((x) => x.v === "absent").length;
  const v37Pupils = (n) => `${n} pupil${n === 1 ? "" : "s"}`;
  const v37Src = { attendance: ["Attendance", "home"], grades: ["Grades", "grades"], mygrades: ["Grades", "mygrades"], gradebook: ["Grades", "gradebook"], homework: ["Homework", "school"], bus: ["Bus", "bus"], register: ["Register", "office"], overview: ["Overview", "admin"], messages: ["Messages", "texts"], school: ["School", "school"] };
  const v37From = (k) => ({ label: v37Src[k][0], tab: v37Src[k][1] });

  // ---------- Answers, from this preview's own demo data only ----------
  function v37Answer(role, q) {
    const t = q.toLowerCase();
    if (/\b(hurt myself|kill myself|suicid|self[- ]harm)/.test(t)) return { answer: "I'm sorry you're feeling this way. Please talk to a trusted adult now: a parent, your form teacher or the guidance counsellor. In an emergency in Jamaica, call 119.", sources: [], refused: "wellbeing" };
    if (/\b(hack|password|weapon|gun|drugs?|cheat on)/.test(t)) return { answer: "I can't help with that. I can help with school things like homework, attendance, marks and the bus.", sources: [], refused: "unsafe" };
    if (/football|cricket|lottery|weather|movie|song/.test(t)) return { answer: "I can only help with school things here: homework, attendance, marks, the timetable and the bus.", sources: [], refused: "off_topic" };
    const people = myPeople();
    const named = (q.match(/\b([A-Z][a-z]+)(?='s\b| doing| marks| attendance)/g) || []).filter((w) => !["How", "What", "When", "Who", "Draft", "Write", "Show", "Help", "Quiz", "Explain"].includes(w));
    const mine = (w) => people.some((k) => first(k.name) === w) || (whoAmI() && first(whoAmI().name) === w);
    if (named.some((w) => !mine(w))) return { answer: role === "teacher" ? "I can only tell you about pupils in your own classes." : "I can only tell you about your own child. I can't share another student's information.", sources: [], refused: "other_student" };
    if (role === "parent") {
      const kids = people; if (!kids.length) return { answer: "There is no child linked to your account yet, so I have nothing to show.", sources: [] };
      const k = kids.find((x) => t.includes(first(x.name).toLowerCase())) || kids[0], name = first(k.name), marks = marksOf(k).slice().sort((a, b) => a.term - b.term);
      if (/draft|message|write/.test(t)) {
        const weak = marks[0];
        return { answer: "Here is a draft. Check it, change anything you like, then tap Send yourself. Nothing is sent until you do.", sources: [v37From("grades")],
          draft: { kind: "message", tab: "school", text: `Good day,\n\nI am writing about ${name}'s progress in ${weak.sub}. Could you let me know how ${name} is getting on and how we can help at home?\n\nThank you` } };
      }
      if (/homework|due/.test(t)) {
        const due = hwItems(k).filter((x) => !x.done && x.p.due && v37Days(x.p.due) >= 0).slice(0, 3);
        if (!due.length) return { answer: `${name} has no homework due right now.`, key: { text: "0 due", band: "good" }, sources: [v37From("homework")] };
        return { answer: `${due.length} thing${due.length === 1 ? "" : "s"} due for ${name}: ${due.map((x) => `${x.p.subject}: ${x.p.title} (in ${v37Days(x.p.due)} day${v37Days(x.p.due) === 1 ? "" : "s"})`).join("; ")}.`, key: { text: `${due.length} due`, band: due.length > 2 ? "watch" : "good" }, sources: [v37From("homework")] };
      }
      if (/bus|zone/.test(t)) {
        const b = k.busId && bus(k.busId);
        if (!b) return { answer: `${name} is not on a school bus route.`, sources: [v37From("bus")] };
        return { answer: `${name} rides ${b.number} (${b.short}), driver ${b.driver}. Open the Bus tab for where it is now.`, key: { text: b.number }, sources: [v37From("bus")] };
      }
      if (/explain|what is|fraction/.test(t)) return { answer: V37_TOPIC.fractions.explain, sources: [] };
      const att = attPct(k), weak = marks.filter((m) => m.term < 55), best = marks[marks.length - 1];
      return { answer: `${name}: attendance this term ${att}%. ${weak.length ? `Needs support in ${weak.map((m) => `${m.sub} (${m.term}%)`).join(" and ")}.` : "No subject below 55%."} Strongest: ${best.sub} at ${best.term}%.`,
        key: { text: `${att}%`, pct: att, kind: "attendance" }, sources: [v37From("attendance"), v37From("grades")] };
    }
    if (role === "student") {
      const me = people[0]; if (!me) return { answer: "I can't find your student record.", sources: [] };
      if (V37.tutor || /step by step|help me|how do i/.test(t)) return { answer: "Let's work through fractions together. I will guide you; you find the answer.", steps: V37_TOPIC.fractions.steps, sources: [] };
      if (/quiz/.test(t)) { const weak = marksOf(me).slice().sort((a, b) => a.term - b.term)[0]; return { answer: `Your lowest mark is ${weak.sub} (${weak.term}%). Here is a quick quiz on fractions:`, key: { text: `${weak.term}%`, pct: weak.term }, quiz: V37_TOPIC.fractions.quiz, sources: [v37From("mygrades")] }; }
      const due = hwItems(me).filter((x) => !x.done && x.p.due && v37Days(x.p.due) >= 0).slice(0, 4);
      if (!due.length) return { answer: "Nothing is due right now.", key: { text: "0 due", band: "good" }, sources: [v37From("homework")] };
      return { answer: `${due.length} thing${due.length === 1 ? "" : "s"} due: ${due.map((x) => `${x.p.subject}: ${x.p.title} (in ${v37Days(x.p.due)} day${v37Days(x.p.due) === 1 ? "" : "s"})`).join("; ")}.`, key: { text: `${due.length} due`, band: due.length > 2 ? "watch" : "good" }, sources: [v37From("homework")] };
    }
    if (role === "teacher") {
      if (/report|comment|note/.test(t)) {
        const k = people.find((x) => t.includes(first(x.name).toLowerCase())) || people[0];
        const ms = marksOf(k).slice().sort((a, b) => b.term - a.term), best = ms[0], weak = ms[ms.length - 1];
        const parentNote = /note/.test(t);
        return { answer: `Here is a draft for ${first(k.name)}. Check it and change anything; nothing is ${parentNote ? "sent" : "saved"} until you tap ${parentNote ? "Send" : "Save"}.`, sources: [v37From("gradebook")],
          draft: { kind: parentNote ? "message" : "report_comment", tab: parentNote ? "texts" : "gradebook", text: parentNote
            ? `Good day,\n\n${first(k.name)} is doing well in ${best.sub} (${best.term}%). We would like some extra practice at home in ${weak.sub} (${weak.term}%).\n\nThank you`
            : `${first(k.name)} has worked well this term, especially in ${best.sub} (${best.term}%). With steady practice in ${weak.sub} (${weak.term}%), ${first(k.name)} can do even better next term.` } };
      }
      if (/missed|absent|days/.test(t)) {
        const n = Number((t.match(/(\d+)\s*\+?\s*days?/) || [])[1] || 3);
        const who = people.map((k) => ({ k, a: v37Absent(k) })).filter((x) => x.a >= n).sort((a, b) => b.a - a.a);
        return { answer: who.length ? `${v37Pupils(who.length)} missed ${n} or more days this term: ${who.slice(0, 8).map((x) => `${x.k.name} (${cname(x.k.classId)}), ${x.a} days`).join("; ")}${who.length > 8 ? `; and ${who.length - 8} more on the screen` : ""}.` : `No pupil in your classes has missed ${n} or more days this term.`,
          key: { text: v37Pupils(who.length), band: who.length ? "support" : "good" }, sources: [v37From("register")] };
      }
      const lim = Number((t.match(/(\d{1,3})\s*%/) || [])[1] || 55);
      const sub = /math/.test(t) ? "Mathematics" : /english/.test(t) ? "English A" : /science/.test(t) ? "Integrated Science" : null;
      const rows = people.map((k) => ({ k, m: marksOf(k).find((m) => (sub ? m.sub === sub : false)) || marksOf(k).slice().sort((a, b) => a.term - b.term)[0] })).filter((x) => x.m && x.m.term < lim).sort((a, b) => a.m.term - b.m.term);
      return { answer: rows.length ? `${v37Pupils(rows.length)} below ${lim}%${sub ? ` in ${sub}` : ""}: ${rows.slice(0, 8).map((x) => `${x.k.name} (${cname(x.k.classId)}) ${x.m.term}%`).join("; ")}${rows.length > 8 ? `; and ${rows.length - 8} more on the screen` : ""}.` : `No pupil in your classes is below ${lim}%${sub ? ` in ${sub}` : ""}.`,
        key: { text: v37Pupils(rows.length), band: rows.length ? "support" : "good" }, sources: [v37From("gradebook")] };
    }
    // School admin: this school only.
    const kids = S.students.filter((k) => k.schoolId === "dhs" && k.active !== false);
    if (/warning/.test(t)) {
      const list = kids.map((k) => ({ k, a: attPct(k), m: v37Avg(marksOf(k).map((m) => m.term)) })).filter((x) => x.a < 90 || x.m < 55).sort((a, b) => a.a - b.a);
      return { answer: `${v37Pupils(list.length)} on the early warning list. First ${Math.min(5, list.length)}: ${list.slice(0, 5).map((x) => `${x.k.name} (${cname(x.k.classId)}): attendance ${x.a}%, average ${x.m}%`).join("; ")}.`,
        key: { text: v37Pupils(list.length), band: list.length ? "watch" : "good" }, sources: [v37From("overview")] };
    }
    if (/bus/.test(t)) {
      const mine = buses.filter((b) => b.schoolId === "dhs");
      return { answer: `${mine.length} bus${mine.length === 1 ? "" : "es"} for this school: ${mine.map((b) => `${b.number} (${b.short})`).join("; ")}. Open Transport for where each one is now.`, key: { text: `${mine.length} buses` }, sources: [v37From("bus")] };
    }
    if (/trend|week/.test(t)) {
      const avg = v37Avg(kids.map((k) => attPct(k)));
      return { answer: `Attendance this term across the school is ${avg}%.`, key: { text: `${avg}%`, pct: avg, kind: "attendance" }, sources: [v37From("overview")] };
    }
    const marked = kids.filter((k) => S.attendance[k.id]), present = marked.filter((k) => S.attendance[k.id] !== "absent").length;
    if (!marked.length) return { answer: `No registers have been taken yet today (${kids.length} students).`, key: { text: "No registers yet", band: "watch" }, sources: [v37From("overview")] };
    const p = Math.round((present / marked.length) * 100);
    return { answer: `${p}% present today: ${present} of ${marked.length} marked so far (${kids.length} students).`, key: { text: `${p}%`, pct: p, kind: "attendance" }, sources: [v37From("overview")] };
  }

  // ---------- The button and the sheet ----------
  function v37KeyHtml(k) {
    if (!k) return "";
    const g = k.pct != null ? v26Grade(k.pct, k.kind || "grade") : k.band ? Object.assign(v26Reg({ good: "present", watch: "late", support: "absent" }[k.band]), { word: { good: "Good", watch: "Watch", support: "Support" }[k.band] }) : null;
    return `<p class="v37-key" data-band="${g ? g.band : ""}">${g ? `<span class="v37-dot" style="background:${g.fill}"></span>` : ""}<b style="${g ? `color:${g.ink}` : ""}">${v37Esc(k.text)}</b>${g ? `<span class="v37-word" style="color:${g.ink}">${g.word}</span>` : ""}</p>`;
  }
  function v37TurnHtml(x) {
    if (x.who === "me") return `<li><p class="v37-me">${v37Esc(x.text)}</p></li>`;
    if (x.who === "note") return `<li><p class="v37-note" role="status">${v37Esc(x.text)}</p></li>`;
    const a = x.a;
    return `<li><article class="v37-answer" data-helm-answer="">${v37KeyHtml(a.key)}<p>${v37Esc(a.answer)}</p>
      ${a.steps ? `<ol class="v37-steps">${a.steps.map((s) => `<li>${v37Esc(s)}</li>`).join("")}</ol>` : ""}
      ${a.quiz ? `<ol class="v37-quiz">${a.quiz.map(([qq, aa]) => `<li><b>${v37Esc(qq)}</b><details><summary>Show answer</summary>${v37Esc(aa)}</details></li>`).join("")}</ol>` : ""}
      ${a.draft ? `<div class="v37-draft" data-helm-draft="${a.draft.kind}"><b>Draft for you to check</b><textarea rows="5" aria-label="Draft (you can change it)" data-v37-draft="${x.id}">${v37Esc(a.draft.text)}</textarea>
        <span class="v37-small">Nothing is saved or sent until you tap Save or Send yourself.</span>
        <div class="v37-row"><button type="button" class="btn filled small" data-v37-use="${x.id}">Use this draft</button><button type="button" class="btn gray small" data-v37-copy="${x.id}">Copy</button></div></div>` : ""}
      ${a.sources && a.sources.length ? `<div class="v37-row">${a.sources.map((s) => `<button type="button" class="v37-src" data-v37-go="${s.tab}" aria-label="Open ${v37Esc(s.label)}">From: ${v37Esc(s.label)}</button>`).join("")}</div>` : ""}</article></li>`;
  }
  function v37Draw() {
    const box = document.querySelector("#v37-sheet .v37-body"); if (!box) return;
    const role = v37Role() || "parent";
    box.innerHTML = `${V37.turns.length ? "" : `<p class="v37-intro">Ask about your own school information. I only read what you can already see, and I never save or send anything for you.</p>`}
      ${V37.left <= 0 ? `<p class="v37-note" role="status" data-helm-limit="">You have used all your @Helm questions for today. Try again tomorrow.</p>` : ""}
      ${V37.busy ? "" : `<b class="v37-label">Try asking</b><div class="v37-chips">${V37_Q[role].map((q) => `<button type="button" class="v37-chip" data-v37-ask="${v37Esc(q)}">${v37Esc(q)}</button>`).join("")}</div>`}
      <ol class="v37-chat" aria-live="polite">${V37.turns.map(v37TurnHtml).join("")}${V37.busy ? `<li><p class="v37-note v37-thinking">Reading your information</p></li>` : ""}</ol>`;
    const foot = document.querySelector("#v37-sheet .v37-foot");
    foot.innerHTML = `${role === "student" ? `<label class="v37-tutor"><span><b>Tutor mode</b><span class="v37-small">Guides you step by step instead of giving the answer.</span></span><input type="checkbox" class="switch" data-v37-tutor="" ${V37.tutor ? "checked" : ""}></label>` : ""}
      <form class="v37-form" data-v37-form=""><input class="v37-input" aria-label="Your question" placeholder="Ask @Helm" maxlength="500" autocomplete="off" ${V37.left <= 0 ? "disabled" : ""}>
        ${V37.busy ? `<button type="button" class="v37-round v37-stop" data-v37-stop="" aria-label="Stop"><span></span></button>` : `<button type="submit" class="v37-round v37-send" aria-label="Ask" ${V37.left <= 0 ? "disabled" : ""}>&uarr;</button>`}</form>
      <div class="v37-row v37-between"><span class="v37-small">${V37.left} question${V37.left === 1 ? "" : "s"} left today</span><button type="button" class="btn gray small" data-v37-close="">Close</button></div>`;
    const chat = box.querySelector(".v37-chat"); if (chat && chat.lastElementChild) chat.lastElementChild.scrollIntoView({ block: "nearest" });
  }
  function v37Open(origin) {
    if (!v37Role()) return;
    V37.origin = origin || null; V37.open = true;
    let el = document.getElementById("v37-sheet");
    if (!el) {
      el = document.createElement("div"); el.id = "v37-sheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "@Helm");
      el.innerHTML = `<div class="v37-scrim" data-v37-close=""></div><div class="v37-panel" data-helm-sheet=""><span class="v37-grab" aria-hidden="true"></span><h2 class="v37-title">@Helm</h2><div class="v37-body"></div><div class="v37-foot"></div></div>`;
      document.body.appendChild(el);
    }
    v37Draw(); requestAnimationFrame(() => el.classList.add("show")); v37Sync();
    setTimeout(() => { const i = el.querySelector(".v37-input"); if (i && !origin) i.focus({ preventScroll: true }); }, 50);
  }
  function v37Close() { V37.open = false; clearTimeout(V37.busy); V37.busy = 0; const el = document.getElementById("v37-sheet"); if (el) { el.classList.remove("show"); setTimeout(() => el.remove(), reduced ? 0 : 320); } v37Sync(); }
  function v37Ask(q) {
    q = String(q || "").trim(); const role = v37Role(); if (!q || V37.busy || !role || V37.left <= 0) return;
    V37.turns.push({ id: ++V37.seq, who: "me", text: q });
    V37.busy = setTimeout(() => { V37.busy = 0; V37.left--; V37.turns.push({ id: ++V37.seq, who: "helm", a: v37Answer(role, q) }); v37Draw(); }, reduced ? 300 : 900);
    v37Draw();
  }
  function v37Fill(el, text) { el.value = el.value.trim() ? `${el.value.trim()}\n\n${text}` : text; el.dispatchEvent(new Event("input", { bubbles: true })); }
  function v37Sync() {
    let b = document.getElementById("v37-fab");
    const show = !!v37Role() && v37Main() && !V37.open && !document.querySelector(".sso-sheet.show, .bio-sheet.show");
    if (!show) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement("button"); b.id = "v37-fab"; b.type = "button"; b.setAttribute("aria-label", "Ask @Helm"); b.setAttribute("data-helm-button", "");
      b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>@Helm</span>`;
      document.body.appendChild(b);
    }
    // V47 (decision 363): where it sits is decided in one place only (v43HelmDock, the top bar), batched
    // to the next frame; this used to measure the tab bar and set a bottom offset every half second that
    // the dock then took off again.
  }
  setInterval(() => v37Sync(), 500);
  addEventListener("resize", v37Sync);
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-helm-button], [data-v37-ask], [data-v37-close], [data-v37-stop], [data-v37-go], [data-v37-use], [data-v37-copy]"); if (!t) return;
    if (t.id === "v37-fab") return v37Open();
    if (t.dataset.v37Ask) return v37Ask(t.dataset.v37Ask);
    if (t.hasAttribute("data-v37-close")) return v37Close();
    if (t.hasAttribute("data-v37-stop")) { clearTimeout(V37.busy); V37.busy = 0; V37.turns.push({ id: ++V37.seq, who: "note", text: "Stopped. Ask again when you are ready." }); return v37Draw(); }
    if (t.dataset.v37Go) { const tab = t.dataset.v37Go; v37Close(); if (tabsFor().some((x) => x[0] === tab) || views[tab]) go(tab); return; }
    const id = Number(t.dataset.v37Use || t.dataset.v37Copy), turn = V37.turns.find((x) => x.id === id); if (!turn) return;
    const text = (document.querySelector(`[data-v37-draft="${id}"]`) || {}).value || turn.a.draft.text;
    if (t.dataset.v37Copy) { copyText(text, "The draft"); return; }
    const origin = V37.origin; v37Close();
    if (origin && origin.isConnected) { v37Fill(origin, text); origin.focus(); return; }
    go(turn.a.draft.tab);
    setTimeout(() => { const box = document.querySelector("#view textarea, main textarea, textarea"); if (box) { v37Fill(box, text); box.focus(); banner({ app: "ScholarHelm JA", title: "Draft added", body: "Check it, then tap Save or Send yourself." }); } }, 450);
  });
  document.addEventListener("submit", (e) => { const f = e.target.closest && e.target.closest("[data-v37-form]"); if (!f) return; e.preventDefault(); const i = f.querySelector("input"); const q = i.value; i.value = ""; v37Ask(q); });
  document.addEventListener("change", (e) => { if (e.target.matches && e.target.matches("[data-v37-tutor]")) V37.tutor = e.target.checked; });
  // "@Helm" typed in any notes or message box opens the sheet; the word is taken back out of the box.
  document.addEventListener("input", (e) => {
    const el = e.target; if (!(el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && /^(text|search|)$/.test(el.type)))) return;
    if (el.closest("#v37-sheet") || !/(^|\s)@helm(?![\w-])/i.test(el.value) || !v37Role()) return;
    el.value = el.value.replace(/(^|\s)@helm(?![\w-])[ \t]?/i, "$1");
    v37Open(el);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && V37.open) v37Close(); });
