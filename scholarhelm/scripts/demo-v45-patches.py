# V45, the alignment pass (owner, Thursday 31 December 2026: "Do an alignment pass across the WHOLE app. Do
# not change colours, layout, wording or features, only centring and alignment."). Run by
# build-polished-demo.py (exec) after the earlier layers. It never edits the owner's original file; it
# rewrites the built copy:
#  - v45.js gives every initials avatar the real app's true centre (letters in their own span, trimmed to
#    the capitals, 40% of the circle) and puts the map's parish tag words in a span;
#  - v45.css is the same centring as the real app: avatars and the even gold ring, the small school
#    building, the tab bar labels, the header pills, @Helm, the child switcher, the day pill, the parish tag
#    and the Progress ring's number.
_v45_js = open(os.path.join(PARTS, "v45.js"), encoding="utf-8").read()
_v45_css = open(os.path.join(PARTS, "v45.css"), encoding="utf-8").read()
if "</script" in _v45_js.lower() or "</style" in _v45_css.lower():
    fail("[v45] a part closes its own tag")
rep("v45 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v45_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v45 CSS", "\n</style>\n\n<header", "\n" + _v45_css + "</style>\n\n<header")
log.append("v45: the alignment pass (one true centre for avatars, icons and pills)")
