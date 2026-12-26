# V25, Stage 4 of the owner's master prompt (26 December 2026): "PARISH, SCHOOL AND THE REAL
# JAMAICA MAP". Run by build-polished-demo.py (exec) after the V24 pass, so it sees the whole
# page. It never edits the owner's original file; it rewrites the built copy.
#
#  1. School list clean-up, where the list is built (after the confirmed spots are merged):
#     - names fixed only where the right spelling or capitals are clear (V25_NAME_FIXES);
#     - entries of type "unknown" that are not schools (colleges, institutes, an unnamed
#       "Pre-School" entry) are hidden from every school picker (V25_NOT_SCHOOLS);
#     - schools with no pin are marked noPin: listed with "Location not confirmed", never placed.
#     The owner's lists (names not fixed, entries hidden) are in docs/OWNER-DECISIONS.md.
#  2. The map: the school's marker sits at the school's own coordinates with its full name
#     (v25SchoolMk); a school with no pin gets a note instead (v25NoPinNote); every map opens
#     on the school at street zoom (v25Open), including the driver's and the older bus screens.
#  3. The credits read exactly as the owner wrote them.
#  4. v25.css is the very last layer of the stylesheet.

V25_NAME_FIXES = [
    # [parish, name in the data, fixed name]: capitals, a missing full stop or apostrophe, the town's spelling.
    ["POR", "port Antonio infant", "Port Antonio Infant"],
    ["STA", "Caribbean School Of Architecture", "Caribbean School of Architecture"],
    ["STA", "Fundaciones preparatory", "Fundaciones Preparatory"],
    ["STA", "Professional Development Institute (Girl's Town)", "Professional Development Institute (Girls' Town)"],
    ["STC", "time and patience basic school", "Time and Patience Basic School"],
    ["STC", "Juan De Bolas Primary", "Juan de Bolas Primary"],
    ["STE", "Salvation Army school", "Salvation Army School"],
    ["STE", "Junction Kinder-prep", "Junction Kinder-Prep"],
    ["STN", "St Christophers' School for the Deaf", "St. Christopher's School for the Deaf"],
    ["STT", "Georgia basic school", "Georgia Basic School"],
    ["STT", "Mt Lebanus Basic school", "Mt. Lebanus Basic School"],
    ["WML", "Savanna La Mar Infant School", "Savanna-la-Mar Infant School"],
    ["WML", "Savanna La Mar Primary School", "Savanna-la-Mar Primary School"],
    ["WML", "St Hope Preparatory School", "St. Hope Preparatory School"],
    ["STJ", "N.E.S.T Prep", "N.E.S.T. Prep"],
]
V25_NOT_SCHOOLS = [
    # [parish, name (after the fixes above)]: type "unknown" entries that are colleges or
    # training institutes for adults, not schools a parent or student picks; and one entry
    # with no name ("Pre-School"), which cannot be matched to a school.
    ["KGN", "Alpha Institute"],
    ["STA", "Caribbean School of Architecture"],
    ["STA", "Institute of International Recognized Qualifications"],
    ["STA", "Institute of Management Science"],
    ["STA", "Professional Development Institute (Girls' Town)"],
    ["STA", "Vector Technology Institute"],
    ["STA", "Vocational Training Development Institute"],
    ["STE", "All American Institute of Medical Sciences"],
    ["STA", "Pre-School"],
]


def _v25_js_list(rows):
    import json as _json
    return _json.dumps(rows, ensure_ascii=False)


rep("v25 school list clean-up", "  const TYPE_LABEL = { high: \"High school\",",
    "  // V25 (Stage 4, 26 December 2026): school list clean-up, without inventing positions or names.\n"
    "  // Names are fixed only where the right one is clear; non-school entries are hidden from every\n"
    "  // school picker (dupOf \"notschool\", like the unnamed entries above); a school with no pin is\n"
    "  // marked noPin and is never placed on the map (scripts/demo-v25-patches.py).\n"
    "  (() => {\n"
    f"    const FIX = {_v25_js_list(V25_NAME_FIXES)}, NOT = {_v25_js_list(V25_NOT_SCHOOLS)};\n"
    "    FIX.forEach(([pc, from, to]) => { const hit = SCHOOLS.filter((x) => x.parish === pc && x.name === from); if (hit.length !== 1) throw new Error(\"V25 name fix: \" + from); hit[0].oldName = hit[0].oldName || from; hit[0].name = to; });\n"
    "    NOT.forEach(([pc, n]) => { const hit = SCHOOLS.filter((x) => x.parish === pc && x.name === n && x.type === \"unknown\"); if (hit.length !== 1) throw new Error(\"V25 not a school: \" + n); hit[0].notSchool = true; hit[0].dupOf = hit[0].dupOf || \"notschool\"; });\n"
    "    SCHOOLS.forEach((x) => { if (![\"dhs\", \"dps\", \"DWH\"].includes(x.id) && !(isFinite(x.lat) && isFinite(x.lng) && x.lat)) x.noPin = true; });\n"
    "  })();\n"
    "  const TYPE_LABEL = { high: \"High school\",")

