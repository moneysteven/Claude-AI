  // ======== V32: Bus settings, buses, GPS trackers and routes (owner, 28 December 2026) ========
  // As in the real app (app/src/screens/bus/admin/): the school admin's Buses list with each bus's
  // tracker status (Live, Last seen, Tracker added, no report yet, No tracker, Locked), add, edit
  // and retire a bus; Add tracker shows the tracker ID and secret once; Replace secret, Remove
  // tracker (with a confirmation sheet) and Unlock; a route editor with stops placed on the map
  // (tap the map or Pin here), a road line drawn by tapping, and times; and Bus settings: the
  // school's bus tracking switch and how long a bus shows as Live. Simulated in the browser with
  // the preview's invented buses (no secret leaves this page; the real app keeps only a hash).
  // No child's name appears on any of these screens.
  const V32 = { on: true, live: 3, trk: {}, retired: {}, cur: null, draft: null, mode: "stops", map: null, note: null, sig: "" };
  const V32_ADDR = "https://<your project>.supabase.co/functions/v1/bus-tracker";
  const v32Esc = (s) => esc(String(s == null ? "" : s));
  const v32Hex = (n) => { const a = new Uint8Array(n); try { crypto.getRandomValues(a); } catch (_) { for (let i = 0; i < n; i++) a[i] = (Math.random() * 256) | 0; } return [...a].map((x) => x.toString(16).padStart(2, "0")).join(""); };
  const v32Uuid = () => { const h = v32Hex(16); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };
  const v32School = () => admSchool();
  const v32Buses = () => buses.filter((b) => b.schoolId === v32School().id);
  const v32Name = (b) => b.number || b.short || b.name;
  const v32Route = (b) => b.v32name || b.short || b.name;
  // The preview's own buses each come with a DEMO tracker, as in the demo school of the real app.
  function v32Seed() {
    v32Buses().forEach((b) => { if (!(b.id in V32.trk)) V32.trk[b.id] = { id: v32Uuid(), label: "DEMO tracker (moved by the demo feeder)", added: "27 December 2026", last: b.v32new ? 0 : Date.now(), locked: false }; });
  }
  function v32Status(b) {
    if (V32.retired[b.id]) return ["Retired", "off"];
    const t = V32.trk[b.id];
    if (!t) return ["No tracker", "off"];
    if (t.locked) return ["Locked", "bad"];
    if (!V32.on) return ["Tracking off", "off"];
    if (!t.last) return ["Tracker added, no report yet", "off"];
    const m = Math.floor((Date.now() - t.last) / 60000);
    return m < V32.live ? ["Live", "live"] : [`Last seen ${m} min ago`, "warn"];
  }
  const v32Pill = (b) => { const [t, k] = v32Status(b); return `<span class="v32-pill ${k}" data-bus-status=""><i aria-hidden="true"></i>${v32Esc(t)}</span>`; };
  // Rows that open these screens (v22's own row, with its own tap name so v22's handler leaves it alone).
  const v32Row = (tab, ic, label, detail, color) => v22Row("v22:" + tab, ic, label, detail, color).replace('data-v22="', 'data-v32-nav="');
  const v32Back = (to, label) => `<div class="thread-head"><button class="back" data-v32-go="${to}">${I.chev}${label}</button></div>`;
  const v32Note = () => { const n = V32.note; V32.note = null; return n ? `<p class="v32-note ${n.ok ? "ok" : "bad"}" role="status">${v32Esc(n.text)}</p>` : ""; };
  function v32Setup(b) {
    return `<div class="v32-setup" data-setup-card=""><b>Set up the tracker</b>
      <dl><dt>Web address</dt><dd data-tracker-address="">${v32Esc(V32_ADDR)}</dd><dt>Send: HTTPS POST, JSON or form</dt><dd>Content-Type: application/json</dd>
      <dt>Header</dt><dd>Authorization: Tracker &lt;secret&gt;</dd><dt>Fields</dt><dd>tracker_id, lat, lng, heading (degrees), speed (km/h), and if it can: recorded_at (time), accuracy (metres)</dd></dl>
      <p class="footnote">Every 5 to 15 seconds while the bus moves. Not faster than once every 3 seconds.</p>
      <p class="footnote">A bus_id may be sent, but it is never used to choose the bus: this tracker always moves ${v32Esc(v32Name(b))}.</p></div>`;
  }

  // ---------- Buses ----------
  views.v32buses = () => {
    v32Seed();
    const list = v32Buses(), live = list.filter((b) => !V32.retired[b.id]), gone = list.filter((b) => V32.retired[b.id]);
    return v32Back("v22more", "More") + v22Title("Buses", "Each bus, its GPS tracker and its routes. Families see only their own school's buses.") + v32Note()
      + `<button type="button" class="btn filled v32-press" data-v32-addbus="1">Add bus</button>`
      + `<section class="group" data-bus-admin=""><div class="card list">${live.map((b) => `<button type="button" class="row tap v32-row v32-press" data-v32-bus="${b.id}" data-bus-row="${v32Esc(v32Name(b))}">
          <span class="lbl"><span class="ico" style="background:var(--tint)">${I.bus}</span><span class="main"><span class="title">${v32Esc(v32Name(b))}</span><span class="detail">${v32Esc(v32Route(b))}</span>${v32Pill(b)}</span></span>${I.chev}</button>`).join("") || `<div class="empty">No buses yet. Add the first bus.</div>`}</div></section>`
      + (gone.length ? `<section class="group"><div class="group-head"><span class="group-title">Retired</span></div><div class="card list">${gone.map((b) => `<div class="row" data-retired-bus="${v32Esc(v32Name(b))}"><span class="main"><span class="title">${v32Esc(v32Name(b))}</span><span class="detail">Retired. Its history is kept.</span></span></div>`).join("")}</div></section>` : "")
      + v22Group("", [v32Row("v32busset", I.office, "Bus settings", "Bus tracking and when a bus shows as Live", "var(--green)")]) + `<div class="tab-space"></div>`;
  };
  views.v32bus = () => {
    const b = bus(V32.cur); if (!b) return views.v32buses();
    const t = V32.trk[b.id];
    const tracker = t ? `<div class="card pad v32-trk" data-tracker=""><b>${v32Esc(t.label)}</b><span class="detail">Added ${v32Esc(t.added)}</span><span class="detail">${t.last ? "Reporting" : "No report yet"}</span>
        ${t.locked ? `<p class="v32-warn">Locked after 10 wrong secrets in 15 minutes. Check the secret on the tracker, then unlock it.</p><button type="button" class="btn tinted small v32-press" data-v32-unlock="1" data-unlock-tracker="">Unlock</button>` : ""}
        <div class="v32-acts"><button type="button" class="btn gray small v32-press" data-v32-replace="1" data-replace-secret="">Replace secret</button><button type="button" class="btn plain small v32-press" data-v32-remove="1" data-remove-tracker="">Remove tracker</button></div>${v32Setup(b)}</div>`
      : `<div class="card pad v32-trk" data-tracker-none=""><p>No GPS tracker on this bus yet, so it can't show on the Map.</p><button type="button" class="btn filled small v32-press" data-v32-addtrk="1" data-add-tracker="">Add tracker</button></div>`;
    return v32Back("v32buses", "Buses") + `<div class="largetitle" data-bus-detail="${v32Esc(v32Name(b))}"><h1>${v32Esc(v32Name(b))}</h1><p>${v32Esc([b.plate, b.capacity ? b.capacity + " seats" : ""].filter(Boolean).join(" · "))}</p></div>`
      + `<div class="v32-status">${v32Pill(b)}</div>` + v32Note()
      + `<section class="group"><div class="group-head"><span class="group-title">GPS tracker</span></div>${tracker}</section>`
      + `<section class="group"><div class="group-head"><span class="group-title">Routes</span></div><div class="card list"><button type="button" class="row tap v32-press" data-v32-route="${b.id}"><span class="lbl"><span class="ico" style="background:var(--indigo)">${I.clock}</span><span class="main"><span class="title">${v32Esc(v32Route(b))}</span><span class="detail">${v32Esc(b.v32dir === "to" ? "To school" : "Home from school")} · ${b.stops.length} stops · ${b.route.length > 1 ? "Road line drawn" : "No road line"}</span></span></span>${I.chev}</button></div></section>`
      + `<section class="group"><div class="group-head"><span class="group-title">Bus details</span></div><div class="card pad v32-acts"><button type="button" class="btn gray small v32-press" data-v32-editbus="1">Bus details</button><button type="button" class="btn plain small v32-press" data-v32-retire="1" data-retire-bus="">Retire this bus</button></div></section><div class="tab-space"></div>`;
  };

  // ---------- Route editor (stops on the map, a road line, times) ----------
  function v32Draft(b) {
    return { busId: b.id, name: v32Route(b), dir: b.v32dir || "from", departs: b.v32dep || "15:15", arrives: b.v32arr || "16:15",
      stops: b.stops.map((s) => ({ ...s })), path: b.route.map((p) => [p[0], p[1]]) };
  }
  const v32Used = (b, s) => everyone().some((k) => k.busId === b.id && k.stopId === s.id);
  views.v32route = () => {
    const b = bus(V32.cur); if (!b) return views.v32buses();
    const d = V32.draft || (V32.draft = v32Draft(b)), rules = routeRules({ ...b, stops: d.stops, route: d.path });
    const bad = rules.find((r) => !r[0]);
    return v32Back("v32bus", v32Name(b)) + v22Title("Edit route", `For ${v32Esc(v32Name(b))}`) + v32Note()
      + `<div class="card pad v32-form" data-route-editor=""><label class="frow"><span>Route name</span><input class="ios" data-v32-f="name" value="${v32Esc(d.name)}" maxlength="80"></label>
        <p class="v32-lab">Direction</p><div class="chips">${[["to", "To school"], ["from", "Home from school"]].map(([k, l]) => `<button type="button" class="chip v32-press${d.dir === k ? " on" : ""}" aria-pressed="${d.dir === k}" data-v32-dir="${k}">${l}</button>`).join("")}</div>
        <div class="v32-two"><label class="frow"><span>Departs</span><input class="ios" type="time" data-v32-f="departs" value="${d.departs}"></label><label class="frow"><span>Arrives</span><input class="ios" type="time" data-v32-f="arrives" value="${d.arrives}"></label></div>
        <p class="footnote">The first and last time of the run. Families see the departure time on the Map.</p></div>`
      + `<section class="group"><div class="group-head"><span class="group-title">Stops and road line</span></div><div class="card pad">
        <div class="chips">${[["stops", "Add stops"], ["path", "Draw road"], ["look", "Look"]].map(([k, l]) => `<button type="button" class="chip v32-press${V32.mode === k ? " on" : ""}" aria-pressed="${V32.mode === k}" data-v32-mode="${k}">${l}</button>`).join("")}</div>
        <p class="footnote">${V32.mode === "stops" ? "Tap the map where the bus stops, in order. Or move the map and tap Pin here." : V32.mode === "path" ? "Tap along the roads the bus takes, in order. The school end is joined to the school pin when you save." : "Move and zoom the map. Taps do nothing."}</p>
        <div class="v32-map" id="v32-map" data-pick-map="" role="region" aria-label="Map for placing stops and drawing the road line"></div>
        <div class="v32-acts">${V32.mode === "stops" ? `<button type="button" class="btn gray small v32-press" data-v32-pin="1">Pin here</button>` : V32.mode === "path" ? `<button type="button" class="btn gray small v32-press" data-v32-undo="1">Undo</button><button type="button" class="btn plain small v32-press" data-v32-clear="1">Clear road line</button>` : ""}</div>
        <p class="footnote" data-path-count="${d.path.length}">Road line: ${d.path.length} points</p></div></section>`
      + `<section class="group"><div class="group-head"><span class="group-title">Stops in order</span></div><div class="card list">${d.stops.map((s, i) => `<div class="row v32-stop" data-stop-row="">
          <span class="v32-num" aria-hidden="true">${i + 1}</span><span class="main"><label class="frow"><span>Stop ${i + 1} name</span><input class="ios" data-v32-stop="${i}" value="${v32Esc(s.name)}" maxlength="80"></label>
          <span class="v32-acts"><button type="button" class="btn gray small" data-v32-up="${i}" ${i ? "" : "disabled"} aria-label="Move stop ${i + 1} up">Up</button><button type="button" class="btn gray small" data-v32-down="${i}" ${i < d.stops.length - 1 ? "" : "disabled"} aria-label="Move stop ${i + 1} down">Down</button>
          <button type="button" class="btn plain small" data-v32-rm="${i}" ${v32Used(b, s) ? "disabled" : ""} aria-label="Remove stop ${i + 1}">Remove</button></span>
          ${v32Used(b, s) ? `<span class="detail">Families use this stop: you can rename or move it, not remove it.</span>` : ""}</span></div>`).join("") || `<div class="empty">No stops yet. Tap the map to add the first stop.</div>`}</div>
        <p class="footnote">Stops are shown only to staff and to the families on this route.</p></section>`
      + `<button type="button" class="btn filled big v32-press" data-v32-saveroute="1">Save route</button>`
      + `<section class="group"><div class="group-head"><span class="group-title">Route checks</span></div><div class="card pad">${bad ? `<p class="v32-warn" data-route-problems="">${v32Esc(bad[2])}</p>` : `<p class="v32-ok" data-route-ready="">Ready</p>`}</div></section><div class="tab-space"></div>`;
  };
  // Where a stop's pin sits on screen, worked out from two known points (the preview's map is a flat projection).
  function v32Centre() {
    const m = V32.map, host = $("#v32-map"); if (!m || !host || !m.ovEl) return null;
    const ov = m.ovEl(), p = document.createElement("i"); p.className = "v32-probe"; ov.appendChild(p);
    const sc = v32School(), a = { lat: sc.lat, lng: sc.lng }, c = { lat: sc.lat + 0.01, lng: sc.lng + 0.01 };
    const at = (ll) => { m.place(p, ll); const r = p.getBoundingClientRect(); return [r.left, r.top]; };
    const [ax, ay] = at(a), [cx, cy] = at(c); p.remove();
    const h = host.getBoundingClientRect(), mx = h.left + h.width / 2, my = h.top + h.height / 2;
    if (cx === ax || cy === ay) return null;
    return { lat: a.lat + ((my - ay) / (cy - ay)) * 0.01, lng: a.lng + ((mx - ax) / (cx - ax)) * 0.01 };
  }
  function v32Pins() {
    const m = V32.map, d = V32.draft; if (!m || !d || !m.ovEl) return;
    const ov = m.ovEl(); ov.querySelectorAll(".v32-pinmk, .v32-dot").forEach((x) => x.remove());
    d.path.forEach((p, i) => { if (i % Math.max(1, Math.ceil(d.path.length / 40))) return; const e = document.createElement("i"); e.className = "v32-dot"; ov.appendChild(e); m.place(e, { lat: p[0], lng: p[1] }); });
    d.stops.forEach((s, i) => { const e = document.createElement("span"); e.className = "v32-pinmk"; e.textContent = String(i + 1); e.setAttribute("role", "img"); e.dataset.stopPin = String(i + 1); e.setAttribute("aria-label", `Stop ${i + 1} on the map`); ov.appendChild(e); m.place(e, s); });
  }
  function v32Mount() {
    const host = $("#v32-map"), d = V32.draft, b = bus(V32.cur); if (!host || !d || !b) return;
    const sig = d.path.length + ":" + (d.path[d.path.length - 1] || []).join(",");
    if (V32.map && host.firstChild && V32.sig === sig) { V32.map.setPlacing(V32.mode !== "look"); return v32Pins(); }
    const w = V32.map && V32.map.camW ? V32.map.camW() : 0, mid = V32.map && v32Centre();
    if (V32.map) { V32.map.destroy(); V32.map = null; }
    host.innerHTML = ""; V32.sig = sig;
    const sc = v32School(), route = d.path.length ? d.path : [[sc.lat, sc.lng], [sc.lat, sc.lng]];
    try {
      const m = makeMap(host, { ...b, route, stops: [] }, null, { lat: sc.lat, lng: sc.lng, r: 1 }, () => {}, null);
      V32.map = m; m.setBus(null); m.setPlacing(V32.mode !== "look");
      m.onTap = (ll) => {
        if (V32.mode === "stops") { d.stops.push({ id: "v32s-" + Date.now(), name: `Stop ${d.stops.length + 1}`, lat: ll.lat, lng: ll.lng }); v26Tap(); rerenderKeepScroll(); }
        else if (V32.mode === "path") { d.path.push([ll.lat, ll.lng]); v26Tap(); rerenderKeepScroll(); }
      };
      m.onCommit = () => v32Pins();
      requestAnimationFrame(() => { if (!V32.map) return; if (mid && w) V32.map.flyToLL(mid, w, 1);
        else {
          // The whole route in view: the school, every stop and the road line.
          const pts = [{ lat: sc.lat, lng: sc.lng }, ...d.stops, ...d.path.map((p) => ({ lat: p[0], lng: p[1] }))];
          const la = pts.map((p) => p.lat), ln = pts.map((p) => p.lng);
          const span = Math.max((Math.max(...ln) - Math.min(...ln)) * 105800, (Math.max(...la) - Math.min(...la)) * 110574 * 1.25);
          V32.map.flyToLL({ lat: (Math.max(...la) + Math.min(...la)) / 2, lng: (Math.max(...ln) + Math.min(...ln)) / 2 }, Math.max(1200, span * 1.3), 1);
        } setTimeout(v32Pins, 60); });
      host.dataset.ready = "";
    } catch (_) { host.innerHTML = `<p class="footnote">The map could not load. Stops can still be named and saved.</p>`; }
  }

  // ---------- Bus settings ----------
  views.v32busset = () => {
    v32Seed();
    const list = v32Buses().filter((b) => !V32.retired[b.id]);
    return v32Back("v22more", "More") + v22Title("Bus settings", "For the whole school.") + v32Note()
      + `<div class="card pad v32-set"><label class="row v32-switch" data-school-tracking=""><span class="main"><span class="title">Bus tracking for the school</span><span class="detail">Off: trackers' reports are refused, and no bus shows on any Map. Families' own switch is in their Settings.</span></span><input type="checkbox" class="switch" role="switch" data-v32-on="1" ${V32.on ? "checked" : ""} aria-label="Bus tracking for the school"></label>
        <p class="v32-lab">Show a bus as Live for up to</p><div class="chips">${[2, 3, 5, 10].map((n) => `<button type="button" class="chip v32-press${V32.live === n ? " on" : ""}" aria-pressed="${V32.live === n}" data-v32-live="${n}" data-live-minutes="${n}">${n} min</button>`).join("")}</div>
        <p class="footnote">After this, the Map says "Last seen ${V32.live + 1} min ago" instead of Live.</p></div>`
      + v22Group("", [v32Row("v32buses", I.bus, "Buses, trackers and routes", "Add a bus, its GPS tracker and its routes", "var(--tint)")])
      + `<section class="group" data-route-checks=""><div class="group-head"><span class="group-title">Route checks</span></div><div class="card list">${list.map((b) => { const bad = routeRules(b).find((r) => !r[0]), noTrk = !V32.trk[b.id];
          return `<button type="button" class="row tap v32-press" data-v32-route="${b.id}"><span class="main"><span class="title">${v32Esc(v32Route(b))}</span><span class="detail ${bad || noTrk ? "v32-bad" : "v32-good"}">${v32Esc(noTrk ? "This route's bus has no GPS tracker yet. Add a tracker." : bad ? bad[2] : "Ready")}</span></span>${I.chev}</button>`; }).join("")}</div></section>`
      + `<section class="group"><div class="group-head"><span class="group-title">For whoever installs trackers</span></div><div class="card pad"><p>Each tracker sends its position to this web address. The tracker ID and secret come from Add tracker on each bus.</p><p class="v32-code" data-tracker-address="">${v32Esc(V32_ADDR)}</p><p class="footnote">The full guide for installers is in BUS-TRACKER-SETUP.md.</p></div></section>`
      + `<p class="footnote">Families turn bus alerts on or off for themselves in Settings: "School Bus Tracking &amp; Zone Alerts".</p><div class="tab-space"></div>`;
  };

  // ---------- Sheets ----------
  function v32Secret(b, t, secret, replaced) {
    sheet(`<b>${replaced ? "New secret" : "Tracker added"}</b><div class="v32-once" data-one-time-secret=""><p class="v32-warnbox">You won't see this secret again. Type or paste it into the tracker's settings now.</p>
      <p class="v32-lab">Tracker ID</p><p class="v32-code" data-tracker-id="">${t.id}</p><button type="button" class="btn gray small" data-v32-copy="${t.id}">Copy</button>
      <p class="v32-lab">Secret</p><p class="v32-code" data-tracker-secret="">${secret}</p><button type="button" class="btn gray small" data-v32-copy="${secret}">Copy</button>${v32Setup(b)}
      <button type="button" class="btn filled big" data-sheet-close="1" data-secret-saved="">I've saved it</button></div>`);
  }
  function v32Confirm(title, body, label, attr) {
    sheet(`<b>${title}</b><span class="sub">${body}</span><button type="button" class="btn filled big v32-danger" ${attr}="1">${label}</button>`);
  }

  // ---------- More: the School bus group (admin) ----------
  const v32More0 = views.v22more;
  views.v22more = function () {
    const out = v32More0();
    if (S.role !== "admin") return out;
    const rows = [v32Row("v32buses", I.bus, "Buses, trackers and routes", "Add a bus, its GPS tracker and its routes", "var(--tint)"), v32Row("v32busset", I.office, "Bus settings", "Bus tracking and when a bus shows as Live", "var(--green)")];
    return out.replace(/(<section class="group">)/, `${v22Group("School bus", rows)}$1`);
  };
  SUB_TABS.admin = [...new Set([...(SUB_TABS.admin || []), "v32buses", "v32bus", "v32route", "v32busset"])];
  Object.assign(TITLES, { v32buses: "Buses", v32bus: "Bus", v32route: "Edit route", v32busset: "Bus settings" });
  const V32_BACK = { v32buses: "v22more", v32busset: "v22more", v32bus: "v32buses", v32route: "v32bus" };
  const v32BackTarget0 = backTarget;
  backTarget = function () { const to = V32_BACK[S.tab]; if (to) return () => v32Go(to, true); return v32BackTarget0(); };
  function v32Go(tab, back) {
    if (tab !== "v32route" && V32.map) { V32.map.destroy(); V32.map = null; V32.sig = ""; }
    if (tab === "v32route" && S.tab !== "v32route" && !back) V32.draft = null;
    go(tab, back);
  }
  const v32Render0 = render;
  render = function () {
    if (S.tab !== "v32route" && V32.map) { V32.map.destroy(); V32.map = null; V32.sig = ""; }
    const r = v32Render0.apply(this, arguments);
    if (S.tab === "v32route") requestAnimationFrame(v32Mount);
    return r;
  };

  // ---------- Taps ----------
  document.addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest("[data-v32-nav], [data-v32-go], [data-v32-bus], [data-v32-route], [data-v32-addbus], [data-v32-addtrk], [data-v32-replace], [data-v32-remove], [data-v32-unlock], [data-v32-retire], [data-v32-editbus], [data-v32-dir], [data-v32-mode], [data-v32-pin], [data-v32-undo], [data-v32-clear], [data-v32-up], [data-v32-down], [data-v32-rm], [data-v32-saveroute], [data-v32-live], [data-v32-copy], [data-v32-dosave], [data-v32-dotrk], [data-v32-doreplace], [data-v32-doremove], [data-v32-doretire]");
    if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation(); v26Tap();
    const ds = el.dataset, b = bus(V32.cur), d = V32.draft;
    if (ds.v32Nav) return v32Go(ds.v32Nav);
    if (ds.v32Go) return v32Go(ds.v32Go, true);
    if (ds.v32Bus) { V32.cur = ds.v32Bus; return v32Go("v32bus"); }
    if (ds.v32Route) { V32.cur = ds.v32Route; return v32Go("v32route"); }
    if (ds.v32Copy) { try { navigator.clipboard.writeText(ds.v32Copy); } catch (_) { /* copying is optional */ } return v28Toast("Copied."); }
    if (ds.v32Addbus !== undefined || ds.v32Editbus !== undefined) {
      const edit = ds.v32Editbus !== undefined && b;
      return sheet(`<b>${edit ? "Bus details" : "Add bus"}</b><label class="frow"><span>Bus name or number</span><input class="ios" id="v32-bname" maxlength="40" value="${edit ? v32Esc(v32Name(b)) : ""}" placeholder="Bus 4"></label>
        <label class="frow"><span>Plate number (optional)</span><input class="ios" id="v32-bplate" maxlength="12" value="${edit ? v32Esc(b.plate || "") : ""}"></label>
        <button type="button" class="btn filled big" data-v32-dosave="${edit ? b.id : "new"}" data-save-bus="">Save</button>`);
    }
    if (ds.v32Dosave) {
      const name = ($("#v32-bname") || {}).value || "", plate = (($("#v32-bplate") || {}).value || "").toUpperCase().trim();
      if (!name.trim()) return v28Toast("Give the bus a name or number.");
      if (v32Buses().some((x) => x.id !== ds.v32Dosave && v32Name(x).toLowerCase() === name.trim().toLowerCase())) return v28Toast("This school already has a bus with that name.");
      closeSheet();
      if (ds.v32Dosave === "new") {
        const sc = v32School(), id = "v32bus-" + Date.now();
        buses.push({ id, schoolId: sc.id, name: `${name.trim()} route`, short: `${name.trim()} route`, number: name.trim(), plate, description: "", driver: "", driverPhone: "", route: [[sc.lat, sc.lng]], stops: [], water: [], parks: [], v32new: true });
        audit(`${name.trim()} added`); V32.cur = id; V32.note = { ok: true, text: "Bus added." }; return v32Go("v32bus");
      }
      const x = bus(ds.v32Dosave); x.number = name.trim(); x.plate = plate; audit(`${x.number}: details changed`); V32.note = { ok: true, text: "Saved." }; return rerenderKeepScroll();
    }
    if (ds.v32Addtrk !== undefined) return sheet(`<b>Add tracker</b><span class="sub">The secret is shown once, so have the tracker's settings open.</span><label class="frow" data-tracker-label=""><span>What it is (optional)</span><input class="ios" id="v32-tlabel" maxlength="60" placeholder="Front dashboard unit"></label><button type="button" class="btn filled big" data-v32-dotrk="1" data-confirm-add-tracker="">Add tracker</button>`);
    if (ds.v32Dotrk && b) {
      const label = (($("#v32-tlabel") || {}).value || "").trim() || "GPS tracker", t = { id: v32Uuid(), label, added: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }), last: 0, locked: false };
      V32.trk[b.id] = t; audit(`${v32Name(b)}: GPS tracker added`); closeSheet(); rerenderKeepScroll(); return setTimeout(() => v32Secret(b, t, v32Hex(32), false), 380);
    }
    if (ds.v32Replace !== undefined) return v32Confirm("Replace secret?", "The tracker keeps its ID. The old secret stops at once, so the tracker stops reporting until you type the new secret into it.", "Replace secret", "data-v32-doreplace");
    if (ds.v32Doreplace && b) { const t = V32.trk[b.id]; audit(`${v32Name(b)}: tracker secret replaced`); closeSheet(); return setTimeout(() => v32Secret(b, t, v32Hex(32), true), 380); }
    if (ds.v32Remove !== undefined) return v32Confirm("Remove this tracker?", `${v32Esc(v32Name(b))} stops showing on the Map at once. Its history is kept.`, "Remove tracker", "data-v32-doremove");
    if (ds.v32Doremove && b) { delete V32.trk[b.id]; audit(`${v32Name(b)}: GPS tracker removed`); closeSheet(); V32.note = { ok: true, text: "Tracker removed." }; return rerenderKeepScroll(); }
    if (ds.v32Unlock && b) { V32.trk[b.id].locked = false; audit(`${v32Name(b)}: tracker unlocked after wrong secrets`); V32.note = { ok: true, text: "Unlocked. The tracker can report again." }; return rerenderKeepScroll(); }
    if (ds.v32Retire !== undefined) return v32Confirm("Retire this bus?", "Its tracker is removed, its routes stop and it leaves the Map. Its history is kept.", "Retire bus", "data-v32-doretire");
    if (ds.v32Doretire && b) { V32.retired[b.id] = true; delete V32.trk[b.id]; audit(`${v32Name(b)} retired`); closeSheet(); return v32Go("v32buses", true); }
    if (ds.v32Live) { V32.live = Number(ds.v32Live); audit(`Bus settings: Live for ${V32.live} minutes`); V32.note = { ok: true, text: "Bus settings saved." }; return rerenderKeepScroll(); }
    if (!d) return;
    if (ds.v32Dir) { d.dir = ds.v32Dir; return rerenderKeepScroll(); }
    if (ds.v32Mode) { V32.mode = ds.v32Mode; return rerenderKeepScroll(); }
    if (ds.v32Pin) { const c = v32Centre(); if (!c) return; d.stops.push({ id: "v32s-" + Date.now(), name: `Stop ${d.stops.length + 1}`, lat: c.lat, lng: c.lng }); return rerenderKeepScroll(); }
    if (ds.v32Undo) { d.path.pop(); return rerenderKeepScroll(); }
    if (ds.v32Clear) { d.path = []; return rerenderKeepScroll(); }
    const swap = (i, j) => { const s = d.stops; [s[i], s[j]] = [s[j], s[i]]; rerenderKeepScroll(); };
    if (ds.v32Up) return swap(Number(ds.v32Up), Number(ds.v32Up) - 1);
    if (ds.v32Down) return swap(Number(ds.v32Down), Number(ds.v32Down) + 1);
    if (ds.v32Rm) { d.stops.splice(Number(ds.v32Rm), 1); return rerenderKeepScroll(); }
    if (ds.v32Saveroute && b) {
      if (!d.name.trim()) { V32.note = { ok: false, text: "Give the route a name." }; return rerenderKeepScroll(); }
      if (!d.stops.length) { V32.note = { ok: false, text: "Add at least one stop." }; return rerenderKeepScroll(); }
      if (d.departs && d.arrives && d.arrives <= d.departs) { V32.note = { ok: false, text: "The arrival time must be after the departure time." }; return rerenderKeepScroll(); }
      const gone = b.stops.filter((s) => !d.stops.some((x) => x.id === s.id) && v32Used(b, s));
      if (gone.length) { V32.note = { ok: false, text: "Families use a stop you took out. Put it back, or move those families to another stop first." }; return rerenderKeepScroll(); }
      const sc = v32School(), path = d.path.slice();
      if (path.length) { const endAt = d.dir === "to" ? path[path.length - 1] : path[0]; if (dist({ lat: endAt[0], lng: endAt[1] }, sc) > 30) { if (d.dir === "to") path.push([sc.lat, sc.lng]); else path.unshift([sc.lat, sc.lng]); } }
      Object.assign(b, { v32name: d.name.trim(), v32dir: d.dir, v32dep: d.departs, v32arr: d.arrives, stops: d.stops.map((s) => ({ ...s, name: lvCleanStopName(s.name) || s.name })) /* Checkpoint 6: tidied as in the real app */, route: path.length ? path : b.route });
      d.path = b.route.map((p) => [p[0], p[1]]); audit(`${v32Name(b)}: route saved`); V32.note = { ok: true, text: "Route saved." }; return rerenderKeepScroll();
    }
  }, true);
  document.addEventListener("input", (e) => {
    const t = e.target, d = V32.draft; if (!t || !t.dataset) return;
    if (d && t.dataset.v32F) d[t.dataset.v32F] = t.value;
    if (d && t.dataset.v32Stop) { const s = d.stops[Number(t.dataset.v32Stop)]; if (s) s.name = t.value; }
  }, true);
  document.addEventListener("change", (e) => {
    const t = e.target; if (!t || !t.dataset || !t.dataset.v32On) return;
    V32.on = !!t.checked; audit(`Bus settings: bus tracking ${V32.on ? "on" : "off"} for the school`); V32.note = { ok: true, text: "Bus settings saved." }; rerenderKeepScroll();
  }, true);
  // For the preview's own checks: lock a tracker as 10 wrong secrets would.
  window.__v32 = { lock(id) { if (V32.trk[id]) V32.trk[id].locked = true; }, state: V32 };
