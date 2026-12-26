  // ======== Round 5: the Bus tab for parents and students is just tracking ========
  // The whole screen is the map (under the glass header and tab bar). The bus moves
  // along its route (simulated in this demo). A glass sheet at the bottom shows the
  // bus, how far it is from YOUR zone, and when it last updated. You draw your own
  // zone (a circle you place on the map, 100 m to 2 km); when the bus enters it you
  // get an alert, so you know when to walk out to catch it. No stops, no scanning.
  // Drivers keep their own screens. Parents and students only ever see their own bus.
  const BZ = { el: null, map: null, busId: null, raf: 0, follow: false, placing: false, zone: null, inZone: null, s0: null, t0: 0, ping: 0, pts: null, cum: null, len: 0, sheet: "peek" };
  const BZ_SPEED = 32, BZ_REAL = 25000 / 3600, BZ_PAUSE = 6; // demo metres per second; real bus speed for times (25 km/h); pause at school (s)
  const bzMine = () => {
    if (S.role === "student") { const me = findStudent(S.me) || findStudent(S.stu.signedIn); return me && me.busId ? [me] : []; }
    if (S.role === "parent" && signedIn("parent")) return myKids().filter((k) => k.busId);
    return [];
  };
  // Owner (10 Dec): the map always opens on YOUR school's parish and YOUR school's bus.
  // Never another school's bus (a Westmoreland family must not see a St. Andrew bus).
  const bzSchoolId = () => {
    // Owner (16 Dec): the school picked on this phone wins, so the map opens on the parish the user chose.
    if (S.role === "student") { const me = findStudent(S.me) || findStudent(S.stu.signedIn); return (S.stuSchool && schoolById(S.stuSchool) ? S.stuSchool : null) || (me && me.schoolId) || null; }
    if (S.role === "parent" && signedIn("parent")) { const ks = myKids(), k = ks.find((x) => x.id === S.curKid) || ks[0]; return k ? k.schoolId : null; }
    return null;
  };
  // The buses to show: your own route(s); if you aren't on a route, your school's buses.
  // Owner (16 Dec): only buses that run in that parish; never a bus from another parish.
  const bzParish = () => { const sc = schoolById(bzSchoolId()); return (sc && sc.parish) || null; };
  const bzInParish = (b) => { const pc = bzParish(); return !pc || routeParishes(b).includes(pc); };
  const bzList = () => {
    const sid = bzSchoolId(), own = [...new Set(bzMine().map((k) => k.busId))].map(bus).filter((b) => b && bzInParish(b) && (!sid || b.schoolId === sid || bzMine().some((k) => k.busId === b.id && k.schoolId === b.schoolId)));
    return own.length ? own : sid ? buses.filter((b) => b.schoolId === sid && bzInParish(b)) : [];
  };
  const bzOwn = (b) => bzMine().some((k) => k.busId === b.id);
  const bzActive = () => S.tab === "bus" && (S.role === "parent" || S.role === "student") && signedIn(S.role) && !!bzSchoolId();
  const bzBus = () => { const ids = bzList().map((b) => b.id); return ids.length ? bus(ids.includes(S.driverBus) ? S.driverBus : ids[0]) : null; };
  // Where a school is: its own pin, else its town, else the middle of its parish.
  function bzSchoolLL(sc) {
    if (sc && isFinite(sc.lat) && isFinite(sc.lng) && sc.lat) return { lat: sc.lat, lng: sc.lng };
    const t = sc && sc.town && (WTOWN[sc.town] || (MAP_TOWNS.find((x) => x[0] === sc.town) || []).slice(1, 3));
    if (t && t.length) return { lat: t[0], lng: t[1] };
    const g = sc && JM_GEO.parishes[PARISH_ISO[sc.parish]]; if (!g) return { lat: 18.11, lng: -77.3 };
    const ring = Array.isArray(g[0][0]) ? g.reduce((a, r) => (r.length > a.length ? r : a), []) : g;
    return { lat: ring.reduce((a, q) => a + q[1], 0) / ring.length, lng: ring.reduce((a, q) => a + q[0], 0) / ring.length };
  }
  // A stand-in "bus" with no route, so the map can open on a school that has no bus yet.
  const bzNoBus = (sc) => { const ll = bzSchoolLL(sc); return { id: "none-" + sc.id, none: true, schoolId: sc.id, route: [[ll.lat, ll.lng - 0.0004], [ll.lat, ll.lng]], stops: [], water: [], parks: [] }; };
  const bzKey = () => `sc-bz-zone:${S.role}:${S.role === "student" ? S.me : S.auth.parent}:${BZ.busId}`;
  const bzLoad = () => { try { const z = JSON.parse(localStorage.getItem(bzKey()) || "null"); return z && isFinite(z.lat) && isFinite(z.lng) && isFinite(z.r) ? z : null; } catch (_) { return null; } };
  const bzSave = () => { try { if (BZ.zone) localStorage.setItem(bzKey(), JSON.stringify(BZ.zone)); else localStorage.removeItem(bzKey()); } catch (_) { /* demo only: the zone is optional */ } };
  const bzKm = (m) => m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1)} km`;
  // Where the simulated bus is at time t: along the route, then a pause at school, then round again.
  function bzRoute(b) {
    BZ.pts = routePoints(b.route, 25); BZ.cum = [0];
    for (let i = 1; i < BZ.pts.length; i++) BZ.cum.push(BZ.cum[i - 1] + dist(BZ.pts[i - 1], BZ.pts[i]));
    BZ.len = BZ.cum[BZ.cum.length - 1] || 1;
    if (BZ.s0 == null) { BZ.s0 = BZ.len * 0.12; BZ.t0 = performance.now(); }
  }
  function bzAt(now) {
    const cyc = BZ.len + BZ_SPEED * BZ_PAUSE, s = Math.min(BZ.len, (BZ.s0 + ((now - BZ.t0) / 1000) * BZ_SPEED) % cyc);
    let lo = 0, hi = BZ.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (BZ.cum[m] <= s) lo = m; else hi = m; }
    const a = BZ.pts[lo], b = BZ.pts[hi] || a, seg = BZ.cum[hi] - BZ.cum[lo] || 1, k = Math.max(0, Math.min(1, (s - BZ.cum[lo]) / seg));
    const loc = { lat: a.lat + (b.lat - a.lat) * k, lng: a.lng + (b.lng - a.lng) * k };
    const ah = BZ.pts[Math.min(BZ.pts.length - 1, hi + 2)], bh = BZ.pts[Math.max(0, lo - 1)];
    const head = (Math.atan2((ah.lng - bh.lng) * Math.cos((loc.lat * Math.PI) / 180), ah.lat - bh.lat) * 180) / Math.PI;
    return { loc, head, s, atSchool: s >= BZ.len - 1 };
  }
  function bzHtml(b) {
    const mine = bzMine(), buses2 = bzList().map((x) => x.id), sc = schoolById(b.schoolId);
    if (b.none) return `<div class="map" id="bz-map"></div>
      <div class="bz-sheet" id="bz-sheet" data-state="half" role="region" aria-label="Bus details">
        <div class="bz-grab"><span aria-hidden="true"></span></div>
        <div class="bz-head"><span class="bz-ico" aria-hidden="true">${I.bus}</span><div class="bz-name"><b>${esc(sc.short || sc.name)}</b><span>${esc(parishName(sc.parish))}</span></div><span class="pill">No bus yet</span></div>
        <dl class="bz-where"><div><dt>Parish</dt><dd>${esc(parishName(sc.parish))}</dd></div><div><dt>School</dt><dd title="${esc(sc.name)}">${esc(sc.short || sc.name)}</dd></div><div><dt>Bus</dt><dd>None yet</dd></div></dl>
        <div class="bz-eta"><b>No bus tracking yet</b><span>${esc(sc.name)} hasn't added its buses to ScholarHelm JA. When it does, you'll see the bus coming to your school here, live.</span></div>
        <p class="footnote bz-note">Only ${esc(sc.short || sc.name)}'s own buses are shown here, never another school's.</p>
      </div>`;
    return `<div class="map" id="bz-map"></div>
      <div class="bz-sheet" id="bz-sheet" data-state="${BZ.sheet}" role="region" aria-label="Bus details">
        <button type="button" class="bz-follow ${BZ.follow ? "on" : ""}" id="bz-follow" aria-pressed="${BZ.follow}">${I.locate}<span>Follow bus</span></button>
        <div class="bz-grab" id="bz-grab"><span aria-hidden="true"></span><button type="button" class="vh-btn" id="bz-toggle" aria-expanded="${BZ.sheet === "half"}">Show more</button></div>
        <div class="bz-head"><span class="bz-ico" aria-hidden="true">${I.bus}</span><div class="bz-name"><b>${esc(b.number)}</b><span>${esc(b.name)}</span></div><span class="pill b" id="bz-state">On route</span></div>
        ${buses2.length > 1 ? `<div class="bz-kids">${buses2.map((id) => `<button type="button" class="chip ${id === b.id ? "on" : ""}" data-bz-bus="${id}">${esc(bus(id).number)} · ${esc(mine.filter((k) => k.busId === id).map((k) => first(k.name)).join(", ") || bus(id).short || bus(id).name)}</button>`).join("")}</div>` : ""}
        <dl class="bz-where"><div><dt>${routeParishes(b).length > 1 ? "Parishes" : "Parish"}</dt><dd>${esc(routeParishLabel(b))}</dd></div><div><dt>School</dt><dd title="${esc(sc.name)}">${esc(sc.short || sc.name)}</dd></div><div><dt>Bus</dt><dd>${esc(b.number)}</dd></div></dl>
        <div class="bz-eta" id="bz-eta" aria-live="polite"></div>
        <div class="bz-upd" id="bz-upd">Updated just now</div>
        <section class="bz-zone"><h3>My zone</h3><div id="bz-zone-body"></div></section>
        ${bzOwn(b) ? "" : `<p class="footnote bz-note">${esc(sc.short || sc.name)}'s bus. You aren't on a route list yet; ask the school office to add you.</p>`}
        <p class="footnote bz-note">The bus here is simulated and moves faster than a real one. Your zone is kept on this device only.</p>
      </div>`;
  }
  function bzZoneUi() {
    const el = $("#bz-zone-body"); if (!el) return;
    const canN = "Notification" in window, perm = canN ? Notification.permission : "unsupported";
    if (BZ.placing) { el.innerHTML = `<p class="bz-p">Tap the map where you want your zone, for example around your home.</p><button type="button" class="btn gray" data-bz="cancel">Cancel</button>`; return; }
    if (!BZ.zone) { el.innerHTML = `<p class="bz-p">Draw a circle around your home. When the bus enters it, you get an alert, so you know when to walk out.</p><button type="button" class="btn filled" data-bz="set">Set My Zone</button>`; return; }
    el.innerHTML = `<label class="bz-range"><span>Size</span><input type="range" min="100" max="2000" step="50" value="${Math.round(BZ.zone.r)}" id="bz-r" aria-label="Zone size in metres"><b id="bz-rv">${bzKm(BZ.zone.r)}</b></label>
      <div class="bz-btns"><button type="button" class="btn gray small" data-bz="move">Move Zone</button><button type="button" class="btn gray small" data-bz="remove">Remove</button>
      ${perm === "default" ? `<button type="button" class="btn tinted small" data-bz="notify">Allow Notifications</button>` : perm === "granted" ? `<span class="bz-ok">Phone notifications on</span>` : ""}</div>
      <p class="bz-p small">Drag the blue circle on the map to move it.</p>`;
  }
  function bzTick() {
    BZ.raf = 0;
    if (!BZ.map || !bzActive() || !BZ.el || BZ.el.hidden) return;
    if (BZ.none) return;
    const now = performance.now(), st = bzAt(now), b = bus(BZ.busId);
    BZ.map.setBus(st.loc);
    const mk = BZ.el.querySelector(".busmk"); if (mk) mk.style.setProperty("--head", st.head.toFixed(1) + "deg");
    if (BZ.follow && !BZ.placing && now > (BZ.hold || 0)) BZ.map.nudgeTo(st.loc, 0.08, BZ.sheetOff || 0);
    // A new "GPS" reading every 4 seconds.
    if (now - BZ.ping > 4000) BZ.ping = now;
    if (!BZ.lastTxt || now - BZ.lastTxt > 500) {
      BZ.lastTxt = now;
      const upd = $("#bz-upd"), eta = $("#bz-eta"), state = $("#bz-state"), ago = Math.floor((now - BZ.ping) / 1000);
      if (upd) upd.textContent = ago < 1 ? "Updated just now" : `Updated ${ago} s ago`;
      if (state) state.textContent = st.atSchool ? "At school" : "On route";
      if (eta) {
        if (BZ.zone) {
          const d = dist(st.loc, BZ.zone), edge = Math.max(0, d - BZ.zone.r), min = Math.max(1, Math.round((edge * 1.3) / BZ_REAL / 60));
          const txt = d <= BZ.zone.r ? `<b>In your zone now</b><span>Time to head out to the bus.</span>` : `<b>About ${min} min from your zone</b><span>${bzKm(edge)} away</span>`;
          if (eta.dataset.t !== txt) { eta.innerHTML = txt; eta.dataset.t = txt; }
        } else {
          const txt = `<b>${st.atSchool ? "At school" : "On route"}</b><span>Set your zone to see how far away it is.</span>`;
          if (eta.dataset.t !== txt) { eta.innerHTML = txt; eta.dataset.t = txt; }
        }
      }
    }
    // Entered the zone: banner, vibration, and a phone notification if allowed.
    if (BZ.zone) {
      const inside = dist(st.loc, BZ.zone) <= BZ.zone.r;
      if (BZ.inZone === false && inside) bzAlert(b);
      BZ.inZone = inside;
    }
    BZ.raf = requestAnimationFrame(bzTick);
  }
  function bzAlert(b) {
    const title = `${b.number} has entered your zone`, body = "Time to walk out to catch it.";
    banner({ app: "ScholarHelm JA", title, body, urgent: true });
    try { if (navigator.vibrate) navigator.vibrate([30, 60, 30]); } catch (_) { /* no vibration */ }
    try { if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body, tag: "bz-" + b.id }); } catch (_) { /* notifications are optional */ }
  }
  // V12 (owner, 14 Dec): no GPS trackers on the buses yet, so no live bus. The tab is the map,
  // opened on your parish with your school and your bus's route; the live bus comes later.
  const BZ_MAP_ONLY = false;
  function bzMapOnlyHtml(b) {
    const sc = schoolById(b.schoolId), routes = bzList();
    return `<div class="map" id="bz-map"></div>
      <div class="bz-sheet v12-bz" id="bz-sheet" data-state="half" role="region" aria-label="Bus">
        <div class="bz-grab"><span aria-hidden="true"></span></div>
        <div class="bz-head"><span class="bz-ico" aria-hidden="true">${I.bus}</span><div class="bz-name"><b>${esc(sc.short || sc.name)}</b><span>${esc(routeParishLabel(b))}</span></div></div>
        ${routes.length > 1 ? `<div class="bz-kids">${routes.map((x) => `<button type="button" class="chip ${x.id === b.id ? "on" : ""}" data-bz-bus="${x.id}">${esc(x.number)}</button>`).join("")}</div>` : ""}
        <div class="bz-eta"><b>${esc(b.number)} · ${esc(b.name)}</b><span>Live bus tracking will appear here once your school's buses have GPS trackers. For now, the map shows your bus's route and the schools near you.</span></div>
      </div>`;
  }
  function bzMount() {
    // Owner, 25 December 2026: the demo must show everything, so the simulated bus and
    // "My zone" run in the demo again (clearly marked). The map-only view stays for reference.
    const real = BZ_MAP_ONLY ? bzBus() : null;
    if (real) {
      if (!BZ.el) { BZ.el = document.createElement("div"); BZ.el.className = "bz"; BZ.el.id = "bz"; BZ.el.hidden = true; document.body.insertBefore(BZ.el, $("#tabbar")); }
      if (BZ.map && BZ.busId === real.id && BZ.el.querySelector("#bz-map")) return;
      if (BZ.map) { BZ.map.destroy(); BZ.map = null; }
      BZ.busId = real.id; BZ.none = true; BZ.zone = null; BZ.placing = false;
      BZ.el.innerHTML = bzMapOnlyHtml(real);
      const h = $("#bz-map", BZ.el); h.classList.add("full", "bz-map", "bz-nozone");
      const ll = bzSchoolLL(schoolById(real.schoolId));
      BZ.map = makeMap(h, real, null, { ...ll, r: 1 }, () => {}, null);
      BZ.map.setBus(null); BZ.sheetOff = 0;
      requestAnimationFrame(() => BZ.map && v25Open(BZ.map, schoolById(real.schoolId), h, 0)); // V25: on the school, at street zoom
      return;
    }
    const b = bzBus() || bzNoBus(schoolById(bzSchoolId()));
    if (!BZ.el) { BZ.el = document.createElement("div"); BZ.el.className = "bz"; BZ.el.id = "bz"; BZ.el.hidden = true; document.body.insertBefore(BZ.el, $("#tabbar")); }
    if (BZ.map && BZ.busId === b.id && BZ.el.querySelector("#bz-map")) return;
    BZ.none = !!b.none;
    if (BZ.map) { BZ.map.destroy(); BZ.map = null; }
    if (BZ.busId !== b.id) { BZ.s0 = null; BZ.inZone = null; }
    BZ.follow = false; // V25: every map opens on the school; "Follow bus" is a tap away
    BZ.busId = b.id; BZ.zone = b.none ? null : bzLoad(); BZ.placing = false;
    bzRoute(b);
    BZ.el.innerHTML = bzHtml(b);
    { const fb = $("#bz-follow", BZ.el); if (fb) BZ.el.appendChild(fb); } // V21: outside the sheet, so the sheet can scroll
    if (b.none) {
      const host0 = $("#bz-map", BZ.el); host0.classList.add("full", "bz-map", "bz-nozone");
      const ll = bzSchoolLL(schoolById(b.schoolId));
      BZ.map = makeMap(host0, b, null, { ...ll, r: 1 }, () => {}, null);
      BZ.map.setBus(null); BZ.sheetOff = 0;
      requestAnimationFrame(() => BZ.map && v25Open(BZ.map, schoolById(b.schoolId), host0, 0)); // V25: on the school, at street zoom
      return;
    }
    const host = $("#bz-map", BZ.el); host.classList.add("full", "bz-map");
    const z = BZ.zone || { lat: BZ.pts[BZ.pts.length - 1].lat, lng: BZ.pts[BZ.pts.length - 1].lng, r: 1 };
    BZ.map = makeMap(host, b, null, { ...z, r: BZ.zone ? z.r : 1 }, (zn, done) => {
      if (!BZ.zone) return;
      BZ.zone = { lat: zn.lat, lng: zn.lng, r: Math.round(zn.r) }; const r = $("#bz-r"), rv = $("#bz-rv");
      if (r && document.activeElement !== r) r.value = BZ.zone.r; if (rv) rv.textContent = bzKm(BZ.zone.r);
      if (done) { bzSave(); BZ.inZone = null; }
    }, null);
    host.classList.toggle("bz-nozone", !BZ.zone);
    const hint = $(".place-hint", host); if (hint) hint.textContent = "Tap to place your zone";
    BZ.map.onTap = (spot) => {
      if (!BZ.placing) return;
      BZ.placing = false; BZ.map.setPlacing(false);
      const r = BZ.zone ? BZ.zone.r : 500;
      if (!BZ.zone) BZ.map.setZone({ lat: spot.lat, lng: spot.lng, r: 1 });
      BZ.zone = { lat: spot.lat, lng: spot.lng, r }; BZ.inZone = null; bzSave();
      host.classList.remove("bz-nozone");
      BZ.map.setZone({ lat: spot.lat, lng: spot.lng, r });
      bzZoneUi(); bzSheet("half");
    };
    host.addEventListener("pointerdown", (e) => { if (!e.target.closest(".mc, .zone-move, .zone-size")) bzFollow(false); });
    host.addEventListener("wheel", () => bzFollow(false), { passive: true });
    bzZoneUi(); bzSheetDrag();
    BZ.hold = performance.now() + 2800;
    requestAnimationFrame(() => {
      if (!BZ.map) return; const st = bzAt(performance.now()); BZ.map.setBus(st.loc);
      // V25 (Stage 4, 26 December 2026): the map opens centred on your school at street zoom, with its
      // name. Pinch out for the parish, then the island; "Follow bus" and "Show my route" are a tap away.
      v25Open(BZ.map, schoolById(b.schoolId), host, BZ.sheetOff || 0);
    });
  }
  function bzFollow(on) {
    BZ.follow = on; const f = $("#bz-follow"); if (!f) return;
    f.classList.toggle("on", on); f.setAttribute("aria-pressed", String(on));
    if (on && BZ.map && !BZ.none) { const st = bzAt(performance.now()); BZ.map.flyToLL(st.loc, Math.min(BZ.map.camW(), 6000), 700, BZ.sheetOff || 0); }
  }
  // The bottom sheet: a small peek or half the screen; drag it, or tap the handle.
  function bzSheet(state) {
    const sh = $("#bz-sheet"); if (!sh) return;
    BZ.sheet = state; sh.dataset.state = state; sh.style.transform = "";
    const t = $("#bz-toggle"); if (t) { t.setAttribute("aria-expanded", String(state === "half")); t.textContent = state === "half" ? "Show less" : "Show more"; }
    BZ.sheetOff = state === "half" ? sh.offsetHeight * 0.25 : 60;
    if (BZ.el) BZ.el.style.setProperty("--bz-vis", Math.round(state === "half" ? sh.offsetHeight : parseFloat(getComputedStyle(sh).getPropertyValue("--peek")) || 196) + "px");
  }
  function bzSheetDrag() {
    const sh = $("#bz-sheet"), grab = $("#bz-grab"); if (!sh || !grab) return;
    bzSheet(BZ.sheet);
    let y0 = null, base = 0, last = 0, lastT = 0, v = 0, onGrab = false;
    const peekY = () => Math.max(0, sh.offsetHeight - (parseFloat(getComputedStyle(sh).getPropertyValue("--peek")) || 200));
    const start = (e) => { if (e.button > 0 || e.target.closest("button:not(.vh-btn), input, label")) return; onGrab = !!e.target.closest(".bz-grab"); y0 = e.clientY; base = BZ.sheet === "half" ? 0 : peekY(); last = y0; lastT = performance.now(); v = 0; sh.classList.add("dragging"); try { sh.setPointerCapture(e.pointerId); } catch (_) { /* fine */ } };
    sh.addEventListener("pointerdown", (e) => { if (e.target.closest(".bz-grab, .bz-head, .bz-eta, .bz-upd")) start(e); });
    sh.addEventListener("pointermove", (e) => {
      if (y0 == null) return;
      const now = performance.now(); v = (e.clientY - last) / Math.max(1, now - lastT); last = e.clientY; lastT = now;
      let y = base + (e.clientY - y0); const pk = peekY();
      if (y < 0) y = y / 3; if (y > pk) y = pk + (y - pk) / 3;
      sh.style.transform = `translateY(${y.toFixed(1)}px)`;
    });
    const end = (e) => {
      if (y0 == null) return; const moved = Math.abs(e.clientY - y0); y0 = null; sh.classList.remove("dragging");
      if (moved < 6) { if (onGrab) bzSheet(BZ.sheet === "half" ? "peek" : "half"); else sh.style.transform = ""; return; }
      const pk = peekY(), y = new DOMMatrix(getComputedStyle(sh).transform).m42;
      bzSheet(v < -0.4 ? "half" : v > 0.4 ? "peek" : y < pk / 2 ? "half" : "peek");
    };
    sh.addEventListener("pointerup", end); sh.addEventListener("pointercancel", end);
  }
  function bzSync() {
    const on = bzActive();
    document.body.classList.toggle("bz-on", on);
    if (on) { const tb = $("#tabbar"), h = tb && !tb.hidden ? Math.round(window.innerHeight - tb.getBoundingClientRect().top) : 0; document.body.style.setProperty("--bz-tabh", Math.max(0, Math.min(140, h)) + "px"); }
    if (on) { bzMount(); BZ.el.hidden = false; if (!BZ.raf) BZ.raf = requestAnimationFrame(bzTick); if (BZ.map) requestAnimationFrame(() => BZ.map && BZ.map.recolor()); }
    else if (BZ.el) { BZ.el.hidden = true; cancelAnimationFrame(BZ.raf); BZ.raf = 0; if (!(S.role === "parent" || S.role === "student") || !signedIn(S.role)) { if (BZ.map) BZ.map.destroy(); BZ.map = null; BZ.el.innerHTML = ""; BZ.busId = null; } }
  }
  window.addEventListener("resize", () => { if (document.body.classList.contains("bz-on")) bzSync(); });
  const bzBusView0 = views.bus;
  views.bus = () => (S.role === "parent" || S.role === "student") && signedIn(S.role) && bzSchoolId()
    ? `<div class="bz-spacer" aria-hidden="true"></div><h1 class="vh">Bus</h1>`
    : bzBusView0();
  const bzRender0 = render;
  render = function () { bzRender0(); bzSync(); };
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("#bz [data-bz], #bz-follow, #bz-toggle, #bz [data-bz-bus]"); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    if (t.id === "bz-follow") return bzFollow(!BZ.follow);
    if (t.id === "bz-toggle") return bzSheet(BZ.sheet === "half" ? "peek" : "half");
    if (t.dataset.bzBus) { if (!bzList().some((x) => x.id === t.dataset.bzBus)) return; const k = bzMine().find((x) => x.busId === t.dataset.bzBus); if (k && S.role === "parent") focusKid(k); S.driverBus = t.dataset.bzBus; BZ.map && BZ.map.destroy(); BZ.map = null; return bzSync(); }
    const a = t.dataset.bz, host = $("#bz-map");
    if (a === "set" || a === "move") { BZ.placing = true; bzFollow(false); BZ.map.setPlacing(true); bzZoneUi(); bzSheet("peek"); if (!BZ.zone) BZ.map.flyToLL(bzAt(performance.now()).loc, 5000, 700, 60); }
    if (a === "cancel") { BZ.placing = false; BZ.map.setPlacing(false); bzZoneUi(); }
    if (a === "remove") { BZ.zone = null; BZ.inZone = null; bzSave(); host.classList.add("bz-nozone"); bzZoneUi(); }
    if (a === "notify") { try { Promise.resolve(Notification.requestPermission()).then(bzZoneUi, bzZoneUi); } catch (_) { bzZoneUi(); } }
  }, true);
  document.addEventListener("input", (e) => {
    if (e.target.id !== "bz-r" || !BZ.zone || !BZ.map) return;
    BZ.zone.r = Number(e.target.value); const rv = $("#bz-rv"); if (rv) rv.textContent = bzKm(BZ.zone.r);
    BZ.map.setZone({ r: BZ.zone.r }); BZ.inZone = null;
  });
  document.addEventListener("change", (e) => { if (e.target.id === "bz-r") bzSave(); });
