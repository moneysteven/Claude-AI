  // ======== V25: Stage 4 of the owner's master prompt (26 December 2026) ========
  // "PARISH, SCHOOL AND THE REAL JAMAICA MAP". The bundled offline map stays: a canvas drawn
  // from d-JM_GEO (coastline and parish borders), d-OSM_ROADS and d-STREET_LABELS. No Google
  // Maps and no map tiles (the owner is asked before any switch).
  // - Every map a parent, student or staff member opens starts centred on their own school's
  //   coordinates at street zoom, with the school's name. Pinch out: the parish, then the island.
  // - Only that school is drawn. A parent with children at two schools can switch between
  //   those two schools only.
  // - A school with no pin is never placed: no marker, "Location not confirmed", and the map
  //   shows its parish. A pin marked approx is labelled "Approximate location".
  // - The school list data clean-up (names, non-school entries, no-pin schools) is done where
  //   the list is built (scripts/demo-v25-patches.py).
  const V25 = { map: null, sid: null };
  const V25_STREET_W = 1100; // metres across the screen: street names show at this zoom
  const V25_CREDIT = "School list and locations © OpenStreetMap contributors and the Ministry of Education school list.";
  const V25_MAP_CREDIT = "Roads © OpenStreetMap · Borders: geoBoundaries (CC BY 4.0)";
  function v25HasPin(sc) { return !!sc && !sc.noPin && sc.lat != null && sc.lng != null && isFinite(sc.lat) && isFinite(sc.lng) && !!+sc.lat; }
  // The middle and width (metres) of a parish, from its border. Used only to frame the map.
  function v25ParishView(pc, host) {
    const g = JM_GEO.parishes[PARISH_ISO[pc]]; if (!g) return null;
    const rings = Array.isArray(g[0][0]) ? g : [g];
    let x0 = 999, y0 = 999, x1 = -999, y1 = -999;
    rings.forEach((r) => r.forEach(([lng, lat]) => { x0 = Math.min(x0, lng); x1 = Math.max(x1, lng); y0 = Math.min(y0, lat); y1 = Math.max(y1, lat); }));
    const kx = 111320 * Math.cos((18.1 * Math.PI) / 180), ky = 110574, ar = host && host.clientHeight ? host.clientWidth / host.clientHeight : 0.5;
    return { lat: (y0 + y1) / 2, lng: (x0 + x1) / 2, w: Math.max((x1 - x0) * kx, (y1 - y0) * ky * ar) * 1.12 };
  }
  // Opens a map on the school: street zoom on its pin, or its parish when it has no pin.
  // It waits until the map has its real size (a new map measures itself a frame later), so the
  // offset for the bottom sheet is not worked out on a 1-pixel map.
  function v25Open(map, sc, host, off, tries) {
    if (!map || !sc) return;
    tries = tries || 0;
    if ((!host || host.clientHeight < 50) && tries < 60) { requestAnimationFrame(() => v25Open(map, sc, host, off, tries + 1)); return; }
    if (tries < 2) { requestAnimationFrame(() => v25Open(map, sc, host, off, 2 + tries)); return; }
    if (map.touched) return; // the person has already moved the map
    if (v25HasPin(sc)) { map.flyToLL({ lat: +sc.lat, lng: +sc.lng }, V25_STREET_W, 1, typeof off === "function" ? off() : off || 0); return; }
    const p = v25ParishView(sc.parish, host); if (p) map.flyToLL(p, p.w, 1, typeof off === "function" ? off() : off || 0);
  }
  // The school's marker on the map, at the school's own coordinates (never a guessed spot).
  function v25SchoolMk(school) {
    if (!v25HasPin(school)) return "";
    return `<span class="schoolmk v25-mk" data-ll="${+school.lat},${+school.lng}" data-v25-school="${esc(school.id)}"><i></i><span class="v25-mk-t">${esc(school.name)}${school.approx ? `<small class="v25-approx">Approximate location</small>` : ""}</span></span>`;
  }
  function v25NoPinNote(school) {
    return v25HasPin(school) ? "" : `<div class="v25-mapnote" role="status"><b>${esc(school.name)}</b><span>Location not confirmed</span></div>`;
  }
  // The schools this person may see on a map: a parent, their children's schools (one or two);
  // everyone else, their own school.
  function v25Schools() {
    let ids = [];
    try {
      if (isPrimRole()) ids = ["dps"];
      else if (S.role === "parent" && signedIn("parent")) ids = [...new Set(myKids().map((k) => k.schoolId))];
      else if (S.role === "student" && S.stu && S.stu.signedIn) { const me = findStudent(S.stu.signedIn); ids = [(S.stuSchool && schoolById(S.stuSchool) ? S.stuSchool : null) || (me && me.schoolId)].filter(Boolean); }
      else if (S.role && signedIn(S.role)) ids = ["dhs"];
    } catch (_) { ids = []; }
    if (!ids.length && lvAssign().main) ids = [lvLevel(lvAssign().main) === "primary" ? "dps" : "dhs"];
    return ids.map(schoolById).filter(Boolean);
  }
  function v25Switch(list, cur, attr) {
    if (list.length < 2) return "";
    return `<div class="v25-switch" role="group" aria-label="Your children's schools">${list.map((x) => `<button type="button" class="chip ${x.id === cur.id ? "on" : ""}" aria-pressed="${x.id === cur.id}" ${attr}="${esc(x.id)}">${esc(x.short || x.name)}</button>`).join("")}</div>`;
  }
  function v25Status(sc) {
    if (!v25HasPin(sc)) return `<p class="v25-status"><b>Location not confirmed.</b> ${esc(sc.name)} has no confirmed position yet, so it has no pin. The map shows ${esc(parishName(sc.parish))}.</p>`;
    if (sc.approx) return `<p class="v25-status"><b>Approximate location.</b> The pin for ${esc(sc.name)} is near the school, not on its gate.</p>`;
    return "";
  }
  // ---------- "School on the map": a full-screen panel, from Settings ----------
  function v25MapBody(sc, list) {
    return `${v25Switch(list, sc, "data-v25-map-school")}
      <div class="map v25-map" id="v25-map" aria-label="Map of ${esc(sc.name)}"></div>
      ${v25Status(sc)}
      <p class="footnote v25-credit">${V25_MAP_CREDIT}<br>${V25_CREDIT}</p>`;
  }
  function v25Mount(sc) {
    const host = $("#v25-map"); if (!host) return;
    if (V25.map) { V25.map.destroy(); V25.map = null; }
    const stand = bzNoBus(sc);
    host.classList.add("bz-map", "bz-nozone");
    V25.map = makeMap(host, stand, null, { lat: stand.route[1][0], lng: stand.route[1][1], r: 1 }, () => {}, null);
    V25.map.setBus(null);
    requestAnimationFrame(() => V25.map && v25Open(V25.map, sc, host, 0));
  }
  function v25OpenMap(sid) {
    const list = v25Schools(), sc = list.find((x) => x.id === sid) || list[0]; if (!sc) return;
    V25.sid = sc.id;
    openPanel(sc.name, v25MapBody(sc, list));
    const pn = $("#panel"); if (pn) pn.classList.add("v25-panel");
    requestAnimationFrame(() => requestAnimationFrame(() => v25Mount(sc)));
  }
  const v25ClosePanel0 = closePanel;
  closePanel = function () { if (V25.map) { V25.map.destroy(); V25.map = null; } return v25ClosePanel0(); };
  // Settings: a row under the school card opens the map.
  const v25Settings0 = lvSettingsCard;
  lvSettingsCard = function () {
    v25Settings0();
    const card = document.querySelector("#view .lv-set-card"); if (!card || card.querySelector("[data-v25-map]")) return;
    const list = v25Schools(); if (!list.length) return;
    card.insertAdjacentHTML("beforeend", `<button type="button" class="row tap v25-map-row" data-v25-map="${esc(list[0].id)}"><span class="main"><span class="title">${list.length > 1 ? "Schools on the map" : "School on the map"}</span><span class="detail">${list.map((x) => esc(x.short || x.name)).join(" · ")}</span></span><span class="fs-chev" aria-hidden="true">${I.chev}</span></button>`);
  };
  // ---------- The Bus tab: the two-school switch, the location notes and the credits ----------
  const v25BzHtml0 = bzHtml;
  bzHtml = function (b) {
    let h = v25BzHtml0(b);
    const sc = schoolById(b.schoolId); if (!sc) return h;
    const list = S.role === "parent" ? v25Schools() : [], sw = v25Switch(list, sc, "data-v25-bz-school");
    const at = h.indexOf('<div class="bz-head">'), end = at < 0 ? -1 : h.indexOf("</div>", h.indexOf("</div>", at) + 6); // after the head (it holds one inner div)
    if (sw && end > at) h = h.slice(0, end + 6) + sw + h.slice(end + 6);
    return h.replace(/<\/div>\s*$/, `${v25Status(sc)}<p class="footnote bz-note v25-credit">${V25_CREDIT}</p></div>`);
  };
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v25-map], [data-v25-map-school], [data-v25-bz-school]"); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    const d = t.dataset;
    if (d.v25Map) return v25OpenMap(d.v25Map);
    if (d.v25MapSchool) {
      const list = v25Schools(), sc = list.find((x) => x.id === d.v25MapSchool); if (!sc) return; // only this parent's own schools
      V25.sid = sc.id;
      const body = $("#panel-body"), title = $("#panel .panel-bar b"); if (!body) return;
      if (title) title.textContent = sc.name;
      body.innerHTML = v25MapBody(sc, list); v25Mount(sc); return;
    }
    if (d.v25BzSchool) {
      if (!v25Schools().some((x) => x.id === d.v25BzSchool)) return;
      const k = myKids().find((x) => x.schoolId === d.v25BzSchool); if (!k) return;
      focusKid(k); S.driverBus = k.busId || S.driverBus;
      if (BZ.map) { BZ.map.destroy(); BZ.map = null; }
      BZ.busId = null; render(); return;
    }
  }, true);
  // ---------- The school's name on every main screen ----------
  // "The chosen school becomes the school everywhere: header, home, attendance, reports, messages,
  // bus." The header (crest and name) names it on every screen; a main screen whose own text
  // does not gets the same small school line under its title as Today (both schools for a
  // parent with children at two).
  function v25SchoolLine() {
    try { if (!S.role || !signedIn(S.role)) return; } catch (_) { return; }
    const v = $("#view"); if (!v) return;
    const tabs = tabsFor().map((t) => t[0]); if (!tabs.includes(S.tab) || S.tab === "bus" || S.tab === "settings") return;
    const h1 = v.querySelector(".largetitle h1") || v.querySelector("h1"); if (!h1 || v.querySelector(".v25-school")) return;
    const names = v25Schools().map((x) => x.name); if (!names.length) return;
    const txt = (v.textContent || "").toLowerCase(); if (names.every((n) => txt.includes(n.toLowerCase()))) return;
    const line = `<p class="v25-school">${names.map(esc).join(" · ")}</p>`, box = h1.parentElement;
    // A title row that also holds a button (Messages) gets the line under the whole row.
    if (box && box !== v && getComputedStyle(box).display.includes("flex")) box.insertAdjacentHTML("afterend", line); else h1.insertAdjacentHTML("afterend", line);
  }
  // A child's full report names the child's school at the top.
  const v25Report0 = reportFor;
  reportFor = function (k) {
    const h = v25Report0(k), sc = k && schoolById(k.schoolId);
    return sc && !h.includes(esc(sc.name)) ? `<p class="v25-school v25-report-school">${esc(sc.name)}</p>${h}` : h;
  };
  const v25Render0 = render;
  render = function () { v25Render0(); v25SchoolLine(); };
