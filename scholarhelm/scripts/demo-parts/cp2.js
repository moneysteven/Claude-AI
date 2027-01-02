  // ======== Master fix, Checkpoint 2: whole-app centring and alignment (owner, Saturday 2 January 2027) ========
  // 1. Avatar letters on their real ink: a canvas draws the exact letters in the avatar's own font and reports
  //    how far the ink reaches each way; the letters are moved by the difference between the centre of their
  //    text box and the centre of their ink (--cp2-dx, --cp2-dy; cp2.css). Each font and set of letters is
  //    measured once.
  // 2. The header's green school tile (top bar and the Home school pill) becomes the plain cap glyph, no tile.
  // 3. Names in the header never cut off with "…" on a 390 px iPhone: the child pill shows the first name only
  //    ("Shanique"), then the school pill and the top bar try the school's full name, then without "School",
  //    then without "High", "Primary and Infant" and the like, and keep the first that fits. They fit again
  //    whenever the header's width changes. Screen readers still hear the full names (the pills' hidden text,
  //    the top bar's title).
  (() => {
    const CAP = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-cp2-cap=""><path d="M12 4 23 9 12 14 1 9Z" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/><path d="M5.5 12.6v3.9c0 2 2.9 3.6 6.5 3.6s6.5-1.6 6.5-3.6v-3.9L12 15.6Z"/><path d="M20.4 9.9h1.2v5.3h.2a.6.6 0 0 1 .6.6v1.7a.6.6 0 0 1-.6.6h-1.6a.6.6 0 0 1-.6-.6v-1.7a.6.6 0 0 1 .6-.6h.2z"/></svg>';
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const OPT = new Map();
    const optical = (cap) => {
      const text = cap.textContent.trim();
      if (!text) return null;
      const cs = getComputedStyle(cap);
      const key = `${cs.fontStyle}|${cs.fontWeight}|${cs.fontSize}|${cs.fontFamily}|${cs.letterSpacing}|${text}`;
      let v = OPT.get(key);
      if (v) return v;
      const size = parseFloat(cs.fontSize);
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size * 10}px ${cs.fontFamily}`;
      ctx.letterSpacing = `${(parseFloat(cs.letterSpacing) || 0) * 10}px`;
      const m = ctx.measureText(text);
      ctx.letterSpacing = "0px";
      const capH = ctx.measureText("H").actualBoundingBoxAscent;
      const k = 0.1;
      // Across: the text box runs from 0 to the advance; the ink from -left to +right.
      const dx = (m.width / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2) * k;
      // Up and down: the box is trimmed to the capitals (cap height above the baseline to the baseline); the
      // ink runs from its ascent above the baseline to its descent below. Positive moves down.
      const dy = ((m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 - capH / 2) * k;
      v = { dx: Math.round(dx * 100) / 100, dy: Math.round(dy * 100) / 100 };
      OPT.set(key, v);
      return v;
    };
    const SHORTEN = [(n) => n.replace(/\s+School$/i, ""), (n) => n.replace(/\s+School$/i, "").replace(/\s+(Technical High|Comprehensive High|High|Primary(\s+and\s+Infant)?|All[- ]Age|Infant|Junior(\s+High)?|Prep(aratory)?)$/i, "")];
    const fits = (el) => el.scrollWidth <= el.clientWidth + 0.5;
    const fit = (el, cands) => {
      if (!el.getClientRects().length) return; // hidden: fit when it shows
      const now = el.textContent;
      const full = el.dataset.cp2Set === now ? el.dataset.cp2Full : now;
      const row = el.closest(".v27-headrow, #navbar");
      const key = `${full}|${row ? row.clientWidth : innerWidth}|${OPT.size}`;
      const list0 = cands(full).filter(Boolean);
      if (el.dataset.cp2Key === key && el.dataset.cp2Set === now && (fits(el) || now === list0[list0.length - 1])) return;
      const list = [...new Set(cands(full).filter(Boolean))];
      let pick = list[list.length - 1];
      for (const c of list) {
        if (el.textContent !== c) el.textContent = c;
        if (fits(el)) { pick = c; break; }
      }
      if (el.textContent !== pick) el.textContent = pick;
      el.dataset.cp2Full = full;
      el.dataset.cp2Set = pick;
      el.dataset.cp2Key = key;
    };
    const school = (full) => [full, ...SHORTEN.map((f) => f(full))];
    const kid = (full) => [full.split(" · ")[0]];
    let queued = false;
    const sync = () => {
      queued = false;
      for (const cap of document.querySelectorAll(".v45-av > .v45-cap")) {
        const v = optical(cap);
        if (!v) continue;
        const dx = `${v.dx}px`, dy = `${v.dy}px`;
        if (cap.style.getPropertyValue("--cp2-dx") !== dx) cap.style.setProperty("--cp2-dx", dx);
        if (cap.style.getPropertyValue("--cp2-dy") !== dy) cap.style.setProperty("--cp2-dy", dy);
      }
      // Grade letters ("B+") sit on their capitals whatever font the phone has: the letter goes in its own
      // box, which is trimmed to the capitals (cp2.css), so the grid centres the capitals, not the line box.
      for (const el of document.querySelectorAll(".grade")) {
        if (el.firstElementChild || !el.textContent.trim()) continue;
        const gl = document.createElement("span");
        gl.className = "cp2-gl";
        gl.textContent = el.textContent.trim();
        el.replaceChildren(gl);
      }
      for (const el of document.querySelectorAll("#navbar .v36-badge, #view .v27-headrow .v27-crest")) {
        if (el.classList.contains("cp2-cap") && el.querySelector(":scope > svg[data-cp2-cap]")) continue;
        el.classList.add("cp2-cap");
        el.innerHTML = CAP;
      }
      for (const el of document.querySelectorAll("#view .v27-headrow .v27-kid > .v27-trunc")) fit(el, kid);
      for (const el of document.querySelectorAll("#view .v27-headrow .v27-school > .v27-trunc")) fit(el, school);
      for (const el of document.querySelectorAll("#navbar .v36-school")) {
        fit(el, school);
        if (el.dataset.cp2Full && el.title !== el.dataset.cp2Full) el.title = el.dataset.cp2Full;
      }
      // The top bar's hidden .nav-school is left whole: other screens read the school's name from it.
    };
    const later = () => { if (!queued) { queued = true; requestAnimationFrame(sync); } };
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true, characterData: true });
    addEventListener("resize", later);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { OPT.clear(); document.querySelectorAll("[data-cp2-key]").forEach((e) => { e.dataset.cp2Key = ""; }); later(); });
    sync();
  })();
