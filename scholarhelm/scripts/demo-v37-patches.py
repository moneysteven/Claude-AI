# V37, @Helm, the school assistant (owner, 29 December 2026, its own checkpoint). Run by
# build-polished-demo.py (exec) after the V35 pass (and after V36 when it is there).
# It never edits the owner's original file; it rewrites the built copy.
#  v37.js (the floating "@Helm" button, "@Helm" typed in a box, the glass sheet with demo answers
#  built from the preview's own data) runs last of the parts; v37.css is the very last layer.
_v37_js = open(os.path.join(PARTS, "v37.js"), encoding="utf-8").read()
_v37_css = open(os.path.join(PARTS, "v37.css"), encoding="utf-8").read()
if "</script" in _v37_js.lower() or "</style" in _v37_css.lower():
    fail("[v37] a part closes its own tag")
rep("v37 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v37_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v37 CSS", "\n</style>\n\n<header", "\n" + _v37_css + "</style>\n\n<header")
