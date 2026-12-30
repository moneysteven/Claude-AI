# V41, the app-wide design pass (owner, Wednesday 30 December 2026: "Start design pass"; the 27 December
# physical craft addendum in SPEC.md; decision 339). Run by build-polished-demo.py (exec) after V40. It
# never edits the owner's original file; it rewrites the built copy, the same pass as the real app's
# "design pass" block (app/src/styles.css):
#  - One four-role type scale in every stylesheet of the preview: Hero 44 (36 for a word-status on the
#    hero card), Title 22, Body 16 (15 for secondary lines), Caption 13 (12 for small labels). Each
#    font-size in a <style> block is moved to its role, with the role's line height and, for Title and
#    Hero, its tracking. Sizes under 11 px (marker numbers inside fixed badges) and the Home status line
#    (a width clamp) are left; the clamp's top is cut to 44.
#  - v41.css (the very last layer): one press (0.975 with Apple's curve, off with Reduce Motion), one card
#    corner (24) with the thin specular rim, 8-point insets on the main surfaces.
_v41_css = open(os.path.join(PARTS, "v41.css"), encoding="utf-8").read()
if "</style" in _v41_css.lower():
    fail("[v41] a part closes its own tag")

_V41_LH = {44: 48, 36: 40, 22: 28, 16: 24, 15: 20, 13: 18, 12: 16}
_V41_TRACK = {44: "-2px", 36: "-1.5px", 22: "-0.4px"}


def _v41_role(px, sel):
    if px < 11:
        return None
    if px >= 40:
        return 44
    if px >= 26 and "hero" in sel and "num" not in sel:
        return 36
    if px >= 26 and "hero" in sel:
        return 44
    if px >= 20:
        return 22
    if px >= 16:
        return 16
    if px >= 14:
        return 15
    if px >= 12.5:
        return 13
    return 12


_v41_counts = {"rules": 0}


def _v41_rule(m):
    sel, body = m.group(1), m.group(2)
    sm = re.search(r"(?<![-\w])font:\s*((?:\d{3}\s+)?)(\d+(?:\.\d+)?)px(/\d+(?:\.\d+)?px)?", body)
    if sm:
        r = _v41_role(float(sm.group(2)), sel)
        if r is not None and r != float(sm.group(2)):
            lh = f"/{_V41_LH[r]}px" if sm.group(3) else ""
            body = body[:sm.start()] + f"font: {sm.group(1)}{r}px{lh}" + body[sm.end():]
            _v41_counts["rules"] += 1
    fm = re.search(r"font-size:\s*(\d+(?:\.\d+)?)px(\s*!important)?", body)
    if not fm:
        return sel + "{" + body + "}"
    px = float(fm.group(1))
    role = _v41_role(px, sel)
    if role is None or role == px:
        return m.group(0)
    imp = fm.group(2) or ""
    body = body[:fm.start()] + f"font-size: {role}px{imp}" + body[fm.end():]
    body = re.sub(r"line-height:\s*\d+(?:\.\d+)?px", f"line-height: {_V41_LH[role]}px", body, count=1)
    if role in _V41_TRACK:
        body = re.sub(r"letter-spacing:\s*[^;}!]+", f"letter-spacing: {_V41_TRACK[role]}", body, count=1)
    _v41_counts["rules"] += 1
    return sel + "{" + body + "}"


def _v41_style(m):
    css = m.group(1)
    css = re.sub(r"([^{}]*)\{([^{}]*)\}", _v41_rule, css)
    css = css.replace("clamp(30px, 11.6cqw, 46px)", "clamp(30px, 11.6cqw, 44px)")
    return "<style>" + css + "</style>"


html = re.sub(r"<style>([\s\S]*?)</style>", _v41_style, html)
if _v41_counts["rules"] < 200:
    fail(f"[v41] only {_v41_counts['rules']} type rules moved; the stylesheet changed shape")
rep("v41 CSS", "\n</style>\n\n<header", "\n" + _v41_css + "</style>\n\n<header")
log.append(f"v41: the design pass (one type scale: {_v41_counts['rules']} rules; one press, one card corner and rim)")