# 3. The credit for the school list, word for word, wherever it was shortened.
rep("v25 school list credit", "School list and locations © OpenStreetMap contributors.</p>",
    "School list and locations © OpenStreetMap contributors and the Ministry of Education school list.</p>", count=2)

# 2. The school's marker and the no-pin note.
rep("v25 school marker", '<span class="schoolmk" data-ll="${end[0]},${end[1]}"><i></i>${esc(school.short || "School")}</span>',
    '${v25SchoolMk(school) /* V25: at the school\'s own coordinates, with its name; none when it has no pin */}')
rep("v25 no-pin note", '<span class="map-note">${OSM_ROADS ? "Roads © OpenStreetMap · " : ""}Borders: geoBoundaries (CC BY 4.0)</span>`;',
    '<span class="map-note">${OSM_ROADS ? "Roads © OpenStreetMap · " : ""}Borders: geoBoundaries (CC BY 4.0)</span>${v25NoPinNote(school)}`;')
# Every map opens on the school at street zoom: the public bus view, the driver, the older parent view.
rep("v25 public bus map opens on the school",
    'S.map = makeMap(host, b, st, { lat: st.lat, lng: st.lng, r: 1 }, () => {}, null); requestAnimationFrame(() => { if (S.map) { if (S.trip && S.trip.busId === b.id) S.map.setBus(seenLoc()); S.map.setView("route", 900); } }); }',
    'S.map = makeMap(host, b, st, { lat: st.lat, lng: st.lng, r: 1 }, () => {}, null); requestAnimationFrame(() => { if (S.map) { if (S.trip && S.trip.busId === b.id) S.map.setBus(seenLoc()); v25Open(S.map, schoolById(b.schoolId), host); } }); }')
rep("v25 driver map opens on the school",
    'S.map = makeMap(host, b, st, { lat: st.lat, lng: st.lng, r: 1 }, () => {}, null); requestAnimationFrame(() => { if (S.map) { S.map.setBus(busLoc()); S.map.setView("route", 900); } }); }',
    'S.map = makeMap(host, b, st, { lat: st.lat, lng: st.lng, r: 1 }, () => {}, null); requestAnimationFrame(() => { if (S.map) { S.map.setBus(busLoc()); v25Open(S.map, schoolById(b.schoolId), host); } }); }')
rep("v25 older parent map opens on the school",
    '    if (S.mapView === "route") { const m = S.map; setTimeout(() => S.map === m && !m.touched && S.mapView === "route" && m.setView("route"), 650); }',
    '    { const m = S.map; requestAnimationFrame(() => S.map === m && !m.touched && v25Open(m, schoolById(b.schoolId), $("#pv-map"))); } // V25: on the school, at street zoom')

# 4. The very last stylesheet layer.
_v25_css = open(os.path.join(PARTS, "v25.css"), encoding="utf-8").read()
if "</style" in _v25_css.lower():
    fail("[v25 CSS] the part closes its own tag")
rep("v25 CSS", "\n</style>\n\n<header", "\n" + _v25_css + "</style>\n\n<header")

# The parish name on the map sits at the middle of the parish's area. It was the average of the
# border's points, which crowd along the coast (St. James's name sat on Montego Bay, Clarendon's
# in the sea), so zoomed out the parish name was hidden behind the school's own label.
rep("v25 parish name at the middle of the parish",
    "const centre = (ring) => [ring.reduce((a, q) => a + q[1], 0) / ring.length, ring.reduce((a, q) => a + q[0], 0) / ring.length];",
    "const centre = (ring) => { let A = 0, cx = 0, cy = 0; for (let i = 0; i < ring.length; i++) { const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % ring.length], c = x0 * y1 - x1 * y0; A += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c; } return Math.abs(A) > 1e-9 ? [cy / (3 * A), cx / (3 * A)] : [ring.reduce((a, q) => a + q[1], 0) / ring.length, ring.reduce((a, q) => a + q[0], 0) / ring.length]; }; // V25: middle of the area")
