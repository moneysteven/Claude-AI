# V34, Checkpoint 6 of the FINAL LOCKED DESIGN prompt (owner, Monday 28 December 2026): "FIX THESE
# KNOWN BUGS", and the owner-approved parent link slip. Run by build-polished-demo.py (exec) after the
# V33 pass. It never edits the owner's original file; it rewrites the built copy.
#  1. The 2 missing Westmoreland school pins, at the community coordinates the owner sent with the
#     final design prompt (docs/design/reference/README.md), marked approximate until a school admin
#     sets the exact gate pin. Set where the school list is cleaned up (the V25 pass), before schools
#     with no position are marked "Location not confirmed". No other pin could be tightened: no
#     approximate school has a matching exact entry in the bundled lists (see the change notes).
#  2. Stop names, student IDs and Tia's status are fixed at their source layers (live.js, v11.js,
#     v13.js, v22.js).
#  3. v34.js (the school admin's "Print parent link slip") runs last of the parts; v34.css is the very
#     last layer of the stylesheet.

V34_OWNER_PINS = [
    # [parish, name in the list, lat, lng, town]: the owner's message of 26 December 2026.
    ["WML", "Cairn Curran Primary", 18.22804, -78.01220, "Cairn Curran"],
    ["WML", "Chantilly Primary", 18.21392, -77.97214, "Lennox Bigwoods"],
]
rep("v34 owner pins",
    "    SCHOOLS.forEach((x) => { if (![\"dhs\", \"dps\", \"DWH\"].includes(x.id) && !(isFinite(x.lat) && isFinite(x.lng) && x.lat)) x.noPin = true; });\n",
    f"    // V34 (Checkpoint 6): the owner's community coordinates for the two Westmoreland primaries with no pin.\n"
    f"    {_v25_js_list(V34_OWNER_PINS)}.forEach(([pc, n, la, ln, town]) => {{ const hit = SCHOOLS.filter((x) => x.parish === pc && x.name === n); if (hit.length !== 1) throw new Error(\"V34 pin: \" + n); if (isFinite(hit[0].lat) && hit[0].lat) throw new Error(\"V34 pin already set: \" + n); Object.assign(hit[0], {{ lat: la, lng: ln, town: hit[0].town || town, approx: true, exact: false, located: \"community\", pinSource: \"Owner, 26 December 2026 (community coordinates)\" }}); }});\n"
    "    SCHOOLS.forEach((x) => { if (![\"dhs\", \"dps\", \"DWH\"].includes(x.id) && !(isFinite(x.lat) && isFinite(x.lng) && x.lat)) x.noPin = true; });\n")

_v34_js = open(os.path.join(PARTS, "v34.js"), encoding="utf-8").read()
_v34_css = open(os.path.join(PARTS, "v34.css"), encoding="utf-8").read()
if "</script" in _v34_js.lower() or "</style" in _v34_css.lower():
    fail("[v34] a part closes its own tag")
rep("v34 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v34_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v34 CSS", "\n</style>\n\n<header", "\n" + _v34_css + "</style>\n\n<header")
