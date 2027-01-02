# Master fix Checkpoint 2 (owner's "MASTER FIX PROMPT", Saturday 2 January 2027): whole-app centring and alignment.
# Run by build-polished-demo.py (exec) after Checkpoint 1. It rewrites the built copy only. See the comments in
# demo-parts/cp2.js and demo-parts/cp2.css.
_cp2_js = open(os.path.join(PARTS, "cp2.js"), encoding="utf-8").read()
_cp2_css = open(os.path.join(PARTS, "cp2.css"), encoding="utf-8").read()
if "</script" in _cp2_js.lower() or "</style" in _cp2_css.lower():
    fail("[cp2] a part closes its own tag")
for _w in ("seamless", "empower", "unlock", "robust", "leverage", "actionable", "data-driven", "solutions", "\u2014"):
    if _w in _cp2_js.lower() or _w in _cp2_css.lower():
        fail(f"[cp2] cp2 uses a word or dash the owner does not allow: {_w!r}")
# The top bar's school name (v36) is set again on every update; it now counts the name cp2.js fitted as the
# same name, so the shorter name that fits stays.
rep("cp2 v36 school name", 'if (n.textContent !== name) n.textContent = name;',
    'if ((n.dataset.cp2Set === n.textContent ? n.dataset.cp2Full : n.textContent) !== name) n.textContent = name;')
rep("cp2 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _cp2_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("cp2 CSS", "\n</style>\n\n<header", "\n" + _cp2_css + "</style>\n\n<header")
log.append("cp2: master fix Checkpoint 2, alignment (avatar ink centring, 36 px family column, 44 px header, cap glyph, names that fit)")
