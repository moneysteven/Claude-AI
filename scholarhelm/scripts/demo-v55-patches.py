# V55, Helm AI chat Part 1 of the owner's "HELM AI CHAT SCREEN" prompt (Friday 1 January 2027): the message box.
# Run by build-polished-demo.py (exec) after V54. It never edits the owner's original file; it rewrites the built
# copy. The Helm AI sheet's one-line question box, the "Try asking" list and the V53 "Voice mode" and "Read a notice
# or booklist" buttons give way to the app's message box (app/src/helm/composer/): a growing glass bar, the "+" menu,
# attachment chips, on-phone scan, photos drawn again without EXIF, Word and text read on the phone, tap to dictate,
# Send that turns into Stop, and chips by role and time of day. See the comments in demo-parts/v55.js.
_v55_js = open(os.path.join(PARTS, "v55.js"), encoding="utf-8").read()
_v55_css = open(os.path.join(PARTS, "v55.css"), encoding="utf-8").read()
if "</script" in _v55_js.lower() or "</style" in _v55_css.lower():
    fail("[v55] a part closes its own tag")
for _w in ("seamless", "empower", "unlock", "robust", "leverage", "actionable", "data-driven", "solutions", "\u2014"):
    if _w in _v55_js.lower() or _w in _v55_css.lower():
        fail(f"[v55] v55 uses a word or dash the owner does not allow: {_w!r}")
rep("v55 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v55_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v55 CSS", "\n</style>\n\n<header", "\n" + _v55_css + "</style>\n\n<header")
log.append("v55: Helm AI chat Part 1, the message box (grows to 6 lines, + menu, attachments, scan, dictation, Send and Stop, chips)")
