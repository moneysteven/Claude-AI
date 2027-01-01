# V54, the owner's request of Friday 1 January 2027 on the tab bar: "smooth iOS gliding, no glitch, only 60 fps".
# Run by build-polished-demo.py (exec) after V52 (V53 is kept for Stage 4). It rewrites the built copy only:
# one glass capsule glides between the tabs with transform only, starting on touch. See demo-parts/v54.js.
_v54_js = open(os.path.join(PARTS, "v54.js"), encoding="utf-8").read()
_v54_css = open(os.path.join(PARTS, "v54.css"), encoding="utf-8").read()
if "</script" in _v54_js.lower() or "</style" in _v54_css.lower():
    fail("[v54] a part closes its own tag")
for _w in ("seamless", "empower", "unlock", "robust", "leverage", "actionable", "data-driven", "solutions", "\u2014"):
    if _w in _v54_js.lower() or _w in _v54_css.lower():
        fail(f"[v54] v54 uses a word or dash the owner does not allow: {_w!r}")
rep("v54 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v54_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v54 CSS", "\n</style>\n\n<header", "\n" + _v54_css + "</style>\n\n<header")
log.append("v54: one glass capsule glides between the tabs (transform only, starts on touch)")
