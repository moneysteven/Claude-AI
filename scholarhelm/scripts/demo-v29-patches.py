# V29, Checkpoint 5 of the owner's FINAL LOCKED DESIGN prompt (27 December 2026): SCREEN 3, Progress,
# with the solid-colour Term Momentum Ring, the legend from the school's cut-offs, Green / Orange / Red
# subject bars, the Teacher Spotlight and the subject sheet with weak topics. Run by
# build-polished-demo.py (exec) after the V28 pass. It never edits the owner's original file; it
# rewrites the built copy.
#  1. v29.css is the very last layer of the stylesheet. v29.js is the last R5 part (listed in
#     build-polished-demo.py).

_v29_css = open(os.path.join(PARTS, "v29.css"), encoding="utf-8").read()
if "</style" in _v29_css.lower():
    fail("[v29 CSS] the part closes its own tag")
rep("v29 CSS", "\n</style>\n\n<header", "\n" + _v29_css + "</style>\n\n<header")
#  2. The report card's marks, average and attendance show the band's colour and word (v29Mark).
rep("v29 report card marks", "<td>${m.term}%</td><td><span class=\"grade ${gcls(m.term)}\">", "<td>${v29Mark(m.term)}</td><td><span class=\"grade ${gcls(m.term)}\">")
rep("v29 report card average", "<div><span>Average</span><b>${avg}% · ${letter(avg)}</b></div>", "<div><span>Average</span><b>${v29Mark(avg)} · ${letter(avg)}</b></div>")
rep("v29 report card attendance", "<div><span>Attendance</span><b>${present}%${attLateV10(k)", "<div><span>Attendance</span><b>${v29Mark(present, \"attendance\")}${attLateV10(k)")
