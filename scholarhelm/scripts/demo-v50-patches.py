# V50, Stage 2 Checkpoints 2 and 3 of the owner's all-in-one prompt (Friday 1 January 2027). Run by
# build-polished-demo.py (exec) after V49. It never edits the owner's original file; it rewrites the built copy:
#  Checkpoint 2 (readability and the section system): small uppercase section headers with a count or an
#   action, 34 px line icon badges, half-pixel hairlines, Today at a glance / Needs your attention / Teacher
#   spotlight on Parent Home, stat pills and a Subjects card on Progress, message preview rows for teachers,
#   and "How this works" accordions on Settings and People. Screen titles stay 22 px (decisions 340 and 343).
#  Checkpoint 3 (store launch): alert choices and quiet hours, meeting times as grouped pills, Uniform and
#   booklist, the student ID card, the revision checklist, scheduled and urgent class notices with read
#   counts, and the report comment bank. See the comments in demo-parts/v50.js.
_v50_js = open(os.path.join(PARTS, "v50.js"), encoding="utf-8").read()
_v50_css = open(os.path.join(PARTS, "v50.css"), encoding="utf-8").read()
if "</script" in _v50_js.lower() or "</style" in _v50_css.lower():
    fail("[v50] a part closes its own tag")
for _w in ("seamless", "empower", "unlock", "robust", "leverage", "actionable", "data-driven", "\u2014"):
    if _w in _v50_js.lower():
        fail(f"[v50] v50.js uses a word or dash the owner does not allow: {_w!r}")

rep("v50 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v50_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v50 CSS", "\n</style>\n\n<header", "\n" + _v50_css + "</style>\n\n<header")
log.append("v50: Stage 2 Checkpoints 2 and 3 (section system, glance, pills, accordions; alert choices, booklist, ID card, revision, class notices, comment bank)")
