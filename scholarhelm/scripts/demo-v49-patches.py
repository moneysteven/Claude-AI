# V49, Stage 1 Checkpoints 2 to 4 of the owner's all-in-one prompt (Friday 1 January 2027). Run by
# build-polished-demo.py (exec) after the earlier layers, including V47 and V48. It never edits the owner's
# original file; it rewrites the built copy:
#  Checkpoint 2
#   - the fake bus routes nobody uses are dropped from d-ROAD_ROUTES (only Route 1, Route 2 and the
#     Negril route, which the live bus views draw, are kept);
#   - the hidden Bus Driver role's screens are removed: its sign-in, its run screen, the delay / SOS /
#     handover sheets, its documents, "Driver's phone", and the Bus Driver choices on the admin's Add staff
#     form and the "Try it as" list. The bus records keep the driver's name (shown to parents and admins);
#   - the two biggest bundled data blocks (every road, 6 MB, and the street names) are read only when a map
#     first needs them, not when the page opens. MapLibre and pdf.js already wait until they are needed.
#  Checkpoint 3 and 4: v49.js adds the pilot features and the launch wording (see the comments there).
import json as _json

_v49_js = open(os.path.join(PARTS, "v49.js"), encoding="utf-8").read()
_v49_css = open(os.path.join(PARTS, "v49.css"), encoding="utf-8").read()
if "</script" in _v49_js.lower() or "</style" in _v49_css.lower():
    fail("[v49] a part closes its own tag")

# ---- 1. d-ROAD_ROUTES: keep only the routes the code reads (bus1, bus2, wbus5) ----
_m = re.search(r'(<script type="application/json" id="d-ROAD_ROUTES">)(.*?)(</script>)', html, re.S)
if not _m:
    fail("[v49] d-ROAD_ROUTES not found")
_routes = _json.loads(_m.group(2))
_used = set(re.findall(r"ROAD_ROUTES\.([A-Za-z0-9_]+)", html))
if not _used or not _used <= set(_routes):
    fail(f"[v49] ROAD_ROUTES keys read by the code: {sorted(_used)}")
_kept = {k: _routes[k] for k in sorted(_used)}
_before = len(_m.group(2))
_new = _json.dumps(_kept, separators=(",", ":"))
html = html[:_m.start(2)] + _new + html[_m.end(2):]
log.append(f"v49: d-ROAD_ROUTES {len(_routes)} routes -> {len(_kept)} ({', '.join(sorted(_kept))}), {_before:,} -> {len(_new):,} bytes")

# ---- 2. The hidden Bus Driver role: remove its screens ----
def _js_block_end(src, open_idx):
    """Index just after the brace that closes the one at open_idx, skipping strings, template literals
    (with ${...} inside) and comments."""
    i, n, depth, stack = open_idx, len(src), 0, []  # stack holds "`" for template literals, "{" for ${ braces
    while i < n:
        c = src[i]
        if stack and stack[-1] == "`":
            if c == "\\": i += 2; continue
            if c == "`": stack.pop(); i += 1; continue
            if c == "$" and src[i + 1:i + 2] == "{": stack.append("${"); i += 2; continue
            i += 1; continue
        if c in "\"'":
            j = i + 1
            while j < n and src[j] != c:
                j += 2 if src[j] == "\\" else 1
            i = j + 1; continue
        if c == "/" and src[i + 1:i + 2] == "/":
            i = src.index("\n", i); continue
        if c == "/" and src[i + 1:i + 2] == "*":
            i = src.index("*/", i) + 2; continue
        if c == "`": stack.append("`"); i += 1; continue
        if c == "{":
            if stack and stack[-1] == "${": stack.append("{")
            else: depth += 1
            i += 1; continue
        if c == "}":
            if stack and stack[-1] == "{": stack.pop(); i += 1; continue
            if stack and stack[-1] == "${": stack.pop(); i += 1; continue
            depth -= 1; i += 1
            if depth == 0: return i
            continue
        i += 1
    fail("[v49] unbalanced block")

def _stub_function(name, body):
    global html
    head = f"  function {name}("
    if html.count(head) != 1:
        fail(f"[v49] function {name} found {html.count(head)} times")
    s = html.index(head)
    brace = html.index("{", html.index(")", s))
    e = _js_block_end(html, brace)
    html = html[:s] + f"  function {name}() {{ {body} }} // V49: Bus Driver screens removed (role hidden for launch)" + html[e:]

