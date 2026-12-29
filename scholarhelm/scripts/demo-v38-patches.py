# V38, four small fixes (owner, Tuesday 29 December 2026: "Fix those"). Run by build-polished-demo.py
# (exec) after V37. It never edits the owner's original file; it rewrites the built copy.
#  - The map's school pin is the school building from the top bar, not a shield with a tick.
#  - A primary parent's Map tab shows the real map on their own school (no "No school bus" card).
#  - An approximate pin says "Approximate location" on the pin.
#  v38.js runs last of the parts; v38.css is the very last layer.
_v38_js = open(os.path.join(PARTS, "v38.js"), encoding="utf-8").read()
_v38_css = open(os.path.join(PARTS, "v38.css"), encoding="utf-8").read()
if "</script" in _v38_js.lower() or "</style" in _v38_css.lower():
    fail("[v38] a part closes its own tag")
# The map knows the primary parent's school (their children's primary school, the "dps" slot) and
# opens on the Map tab for them. Only their own school: nothing else changes for anyone else.
rep("v38 map school (primary parent)",
    '    if (S.role === "parent" && signedIn("parent")) { const ks = myKids(), k = ks.find((x) => x.id === S.curKid) || ks[0]; return k ? k.schoolId : null; }\n',
    '    if (S.role === "parent" && signedIn("parent")) { const ks = myKids(), k = ks.find((x) => x.id === S.curKid) || ks[0]; return k ? k.schoolId : null; }\n'
    '    if (S.role === "pparent" && prMeParent() && schoolById(PRIM_SCHOOL.id)) return PRIM_SCHOOL.id; // V38: a primary family\'s own school\n')
rep("v38 map tab (primary parent)",
    'const bzActive = () => S.tab === "bus" && (S.role === "parent" || S.role === "student") && signedIn(S.role) && !!bzSchoolId();',
    'const bzActive = () => ((S.tab === "bus" && (S.role === "parent" || S.role === "student") && signedIn(S.role)) || (S.tab === "v27map" && S.role === "pparent" && !!prMeParent())) && !!bzSchoolId();')
rep("v38 live school pin",
    'pin.innerHTML = `<i aria-hidden="true">${V33_SHIELD}</i><b>${esc(sc.name)}</b>`;',
    'v38Pin(pin, sc);')
rep("v38 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v38_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v38 CSS", "\n</style>\n\n<header", "\n" + _v38_css + "</style>\n\n<header")
log.append("v38: school building map pin, the map for primary families, approximate pin note")
