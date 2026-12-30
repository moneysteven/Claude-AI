# V24, Stage 3 of the owner's master prompt (25 December 2026): "MOTION AND MICRO-INTERACTIONS".
# Run by build-polished-demo.py (exec) after every stylesheet layer is in place, so it sees the
# whole page. It never edits the owner's original file; it rewrites the built copy.
#
#  1. Only two curves (rule 1). Every transition and animation in every stylesheet uses
#     var(--ease) = cubic-bezier(0.22, 1, 0.36, 1) (immersive Checkpoint 1; was 0.32, 0.72, 0, 1) for movement and fades, or var(--spring) =
#     cubic-bezier(0.34, 1.36, 0.64, 1) for small pops. A curve that overshoots (a y control
#     point above 1) becomes the spring; every other curve, keyword (ease, ease-out, linear ...)
#     or missing curve (the browser's default "ease") becomes --ease. Curve literals in the
#     page's scripts are rewritten the same way.
#  2. Transform and opacity only (rule 7). A transition of any other property (colours,
#     shadows, sizes, positions, grid rows, stroke lengths) is taken out; "all" becomes
#     "transform, opacity". The colour changes people see most (pressed rows, switches) are
#     redrawn in v24.css as layers that fade (opacity), so nothing snaps there.
#  3. One press style (rule 4). Old ":active" looks (scales from 0.85 to 0.985, dimming, grey
#     backgrounds, shadows) are taken out; v24.css and v24.js give rows a grey highlight and
#     buttons a 0.97 press with a spring return.
#  4. Reduce Motion follows the phone OR the Settings switch (rule 9), as the prompt says.

V24_EASE, V24_SPRING = "var(--ease)", "var(--spring)"
V24_KEEP = {"transform", "opacity", "translate", "scale", "rotate"}
V24_TIME = re.compile(r"^-?[\d.]+m?s$")
V24_KW = {"ease", "ease-in", "ease-out", "ease-in-out", "linear", "step-start", "step-end"}
v24_stats = {"curves": 0, "dropped": [], "active": 0}


def v24_split(s, sep=","):
    """Split on sep outside parentheses."""
    out, depth, cur = [], 0, ""
    for ch in s:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        if depth == 0 and (ch == sep if sep != " " else ch.isspace()):
            if cur.strip():
                out.append(cur.strip())
            cur = ""
            continue
        cur += ch
    if cur.strip():
        out.append(cur.strip())
    return out


def v24_curve(tok):
    """The canonical curve for a timing-function token, or None if tok is not one."""
    t = tok.strip()
    if t in ("var(--ease)", "var(--spring)"):
        return t
    m = re.match(r"cubic-bezier\(([^)]*)\)$", t)
    if m:
        try:
            x1, y1, x2, y2 = [float(v) for v in m.group(1).split(",")]
        except ValueError:
            fail(f"[v24] unreadable curve {t}")
        return V24_SPRING if (y1 > 1 or y2 > 1) else V24_EASE
    if t in V24_KW or t.startswith("steps("):
        return V24_EASE
    m = re.match(r"var\(--([\w-]+)\s*(?:,[\s\S]*)?\)$", t)
    if m:
        # --v14-spring holds the --ease curve (cubic-bezier(.32,.72,0,1)) despite its name.
        return V24_SPRING if (m.group(1) == "spring" or (m.group(1).endswith("spring") and m.group(1) != "v14-spring")) else V24_EASE
    return None


def v24_transition_item(item):
    toks = v24_split(item, " ")
    prop, times, curve, other = None, [], None, []
    for t in toks:
        c = v24_curve(t)
        if V24_TIME.match(t):
            times.append(t)
        elif c is not None:
            curve = c
        elif t in ("none", "initial", "inherit", "unset"):
            return [t]
        elif prop is None:
            prop = t
        else:
            other.append(t)
    prop = prop or "all"
    curve = curve or V24_EASE
    v24_stats["curves"] += 1
    if prop == "all":
        props = ["transform", "opacity"]
    elif prop in V24_KEEP:
        props = [prop]
    else:
        v24_stats["dropped"].append(prop)
        return []
    return [" ".join([p] + times + [curve] + other) for p in props]


def v24_animation_item(item):
    toks = v24_split(item, " ")
    if toks == ["none"]:
        return item
    out, has = [], False
    for t in toks:
        c = v24_curve(t)
        if c is not None and not V24_TIME.match(t):
            out.append(c); has = True; v24_stats["curves"] += 1
        else:
            out.append(t)
    if not has:
        out.append(V24_EASE); v24_stats["curves"] += 1
    return " ".join(out)


V24_DECL = re.compile(r"(?<![\w-])(transition|animation)(-property|-timing-function)?(\s*:\s*)([^;{}]*?)(\s*!important)?(\s*)(?=;|\})")


def v24_decl(m):
    kind, sub, colon, val, imp, ws = m.group(1), m.group(2) or "", m.group(3), m.group(4), m.group(5) or "", m.group(6)
    items = v24_split(val)
    if sub == "-timing-function":
        new = ", ".join(v24_curve(i) or i for i in items)
        v24_stats["curves"] += len(items)
    elif sub == "-property":
        keep = []
        for i in items:
            if i == "all":
                keep += ["transform", "opacity"]
            elif i in V24_KEEP or i == "none":
                keep.append(i)
            else:
                v24_stats["dropped"].append(i)
        new = ", ".join(keep) or "none"
    elif kind == "transition":
        parts = []
        for i in items:
            parts += v24_transition_item(i)
        new = ", ".join(parts) or "none"
    else:
        new = ", ".join(v24_animation_item(i) for i in items)
    return f"{kind}{sub}{colon}{new}{imp}{ws}"


