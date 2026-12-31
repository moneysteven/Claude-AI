# V43, Stage 1 Checkpoint 1 of the owner's all-in-one prompt (Thursday 31 December 2026): "Fix every broken
# UI, layout and console bug". Run by build-polished-demo.py (exec) after V42. It never edits the owner's
# original file; it rewrites the built copy, with the same fixes as the real app:
#  - v43.js (the @Helm pill in the top bar, the one shared term state, Admin Home order and the privacy
#    banner, the Register order, the Grades subject card, Map info, staff downloads off) runs last of the
#    parts; v43.css goes just before theme.css, so theme.css stays the very last layer (the token layer);
#  - isSchoolDay follows the school calendar (shTermState), not only the weekday;
#  - the offline map's view box is always finite (shFiniteBox), and the route view never comes from an
#    empty list of points;
#  - every list of names joined with " & " reads "A, B & C" (shAndJoin);
#  - the legacy grade colours #34c759, #ff9500 and #ff3b30 become the locked grade tokens where they mean a
#    grade or a status (grade letters, early dismissal, the on switch).
_v43_js = open(os.path.join(PARTS, "v43.js"), encoding="utf-8").read()
_v43_css = open(os.path.join(PARTS, "v43.css"), encoding="utf-8").read()
if "</script" in _v43_js.lower() or "</style" in _v43_css.lower():
    fail("[v43] a part closes its own tag")

# 2. One shared term state: isSchoolDay asks the school calendar (weekends, public holidays, between terms).
rep("v43 school day",
    'const isSchoolDay = () => { const d = new Date().getDay(); return d >= 1 && d <= 5; };',
    'const isSchoolDay = () => (typeof shTermState === "function" ? shTermState().school : (() => { const d = new Date().getDay(); return d >= 1 && d <= 5; })());')

# 3. A finite view box, always (an empty list of points gave "-Infinity" on some screens).
rep("v43 finite viewBox",
    '      svg.setAttribute("viewBox", `${cam.x0.toFixed(1)} ${cam.y0.toFixed(1)} ${cam.w.toFixed(1)} ${cam.h.toFixed(1)}`);',
    '      cam = shFiniteBox(cam, islandBox); if (!camC || !shFiniteBox(camC, null)) camC = { ...cam };\n'
    '      svg.setAttribute("viewBox", `${cam.x0.toFixed(1)} ${cam.y0.toFixed(1)} ${cam.w.toFixed(1)} ${cam.h.toFixed(1)}`);')
rep("v43 finite route box",
    '    const routeBox = () => fit(Math.min(...rp.map((q) => X(q.lng))), Math.min(...rp.map((q) => Y(q.lat))), Math.max(...rp.map((q) => X(q.lng))), Math.max(...rp.map((q) => Y(q.lat))), Math.max(1800, zone.r * 1.15));',
    '    const routeBox = () => { const ok = rp.filter((q) => q && Number.isFinite(X(q.lng)) && Number.isFinite(Y(q.lat))); if (!ok.length) return islandBox();\n'
    '      return shFiniteBox(fit(Math.min(...ok.map((q) => X(q.lng))), Math.min(...ok.map((q) => Y(q.lat))), Math.max(...ok.map((q) => X(q.lng))), Math.max(...ok.map((q) => Y(q.lat))), Math.max(1800, ((zone && zone.r) || 0) * 1.15)), islandBox); };')

# 5. Lists of names: "A, B & C", never "A & B & C".
_v43_and = html.count('.join(" & ")')
if _v43_and < 10:
    fail(f"[v43] expected the name lists joined with \" & \", found {_v43_and}")
html = html.replace('.join(" & ")', '.reduce(shAndJoin, "")')

# 8. The legacy grade colours become the locked ones (the tokens follow Day and Night).
rep("v43 grade letters",
    '.g-A { --sc: #34c759; } .g-B { --sc: #30b0c7; } .g-C { --sc: #007aff; } .g-D { --sc: #ff9500; } .g-E, .g-F { --sc: #ff3b30; }',
    '.g-A { --sc: var(--grade-good); } .g-B { --sc: #30b0c7; } .g-C { --sc: #007aff; } .g-D { --sc: var(--grade-watch); } .g-E, .g-F { --sc: var(--grade-support); }')
rep("v43 early dismissal",
    '.tt-block.early { --c: #ff3b30; background: repeating-linear-gradient(135deg, color-mix(in srgb, #ff3b30 12%, transparent), color-mix(in srgb, #ff3b30 12%, transparent) 6px, transparent 6px, transparent 12px); }',
    '.tt-block.early { --c: var(--grade-support); background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--grade-support) 12%, transparent), color-mix(in srgb, var(--grade-support) 12%, transparent) 6px, transparent 6px, transparent 12px); }')
rep("v43 on switch", '.switch:checked { background: #34c759; }', '.switch:checked { background: var(--grade-good); }')

rep("v43 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v43_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v43 CSS", "\n" + _v42_css + "</style>\n\n<header", "\n" + _v43_css + "\n" + _v42_css + "</style>\n\n<header")
log.append(f"v43: Stage 1 Checkpoint 1 fixes ({_v43_and} name lists, @Helm in the top bar, the term state, finite map view box)")
