# V26, Checkpoint 2 of the owner's FINAL LOCKED DESIGN prompt (26 December 2026). Run by
# build-polished-demo.py (exec) after the V25 pass, so it sees the whole page. It never edits the
# owner's original file; it rewrites the built copy.
#  1. v26.css is the very last layer of the stylesheet (Apple fonts, locked tokens, Liquid Glass
#     dock, solid grading colours). v26.js is the last R5 part (listed in build-polished-demo.py).
#  2. The older layers' hard-coded fonts and grading colours that a stylesheet layer cannot reach
#     (inline styles written by the screen code) are rewritten here.

_v26_css = open(os.path.join(PARTS, "v26.css"), encoding="utf-8").read()
if "</style" in _v26_css.lower():
    fail("[v26 CSS] the part closes its own tag")
rep("v26 CSS", "\n</style>\n\n<header", "\n" + _v26_css + "</style>\n\n<header")
# The board pack download uses the Apple stack too.
rep("v26 board pack font", '<body style="font-family:system-ui;', '<body style="font-family:-apple-system,BlinkMacSystemFont,&quot;SF Pro Text&quot;,sans-serif;')
# The analytics and attendance bars chose their own colours (70 / 55 and 90): v26Paint now sets them.
rep("v26 analytics bar", '<i style="width:${v}%;background:${v >= 70 ? "var(--green)" : v >= 55 ? "var(--orange)" : "var(--red)"}"></i>', '<i style="width:${v}%"></i>')
rep("v26 attendance by class bar", '<i style="width:${c.r}%;background:${c.r < 90 ? "var(--orange)" : "var(--green)"}"></i>', '<i style="width:${c.r}%"></i>')
