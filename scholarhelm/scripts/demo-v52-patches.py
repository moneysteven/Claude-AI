# V52, the owner's decisions of Friday 1 January 2027 on the ID card and School setup. Run by
# build-polished-demo.py (exec) after V51. It never edits the owner's original file; it rewrites the built copy:
#  1. Card corners stay at 24 px.
#  2. The student's ID card shows a school-only ID code (ID-XXXX-XXXX-XXXX) as a QR for attendance, library,
#     canteen and gate check-in, never the parent-linking QR. It can never link a parent; the admin reissues it.
#  3. Uniform, booklist and PEP/CSEC/CAPE topics keep the "[Owner to fill in: ...]" placeholders and the school
#     admin adds, edits and removes them in School setup (with Lost cards and Reissue ID code).
#  4. A parent sees each child's ID card with no QR or code, and reports it lost (confirm, then a receipt).
# See the comments in demo-parts/v52.js.
_v52_js = open(os.path.join(PARTS, "v52.js"), encoding="utf-8").read()
_v52_css = open(os.path.join(PARTS, "v52.css"), encoding="utf-8").read()
if "</script" in _v52_js.lower() or "</style" in _v52_css.lower():
    fail("[v52] a part closes its own tag")
for _w in ("seamless", "empower", "unlock", "robust", "leverage", "actionable", "data-driven", "solutions", "\u2014"):
    if _w in _v52_js.lower() or _w in _v52_css.lower():
        fail(f"[v52] v52 uses a word or dash the owner does not allow: {_w!r}")

# The student's Me row now describes the school ID, not the parent code.
rep("v52 me row", '["v50id", "id", "Student ID card", "Your school ID with your QR code"]', '["v50id", "id", "Student ID card", "Your school ID with its QR for check-in"]')
rep("v52 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v52_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v52 CSS", "\n</style>\n\n<header", "\n" + _v52_css + "</style>\n\n<header")
log.append("v52: the school ID code on the student card, the family ID card with Report lost, School setup (uniform, booklist, exam topics, lost cards)")
