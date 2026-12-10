  // ======== v10 master prompt, Stage 1: route, parish and stop rules (R1–R8) ========
  // The same rules the database enforces in the real app, checked here on the demo data and
  // shown in plain words on the admin's Transport screen ("Ready to drive" only when all pass).
  // Demo High's pin is invented (Half Way Tree, demo). Bus 12 picks up in Portmore (St. Catherine)
  // for a school in St. Andrew, so it is an approved cross-parish route.
  if (!isFinite(HOME.lat)) Object.assign(HOME, { lat: 18.01206, lng: -76.79674, exact: true, demoPin: true }); // R6
  {
    const b1 = buses.find((b) => b.id === "bus1");
    if (b1 && b1.crossParish == null) Object.assign(b1, { crossParish: true, crossApprovedBy: "Principal, Demo High School (demo)" });
  }
  const V10_PARISH_CACHE = new Map();
  const stopParish = (s) => { const k = s.lat + "," + s.lng; if (!V10_PARISH_CACHE.has(k)) V10_PARISH_CACHE.set(k, parishAt(s.lat, s.lng)); return V10_PARISH_CACHE.get(k); };
  // Every parish a route serves, in the order the bus meets them, ending with the school's parish.
  function routeParishes(b) {
    const sc = schoolById(b.schoolId), out = [];
    b.stops.forEach((s) => { const p = stopParish(s); if (p && out[out.length - 1] !== p) out.push(p); });
    if (sc && out[out.length - 1] !== sc.parish) out.push(sc.parish);
    return out;
  }
  const routeParishLabel = (b) => routeParishes(b).map(parishName).join(" → ");
  // R1–R7, each in plain words. Returns [ok, label, detail, fix] rows.
  function routeRules(b) {
    const sc = schoolById(b.schoolId), rows = [];
    rows.push([!!sc, "Route belongs to one school", sc ? sc.name : "This route has no school. Choose its school."]); // R1
    const away = sc ? b.stops.filter((s) => stopParish(s) && stopParish(s) !== sc.parish) : [];
    const r3 = !away.length || (b.crossParish && b.crossApprovedBy);
    rows.push([r3, "Stops are in the school's parish", !away.length ? `All stops are in ${parishName(sc.parish)}.`
      : r3 ? `Cross-parish route approved by ${b.crossApprovedBy}: ${routeParishLabel(b)}.`
      : `Stop "${away[0].name}" is in ${parishName(stopParish(away[0]))}. Mark this route as cross-parish or move the stop.`, r3 ? null : "xp"]); // R2, R3
    const riders = everyone().filter((k) => k.busId === b.id), wrong = riders.filter((k) => k.schoolId !== b.schoolId || (k.stopId && !b.stops.some((s) => s.id === k.stopId)));
    rows.push([!wrong.length, "Each student's stop is on this route", wrong.length ? `${first(wrong[0].name)}'s stop isn't on ${b.number}'s route.` : `${plural(riders.length, "student")} checked.`]); // R4
    const acct = S.drivers.find((d) => d.busId === b.id), dbl = acct && S.drivers.filter((d) => d.name === acct.name && d.busId && d.busId !== b.id);
    const r5 = !acct || (acct.schoolId === b.schoolId && !(dbl && dbl.length));
    rows.push([r5, "Driver works for this school only, one run at a time", !acct ? "No driver yet." : r5 ? `${acct.name}, ${sc ? sc.short || sc.name : ""}.` : `${acct.name} is booked on another route at the same time.`]); // R5
    const pin = sc && isFinite(sc.lat) && sc.lat ? sc : null;
    rows.push([!!pin, "School has a map pin", pin ? (sc.demoPin ? "Demo pin at Half Way Tree." : "Pin set.") : `${sc ? sc.name : "The school"} has no pin. Add it in School settings.`]); // R6
    const end = b.route.length ? { lat: b.route[b.route.length - 1][0], lng: b.route[b.route.length - 1][1] } : null, gap = pin && end ? dist(end, pin) : Infinity;
    rows.push([gap <= 300, "Route ends at the school", gap <= 300 ? `Ends ${Math.round(gap)} m from the school pin.` : `The route ends ${gap === Infinity ? "nowhere near" : (gap / 1000).toFixed(1) + " km from"} the school. Upload the route again.`]); // R7
    return rows;
  }
  // R8: "Ready to drive" only when every rule passes, as well as the old checks.
  const v10ReadyChecks0 = readyChecks;
  readyChecks = function (b) { return [...routeRules(b).map(([ok, label, detail]) => [ok, label, detail]), ...v10ReadyChecks0(b)]; };
  // A failing R3 gets a fix button for the admin: approve the route as cross-parish (logged).
  const v10ReadyHtml0 = readyHtml;
  readyHtml = function (b) {
    const html0 = v10ReadyHtml0(b), xp = routeRules(b).find((r) => r[3] === "xp");
    return xp ? html0.replace("</div>", `</div><div class="row"><button type="button" class="btn tinted small" data-v10-xp="${b.id}">Approve as Cross-Parish Route</button></div>`) : html0;
  };
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v10-xp]"); if (!t || S.role !== "admin") return;
    e.preventDefault(); const b = bus(t.dataset.v10Xp), adm = myAdmin();
    b.crossParish = true; b.crossApprovedBy = adm ? `${adm.name}, ${adm.title}` : "School admin";
    audit(`${b.number} approved as a cross-parish route (${routeParishLabel(b)})`); rerenderKeepScroll();
  }, true);

  // Directory problems (admin): schools whose pin sits in a different parish from the one listed.
  // Never moved silently; each needs checking against the Ministry directory. [Owner to fill in: confirm each]
  function directoryProblems() {
    return SCHOOLS.filter((x) => !x.dupOf && !x.demo && x.id !== HOME.id && isFinite(x.lat) && x.lat && !x.directoryVerified)
      .map((x) => ({ x, at: parishAt(x.lat, x.lng) })).filter((r) => r.at && r.at !== r.x.parish);
  }
  let V10_DIR = null;
  const v10Admin0 = views.admin;
  views.admin = () => {
    const out = v10Admin0();
    if (S.role !== "admin" || isPrimRole()) return out;
    V10_DIR = V10_DIR || directoryProblems();
    if (!V10_DIR.length) return out;
    return out + `<section class="group"><div class="group-head"><span class="group-title">Directory problems</span></div>
      <button type="button" class="card pad pend-card" data-v10-dir="1"><b>${plural(V10_DIR.length, "school")} with a pin in another parish</b><span>The listed parish and the map pin disagree. Check each against the Ministry school directory. Nothing has been moved.</span></button></section>`;
  };
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-v10-dir]"); if (!t) return;
    e.preventDefault();
    sheet(`<b>Directory problems</b><span class="sub">Listed parish, then where the pin is. [Owner to fill in: confirm each against the Ministry school directory]</span>
      <div class="card list">${(V10_DIR || []).map(({ x, at }) => `<div class="row"><span class="main"><span class="title">${esc(x.name)}</span><span class="detail">Listed: ${esc(parishName(x.parish))} · Pin: ${esc(parishName(at))}</span></span></div>`).join("")}</div>`);
  }, true);
