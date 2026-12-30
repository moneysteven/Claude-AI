  // ======== V40, "Use my location" on the school gate pin (owner, Wednesday 30 December 2026: "Add location button") ========
  // As in the real app (app/src/screens/account/GatePin.tsx, decision 338, the one exception to
  // decision 287): under the gate pin map, the school admin's "Use my location". The browser's
  // location is read once, only when the admin taps it (never on opening, never in the background,
  // never kept); the map moves there and the admin can still drag it, then saves as before. A
  // location outside Jamaica leaves the map where it is, with the screen's own "must be in Jamaica"
  // words; a refused or unavailable location says so in plain words.
  const V40 = { busy: false };
  const V40_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12h3M19 12h3M12 2v3M12 19v3"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/></svg>';
  const V40_WORDS = {
    refused: "Location is turned off for ScholarHelm. You can still drag the map to the gate.",
    unavailable: "Your location can't be found right now. Try again in a moment, or drag the map to the gate.",
    timeout: "Finding your location took too long. Try again in a moment, or drag the map to the gate.",
    outside: "The pin must be in Jamaica. Move the map back to your school gate.",
  };
  const v40Block = () => `<div class="v40" data-testid="v40-block">
      <button type="button" class="btn gray big v39-press v40-locate" data-v40-locate="1">${V40_ICON}<span>Use my location</span></button>
      <p class="footnote">Stand at the school gate first. Your location is read only when you tap this, and only the pin you save is kept.</p>
      <div id="v40-note" aria-live="polite"></div></div>`;
  function v40Note(kind) {
    const n = $("#v40-note"); if (!n) return;
    if (!kind) { n.innerHTML = ""; return; }
    if (kind === "found") n.innerHTML = `<p class="v39-msg ok" role="status" data-testid="v40-located"><b>Map moved to your location</b> Drag the map if the pin is not quite on the gate, then tap Save gate pin.</p>`;
    else n.innerHTML = `<p class="v39-msg warn" role="status" data-testid="v40-error" data-why="${kind}"><b>Location not used</b> ${esc(V40_WORDS[kind])}</p>`;
  }
  function v40Busy(on) {
    V40.busy = on;
    const b = $("[data-v40-locate]"); if (!b) return;
    b.disabled = on; b.setAttribute("aria-busy", on ? "true" : "false");
    const s = b.querySelector("span"); if (s) s.textContent = on ? "Finding your location…" : "Use my location";
  }
  // Only from the button's tap.
  function v40Locate() {
    if (V40.busy) return;
    const geo = navigator.geolocation;
    if (!geo || typeof geo.getCurrentPosition !== "function") return v40Note("unavailable");
    v40Note(null); v40Busy(true);
    let done = false;
    const finish = (kind, ll) => {
      if (done) return; done = true; clearTimeout(guard); v40Busy(false);
      if (!$("[data-v39-screen]")) return;
      if (kind !== "found") return v40Note(kind);
      if (!v39InJamaica(ll)) return v40Note("outside");
      V39.centre = { lat: Math.round(ll.lat * 1e6) / 1e6, lng: Math.round(ll.lng * 1e6) / 1e6 };
      if (V39.map) V39.map.flyToLL(V39.centre, Math.min(V39.map.camW(), V25_STREET_W), 1);
      v39Show(); v40Note("found");
    };
    const guard = setTimeout(() => finish("timeout"), 20000);
    try {
      geo.getCurrentPosition(
        (p) => finish("found", { lat: p.coords.latitude, lng: p.coords.longitude }),
        (e) => finish(e && e.code === 1 ? "refused" : e && e.code === 3 ? "timeout" : "unavailable"),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    } catch (_) { finish("unavailable"); }
  }
  const v40Tool0 = toolHtml;
  toolHtml = function () {
    const h = v40Tool0.apply(this, arguments);
    if (!(S.tool && S.tool.kind === "v39pin") || h.includes("data-v40-locate")) return h;
    V40.busy = false;
    const end = '<span class="v39-dot" aria-hidden="true"></span></div>';
    return h.includes(end) ? h.replace(end, end + v40Block()) : h;
  };
  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest("[data-v40-locate]")) { e.preventDefault(); e.stopImmediatePropagation(); v26Tap(); v40Locate(); }
  }, true);
  // Dragging the map clears the note.
  document.addEventListener("pointerdown", (e) => { if (!V40.busy && e.target.closest && e.target.closest("#v39-map")) v40Note(null); }, true);
