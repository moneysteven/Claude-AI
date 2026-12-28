  // ======== V33: the Map tab, as in the real app (owner, Monday 28 December 2026) ========
  // "Update ONLY the Map tab ... a clean, real, live interactive map of Jamaica with accurate roads,
  // towns, parishes, and school pins, with NO fake moving buses and NO fake bus routes for now."
  // - The Map tab shows the person's own school only (emerald pin with its name), never another
  //   school, and NO buses, bus animations, routes, stops or zones. The demo buses and their code
  //   (v28.js, bus.js) stay in the file, unused by the Map tab, until real GPS trackers exist.
  // - It first draws the map bundled in this file (coastline, parish borders, roads and street
  //   names; works with no internet). Then it tries the free live map tiles from OpenFreeMap: if
  //   the tile host answers, a MapLibre GL JS map (bundled in this file, BSD licence) with road
  //   names, towns, parishes and water fades in over it. If the host cannot be reached (no signal,
  //   or a viewer that blocks outside connections), the bundled map simply stays.
  // - A floating glass "Recentre" button, and "Bus tracking", which opens a quiet note:
  //   "Live school bus tracking will appear here once your school connects GPS trackers."
  // - Day and Night follow the preview's own setting.
  const V33 = { live: null, ml: null, tilesOk: null, obs: null, busOpen: false };
  const V33_TILES = "https://tiles.openfreemap.org";
  const V33_BOUNDS = [[-78.75, 17.4], [-75.85, 18.85]]; // the middle of the view stays around Jamaica
  const V33_ZOOM = 15.5;
  const V33_EMPTY = "Live school bus tracking will appear here once your school connects GPS trackers.";
  const V33_TILE_CREDIT = "© OpenStreetMap contributors · Map tiles: OpenFreeMap";
  const V33_RECENTRE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
  const V33_BUS = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M8 20v-3M16 20v-3"/></svg>';
  const V33_X = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  // The same colours as the real app's map tokens (styles.css, --lm-*).
  const V33_COL = {
    light: { sea: "#cfe2ea", land: "#f5f0e6", green: "#dfe9cf", water: "#a9cfe0", border: "#c9bfae", building: "#e9e2d4", road: "#ffffff", roadMajor: "#fffdf7", casing: "#e4dccb", casingMajor: "#dccfb4", label: "#5d5446", ink: "#1c1c1e", halo: "rgba(255, 255, 255, 0.92)" },
    dark: { sea: "#070b12", land: "#14171c", green: "#172219", water: "#10243a", border: "#3a404a", building: "#22262d", road: "#2c323b", roadMajor: "#3a414c", casing: "#0e1115", casingMajor: "#0b0d10", label: "#b9bec7", ink: "#f2f2f7", halo: "rgba(10, 12, 16, 0.9)" },
  };
  const v33Dark = () => document.documentElement.dataset.theme === "dark";
  const v33School = () => schoolById(bzSchoolId());

  // The live map's style (the real app's mapStyle.ts): roads with casings, names, no POIs or schools.
  function v33Style(dark, sc) {
    const p = V33_COL[dark ? "dark" : "light"];
    const NAME = ["coalesce", ["get", "name"], ["get", "name:en"]];
    const z = (a) => ["interpolate", ["linear"], ["zoom"], ...a];
    const w = (lo, hi) => ["interpolate", ["exponential", 1.6], ["zoom"], 10, lo, 18, hi];
    const cls = (...c) => ["in", ["get", "class"], ["literal", c]];
    const major = cls("motorway", "trunk", "primary"), mid = cls("secondary", "tertiary"), minor = cls("minor", "service");
    const road = (id, f, color, width, minzoom) => ({ id, type: "line", source: "omt", "source-layer": "transportation", minzoom: minzoom || 0, filter: f, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": color, "line-width": width } });
    const text = (id, layer, f, minzoom, layout, paint) => ({ id, type: "symbol", source: "omt", "source-layer": layer, minzoom, filter: f,
      layout: { "text-field": NAME, "text-font": ["Noto Sans Regular"], "text-max-width": 8, ...layout },
      paint: { "text-color": p.label, "text-halo-color": p.halo, "text-halo-width": 1.4, ...(paint || {}) } });
    const parishes = { type: "FeatureCollection", features: Object.entries(JM_GEO.parishes).map(([iso, g]) => {
      const ring = Array.isArray(g[0][0]) ? g.reduce((a, r) => (r.length > a.length ? r : a), []) : g;
      const name = (Object.entries(PARISH_ISO).find(([, v]) => v === iso) || [])[0];
      const at = v33Inside(ring);
      return at && name ? { type: "Feature", properties: { name: parishName(name).replace(/\./g, "") }, geometry: { type: "Point", coordinates: at } } : null;
    }).filter(Boolean) };
    return {
      version: 8, glyphs: `${V33_TILES}/fonts/{fontstack}/{range}.pbf`,
      sources: { omt: { type: "vector", url: `${V33_TILES}/planet` }, parishes: { type: "geojson", data: parishes } },
      layers: [
        { id: "land", type: "background", paint: { "background-color": p.land } },
        { id: "built-up", type: "fill", source: "omt", "source-layer": "landuse", minzoom: 10, filter: cls("residential", "commercial", "retail", "industrial"), paint: { "fill-color": p.building, "fill-opacity": 0.45 } },
        { id: "green", type: "fill", source: "omt", "source-layer": "landcover", filter: cls("wood", "grass", "farmland", "wetland"), paint: { "fill-color": p.green, "fill-opacity": 0.55 } },
        { id: "park", type: "fill", source: "omt", "source-layer": "park", paint: { "fill-color": p.green, "fill-opacity": 0.6 } },
        { id: "water", type: "fill", source: "omt", "source-layer": "water", paint: { "fill-color": p.sea } },
        { id: "river", type: "line", source: "omt", "source-layer": "waterway", minzoom: 10, paint: { "line-color": p.water, "line-width": 1.2 } },
        { id: "parish-border", type: "line", source: "omt", "source-layer": "boundary", filter: ["all", ["==", ["get", "admin_level"], 6], ["!=", ["get", "maritime"], 1]], paint: { "line-color": p.border, "line-width": z([8, 0.8, 14, 1.6]), "line-dasharray": [3, 2] } },
        road("road-minor-casing", minor, p.casing, w(0.8, 15), 12), road("road-mid-casing", mid, p.casing, w(1.4, 22), 9), road("road-major-casing", major, p.casingMajor, w(2, 28)),
        road("road-minor", minor, p.road, w(0.5, 12), 12), road("road-mid", mid, p.road, w(1, 18), 9), road("road-major", major, p.roadMajor, w(1.4, 23)),
        { id: "buildings", type: "fill-extrusion", source: "omt", "source-layer": "building", minzoom: 15, paint: { "fill-extrusion-color": p.building, "fill-extrusion-opacity": 0.55, "fill-extrusion-height": ["coalesce", ["get", "render_height"], 0], "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0] } },
        text("water-name", "water_name", ["==", ["geometry-type"], "Point"], 8, { "text-font": ["Noto Sans Italic"], "text-size": z([8, 11, 14, 13]) }, { "text-opacity": 0.8 }),
        text("road-name-minor", "transportation_name", minor, 15, { "symbol-placement": "line", "text-size": z([15, 10.5, 18, 13]) }),
        text("road-name-mid", "transportation_name", mid, 13, { "symbol-placement": "line", "text-size": z([13, 10.5, 18, 13.5]) }),
        text("road-name-major", "transportation_name", major, 11, { "symbol-placement": "line", "text-size": z([11, 10.5, 18, 14]), "text-font": ["Noto Sans Bold"] }),
        { id: "parish-name", type: "symbol", source: "parishes", minzoom: 7, maxzoom: 12.5, layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Bold"], "text-size": z([7, 9, 12, 13]), "text-transform": "uppercase", "text-letter-spacing": 0.18 }, paint: { "text-color": p.label, "text-halo-color": p.halo, "text-halo-width": 1.2, "text-opacity": 0.72 } },
        text("place-small", "place", cls("hamlet", "suburb", "neighbourhood", "locality"), 13, { "text-size": z([13, 11, 17, 13]) }),
        text("place-village", "place", cls("village"), 10.5, { "text-size": z([10.5, 11, 15, 14]) }, { "text-color": p.ink }),
        text("place-town", "place", cls("town"), 7.5, { "text-size": z([7.5, 11, 14, 16]), "text-font": ["Noto Sans Bold"] }, { "text-color": p.ink }),
        text("place-city", "place", cls("city"), 6, { "text-size": z([6, 12, 14, 19]), "text-font": ["Noto Sans Bold"] }, { "text-color": p.ink, "text-halo-width": 1.8 }),
      ],
    };
  }
  // A point well inside a parish outline (so its name never sits in the sea).
  function v33Inside(ring) {
    const inside = (x, y) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
    let x0 = 999, y0 = 999, x1 = -999, y1 = -999; ring.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    let best = null, bd = -1;
    for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) {
      const x = x0 + ((x1 - x0) * i) / 20, y = y0 + ((y1 - y0) * j) / 20; if (!inside(x, y)) continue;
      let d = Infinity; for (let k = 0, m = ring.length - 1; k < ring.length; m = k++) { const [ax, ay] = ring[m], [bx, by] = ring[k], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)); d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy)); }
      if (d > bd) { bd = d; best = [x, y]; }
    }
    return best;
  }

  // ---------- The screen: the map, the top pill, Recentre, Bus tracking, one small card ----------
  function v33Card(sc) {
    if (V33.busOpen) return `<section class="v33-card" data-testid="v33-bus-empty" aria-label="Bus tracking"><div class="v33-card-head"><h2>Bus tracking</h2><button type="button" class="v33-x" data-v33="close" aria-label="Close">${V33_X}</button></div><p>${V33_EMPTY}</p></section>`;
    const list = S.role === "parent" ? v25Schools() : [];
    return `<section class="v33-card" aria-label="About this map">${v25Switch(list, sc, "data-v25-bz-school")}${v25Status(sc)}
      <p class="v33-credit" data-testid="v33-credits">${V33.live ? `${V33_TILE_CREDIT} · Borders: geoBoundaries (CC BY 4.0)` : `Offline map · ${V25_MAP_CREDIT}`} · ${V25_CREDIT}</p></section>`;
  }
  function v33Html(sc) {
    return `<div class="map" id="bz-map"></div><div class="v33-live" id="v33-live" aria-hidden="true"></div>
      <div class="v28-top"><div class="v28-pill"><b>${esc(sc.short || sc.name)}</b><span class="v28-tag">${esc(parishName(sc.parish))}</span></div></div>
      <button type="button" class="v28-ctl" data-v33="recentre" aria-label="Recentre on my school">${V33_RECENTRE}</button>
      <button type="button" class="v28-ctl v28-ctl2" data-v33="bus" aria-label="Bus tracking" aria-expanded="${V33.busOpen}" aria-pressed="${V33.busOpen}">${V33_BUS}</button>
      <div id="v33-card-wrap">${v33Card(sc)}</div>`;
  }
  const v33CardRefresh = () => { const w = $("#v33-card-wrap"), sc = v33School(); if (w && sc) w.innerHTML = v33Card(sc); const b = $('#bz [data-v33="bus"]'); if (b) { b.setAttribute("aria-expanded", String(V33.busOpen)); b.setAttribute("aria-pressed", String(V33.busOpen)); } };

  function v33DropLive() {
    if (V33.obs) { V33.obs.disconnect(); V33.obs = null; }
    if (V33.live) { try { V33.live.remove(); } catch (_) { /* already gone */ } V33.live = null; }
    if (BZ.el) BZ.el.dataset.v33Mode = "offline";
  }
  bzHtml = function (b) { const sc = schoolById(b.schoolId) || v33School(); return sc ? v33Html(sc) : ""; };
  bzMount = function () {
    const sc = v33School(); if (!sc) return;
    const b = bzNoBus(sc); // a stand-in with no route: the map opens on the school, with no bus
    if (!BZ.el) { BZ.el = document.createElement("div"); BZ.el.className = "bz"; BZ.el.id = "bz"; BZ.el.hidden = true; document.body.insertBefore(BZ.el, $("#tabbar")); }
    if (BZ.map && BZ.busId === b.id && BZ.el.querySelector("#bz-map")) return;
    if (BZ.map) { BZ.map.destroy(); BZ.map = null; }
    v33DropLive();
    BZ.busId = b.id; BZ.none = true; BZ.zone = null; BZ.placing = false; BZ.follow = false; V33.busOpen = false;
    BZ.el.classList.add("v33");
    BZ.el.innerHTML = v33Html(sc);
    BZ.el.dataset.v33Mode = "offline";
    const host = $("#bz-map", BZ.el); host.classList.add("full", "bz-map", "bz-nozone", "v28-map");
    BZ.map = makeMap(host, b, null, { ...bzSchoolLL(sc), r: 1 }, () => {}, null);
    BZ.map.setBus(null); BZ.sheetOff = 0;
    requestAnimationFrame(() => BZ.map && v25Open(BZ.map, sc, host, 0)); // on the school, at street zoom
    v33TryLive(sc);
  };
  bzTick = function () { BZ.raf = 0; }; // no bus loop on the Map tab
  bzAlert = function () { /* no bus alerts until real trackers */ };
  bzZoneUi = function () { /* no zone on the Map tab */ };

  // ---------- The live tiles (only if the tile host answers) ----------
  async function v33TryLive(sc) {
    if (!v25HasPin(sc)) return;
    try { const c = document.createElement("canvas"); if (!(c.getContext("webgl2") || c.getContext("webgl"))) return; } catch (_) { return; }
    if (V33.tilesOk === null) {
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2500);
        const r = await fetch(`${V33_TILES}/planet`, { signal: ctl.signal, cache: "no-store" });
        clearTimeout(t); V33.tilesOk = r.ok;
      } catch (_) { V33.tilesOk = false; } // no signal, or a viewer that blocks outside connections: asked once only
    }
    if (!V33.tilesOk || BZ.busId !== "none-" + sc.id) return;
    try {
      if (!V33.ml) {
        const url = (id, type) => URL.createObjectURL(new Blob([document.getElementById(id).textContent], { type }));
        V33.ml = await import(url("vendor-maplibre", "text/javascript"));
        V33.ml.setWorkerUrl(url("vendor-maplibre-worker", "text/javascript"));
      }
    } catch (_) { V33.tilesOk = false; return; }
    const holder = $("#v33-live"); if (!holder || BZ.busId !== "none-" + sc.id) return;
    const ml = V33.ml, [[w, s], [e, n]] = V33_BOUNDS, ll = [+sc.lng, +sc.lat];
    let map, gotTile = false;
    try {
      map = new ml.Map({ container: holder, style: v33Style(v33Dark(), sc), center: ll, zoom: V33_ZOOM, attributionControl: false, minZoom: 7, maxZoom: 19, maxPitch: 60,
        renderWorldCopies: false, dragRotate: true, pitchWithRotate: true, touchPitch: true, fadeDuration: reduced ? 0 : 300,
        canvasContextAttributes: { preserveDrawingBuffer: !!window.__v33KeepDrawing },
        transformConstrain: (c, zz) => ({ center: new ml.LngLat(Math.min(e, Math.max(w, c.lng)), Math.min(n, Math.max(s, c.lat))), zoom: Math.min(19, Math.max(7, zz)) }) });
    } catch (_) { return; }
    V33.live = map; window.__v33Map = map;
    map.on("data", (ev) => { if (ev.tile && ev.sourceId === "omt") gotTile = true; });
    map.on("error", () => { if (!gotTile) { v33DropLive(); holder.classList.remove("on"); v33CardRefresh(); } });
    const pin = document.createElement("div"); pin.className = "v33-pin"; pin.setAttribute("role", "img"); pin.setAttribute("aria-label", sc.name);
    pin.innerHTML = `<i aria-hidden="true">${V33_SHIELD}</i><b>${esc(sc.name)}</b>`;
    new ml.Marker({ element: pin, anchor: "bottom" }).setLngLat(ll).addTo(map);
    map.once("idle", () => {
      if (V33.live !== map) return;
      holder.classList.add("on"); holder.removeAttribute("aria-hidden"); holder.setAttribute("role", "region"); holder.setAttribute("aria-label", `Map of ${sc.name} in Jamaica`);
      BZ.el.dataset.v33Mode = "tiles"; v33CardRefresh();
    });
    V33.obs = new MutationObserver(() => { if (V33.live) V33.live.setStyle(v33Style(v33Dark(), sc)); });
    V33.obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }
  const V33_SHIELD = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/><path d="M9 12l2 2 4-4"/></svg>';

  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("#bz [data-v33]"); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    try { v26Tap(); } catch (_) { /* no haptics */ }
    const a = t.dataset.v33, sc = v33School(); if (!sc) return;
    if (a === "recentre") {
      if (V33.live) { const o = { center: [+sc.lng, +sc.lat], zoom: V33_ZOOM, bearing: 0, pitch: 0 }; if (reduced) V33.live.jumpTo(o); else V33.live.flyTo({ ...o, duration: 900, essential: false }); }
      if (BZ.map && v25HasPin(sc)) BZ.map.flyToLL({ lat: +sc.lat, lng: +sc.lng }, V25_STREET_W, reduced ? 1 : 700, 0);
      return;
    }
    if (a === "bus") { V33.busOpen = !V33.busOpen; return v33CardRefresh(); }
    if (a === "close") { V33.busOpen = false; return v33CardRefresh(); }
  }, true);
  // Signing out (the bundled map is removed) removes the live map too; leaving the tab only hides it.
  const v33Sync0 = bzSync;
  bzSync = function () { v33Sync0(); if (!BZ.map) v33DropLive(); };
