# V48, the Board Pack, the Map and the count-up (owner, Thursday 31 December 2026: "Part 1 Board Pack remodel,
# Part 2 Map redesign, Part 3 Count-up animations"). Run by build-polished-demo.py (exec) after V47.
# It never edits the owner's original file; it rewrites the built copy:
#  - v48.js: one shared count-up (v48Animate) for the V24 numbers, the Progress ring and subjects and the
#    Board Pack; the new Board Pack (cover, four key numbers, numbered glass section cards, downloads off,
#    Copy summary); the Map's warm colours, hills, teardrop pin, glass button column, capsule and sheet;
#  - v48.css: the same look as the real app (app/src/styles.css "The Board Pack", bus/livemap.css).
_v48_js = open(os.path.join(PARTS, "v48.js"), encoding="utf-8").read()
_v48_css = open(os.path.join(PARTS, "v48.css"), encoding="utf-8").read()
if "</script" in _v48_js.lower() or "</style" in _v48_css.lower():
    fail("[v48] a part closes its own tag")
# The V29 Progress count hands over to the shared count-up (the ring and the rows move with it).
rep("v48 progress count", "    if (n && target != null && !reduced) {\n      const t0 = performance.now(), dur = 900;",
    "    S.v48enter = target; // V48 counts the ring and number itself (read after the draw, when it is set)\n    if (n && target != null && !reduced && !window.__v48) {\n      const t0 = performance.now(), dur = 900;")
rep("v48 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v48_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v48 CSS", "\n</style>\n\n<header", "\n" + _v48_css + "</style>\n\n<header")
log.append("v48: the Board Pack (cover, key numbers, section cards), the Map (warm style, pin, glass controls, sheet), one count-up")
