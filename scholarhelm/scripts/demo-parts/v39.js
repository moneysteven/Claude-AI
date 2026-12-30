  // ======== V39, the school gate pin (owner, Wednesday 30 December 2026: "Build gate pin screen") ========
  // As in the real app (app/src/screens/account/GatePin.tsx): the school admin's "School gate pin",
  // from School settings and from the school's map when its pin is approximate or missing (the
  // admin of that school only; families, students and teachers never see the prompt). The map with
  // a fixed school pin in the middle: drag the map until the pin sits on the gate. The position in
  // plain words, an optional label, "Save gate pin" after "Confirm it's you", then "Gate pin saved.
  // Families now see the exact location." and the "Approximate location" note goes away. A point
  // outside Jamaica is refused with the server's own box (latitude 17 to 19, longitude 75.5 to 79
  // west). Saving changes this preview only (kept in memory until the page reloads), never a real
  // school, and no coordinates are made up: the map starts on the school's own pin, or its parish.
  const V39 = { map: null, from: "settings", centre: null, note: null };
  const V39_BOX = { south: 17, north: 19, west: -79, east: -75.5 };
  const v39InJamaica = (ll) => !!ll && isFinite(ll.lat) && isFinite(ll.lng) && ll.lat >= V39_BOX.south && ll.lat <= V39_BOX.north && ll.lng >= V39_BOX.west && ll.lng <= V39_BOX.east;
  const v39Words = (ll) => `${Math.abs(ll.lat).toFixed(6)} north, ${Math.abs(ll.lng).toFixed(6)} west`;
  const V39_PIN_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>';
  const v39School = () => { try { return admSchool(); } catch (_) { return null; } };
  // Only the signed-in admin of this school is asked to set the gate pin.
  const v39Mine = (sc) => { try { return S.role === "admin" && signedIn("admin") && !!sc && sc.id === admSchool().id; } catch (_) { return false; } };
  const v39Needs = (sc) => !!sc && (sc.approx || !v25HasPin(sc));
  function v39Prompt(sc) {
    if (!v39Mine(sc) || !v39Needs(sc)) return "";
    return `<div class="v39-prompt" data-testid="v39-prompt"><button type="button" class="btn filled big v39-press" data-v39-open="map">${V39_PIN_ICON}Set your school's exact gate pin</button><p class="footnote">Only the school office sees this.</p></div>`;
  }
  function v39Status(sc) {
    if (!v25HasPin(sc)) return `<p class="v39-status" data-testid="v39-nopin"><b>Location not confirmed.</b> ${esc(sc.name)} has no pin yet. The map starts in ${esc(parishName(sc.parish))}.</p>`;
    if (sc.approx) return `<p class="v39-status" data-testid="v39-approx"><b>Approximate location.</b> The pin for ${esc(sc.name)} is near the school, not on its gate.</p>`;
    return "";
  }
  function v39Html() {
    const sc = v39School(); if (!sc) return "";
    const start = v25HasPin(sc) ? { lat: +sc.lat, lng: +sc.lng } : bzSchoolLL(sc);
    V39.centre = V39.centre || start;
    return `<div class="v39" data-v39-screen="">
      <p class="v39-sub">${esc(sc.name)}</p>
      <p class="v39-intro">Move the map until the pin sits on your school gate. Families see this spot on their Map.</p>
      <div id="v39-status">${v39Status(sc)}</div>
      <div class="v39-map-wrap"><div class="map v39-map" id="v39-map" role="region" aria-label="Map for placing the gate pin. Drag the map to move it under the pin."></div>
        <div class="v39-pin" role="img" aria-label="The gate pin" data-testid="v39-pin"><b>${esc(sc.short || sc.name)}</b><i aria-hidden="true">${V38_GLYPH}</i><span class="v39-stem" aria-hidden="true"></span></div><span class="v39-dot" aria-hidden="true"></span></div>
      <section class="group"><div class="card pad v39-card">
        <p class="v39-lab">Pin position</p><p class="v39-coords" data-v39-coords="">${v39Words(V39.centre)}</p>
        <label class="frow v39-frow"><span>Label (optional)</span><input class="ios" id="v39-label" maxlength="80" value="${esc(sc.pinLabel || "")}" aria-describedby="v39-label-help"></label>
        <p class="footnote" id="v39-label-help">For example, Main gate, Hope Road</p>
        <div id="v39-note" aria-live="polite"></div>
        <button type="button" class="btn filled big v39-press" data-v39-save="1">Save gate pin</button>
        <button type="button" class="btn gray big v39-press" data-v39-cancel="1">Cancel</button>
        <p class="footnote">Testing only: saving changes the pin in this preview, never a real school's.</p>
      </div></section><div class="tab-space"></div></div>`;
  }
  const v39Note = (ok, text) => { const n = $("#v39-note"); if (n) n.innerHTML = `<p class="v39-msg ${ok ? "ok" : "bad"}" role="${ok ? "status" : "alert"}" data-testid="${ok ? "v39-saved" : "v39-error"}"><b>${ok ? "Saved" : "Not saved"}</b> ${esc(text)}</p>`; };
  function v39Show() {
    const c = $("[data-v39-coords]"); if (c && V39.centre) c.textContent = v39Words(V39.centre);
    const n = $("#v39-note"); if (!n) return;
    if (!v39InJamaica(V39.centre)) v39Note(false, "The pin must be in Jamaica. Move the map back to your school gate.");
    else if (n.querySelector('[data-testid="v39-error"]')) n.innerHTML = "";
  }
  function v39Mount(tries) {
    const host = $("#v39-map"), sc = v39School(); if (!host || !sc) return;
    if ((host.clientHeight < 50) && (tries || 0) < 60) return requestAnimationFrame(() => v39Mount((tries || 0) + 1));
    if (V39.map) { V39.map.destroy(); V39.map = null; }
    host.classList.add("bz-map", "bz-nozone");
    try {
      const stand = bzNoBus(sc), at = V39.centre;
      const m = makeMap(host, stand, null, { lat: at.lat, lng: at.lng, r: 1 }, () => {}, null);
      V39.map = m; m.setBus(null);
      m.onCommit = () => { if (V39.map === m && m.touched && m.centreLL) { V39.centre = m.centreLL(); v39Show(); } };
      requestAnimationFrame(() => requestAnimationFrame(() => { if (V39.map === m) m.flyToLL(at, v25HasPin(sc) ? V25_STREET_W : 30000, 1); }));
      host.dataset.ready = "";
    } catch (_) { host.innerHTML = `<p class="footnote">The map can't open on this device. Try again on another phone or a computer.</p>`; }
  }
  function v39Open(from) {
    const sc = v39School(); if (!sc || S.role !== "admin") return;
    V39.from = from || "settings"; V39.centre = null;
    openTool("v39pin");
    const pn = $("#panel"); if (pn) pn.classList.add("v39-panel");
    requestAnimationFrame(() => requestAnimationFrame(() => v39Mount(0)));
  }
  function v39Back() {
    if (V39.map) { V39.map.destroy(); V39.map = null; }
    const from = V39.from; V39.centre = null;
    if (from === "map") { const sc = v39School(); return sc ? v25OpenMap(sc.id) : closePanel(); }
    return openTool("v21settings");
  }
  function v39Save() {
    const sc = v39School(), at = V39.centre; if (!sc || !at) return;
    if (!v39InJamaica(at)) return v39Note(false, "The pin must be in Jamaica. Move the map back to your school gate.");
    const label = (($("#v39-label") || {}).value || "").trim().replace(/\s+/g, " ").slice(0, 80);
    window.auConfirm("Saving the school gate pin changes what families see", () => {
      const ll = { lat: Math.round(at.lat * 1e6) / 1e6, lng: Math.round(at.lng * 1e6) / 1e6 };
      Object.assign(sc, { lat: ll.lat, lng: ll.lng, approx: false, noPin: false, exact: true, pinLabel: label || "" });
      try { audit(`School gate pin set: ${v39Words(ll)}${label ? ` (${label})` : ""}`); } catch (_) { /* fine */ }
      const st = $("#v39-status"); if (st) st.innerHTML = "";
      v39Note(true, "Gate pin saved. Families now see the exact location.");
    });
  }

  // ---------- School settings: the "School gate pin" row at the top ----------
  TOOL_TITLES.v39pin = "School gate pin";
  const v39Tool0 = toolHtml;
  toolHtml = function () {
    if (S.tool && S.tool.kind === "v39pin") return v39Html();
    const h = v39Tool0.apply(this, arguments);
    if (!(S.tool && S.tool.kind === "v21settings") || S.role !== "admin" || h.includes("data-v39-open")) return h;
    const sc = v39School(), row = `<section class="group v39-row-group"><div class="card list tool-rows"><button type="button" class="row tap" data-v39-open="settings" data-testid="v39-row"><span class="lbl"><span class="ico" style="background:var(--green)">${V39_PIN_ICON}</span><span class="main"><span class="title">School gate pin</span><span class="detail">Where families see your school on the map${sc && v39Needs(sc) ? ". Not exact yet" : ""}</span></span></span>${I.chev}</button></div></section>`;
    const at = h.indexOf('<section class="group">');
    return at < 0 ? row + h : h.slice(0, at) + row + h.slice(at);
  };
  // ---------- The school's map (Settings > School on the map): the prompt for the admin ----------
  const v39MapBody0 = v25MapBody;
  v25MapBody = function (sc, list) {
    const h = v39MapBody0(sc, list), p = v39Prompt(sc);
    return p ? h.replace('<p class="footnote v25-credit">', `${p}<p class="footnote v25-credit">`) : h;
  };
  const v39Close0 = closePanel;
  closePanel = function () { if (V39.map) { V39.map.destroy(); V39.map = null; } return v39Close0.apply(this, arguments); };
  document.addEventListener("click", (e) => {
    const hit = (s) => e.target.closest && e.target.closest(s);
    let el;
    if ((el = hit("[data-v39-open]"))) { e.preventDefault(); e.stopImmediatePropagation(); v26Tap(); return v39Open(el.dataset.v39Open); }
    if (hit("[data-v39-save]")) { e.preventDefault(); e.stopImmediatePropagation(); v26Tap(); return v39Save(); }
    if (hit("[data-v39-cancel]")) { e.preventDefault(); e.stopImmediatePropagation(); return v39Back(); }
    // The sheet's Done and round back button go back where the admin came from.
    if (hit("#panel [data-panel-close]") && S.tool && S.tool.kind === "v39pin" && $("#panel [data-v39-screen]")) { e.preventDefault(); e.stopImmediatePropagation(); return v39Back(); }
  }, true);
  // For the preview's own checks: the box test, where the pin is, and a point set as if dragged there.
  window.__v39 = {
    inJamaica: (lat, lng) => v39InJamaica({ lat, lng }),
    centre: () => V39.centre && { ...V39.centre },
    moveTo(lat, lng) { V39.centre = { lat, lng }; if (V39.map) V39.map.flyToLL(V39.centre, V39.map.camW(), 1); v39Show(); },
    school: () => { const sc = v39School(); return sc ? { name: sc.name, lat: sc.lat, lng: sc.lng, approx: !!sc.approx, noPin: !!sc.noPin, label: sc.pinLabel || "" } : null; },
    approxHighSchools: () => SCHOOLS.filter((x) => x.approx && x.type === "high" && !lvIsSlot(x)).map((x) => [x.parish, x.name]),
  };