_drv_before = len(re.findall(r"driver", html, re.I))
for _fn, _body in [("renderDriver", ""), ("renderRoute", ""), ("driverAction", ""), ("driverDocs", 'return "";'),
                   ("updateDriverLive", ""), ("renderFeed", "")]:
    _stub_function(_fn, _body)

# The Bus Driver sign-in screen.
_s = html.index('    if (S.role === "driver") {\n      const c = S.authCode;')
_e = _js_block_end(html, html.index("{", _s))
html = html[:_s] + "    // V49: the Bus Driver sign-in was removed (the role is hidden for launch)." + html[_e:]
# Its two sign-in branches (texted code, and Driver ID and PIN).
_s = html.index('    } else if (S.role === "driver" && (v.dphone !== undefined')
_e = html.index("\n    clearFails(lkKey);", _s)
html = html[:_s] + "    }" + html[_e:]
# Choices that led to it.
rep("v49 device switch", """        <div class="device-switch">${seg("device", "", [["parent", "Parent's phone"], ["driver", "Driver's phone"]], S.device, "wide lg")}</div>\n""", "")
rep("v49 try-it-as", """["teacher", "Teacher"], ["driver", "Bus Driver"], ["admin", "School Admin"]].map""", """["teacher", "Teacher"], ["admin", "School Admin"]].map""")
rep("v49 test accounts", """["driver", emailOf("driver", bus("bus1"))], """, "")
rep("v49 add staff chips", """[["teacher", "Teacher"], ["admin", "Admin"], ["driver", "Bus Driver"]].map""", """[["teacher", "Teacher"], ["admin", "Admin"]].map""")
_drv_after = len(re.findall(r"driver", html, re.I))
log.append(f"v49: Bus Driver screens removed ('driver' appears {_drv_before} -> {_drv_after} times; the rest are bus records and admin transport)")

# ---- 3. Big data read when first needed ----
V49_LAZY = ('  // V49 (1 January 2027): read only when a map first needs it (the page opens faster).\n'
            '  const v49LazyList = (id) => { let v = null; const load = () => v || (v = JSON.parse(document.getElementById(id).textContent));\n'
            '    return new Proxy([], { get: (t, k) => { const a = load(), x = a[k]; return typeof x === "function" ? x.bind(a) : x; }, has: (t, k) => k in load(),\n'
            '      ownKeys: () => Reflect.ownKeys(load()), getOwnPropertyDescriptor: (t, k) => { const d = Reflect.getOwnPropertyDescriptor(load(), k); if (d && k !== "length") d.configurable = true; return d; } }); };\n')
rep("v49 lazy roads", '  const OSM_ROADS = JSON.parse(document.getElementById("d-OSM_ROADS").textContent);',
    V49_LAZY + '  const OSM_ROADS = v49LazyList("d-OSM_ROADS");')
rep("v49 lazy labels", '  const STREET_LABELS = JSON.parse(document.getElementById("d-STREET_LABELS").textContent);',
    '  const STREET_LABELS = v49LazyList("d-STREET_LABELS");')
log.append("v49: every-road map data and street names are read when a map first needs them")

# ---- 4. Checkpoint 4 wording ----
rep("v49 deletion title", '<section class="group" id="v35-delete"><div class="group-head"><span class="group-title">Delete my account</span></div>',
    '<section class="group" id="v35-delete"><div class="group-head"><span class="group-title">Request account / data deletion</span></div>')
rep("v49 policy label", '<p class="v35-pp-banner" role="note"><b>${v35Esc(P.banner)}</b></p>',
    '<p class="v35-pp-banner" role="note"><span class="v49-draft" data-legal-draft="">Draft – awaiting attorney review</span><b>${v35Esc(P.banner)}</b></p>')

# ---- 5. Checkpoint 3 features and the rest (v49.js, v49.css) ----
rep("v49 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v49_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v49 CSS", "\n</style>\n\n<header", "\n" + _v49_css + "</style>\n\n<header")
log.append("v49: late notes, Medical & Safety, quick lock, homework tracker, 2-tap Spotlight, term list, fee kinds and receipts, PATH filters")
