# V27, Checkpoint 3 of the owner's FINAL LOCKED DESIGN prompt (27 December 2026): SCREEN 1, the
# parent's Home ("The Living School Day" + live registration). Run by build-polished-demo.py (exec)
# after the V26 pass. It never edits the owner's original file; it rewrites the built copy.
#  1. v27.css is the very last layer of the stylesheet. v27.js is the last R5 part (listed in
#     build-polished-demo.py).
#  2. Parents always keep the Map tab (Home, Map, Progress, Notes), as in the real app: the dock no
#     longer drops it when no child rides a bus (the map says so instead).

_v27_css = open(os.path.join(PARTS, "v27.css"), encoding="utf-8").read()
if "</style" in _v27_css.lower():
    fail("[v27 CSS] the part closes its own tag")
rep("v27 CSS", "\n</style>\n\n<header", "\n" + _v27_css + "</style>\n\n<header")
rep("v27 parents keep Map", '(S.role === "parent" && !myKids().some((k) => k.busId))', '(false /* v27: parents keep the Map tab */)')
