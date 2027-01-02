# Master fix Checkpoint 3 (owner's "MASTER FIX PROMPT", Saturday 2 January 2027): motion.
# Run by build-polished-demo.py (exec) after Checkpoint 2. It rewrites the built copy only. See the comments in
# demo-parts/cp3.js and demo-parts/cp3.css.
_cp3_js = open(os.path.join(PARTS, "cp3.js"), encoding="utf-8").read()
_cp3_css = open(os.path.join(PARTS, "cp3.css"), encoding="utf-8").read()
if "</script" in _cp3_js.lower() or "</style" in _cp3_css.lower():
    fail("[cp3] a part closes its own tag")
for _w in ("seamless", "empower", "unlock", "robust", "leverage", "actionable", "data-driven", "solutions", "\u2014"):
    if _w in _cp3_js.lower() or _w in _cp3_css.lower():
        fail(f"[cp3] cp3 uses a word or dash the owner does not allow: {_w!r}")
# 1. Press: in 90 ms (ease-out), back in 220 ms on the owner's ease; rows press too (they also go grey).
rep("cp3 press back", 'el.animate([{ scale: "0.97" }, { scale: "1" }], { duration: 420, easing: MO_SPRING });',
    'el.animate([{ scale: "0.97" }, { scale: "1" }], { duration: 220, easing: MO_EASE }); // master fix Checkpoint 3')
rep("cp3 press in", 'el.animate([{ scale: "1" }, { scale: "0.97" }], { duration: 120, easing: MO_EASE });',
    'el.animate([{ scale: "1" }, { scale: "0.97" }], { duration: 90, easing: "ease-out" }); // master fix Checkpoint 3')
rep("cp3 rows press", 'if (el.matches(V24_ROWS) || el.closest(".z-freeze")) return;',
    'if (el.closest(".z-freeze")) return; // master fix Checkpoint 3: rows press to 0.97 too')
# The preview's animation guard (v24) keeps its own two curves and drops clip-path: it now lets through the owner's
# Checkpoint 3 curves and the Appearance circle on the page itself (the View Transition's new picture).
rep("cp3 v24 curves", '  function v24Curve(e) {\n',
    '  const CP3_CURVES = new Set(["ease-out", "linear", "cubic-bezier(0.4, 0, 0.2, 1)", "cubic-bezier(0.32, 0.72, 0, 1)", "cubic-bezier(0.25, 1, 0.5, 1)", "cubic-bezier(0.22, 1, 0.36, 1)"]);\n  function v24Curve(e) {\n    if (CP3_CURVES.has(String(e || "").trim())) return String(e).trim(); // master fix Checkpoint 3\n')
rep("cp3 v24 clip", 'const clipOK = this.id === "view" || (this.classList && this.classList.contains("z-freeze"));',
    'const clipOK = this.id === "view" || this === document.documentElement || (this.classList && this.classList.contains("z-freeze"));')
# v20 replaces a View Transition with an instant one after any tap, so the Appearance change never animated;
# the Appearance change (data-nav="theme") now gets the real one.
rep("cp3 v20 theme", 'if (zOK() && zRecent()) {', 'if (zOK() && zRecent() && document.documentElement.dataset.nav !== "theme") { // master fix Checkpoint 3')
# A closing sheet kept the name #panel-body for the 420 ms it slides away, so a tick in the next sheet during that
# time updated the closing one (the new sheet's "Ready: 0 of 9" never moved). The closing sheet's body loses the name.
rep("cp3 closing body", 'el.classList.remove("show"); el.id = ""; setTimeout(() => el.remove(), 420);',
    'el.classList.remove("show"); el.id = ""; const ob = el.querySelector("#panel-body"); if (ob) ob.id = ""; setTimeout(() => el.remove(), 420);')
rep("cp3 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _cp3_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("cp3 CSS", "\n</style>\n\n<header", "\n" + _cp3_css + "</style>\n\n<header")
log.append("cp3: master fix Checkpoint 3, motion (press 0.97, 260 ms glide, 200 ms screens, 320 ms sheets, Escape, theme circle, pull to refresh, hold to confirm)")
