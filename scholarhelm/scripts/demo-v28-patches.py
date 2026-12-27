# V28, Checkpoint 4 of the owner's FINAL LOCKED DESIGN prompt (27 December 2026): SCREEN 2, the Live
# Map, My Bus Zone, the Settings bus switch and the Bus Driver role removed. Run by
# build-polished-demo.py (exec) after the V27 pass. It never edits the owner's original file; it
# rewrites the built copy.
#  1. v28.css is the very last layer of the stylesheet. v28.js is the last R5 part (listed in
#     build-polished-demo.py).
#  2. The map gets three small additions it needs to place more than one bus: place(el, loc) and
#     ovEl() on the map, and onCommit, called when the map comes to rest.
#  3. Owner's decision "Own school's buses": the Bus tab lists every bus of the child's own school
#     (the child's bus first), never another school's; the other routes are not drawn (privacy:
#     only the selected bus's route shows).
#  4. Demo buses: the main high school has three, the second high school four, on real roads.

_v28_css = open(os.path.join(PARTS, "v28.css"), encoding="utf-8").read()
if "</style" in _v28_css.lower():
    fail("[v28 CSS] the part closes its own tag")
rep("v28 CSS", "\n</style>\n\n<header", "\n" + _v28_css + "</style>\n\n<header")
rep("v28 map onCommit", "      prefill();\n      if (last) api.setBus(last);\n    }\n",
    "      prefill();\n      if (last) api.setBus(last);\n      if (api.onCommit) api.onCommit(); // V28: the other buses and the stop follow the map\n    }\n")
rep("v28 map place", "      camW() { return cam.w; },\n",
    "      camW() { return cam.w; },\n"
    "      // V28: place any marker in the map's moving layer at a latitude and longitude.\n"
    "      place(el, loc) { const [l, t] = pctXY(X(loc.lng), Y(loc.lat)); el.style.transform = `translate3d(${((l / 100) * size.w).toFixed(2)}px, ${((t / 100) * size.h).toFixed(2)}px, 0)`; },\n"
    "      ovEl() { return ov; },\n")
rep("v28 own school's buses",
    "    return own.length ? own : sid ? buses.filter((b) => b.schoolId === sid && bzInParish(b)) : [];\n  };",
    "    // V28 (owner's decision, 27 December 2026): every bus of the child's own school, the child's bus first.\n"
    "    return sid ? [...own.filter((b) => b.schoolId === sid), ...buses.filter((b) => b.schoolId === sid && bzInParish(b) && !own.includes(b))] : own;\n  };")
rep("v28 only the selected route", "alts = bzList().filter((x) => x && x.id !== b.id",
    "alts = [].filter((x) => x && x.id !== b.id") # V28: only the selected bus's route is drawn
rep("v28 demo buses on real roads", '[["dhs", ["bus1", "bus2"]], ["DWH", ["wbus5"]]].forEach',
    '[["dhs", ["bus1", "bus2", "bus3"]], ["DWH", ["wbus5", "wbus6", "wbus7", "wbus8"]]].forEach')
_fn = "Each version has its own sign-in, so a student can't open the parent, teacher or driver version."
if _fn in html:
    rep("v28 no driver in the footnote", _fn, "Each version has its own sign-in, so a student can't open the parent or teacher version.", count=html.count(_fn))
