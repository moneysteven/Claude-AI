  // ======== V36: the life pass (owner, 28 December 2026) ========
  // "where you have homework, that section, it looks a bit clustered and flat. I need it to be like it
  // should have space so it can breathe and life to it ... the app itself, it just needs a little more
  // life ... It's bald ... at the top where it says demo high school. I don't want a D. I don't want
  // the D in a shield. I rather you put maybe like a mini school icon there, and make sure that ...
  // whatever school that they have selected, that's the school that shows."
  // The same as the real app (app/src/styles.css, the life pass block; SchoolBadge.tsx):
  //  - the shield with the school's letters becomes a small school building on a rounded emerald tile,
  //    in the top bar with the picked school's own name beside it (v13School: the child's school for a
  //    parent, the student's own school, the primary school for a primary account, else the school
  //    picked on "Find your school"), and in the school pills, hero tags and school cards;
  //  - homework: each piece is its own glass card, a subject tile, the due words in the solid
  //    status colours and a solid bar down the left edge; the same rows, words and taps;
  //  - soft light behind the screens and, on Home, a sky band that follows the time of day.
  // Nothing moves place and no words change. CSS and a few small marks only; nothing is downloaded.
  const V36_GLYPH = '<svg class="v36-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.6 21.4 7.7a.9.9 0 0 1-.43 1.7H3.03a.9.9 0 0 1-.43-1.7z"/><rect x="4.6" y="10.8" width="2.4" height="7.4" rx="0.9"/><rect x="8.9" y="10.8" width="2.4" height="7.4" rx="0.9"/><rect x="12.7" y="10.8" width="2.4" height="7.4" rx="0.9"/><rect x="17" y="10.8" width="2.4" height="7.4" rx="0.9"/><rect x="2.6" y="19.4" width="18.8" height="2.2" rx="1.1"/></svg>';
  const V36_BADGE = `<span class="v36-badge" data-school-badge="">${V36_GLYPH}</span>`;
  const v36Svg = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const V36_IC = {
    calc: v36Svg('<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M16 14v4M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/>'),
    book: v36Svg('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/><path d="M8 11h8M8 7h6"/>'),
    flask: v36Svg('<path d="M10 2v7.31M14 9.3V2M8.5 2h7M14 9.3a6.5 6.5 0 1 1-4 0M5.52 16h12.96"/>'),
    globe: v36Svg('<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>'),
    monitor: v36Svg('<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>'),
    case: v36Svg('<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>'),
    open: v36Svg('<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>'),
  };
  // A quiet colour family and icon per subject (the real app's subjectHue and subjectIcon).
  const V36_SUBJ = [
    [/math/i, "marks", "calc"],
    [/english|literature|reading|language|spanish|french/i, "messages", "book"],
    [/science|biology|chemistry|physics|agri/i, "attendance", "flask"],
    [/social|geography|history|civics|religio/i, "calendar", "globe"],
    [/information|computer|technology|\bict\b/i, "learning", "monitor"],
    [/business|account|economics|office/i, "learning", "case"],
  ];
  const v36Subject = (n) => (V36_SUBJ.find(([re]) => re.test(n || "")) || [null, "learning", "open"]).slice(1);
  function v36SchoolName() {
    try { return v13School(); } catch (_) { const ns = document.querySelector(".nav-school"); return (ns && ns.textContent.trim()) || ""; }
  }
  function v36Decorate() {
    // The light behind the screens (once), and the sky band on Home.
    let amb = document.getElementById("v36-ambient");
    if (!amb) { document.body.insertAdjacentHTML("afterbegin", '<div id="v36-ambient" aria-hidden="true"></div>'); amb = document.getElementById("v36-ambient"); }
    let home = false;
    try { const tabs = tabsFor(); home = !!(S.role && signedIn(S.role) && tabs.length && S.tab === tabs[0][0]); } catch (_) { home = false; }
    if (amb.hasAttribute("data-home") !== home) amb.toggleAttribute("data-home", home);
    let part = "evening";
    try { const m = jmMins(); part = m >= 300 && m < 660 ? "morning" : m >= 660 && m < 840 ? "midday" : m >= 840 && m < 1050 ? "afternoon" : "evening"; } catch (_) { /* evening */ }
    if (amb.getAttribute("data-daypart") !== part) amb.setAttribute("data-daypart", part);
    // The top bar: the school building, and the school's own name beside it.
    document.querySelectorAll(".v13-crest .v13-crest-svg").forEach((svg) => { svg.outerHTML = V36_BADGE; });
    document.querySelectorAll(".v13-hero-tag .v13-crest-svg").forEach((svg) => { svg.outerHTML = `<span class="v36-badge v36-badge-sm">${V36_GLYPH}</span>`; });
    document.querySelectorAll(".v27-crest:not([data-v36])").forEach((c) => { c.setAttribute("data-v36", ""); c.innerHTML = V36_GLYPH; });
    document.querySelectorAll(".lv-crest:not([data-v36])").forEach((c) => { c.setAttribute("data-v36", ""); c.innerHTML = V36_GLYPH; });
    const inner = document.querySelector("#navbar .navbar-inner");
    if (inner) {
      let n = inner.querySelector(".v36-school");
      if (!n) { inner.insertAdjacentHTML("beforeend", '<span class="v36-school" data-school-name=""></span>'); n = inner.querySelector(".v36-school"); }
      const name = v36SchoolName();
      if (n.textContent !== name) n.textContent = name;
      const sw = inner.querySelector(".v13-switch"), hide = !name || !!(sw && !sw.hidden);
      if (n.hidden !== hide) n.hidden = hide;
      const cr = inner.querySelector(".v13-crest");
      if (cr && name && cr.getAttribute("aria-label") !== `School: ${name}`) cr.setAttribute("aria-label", `School: ${name}`);
    }
    // Homework: each row its own card, with a subject tile and the due colour.
    document.querySelectorAll("button.row[data-hw-go]:not([data-v36])").forEach((r) => {
      r.setAttribute("data-v36", "");
      let subj = "";
      try { const p = (S.posts || []).find((x) => String(x.id) === r.dataset.hwGo); subj = p ? p.subject : ""; } catch (_) { subj = ""; }
      const [hue, ic] = v36Subject(subj);
      const dot = r.querySelector(".smart-dot");
      r.dataset.due = !dot ? "later" : dot.classList.contains("g") ? "done" : dot.classList.contains("r") ? "late" : dot.classList.contains("o") ? "soon" : "later";
      r.dataset.hue = hue;
      r.insertAdjacentHTML("afterbegin", `<span class="v36-hw-icon" aria-hidden="true">${V36_IC[ic]}</span>`);
      const list = r.closest(".card.list"); if (list) list.classList.add("v36-hw-list");
    });
  }
  const v36Render0 = render;
  render = function () { v36Render0(); try { v36Decorate(); } catch (_) { /* the screen still shows */ } };
  let v36Queued = false;
  new MutationObserver(() => {
    if (v36Queued) return; v36Queued = true;
    requestAnimationFrame(() => { v36Queued = false; try { v36Decorate(); } catch (_) { /* the screen still shows */ } });
  }).observe(document.body, { childList: true, subtree: true });
  window.__v36 = { school: () => v36SchoolName(), decorate: () => v36Decorate() };
