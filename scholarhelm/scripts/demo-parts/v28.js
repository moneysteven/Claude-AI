  // ======== V28: Checkpoint 4 of the owner's FINAL LOCKED DESIGN prompt (27 December 2026) ========
  // SCREEN 2, the Live Map, as in the real app (app/src/screens/bus/LiveMap.tsx):
  // - owner's decision "Own school's buses": every bus of the child's own school is on the map, the
  //   child's bus selected in emerald with soft ripple rings and its route as an emerald ribbon, the
  //   school's other buses as small grey markers with only the bus number. No other school's buses,
  //   no student names, and the stops of a route only for the families on it;
  // - a glass pill "Bus 9 · Live" with the child's parish, one cream glass bottom sheet with the
  //   dismissal time, the ride home, the route (school, then the child's stop) and one button
  //   "Notify me when Bus 9 leaves";
  // - My Bus Zone: a private pin with a slider (500 m, 1 km, 2 km, 3 km), drawn as a soft emerald
  //   circle; "Bus 9 just entered your zone. Time to head out.";
  // - Settings › "School Bus Tracking & Zone Alerts" (kept on this phone for this account);
  // - the Bus Driver role is removed (hardware GPS trackers replace drivers).
  // The buses here are DEMO buses that drive along real roads of the school's parish (lvBuildRoutes),
  // faster than a real bus. Reduce Motion: the buses still move, in steps, with no ripples or glides.
  // The preview keeps its own canvas map (the real app uses MapLibre with a tilted, gliding camera).

  // ---------- 1. The Bus Driver role is gone ----------
  delete ROLES.driver;
  try { delete ROLE_SHORT.driver; } catch (_) { /* no short label */ }
  if (S.role === "driver") { S.role = null; S.tab = "role"; }

  // ---------- 2. The school's DEMO buses (own school only; routes on real roads of its parish) ----------
  (function v28Buses() {
    const add = (id, tplId, number) => {
      if (bus(id)) return; const t = bus(tplId); if (!t) return;
      buses.push({ ...t, id, number, name: number, short: number, plate: "DEMO", description: "Demo bus", driver: "", driverPhone: "",
        route: t.route.map((p) => [p[0], p[1]]), stops: (t.stops || []).map((s) => ({ ...s })), water: [], parks: [], v28demo: true });
    };
    add("bus3", "bus1", "Bus 4");
    add("wbus6", "wbus5", "Bus 4"); add("wbus7", "wbus5", "Bus 7"); add("wbus8", "wbus5", "Bus 12");
    try { lvApply.sig = null; lvApply(); } catch (_) { /* no school picked yet */ }
  })();

  // A short confirmation at the top of the screen (role="status", read out by VoiceOver).
  function v28Toast(msg) {
    let el = document.getElementById("v28-toast");
    if (!el) { el = document.createElement("div"); el.id = "v28-toast"; el.className = "v28-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = msg; el.classList.add("on"); clearTimeout(v28Toast.t); v28Toast.t = setTimeout(() => el.classList.remove("on"), 2600);
  }

  // ---------- 3. Settings: "School Bus Tracking & Zone Alerts" (per account, on this phone) ----------
  const v28Acct = () => (S.role === "student" ? S.stu && S.stu.signedIn : S.auth && S.auth[S.role]) || "";
  const v28Key = (what) => `sc-v28-${what}:${S.role}:${v28Acct()}`;
  const v28On = () => { try { return localStorage.getItem(v28Key("bus")) !== "off"; } catch (_) { return true; } };
  function v28SetOn(on) {
    try { if (on) localStorage.removeItem(v28Key("bus")); else localStorage.setItem(v28Key("bus"), "off"); } catch (_) { /* storage is optional */ }
    S.v27busHome = on;
    if (BZ.map) { BZ.map.destroy(); BZ.map = null; } BZ.busId = null;
  }
  const v28Family = () => (S.role === "parent" || S.role === "student") && signedIn(S.role);
  const v28Settings0 = views.settings;
  views.settings = function () {
    const h = v28Settings0.apply(this, arguments);
    if (!v28Family() || h.includes('id="v28-bus-switch"')) return h;
    const card = `<section class="group v28-set"><div class="group-head"><span class="group-title">School bus</span></div><div class="card list">
      <label class="row"><span class="lbl"><span class="main"><span class="title">School Bus Tracking &amp; Zone Alerts</span><span class="detail">Shows your school's buses on the Map and on Home, and sends bus and zone alerts.</span></span></span><input type="checkbox" class="switch" role="switch" id="v28-bus-switch" ${v28On() ? "checked" : ""} aria-label="School Bus Tracking &amp; Zone Alerts"></label>
    </div></section>`;
    const at = h.lastIndexOf('<div class="tab-space">');
    return at < 0 ? h + card : h.slice(0, at) + card + h.slice(at);
  };
  document.addEventListener("change", (e) => {
    if (!e.target || e.target.id !== "v28-bus-switch") return;
    v28SetOn(!!e.target.checked); try { v26Tap(); } catch (_) { /* no haptics */ }
    v28Toast(e.target.checked ? "Bus tracking and zone alerts on" : "Bus tracking and zone alerts off");
  });

  // ---------- 4. The Live Map ----------
  const V28 = { sim: new Map(), els: new Map(), stopEl: null, last: 0, step: 0, notify: null, prevNear: new Map(), pulse: 0 };
  const V28_RADII = [500, 1000, 2000, 3000];
  const V28_SPEED = 40; // DEMO metres per second (faster than a real bus, so the demo moves)
  const V28_REAL = 25000 / 3600; // ride times use 25 km/h, a town speed
  const V28_NEAR = 150; // "at school": within 150 m of the school pin (as the real app)
  const v28R = (m) => (m < 1000 ? `${m} m` : `${m / 1000} km`);
  const v28Clock = (m) => { const h = Math.floor(m / 60) % 24, mm = Math.round(m % 60); return `${h % 12 || 12}:${String(mm).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  const v28Kid = () => { const m = bzMine(); return (S.role === "parent" ? m.find((k) => k.id === S.curKid) : null) || m[0] || null; };
  const v28Own = (b) => bzMine().some((k) => k.busId === b.id);
  const v28School = (b) => schoolById(b.schoolId);
  const v28SchoolLL = (b) => bzSchoolLL(v28School(b));
  // The usual dismissal: the end of the last lesson in the timetable (real data where the school has one).
  function v28Dismissal() {
    const k = v28Kid(); if (!k) return null;
    try { const day = v27Today(), slots = v27Slots(k, day.school ? day.wd : 1); return slots.length ? slots[slots.length - 1].end : null; } catch (_) { return null; }
  }
  // Each bus's own line: in along its route to the school, a wait, out again, a wait (DEMO).
  function v28Sim(b) {
    let s = V28.sim.get(b.id);
    if (s && s.route === b.route) return s;
    const pts = routePoints(b.route, 25), cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    const len = cum[cum.length - 1] || 1, wait = 10, legT = len / V28_SPEED, cyc = 2 * legT + 2 * wait;
    const own = v28Own(b), seed = [...b.id].reduce((a, c) => a + c.charCodeAt(0), 0);
    const phase = own ? legT * 0.86 : ((seed * 37) % 100) / 100 * cyc; // the child's bus is close to school
    s = { route: b.route, pts, cum, len, legT, wait, cyc, t0: performance.now() / 1000 - phase };
    V28.sim.set(b.id, s); return s;
  }
  function v28At(b, now) {
    const s = v28Sim(b), t = ((now / 1000 - s.t0) % s.cyc + s.cyc) % s.cyc;
    let d, out = false;
    if (t < s.legT) d = t * V28_SPEED;
    else if (t < s.legT + s.wait) d = s.len;
    else if (t < 2 * s.legT + s.wait) { d = s.len - (t - s.legT - s.wait) * V28_SPEED; out = true; }
    else { d = 0; out = true; }
    d = Math.max(0, Math.min(s.len, d));
    let lo = 0, hi = s.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s.cum[m] <= d) lo = m; else hi = m; }
    const a = s.pts[lo], c = s.pts[hi] || a, seg = s.cum[hi] - s.cum[lo] || 1, k = Math.max(0, Math.min(1, (d - s.cum[lo]) / seg));
    const loc = { lat: a.lat + (c.lat - a.lat) * k, lng: a.lng + (c.lng - a.lng) * k };
    const p = out ? s.pts[Math.max(0, lo - 2)] : s.pts[Math.min(s.pts.length - 1, hi + 2)];
    const head = (Math.atan2((p.lng - loc.lng) * Math.cos((loc.lat * Math.PI) / 180), p.lat - loc.lat) * 180) / Math.PI;
    return { loc, head, d, out, len: s.len };
  }
  function v28Stop(b) {
    if (!v28Own(b)) return null; // stops only for the families on the route
    const k = bzMine().find((x) => x.busId === b.id && x.id === (S.curKid || x.id)) || bzMine().find((x) => x.busId === b.id);
    return k && (b.stops || []).find((s) => s.id === k.stopId) || null;
  }
  // Metres from the school back along the route to a stop (the ride home).
  function v28RideM(b, stop) {
    const s = v28Sim(b); let best = 0, bd = Infinity;
    s.pts.forEach((p, i) => { const d = dist(p, stop); if (d < bd) { bd = d; best = i; } });
    return s.len - s.cum[best];
  }
  const V28_BUS_I = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M8 20v-3M16 20v-3"/></svg>';
  const V28_BELL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';
  const V28_PIN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/></svg>';
  const v28NotifyKey = (b) => `${v28Key("notify")}:${b.id}`;
  const v28Notifying = (b) => { try { return localStorage.getItem(v28NotifyKey(b)) === "1"; } catch (_) { return false; } };

  const v28BzHtml0 = bzHtml;
  bzHtml = function (b) {
    const sc = v28School(b); if (!sc) return v28BzHtml0(b);
    const parish = parishName(sc.parish), list = S.role === "parent" ? v25Schools() : [];
    const top = `<div class="v28-top"><div class="v28-pill"><span class="v28-dot${b.none || !v28On() ? " off" : ""}" aria-hidden="true"></span><b id="v28-pill-t">${esc(b.none || !v28On() ? sc.short || sc.name : b.number)}</b><span class="v28-tag" data-v28-parish="">${esc(parish)}</span></div></div>`;
    const sw = v25Switch(list, sc, "data-v25-bz-school"), credit = `<p class="v28-credit">${V25_MAP_CREDIT}<br>${V25_CREDIT}</p>`;
    if (b.none || !v28On()) {
      const msg = !v28On() ? `<b>School Bus Tracking is off</b><span>Turn on "School Bus Tracking &amp; Zone Alerts" in Settings to see your school's buses and get bus and zone alerts.</span>`
        : `<b>No bus tracking yet</b><span>${esc(sc.name)} has not added its buses yet. When it does, you'll see them here, live.</span>`;
      return `<div class="map" id="bz-map"></div>${top}<div class="bz-sheet v28-sheet" id="bz-sheet" data-state="half" role="region" aria-label="Bus details"><div class="bz-grab" id="bz-grab"><span aria-hidden="true"></span></div>
        <div class="v28-off">${msg}</div>${sw}${v25Status(sc)}${credit}</div>`;
    }
    const own = v28Own(b), stop = v28Stop(b), dis = v28Dismissal(), ride = stop ? Math.max(1, Math.round(v28RideM(b, stop) / V28_REAL / 60)) : null;
    const big = dis != null ? v28Clock(dis) : "Time not set";
    const sub = dis == null ? "The school has not added its dismissal time yet" : ride ? `School dismissal · ${ride} min ride home` : "School dismissal";
    const tl = stop ? `<ol class="v28-tl"><li><i class="v28-tl-s" aria-hidden="true"></i><b>${esc(sc.short || sc.name)}</b><span>${dis != null ? v28Clock(dis) : ""}</span></li>
        <li><i class="v28-tl-d" aria-hidden="true"></i><b>${esc(stop.name)}</b><span id="v28-eta">${dis != null && ride ? `planned ${v28Clock(dis + ride)}` : ""}</span></li></ol>`
      : `<p class="v28-cap">${own ? "Your stop is not set yet. Ask the school office to add it." : "Stops are shown only to the families on this route."}</p>`;
    const notifying = v28Notifying(b);
    const others = bzList().filter((x) => x.id !== b.id);
    return `<div class="map" id="bz-map"></div>${top}
      <button type="button" class="v28-ctl" id="bz-follow" aria-pressed="${BZ.follow}" aria-label="Follow the bus">${I.locate}</button>
      <button type="button" class="v28-ctl v28-ctl2" data-v28-zone="open" aria-label="My Bus Zone">${V28_PIN}</button>
      <div class="bz-sheet v28-sheet" id="bz-sheet" data-state="${BZ.sheet}" role="region" aria-label="${esc(b.number)} details" data-v28-bus="${esc(b.number)}">
        <div class="bz-grab" id="bz-grab"><span aria-hidden="true"></span><button type="button" class="vh-btn" id="bz-toggle" aria-expanded="${BZ.sheet === "half"}">Show more</button></div>
        <div id="v28-zone"></div>
        <div class="bz-head v28-head"><p class="v28-big">${big}</p><p class="v28-sub">${esc(sub)}</p></div>
        ${tl}
        ${own ? `<button type="button" class="v28-cta${notifying ? " on" : ""}" data-v28-notify="${esc(b.id)}">${V28_BELL}<span>${notifying ? `We will tell you when ${esc(b.number)} leaves` : `Notify me when ${esc(b.number)} leaves`}</span></button>` : ""}
        <p class="v28-live" id="v28-live" aria-live="polite"></p>
        <span class="v28-demo">Demo bus: not a real bus</span>
        ${others.length ? `<div class="v28-others" role="group" aria-label="Other buses of ${esc(sc.short || sc.name)}">${others.map((x) => `<button type="button" class="chip" data-bz-bus="${esc(x.id)}">${esc(x.number)}</button>`).join("")}</div>` : ""}
        ${sw}${v25Status(sc)}
        <p class="v28-cap">Only ${esc(sc.short || sc.name)}'s own buses are shown. Ride times use 25 km/h; the demo buses move faster. Your zone is kept on this phone only.</p>
        ${credit}
      </div>`;
  };
  // My Bus Zone: the slider (500 m, 1 km, 2 km, 3 km) and the private pin.
  bzZoneUi = function () {
    const el = $("#v28-zone"); if (!el) return;
    if (BZ.placing) { el.innerHTML = `<section class="v28-zone" data-testid="v28-zone"><h3>My Bus Zone</h3><p class="v28-cap">Tap the map at your lane, scheme or road. Only you can see this pin.</p><button type="button" class="v28-btn" data-v28-zone="cancel">Cancel</button></section>`; return; }
    if (!BZ.zone) { el.innerHTML = ""; return; }
    const i = Math.max(0, V28_RADII.indexOf(V28_RADII.reduce((a, r) => (Math.abs(r - BZ.zone.r) < Math.abs(a - BZ.zone.r) ? r : a), V28_RADII[0])));
    el.innerHTML = `<section class="v28-zone" data-testid="v28-zone"><h3>My Bus Zone</h3>
      <label class="v28-range"><span>Alert me when the bus is within <b id="v28-rv">${v28R(V28_RADII[i])}</b></span><input type="range" min="0" max="3" step="1" value="${i}" id="v28-r" aria-label="Alert distance" aria-valuetext="${v28R(V28_RADII[i])}"></label>
      <div class="v28-ticks" aria-hidden="true">${V28_RADII.map((r) => `<span>${v28R(r)}</span>`).join("")}</div>
      <div class="v28-row"><button type="button" class="v28-btn" data-v28-zone="move">Move pin</button><button type="button" class="v28-btn" data-v28-zone="remove">Remove zone</button></div>
      <p class="v28-cap">Only you can see this pin.</p></section>`;
  };
  bzAlert = function (b) {
    if (!v28On()) return;
    const title = `${b.number} just entered your zone. Time to head out.`;
    banner({ app: "ScholarHelm JA", title, body: "", urgent: true });
    try { v26Tap(); if (navigator.vibrate) navigator.vibrate([30, 60, 30]); } catch (_) { /* no vibration */ }
    try { if ("Notification" in window && Notification.permission === "granted") new Notification(title, { tag: "bz-" + b.id }); } catch (_) { /* optional */ }
    V28.pulse = performance.now();
  };
  // After the map is made: the other buses (grey, number only), the child's stop, the ripples.
  const v28Mount0 = bzMount;
  bzMount = function () {
    const had = BZ.map;
    v28Mount0();
    if (!BZ.map || BZ.map === had) return;
    const host = $("#bz-map", BZ.el), ov = BZ.map.ovEl && BZ.map.ovEl(); if (!host || !ov) return;
    host.classList.add("v28-map");
    V28.els.clear(); V28.stopEl = null;
    // Tracking off: the map shows the school only (no bus, no route).
    if (!v28On()) {
      const sc = schoolById(bzSchoolId()), nb = sc && bzNoBus(sc);
      if (nb) { BZ.map.destroy(); host.innerHTML = ""; host.classList.add("bz-nozone"); BZ.map = makeMap(host, nb, null, { lat: nb.route[1][0], lng: nb.route[1][1], r: 1 }, () => {}, null); requestAnimationFrame(() => BZ.map && v25Open(BZ.map, sc, host, 0)); }
      BZ.map.setBus(null); return;
    }
    const b = bus(BZ.busId); if (!b || b.none) { BZ.map.setBus(null); return; }
    const mk = host.querySelector(".busmk"); if (mk && !mk.querySelector(".v28-rip")) { mk.insertAdjacentHTML("afterbegin", '<i class="v28-rip" aria-hidden="true"></i><i class="v28-rip v28-rip2" aria-hidden="true"></i>'); mk.setAttribute("role", "img"); mk.setAttribute("aria-label", `${b.number}, selected`); }
    for (const x of bzList()) {
      if (x.id === b.id) continue;
      const el = document.createElement("button"); el.type = "button"; el.className = "v28-bus"; el.dataset.bzBus = x.id;
      el.setAttribute("aria-label", `${x.number}. Tap to select`); el.innerHTML = `<i>${V28_BUS_I}</i><span>${esc(x.number)}</span>`;
      el.addEventListener("pointerdown", (e) => e.stopPropagation()); // a tap selects; it never drags the map
      ov.appendChild(el); V28.els.set(x.id, el);
    }
    const stop = v28Stop(b);
    if (stop) { const el = document.createElement("span"); el.className = "v28-stop"; el.innerHTML = `<i aria-hidden="true"></i><b>${esc(stop.name)}</b>`; ov.appendChild(el); V28.stopEl = { el, stop }; }
    BZ.map.onCommit = () => v28Place(performance.now(), true);
    host.addEventListener("click", (e) => { if (!BZ.placing && !e.target.closest(".v28-bus, .busmk, .mc, .zone-move, .zone-size")) bzSheet("peek"); });
    const bel = $("#v28-pill-t"); if (bel) bel.textContent = `${b.number} · Live`;
    bzZoneUi();
    // Frame the school and the selected bus together, at street level (a glide; Reduce Motion: a jump).
    setTimeout(() => {
      const m = BZ.map; if (!m || m.touched || BZ.busId !== b.id) return;
      const st = v28At(b, performance.now()), sc = v28SchoolLL(b), w = Math.max(1100, dist(st.loc, sc) * 2.6);
      m.flyToLL({ lat: (st.loc.lat + sc.lat) / 2, lng: (st.loc.lng + sc.lng) / 2 }, w, reduced ? 1 : 900, BZ.sheetOff || 0);
    }, 450);
  };
  function v28Place(now, force) {
    if (!BZ.map || !BZ.map.place) return;
    // Reduce Motion: the buses still move, in steps of a second and a half, with no gliding.
    if (reduced && !force) { if (now - V28.step < 1500) return; V28.step = now; }
    for (const [id, el] of V28.els) { const x = bus(id); if (x) BZ.map.place(el, v28At(x, now).loc); }
    if (V28.stopEl) BZ.map.place(V28.stopEl.el, V28.stopEl.stop);
    const b = bus(BZ.busId); if (b && !b.none) { const st = v28At(b, now); BZ.map.setBus(st.loc); const mk = BZ.el && BZ.el.querySelector(".busmk"); if (mk) mk.style.setProperty("--head", st.head.toFixed(1) + "deg"); }
  }
  // The live loop: positions, the live line, "Notify me", the zone (replaces the old one-bus loop).
  bzTick = function () {
    BZ.raf = 0;
    if (!BZ.map || !bzActive() || !BZ.el || BZ.el.hidden) return;
    const now = performance.now(), b = bus(BZ.busId);
    if (b && !b.none && v28On()) {
      v28Place(now);
      const st = v28At(b, now), schoolLL = v28SchoolLL(b), fromSchool = dist(st.loc, schoolLL);
      if (BZ.follow && !BZ.placing && now > (BZ.hold || 0)) BZ.map.nudgeTo(st.loc, 0.08, BZ.sheetOff || 0);
      if (now - V28.last > 500) {
        V28.last = now;
        const live = $("#v28-live"), sc = v28School(b);
        const txt = fromSchool <= V28_NEAR ? `At ${sc.short || sc.name}` : `Live · ${fmtDist(fromSchool)} from school${st.out ? "" : " · on the way in"}`;
        if (live && live.textContent !== txt) live.textContent = txt;
        const eta = $("#v28-eta"), stop = v28Stop(b);
        if (eta && stop && st.out && fromSchool > V28_NEAR) {
          const stopD = st.len - v28RideM(b, stop); // the stop's place along the line (0 is the far end)
          const t2 = st.d > stopD ? `about ${Math.max(1, Math.round((st.d - stopD) / V28_REAL / 60))} min away` : "Bus has passed this stop";
          if (eta.textContent !== t2) eta.textContent = t2;
        }
      }
      // "Notify me": the bus leaves the school (was within 150 m, now further).
      for (const x of bzList()) {
        const s2 = v28At(x, now), near = dist(s2.loc, v28SchoolLL(x)) <= V28_NEAR, was = V28.prevNear.get(x.id);
        if (was === true && !near && v28Notifying(x)) {
          try { localStorage.removeItem(v28NotifyKey(x)); } catch (_) { /* optional */ }
          const sc = v28School(x), title = `${x.number} has left ${sc.name}`, body = `It left at ${v28Clock(jmMins())}.`;
          banner({ app: "ScholarHelm JA", title, body, urgent: true });
          try { v26Tap(); } catch (_) { /* no haptics */ }
          try { if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body, tag: "v28-left-" + x.id }); } catch (_) { /* optional */ }
          const cta = $(`[data-v28-notify="${x.id}"]`); if (cta) { cta.classList.remove("on"); cta.querySelector("span").textContent = `Notify me when ${x.number} leaves`; }
        }
        V28.prevNear.set(x.id, near);
      }
      // The zone: the selected bus enters the circle.
      if (BZ.zone) {
        const inside = dist(st.loc, BZ.zone) <= BZ.zone.r;
        if (BZ.inZone === false && inside) bzAlert(b);
        BZ.inZone = inside;
      }
      const host = $("#bz-map"); if (host) host.classList.toggle("v28-pulse", now - V28.pulse < 2400 && !reduced);
    }
    BZ.raf = requestAnimationFrame(bzTick);
  };
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("#bz [data-v28-notify], #bz [data-v28-zone], #bz .busmk"); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    try { v26Tap(); } catch (_) { /* no haptics */ }
    if (t.classList.contains("busmk")) return bzSheet("half");
    if (t.dataset.v28Notify) {
      const b = bus(t.dataset.v28Notify); if (!b || !v28Own(b)) return;
      const on = !v28Notifying(b);
      try { if (on) localStorage.setItem(v28NotifyKey(b), "1"); else localStorage.removeItem(v28NotifyKey(b)); } catch (_) { /* optional */ }
      try { if (on && "Notification" in window && Notification.permission === "default") Notification.requestPermission(); } catch (_) { /* asked only on this tap */ }
      t.classList.toggle("on", on); t.querySelector("span").textContent = on ? `We will tell you when ${b.number} leaves` : `Notify me when ${b.number} leaves`;
      v28Toast(on ? `We will tell you when ${b.number} leaves` : "Alert cancelled");
      return;
    }
    const a = t.dataset.v28Zone;
    if (a === "open" || a === "move") {
      if (!BZ.map) return;
      if (BZ.zone && a === "open") { bzSheet("peek"); bzZoneUi(); return; }
      BZ.placing = true; bzFollow(false); BZ.map.setPlacing(true); bzZoneUi(); bzSheet("peek");
      try { BZ.map.flyToLL(v28SchoolLL(bus(BZ.busId)), 6000, reduced ? 1 : 700, 60); } catch (_) { /* fine */ }
    }
    if (a === "cancel") { BZ.placing = false; BZ.map.setPlacing(false); bzZoneUi(); }
    if (a === "remove") { BZ.zone = null; BZ.inZone = null; bzSave(); const h = $("#bz-map"); if (h) h.classList.add("bz-nozone"); bzZoneUi(); v28Toast("Zone removed"); }
  }, true);
  document.addEventListener("input", (e) => {
    if (e.target.id !== "v28-r" || !BZ.zone || !BZ.map) return;
    const r = V28_RADII[Number(e.target.value)] || 1000; BZ.zone.r = r; BZ.inZone = null;
    const rv = $("#v28-rv"); if (rv) rv.textContent = v28R(r); e.target.setAttribute("aria-valuetext", v28R(r));
    BZ.map.setZone({ r }); bzSave(); try { v26Tap(); } catch (_) { /* no haptics */ }
  });
  // Home: the bus row follows the account's setting.
  const v28Render0 = render;
  render = function () { if (v28Family()) S.v27busHome = v28On(); return v28Render0.apply(this, arguments); };
