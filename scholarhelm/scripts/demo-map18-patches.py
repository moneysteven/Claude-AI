# V18 map (owner, Wednesday 16 December 2026): "I want it to look more like how
# you have Apple Maps and Google Maps ... with everything still in place, and you
# can see routes and all of that with the buses."
#
# Run by build-polished-demo.py (exec, after every other part, so `rep`, `html`,
# `PARTS` and `fail` are the build script's own). The map stays our own drawing of
# Jamaica from the bundled data: no map pictures, keys or web fonts, nothing new
# from the network. Only the look changes:
#   - colours: read from CSS variables in scripts/demo-parts/map18.css (Day and Night);
#   - a soft shallow-water band along the coast, and soft green for the national parks;
#   - the bus route painted on the map canvas as a thick blue line with a white
#     edge and direction arrows, with the school's other routes in the parish fainter;
#   - names for the sea, bays and parks, and labels that would overlap are left out;
#   - round glass buttons (north, my route, zoom) and the scale bar.
# The helpers the patches call (map18Prep, map18Shore, map18Parks, map18Route,
# map18Declutter, map18Labels) live in scripts/demo-parts/map18.js.

# ---- Colours: the route, zone, shallow water and parks come from CSS variables too.
rep("map18 colours", 'mainCase: v("--road-main-case") };', 'mainCase: v("--road-main-case"), m18: map18Colors(v) };')
rep("map18 own parish tint", 'mine: v("--orange")', 'mine: v("--m18-mine") || v("--orange")')
rep("map18 own parish tint strength", 'c.globalAlpha = 0.1; c.fillStyle = colors.mine;', 'c.globalAlpha = colors.m18.mineA; c.fillStyle = colors.mine;')

# ---- Land and sea: a shallow-water band under the coast, then the land, then the parks.
rep("map18 shore and parks", 'c.fillStyle = colors.land; c.fill(G.coast);',
    'map18Shore(c, G.coast, px, colors); c.fillStyle = colors.land; c.fill(G.coast); map18Parks(c, px, cam, colors);')

# ---- Roads: a little wider as you zoom in, the highways with a thicker edge.
rep("map18 road widths", 'const major = 1.6 + 1.05 * zl', 'const major = 1.8 + 1.15 * zl')
rep("map18 road edges", 'const STY = [[colors.hwCase, major + 1.6', 'const STY = [[colors.hwCase, major + 2.2')

# ---- The route: painted last on the canvas (thick blue, white edge, arrows), so the
#      two flat SVG lines go. Each map keeps its own route shapes (built once).
rep("map18 route state", 'const MC = MAP_CACHE.cells ? MAP_CACHE : buildMapCache();',
    'const MC = MAP_CACHE.cells ? MAP_CACHE : buildMapCache();\n    const M18 = map18Prep(host, b, X, Y);')
rep("map18 route on canvas",
    '        c.fillStyle = colors.label; c.globalAlpha = 0.85; c.fillText(L.n, 0, 0);\n        c.restore();\n      }\n    }\n',
    '        c.fillStyle = colors.label; c.globalAlpha = 0.85; c.fillText(L.n, 0, 0);\n        c.restore();\n      }\n'
    '      map18Route(c, M18, colors, cam.x0 - E * cam.w, cam.y0 - E * cam.h, sc, dpr, bw, bh);\n    }\n')
rep("map18 no SVG route casing",
    '        <polyline points="${line}" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>\n', '')
rep("map18 no SVG route line",
    '        <polyline points="${line}" fill="none" stroke="var(--tint)" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>\n', '')

# ---- Your zone: a translucent blue circle with a fine solid edge.
rep("map18 zone circle", 'fill="var(--orange)" fill-opacity="0.16" stroke="var(--orange)" stroke-width="2" stroke-dasharray="6 5"',
    'fill="var(--m18-zone)" fill-opacity="0.14" stroke="var(--m18-zone)" stroke-width="2"')
rep("map18 zone hint", 'Drag the orange circle to move · white dot to resize', 'Drag the blue circle to move · white dot to resize')

# ---- Names for the sea, bays and parks (placed and hidden like the town names).
rep("map18 water and park names", '        ${shields.map((sh) =>', '        ${map18Labels()}\n        ${shields.map((sh) =>')

# ---- Buttons: a north arrow (the map always has north up) above "my route" and zoom.
rep("map18 north arrow", '<button class="mc round" data-mc="route" aria-label="Show my route">${I.locate}</button>',
    '<span class="m18-north" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 7.5 13h9z" fill="#ff3b30"/><path d="M12 21l4.5-8h-9z" fill="currentColor" opacity=".45"/></svg><b>N</b></span>'
    '<button class="mc round" data-mc="route" aria-label="Show my route">${I.locate}</button>')

# ---- Labels that would overlap one already shown are left out (re-checked when the map stops).
rep("map18 declutter", 'if (snames) declutterNames();', 'if (snames) declutterNames();\n      map18Declutter(host, placed, cam, size);')

# ---- The parts: JS just before start-up, CSS last in the stylesheet (after every other part).
_m18_js = open(os.path.join(PARTS, "map18.js"), encoding="utf-8").read()
_m18_css = open(os.path.join(PARTS, "map18.css"), encoding="utf-8").read()
if "</script" in _m18_js.lower() or "</style" in _m18_css.lower():
    fail("[map18] a part closes its own tag")
rep("map18 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _m18_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("map18 CSS", "\n</style>\n\n<header", "\n" + _m18_css + "</style>\n\n<header")
