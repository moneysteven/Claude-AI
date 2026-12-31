# V46, the sign-in look (owner, Thursday 31 December 2026: "Redesign ONLY the look and animation of the
# ScholarHelm JA sign-in screen (and the matching Forgot password and Set up your account screens). Do NOT
# change the sign-in flow or security"). Run by build-polished-demo.py (exec) after the earlier layers.
# It never edits the owner's original file; it rewrites the built copy:
#  - v46.js dresses the V21 sign-in, Forgot password, Set up your account, Choose a password and Set a new
#    password screens as they are drawn: the living light, "Welcome back", one Liquid Glass card, fields with
#    their labels inside, the eye, the Shared computer switch, messages under their field, the lock banner
#    with a countdown ring, the emerald pill with a spinner and a tick, and two balanced links. V21's forms,
#    checks, waits, the lock after 5 wrong passwords and every message stay exactly as they are;
#  - v46.css is the same look as the real app ("The sign-in look" in app/src/styles.css).
_v46_js = open(os.path.join(PARTS, "v46.js"), encoding="utf-8").read()
_v46_css = open(os.path.join(PARTS, "v46.css"), encoding="utf-8").read()
if "</script" in _v46_js.lower() or "</style" in _v46_css.lower():
    fail("[v46] a part closes its own tag")
rep("v46 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v46_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v46 CSS", "\n</style>\n\n<header", "\n" + _v46_css + "</style>\n\n<header")
log.append("v46: the sign-in look (the living light, one Liquid Glass card, labels inside the fields, messages under their field)")
