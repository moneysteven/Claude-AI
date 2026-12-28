# V35, Checkpoint 7 of the FINAL LOCKED DESIGN prompt (owner, Monday 28 December 2026): "7. Delete my
# account, privacy policy route, safe areas." Run by build-polished-demo.py (exec) after the V34 pass.
# It never edits the owner's original file; it rewrites the built copy.
#  1. Safe areas: every env(safe-area-inset-*) in the built file is read through --sh-safe-* (defined
#     in v35.css: the real inset on a phone, or the browser tests' stand-in for an iPhone's notch,
#     Dynamic Island and home indicator). The count is checked, so a new inset cannot slip past.
#  2. The Privacy Policy's words come from the real app's single source,
#     app/src/legal/privacy-policy.json, so the preview, the app page and the static file match.
#  3. v35.js (Delete my account, the Privacy Policy page and links) runs last of the parts; v35.css is
#     the very last layer of the stylesheet.
import json as _v35_json

_v35_n = len(re.findall(r"env\(safe-area-inset-(?:top|right|bottom|left)(?:\s*,\s*0(?:px)?)?\)", html))
if _v35_n < 60:
    fail(f"[v35] expected at least 60 safe-area insets, found {_v35_n}")
html = re.sub(r"env\(safe-area-inset-(top|right|bottom|left)(?:\s*,\s*0(?:px)?)?\)", lambda m: f"var(--sh-safe-{m.group(1)})", html)
log.append(f"v35 safe areas: {_v35_n} insets read through --sh-safe-*")

_v35_policy = _v35_json.load(open(os.path.join(REPO, "app", "src", "legal", "privacy-policy.json"), encoding="utf-8"))
_v35_js = "  const V35_POLICY = " + _v35_json.dumps(_v35_policy, ensure_ascii=False) + ";\n" + open(os.path.join(PARTS, "v35.js"), encoding="utf-8").read()
_v35_css = open(os.path.join(PARTS, "v35.css"), encoding="utf-8").read()
if "</script" in _v35_js.lower() or "</style" in _v35_css.lower():
    fail("[v35] a part closes its own tag")
rep("v35 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _v35_js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("v35 CSS", "\n</style>\n\n<header", "\n" + _v35_css + "</style>\n\n<header")
