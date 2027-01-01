# V51, Stage 3 of the owner's all-in-one prompt: Helm AI (Friday 1 January 2027). Run by build-polished-demo.py
# (exec) after V50. It never edits the owner's original file; it rewrites the built copy:
#  Part 1 (identity): "@Helm" is renamed "Helm AI" on the button, the sheet title, the question box and the
#   daily-limit line; the header reads "Helm AI · [School name]" with "Assistant" (or "Agent") under it.
#   Typing "@Helm" in a notes or message box still opens it.
#  Part 2 (knowledge): the school's demo documents (the same text as supabase/seed/demo.sql); answers from
#   them carry a source chip that opens the document at that page; "I don't have that yet - ask the school
#   office" with a draft to the office; the one off-topic line.
# See the comments in demo-parts/v51.js for what each part adds.
_v51_js = open(os.path.join(PARTS, "v51.js"), encoding="utf-8").read()
_v51_css = open(os.path.join(PARTS, "v51.css"), encoding="utf-8").read()
if "</script" in _v51_js.lower() or "</style" in _v51_css.lower():
    fail("[v51] a part closes its own tag")
for _w in ("seamless", "empower", "unlock", "robust", "leverage", "actionable", "data-driven", "\u2014"):
    if _w in _v51_js.lower() or _w in _v51_css.lower():
        fail(f"[v51] v51 uses a word or dash the owner does not allow: {_w!r}")

# Part 1: the name on screen.
rep("v51 limit line", "You have used all your @Helm questions for today.", "You have used all your Helm AI questions for today.")
rep("v51 question box", 'placeholder="Ask @Helm"', 'placeholder="Ask Helm AI"')
rep("v51 sheet title", '<h2 class="v37-title">@Helm</h2>', '<h2 class="v37-title">Helm AI</h2>')
rep("v51 sheet label", 'el.setAttribute("aria-label", "@Helm");', 'el.setAttribute("aria-label", "Helm AI");')
rep("v51 button label", 'b.setAttribute("aria-label", "Ask @Helm");', 'b.setAttribute("aria-label", "Ask Helm AI");')
rep("v51 button word", '<span>@Helm</span>`;', '<span>Helm AI</span>`;')

rep("v51 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v51_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v51 CSS", "\n</style>\n\n<header", "\n" + _v51_css + "</style>\n\n<header")
log.append("v51: Stage 3 Helm AI (Part 1: the name and the header)")
