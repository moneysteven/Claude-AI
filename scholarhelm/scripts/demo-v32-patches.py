# V32 (owner, 28 December 2026): Bus settings, buses, GPS trackers and routes. Run by
# build-polished-demo.py (exec) after the V31 pass. It never edits the owner's original file; it
# rewrites the built copy.
#  1. v32.css is the very last layer of the stylesheet. v32.js is the last R5 part (listed in
#     build-polished-demo.py): the school admin's Buses list with tracker status, add, edit and
#     retire a bus, Add tracker with the secret shown once, Replace secret, Remove tracker, Unlock,
#     the route editor with stops placed on the map and a road line, and Bus settings. All
#     simulated with the preview's invented buses.

_v32_css = open(os.path.join(PARTS, "v32.css"), encoding="utf-8").read()
if "</style" in _v32_css.lower():
    fail("[v32 CSS] the part closes its own tag")
rep("v32 CSS", "\n</style>\n\n<header", "\n" + _v32_css + "</style>\n\n<header")
