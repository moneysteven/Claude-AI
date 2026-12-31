  // ===================================================================
  // V13, step 2b: the owner's chosen look, "B and C mixed" (Tuesday 15
  // December 2026). See docs/design/STEP2-MIX-BC.md and the mock-ups in
  // docs/design/mockups/. From B: the hero card, the child switcher in
  // the top bar, round quick actions, the timetable hero. From C: rounded
  // headings, a centred greeting, chunky cards with status pills,
  // attendance rings, rounded day chips, lesson cards and line drawings.
  // ===================================================================

  // ---------- One line icon set (24 px grid, 1.75 stroke), drawn to match the mock-ups ----------
  const V13_IC = {
    home: '<path d="M3.5 10 12 3.5l8.5 6.5v9.5a1 1 0 0 1-1 1H15v-6.5H9V20.5H4.5a1 1 0 0 1-1-1z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    book: '<path d="M2.5 5h6a3.5 3.5 0 0 1 3.5 3.5V20a2.5 2.5 0 0 0-2.5-2.5h-7z"/><path d="M21.5 5h-6A3.5 3.5 0 0 0 12 8.5V20a2.5 2.5 0 0 1 2.5-2.5h7z"/>',
    message: '<path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L3.5 20.5l1.4-4.6a8.5 8.5 0 1 1 15.6-4.4z"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15.5 6 9z"/><path d="M10.2 20.5a2 2 0 0 0 3.6 0"/>',
    chevD: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
    chevR: '<path d="m9.5 6 6 6-6 6"/>',
    check: '<path d="M19.5 6.5 9.5 17 4.5 12"/>',
    shield: '<path d="M12 3.2 19 6v5.6c0 4.4-3 8-7 9.2-4-1.2-7-4.8-7-9.2V6z"/><path d="m9.2 12 2 2 3.8-3.8"/>',
    pen: '<path d="M14 3.5H7A2.5 2.5 0 0 0 4.5 6v12A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3.5V9h5.5M8.5 13.5h7M8.5 17h4.5"/>',
    flask: '<path d="M9.5 3.5h5M10.3 3.5v6L5 18.2a1.5 1.5 0 0 0 1.3 2.3h11.4a1.5 1.5 0 0 0 1.3-2.3l-5.3-8.7v-6M7.6 15h8.8"/>',
    clipboard: '<rect x="5" y="4.5" width="14" height="16" rx="2.5"/><path d="M9 4.5V3.5h6v1"/><path d="m9 13 2 2 4-4"/>',
    wallet: '<rect x="3.5" y="6" width="17" height="13.5" rx="2.5"/><path d="M3.5 10h17M15.5 15h2"/>',
    send: '<path d="M20.5 3.5 11 13M20.5 3.5 14.5 20.5l-3.5-7.5-7.5-3.5z"/>',
    file: '<path d="M14 3.5H7A2.5 2.5 0 0 0 4.5 6v12A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3.5V9h5.5M8.5 13h7M8.5 16.5h7"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7"/><path d="M9 11.5h.01M12 11.5h.01M15 11.5h.01M9 15h.01M12 15h.01M15 15h.01M9 18h.01M12 18h.01M15 18h.01" stroke-width="2.4"/>',
    globe: '<circle cx="12" cy="12" r="8.75"/><path d="M3.25 12h17.5M12 3.25c2.4 2.4 3.6 5.3 3.6 8.75S14.4 18.4 12 20.75C9.6 18.4 8.4 15.5 8.4 12S9.6 5.6 12 3.25z"/>',
    lang: '<path d="M3.5 5.5h9M8 3.5v2M10.5 5.5c-.8 3.6-3 6.4-6.5 8M5.8 9c1 1.8 2.6 3.2 4.7 4.3M12.5 20.5l4-9 4 9M13.8 17.5h5.4"/>',
    monitor: '<rect x="3" y="4.5" width="18" height="12" rx="2.5"/><path d="M8.5 20.5h7M12 16.5v4"/>',
    run: '<path d="M3 12h4l2.5-7 5 14 2.5-7h4"/>',
    palette: '<path d="M12 20.75a8.75 8.75 0 1 1 8.75-8.75c0 2.1-1.7 3.4-3.8 3.4h-1.6a1.6 1.6 0 0 0-1.2 2.7 1.6 1.6 0 0 1-1.2 2.65z"/><path d="M7.6 11.2h.01M9.8 7.6h.01M14.2 7.6h.01M16.6 11.2h.01" stroke-width="2.6"/>',
    english: '<path d="M5 5a1.5 1.5 0 0 1 1.5-1.5h12v14H6.5A1.5 1.5 0 0 0 5 19z"/><path d="M5 19a1.5 1.5 0 0 0 1.5 1.5h12v-3M9 8h6"/>',
    cup: '<path d="M4.5 8.5h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M16.5 10h1.3a2.5 2.5 0 0 1 0 5h-1.3M8.5 3.5v2M12.5 3.5v2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>',
    search: '<circle cx="11" cy="11" r="6.75"/><path d="m20.5 20.5-4.7-4.7"/>',
    homeGo: '<path d="M3 21h18M5 21V10l7-5.5 7 5.5v11M10 21v-5h4v5"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    chart: '<path d="M4 20.5h16M7 16.5v-5M12 16.5V6.5M17 16.5v-8"/>',
    userPlus: '<circle cx="10" cy="8.5" r="4"/><path d="M3 20.5c.8-3.8 3.6-6 7-6 1.6 0 3 .4 4.2 1.2M18.5 13.5v6M15.5 16.5h6"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.7-3.4 3.3-5.5 6.5-5.5s5.8 2.1 6.5 5.5M15.5 5.2a3.5 3.5 0 0 1 0 6.6M17.5 14.8c2.1.7 3.5 2.5 4 5.2"/>',
    megaphone: '<path d="M3.5 10v4a1 1 0 0 0 1 1H7l7 4.5v-15L7 9H4.5a1 1 0 0 0-1 1zM17.5 9a4 4 0 0 1 0 6"/>',
    alert: '<path d="M12 3.8 21 19.5H3z"/><path d="M12 10v4.2M12 17h.01"/>',
    target: '<circle cx="12" cy="12" r="8.75"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".6"/>',
    bus: '<rect x="4.5" y="3.5" width="15" height="14" rx="3"/><path d="M4.5 11h15M8 17.5v2.5M16 17.5v2.5M8 14.5h.01M16 14.5h.01"/>',
    note: '<path d="M6 3.5h9l4.5 4.5v12.5H6z"/><path d="M14.5 3.5V8h5M9 12h7M9 15.5h5"/>',
  };
  const v13Ic = (n, s = 22) => `<svg class="v13-ic" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${V13_IC[n] || V13_IC.book}</svg>`;
  const v13Crest = () => `<svg class="v13-crest-svg" width="22" height="25" viewBox="0 0 28 32" aria-hidden="true"><path class="c-sh" d="M14 1.5 25.5 5v10.2c0 7.3-4.9 12.6-11.5 15.3C7.4 27.8 2.5 22.5 2.5 15.2V5z"/>${v13CrestText()}<path class="c-ln" d="M8.5 25.2c3.5-1.4 7.5-1.4 11 0"/></svg>`;
  // V21: the crest carries the picked school's initials.
  function v13CrestText(name) { const t = lvInitials(name || v13School()); return `<text class="c-tx" x="14" y="18.6" text-anchor="middle" style="font-size:${t.length > 2 ? 7.4 : 9.5}px">${esc(t)}</text>`; }
  const v13T = (n) => `${hhmm(n)} ${n < 720 ? "am" : "pm"}`;
  const v13Range = (a, b) => ((a < 720) === (b < 720) ? `${hhmm(a)} to ${v13T(b)}` : `${v13T(a)} to ${v13T(b)}`);
  // Titles without a full stop, British style: "Mr Lewis", "Mrs Brown".
  const v13Nm = (n) => String(n || "").replace(/\b(Mr|Mrs|Ms|Dr)\./g, "$1");
  const v13Reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
  const v13Tone = (p) => (p >= 90 ? "g" : p >= 85 ? "o" : "r");
  const v13Grade = (k) => { const c = getClass(k.classId); return c && c.grade ? `Grade ${c.grade}` : cname(k.classId); };
  function v13SubIcon(sub) {
    const s = String(sub || "");
    return /math/i.test(s) ? "calc" : /english|literat/i.test(s) ? "english" : /spanish|french|language/i.test(s) ? "lang" : /social|geograph|history|caribbean/i.test(s) ? "globe"
      : /information|computer/i.test(s) ? "monitor" : /physical/i.test(s) ? "run" : /art|music|drama/i.test(s) ? "palette" : /science|biolog|chemist|physics|agri/i.test(s) ? "flask"
      : /business|account|econom/i.test(s) ? "wallet" : /religio|devotion/i.test(s) ? "sun" : "book";
  }
  // Pills on the right of each to-do card: Waiting / Tomorrow (orange), a date (grey), Overdue (red), Done (green).
  const v13Pill = (text, tone = "") => `<span class="v13-pill ${tone}">${esc(text)}</span>`;
  function v13DuePill(d, iso) {
    if (d == null) return v13Pill("No date");
    if (d < 0) return v13Pill("Overdue", "r");
    if (d === 0) return v13Pill("Today", "o");
    if (d === 1) return v13Pill("Tomorrow", "o");
    return v13Pill(fmtDate(iso));
  }
  function v13Ring(pct, size = 76, tone = "r") {
    const r = (size - 8) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct || 0));
    return `<svg class="v13-ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="v13-ring-bg"/>
      ${p > 0 ? "" : "<!--"}<circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="v13-ring-fg ${tone}" style="--c:${c.toFixed(1)};--d:${(c * p / 100).toFixed(1)}" stroke-dasharray="${(c * p / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>${p > 0 ? "" : "-->"}</svg>`;
  }
  // Hand-drawn line drawings for empty states: neutral strokes, one green detail at most.
  function v13Illo(kind) {
    const base = '<path class="il-soft" d="M30 118c18-3 40-2 66-3.4s54 1.6 74-1.1"/>';
    const sun = '<circle class="il-line" cx="36.5" cy="40.5" r="7.6"/><path class="il-line" d="M36.6 25.4v3.6M36.4 52.2v3.5M21.6 40.4h3.6M48 40.6h3.6M26 30l2.5 2.4M44.6 48.7l2.5 2.5M26.1 51l2.5-2.5M44.8 32.4l2.4-2.5"/>';
    const sprig = '<path class="il-line" d="M164.5 117.4c-1.6-12.4.3-24.6 6.8-35.4"/><path class="il-leaf" d="M166.2 100.5c-7.9-.8-12.6-6.2-13.4-12.9 7.3.2 12.6 5.4 13.4 12.9z"/><path class="il-leaf" d="M168.6 90.4c1.6-7.4 7.4-11.6 14.2-11.4-1.3 7.2-7 11.4-14.2 11.4z"/><path class="il-leaf" d="M171 82.4c-4-6-3.2-12.6 1.4-17.3 3.6 5.6 2.9 12.3-1.4 17.3z"/>';
    const spark = '<path class="il-line" d="M150.4 28.6v8.4M146.2 32.8h8.4M171.8 46.4v5.2M169.2 49h5.2"/>';
    const tick = (x, y) => `<circle class="il-ok" cx="${x}" cy="${y}" r="9.2"/><path class="il-ok-line" d="m${x - 4.2} ${y + .3} 3 3 5.3-6"/>`;
    const body = {
      letter: `<path class="il-fill" d="M55.5 63.2 99.6 33.8c.8-.5 1.8-.5 2.6 0l43.9 29.6v49.4c0 1.6-1.2 2.7-2.8 2.7H58.2c-1.5 0-2.8-1.2-2.8-2.8z"/><path class="il-card" d="M66.4 76.5 66 44.6c0-2.3 1.7-3.9 4-3.9l61.2.4c2.2 0 3.9 1.8 3.9 4l-.2 31.8"/><path class="il-line" d="M78.5 53.3c9.4-.6 18.5-.4 26.7.2M78.4 62.6c13.8-.5 28.7-.3 43.7.4"/>${tick(122.4, 53.6)}<path class="il-card" d="M55.6 64.1 98.4 92.6c1.5 1 3.4 1 4.9 0l42.8-28.8v49c0 1.6-1.3 2.9-2.9 2.9H58.3c-1.5 0-2.7-1.2-2.7-2.7z"/><path class="il-line" d="M56.6 114 88.2 85.4M145.2 114.3l-32-28.7"/>`,
      homework: `<path class="il-fill" d="M58 46c14-4.6 28-4.2 42 2.4v62.4c-14-6.4-28-6.8-42-2.2z"/><path class="il-card" d="M100 48.4c14-6.6 28-7 42-2.4v62.6c-14-4.6-28-4.2-42 2.2z"/><path class="il-line" d="M100 48.4v62.4M68 60.5c7.6-1.6 15-1.3 22.5 1M68 72c7.6-1.6 15-1.3 22.5 1M110 61.5c7.5-2.3 14.9-2.6 22.4-1M110 73c7.5-2.3 14.9-2.6 22.4-1"/><path class="il-line" d="m120.8 30.6 15.6 15.6-15 15-9.2 2 2-9.3zM131.8 41.6l-4.8-4.8"/>${tick(146, 90)}`,
      messages: `<path class="il-card" d="M58 40.5h58c3 0 5.5 2.5 5.5 5.5v30c0 3-2.5 5.5-5.5 5.5H80l-14 11.5V81.5h-8c-3 0-5.5-2.5-5.5-5.5V46c0-3 2.5-5.5 5.5-5.5z"/><path class="il-line" d="M66 55.5c13.6-.6 27.4-.4 41.4.2M66 66.5c9-.5 18-.3 27 .2"/><path class="il-fill" d="M131.5 66h12c2.8 0 5 2.2 5 5v24c0 2.8-2.2 5-5 5H140v9.5l-11.5-9.5h-27c-2.8 0-5-2.2-5-5V90"/>${tick(140, 80)}`,
      lessons: `<rect class="il-card" x="60" y="42" width="82" height="70" rx="9"/><path class="il-line" d="M60 60h82M80 34v15M122 34v15"/><path class="il-line" d="M76 76h8M96 76h8M116 76h8M76 92h8M96 92h8"/>${tick(120, 94)}`,
    }[kind] || "";
    return `<svg class="v13-illo" width="200" height="132" viewBox="0 0 200 132" aria-hidden="true">${base}${body}${sun}${sprig}${spark}</svg>`;
  }
  const v13Empty = (kind, title, text) => `<div class="v13-empty">${v13Illo(kind)}<p class="v13-empty-t">${esc(title)}</p><p class="v13-empty-s">${esc(text)}</p></div>`;

  // ---------- Building blocks ----------
  const v13Sec = (title, count = 0, right = "") => `<div class="v13-sec"><h2>${esc(title)}${count ? ` <span class="v13-count">${count}</span>` : ""}</h2>${right}</div>`;
  const v13Link = (attrs, label = "See all") => `<button type="button" class="v13-link" ${attrs}>${esc(label)}</button>`;
  const v13Task = (x) => `<button type="button" class="v13-task" ${x.attrs || ""}><span class="v13-tic">${v13Ic(x.icon || "file")}</span><span class="v13-tt"><b>${esc(x.title)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ""}</span>${x.pill || ""}</button>`;
  const v13Quick = (items) => `<nav class="v13-quick" aria-label="Quick actions">${items.map(([ic, l, a]) => `<button type="button" class="v13-q" ${a}><span class="v13-qc">${v13Ic(ic)}</span><span class="v13-ql">${esc(l)}</span></button>`).join("")}</nav>`;
  function v13Greet(name) {
    const sch = v13School();
    return `<header class="v13-greet"><h1>${greet()}${name ? `, ${esc(name)}` : ""}</h1><p>${fmtDate(todayISO(), true)}</p>${sch ? `<p class="v13-school">${esc(sch)}</p>` : ""}</header>`;
  }
  function v13School() {
    let k = null;
    try { k = S.role === "parent" && signedIn("parent") ? curKid() : S.role === "student" && S.stu.signedIn ? findStudent(S.stu.signedIn) : null; } catch (_) { k = null; }
    if (k) { const sc = schoolById(k.schoolId); if (sc) return sc.name; }
    try { if (typeof isPrimRole === "function" && isPrimRole()) return PRIM_SCHOOL.name; } catch (_) { /* not a primary role */ }
    const ns = document.querySelector(".nav-school"); return (ns && ns.textContent.trim()) || SCHOOL;
  }
  const v13First = (n) => first(String(n || "").replace(/^(Mr|Mrs|Ms|Miss|Dr)\.? /, ""));
  // Staff are greeted by title and surname, British style with no full stop: "Mr Campbell", "Mrs Henry".
  const v13Formal = (n) => { const m = String(n || "").match(/^(Mr|Mrs|Ms|Miss|Dr)\.?\s+(.*)$/); return m ? `${m[1]} ${m[2].split(/\s+/).pop()}` : String(n || ""); };
  // The hero card (B): ink in Day, white in Night. One big number, one status line, a bar, one green button.
  function v13Hero(o) {
    return `<section class="v13-hero${o.cls ? " " + o.cls : ""}" ${o.attrs || ""}>
      <div class="v13-hero-h"><span>${o.label}</span>${o.tag ? `<span class="v13-hero-tag">${v13Crest()}${esc(o.tag)}</span>` : ""}</div>
      <p class="v13-hero-num" ${o.n != null ? `data-n="${o.n}"` : ""}>${o.num}${o.unit ? `<small>${o.unit}</small>` : ""}</p>
      <p class="v13-hero-st ${o.tone || ""}">${o.status}</p>
      ${o.bar != null ? `<div class="v13-hero-bar ${o.barTone || ""}"><i style="--w:${Math.max(0, Math.min(100, o.bar))}%"></i>${o.mark != null ? `<b style="left:${o.mark}%"></b>` : ""}</div>` : ""}
      ${o.btn ? `<button type="button" class="v13-btn" ${o.btn[2]}>${v13Ic(o.btn[0], 20)}<span>${esc(o.btn[1])}</span></button>` : ""}</section>`;
  }
  // The lesson hero (B timetable): "Now" pill, time range, subject, room and teacher, bar, next lesson.
  function v13LessonHero(cur, nx, extra = "", btn = null) {
    const n = jmMins(), l = cur || nx; if (!l) return "";
    const pct = cur ? Math.round(((n - cur.start) / (cur.end - cur.start)) * 100) : 0;
    const who = l.cls ? `Class ${esc(l.cls.name)}` : esc(v13Nm(l.teacher));
    const after = cur ? nx : null;
    return `<section class="v13-hero lh"${extra}>
      <div class="v13-hero-h start"><span class="v13-now inv">${cur ? "Now" : nx && nx.start - n <= 60 ? `In ${nx.start - n} min` : "Next"}</span><span>${v13Range(l.start, l.end)}</span></div>
      <p class="v13-hero-title">${esc(l.sub)}</p><p class="v13-hero-sub">${esc(l.room || roomFor(l.sub, l.cls && l.cls.name))}${who ? ` · ${who}` : ""}</p>
      ${cur ? `<div class="v13-hero-bar g"><i style="--w:${pct}%"></i></div>` : `<div class="v13-hero-gap"></div>`}
      <div class="v13-hero-next">${after ? `<span>Next at ${v13T(after.start)}</span><b>${esc(after.sub)} · ${esc(after.room || roomFor(after.sub, after.cls && after.cls.name))}</b>` : cur ? `<span>Last lesson today</span><b>Ends at ${v13T(cur.end)}</b>` : `<span>${n < l.start && l.start - n < 600 ? `Starts in ${plural(l.start - n, "minute")}` : `Starts at ${v13T(l.start)}`}</span><b>${l.period ? `Period ${l.period}` : esc(v13Nm(l.teacher))}</b>`}</div>
      ${btn ? `<button type="button" class="v13-btn" ${btn[2]}>${v13Ic(btn[0], 20)}<span>${esc(btn[1])}</span></button>` : ""}</section>`;
  }
  // A lesson card (C): finished ones fade with a tick, the current one is larger with a green outline.
  function v13LessonCard(o) {
    const n = jmMins(), left = o.now ? o.end - n : 0, pct = o.now ? Math.round(((n - o.start) / (o.end - o.start)) * 100) : 0;
    return `<button type="button" class="v13-les${o.now ? " now" : ""}${o.done ? " done" : ""}${o.cancel ? " cancel" : ""}" ${o.attrs || ""}>
      <span class="v13-tic">${v13Ic(o.icon, o.now ? 24 : 22)}</span>
      <span class="v13-tt">${o.now ? `<span class="v13-now">Now · ${plural(left, "minute")} left</span>` : ""}<b>${esc(o.title)}</b><small>${esc(o.meta)}</small>${o.now ? `<span class="v13-lbar"><i style="--w:${pct}%"></i></span>` : ""}</span>
      ${o.done ? `<span class="v13-done" aria-label="Finished">${v13Ic("check", 16)}</span>` : ""}</button>`;
  }
  const v13Brk = (icon, text) => `<div class="v13-brk">${v13Ic(icon, 18)}<span>${esc(text)}</span></div>`;

  // ---------- Things to do (parents and students) ----------
  function v13Todo(kids) {
    const out = [], you = S.role === "student", nm = (k) => (you ? "You" : first(k.name));
    if (S.role === "parent" && signedIn("parent") && !hasConsent())
      out.push({ rank: 1, icon: "shield", title: "Consent form", sub: `How the school uses ${kids.length > 1 ? "your children's" : "your child's"} information`, pill: v13Pill("Waiting", "o"), attrs: `data-tool="security" data-secview="privacy"` });
    kids.forEach((k) => {
      const a = S.attendance[k.id];
      if (a === "absent") out.push({ rank: 0, icon: "clipboard", title: you ? "Marked absent today" : `${first(k.name)} is absent today`, sub: "Send a note to the form teacher", pill: v13Pill("Today", "r"), attrs: `data-tool="absnote"` });
      else if (a === "late") out.push({ rank: 1, icon: "clipboard", title: you ? "Marked late today" : `${first(k.name)} was late today`, sub: cname(k.classId), pill: v13Pill("Today", "o"), attrs: S.role === "parent" ? `data-go="child" data-kid="${k.id}"` : `data-go="timetable"` });
    });
    if (S.role === "parent") {
      const imp = S.reports.filter((r) => r.parentId === S.auth.parent && !r.seen).length;
      if (imp) out.push({ rank: 0, icon: "note", title: `${imp === 1 ? "A note" : `${imp} notes`} from a teacher`, sub: "Marked important", pill: v13Pill("New", "r"), attrs: `data-go="school"` });
    }
    docsFor(kids).forEach((d) => {
      if (docStatus(d)[1] !== "todo") return;
      const dd = d.due ? daysUntil(d.due) : null;
      out.push({ rank: dd != null && dd < 0 ? 0 : dd != null && dd <= 1 ? 1 : 2, icon: d.type === "slip" ? "pen" : "file", title: d.title.replace(/&/g, "and"), sub: `${nm(k0(d))} · ${d.type === "slip" ? "to sign" : d.type === "form" ? "to fill in" : "to read and sign"}`,
        pill: d.due ? v13DuePill(dd, d.due) : v13Pill("Waiting", "o"), attrs: `data-go="school" data-scroll="#sec-docs"` });
    });
    function k0(d) { return d.kid || kids[0]; }
    kids.forEach((k) => hwItems(k).filter((x) => !x.done && x.d != null && x.d <= 3).forEach((x) => out.push({ rank: x.d < 0 ? 0 : x.d <= 1 ? 1 : 2, icon: "pen", title: `${x.p.subject} homework`, sub: `${you ? "" : first(k.name) + " · "}${x.p.title}`, pill: v13DuePill(x.d, x.p.due), attrs: `data-tool="homework"` })));
    kids.forEach((k) => S.sbas.filter((c) => c.classId === k.classId && S.progress[c.id + "|" + k.id] !== "submitted").forEach((c) => {
      let n = 0; try { n = stageOf(c, k); } catch (_) { n = 0; }
      if (n >= 4) return;
      let due = c.due; try { due = stageDue(c, n); } catch (_) { due = c.due; }
      const d = daysUntil(due); if (d > 14) return;
      out.push({ rank: d < 0 ? 0 : 2, icon: "flask", title: `${c.subject} SBA`, sub: `${you ? "" : first(k.name) + " · "}stage ${n + 1}, ${(sbaStagesOf(c)[n] || c.title).toLowerCase()}`, pill: v13DuePill(d, due), attrs: you ? `data-go="mysba"` : `data-go="child" data-kid="${k.id}"` });
    }));
    if (you) kids.forEach((k) => v11Study().filter((it) => it.classId === k.classId && daysUntil(it.date) >= 0 && daysUntil(it.date) <= 7).forEach((it) => {
      out.push({ rank: 2, icon: "target", title: `Revise for the ${it.title.charAt(0).toLowerCase() + it.title.slice(1)}`, sub: (it.topics || []).slice(0, 2).join(", "), pill: v13DuePill(daysUntil(it.date), it.date), attrs: `data-tool="study"` });
    }));
    return out.sort((a, b) => a.rank - b.rank);
  }
  function v13TodoSection(list, title = "Things to do") {
    const all = !!S.v13All, shown = all ? list : list.slice(0, 4);
    return `<section class="v13-group v13-todo">${v13Sec(title, list.length, list.length > 4 ? v13Link(`data-v13-all="1"`, all ? "Show less" : "See all") : "")}
      ${list.length ? `<div class="v13-tasks">${shown.map(v13Task).join("")}</div>` : v13Empty("letter", "All caught up", "Nothing needs you right now. We will let you know when something does.")}</section>`;
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v13-all]"); if (!t) return;
    S.v13All = !S.v13All; rerenderKeepScroll();
  });

  // ---------- Your children: attendance rings ----------
  function v13Kids(kids) {
    return `<section class="v13-group">${v13Sec(kids.length > 1 ? "Your children" : "Your child")}
      <div class="v13-kids n${Math.min(kids.length, 3)}">${kids.map((k) => {
        const on = kidOnApp(k) /* Checkpoint 6: one status for every screen */, p = on ? attPct(k) : 0, tone = on ? v13Tone(p) : "";
        return `<button type="button" class="v13-kid${curKid() && curKid().id === k.id && kids.length > 1 ? " sel" : ""}" data-go="child" data-kid="${k.id}">
          <span class="v13-ringw">${v13Ring(p, 72, tone)}<span class="v13-kav">${esc(first(k.name).charAt(0))}</span></span>
          <b>${esc(first(k.name))}</b><small>${esc(v13Grade(k))}</small>${on ? v13Pill(`${p}% attendance`, tone) : v13Pill("Not on the app yet")}</button>`;
      }).join("")}</div>
      ${kids.some((k) => kidOnApp(k)) ? `<p class="v13-foot">This term so far. The school's target is 90%.</p>` : ""}</section>`;
  }
  // ---------- From the school ----------
  function v13FromSchool(kids) {
    const seen = new Set(), list = docsFor(kids).filter((d) => d.type === "notice" && !seen.has(d.id) && seen.add(d.id)).slice(0, 2);
    return `<section class="v13-group">${v13Sec("From the school")}
      ${list.length ? `<div class="v13-tasks">${list.map((d) => v13Task({ icon: "megaphone", title: d.title, sub: d.at ? `Sent ${fmtDate(d.at, true)}` : "Notice", pill: v13Pill("Read"), attrs: `data-go="school" data-scroll="#sec-docs"` })).join("")}</div>`
        : v13Empty("letter", "All caught up", `No new notices from ${v13School()}. We will let you know when there is one.`)}</section>`;
  }

  // ---------- Lessons now and next ----------
  function v13NowNext(cid, teacherList) {
    const live = isSchoolDay(), n = jmMins(), wd = live ? todayWd() : 0;
    const ls = teacherList ? teacherList(wd) : daySlots(cid, wd).filter((x) => x.kind === "lesson");
    if (!live) return { live, cur: null, nx: ls[0] || null, ls };
    return { live, cur: ls.find((x) => x.start <= n && n < x.end) || null, nx: ls.find((x) => x.start > n) || null, ls };
  }

  // ---------- Home: parents and students ----------
  const v13Home0 = views.home;
  views.home = () => {
    if (!(S.role === "parent" || S.role === "student") || !signedIn(S.role)) return v13Home0();
    const me = whoAmI(), kids = myPeople().filter(Boolean), stu = S.role === "student" ? kids[0] : null;
    const name = me ? v13First(me.name) : "";
    if (stu) return v13StudentHome(stu, name);
    const k = curKid() || kids[0];
    let hero = "";
    if (k) {
      const on = kidOnApp(k), reg = on ? v10RegWithToday(k) : [], days = reg.length, here = reg.filter((x) => x.v !== "absent").length, p = on ? attPct(k) : 0;
      hero = v13Hero({ label: "Attendance this term", tag: v13Grade(k),
        num: on ? String(p) : "Not yet", n: on ? p : null, unit: on ? "%" : "", cls: on ? "" : "v13-lesson",
        status: on ? (p >= 90 ? `Above the 90% target · ${here} of ${days} days` : `Below the 90% target · ${here} of ${days} days`) : `${esc(schoolById(k.schoolId).name)} isn't on ScholarHelm JA yet. ${esc(first(k.name))}'s attendance shows here once it joins.`,
        tone: on && p < 90 ? "r" : "", bar: on ? p : null, mark: on ? 90 : null, barTone: on && p >= 90 ? "g" : "",
        btn: ["send", "Send an absence note", `data-tool="absnote"`] });
    }
    return `<div class="v13-home">${v13Greet(name)}
      <div class="v13-grid">
        <div class="v13-a">${hero}${v13Quick([["message", "Message", `data-go="school" data-scroll="#sec-msg"`], ["calendar", "Timetable", `data-go="timetable" data-ttmode="week"`], ["wallet", "Fees", `data-tool="fees"`], ["file", "Report", `data-go="grades"`]])}</div>
        <div class="v13-b">${v13TodoSection(v13Todo(kids))}</div>
        <div class="v13-c">${kids.length ? v13Kids(kids) : ""}</div>
        <div class="v13-d">${v13FromSchool(kids)}</div>
      </div></div>
      <button type="button" class="v12-plain" data-go="child">Add or manage children</button>
      <div class="tab-space"></div>`;
  };
  function v13StudentHome(k, name) {
    let hero;
    // Stage 1 Checkpoint 1 (31 December 2026): on a holiday or between terms, the break, not a lesson
    // (the one shared term state, shTermState in v43.js).
    const ts = typeof shTermState === "function" ? shTermState() : null;
    if (ts && !ts.school) {
      hero = v13Hero({ label: esc(ts.why), tag: cname(k.classId), num: "No school today", cls: "v13-lesson v43-break", status: esc(ts.back), btn: ["calendar", "See the school calendar", `data-tool="calsync"`] });
    } else if (k.schoolId === "dhs") {
      const u = v13NowNext(k.classId), l = u.cur || u.nx, n = jmMins();
      if (l) {
        hero = v13LessonHero(u.cur, u.nx, "", ["calendar", "See my day", `data-go="timetable" data-ttmode="week"`]);
      } else {
        hero = v13Hero({ label: "Today", tag: cname(k.classId), num: "Done", cls: "v13-lesson", status: `Classes are over for today. ${esc(DAYS[(todayWd() + 1) % 5])} starts at 7:45 am.`, btn: ["calendar", "See tomorrow", `data-go="timetable" data-ttmode="week"`] });
      }
    } else {
      hero = v13Hero({ label: "Your school", num: "Soon", cls: "v13-lesson", status: `${esc(schoolById(k.schoolId).name)} hasn't put its timetable on ScholarHelm JA yet.`, btn: ["pen", "Open homework", `data-tool="homework"`] });
    }
    let pts = 0; try { pts = meritTotal(k); } catch (_) { pts = 0; }
    const merit = `<button type="button" class="v13-mini" data-tool="merits"><span class="v13-tic">${v13Ic("star")}</span><span class="v13-tt"><b>${plural(pts, "merit point")}</b><small>This term, from your teachers</small></span>${v13Ic("chevR", 18)}</button>`;
    return `<div class="v13-home">${v13Greet(name)}
      <div class="v13-grid">
        <div class="v13-a">${hero}${v13Quick([["pen", "Homework", `data-tool="homework"`], ["chart", "Grades", `data-go="mygrades"`], ["flask", "SBA", `data-go="mysba"`], ["target", "Study", `data-tool="study"`]])}</div>
        <div class="v13-b">${v13TodoSection(v13Todo([k]))}</div>
        <div class="v13-c"><section class="v13-group">${v13Sec("Merit points")}${merit}</section></div>
      </div></div><div class="tab-space"></div>`;
  }

  // ---------- Home: teachers (the Register tab) ----------
  // The old greeting, Today list, tiles and class list give way to the hero, quick actions and lesson cards.
  function v13Strip(html, sel) {
    const t = document.createElement("template"); t.innerHTML = html;
    [...t.content.children].forEach((el) => { if (sel.some((s) => el.matches(s))) el.remove(); });
    return t.innerHTML;
  }
  const v13Office0 = views.office;
  views.office = (...a) => {
    const h = String(v13Office0(...a));
    if (S.role !== "teacher" || !signedIn("teacher") || S.staffKind) return h;
    const me = whoAmI(), name = me ? v13Formal(me.name) : "";
    const [, , form] = meTeacher(), kids = S.students.filter((k) => k.classId === form.id), marked = kids.filter((k) => S.attendance[k.id]).length;
    const u = v13NowNext(null, myTeachDay), n = jmMins();
    let hero;
    // Stage 1 Checkpoint 1 (31 December 2026): a day with no school says so (shTermState in v43.js), and the
    // register reminder is neutral: no bar, so no grade word (Support) and no grade colour.
    const ts = typeof shTermState === "function" ? shTermState() : null;
    if (ts && !ts.school) {
      hero = v13Hero({ label: `Form class ${esc(form.name)} · ${esc(ts.why)}`, tag: form.grade ? `Grade ${form.grade}` : "", num: "No school today", cls: "v13-lesson v43-break",
        status: esc(ts.back), btn: ["calendar", "See the school calendar", `data-tool="calsync"`] });
    } else if (!marked && u.live) {
      hero = v13Hero({ label: `Form class ${esc(form.name)} · register`, tag: form.grade ? `Grade ${form.grade}` : "", num: String(kids.length), n: kids.length, unit: " students",
        status: `Not taken yet · usually by 8:15 am`, btn: ["clipboard", "Take the register", `data-scroll="#reg-anchor"`] });
    } else if (u.cur || u.nx) {
      hero = v13LessonHero(u.cur, u.nx);
    } else {
      const abs = kids.filter((k) => S.attendance[k.id] === "absent").length;
      hero = v13Hero({ label: `Form class ${esc(form.name)} · here today`, num: String(kids.length ? Math.round(((kids.length - abs) / kids.length) * 100) : 0), unit: "%",
        status: `${plural(abs, "student")} absent · no more lessons today`, bar: kids.length ? ((kids.length - abs) / kids.length) * 100 : 0, barTone: "g" });
    }
    const today = u.ls.map((x) => v13LessonCard({ icon: v13SubIcon(x.sub), title: `${x.sub} · ${x.cls.name}`, meta: `${v13T(x.start)} · ${roomFor(x.sub, x.cls.name)} · Period ${x.period}`,
      now: u.live && x.start <= n && n < x.end, done: u.live && x.end <= n, start: x.start, end: x.end, attrs: `data-go="timetable"` })).join("");
    let warn = 0; try { warn = x11WarnKids().list.length; } catch (_) { warn = 0; }
    const top = `<div class="v13-home">${v13Greet(name)}
      <div class="v13-grid">
        <div class="v13-a">${hero}${v13Quick([["pen", "Homework", `data-tool="hwman"`], ["chart", "Marks", `data-go="gradebook"`], ["star", "Merit", `data-tool="merits"`], ["message", "Message", `data-go="texts" data-txmode="texts"`]])}</div>
        <div class="v13-b"><section class="v13-group">${v13Sec(u.live ? "Today" : "Monday", u.ls.length, v13Link(`data-go="timetable"`, "Timetable"))}
          ${today ? `<div class="v13-tasks">${today}</div>` : v13Empty("lessons", "No lessons today", "Enjoy the free time. Your next lessons show here.")}</section></div>
        <div class="v13-c"><section class="v13-group">${v13Sec("Early warning")}
          ${v13Task({ icon: "alert", title: warn ? `${plural(warn, "child")} slipping`.replace("childs", "children") : "Nobody slipping", sub: "Attendance under 90% or marks down in 2 subjects", pill: warn ? v13Pill("Waiting", "o") : v13Pill("Done", "g"), attrs: `data-tool="warn"` })}</section></div>
      </div></div>`;
    return top + v13Strip(h, [".home-hero", "#today-strip", ".search-bar", ".home-sec", ".tiles", ".tday"]);
  };

  // ---------- Home: school admin (the Overview tab) ----------
  const v13Admin0 = views.admin;
  views.admin = (...a) => {
    const h = String(v13Admin0(...a));
    if (S.role !== "admin" || !signedIn("admin")) return h;
    const t = document.createElement("template"); t.innerHTML = h;
    const me = whoAmI(), name = me ? v13Formal(me.name) : "";
    const kids = kidsAll(), cls = [...new Set(kids.map((k) => k.classId))], taken = cls.filter((c) => kids.some((k) => k.classId === c && S.attendance[k.id])).length;
    const marked = kids.filter((k) => S.attendance[k.id]), abs = marked.filter((k) => S.attendance[k.id] === "absent").length, late = marked.filter((k) => S.attendance[k.id] === "late").length;
    let hero;
    if (marked.length) {
      const p = Math.round(((marked.length - abs) / marked.length) * 100);
      hero = v13Hero({ label: "Here today", tag: v13School(), num: String(p), n: p, unit: "%", status: `${plural(abs, "student")} absent · ${late} late · ${taken} of ${plural(cls.length, "register")} taken`, tone: p < 90 ? "r" : "",
        bar: p, mark: 90, barTone: p >= 90 ? "g" : "", btn: ["clipboard", "See who is absent", `data-go="people" data-pmode="attendance"`] });
    } else {
      const term = kids.length ? Math.round(kids.reduce((s, k) => s + attPct(k), 0) / kids.length) : 0;
      // The register reminder is neutral (Stage 1 Checkpoint 1); on a day with no school it says so.
      const ts = typeof shTermState === "function" ? shTermState() : null;
      hero = v13Hero({ label: "Attendance this term", tag: v13School(), num: String(term), n: term, unit: "%", status: ts && !ts.school ? `No school today · ${esc(ts.why)}` : `No registers in yet today · 0 of ${cls.length} taken`,
        bar: term, mark: 90, barTone: term >= 90 ? "g" : "", btn: ["clipboard", "See today's registers", `data-go="people" data-pmode="attendance"`] });
    }
    // Needs doing: the briefing's open items, the waiting cards and the Today list, as chunky cards.
    const need = [];
    t.content.querySelectorAll(".brief").forEach((b) => {
      const num = Number((b.querySelector("b") || {}).textContent || 0); if (!num || !(b.classList.contains("o") || b.classList.contains("r"))) return;
      const at = [...b.attributes].filter((x) => x.name.startsWith("data-")).map((x) => `${x.name}="${esc(x.value)}"`).join(" ");
      const lbl = (b.querySelector("span") || {}).textContent || "";
      need.push({ rank: b.classList.contains("r") ? 0 : 1, icon: /cover/i.test(lbl) ? "calendar" : /incident/i.test(lbl) ? "alert" : "users", title: `${num} ${lbl.charAt(0).toLowerCase() + lbl.slice(1)}`, sub: (b.querySelector("small") || {}).textContent || "", pill: v13Pill("Today", b.classList.contains("r") ? "r" : "o"), attrs: at });
    });
    [...t.content.children].filter((el) => el.matches(".pend-card:not([data-v10-dir])")).forEach((b) => {
      const at = [...b.attributes].filter((x) => x.name.startsWith("data-")).map((x) => `${x.name}="${esc(x.value)}"`).join(" ");
      need.push({ rank: 1, icon: /licen|bus/i.test(b.textContent) ? "bus" : "userPlus", title: (b.querySelector("b") || {}).textContent || "", sub: (b.querySelector("span") || {}).textContent || "", pill: v13Pill("Waiting", "o"), attrs: at });
      b.remove();
    });
    todayItems().filter((x) => x.tone === "r" || x.tone === "o").forEach((x) => need.push({ rank: x.tone === "r" ? 0 : 1, icon: /PATH/.test(x.text) ? "target" : /incident/.test(x.text) ? "alert" : "users", title: v12Cap(x.text), sub: /PATH/.test(x.text) ? "Families need 85% for the benefit" : "", pill: v13Pill(x.tone === "r" ? "Act now" : "Waiting", x.tone), attrs: x.attrs }));
    need.sort((a, b) => a.rank - b.rank);
    const risk = kids.map((k) => ({ k, p: attPct(k) })).filter((x) => x.p < 90).sort((a, b) => a.p - b.p);
    const warn = risk.slice(0, 3).map(({ k, p }) => `<button type="button" class="v13-row" data-tool="profile" data-pf-kid="${k.id}"><span class="v13-ringw sm">${v13Ring(p, 44, v13Tone(p))}<span class="v13-kav">${esc(initials(k.name))}</span></span><span class="v13-tt"><b>${esc(k.name)}</b><small>${esc(cname(k.classId))} · ${p}% attendance</small></span>${v13Ic("chevR", 18)}</button>`).join("");
    [...t.content.children].filter((el) => el.matches(".largetitle, .search-bar, #today-strip, .home-sec, .tiles, .brief-card, .adm-stats")).forEach((el) => el.remove());
    [...t.content.children].filter((el) => el.matches(".group-head")).forEach((el) => { if (/^Today/.test(el.textContent.trim())) el.remove(); });
    const top = `<div class="v13-home">${v13Greet(name)}
      <div class="v13-grid">
        <div class="v13-a">${hero}${v13Quick([["userPlus", "Invite", `data-go="people" data-pmode="staff"`], ["users", "Classes", `data-tool="analytics"`], ["megaphone", "Notices", `data-go="notices"`], ["wallet", "Fees", `data-tool="fees"`]])}</div>
        <div class="v13-b">${v13TodoSection(need, "Needs doing")}</div>
        <div class="v13-c"><section class="v13-group">${v13Sec("Early warning", risk.length, risk.length ? v13Link(`data-tool="guide"`) : "")}
          ${risk.length ? `<div class="v13-list">${warn}</div>` : v13Empty("letter", "Nobody slipping", "Every student is above 90% attendance this term.")}</section></div>
      </div></div>`;
    return top + t.innerHTML;
  };

  // ---------- Timetable: hero, rounded day chips and lesson cards ----------
  function v13Chips(wd, live, today, dates) {
    return `<div class="v13-days" role="tablist" aria-label="Day">${DAYS.map((d, i) =>
      `<button type="button" role="tab" aria-selected="${i === wd}" class="v13-day${i === wd ? " on" : ""}${live && i === today ? " today" : ""}" data-v12-day="${i}"><span>${d.slice(0, 3)}</span><b>${dates[i].getDate()}</b></button>`).join("")}</div>`;
  }
  function v13WeekDates() {
    const d = new Date(), dow = d.getDay(), mon = new Date(d);
    mon.setDate(d.getDate() + (dow === 0 ? 1 : dow === 6 ? 2 : 1 - dow));
    return DAYS.map((_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return x; });
  }
  function v13DayCards(slots, isToday, cid) {
    const n = jmMins();
    return slots.map((sl) => {
      const now = isToday && sl.start <= n && n < sl.end, done = isToday && sl.end <= n;
      if (sl.kind === "lesson" || sl.kind === "free") {
        const cancel = sl.kind === "free", room = cancel ? "" : roomFor(sl.sub, getClass(cid).name);
        return v13LessonCard({ icon: cancel ? "calendar" : v13SubIcon(sl.sub), title: cancel ? `Cancelled: ${sl.was}` : sl.sub, meta: cancel ? `${v13T(sl.start)} · Free period` : `${v13T(sl.start)} · ${room} · ${v13Nm(sl.teacher)}${sl.changed ? " · changed" : ""}`,
          now: now && !cancel, done, cancel, start: sl.start, end: sl.end, attrs: `data-ttw="${S.ttDay ?? todayWd()}|${sl.period}"` });
      }
      if (sl.kind === "devotion") return v13LessonCard({ icon: "sun", title: "Devotion and register", meta: `${v13T(sl.start)} · Main hall · Whole school`, now, done, start: sl.start, end: sl.end, attrs: "" });
      if (sl.kind === "dismiss") return v13Brk("homeGo", `Home time · ${v13T(sl.start)}`);
      if (sl.kind === "early") return v13Brk("homeGo", sl.label.replace(/(\d+:\d\d)/, (m) => v13T(mins(m))));
      return v13Brk("cup", `Break · ${plural(sl.end - sl.start, "minute")}`);
    }).join("");
  }
  v12Agenda = function (modeSeg) {
    let cid, title, sub, pick = "", hero = "", rows;
    const live = isSchoolDay(), today = todayWd(), wd = S.ttDay ?? (live ? today : 0), dates = v13WeekDates(), isToday = live && wd === today;
    const teacherMine = S.role === "teacher" && (S.v12TtView || "mine") === "mine";
    if (S.role === "teacher") {
      pick = v12TtSel();
      if (teacherMine) {
        const list = myTeachDay(wd), n = jmMins();
        const u = v13NowNext(null, myTeachDay);
        if (u.live && (u.cur || u.nx)) hero = v13LessonHero(u.cur, u.nx);
        title = "Your lessons"; sub = `${plural(list.length, "lesson")} · ${DAYS[wd]}`;
        rows = list.length ? list.map((x) => v13LessonCard({ icon: v13SubIcon(x.sub), title: `${x.sub} · ${x.cls.name}`, meta: `${v13T(x.start)} · ${roomFor(x.sub, x.cls.name)} · Period ${x.period}`,
          now: isToday && x.start <= n && n < x.end, done: isToday && x.end <= n, start: x.start, end: x.end, attrs: `data-go="office"` })).join("") : v13Empty("lessons", "No lessons this day", "You have no classes to teach. Pick another day above.");
      } else {
        S.ttClass = S.v12TtView; cid = S.ttClass; const vc = getClass(cid);
        title = `Class ${esc(vc.name)}`; sub = `${vc.grade ? `Grade ${vc.grade} · ` : ""}${DAYS[wd]}`;
      }
    } else {
      const who = S.role === "student" ? findStudent(S.me) : curKid();
      if (!who || who.schoolId !== "dhs") {
        const sch = who ? schoolById(who.schoolId).name : "The school";
        return `<div class="v13-ttw"><header class="v13-greet tt"><h1>Timetable</h1></header>${modeSeg}${v13Empty("lessons", "No timetable yet", `${sch} hasn't put its timetable on ScholarHelm JA yet.`)}</div><div class="tab-space"></div>`;
      }
      cid = who.classId;
      title = S.role === "student" ? "Your day" : `${esc(first(who.name))}'s day`;
    }
    if (!rows) {
      TTW.cid = cid;
      const slots = daySlots(cid, wd), lessons = slots.filter((x) => x.kind === "lesson").length, home = slots.find((x) => x.kind === "dismiss");
      if (!sub) sub = `${v13Grade(S.role === "student" ? findStudent(S.me) : curKid())} · ${plural(lessons, "lesson")} · ${`home at ${v13T(home ? home.start : mins("3:25"))}`.replace(/ /g, "\u00a0")}`;
      const u = v13NowNext(cid);
      if (u.live && (u.cur || u.nx)) hero = v13LessonHero(u.cur ? { ...u.cur } : null, u.nx);
      rows = v13DayCards(slots, isToday, cid) + changesNote(slots);
    }
    return `<div class="v13-ttw"><header class="v13-greet tt"><h1>${title}</h1><p>${sub}</p></header>
      ${modeSeg}${pick}<div class="v13-tt">${hero}${v13Chips(wd, live, today, dates)}
      <p class="v13-dayname">${DAYS[wd]} ${dates[wd].getDate()} ${dates[wd].toLocaleString("en-GB", { month: "long" })}${isToday ? " · today" : ""}</p>
      <div class="v13-lessons">${rows}</div></div></div><div class="tab-space"></div>`;
  };

  // Parents switch child from the pill in the top bar, so the row of names under titles goes.
  kidSwitch = function () { return ""; };

  // ---------- Top bar: avatar and crest on the left, child switcher in the middle, bell or search on the right ----------
  function v13Nav() {
    const inner = document.querySelector("#navbar .navbar-inner"); if (!inner) return;
    const on = !!S.role && S.tab !== "role" && S.tab !== "signin" && !document.body.classList.contains("auth-screen");
    document.body.classList.toggle("v13-on", on);
    if (!inner.querySelector(".v13-crest")) inner.insertAdjacentHTML("afterbegin", `<span class="v13-crest" role="img">${v13Crest()}</span>`);
    inner.querySelector(".v13-crest").setAttribute("aria-label", v13School());
    let sw = inner.querySelector(".v13-switch");
    const kids = S.role === "parent" && signedIn("parent") ? myKids() : [];
    if (kids.length > 1) {
      if (!sw) { inner.insertAdjacentHTML("beforeend", `<button type="button" class="v13-switch" aria-haspopup="menu" aria-expanded="false"></button>`); sw = inner.querySelector(".v13-switch"); }
      const k = curKid(); sw.hidden = false;
      sw.innerHTML = `<span>${esc(first(k.name))}</span>${v13Ic("chevD", 16)}`; sw.setAttribute("aria-label", `Showing ${first(k.name)}. Switch child`);
    } else if (sw) sw.hidden = true;
    let se = inner.querySelector(".v13-search");
    const bell = document.getElementById("note-btn"), wantSearch = on && (S.role === "teacher" || S.role === "admin") && signedIn(S.role);
    if (wantSearch && !se) { inner.insertAdjacentHTML("beforeend", `<button type="button" class="v13-search" data-tool="search" aria-label="Search">${v13Ic("search", 22)}</button>`); se = inner.querySelector(".v13-search"); }
    if (se) se.hidden = !wantSearch;
    if (bell && !bell.querySelector(".v13-ic")) { const old = bell.querySelector("svg"); if (old) old.outerHTML = v13Ic("bell", 22); }
  }
  function v13Menu(open) {
    let m = document.querySelector(".v13-menu");
    const sw = document.querySelector(".v13-switch");
    if (!open) { if (m) m.remove(); if (sw) sw.setAttribute("aria-expanded", "false"); return; }
    const kids = myKids(), cur = curKid();
    if (!m) { document.body.insertAdjacentHTML("beforeend", `<div class="v13-menu" role="menu" aria-label="Choose a child"></div>`); m = document.querySelector(".v13-menu"); }
    m.innerHTML = kids.map((k) => `<button type="button" role="menuitemradio" aria-checked="${k.id === cur.id}" data-v13-kid="${k.id}"><span class="v13-kav sm">${esc(initials(k.name))}</span><span class="v13-tt"><b>${esc(k.name)}</b><small>${esc(schoolById(k.schoolId).short || schoolById(k.schoolId).name)} · ${esc(cname(k.classId))}</small></span>${k.id === cur.id ? v13Ic("check", 18) : ""}</button>`).join("");
    if (sw) sw.setAttribute("aria-expanded", "true");
    const f = m.querySelector('[aria-checked="true"]') || m.querySelector("button"); if (f) f.focus();
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest ? e.target : null; if (!t) return;
    if (t.closest(".v13-switch")) { v13Menu(!document.querySelector(".v13-menu")); return; }
    const pick = t.closest("[data-v13-kid]");
    if (pick) { const k = findStudent(pick.dataset.v13Kid); v13Menu(false); if (k) { focusKid(k); S.curKid = k.id; rerenderKeepScroll(); } return; }
    if (!t.closest(".v13-menu")) v13Menu(false);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.querySelector(".v13-menu")) { v13Menu(false); const sw = document.querySelector(".v13-switch"); if (sw) sw.focus(); } });

  // Numbers count up, rings and bars draw in, when a tab opens (not on every refresh). Off under reduce motion.
  let v13LastKey = null;
  const v13Render0 = render;
  render = function () {
    v13Render0();
    v13Nav();
    const v = document.getElementById("view"); if (!v) return;
    const key = `${S.role}|${S.tab}|${S.ttMode || ""}|${S.curKid || ""}`;
    if (key === v13LastKey || v13Reduced()) { v13LastKey = key; return; }
    v13LastKey = key;
    // V24 (Stage 3): once per screen per visit, on the --ease curve, rings and bars with transform only.
    v24Draw(v, key);
  };
