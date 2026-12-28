  // ======== V21 (owner, 25 December 2026): the app runs as if it is live ========
  // "I don't need to see no demo high school or anything. I need to see the school that the
  // student has selected that they attend ... if the student's from Westmoreland, the bus route
  // automatically should just map out to Westmoreland."
  // The demo keeps three school records that its invented people belong to: HOME ("dhs", a
  // high school), PRIM_SCHOOL ("dps", a primary school) and "DWH" (a second high school, for a
  // parent whose children go to two schools). They are slots: each takes the name, parish,
  // town and map position of a real school from the bundled list. The school picked on this
  // phone fills the slot of its level; the other two slots take the nearest real schools of
  // their level in the same parish (or the one a parent picked for that child), so no screen
  // ever shows an invented school name. Bus routes are built from the real roads of that parish
  // into the school, the same routes every time for the same school.
  // Functions here are declarations and the state is `var`, because the primary-school data
  // (made earlier, at start-up) already asks lvDomain() for its email addresses.
  var LV_KEY = "sc-live-school", LV_SECOND = "sc-live-second", LV_CACHE = null, LV_ORIG = null, LV_FINDER = { parish: null, type: "", q: "", mode: "main", then: null };
  function lvSlotIds() { return ["dhs", "dps", "DWH"]; }
  function lvIsSlot(x) { return !!x && lvSlotIds().includes(x.id); }
  function lvLevel(x) { return x && ["primary", "all-age", "early"].includes(x.type) ? "primary" : "high"; }
  function lvGet(k) { try { return localStorage.getItem(k) || null; } catch (_) { return null; } }
  function lvSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (_) { /* storage is optional */ } }
  function lvReal(id) { const x = id && SCHOOLS.find((s) => s.id === id); return x && !lvIsSlot(x) ? x : null; }
  // Where a school is: its own pin, else its town, else the middle of its parish.
  function lvLL(sc) {
    if (sc && isFinite(sc.lat) && isFinite(sc.lng) && sc.lat) return { lat: +sc.lat, lng: +sc.lng };
    const t = sc && sc.town && (WTOWN[sc.town] || (MAP_TOWNS.find((x) => x[0] === sc.town) || []).slice(1, 3));
    if (t && t.length) return { lat: t[0], lng: t[1] };
    const g = sc && JM_GEO.parishes[PARISH_ISO[sc.parish]]; if (!g) return { lat: 18.11, lng: -77.3 };
    const ring = Array.isArray(g[0][0]) ? g.reduce((a, r) => (r.length > a.length ? r : a), []) : g;
    return { lat: ring.reduce((a, q) => a + q[1], 0) / ring.length, lng: ring.reduce((a, q) => a + q[0], 0) / ring.length };
  }
  function lvKm(a, b) { const k = Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180), dy = (b.lat - a.lat) * 111.32, dx = (b.lng - a.lng) * 111.32 * k; return Math.sqrt(dx * dx + dy * dy); }
  // Real schools of one level near a point: same parish first, nearest first.
  function lvNearest(level, parish, from, exclude) {
    const ok = (x) => !lvIsSlot(x) && !exclude.includes(x.id) && x.name && (level === "primary" ? ["primary", "all-age"].includes(x.type) : x.type === "high") && !(x.dupOf && !lvSlotIds().includes(x.dupOf));
    const list = SCHOOLS.filter((x) => ok(x) && x.parish === parish);
    const pool = list.length ? list : SCHOOLS.filter(ok);
    return pool.map((x) => [lvKm(from, lvLL(x)), x]).sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).map((p) => p[1])[0] || null;
  }
  // Which real school fills each slot. Null until a school has been picked on this phone.
  function lvAssign() {
    const main = lvReal(lvGet(LV_KEY));
    const second = lvReal(lvGet(LV_SECOND));
    const sig = (main ? main.id : "-") + "|" + (second ? second.id : "-");
    if (LV_CACHE && LV_CACHE.sig === sig) return LV_CACHE;
    if (!main) return (LV_CACHE = { sig, main: null, map: {} });
    const at = lvLL(main), map = {};
    if (lvLevel(main) === "primary") { map.dps = main; map.dhs = lvNearest("high", main.parish, at, [main.id]); }
    else { map.dhs = main; map.dps = lvNearest("primary", main.parish, at, [main.id]); }
    map.DWH = second && second.id !== main.id && lvLevel(second) === "high" ? second : lvNearest("high", main.parish, at, [main.id, map.dhs && map.dhs.id].filter(Boolean));
    return (LV_CACHE = { sig, main, map });
  }
  function lvShort(n) { return String(n || "").replace(/\s+(School|Comprehensive High School)$/i, (m) => (/Comprehensive/i.test(m) ? " Comprehensive" : "")).replace(/\s+/g, " ").trim(); }
  function lvSlug(n) { return String(n || "school").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "").replace(/(school|highschool)$/, (m) => (m === "highschool" ? "high" : "")).slice(0, 24) || "school"; }
  // The email domain the school's invented staff use (the real app uses the school's own).
  function lvDomain(slotId) { const r = lvAssign().map[slotId]; return (r ? lvSlug(r.name) : "school") + ".edu.jm"; }
  // Crest initials: "Manning's High School" -> "MHS".
  function lvInitials(n) { return String(n || "").replace(/[’']/g, "").split(/[\s&.-]+/).filter((w) => w && !/^(of|the|and)$/i.test(w)).map((w) => w[0].toUpperCase()).join("").slice(0, 3) || "S"; }

  // ---------- Road routes into the school, from the bundled OpenStreetMap roads ----------
  function lvHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function lvRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function lvInside(lng, lat, rings) {
    let c = false;
    for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function lvM(aLat, aLng, bLat, bLng) { const k = Math.cos(((aLat + bLat) / 2) * Math.PI / 180), dy = (bLat - aLat) * 111320, dx = (bLng - aLng) * 111320 * k; return Math.sqrt(dx * dx + dy * dy); }
  // The parish's road graph; points within about 12 m are joined so junctions connect.
  function lvGraph(rings) {
    const COST = { motorway: 0.8, trunk: 0.85, primary: 0.9, secondary: 0.95, tertiary: 1, minor: 1.35 };
    let minX = 999, minY = 999, maxX = -999, maxY = -999;
    for (const r of rings) for (const p of r) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
    const key = new Map(), lat = [], lng = [], adj = [], G = 0.00011;
    const node = (x, y) => { const k = Math.round(x / G) + "," + Math.round(y / G); let i = key.get(k); if (i == null) { i = lat.length; key.set(k, i); lat.push(y); lng.push(x); adj.push([]); } return i; };
    OSM_ROADS.forEach((road, ri) => {
      const f = road[2]; if (f[0] < minX - 0.02 || f[0] > maxX + 0.02 || f[1] < minY - 0.02 || f[1] > maxY + 0.02) return;
      const c = COST[road[0]] || 1.2; let prev = -1;
      for (let i = 0; i < f.length; i += 2) {
        if (!lvInside(f[i], f[i + 1], rings)) { prev = -1; continue; }
        const n = node(f[i], f[i + 1]);
        if (prev >= 0 && prev !== n) { const d = lvM(lat[prev], lng[prev], lat[n], lng[n]); adj[prev].push(n, d * c, ri); adj[n].push(prev, d * c, ri); }
        prev = n;
      }
    });
    return { lat, lng, adj };
  }
  function lvDijkstra(g, src) {
    const n = g.lat.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), via = new Int32Array(n).fill(-1), hk = [], hv = [];
    const swap = (i, j) => { const k = hk[i]; hk[i] = hk[j]; hk[j] = k; const v = hv[i]; hv[i] = hv[j]; hv[j] = v; };
    const push = (k, v) => { hk.push(k); hv.push(v); let i = hk.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= hk[i]) break; swap(p, i); i = p; } };
    const pop = () => { const k = hk[0], v = hv[0], lk = hk.pop(), lv = hv.pop(); if (hk.length) { hk[0] = lk; hv[0] = lv; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hk.length && hk[l] < hk[m]) m = l; if (r < hk.length && hk[r] < hk[m]) m = r; if (m === i) break; swap(m, i); i = m; } } return [k, v]; };
    dist[src] = 0; push(0, src);
    while (hk.length) { const [d, u] = pop(); if (d > dist[u]) continue; const a = g.adj[u]; for (let j = 0; j < a.length; j += 3) { const v = a[j], nd = d + a[j + 1]; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; via[v] = a[j + 2]; push(nd, v); } } }
    return { dist, prev, via };
  }
  // Place names for stops: the road's own name, and the nearest town or district.
  function lvPlaces() {
    if (lvPlaces.list) return lvPlaces.list;
    const out = MAP_TOWNS.map((t) => ({ name: t[0], lat: t[1], lng: t[2] }));
    Object.entries(WTOWN).forEach(([n, ll]) => out.push({ name: n, lat: ll[0], lng: ll[1] }));
    SCHOOLS.forEach((x) => { if (x.town && isFinite(x.lat) && x.lat && !lvIsSlot(x) && !out.some((o) => o.name === x.town)) out.push({ name: x.town, lat: +x.lat, lng: +x.lng }); });
    return (lvPlaces.list = out);
  }
  function lvTownNear(lat, lng, maxKm) { let best = null, bd = maxKm; for (const p of lvPlaces()) { const d = lvKm({ lat, lng }, p); if (d < bd) { bd = d; best = p.name; } } return best; }
  function lvRoadName(n) { return n && !/^[A-Z]\d+$/.test(n) && n.length > 3 ? n.replace(/\s+-\s+/g, " – ") : ""; }
  function lvLabelNear(lat, lng) { let best = "", bd = 450; for (const l of STREET_LABELS) { if (Math.abs(l[1] - lat) > 0.005 || Math.abs(l[2] - lng) > 0.005) continue; const d = lvM(lat, lng, l[1], l[2]); if (d < bd && lvRoadName(l[0])) { bd = d; best = lvRoadName(l[0]); } } return best; }
  // A clean, readable stop name (Checkpoint 6, owner 28 December 2026). The same rules as the real
  // app's cleanStopName (app/src/lib/stopName.ts): parts that are only a house number or unit code
  // ("No.51b", "2C", "#4") go, "(3)" counters go, a part said twice is said once, and each word gets a
  // capital ("Little London square" -> "Little London Square"). Words already written with a capital
  // ("St.", "McKenzie", "JUTC") are kept as typed.
  function lvCleanStopName(raw) {
    const SMALL = ["of", "the", "and", "de", "la", "at", "on"];
    const word = (w, first) => {
      if (!/[a-z]/i.test(w)) return w;
      const lower = w.toLowerCase();
      if (!first && SMALL.includes(w)) return w;
      if (w === lower) return lower.replace(/(^|[-'’(])([a-z])/g, (m, a, b) => a + b.toUpperCase());
      return w.charAt(0).toUpperCase() + w.slice(1);
    };
    const seen = new Set(), parts = [];
    String(raw || "").replace(/\s*\(\s*\d+\s*\)/g, "").split(/[,;]/).forEach((p0) => {
      let p = p0.replace(/\s+/g, " ").trim().replace(/^(no\.?|#)\s*\d+[a-z]?\b\s*/i, "").trim();
      if (!p || /^(no\.?|#|lot|apt\.?|unit|shop)?\s*[a-z]?\d+[a-z]?$/i.test(p)) return;
      p = p.split(" ").map((w, i) => word(w, i === 0)).join(" ");
      if (seen.has(p.toLowerCase())) return;
      seen.add(p.toLowerCase()); parts.push(p);
    });
    return parts.join(", ").slice(0, 80).trim();
  }
  // Builds `count` routes into the school from different directions. Each: { path: [[lat,lng]...], stops: [{name,lat,lng}] }.
  function lvBuildRoutes(sc, count) {
    if (sc.noPin) return []; // V25: no confirmed position, so no route into it
    const iso = PARISH_ISO[sc.parish], geo = JM_GEO.parishes[iso]; if (!geo) return [];
    const rings = Array.isArray(geo[0][0]) ? geo : [geo], g = lvGraph(rings); if (!g.lat.length) return [];
    const at = lvLL(sc);
    const comp = new Int32Array(g.lat.length).fill(-1), size = [];
    for (let i = 0; i < g.lat.length; i++) { if (comp[i] >= 0) continue; const c = size.length; let n = 0; const st = [i]; comp[i] = c; while (st.length) { const u = st.pop(); n++; const a = g.adj[u]; for (let j = 0; j < a.length; j += 3) if (comp[a[j]] < 0) { comp[a[j]] = c; st.push(a[j]); } } size.push(n); }
    const big = Math.min(300, Math.max(...size));
    let s = -1, sd = Infinity; for (let i = 0; i < g.lat.length; i++) { if (size[comp[i]] < big) continue; const d = lvM(at.lat, at.lng, g.lat[i], g.lng[i]); if (d < sd) { sd = d; s = i; } }
    if (s < 0) return [];
    const T = lvDijkstra(g, s), rnd = lvRng(lvHash(sc.id + "|" + sc.name)), base = rnd() * 360, out = [];
    const tryPick = (k, sep) => {
      const want = base + (k * 360) / count, lo = 4500 + rnd() * 2500, hi = lo + 6000;
      let best = -1, score = Infinity;
      for (let i = 0; i < g.lat.length; i++) {
        const d = T.dist[i]; if (!(d < Infinity) || d < 2500) continue;
        const brg = (Math.atan2((g.lng[i] - g.lng[s]) * Math.cos(g.lat[s] * Math.PI / 180), g.lat[i] - g.lat[s]) * 180) / Math.PI;
        const db = Math.abs(((brg - want + 540) % 360) - 180), sc2 = db * 60 + (d < lo ? lo - d : d > hi ? d - hi : 0);
        if (sc2 < score && !(sep && out.some((o) => lvM(o.path[0][0], o.path[0][1], g.lat[i], g.lng[i]) < 1500))) { score = sc2; best = i; }
      }
      if (best < 0) return null;
      const path = [], ways = []; for (let u = best; u >= 0; u = T.prev[u]) { path.push([+g.lat[u].toFixed(5), +g.lng[u].toFixed(5)]); ways.push(T.via[u]); }
      if (path.length < 6) return null;
      if (sd > 25) path.push([+at.lat.toFixed(5), +at.lng.toFixed(5)]);
      return { path, ways };
    };
    for (let k = 0; k < count + 2 && out.length < count; k++) { const r = tryPick(k % count + (k >= count ? 0.5 : 0), true); if (r) out.push(r); }
    for (let k = 0; out.length < count && k < count; k++) { const r = tryPick(k + 0.25, false); if (r) out.push(r); }
    // Four stops along each route, named after the road there and the nearest town.
    return out.map((r) => {
      const cum = [0]; for (let i = 1; i < r.path.length; i++) cum.push(cum[i - 1] + lvM(r.path[i - 1][0], r.path[i - 1][1], r.path[i][0], r.path[i][1]));
      const len = cum[cum.length - 1], used = new Set(), stops = [];
      [0, 0.28, 0.52, 0.76].forEach((f) => {
        let i = 0; while (i < cum.length - 1 && cum[i] < len * f) i++;
        const [la, ln] = r.path[i], wi = r.ways[Math.min(i, r.ways.length - 1)];
        const road = lvRoadName(wi >= 0 && OSM_ROADS[wi] ? OSM_ROADS[wi][1] : "") || lvLabelNear(la, ln), town = lvTownNear(la, ln, 6);
        // Checkpoint 6 (owner, 28 December 2026): clean, readable names only. The road and the district
        // ("St. Pauls, Little London"), else the road, else the district, else "Stop 2". Never an
        // invented "square", a house number or a "(3)" (SPEC Stage 5, item 3).
        const name = [`${road}, ${town}`, road, town].map(lvCleanStopName).find((n) => n && !used.has(n.toLowerCase())) || `Stop ${stops.length + 1}`;
        used.add(name.toLowerCase()); stops.push({ id: "s" + (stops.length + 1), name, lat: la, lng: ln });
      });
      const startTown = lvCleanStopName(lvTownNear(r.path[0][0], r.path[0][1], 15) || "") || stops[0].name.split(",").pop().trim();
      return { path: r.path, stops, from: startTown };
    });
  }
  function lvRoutesFor(sc, count) {
    const k = `sc-live-routes:v2:${sc.id}`; // v2 (Checkpoint 6): routes saved with the old messy stop names are made again
    try { const c = JSON.parse(localStorage.getItem(k) || "null"); if (c && c.length >= count && c[0].path && c[0].path.length > 5) return c; } catch (_) { /* rebuild */ }
    const r = lvBuildRoutes(sc, count);
    try { localStorage.setItem(k, JSON.stringify(r)); } catch (_) { /* storage is optional */ }
    return r;
  }

  // ---------- Putting the picked schools into the slots ----------
  function lvApply() {
    const a = lvAssign();
    if (!LV_ORIG) {
      LV_ORIG = {};
      lvSlotIds().forEach((id) => { const s = schoolById(id); if (s) LV_ORIG[id] = { ...s }; });
      ["bus1", "bus2", "wbus5"].forEach((id) => { const b = bus(id); if (b) LV_ORIG[id] = { ...b }; });
    }
    if (lvApply.sig === a.sig) return false;
    const oldDom = {}; lvSlotIds().forEach((id) => { oldDom[id] = lvApply.dom && lvApply.dom[id]; });
    SCHOOLS.forEach((x) => { if (lvSlotIds().includes(x.dupOf) && !lvIsSlot(x)) delete x.dupOf; });
    lvApply.dom = {};
    lvSlotIds().forEach((id) => {
      const slot = schoolById(id), real = a.map[id]; if (!slot) return;
      if (!real) { Object.assign(slot, LV_ORIG[id], { name: "ScholarHelm JA", short: "ScholarHelm JA" }); return; }
      const ll = lvLL(real), dom = lvSlug(real.name), np = !!real.noPin; // V25: a school with no pin is never placed
      Object.keys(slot).forEach((k) => { if (k !== "id" && k !== "num" && k !== "type") delete slot[k]; });
      Object.assign(slot, {
        name: real.name, short: real.short || lvShort(real.name), parish: real.parish, town: real.town || (np ? "" : lvTownNear(ll.lat, ll.lng, 12)) || "",
        category: real.category || (id === "dps" ? "Primary school (grades 1 to 6)" : TYPE_LABEL[real.type] || "High school"),
        address: real.address || [real.town || (np ? "" : lvTownNear(ll.lat, ll.lng, 12)), parishName(real.parish)].filter(Boolean).join(", "),
        phone: LV_ORIG[id].phone, email: `office@${dom}.edu.jm`, lat: np ? null : ll.lat, lng: np ? null : ll.lng, noPin: np, approx: !!real.approx, exact: !!real.exact || !!real.osm, liveOf: real.id,
      });
      real.dupOf = id; lvApply.dom[id] = dom + ".edu.jm";
    });
    SCHOOL = a.main ? HOME.name : "ScholarHelm JA";
    // Staff email addresses follow the school's domain.
    const fix = (o) => { if (!o || !o.email) return; lvSlotIds().forEach((id) => { const from = oldDom[id] || ({ dhs: "demohigh.edu.jm", dps: "demoprimary.example", DWH: "demowestmoreland.example" })[id], to = lvApply.dom[id]; if (to && from && o.email.endsWith("@" + from)) o.email = o.email.slice(0, -from.length) + to; }); };
    try { (S.staff || []).forEach(fix); if (S.dpo) fix(S.dpo); } catch (_) { /* not ready */ }
    try { if (typeof PR !== "undefined" && PR) { (PR.teachers || []).forEach(fix); fix(PR.admin); } } catch (_) { /* primary data not made yet */ }
    // Buses: two routes for the main high school, one for the second high school, along real roads in their parishes.
    [["dhs", ["bus1", "bus2"]], ["DWH", ["wbus5"]]].forEach(([sid, ids]) => {
      const sc = schoolById(sid), real = a.map[sid]; if (!sc || !real) return;
      const routes = lvRoutesFor(sc, ids.length);
      ids.forEach((bid, i) => {
        const b = bus(bid), r = routes[i] || routes[0]; if (!b || !r) return;
        const n = bid === "wbus5" ? "" : `Route ${i + 1}`;
        Object.assign(b, { route: r.path.map((p) => [p[0], p[1]]), stops: r.stops.map((s) => ({ ...s })), water: [], parks: [], name: n ? `${n} – ${r.from}` : `${r.from} – ${sc.short || sc.name}`, short: n || `${r.from} route` });
        delete b.crossParish; delete b.crossApprovedBy; delete b.demoRoute;
      });
    });
    // The open bus map (if any) starts again on the new route.
    try { if (BZ.map) { BZ.map.destroy(); BZ.map = null; } BZ.busId = null; BZ.s0 = null; BZ.inZone = null; if (BZ.el) BZ.el.innerHTML = ""; } catch (_) { /* bus tab not open */ }
    lvApply.sig = a.sig;
    lvRenumber();
    return true;
  }
  // Checkpoint 6 (owner, 28 December 2026, SPEC Stage 6 item 5): a student ID always starts with the
  // code of the student's own school as it is now (parish and school number), so with Little London
  // High picked the IDs read WML-001-26-0001-x, never STA-001-... The sequence and year are kept and
  // the Luhn check digit is worked out again. Older "DWH-2026-0090" style numbers get the same form.
  function lvStudentNo(k) {
    const sc = k && schoolById(k.schoolId); if (!sc || sc.num == null || !sc.parish) return k ? k.no : "";
    const num = String(sc.num).padStart(3, "0"), m = /^[A-Z]{3}-\d{3}-(\d{2})-(\d{4})-\d$/.exec(k.no || ""), old = /(\d{1,4})$/.exec(k.no || "");
    const yy = m ? m[1] : todayISO().slice(2, 4), seq = m ? m[2] : String(old ? Number(old[1]) : 1).padStart(4, "0");
    return `${sc.parish}-${num}-${yy}-${seq}-${luhn(num + yy + seq)}`;
  }
  // Checkpoint 6 (owner, 28 December 2026): ONE answer to "is this child on the app?", used by Home,
  // Attendance and the bus alike (SPEC Stage 6 item 4). A child is on the app when their school keeps
  // their record here: the three school slots (whose real school fills them) and the primary school's
  // pupils. Tia Williams (Grange Hill High, the second high school slot) is on the app, so she shows
  // her attendance everywhere; a child whose school has no record here shows "Not on the app yet"
  // everywhere, with no attendance and no bus.
  function kidOnApp(k) {
    if (!k) return false;
    try { if (typeof PR !== "undefined" && PR && PR.kids && PR.kids.some((x) => x.id === k.id)) return true; } catch (_) { /* primary data not made yet */ }
    return lvSlotIds().includes(k.schoolId) && !!findStudent(k.id);
  }
  function lvRenumber() {
    try { [...(S.students || []), ...(S.registry || [])].forEach((k) => { const no = lvStudentNo(k); if (no && no !== k.no) k.no = no; }); } catch (_) { /* state not made yet */ }
  }
  function lvSetMain(realId) {
    const r = lvReal(realId) || (schoolById(realId) && lvReal(schoolById(realId).liveOf)); if (!r) return;
    lvSet(LV_KEY, r.id); if (lvGet(LV_SECOND) === r.id) lvSet(LV_SECOND, null);
    lvApply();
    const slot = lvLevel(r) === "primary" ? "dps" : "dhs";
    S.stuSchool = slot; lvSet("sc-stuschool", slot);
    try { if (S.act) S.act.school = slot; } catch (_) { /* optional */ }
  }
  function lvSetSecond(realId) { const r = lvReal(realId) || (schoolById(realId) && lvReal(schoolById(realId).liveOf)); if (!r || lvLevel(r) !== "high") return; lvSet(LV_SECOND, r.id); lvApply(); }
  lvApply();
  if (lvAssign().main) { const slot = lvLevel(lvAssign().main) === "primary" ? "dps" : "dhs"; S.stuSchool = slot; lvSet("sc-stuschool", slot); }
  else { S.stuSchool = null; lvSet("sc-stuschool", null); }

  // ---------- "Find your school": asked first, before any sign-in ----------
  function lvSchools() {
    const f = LV_FINDER, q = f.q.trim().toLowerCase(), t = f.mode === "second" ? "high" : f.type, want = t === "primary" ? ["primary", "all-age"] : ["high"];
    if (!f.parish || !t) return [];
    // A real school already in a slot is listed as that slot (same name and place).
    const shown = (x) => (lvIsSlot(x) ? !!x.liveOf && (t === "primary" ? x.id === "dps" : x.id !== "dps") : !x.dupOf && want.includes(x.type));
    return SCHOOLS.filter((x) => x.parish === f.parish && x.name && shown(x) && (!q || x.name.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
  }
  function lvRows() {
    const list = lvSchools(), f = LV_FINDER;
    if (!list.length) return `<div class="card"><div class="empty">${f.q ? `No school matches “${esc(f.q)}”.` : `No ${f.type === "primary" ? "primary" : "high"} schools listed in ${esc(parishName(f.parish))}.`}</div></div>`;
    return `<div class="card list pick">${list.slice(0, 200).map((sc) => `<button class="row tap" type="button" data-lv-school="${sc.id}"><span class="main"><span class="title">${esc(sc.name)}</span><span class="detail">${esc(TYPE_LABEL[sc.type] || "School")}${sc.town ? ` · ${esc(sc.town)}` : ""}${sc.noPin ? ` · <span class="v25-noloc">Location not confirmed</span>` : ""}</span></span><span class="fs-chev" aria-hidden="true">${I.chev}</span></button>`).join("")}</div>`;
  }
  function lvFinderHtml() {
    const f = LV_FINDER, second = f.mode === "second";
    const head = second
      ? `<div class="largetitle"><h1>${esc(f.kidName || "Your child")}'s school</h1><p>Pick the high school ${esc(f.kidName || "your child")} goes to. Their timetable, notices and bus follow it.</p></div>`
      : `<div class="largetitle"><h1>Find your school</h1><p>${f.parish ? `Schools in ${esc(parishName(f.parish))}.` : "Pick your parish, then your school. Everything in the app follows the school you pick."}</p></div>`;
    const back = lvAssign().main || second ? `<div class="thread-head"><button class="back" type="button" data-lv-cancel="1">${I.chev}Back</button></div>` : "";
    if (!f.parish) return `${back}<div class="lv-find" id="lv-find">${head}
      <div class="card list pick">${PARISHES.map((pa) => `<button class="row tap" type="button" data-lv-parish="${pa.code}"><span class="lbl"><span class="parish-badge" style="background:${parishColor(pa.code)}">${pa.code}</span><span class="main"><span class="title">${esc(pa.name)}</span><span class="detail">${pa.towns.slice(0, 3).map(esc).join(", ")}</span></span></span></button>`).join("")}</div>
      <p class="footnote">School list and locations © OpenStreetMap contributors and the Ministry of Education school list.</p></div>`;
    const t = second ? "high" : f.type;
    return `${back}<div class="lv-find" id="lv-find">${head}
      <div class="loc-line">${I.locate}<span>Parish: <b>${esc(parishName(f.parish))}</b></span><button type="button" class="link-btn" data-lv-parish-change="1">Change</button></div>
      ${second ? "" : `<div class="seg lg fs-seg${t ? "" : " fs-none"}" role="radiogroup" aria-label="Type of school" style="--n:2;--i:${t === "high" ? 1 : 0}"><span class="seg-thumb" aria-hidden="true"></span>${[["primary", "Primary"], ["high", "High school"]].map(([v, l]) => `<button type="button" role="radio" aria-checked="${t === v}" data-lv-type="${v}">${l}</button>`).join("")}</div>`}
      ${t ? `<input class="search" id="lv-q" type="search" placeholder="Search ${t === "primary" ? "primary" : "high"} schools" value="${esc(f.q)}" autocomplete="off" aria-label="Search schools"><div id="lv-rows">${lvRows()}</div>`
        : `<p class="fs-hint">Tap <b>Primary</b> or <b>High school</b> to see the schools in ${esc(parishName(f.parish))}.</p>`}
      <p class="footnote">Primary schools have grades 1 to 6 (parents, class teachers and the school admin sign in). High schools have grades 7 to 13.</p>
      <p class="footnote">School list and locations © OpenStreetMap contributors and the Ministry of Education school list.</p></div>`;
  }
  function lvOpenFinder(mode, then, kid) {
    const a = lvAssign();
    Object.assign(LV_FINDER, { mode: mode || "main", then: then || null, q: "", kidName: kid ? first(kid.name) : "", kidId: kid ? kid.id : null });
    LV_FINDER.parish = mode === "second" ? (schoolById("DWH") || {}).parish || null : a.main ? a.main.parish : (S.stuParish || (typeof LOC !== "undefined" && LOC.parish) || null);
    LV_FINDER.type = mode === "second" ? "high" : a.main ? lvLevel(a.main) : "";
    LV_FINDER.open = true; S.lvPrevTab = S.tab; render(); window.scrollTo(0, 0);
  }
  const lvShowFinder = () => LV_FINDER.open || !lvAssign().main;
  function lvPicked(id) {
    const f = LV_FINDER, was = lvAssign().main ? lvLevel(lvAssign().main) : null;
    if (f.mode === "second") lvSetSecond(id); else lvSetMain(id);
    f.open = false; const then = f.then; f.then = null;
    if (S.lvPrevTab && S.lvPrevTab !== "role" && S.role) S.tab = S.lvPrevTab;
    // Changing between a primary and a high school signs out: the people are different.
    const now = lvLevel(lvAssign().main);
    if (f.mode !== "second" && was && was !== now && S.role) { if (signedIn(S.role)) signOut(); S.role = null; S.tab = "role"; }
    render(); window.scrollTo(0, 0);
    if (then === "accounts") setTimeout(() => demoAccounts(), 60);
  }
  const lvRoleView0 = views.role;
  views.role = function () {
    if (lvShowFinder()) return lvFinderHtml();
    const html = lvRoleView0(), sc = lvAssign().main;
    if (!sc || S.onboard || S.authEmail) return html;
    // A primary school has parents, class teachers and the school admin; no student, driver or gate logins.
    const keep = lvLevel(sc) === "primary" ? ["parent", "teacher", "admin"] : null;
    return html.replace(/<button class="role-card[^"]*" data-role="(\w+)">[\s\S]*?<\/button>/g, (m, k) => (!keep || keep.includes(k) ? m : "")).replace('<div class="group"><div class="group-head"><span class="group-title">Who are you?</span>',
      `<div class="card pad lv-school-card"><span class="lv-crest" aria-hidden="true">${esc(lvInitials(sc.name))}</span><span class="lv-sc-main"><b>${esc(sc.name)}</b><span>${esc(TYPE_LABEL[sc.type] || "School")} · ${esc(parishName(sc.parish))}</span></span><button type="button" class="link-btn" data-lv-change="main">Change</button></div>
      <div class="group"><div class="group-head"><span class="group-title">Who are you?</span>`);
  };
  // The role list follows the school's level: primary schools have parents, class teachers and an admin.
  window.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-lv-parish],[data-lv-parish-change],[data-lv-type],[data-lv-school],[data-lv-cancel],[data-lv-change],[data-lv-kid-school]");
    if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const d = el.dataset, f = LV_FINDER;
    if (d.lvParish) { f.parish = d.lvParish; f.q = ""; try { setParish(d.lvParish); } catch (_) { /* optional */ } render(); return window.scrollTo(0, 0); }
    if (d.lvParishChange) { f.parish = null; f.q = ""; return render(); }
    if (d.lvType) { f.type = d.lvType; f.q = ""; return render(); }
    if (d.lvSchool) return lvPicked(d.lvSchool);
    if (d.lvCancel) { f.open = false; if (S.lvPrevTab && S.role) S.tab = S.lvPrevTab; return render(); }
    if (d.lvChange) { try { closeSheet(); } catch (_) { /* no sheet */ } return lvOpenFinder("main"); }
    if (d.lvKidSchool) { const k = findStudent(d.lvKidSchool); return lvOpenFinder("second", null, k); }
  }, true);
  window.addEventListener("input", (e) => {
    if (!e.target || e.target.id !== "lv-q") return;
    LV_FINDER.q = e.target.value; const r = document.getElementById("lv-rows"); if (r) r.innerHTML = lvRows();
  }, true);
  // Test accounts need a school first; they then belong to it.
  const lvAcc0 = demoAccounts;
  demoAccounts = function () {
    if (!lvAssign().main) return lvOpenFinder("main", "accounts");
    lvAcc0();
    const sh = $(".demo-acc-sheet"); if (!sh) return;
    const list = sh.querySelector(".demo-acc-list"), lvl = lvLevel(lvAssign().main);
    const rowOf = (k) => { const b = sh.querySelector(`[data-demo-acc="${k}"]`); return b && b.closest(".demo-acc-row"); };
    const highKeys = ["parent", "parent2", "student", "student2", "teacher", "dean", "guide", "driver", "admin", "security", "ministry"], primKeys = ["prim-parent", "prim-teacher", "prim-admin"];
    if (lvl === "primary") {
      highKeys.forEach((k) => { const r = rowOf(k); if (r) r.remove(); });
      const pl = sh.querySelectorAll(".demo-acc-list"); if (pl.length > 1 && !pl[0].children.length) pl[0].remove();
    } else {
      primKeys.forEach((k) => { const r = rowOf(k); if (r) r.remove(); });
      ["parent2", "student2"].forEach((k) => { const r = rowOf(k); if (r) r.remove(); });
      sh.querySelectorAll(".pr-acc-cap, .pr-small").forEach((x) => x.remove());
      sh.querySelectorAll(".demo-acc-list").forEach((l, i) => { if (i > 0 && !l.children.length) l.remove(); });
    }
    sh.querySelectorAll(".fs-acc-note, .fs-mine").forEach((x) => x.remove());
    const t = sh.querySelector(".demo-acc-sheet > b, b"); if (t && /Demo accounts/.test(t.textContent)) t.textContent = "Test Accounts";
    const w = sh.querySelector(".demo-acc-warn"); if (w) w.innerHTML = `${I.warn}Invented people for testing, not real`;
    const sub = sh.querySelector(".sub");
    if (sub) sub.insertAdjacentHTML("afterend", `<div class="lv-acc-school"><span class="lv-crest" aria-hidden="true">${esc(lvInitials(lvAssign().main.name))}</span><span><b>${esc(lvAssign().main.name)}</b><small>${esc(TYPE_LABEL[lvAssign().main.type] || "School")} · ${esc(parishName(lvAssign().main.parish))}</small></span><button type="button" class="link-btn" data-lv-change="main">Change</button></div>`);
    void list;
  };
  // The demo accounts button on the first screen reads "Test Accounts".
  function lvLabels() {
    document.querySelectorAll("[data-demo-accounts]").forEach((b) => { if (/Demo accounts/i.test(b.textContent)) b.childNodes.forEach((n) => { if (n.nodeType === 3 && /Demo accounts/i.test(n.textContent)) n.textContent = n.textContent.replace(/Demo accounts/i, "Test Accounts"); }); });
  }
  // Settings: the school picked on this phone, and each child's school.
  function lvSettingsCard() {
    if (S.tab !== "settings") return;
    const v = $("#view"); if (!v || v.querySelector(".lv-set")) return;
    const sc = lvAssign().main; if (!sc) return;
    const kids2 = S.role === "parent" && signedIn("parent") ? myKids().filter((k) => k.schoolId === "DWH") : [];
    const rows = [`<div class="row"><span class="lv-crest" aria-hidden="true">${esc(lvInitials(sc.name))}</span><span class="main"><span class="title">${esc(sc.name)}</span><span class="detail">${esc(TYPE_LABEL[sc.type] || "School")} · ${esc(parishName(sc.parish))}</span></span><button type="button" class="btn gray small" data-lv-change="main">Change</button></div>`]
      .concat(kids2.map((k) => { const s2 = schoolById(k.schoolId); return `<div class="row"><span class="lv-crest" aria-hidden="true">${esc(lvInitials(s2.name))}</span><span class="main"><span class="title">${esc(first(k.name))}'s school</span><span class="detail">${esc(s2.name)} · ${esc(parishName(s2.parish))}</span></span><button type="button" class="btn gray small" data-lv-kid-school="${k.id}">Change</button></div>`; }));
    const anchor = v.querySelector(".largetitle, h1");
    const html = `<div class="list-caption lv-set">School</div><div class="card list lv-set lv-set-card">${rows.join("")}</div><p class="footnote lv-set">Everything in the app follows this school: its name, classes, calendar and bus routes.</p>`;
    if (anchor) (anchor.closest(".largetitle") || anchor).insertAdjacentHTML("afterend", html); else v.insertAdjacentHTML("afterbegin", html);
  }
  // Whichever way the school was picked (sign-in card, sign-up, Settings), the slots follow it.
  const lvRender0 = render;
  render = function () {
    lvRenumber(); // Checkpoint 6: IDs follow the student's own school, whatever was saved or made earlier
    const sid = S.stuSchool, cur = lvAssign().main, sx = sid && schoolById(sid);
    const mainSlot = cur ? (lvLevel(cur) === "primary" ? "dps" : "dhs") : null;
    if (sx && lvReal(sid) && sid !== (cur && cur.id)) lvSetMain(sid);
    else if (sx && lvIsSlot(sx) && sx.liveOf && sid !== mainSlot) lvSetMain(sx.liveOf);
    if (lvShowFinder() && S.tab !== "settings") { const r = S.role; S.role = null; S.tab = "role"; try { lvRender0(); } finally { S.role = r; } }
    else lvRender0();
    document.body.classList.toggle("lv-finding", lvShowFinder());
    const ns = $(".nav-school");
    if (ns) {
      let name = lvAssign().main ? lvAssign().main.name : "ScholarHelm JA";
      try {
        if (isPrimRole()) name = PRIM_SCHOOL.name;
        else if (S.role === "parent" && signedIn("parent")) { const k = curKid(); if (k && schoolById(k.schoolId)) name = schoolById(k.schoolId).name; }
        else if (S.role === "student" && S.stu.signedIn) { const me = findStudent(S.stu.signedIn); if (me && schoolById(me.schoolId)) name = schoolById(me.schoolId).name; }
        else if (S.role && signedIn(S.role)) name = HOME.name;
      } catch (_) { /* keep the picked school */ }
      if (ns.textContent !== name) ns.textContent = name;
      document.querySelectorAll(".v13-crest .v13-crest-svg").forEach((svg) => { const t = svg.querySelector(".c-tx"), want = lvInitials(name); if (t && t.textContent !== want) t.outerHTML = v13CrestText(name); });
      const cr = document.querySelector(".v13-crest"); if (cr) cr.setAttribute("aria-label", name);
    }
    lvLabels(); lvSettingsCard();
  };
