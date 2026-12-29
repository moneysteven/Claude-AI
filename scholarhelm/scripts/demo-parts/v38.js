  // ======== V38, four small fixes (owner, Tuesday 29 December 2026: "Fix those") ========
  // - The map's school pin is the small school building from the top bar (V36), not a shield with a
  //   tick, on the live tiles and on the bundled offline map (v38.css). Same tile, size and label.
  // - Primary families get the Map tab too: the real Jamaica map on their own school in their own
  //   parish, with their school pin and the honest bus note ("Live school bus tracking will appear
  //   here once your school connects GPS trackers."). Never a bus, route or another school.
  //   (bzSchoolId and bzActive learn the primary parent in demo-v38-patches.py.)
  // - An approximate pin says "Approximate location" on the pin itself, as well as in the card.
  const V38_GLYPH = '<svg class="v38-glyph" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M12 2.6 21.4 7.7a.9.9 0 0 1-.43 1.7H3.03a.9.9 0 0 1-.43-1.7z"/><rect x="4.6" y="10.8" width="2.4" height="7.4" rx="0.9"/><rect x="8.9" y="10.8" width="2.4" height="7.4" rx="0.9"/><rect x="12.7" y="10.8" width="2.4" height="7.4" rx="0.9"/><rect x="17" y="10.8" width="2.4" height="7.4" rx="0.9"/><rect x="2.6" y="19.4" width="18.8" height="2.2" rx="1.1"/></svg>';
  // The live map's school pin (called from V33's live map).
  function v38Pin(pin, sc) {
    pin.setAttribute("aria-label", sc.approx ? `${sc.name}, Approximate location` : sc.name);
    pin.setAttribute("data-school-pin", "");
    pin.innerHTML = `<i aria-hidden="true">${V38_GLYPH}</i><b>${esc(sc.name)}${sc.approx ? '<small class="v38-approx">Approximate location</small>' : ""}</b>`;
  }
  // A primary parent's Map tab is the same full-screen map as a high school family's.
  const v38PMap0 = views.v27map;
  views.v27map = function () {
    return S.role === "pparent" && prMeParent() && typeof PRIM_SCHOOL !== "undefined" && schoolById(PRIM_SCHOOL.id)
      ? `<div class="bz-spacer" aria-hidden="true"></div><h1 class="vh">Map</h1>`
      : v38PMap0.apply(this, arguments);
  };
