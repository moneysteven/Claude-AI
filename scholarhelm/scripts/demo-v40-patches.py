# V40, "Use my location" on the school gate pin (owner, Wednesday 30 December 2026: "Add location
# button"; decision 338). Run by build-polished-demo.py (exec) after V39. It never edits the owner's
# original file; it rewrites the built copy.
#  - v40.js (the "Use my location" button under the gate pin map: the browser's location once, only on
#    the tap; the map moves there; outside Jamaica, refused or unavailable say so in plain words) runs
#    last of the parts; v40.css is the very last layer.
_v40_js = open(os.path.join(PARTS, "v40.js"), encoding="utf-8").read()
_v40_css = open(os.path.join(PARTS, "v40.css"), encoding="utf-8").read()
if "</script" in _v40_js.lower() or "</style" in _v40_css.lower():
    fail("[v40] a part closes its own tag")
if "watchPosition" in _v40_js:
    fail("[v40] the location is read once, never watched")
rep("v40 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v40_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v40 CSS", "\n</style>\n\n<header", "\n" + _v40_css + "</style>\n\n<header")
log.append("v40: \"Use my location\" on the school gate pin (read once, only on the tap)")
