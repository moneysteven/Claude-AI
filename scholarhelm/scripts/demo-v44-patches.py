# V44, the cap glyph (owner, Thursday 31 December 2026: "Undo the green rounded-square graduation cap tile
# ... Use a simple graduation cap glyph"). Run by build-polished-demo.py (exec) after the earlier layers.
# It never edits the owner's original file; it rewrites the built copy:
#  - v44.js puts a plain solid graduation cap (the same drawing as the real app's CapGlyph) before
#    "ScholarHelm JA" in the top bar pill, hidden on screens that already show the big app icon;
#  - v44.css makes the pill snug (12 px each side, as tall as the Settings button) and styles the cap.
# The tab icon and the home screen icon are the owner's picture, unchanged.
_v44_js = open(os.path.join(PARTS, "v44.js"), encoding="utf-8").read()
_v44_css = open(os.path.join(PARTS, "v44.css"), encoding="utf-8").read()
if "</script" in _v44_js.lower() or "</style" in _v44_css.lower():
    fail("[v44] a part closes its own tag")
rep("v44 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v44_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v44 CSS", "\n</style>\n\n<header", "\n" + _v44_css + "</style>\n\n<header")
log.append("v44: the cap glyph before \"ScholarHelm JA\" in the top bar pill (hidden beside the big app icon)")