# Old press looks: these properties come out of every ":active" rule (not range sliders,
# map handles being dragged, or text fields).
V24_ACTIVE_PROPS = re.compile(r"(?<![\w-])(transform|scale|background|background-color|opacity|box-shadow|filter|transition)\s*:[^;}]*;?")
V24_ACTIVE_KEEP = re.compile(r"slider-thumb|zone-size|zone-move|input|textarea")


def v24_active(m):
    sel, body = m.group(1), m.group(2)
    if ":active" not in sel or V24_ACTIVE_KEEP.search(sel):
        return m.group(0)
    new = V24_ACTIVE_PROPS.sub("", body)
    if new != body:
        v24_stats["active"] += 1
    return f"{sel}{{{new}}}"


def v24_css(css):
    # Keep the two tokens' own definitions as they are; rewrite only transition/animation values.
    css = V24_DECL.sub(v24_decl, css)
    css = re.sub(r"([^{}]+)\{([^{}]*)\}", v24_active, css)
    return css


def v24_styles(page):
    def one(m):
        return m.group(1) + v24_css(m.group(2)) + m.group(3)
    return re.sub(r"(<style[^>]*>)([\s\S]*?)(</style>)", one, page)


# The two curve tokens are set once, in the one token layer (theme.css, added by V42; immersive design
# Checkpoint 1, decision 341), which must define them.
_v24_theme = open(os.path.join(PARTS, "theme.css"), encoding="utf-8").read()
if not re.search(r"--ease:\s*cubic-bezier\(", _v24_theme) or not re.search(r"--spring:\s*cubic-bezier\(0\.34, 1\.36, 0\.64, 1\)", _v24_theme):
    fail("[v24] the --ease and --spring tokens are not where expected (theme.css)")

html = v24_styles(html)
log.append(f"v24 curves: {v24_stats['curves']} timing functions now --ease or --spring")
log.append(f"v24 transform/opacity only: {len(v24_stats['dropped'])} transitions of other properties taken out ({', '.join(sorted(set(v24_stats['dropped'])))})")
log.append(f"v24 press: {v24_stats['active']} old :active looks taken out")

# ---- v24.css: the very last layer (after v23), added after the pass: it is written on the two
# curves and with transform and opacity only, and its own press rules must stay.
_v24_css = open(os.path.join(PARTS, "v24.css"), encoding="utf-8").read()
if "</style" in _v24_css.lower():
    fail("[v24 CSS] the part closes its own tag")
rep("v24 CSS", "\n</style>\n\n<header", "\n" + _v24_css + "</style>\n\n<header")

# Curve literals in the page's own scripts (inline styles and Web Animations): the canonical two.
def _v24_js_curve(m):
    x1, y1, x2, y2 = [float(v) for v in m.group(1).split(",")]
    # Immersive Checkpoint 1 (decision 341): the owner's ease replaced cubic-bezier(0.32, 0.72, 0, 1).
    return "cubic-bezier(0.34, 1.36, 0.64, 1)" if (y1 > 1 or y2 > 1) else "cubic-bezier(0.22, 1, 0.36, 1)"
_v24_js_n = [0]
def _v24_scripts(m):
    head, body, tail = m.group(1), m.group(2), m.group(3)
    if "application/json" in head:
        return m.group(0)
    new, n = re.subn(r"cubic-bezier\(\s*([-\d.]+\s*,\s*[-\d.]+\s*,\s*[-\d.]+\s*,\s*[-\d.]+)\s*\)", _v24_js_curve, body)
    _v24_js_n[0] += n
    return head + new + tail
html = re.sub(r"(<script[^>]*>)([\s\S]*?)(</script>)", _v24_scripts, html)
log.append(f"v24 script curves: {_v24_js_n[0]} rewritten")
# Inline transitions in the swipe-back gesture with no curve (the browser's "ease"): --ease.
rep("v24 swipe-back fade curve", 'view.style.transition = "opacity 0.18s";', 'view.style.transition = "opacity 0.18s var(--ease)";')

# Rule 9: reduce motion when the phone asks OR when Settings > Reduce Motion is on.
rep("v24 reduce motion: phone or Settings",
    '    reduced = look.motion === "on" || (look.motion === "auto" && motionMQ.matches);',
    '    reduced = look.motion === "on" || motionMQ.matches; // V24 (Stage 3, rule 9): the phone OR Settings')
rep("v24 reduce motion: the Settings line says why",
    '<span class="detail">${look.motion === "auto" ? `Following your phone (${motionMQ.matches ? "On" : "Off"})` : "Set here"}</span>',
    '<span class="detail">${motionMQ.matches ? "On, because your phone asks for less motion" : look.motion === "on" ? "On" : "Off"}</span>')
rep("v24 reduce motion: the switch cannot be turned off while the phone asks",
    'data-motion-sw="1" ${reduced ? "checked" : ""}>', 'data-motion-sw="1" ${reduced ? "checked" : ""}${motionMQ.matches ? " disabled" : ""}>')
