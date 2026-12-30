# V39, the school gate pin (owner, Wednesday 30 December 2026: "Build gate pin screen"). Run by
# build-polished-demo.py (exec) after V38. It never edits the owner's original file; it rewrites the
# built copy.
#  - The preview's map learns to say where its middle is (centreLL), so the gate pin is read from the
#    map exactly, as the real app reads MapLibre's centre.
#  - v39.js (the "School gate pin" row in School settings, the admin's prompt on the school's map when
#    the pin is approximate or missing, and the gate pin screen) runs last of the parts; v39.css is
#    the very last layer.
_v39_js = open(os.path.join(PARTS, "v39.js"), encoding="utf-8").read()
_v39_css = open(os.path.join(PARTS, "v39.css"), encoding="utf-8").read()
if "</script" in _v39_js.lower() or "</style" in _v39_css.lower():
    fail("[v39] a part closes its own tag")
rep("v39 map centre",
    "      camW() { return cam.w; },\n",
    "      camW() { return cam.w; },\n"
    "      // V39: the latitude and longitude in the middle of the view (the gate pin screen reads it).\n"
    "      centreLL() { return { lat: lat0 - (cam.y0 + cam.h / 2) / ky, lng: lng0 + (cam.x0 + cam.w / 2) / kx }; },\n")
rep("v39 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v39_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v39 CSS", "\n</style>\n\n<header", "\n" + _v39_css + "</style>\n\n<header")
log.append("v39: the school gate pin (School settings row, the admin's map prompt, the screen)")
