  // ======== V18 (owner, 16 Dec): the map looks like a modern phone map ========
  // Helpers for the patches in scripts/demo-map18-patches.py. The map is still our own
  // drawing of Jamaica from the bundled data (no map pictures, no keys, nothing from the
  // network); these only change how it is painted. Colours come from CSS variables
  // (scripts/demo-parts/map18.css), so Day and Night follow the app's theme.

  // The sea and the larger bays and harbours, named like a phone map names them.
  // [name, lat, lng, metres across the screen below which the name shows]
  const M18_WATER = [
    ["Caribbean Sea", 17.66, -77.62, 1e9], ["Caribbean Sea", 18.66, -77.15, 1e9],
    ["Kingston Harbour", 17.952, -76.815, 32000], ["Hunts Bay", 17.973, -76.842, 9000],
    ["Portland Bight", 17.83, -77.05, 70000], ["Old Harbour Bay", 17.905, -77.105, 22000],
    ["Bluefields Bay", 18.155, -78.06, 40000], ["Long Bay", 18.3, -78.365, 30000],
    ["Montego Bay", 18.49, -77.94, 22000], ["Discovery Bay", 18.468, -77.405, 14000],
    ["Port Morant Harbour", 17.888, -76.33, 14000], ["Black River Bay", 18.0, -77.9, 26000],
  ];
  // National parks and gardens in soft green. The outlines are simplified (a few
  // points each) and only meant as a guide to where the hills and parks are.
  const M18_PARKS = [
    { n: "Blue and John Crow Mountains", w: 160000, ring: [[-76.79, 18.055], [-76.72, 18.095], [-76.62, 18.125], [-76.52, 18.14], [-76.43, 18.15], [-76.35, 18.14], [-76.305, 18.09], [-76.32, 18.035], [-76.4, 18.01], [-76.5, 18.0], [-76.6, 18.02], [-76.7, 18.03]], at: [18.075, -76.56] },
    { n: "Cockpit Country", w: 160000, ring: [[-77.83, 18.3], [-77.75, 18.36], [-77.63, 18.385], [-77.51, 18.37], [-77.44, 18.31], [-77.49, 18.245], [-77.61, 18.22], [-77.74, 18.235]], at: [18.305, -77.63] },
    { n: "Hope Gardens", w: 14000, ring: [[-76.757, 18.0205], [-76.744, 18.0205], [-76.7415, 18.0305], [-76.7545, 18.0315]], at: [18.026, -76.749] },
    { n: "Emancipation Park", w: 6000, ring: [[-76.7853, 18.0108], [-76.7822, 18.0108], [-76.7822, 18.0128], [-76.7853, 18.0128]], at: [18.0118, -76.7838] },
  ];
  const M18_CACHE = {};
  function map18Colors(v) {
    const n = (name, d) => { const x = parseFloat(v(name)); return isFinite(x) ? x : d; };
    return {
      route: v("--m18-route") || "#1a73e8", edge: v("--m18-route-edge") || "#ffffff", arrow: v("--m18-route-arrow") || "#ffffff",
      alt: v("--m18-route-alt") || "#8ab4f8", altEdge: v("--m18-route-alt-edge") || "#ffffff",
      shallow: v("--m18-shallow") || "#c3e3fb", park: v("--m18-park") || "#cfe7c4", mineA: n("--m18-mine-alpha", 0.06),
    };
  }
  // Each map's own route shapes, built once: this bus's route, and (on the Bus tab) the
  // school's other routes in the same parish, which follow the same parish rules as the tab.
  function map18Prep(host, b, X, Y) {
    const shape = (route) => { const p = new Path2D(), pts = []; route.forEach((q, i) => { const x = X(q[1]), y = Y(q[0]); pts.push(x, y); if (i) p.lineTo(x, y); else p.moveTo(x, y); }); return { p, pts }; };
    const main = b && !b.none && b.route && b.route.length > 1 ? shape(b.route) : null;
    let alts = null;
    return {
      main,
      alts() {
        if (alts) return alts;
        alts = [];
        try {
          if (main && host.classList.contains("bz-map") && typeof bzList === "function") alts = bzList().filter((x) => x && x.id !== b.id && x.route && x.route.length > 1).map((x) => shape(x.route).p);
        } catch (_) { alts = []; }
        return alts;
      },
    };
  }
  // Shallow water: two soft bands along the coast, under the land, a fixed size on screen.
  function map18Shore(c, coast, px, colors) {
    const k = colors.m18; c.save(); c.strokeStyle = k.shallow;
    c.globalAlpha = 0.45; c.lineWidth = 28 * px; c.stroke(coast);
    c.globalAlpha = 0.8; c.lineWidth = 11 * px; c.stroke(coast);
    c.restore();
  }
  function map18Parks(c, px, cam, colors) {
    if (!M18_CACHE.parks) {
      const kx = 111320 * Math.cos((18.1 * Math.PI) / 180), ky = 110574;
      M18_CACHE.parks = M18_PARKS.map((pk) => { const p = new Path2D(); pk.ring.forEach(([lng, lat], i) => { const x = (lng + 78.6) * kx, y = (18.7 - lat) * ky; if (i) p.lineTo(x, y); else p.moveTo(x, y); }); p.closePath(); return { p, big: pk.w > 50000 }; });
    }
    c.save(); c.fillStyle = colors.m18.park; c.strokeStyle = colors.m18.park; c.lineJoin = "round";
    for (const pk of M18_CACHE.parks) {
      if (!pk.big && cam.w > 30000) continue;
      // Soft edges on the large areas: a wide faint stroke around a lighter fill.
      if (pk.big) { c.globalAlpha = 0.35; c.lineWidth = 14 * px; c.stroke(pk.p); c.globalAlpha = 0.7; } else c.globalAlpha = 1;
      c.fill(pk.p);
    }
    c.restore();
  }
  // The route like a navigation line: white edge, thick blue, small white arrows that
  // show the way the bus goes (from the first stop to school). Arrows are spaced on
  // screen, so they stay the same distance apart at every zoom.
  function map18Route(c, M, colors, ox, oy, sc, dpr, bw, bh) {
    if (!M || !M.main) return;
    const k = colors.m18, px = dpr / sc, near = sc / dpr > 1 / 120; // closer than ~120 m per point: the full width
    const w = near ? 7 : 5;
    c.save();
    c.setTransform(sc, 0, 0, sc, -ox * sc, -oy * sc);
    c.lineCap = "round"; c.lineJoin = "round";
    for (const p of M.alts()) { c.strokeStyle = k.altEdge; c.lineWidth = (w + 2) * px; c.stroke(p); c.strokeStyle = k.alt; c.lineWidth = (w - 2) * px; c.stroke(p); }
    c.strokeStyle = k.edge; c.lineWidth = (w + 4) * px; c.stroke(M.main.p);
    c.strokeStyle = k.route; c.lineWidth = w * px; c.stroke(M.main.p);
    {
      const pts = M.main.pts, gap = (near ? 46 : 64) * px, s = (w * 0.34) * px;
      const vx0 = ox - gap, vy0 = oy - gap, vx1 = ox + bw / sc + gap, vy1 = oy + bh / sc + gap;
      c.strokeStyle = k.arrow; c.lineWidth = 1.7 * px; c.beginPath();
      let next = gap * 0.6;
      for (let i = 2, run = 0; i < pts.length; i += 2) {
        const x0 = pts[i - 2], y0 = pts[i - 1], x1 = pts[i], y1 = pts[i + 1], d = Math.hypot(x1 - x0, y1 - y0);
        if (!d) continue;
        while (run + d >= next) {
          const t = (next - run) / d, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
          next += gap;
          if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
          const ux = (x1 - x0) / d, uy = (y1 - y0) / d; // along the road
          c.moveTo(x - ux * s - uy * s * 1.1, y - uy * s + ux * s * 1.1);
          c.lineTo(x + ux * s * 0.9, y + uy * s * 0.9);
          c.lineTo(x - ux * s + uy * s * 1.1, y - uy * s - ux * s * 1.1);
        }
        run += d;
      }
      c.stroke();
    }
    c.restore();
  }
  function map18Labels() {
    return [
      ...M18_WATER.map(([n, la, ln, w]) => `<span class="wlbl${w > 1e8 ? " sea" : ""}" data-ll="${la},${ln}"${w < 1e8 ? ` data-maxw="${w}"` : ""}>${esc(n)}</span>`),
      ...M18_PARKS.map((pk) => `<span class="parklbl" data-ll="${pk.at[0]},${pk.at[1]}" data-maxw="${pk.w}">${esc(pk.n)}</span>`),
    ].join("");
  }
  // Labels that would overlap one already shown are hidden, most important first:
  // your school, the bus stops, your parish, big towns, other parishes, towns, water, parks.
  // Sizes are estimated from the text (no layout reads), so this is cheap after each move.
  const M18_ORDER = [["schoolmk", 0, 13, 40], ["stoplbl", 1, 11, 8], ["plbl", 3, 11, 6], ["town", 5, 11, 6], ["wlbl", 6, 12, 6], ["parklbl", 7, 11, 6]];
  function map18Declutter(host, placed, cam, size) {
    const zoomed = host.classList.contains("zoomed"), near = cam.w < 16000;
    if (host.classList.contains("m18-near") !== near) host.classList.toggle("m18-near", near);
    const items = [];
    for (const it of placed) {
      const el = it.el; if (!el || it.off || it.out) continue;
      const cl = el.classList; let o = null;
      for (const r of M18_ORDER) if (cl.contains(r[0])) { o = r; break; }
      if (!o) continue;
      if (o[0] === "stoplbl" && !(zoomed && near)) continue; // not shown that far out
      if (o[0] === "plbl" && zoomed && !cl.contains("mine")) continue;
      let rank = o[1];
      if (o[0] === "plbl" && cl.contains("mine")) rank = 2;
      if (o[0] === "town" && cl.contains("big")) rank = 4;
      const l = ((it.x - cam.x0) / cam.w) * size.w, t = ((it.y - cam.y0) / cam.h) * size.h;
      if (l < -150 || l > size.w + 150 || t < -60 || t > size.h + 60) continue;
      const txt = el.textContent || "", fs = o[2], wd = txt.length * fs * (o[0] === "plbl" ? 0.72 : 0.56) + o[3], hh = fs + 6;
      let box;
      if (o[0] === "schoolmk") box = el.classList.contains("to-left") ? [l - wd + 15, t - 17, l + 15, t + 17] : [l - 15, t - 17, l + wd - 15, t + 17];
      else if (o[0] === "stoplbl") box = [l + 8, t - hh / 2, l + 8 + wd, t + hh / 2];
      else if (o[0] === "town") box = [l - wd / 2, t - 14 - hh / 2, l + wd / 2, t - 14 + hh / 2];
      else box = [l - wd / 2, t - hh / 2, l + wd / 2, t + hh / 2];
      items.push({ el, rank, box });
    }
    items.sort((a, c) => a.rank - c.rank);
    const kept = [];
    for (const it of items) {
      const b = it.box, hide = kept.some((k) => b[0] < k[2] && b[2] > k[0] && b[1] < k[3] && b[3] > k[1]);
      if (!hide) kept.push(b);
      if (it.el.m18x !== hide) { it.el.m18x = hide; it.el.classList.toggle("m18-x", hide); }
    }
  }
