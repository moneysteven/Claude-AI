# V47, smooth scrolling and going back (owner, Thursday 31 December 2026: "i need everytime i want to scrool
# i scrool and there is no lag or bug" and "there should be a back button on all pages to go back and allow
# mobille users to be able to swipe just like iphone to go back"). Run by build-polished-demo.py (exec) after
# V46. It never edits the owner's original file; it rewrites the built copy:
#  - the timetable's once-a-minute redraw waits until the page has been still for 300 ms (window.__v47Idle);
#  - the swipe back from the left edge starts only in the 20 px edge strip (#v47-edge) and its listener is
#    passive (it never holds up a scroll); it asks the round back button (v20) what back does;
#  - v47.js: the still-page helper, back puts each screen back where you were scrolled, the edge strip;
#  - v47.css: overflow-x clip (the top bar sticks again), the action sheet takes its own drag, the strip.
# The scroll-linked light, the card blur, the @Helm button's two owners and the other timers are fixed in
# their own part files (theme.css, v24.js, v27.js, v37.js, v43.js, v45.js, v21admin.js).
_v47_js = open(os.path.join(PARTS, "v47.js"), encoding="utf-8").read()
_v47_css = open(os.path.join(PARTS, "v47.css"), encoding="utf-8").read()
if "</script" in _v47_js.lower() or "</style" in _v47_css.lower():
    fail("[v47] a part closes its own tag")
rep("v47 timetable redraw",
    '  setInterval(() => { if (S.tab === "timetable" && !document.hidden) rerenderKeepScroll(); }, 60000);',
    '  setInterval(() => { if (S.tab === "timetable" && !document.hidden) (window.__v47Idle || ((f) => f()))(() => { if (S.tab === "timetable") rerenderKeepScroll(); }); }, 60000);')
rep("v47 edge strip start",
    '      if (e.touches.length !== 1 || t.clientX > 28 || e.target.closest(".map, input, textarea, select")) return;\n'
    '      const back = backTarget(); if (!back) return;',
    '      if (e.touches.length !== 1 || !e.target.closest("#v47-edge") || (window.__v47EdgeOK && !window.__v47EdgeOK(t.clientX, t.clientY))) return;\n'
    '      const back = (window.__v47Back && window.__v47Back()) || backTarget(); if (!back) return;')
rep("v47 edge strip passive",
    '        sw.on = true; view.classList.add("swiping"); view.style.transition = "none";\n'
    '      }\n'
    '      e.preventDefault();\n'
    '      sw.dx = Math.max(0, dx); sw.v = dx / Math.max(1, performance.now() - sw.t);\n'
    '      view.style.transform = `translate3d(${sw.dx}px, 0, 0)`;\n'
    '    }, { passive: false });',
    '        sw.on = true; view.classList.add("swiping"); view.style.transition = "none";\n'
    '      }\n'
    '      sw.dx = Math.max(0, dx); sw.v = dx / Math.max(1, performance.now() - sw.t);\n'
    '      if (!reduced) view.style.transform = `translate3d(${sw.dx}px, 0, 0)`;\n'
    '    }, { passive: true });')
rep("v47 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v47_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v47 CSS", "\n</style>\n\n<header", "\n" + _v47_css + "</style>\n\n<header")
log.append("v47: smooth scrolling and going back (no scroll-linked light, no card blur, passive touch, the 20 px edge strip, scroll kept on back)")
