# V53, Stage 4 of the owner's all-in-one prompt and the "Helm AI living character" prompt (Friday 1 January
# 2027). Run by build-polished-demo.py (exec) after V52. It never edits the owner's original file; it rewrites
# the built copy. Helm, the living character, replaces the Helm AI pill; immersive mode, voice mode, the
# multi-step checklist with Confirm all, reading a notice, watches, Plan my week, Prepare tomorrow, the weekly
# report draft and Customise (Settings > Helm AI). See the comments in demo-parts/v53.js. The movement comes
# from demo-parts/v53-engine.js, GENERATED from the real app's app/src/helm/character/engine.ts
# (cd app && npm run preview:engine), so the preview and the app behave the same.
_v53_engine = open(os.path.join(PARTS, "v53-engine.js"), encoding="utf-8").read()
_v53_js = open(os.path.join(PARTS, "v53.js"), encoding="utf-8").read()
_v53_css = open(os.path.join(PARTS, "v53.css"), encoding="utf-8").read()
if "</script" in (_v53_js + _v53_engine).lower() or "</style" in _v53_css.lower():
    fail("[v53] a part closes its own tag")
for _w in ("seamless", "empower", "unlock", "robust", "leverage", "actionable", "data-driven", "solutions", "\u2014"):
    if _w in _v53_js.lower() or _w in _v53_css.lower():
        fail(f"[v53] v53 uses a word or dash the owner does not allow: {_w!r}")
rep("v53 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v53_engine + "\n" + _v53_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v53 CSS", "\n</style>\n\n<header", "\n" + _v53_css + "</style>\n\n<header")
log.append("v53: Helm, the living Helm AI character; immersive and voice mode; Confirm all; notices; watches; Customise")
