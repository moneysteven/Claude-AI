# V36, the life pass (owner, Monday 28 December 2026): "where you have homework ... it looks a bit
# clustered and flat ... it should have space so it can breathe ... the app itself, it just needs a
# little more life ... I don't want the D in a shield. I rather you put maybe like a mini school icon
# there, and make sure that ... whatever school that they have selected, that's the school that shows."
# Run by build-polished-demo.py (exec) after the V35 pass. It never edits the owner's original file;
# it rewrites the built copy. v36.js runs last of the parts; v36.css is the very last layer.
_v36_js = open(os.path.join(PARTS, "v36.js"), encoding="utf-8").read()
_v36_css = open(os.path.join(PARTS, "v36.css"), encoding="utf-8").read()
if "</script" in _v36_js.lower() or "</style" in _v36_css.lower():
    fail("[v36] a part closes its own tag")
rep("v36 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v36_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v36 CSS", "\n</style>\n\n<header", "\n" + _v36_css + "</style>\n\n<header")
log.append("v36 life pass: school building badge with the picked school's name, homework cards, ambient light")
