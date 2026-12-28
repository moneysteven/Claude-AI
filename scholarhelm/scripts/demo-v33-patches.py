# V33 (owner, Monday 28 December 2026): the Map tab only. "A clean, real, live interactive map of
# Jamaica with accurate roads, towns, parishes, and school pins, with NO fake moving buses and NO
# fake bus routes for now." Run by build-polished-demo.py (exec) after the V31 pass. It never edits
# the owner's original file; it rewrites the built copy.
#  1. MapLibre GL JS 6.23.1 (BSD-3-Clause, the same version as the real app) is bundled from the
#     npm package, checked against vendor/SHA256SUMS, kept as text and started only when the free
#     OpenFreeMap tile host answers (no CDN). Its stylesheet goes in the head.
#  2. v33.js runs last of the parts (after v31.js), inside the app's closure: the Map tab shows the
#     school only, with Recentre and the quiet Bus tracking note. The demo buses stay in the file,
#     unused by the Map tab, until real GPS trackers exist. v33.css is the very last layer.

ML_JS = vendor("maplibre-gl-6.23.1.mjs")
ML_WORKER = vendor("maplibre-gl-6.23.1-worker.mjs")
ML_CSS = vendor("maplibre-gl-6.23.1.css")
if "</style" in ML_CSS.lower():
    fail("[v33] the MapLibre stylesheet closes its own tag")
rep("v33 MapLibre inline", '<script type="text/plain" id="vendor-pdfjs">',
    '<script type="text/plain" id="vendor-maplibre">/* MapLibre GL JS 6.23.1, BSD-3-Clause licence (scripts/vendor/LICENSE-maplibre.txt). */\n' + ML_JS + '</script>\n'
    '<script type="text/plain" id="vendor-maplibre-worker">/* MapLibre GL JS 6.23.1 worker, BSD-3-Clause licence. */\n' + ML_WORKER + '</script>\n'
    '<script type="text/plain" id="vendor-pdfjs">')
rep("v33 MapLibre CSS", "<title>ScholarHelm JA</title>", "<title>ScholarHelm JA</title>\n<style id=\"vendor-maplibre-css\">/* MapLibre GL JS 6.23.1, BSD-3-Clause licence. */\n" + ML_CSS + "</style>")
_v33_js = open(os.path.join(PARTS, "v33.js"), encoding="utf-8").read()
_v33_css = open(os.path.join(PARTS, "v33.css"), encoding="utf-8").read()
if "</script" in _v33_js.lower() or "</style" in _v33_css.lower():
    fail("[v33] a part closes its own tag")
rep("v33 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v33_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v33 CSS", "\n</style>\n\n<header", "\n" + _v33_css + "</style>\n\n<header")
