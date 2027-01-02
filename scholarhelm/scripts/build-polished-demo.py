#!/usr/bin/env python3
"""Build the polished ScholarHelm JA demo file (polish prompt v3, final deliverable).

Reads the owner's original single-file demo (never modified) and writes
docs/design/ScholarHelm-JA-demo.html with the v3 polish applied:
refine, don't redesign.

Every text patch is an exact string replacement that must match exactly the
expected number of times (normally once); the build stops loudly otherwise.
A few whole-stylesheet rules (font sizes, corner radii, text colours) are
regex passes whose number of changes is also checked. New CSS and JS go in
appended blocks at the end of the stylesheet and of the app script.

Usage:
    python3 scripts/build-polished-demo.py [path/to/ScholarHelm-JA.html]

Default source: ../scholarhelm-handover/source/ScholarHelm-JA.html (next to
this repository). Vendor libraries are read from scripts/vendor/ and checked
against fixed SHA-256 sums before they are inlined.
"""
import hashlib
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
ARGS = [a for a in sys.argv[1:] if not a.startswith("-")]
SRC = ARGS[0] if ARGS else os.path.join(os.path.dirname(REPO), "scholarhelm-handover", "source", "ScholarHelm-JA.html")
OUT = os.path.join(REPO, "docs", "design", "ScholarHelm-JA-demo.html")
VENDOR = os.path.join(HERE, "vendor")

SRC_SHA256 = "410f53c133ec829c0e2f425c1c848e5db6801814e804eb091f5a83cf450ae2a0"  # from scholarhelm-handover/source/SHA256SUMS
VENDOR_FILES = {
    # npm registry tarballs, checked against the registry's sha512 integrity when downloaded (see DEMO-FILE-NOTES.md)
    "qrcode-generator-1.4.4.js": None,  # filled from the vendor folder's SHA256SUMS below
    "pdfjs-3.11.174.min.js": None,
    "pdfjs-3.11.174.worker.min.js": None,
}
XLSX_OPTIONAL = "xlsx-0.20.3.full.min.js"  # official https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js, if someone drops it in vendor/

log = []


def fail(msg):
    sys.stderr.write("BUILD FAILED: " + msg + "\n")
    sys.exit(1)


def sha256(b):
    return hashlib.sha256(b).hexdigest()


raw = open(SRC, "rb").read()
if sha256(raw) != SRC_SHA256:
    fail(f"source {SRC} is not the original demo (sha256 {sha256(raw)})")
html = raw.decode("utf-8")

# ---------------------------------------------------------------- helpers
def rep(item, old, new, count=1):
    """Exact replacement; old must occur exactly `count` times."""
    global html
    n = html.count(old)
    if n != count:
        fail(f"[{item}] expected {count} match(es), found {n}: {old[:120]!r}")
    html = html.replace(old, new)
    log.append(f"{item}: replaced {n}x {old[:70]!r}")


def region(start_marker, end_marker):
    s = html.find(start_marker)
    if s < 0 or html.find(start_marker, s + 1) >= 0:
        fail(f"region start not unique: {start_marker[:60]!r}")
    e = html.find(end_marker, s)
    if e < 0:
        fail(f"region end not found: {end_marker!r}")
    return s, e


def sub_in_region(item, bounds, pattern, fn, min_n, max_n=10**6):
    global html
    s, e = bounds
    part = html[s:e]
    new, n = re.subn(pattern, fn, part)
    if not (min_n <= n <= max_n):
        fail(f"[{item}] expected {min_n}..{max_n} regex changes, got {n}")
    html = html[:s] + new + html[e:]
    log.append(f"{item}: regex {n} change(s)")
    return n


def vendor(name):
    p = os.path.join(VENDOR, name)
    if not os.path.exists(p):
        fail(f"missing vendor file {p}")
    b = open(p, "rb").read()
    sums = dict(line.split()[::-1] for line in open(os.path.join(VENDOR, "SHA256SUMS")) if line.strip())
    if sums.get(name) != sha256(b):
        fail(f"vendor file {name} does not match vendor/SHA256SUMS")
    t = b.decode("utf-8")
    if "</script" in t.lower() or "<!--" in t:
        fail(f"vendor file {name} cannot be inlined safely")
    return t


CSS_START = "<style>\n/* Layout: iOS-style app"
JS_START = "<script>\n(function () {\n  \"use strict\";\n  const SCHOOL = \"Demo High School\";"

# =====================================================================
# HEAD
# =====================================================================
# 2j Zoom: drop maximum-scale=1,user-scalable=no so people can pinch to zoom.
rep("2j zoom", '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">')
# Dates: page language is English (Jamaica), so pickers and screen readers use day-month order where the browser allows.
rep("3 dates lang", "<!doctype html><html><head>", '<!doctype html><html lang="en-JM"><head>')
# 5 Bundle qrcode-generator 1.4.4 inline instead of loading it from cdnjs.
QR = vendor("qrcode-generator-1.4.4.js")
rep("5 qrcode inline", '<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"></script>',
    "<script>/* qrcode-generator 1.4.4, (c) Kazuhiko Arase, MIT licence. Bundled from the npm package so the file needs no CDN. */\n" + QR + "\n</script>")
# 5 pdf.js 3.11.174 bundled inline as inert text; it is only turned into a script when a PDF is opened.
PDF = vendor("pdfjs-3.11.174.min.js")
PDFW = vendor("pdfjs-3.11.174.worker.min.js")
rep("5 pdf.js inline", '<meta name="apple-mobile-web-app-title" content="ScholarHelm JA">',
    '<meta name="apple-mobile-web-app-title" content="ScholarHelm JA">\n'
    '<script type="text/plain" id="vendor-pdfjs">/* pdf.js 3.11.174, Mozilla, Apache-2.0 licence. */\n' + PDF + '</script>\n'
    '<script type="text/plain" id="vendor-pdfjs-worker">/* pdf.js 3.11.174 worker, Mozilla, Apache-2.0 licence. */\n' + PDFW + '</script>')
XLSX = None
if os.path.exists(os.path.join(VENDOR, XLSX_OPTIONAL)):
    XLSX = vendor(XLSX_OPTIONAL)
    rep("5 xlsx inline", '<script type="text/plain" id="vendor-pdfjs">',
        '<script type="text/plain" id="vendor-xlsx">/* SheetJS xlsx 0.20.3, Apache-2.0 licence, from cdn.sheetjs.com. */\n' + XLSX + '</script>\n<script type="text/plain" id="vendor-pdfjs">')

# =====================================================================
# STYLESHEET: whole-sheet passes (2a font scale, 2b radii, 2i text colours)
# =====================================================================
FONT_MAP = {9: 12, 9.5: 12, 10: 12, 10.5: 12, 11: 12, 11.5: 12, 12: 12, 12.5: 13, 13: 13, 14: 15, 15: 15, 16: 17, 17: 17, 18: 17,
            19: 20, 20: 20, 21: 22, 22: 22, 24: 22, 26: 28, 28: 28, 30: 28, 31: 28, 32: 34, 34: 34}
# 40, 44 and 52 px are kept: they are the big display numbers (bus ETA, fee totals, PIN dots), not text styles.


def font_fix(m):
    v = float(m.group(2))
    v = int(v) if v == int(v) else v
    if v not in FONT_MAP:
        return m.group(0)
    return f"{m.group(1)}{FONT_MAP[v]}px"


css = region(CSS_START, "</style>")
sub_in_region("2a font scale (CSS)", css, r"(font-size:\s*)(\d+(?:\.\d+)?)px", font_fix, 150)
# 2a inline styles in the app script: nothing below 12 px.
js = region(JS_START, "</script>")
sub_in_region("2a font min (JS inline)", js, r"(font-size:\s*)(9|9\.5|10|10\.5|11|11\.5)px", lambda m: m.group(1) + "12px", 0)


def radius_one(px, compound):
    if compound and px <= 6:  # chat-bubble tails stay small
        return px
    if px == 0:
        return 0
    if px <= 10:
        return 8
    if px <= 14:
        return 12
    if px <= 20:
        return 16
    if px <= 30:
        return 22
    return px


# selector-aware: match "selector { ... border-radius: X ..." one declaration at a time
def radius_pass():
    global html
    s, e = region(CSS_START, "</style>")
    part = html[s:e]
    out, n = [], 0
    for blk in re.finditer(r"([^{}]*)\{([^{}]*)\}|[^{}]+|[{}]", part, re.S):
        if blk.group(1) is None:
            out.append(blk.group(0)); continue
        sel, body = blk.group(1), blk.group(2)
        last_sel = sel.strip().split("\n")[-1]
        if re.fullmatch(r"\s*\.(device|screen)\s*", last_sel.split("*/")[-1]):
            out.append(blk.group(0)); continue

        def fix(d):
            nonlocal n
            val = d.group(2)
            if "%" in val or "var(" in val or "inherit" in val or "999px" in val:
                return d.group(0)
            compound = len(val.split()) > 1
            nv = re.sub(r"(\d+(?:\.\d+)?)px", lambda q: f"{radius_one(float(q.group(1)), compound):g}px", val)
            if nv != val:
                n += 1
            return d.group(1) + nv
        body2 = re.sub(r"(border-radius:\s*)([^;}]+)", fix, body)
        out.append(sel + "{" + body2 + "}")
    html = html[:s] + "".join(out) + html[e:]
    if n < 80:
        fail(f"[2b radii] only {n} changes")
    log.append(f"2b radii: {n} declaration(s) moved to 8/12/16/22")


radius_pass()

# 2i Coloured TEXT uses the deeper ink shades; the bright shades stay for dots, icons and fills.
INK = {"red": "red-ink", "orange": "orange-ink", "green": "green-ink"}
css = region(CSS_START, "</style>")
sub_in_region("2i text ink (CSS)", css, r"(?<![-\w])(color:\s*)var\(--(red|orange|green)\)", lambda m: f"{m.group(1)}var(--{INK[m.group(2)]})", 30)
js = region(JS_START, "</script>")
sub_in_region("2i text ink (JS inline)", js, r"(?<![-\w])(color:\s*)var\(--(red|orange|green)\)", lambda m: f"{m.group(1)}var(--{INK[m.group(2)]})", 5)

# =====================================================================
# APP SCRIPT: exact patches
# =====================================================================
# 2k Accent picker: blue only (the build made the same choice), so the app looks the same on every phone.
#    2i: light-mode blue is the deeper #0066d6 (5.42:1 with white text).
rep("2k/2i accent", 'const ACCENTS = [["blue", "Blue", "#007aff", "#0a84ff"], ["indigo"',
    'const ACCENTS = [["blue", "Blue", "#0066d6", "#0a84ff"]], ACCENTS_RETIRED = [["indigo"')
rep("2k accent picker removed", '''      <div class="group">
        <div class="group-head"><span class="group-title">Accent Colour</span></div>
        <div class="card"><div class="swatches" role="radiogroup" aria-label="Accent colour">${ACCENTS.map(sw).join("")}</div><div class="acc-name">${esc(a[1])}${a[0] === "jamaica" ? " · black, green and gold" : ""}</div></div>
      </div>''', "")

# 3 Dates: "Tuesday 8 December 2026" (Jamaica dates, day first, no comma).
rep("3 dates", 'const fmtDate = (iso, long) => new Intl.DateTimeFormat("en-JM", { timeZone: "UTC", weekday: long ? "long" : "short", day: "numeric", month: long ? "long" : "short" }).format(new Date(iso + "T12:00:00Z"));',
    'const fmtDate = (iso, long) => { const d = new Date(iso + "T12:00:00Z"); if (!long) return new Intl.DateTimeFormat("en-JM", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(d).replace(",", "");'
    ' const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).formatToParts(d).map((x) => [x.type, x.value])); return `${p.weekday} ${p.day} ${p.month} ${p.year}`; };')
# Times always "10:00 am" (lower-case, no dots), whatever the browser's locale data says.
rep("3 times", 'const fmtTime = (d) => new Intl.DateTimeFormat("en-JM", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(d);',
    'const fmtTime = (d) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true }).format(d).replace(/\\s?([AP])\\.?M\\.?/i, (_, x) => " " + x.toLowerCase() + "m");')

# 2g/2h New stroke icons (1.9 stroke) to replace emoji.
SV = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'
NEW_ICONS = (
    f"  I.warn = '{SV}<path d=\"M12 4 2.8 19.5h18.4z\"/><path d=\"M12 10v4.2M12 17h.01\"/></svg>';\n"
    f"  I.signal = '{SV}<path d=\"M5 12.5a10 10 0 0 1 14 0M8 15.5a5.5 5.5 0 0 1 8 0\"/><path d=\"M12 19h.01\"/><path d=\"M3 3l18 18\"/></svg>';\n"
    f"  I.puzzle = '{SV}<path d=\"M10 4.5a2 2 0 1 1 4 0V6h4v4h-1.5a2 2 0 1 0 0 4H18v4h-4v-1.5a2 2 0 1 0-4 0V18H6v-4h1.5a2 2 0 1 0 0-4H6V6h4z\"/></svg>';\n"
    f"  I.flame = '{SV}<path d=\"M12 3.5c.5 3-2.5 4.5-2.5 7.5a2.5 2.5 0 0 0 5 0c0-1-.4-1.8-.8-2.5 2.6 1.3 4.3 3.7 4.3 6.5a6 6 0 0 1-12 0c0-4.5 4-6.5 6-11.5z\"/></svg>';\n"
    f"  I.pin = '{SV}<path d=\"M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z\"/><circle cx=\"12\" cy=\"10\" r=\"2.3\"/></svg>';\n"
    f"  I.wrench = '{SV}<path d=\"M14.5 4.5a4.5 4.5 0 0 0 4.9 6.3l-8.6 8.6a2 2 0 0 1-2.8-2.8l8.6-8.6a4.5 4.5 0 0 0-2.1-3.5z\"/></svg>';\n"
    f"  I.crash = '{SV}<path d=\"M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8\"/></svg>';\n"
    f"  I.medical = '{SV}<rect x=\"3.5\" y=\"6.5\" width=\"17\" height=\"13\" rx=\"3\"/><path d=\"M9 6.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.5M12 10v6M9 13h6\"/></svg>';\n"
    f"  I.siren = '{SV}<path d=\"M6.5 18v-5.5a5.5 5.5 0 0 1 11 0V18\"/><path d=\"M4 18h16v2.5H4zM12 3v1.5M4.5 6l1 1M19.5 6l-1 1\"/></svg>';\n"
    f"  I.lock = '{SV}<rect x=\"5\" y=\"10.5\" width=\"14\" height=\"10\" rx=\"2.5\"/><path d=\"M8 10.5V8a4 4 0 0 1 8 0v2.5\"/></svg>';\n"
    f"  I.sun = '{SV}<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4\"/></svg>';\n"
    f"  I.box = '{SV}<path d=\"M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z\"/><path d=\"M3.5 7.5 12 11.5l8.5-4M12 11.5v9\"/></svg>';\n"
    f"  I.face = (n) => `{SV}<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9 10h.01M15 10h.01\"/><path d=\"${{[\"M8.5 16.5c2 -1.6 5 -1.6 7 0\", \"M9 16c1.8 -.9 4.2 -.9 6 0\", \"M9 15.5h6\", \"M9 15c1.8 .9 4.2 .9 6 0\", \"M8 14.5c2.2 2.3 5.8 2.3 8 0\"][n - 1]}}\"/></svg>`;\n"
)
rep("2g/2h icons", "  I.search = ", NEW_ICONS + "  I.search = ")
# 2g One stroke width (1.9) for the app's line icons (the chevron keeps its heavier iOS weight).
js = region(JS_START, "</script>")
sub_in_region("2g icon stroke 1.9", js, r'(<svg class="icon"[^>]*?stroke-width=")(2(?:\.\d)?|1\.8|3(?:\.2)?)(")', lambda m: m.group(1) + "1.9" + m.group(3), 5)

# Emoji (owner, 9 December 2026): keep the original emoji as plain text, so
# every phone draws them with its OWN emoji set (Apple's on an iPhone,
# Samsung's on a Samsung, Google's on other Android phones, Microsoft's on
# Windows). The page names no emoji font and loads no emoji pictures, which
# is what lets the device choose. This replaces the v3/v4 "emoji to line
# icons" item (2h / 2.5). Only these changes are kept:
# - the wellbeing check keeps its faces and adds the word under each one;
rep("emoji wellbeing faces + words", '${[["😄", 5], ["🙂", 4], ["😐", 3], ["🙁", 2], ["😢", 1]].map(([e, m]) => `<div class="well-row"><b>${e}</b>',
    '${[["😄", 5, "Great"], ["🙂", 4, "Good"], ["😐", 3, "Okay"], ["🙁", 2, "Not good"], ["😢", 1, "Bad"]].map(([e, m, w]) => `<div class="well-row"><b class="well-face" aria-label="${m} of 5, ${w}"><span class="emo" aria-hidden="true">${e}</span><small>${w}</small></b>')
# - the summer-pause pill loses its one-off yellow-on-yellow colours (contrast), keeps ☀️.
rep("emoji billing pill colours", '<span class="pill" style="background:rgba(254,209,0,.18);color:#fed100">☀️ Summer pause</span>', '<span class="pill o">☀️ Summer pause</span>')

# 2m Wording: no exclamation marks.
rep("2m leave now", 'Time to leave now!', 'Time to leave now.')
rep("2m SBAs", '"All your SBAs are handed in. Well done!"', '"All your SBAs are handed in."')
rep("2m at once", '"Lots of questions at once! Wait a minute, then try again."', '"Too many questions at once. Wait a minute, then try again."')
rep("2m keep it up", 'Nothing below 70%. Keep it up!</div>', 'Nothing below 70%.</div>')
rep("2m excellent", 'this term is ${attPct(k)}%. Excellent!`', 'this term is ${attPct(k)}%.`')
rep("2m everyone here", 'Full attendance today. Everyone is here!', 'Full attendance today.')
rep("2m no incidents", '"No incidents. Well done!"', '"No incidents."')
rep("2m correct", '"Correct!"', '"Correct:"')
rep("2m personal best", '<span class="pill g">New personal best!</span>', '<span class="pill g">New personal best</span>')
rep("2m tutor correct", '"✓ Correct, well done!"', '"✓ Correct."')

rep("2m head to stop", 'Time to head to the stop!`', 'Time to head to the stop.`')
rep("2m keep it up template", 'Please encourage them to keep it up! {teacher}', 'Please encourage them to keep it up. {teacher}')
rep("2m homework well done", 'handed in every piece of homework this week. Well done!`', 'handed in every piece of homework this week.`')
rep("2m reply template", '"Will do. Thank you!"', '"Will do. Thank you."')
rep("2m thank you title", 'title: "Thank you!", body: "The ScholarHelm JA t', 'title: "Thank you", body: "The ScholarHelm JA t')
rep("3 new sign-in wording", '<b>New sign-in on this ${esc(deviceName())}</b>', '<b>New sign-in on ${/^This /.test(deviceName()) ? "this device" : "this " + esc(deviceName())}</b>')
# 2m Demo label: the navbar's existing "Demo" pill becomes "Demo data – not real" and stays visible on every screen (the navbar is fixed).
rep("2m demo pill text", '<span class="demo-pill">Demo<span class="pill-more"> · texts simulated</span></span>', '<span class="demo-pill" role="note">Demo data – not real<span class="pill-more"> · texts simulated</span></span>')
rep("2m demo pill always", '@media (max-width: 860px) { body:not(.role-none) .demo-pill { display: none; } }',
    '@media (max-width: 860px) { .demo-pill .pill-more { display: none; } body:not(.role-none) .demo-pill { position: absolute; top: calc(100% + 4px); right: max(16px, env(safe-area-inset-right, 0px)); pointer-events: none; box-shadow: var(--sh-card); } }')

# =====================================================================
# Section 3 / 5: sign-in screens, PIN hints, Demo accounts sheet
# =====================================================================
# 3 "Sign In" everywhere (the student screen said "Hi there").
rep("3 student Sign In", 'authHero("Hi there", "Sign in to ScholarHelm JA for Students")', 'authHero("Sign In", "to ScholarHelm JA for Students")')
# 3/5 Every sign-in screen gets a clearly visible "Demo accounts" button under the title; logins live only on that sheet.
rep("3/5 Demo accounts button", 'const authHero = (title, sub) => `<div class="auth-hero"><div class="app-icon brand" role="img" aria-label="ScholarHelm JA"></div><h1>${title}</h1><p>${sub}</p></div><!--bio-->`;',
    'const authHero = (title, sub) => `<div class="auth-hero"><div class="app-icon brand" role="img" aria-label="ScholarHelm JA"></div><h1>${title}</h1><p>${sub}</p><button type="button" class="demo-acc-btn" data-demo-accounts="1">${I.idcard}Demo accounts</button></div><!--bio-->`;')
# 5 Remove printed PINs, IDs and e-mail hints from every sign-in screen (now only on the Demo accounts sheet).
rep("5 PIN hint student landing", '''      <div class="hint">Demo: sign in as Daniel Forbes at Manning's High (<code>${esc(wx.no)}</code>) or Tajay Brown at Demo High (<code>${esc(ex.no)}</code>), PIN <code>1234</code>, or with Google as <code>shanique.williams@gmail.com</code>.</div></div>`;''',
    '''      </div>`;''')
rep("5 PIN hint student sign-in", '''        <div class="hint">Demo: try Daniel Forbes at Manning's High, ID <code>${esc(wx.no)}</code>, or Tajay Brown at Demo High, ID <code>${esc(ex.no)}</code>. PIN <code>1234</code> for both.</div>\n''', "")
rep("5 PIN hint gate", '''        <div class="hint">Demo: <code>GATE-DHS-01</code> (Mr. Leroy Grant, day shift) or <code>GATE-DHS-02</code> (Ms. Sharon Dixon). PIN <code>${GATE_PIN}</code>. The principal creates each gate officer's account.</div>''',
    '''        <p class="footnote">The principal creates each gate officer's account.</p>''')
rep("5 phone hint parent", '''          <div class="hint">Demo: try <code>876-555-0101</code> (Marcia Williams, Shanique's mother), <code>876-555-0405</code> (Michael Forbes, Manning's High) or <code>876-555-0651</code> (Nadine Clarke, Savanna La Mar Primary). The code shows on screen here; in the real app it arrives by text.</div>''',
    '''          <p class="footnote">In this demo the code shows on screen; in the real app it arrives by text.</p>''')
rep("5 PIN hint admin", '''        <div class="hint">Demo: <code>ADM-DHS-01</code> (Mrs. Henry, Principal) or Google <code>principal@demohigh.edu.jm</code>. PIN <code>${ADMIN_PIN}</code>.</div>\n''', "")
rep("5 phone hint driver", '''          <div class="hint">Demo: <code>${esc(bus("bus1").driverPhone)}</code> (${esc(bus("bus1").driver)}). Drivers the school has just added get a text inviting them to sign in.</div>''',
    '''          <p class="footnote">Drivers the school has just added get a text inviting them to sign in.</p>''')
rep("5 PIN hint driver PIN", '''          <div class="hint">Demo: ${["bus1", "wbus5", "jbus1"].map((id) => bus(id)).map((x) => `<code>${esc(x.plate)}</code> (${esc(x.driver)}, ${esc(x.number)})`).join(", ")}. PIN <code>${DRIVER_PIN}</code>.</div>\n''', "")
rep("5 PIN hint teacher", '''        <div class="hint">Demo: ${ex}. PIN <code>${isT ? STAFF_PIN : DRIVER_PIN}</code>.${isT ? ` Dean of Discipline: <code>DHS-DEAN</code>. Guidance Counsellor: <code>DHS-GUIDE</code>.` : ""}</div>\n''', "")
rep("5 email hint", '<div class="hint">Demo: ${!S.role ? "<code>marcia.williams@gmail.com</code>', '<div class="hint" hidden>${!S.role ? "<code>marcia.williams@gmail.com</code>')
rep("5 welcome hint", 'Apple, Google or Email takes you straight to your own version: the school has linked your account as a parent, student, teacher, driver or admin. Demo: try <code>876-555-0101</code> (a parent).</div>',
    'Apple, Google or Email takes you straight to your own version: the school has linked your account as a parent, student, teacher, driver or admin.</div>')
# 5/3 Transport and staff screens never show a PIN.
rep("5 transport PIN", '<span style="flex:1;text-align:right" class="mono">${esc(b.plate)} · PIN ${DRIVER_PIN}</span>', '<span style="flex:1;text-align:right" class="mono">${esc(b.plate)}</span>')
rep("5 admin PIN row", '<span class="v">${esc(a.adminId)} · PIN ${ADMIN_PIN}</span>', '<span class="v">${esc(a.adminId)}</span>')
rep("5 admin added banner", 'body: `Signs in with ${a.email} or Admin ID ${a.adminId}, PIN ${ADMIN_PIN}.` }', 'body: `Signs in with ${a.email} or Admin ID ${a.adminId}. They choose their own PIN.` }')
rep("5 teacher added text", '`Signs in with Staff ID ${staffIdOf(cls)} (PIN ${STAFF_PIN})${v.email ? " or " + v.email : ""}.`', '`Signs in with Staff ID ${staffIdOf(cls)}${v.email ? " or " + v.email : ""}. They choose their own PIN.`')
rep("5 driver added banner", 'body: `Replaces ${was}. Signs in with Driver ID ${b.plate}, PIN ${DRIVER_PIN}.` }', 'body: `Replaces ${was}. Signs in with Driver ID ${b.plate}. They choose their own PIN.` }')
# Privacy: e-mail addresses that look real (gmail.com) become obviously invented example.com ones.
js = region(JS_START, "</script>")
sub_in_region("privacy gmail→example.com", js, r"@gmail\.com", lambda m: "@example.com", 9, 9)
# 3 "Use my own phone number & email" becomes a plain, fully visible text link (and is kept in memory only, see 5).
rep("3 mine link", '''const mineBtn = (role) => `<button type="button" class="mine-btn" data-mine="${role}">${I.idcard}<span><b>${MINE && (role === "any" || (MINE.roles || []).includes(role)) ? `Signed up as ${esc(MINE.name)}` : "Use my own phone number & email"}</b><span>${MINE && (role === "any" || (MINE.roles || []).includes(role)) ? `${esc(MINE.phone)} · ${esc(MINE.email)} · tap to change` : "Try the demo with your real details"}</span></span></button>`;''',
    '''const mineBtn = (role) => `<p class="mine-link"><button type="button" class="link-btn" data-mine="${role}">${MINE && (role === "any" || (MINE.roles || []).includes(role)) ? `Signed up as ${esc(MINE.name)} · change` : "Use my own phone number and email"}</button></p>`;''')
rep("5 mine in memory only", '''const saveMine = () => { try { MINE ? localStorage.setItem("sc-mine", JSON.stringify(MINE)) : localStorage.removeItem("sc-mine"); } catch (_) { /* optional */ } };''',
    '''const saveMine = () => { try { localStorage.removeItem("sc-mine"); } catch (_) { /* nothing saved */ } }; // polish v3 s5: your own details stay in memory only, never saved unencrypted on the phone''')
rep("5 mine not loaded", '''const loadMine = () => { try { return JSON.parse(localStorage.getItem("sc-mine") || "null"); } catch (_) { return null; } };''',
    '''const loadMine = () => { try { localStorage.removeItem("sc-mine"); } catch (_) { /* nothing saved */ } return null; };''')
rep("5 mine sheet wording", 'Saved on this phone only.</span>', 'Kept only until you close this page.</span>')
# 4 Apple and Google sign-in are clearly labelled as simulated.
rep("4 SSO simulated note", '''Continue with Email</button>
    </div><div class="or"><span>or</span></div>`;''', '''Continue with Email</button>
      <p class="sso-note">Apple and Google sign-in are simulated in this demo. No real account is used.</p>
    </div><div class="or"><span>or</span></div>`;''')
rep("4 SSO picker note", '<span class="demo">Demo: the real ${kind === "apple" ? "Apple" : "Google"} sign-in can\'t open inside claude.ai. It works in the ScholarHelm JA app.</span></div>`;',
    '<span class="demo">Simulated in this demo file: no real ${kind === "apple" ? "Apple" : "Google"} account is used. [Owner to fill in: Apple and Google sign-in, yes or no]</span></div>`;', count=2)
rep("4 Face ID simulated note", '<span>Demo: claude.ai doesn\'t let this page use the real ${bioName()}. The ScholarHelm JA app does.</span>', '<span>Simulated in this demo file. The real app uses your phone\'s own ${bioName()}.</span>')

# 3 Role picker: shorter cards (name and one short line).
rep("3 role cards short", '<b>${esc(r.name)}</b><span>${esc(r.blurb)}</span>${S.lastRole === k ? `<span class="pill b">Last used</span>` : ""}</button>',
    '<b>${esc(r.name)}</b><span>${esc(ROLE_SHORT[k] || r.blurb)}</span>${S.lastRole === k ? `<span class="pill b">Last used</span>` : ""}</button>')
rep("3 role short lines", '  // A student signs in (or registers: parish, then school) before anything else.',
    '  const ROLE_SHORT = { parent: "Bus, attendance, grades and messages", student: "Your bus, timetable, homework and grades", teacher: "Register, grades and messages", driver: "Start your run and tick students on", admin: "People, transport, notices and billing", security: "Visitors and early pickups" };\n'
    '  // A student signs in (or registers: parish, then school) before anything else.')

# 3 Home: the Face ID offer and the "New sign-in" card: at most one, small, never on the driver's screen
#   (where "Start School Run" must stay at the top).
rep("3 one banner, never on driver", '(() => { const top = bioaOffer() + newDeviceCard(); return top || tourCard(); })()',
    '(() => { if (S.role === "driver") return ""; const top = newDeviceCard() || bioaOffer(); return top || tourCard(); })()')
rep("3 Face ID offer dismiss", '<div class="card pad bio-offer" data-bioa-offer="1">${bioIcon}', '<div class="card pad bio-offer small-banner" data-bioa-offer="1">${bioIcon}')
rep("3 new sign-in small", '<div class="card pad newdev-card">${I.shield}', '<div class="card pad newdev-card small-banner">${I.shield}')

# 3 Home order (parent and student): Today, then what needs you, then the child's day, then Shortcuts;
#   "Keep ... on track" and the daily cards move lower; "Today" is no longer used twice.
rep("3 home order", '''      ${searchBar()}${todayStrip()}${dailyCards()}\n      ${att.length ?''', '''      ${searchBar()}${todayStrip()}\n      ${att.length ?''')
rep("3 home order 2", '''      ${stu ? (pushSmartNotes(stu), smartCard(stu, "student")) : kids.filter((k) => k.schoolId === "dhs").map((k) => smartCard(k, "parent").replace(/data-go="mygrades"/g, 'data-go="grades"').replace(/data-ask="[^"]*"/g, 'data-go="grades"')).join("")}
      <section class="home-group">${homeSec(S.role === "student" ? "Your day" : kids.length > 1 ? "Your children today" : "Today")}''',
    '''      <section class="home-group">${homeSec(S.role === "student" ? "Your day" : kids.length > 1 ? "Your children's day" : `${esc(kids[0] ? first(kids[0].name) : "Your child")}'s day`)}''')
rep("3 home order 3", '''      ${stu ? "" : `<section class="home-group">${homeSec("Shortcuts")}<div class="tiles">${tiles.join("")}</div></section>`}
      ${stu && stu.schoolId === "dhs" ? askHtml(stu) : ""}
      ${stu ? `<section class="home-group">${homeSec("Shortcuts")}<div class="tiles">${tiles.join("")}</div></section>` : ""}''',
    '''      <section class="home-group">${homeSec("Shortcuts")}<div class="tiles">${tiles.join("")}</div></section>
      ${dailyCards()}
      ${stu ? (pushSmartNotes(stu), smartCard(stu, "student")) : kids.filter((k) => k.schoolId === "dhs").map((k) => smartCard(k, "parent").replace(/data-go="mygrades"/g, 'data-go="grades"').replace(/data-ask="[^"]*"/g, 'data-go="grades"')).join("")}
      ${stu && stu.schoolId === "dhs" ? askHtml(stu) : ""}''')

# 3 Bus: a student only ever sees their own bus and their own family (the bug where a student saw Bus 9
#   and Daniel and Danielle Forbes: the sync below was skipped while any demo trip was running).
rep("3 student own bus", 'if (me && S.me !== me.id) { S.me = me.id; S.viewParent = me.parentId; if (!S.trip && me.busId) { S.driverBus = me.busId; S.busParish = null; S.boarding = {}; S.scans = []; } }',
    'if (me && S.me !== me.id) { S.me = me.id; S.viewParent = me.parentId; if (!S.trip && me.busId) { S.driverBus = me.busId; S.busParish = null; S.boarding = {}; S.scans = []; } }\n'
    '      if (me) { S.viewParent = me.parentId; if (me.busId && S.driverBus !== me.busId) { S.driverBus = me.busId; S.busParish = null; if (!S.trip) { S.boarding = {}; S.scans = []; } } } // polish v3: always the student\'s own bus and family')
rep("3 family only in bus view", '''    const busParents = [...new Set(everyone().filter((s) => s.busId === b.id).map((s) => s.parentId))].map((id) => S.parents.find((x) => x.id === id));''',
    '''    const ownFam = S.role === "student" ? (findStudent(S.stu.signedIn) || {}).parentId : S.role === "parent" ? S.auth.parent : null;
    const busParents = [...new Set(everyone().filter((s) => s.busId === b.id).map((s) => s.parentId))].map((id) => S.parents.find((x) => x.id === id)).filter((x) => !ownFam || x.id === ownFam || (S.role === "parent" && myKids().some((k) => k.parentId === x.id)));
    if (!busParents.length) return busPublicView(b); // polish v3: never another family's names''')
rep("3 Your Bus", '''<div class="group-head"><span class="group-title">${kids.length > 1 ? "Your Children's Bus" : "Your Child's Bus"}</span></div>''',
    '''<div class="group-head"><span class="group-title">${S.role === "student" ? "Your Bus" : kids.length > 1 ? "Your Children's Bus" : "Your Child's Bus"}</span></div>''')
# 3 Driver: Emergency clearly separate from the everyday buttons.
rep("3 Emergency separate", '<button class="btn sos big" data-dv="sos">${I.bell}Emergency</button>',
    '<div class="dv-emergency"><span class="dv-emergency-label">Emergency only</span><button class="btn sos big" data-dv="sos">${I.bell}Emergency</button></div>')

# 3 Teacher: "Messages" (not "Texts"); "Reset Demo" off the Messages screen (it stays in Settings).
rep("3 Texts→Messages title", '<h1>Texts</h1><button class="icon-btn" id="compose" aria-label="New message">', '<h1>Messages</h1><button class="icon-btn" id="compose" aria-label="New message">')
rep("3 Texts seg", 'seg("txmode", "", [["texts", "Texts"], ["class", "Class Updates"]', 'seg("txmode", "", [["texts", "Messages"], ["class", "Class Updates"]')
rep("3 Reset Demo removed", '''      <div style="display:flex;justify-content:flex-end"><button class="btn gray small" id="reset">Reset Demo</button></div>`;''', '''      `;''')
# 3 Teacher Students screen: no "Student Sign In" button.
rep("3 Student Sign In removed", '''        <button class="btn tinted big" data-stu="signin">Student Sign In</button>\n''', "")
# 3 Admin People: shorter segment label so "Attendance" is not cut.
rep("3 People seg", '[["students", "Students"], ["attendance", "Attendance"], ["staff", "Staff"], ["parents", "Parents"]]', '[["students", "Students"], ["attendance", "Absence"], ["staff", "Staff"], ["parents", "Parents"]]')
# 3 Data protection officer: name, e-mail and phone on their own lines so nothing is cut off.
rep("3 DPO wrap", '<span class="title">${esc(dpo().name)}</span><span class="detail">${esc(dpo().email)} · ${esc(dpo().phone)}</span>',
    '<span class="title">${esc(dpo().name)}</span><span class="detail wrap-any">${esc(dpo().email)}</span><span class="detail">${esc(dpo().phone)}</span>')
# 3 Grades: class position is a school setting, off by default.
rep("3 class position off", '<div><span>Class position</span><b>${pos} of ${mates.length} in ${esc(cname(k.classId))}</b></div>',
    '${SHOW_CLASS_POSITION ? `<div><span>Class position</span><b>${pos} of ${mates.length} in ${esc(cname(k.classId))}</b></div>` : ""}')
rep("3 class position setting", '  const SETUP_FEE = 50000, MONTHLY_FEE = 20000, ADMIN_PIN = "9753";',
    '  const SETUP_FEE = 50000, MONTHLY_FEE = 20000, ADMIN_PIN = "9753";\n  const SHOW_CLASS_POSITION = false; // school setting, off by default. [Owner to fill in: show class position to parents and students, yes or no]')
# 3 Absence note: styled "Take Photo" / "Choose Photo" buttons instead of the raw file input.
rep("3 absence upload buttons", '<label class="frow"><span>Photo of the note</span><input name="photo" type="file" accept="image/*" capture="environment" data-an-photo="1"></label>',
    '<div class="frow"><span>Photo of the note</span><span class="up-btns"><label class="btn gray small">${I.camera}Take Photo<input name="photo" type="file" accept="image/*" capture="environment" data-an-photo="1" class="vh-input"></label><label class="btn gray small">${I.doc}Choose Photo<input name="photo2" type="file" accept="image/*" data-an-photo="1" class="vh-input"></label></span></div>')

# 4 Dead button: Seating plan crashed for the Dean and Guidance Counsellor (they have no classes of their own); they now see the school's classes.
rep("4 seating for dean/guidance", 'const cls = S.role === "teacher" ? myTeachClasses() : activeClasses().map((c) => c.id), cid = cls.includes(S.seatCls) ? S.seatCls : (S.role === "teacher" && cls.includes(meTeacher()[2].id)',
    'const cls = S.role === "teacher" && !S.staffKind && myTeachClasses().length ? myTeachClasses() : activeClasses().map((c) => c.id), cid = cls.includes(S.seatCls) ? S.seatCls : (S.role === "teacher" && !S.staffKind && cls.includes(meTeacher()[2].id)')
# 3 "Reset Demo" lives in Settings only (demo only).
rep("3 Reset Demo in Settings", '${me ? `<div class="card list"><button class="row tap danger" id="sign-out">Sign Out</button></div>` : ""}',
    '<div class="card list"><button class="row tap" id="reset">Reset Demo</button></div><p class="footnote">Demo only: puts every invented record back to the start.</p>\n      ${me ? `<div class="card list"><button class="row tap danger" id="sign-out">Sign Out</button></div>` : ""}')

# 4 Fees: the auxiliary fee is removed completely (round 5, see the section near the end).

# 5 Security & Privacy: no blanket encryption claim in the demo.
rep("5 no encryption claim", '[["Encryption", "All data is encrypted on the way and when stored, with extra encryption on counselling and child-protection records."],',
    '[["This is a demo", "This demo file holds invented data only. Nothing is sent to a server, and nothing here is encrypted. How the real app protects data is confirmed before launch."],')

# 5 Offline copy: nothing personal saved unencrypted on the phone ("sc-offline" removed); the copy lives in memory only.
rep("5 sc-offline memory only", '    try { localStorage.setItem("sc-offline", JSON.stringify(snap)); } catch (_) { /* storage is optional */ }',
    '    OFFLINE_MEM = snap; // polish v3 s5: kept in memory only; nothing personal is written to the phone unencrypted')
rep("5 sc-offline load", '  const loadOffline = () => { try { return JSON.parse(localStorage.getItem("sc-offline") || "null"); } catch (_) { return null; } };',
    '  let OFFLINE_MEM = null; try { localStorage.removeItem("sc-offline"); } catch (_) { /* nothing saved */ }\n  const loadOffline = () => OFFLINE_MEM;')
rep("5 sc-offline wipe on sign-out", 'try { localStorage.removeItem("sc-offline"); } catch (_) { /* nothing saved */ } // offline copies are wiped when you sign out',
    'OFFLINE_MEM = null; try { localStorage.removeItem("sc-offline"); } catch (_) { /* nothing saved */ } // offline copies are wiped when you sign out')

# 5 qrcode-generator is bundled in the head, so the gate's fallback loader no longer reaches out to cdnjs.
rep("5 qrcode no CDN fallback", 'try { if (!window.qrcode) await new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });',
    'try { if (!window.qrcode) throw new Error("qrcode not bundled");')

# 5 pdf.js: bundled copy (no CDN) and isEvalSupported:false on every getDocument call (CVE-2024-4367).
rep("5 pdf.js bundled loader", '''      const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; ok(window.pdfjsLib); };''',
    '''      const blobUrl = (id) => URL.createObjectURL(new Blob([document.getElementById(id).textContent], { type: "text/javascript" }));
      const sc = document.createElement("script"); sc.src = blobUrl("vendor-pdfjs"); // bundled pdf.js 3.11.174, no CDN
      sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = blobUrl("vendor-pdfjs-worker"); ok(window.pdfjsLib); };''')
rep("5 pdf.js isEvalSupported", 'lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })', 'lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false })')
js = region(JS_START, "</script>")
if len(re.findall(r"getDocument\(", html[js[0]:js[1]])) != len(re.findall(r"getDocument\(\{[^}]*isEvalSupported: false", html[js[0]:js[1]])):
    fail("a pdf.js getDocument call lacks isEvalSupported:false")

# 5 SheetJS: 0.18.5 from cdnjs had known flaws. Use the official 0.20.3 when it is in vendor/, otherwise CSV only.
if XLSX:
    rep("5 xlsx bundled", 'const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";',
        'const sc = document.createElement("script"); sc.src = URL.createObjectURL(new Blob([document.getElementById("vendor-xlsx").textContent], { type: "text/javascript" })); // bundled SheetJS 0.20.3')
else:
    rep("5 xlsx removed", '''  const loadXlsx = () => window.XLSX ? Promise.resolve(window.XLSX) : (xlsxReady = xlsxReady || new Promise((ok, bad) => {
    const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    sc.onload = () => ok(window.XLSX); sc.onerror = () => { xlsxReady = null; bad(new Error("xlsx")); }; document.head.appendChild(sc);
  }));''', '''  // polish v3 s5: SheetJS 0.18.5 (known flaws) is no longer loaded from a CDN. This demo file reads CSV only.
  const loadXlsx = () => Promise.reject(new Error("xlsx not bundled"));''')
    rep("5 xlsx message", 'return formError("gb-imp-error", "Couldn\'t read that Excel file. Save it as CSV and try again.");',
        'return formError("gb-imp-error", "Excel files can\'t be read in this demo file. In Excel, choose Save As, then CSV, and upload that.");')
    rep("5 xlsx accept", 'accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv"', 'accept=".csv,.tsv,.txt,text/csv"')

# 4 Claude-only features: no window.claude in this file. AI features say "Coming later"; downloads save a real file.
rep("4 no claude sample", 'let SAMPLE = null; (async () => { try { if (window.claude && window.claude.use) SAMPLE = await window.claude.use("sample"); } catch (_) { SAMPLE = null; } })();',
    'let SAMPLE = null; // polish v3 s4: AI features are "Coming later" in this demo file (no window.claude). [Owner to fill in: AI provider and budget; attorney to confirm sending student data to an AI service]')
rep("4 no claude db", '(async () => { try { DB = window.claude && window.claude.use ? await window.claude.use("db") : null; } catch (_) { DB = null; } if (DB) { cloudQ.splice(0).forEach(cloudSave); cloudLoad(); } })();',
    '/* polish v3 s4: cloud saving of the activity record is "Coming later" in this demo file; activity stays in memory on this page. */')
rep("4 cloud wording", '["Saved on this device · open in the Claude app to save to the cloud", "o"]', '["Kept on this page only · cloud saving is coming later", "o"]')
rep("4 download csv", '(async () => { try { const dl = window.claude && window.claude.use ? await window.claude.use("downloads") : null; if (!dl) return copyText(csv, "The spreadsheet");',
    '(async () => { try { const dl = DEMO_DL; if (!dl) return copyText(csv, "The spreadsheet");')
rep("4 download my data", 'const dl = await claude.use("downloads"); if (!dl) return copyText(text, "Your child\'s information");', 'const dl = DEMO_DL; if (!dl) return copyText(text, "Your child\'s information");')
rep("4 download calendar", 'const dl = await claude.use("downloads"); if (!dl) return copyText(text, "The calendar");', 'const dl = DEMO_DL; if (!dl) return copyText(text, "The calendar");')
rep("4 download board pack", 'const dl = await claude.use("downloads"); if (!dl) return copyText($("#board-doc").innerText, "The board pack");', 'const dl = DEMO_DL; if (!dl) return copyText($("#board-doc").innerText, "The board pack");')
rep("4 translate coming later", 'try { const s = await claude.use("sample"); if (!s) return null; const r = await s(`Translate', 'try { const s = null; if (!s) return null; const r = await s(`Translate')
rep("4 translate message", 'title: "Translation isn\'t available here", body: "The real app translates every message into the language you choose." }',
    'title: "Coming later", body: "Translation is not available in this demo file." }')
rep("4 help assistant local", 'try { const s = await claude.use("sample"); if (s) { const r = await s(`You are ScholarHelm JA\'s help assistant', 'try { const s = null; if (s) { const r = await s(`You are ScholarHelm JA\'s help assistant')
rep("4 study assistant intro", '"Your study helper. Maths practice works right here; explanations and marking for every subject need Claude, which is on when you open ScholarHelm JA in the Claude app or claude.ai."',
    '"Your study helper. Maths practice works right here. Coming later: explanations and marking for every subject are not available in this demo file."')
rep("4 study assistant reply", '`I need Claude to ${t.mode === "explain" ? "explain topics" : "help with that"}. Open ScholarHelm JA in the Claude app or on claude.ai and allow it when asked.',
    '`Coming later: ${t.mode === "explain" ? "explaining topics" : "this kind of help"} is not available in this demo file.')
rep("4 lesson plans", '(Claude writes topic-specific activities and quiz questions with answers when ScholarHelm JA is opened in the Claude app or on claude.ai.)',
    '(Coming later: topic-specific activities and quiz questions with answers. Not available in this demo file.)')
rep("4 question papers", 'paper: `Claude writes ${d.sub} papers when ScholarHelm JA is opened in the Claude app or on claude.ai. Here, Mathematics papers are generated and marked automatically.`',
    'paper: `Coming later: ${d.sub} papers are not available in this demo file. Mathematics papers are generated and marked here.`')
rep("4 S Automation note", 'S Automation uses Claude, which is on when ScholarHelm JA is opened in the Claude app or on claude.ai. Here it can still calculate grades from marks you paste and write report comments for students on ScholarHelm JA.',
    'Coming later: AI help in S Automation is not available in this demo file. Here it can still calculate grades from marks you paste and write report comments for students on ScholarHelm JA.')
rep("4 S Automation reply", '"S Automation needs Claude for this. Open ScholarHelm JA in the Claude app or on claude.ai and allow it when asked. (Here it can calculate grades from pasted marks and write report comments for students on ScholarHelm JA.)"',
    '"Coming later: this is not available in this demo file. (Here it can calculate grades from pasted marks and write report comments for students on ScholarHelm JA.)"')

# 4 Listen: only offered when the phone can actually speak (speech synthesis AND at least one voice).
rep("4 Listen hidden", 'const canSpeak = () => "speechSynthesis" in window;',
    'const canSpeak = () => { try { return "speechSynthesis" in window && speechSynthesis.getVoices().length > 0; } catch (_) { return false; } };\n'
    '  try { if ("speechSynthesis" in window) speechSynthesis.addEventListener("voiceschanged", () => { if (S && S.role) rerenderKeepScroll(); }); } catch (_) { /* no speech */ }')

# =====================================================================
# Appended JS (inside the app's closure, just before start-up)
# =====================================================================
APP_JS = r'''
  // ======== polish v3 additions ========
  // 4 Downloads save a real file in any browser (they used to need the Claude app).
  const DEMO_DL = { save: ({ filename, data }) => { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([data], { type: /\.json$/.test(filename) ? "application/json" : /\.ics$/.test(filename) ? "text/calendar" : /\.html?$/.test(filename) ? "text/html" : "text/csv" }));
    a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); banner({ app: "ScholarHelm JA", title: "Saved", body: `${filename} is in your downloads.` }); return Promise.resolve(); } };
  // 3/5 Demo accounts: the only place demo logins are shown. Invented, not real.
  function demoAccounts() {
    const par = S.parents.find((x) => x.phone === "876-555-0101"), par2 = S.parents.find((x) => x.phone === "876-555-0405");
    const tj = everyone().find((k) => k.name === "Tajay Brown"), dn = everyone().find((k) => k.name === "Daniel Forbes");
    const c = classes.find((x) => x.id === "c11b"), b = bus("bus1"), adm = S.staff.find((x) => x.adminId === "ADM-DHS-01") || S.staff[0], g = GATE_STAFF[0];
    const code = (t) => `<code>${esc(t)}</code>`;
    const rows = [
      // v10: one tap, no PINs or passwords shown (Part 4, A2).
      ["parent", "Parent", par ? `${par.name}, ${HOME.name}` : "", `Two children at ${HOME.short || HOME.name}: Shanique (11B) and Jaden (7A).`],
      ["parent2", `Parent (${schoolById("DWH").short || schoolById("DWH").name})`, par2 ? par2.name : "", "Two children: Daniel (11B) and Danielle (9A)."],
      ["student", "Student", tj ? `${tj.name}, ${HOME.name}` : "", "Grade 11, on Bus 12."],
      ["student2", `Student (${schoolById("DWH").short || schoolById("DWH").name})`, dn ? dn.name : "", "Grade 11, on Bus 9."],
      ["teacher", "Teacher", c ? `${c.teacher}, form teacher of ${c.name}` : "", `${HOME.name}.`],
      ["dean", "Dean of Discipline", STAFF_SPECIAL["DHS-DEAN"][1], `${HOME.name}.`],
      ["guide", "Guidance Counsellor", STAFF_SPECIAL["DHS-GUIDE"][1], `${HOME.name}.`],
      ["driver", "Bus Driver", `${b.driver}, ${b.number}`, `${HOME.name}.`],
      ["admin", "School Admin", adm ? `${adm.name}, ${adm.title}` : "", `${HOME.name}.`],
      ["security", "Gate Security", g.name, `${HOME.name}, front gate.`],
      ["ministry", "Ministry Reports", "A tool inside School Admin", "Sign in as School Admin, then Overview, Principal's tools, Ministry reports. Totals only, never names."],
    ];
    const el = sheet(`<b>Demo accounts</b><span class="demo-acc-warn">${I.warn}Invented demo logins — not real</span>
      <span class="sub">Everyone here is made up. Tap Use to sign in straight away.</span>
      <div class="card list demo-acc-list">${rows.map(([k, role, who, how]) => `<div class="row demo-acc-row"><span class="main"><span class="title">${esc(role)}</span>${who ? `<span class="detail">${esc(who)}</span>` : ""}<span class="detail">${how}</span></span><button type="button" class="btn tinted small" data-demo-acc="${k}" aria-label="Use the ${esc(role)} demo account">Use</button></div>`).join("")}</div>`);
    el.classList.add("demo-acc-sheet");
  }
  function useDemo(k) {
    closeSheet();
    const into = (role) => { S.authCode = null; S.authEmail = null; S.tfaCtx = null; S.onboard = null; if (S.role !== role) enterRole(role, true); };
    if (k === "parent" || k === "parent2") { into("parent"); return finishSignIn("parent", S.parents.find((x) => x.phone === (k === "parent" ? "876-555-0101" : "876-555-0405"))); }
    if (k === "student" || k === "student2") { into("student"); return finishSignIn("student", everyone().find((x) => x.name === (k === "student" ? "Tajay Brown" : "Daniel Forbes"))); }
    if (k === "teacher") { into("teacher"); S.staffKind = null; S.staffTitle = null; return finishSignIn("teacher", classes.find((x) => x.id === "c11b")); }
    if (k === "dean" || k === "guide") { into("teacher"); const sp = STAFF_SPECIAL[k === "dean" ? "DHS-DEAN" : "DHS-GUIDE"];
      S.staffKind = sp[0]; S.staffTitle = sp[2]; S.auth.teacher = sp[1]; banner({ app: "ScholarHelm JA", title: `Welcome, ${sp[1]}`, body: `Signed in as ${sp[2]}.` }); S.tab = "office"; render(); window.scrollTo(0, 0); return; }
    if (k === "driver") { into("driver"); return finishSignIn("driver", bus("bus1")); }
    if (k === "admin" || k === "ministry") { into("admin"); finishSignIn("admin", S.staff.find((x) => x.adminId === "ADM-DHS-01") || S.staff[0]); if (k === "ministry") setTimeout(() => openTool("reports"), 450); return; }
    if (k === "security") { into("security"); const g = GATE_STAFF[0]; S.auth.security = g.id; audit(`${g.name} signed in at the front gate`); banner({ app: "ScholarHelm JA", title: `Welcome, ${g.name}`, body: g.shift }); S.tab = "gate"; render(); window.scrollTo(0, 0); }
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-demo-accounts], [data-demo-acc]"); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    if (t.dataset.demoAccounts) return demoAccounts();
    useDemo(t.dataset.demoAcc);
  }, true);
  // 3 Dates and times: every date or time box repeats its value in words underneath ("Tuesday 8 December 2026", "10:00 am"),
  //   because phones can show their own pickers month-first or as "am 10:00".
  const t12 = (hm) => { const [h, m] = hm.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
  const inWords = (inp) => { const v = inp.value; if (!v) return ""; if (inp.type === "date") return fmtDate(v, true); if (inp.type === "time") return t12(v); const [d, tm] = v.split("T"); return `${fmtDate(d, true)}, ${t12(tm || "00:00")}`; };
  function dateWords(root) {
    $$('input[type="date"], input[type="time"], input[type="datetime-local"]', root).forEach((inp) => {
      let w = inp.nextElementSibling; if (!w || !w.classList.contains("date-words")) { w = document.createElement("span"); w.className = "date-words"; w.setAttribute("aria-live", "polite"); inp.after(w); }
      const words = inWords(inp); if (w.textContent !== words) w.textContent = words; // only touch the page when the words change (no observer loop)
    });
  }
  new MutationObserver(() => dateWords(document)).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("input", (e) => { if (e.target.matches && e.target.matches('input[type="date"], input[type="time"], input[type="datetime-local"]')) dateWords(e.target.parentElement); });
'''
rep("appended app JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', APP_JS + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')

# =====================================================================
# Appended CSS (last in the stylesheet, so it refines what is there)
# =====================================================================
APP_CSS = r'''
/* ======== polish v3: refine, don't redesign ======== */
/* 2i Text colours that pass WCAG 2.2 AA (4.5:1); bright shades stay for dots, icons and fills. */
:root:not([data-theme="dark"]) { --label2: #6a6a72; --green-ink: #1f7a3a; --orange-ink: #b45309; --red-ink: #c0281e; }
:root[data-theme="dark"] { --red-ink: #ff453a; }
html.hc:not([data-theme="dark"]) { --label2: #3a3a40; }
/* 2d Two shadows only: one soft card shadow, one sheet shadow. */
:root { --sh-card: 0 1px 2px rgba(15, 23, 42, .04), 0 8px 24px -16px rgba(15, 23, 42, .22); --sh-sheet: 0 10px 40px rgba(0, 0, 0, .22); --glass-shadow: var(--sh-sheet); }
.app-icon, .app-icon.brand { box-shadow: var(--sh-card) !important; }          /* no green glow under the logo */
.sos-card { box-shadow: inset 0 0 0 2px var(--red) !important; }              /* no red glow under SOS */
.start-run, .start-run.test, .idcard, .plan-card, .home-hero, .tile-ico, .set-av, .role-btn.me-btn, .imp-card, .imp-card.good { box-shadow: var(--sh-card) !important; }
.imp-card { box-shadow: inset 0 0 0 1.5px var(--red) !important; } .imp-card.good { box-shadow: inset 0 0 0 1.5px var(--green) !important; }
.bio-box, .sso-box, #coach, .panel, .banner { box-shadow: var(--sh-sheet) !important; }
/* 2e Flat fills instead of decorative gradients (the soft background stays). */
.idcard { background: var(--tint) !important; }
.leave-card, .fs-card.leave-now .fs-eta { background: var(--orange) !important; color: #000 !important; }
.banner .appicon { background: var(--green) !important; } .banner .appicon.school { background: var(--tint) !important; }
.start-run { background: var(--green) !important; } .start-run.test { background: var(--tint) !important; }
.app-icon:not(.brand) { background: var(--tint) !important; }
.role-btn.me-btn, .set-av { background: var(--tint) !important; }
.tile-ico::after, .ico::after, .role-ico::after, .pickup-ico::after, .avatar::after, .btn.filled::before, .btn.filled::after { background: none !important; }
.avatar { background-image: none !important; }
.g-tile { background: var(--green) !important; }
.sa-launch, .reg-school, .pause-card { background: var(--card) !important; }
/* 3 Billing: a flat card in the app's style instead of the dark green gradient. */
.plan-card, .plan-card.paused { background: var(--card) !important; color: var(--label) !important; }
.plan-card.paused { box-shadow: inset 0 0 0 1.5px var(--red) !important; }
.plan-name, .plan-due b { color: var(--green-ink) !important; }
.plan-due { border-top-color: var(--sep) !important; }
.plan-card .btn.gray { background: var(--fill) !important; color: var(--tint) !important; }
.plan-card .cycle-seg { background: var(--fill) !important; } .plan-card .cycle-seg button { color: var(--label) !important; } .plan-card .cycle-seg .seg-thumb { background: var(--seg-thumb) !important; }
/* 2f Background: the same pastel aurora, moving once on load (6 s) and then still; no loop at all with reduce motion. */
.aurora i:nth-child(1) { animation: drift1 6s ease-out 1 both !important; }
.aurora i:nth-child(2) { animation: drift2 6s ease-out 1 both !important; }
.aurora i:nth-child(3) { animation: drift1 6s ease-out 1 reverse both !important; }
.leave-card { animation: none !important; } /* the "nudge" loop was decoration */
@media (prefers-reduced-motion: reduce) { .aurora i { animation: none !important; } }
/* 2g Shortcut tiles: one consistent tint. */
.tile:nth-child(n) .tile-ico { --c: var(--tint); background: color-mix(in srgb, var(--c) 14%, var(--card)); }
/* 2l Small header logo: a crop of the same artwork (the graduate's face), not the whole poster at 22 px. */
.nav-school::before { background-size: 350% !important; background-position: 51% 5% !important; border-radius: 999px !important; }
/* 3 Header school name fits: smaller, and up to two lines. */
.nav-school { font-size: 13px; line-height: 1.15; white-space: normal; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; max-width: 40vw; }
.nav-school::before { float: left; margin-top: 2px; }
/* 3 Role picker: shorter cards, icon beside the name. */
.role-card { grid-template-columns: auto 1fr; column-gap: 12px; row-gap: 2px; align-items: center; padding: 12px 16px; }
.role-card .role-ico { grid-row: span 2; }
.role-card b { font-size: 17px; } .role-card > span:last-child, .role-card > span:nth-child(3) { font-size: 15px; }
.role-card .pill { grid-column: 2; }
/* 3 Demo accounts button and sheet. */
.demo-acc-btn { display: inline-flex; align-items: center; gap: 8px; margin: 12px auto 0; border: 1.5px solid var(--tint); background: var(--card); color: var(--tint); font: inherit; font-size: 15px; font-weight: 600; border-radius: 999px; padding: 8px 16px; min-height: 44px; cursor: pointer; }
.demo-acc-btn .icon { width: 20px; height: 20px; }
.demo-acc-sheet .sso-box { max-height: 88vh; overflow-y: auto; width: min(560px, calc(100vw - 32px)); text-align: left; }
.demo-acc-warn { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 15px; color: var(--orange-ink); background: var(--orange-soft); border-radius: 12px; padding: 8px 12px; }
.demo-acc-warn .icon { width: 20px; height: 20px; flex: none; }
.demo-acc-row { display: flex; align-items: center; gap: 12px; }
.demo-acc-row .main { display: grid; gap: 2px; min-width: 0; flex: 1; }
.demo-acc-row .detail { overflow-wrap: anywhere; }
.demo-acc-row code { font-family: var(--mono); font-weight: 600; color: var(--label); }
/* 3 "Use my own phone number and email" as a plain, fully visible text link. */
.mine-link { text-align: center; margin: 8px 0 0; font-size: 15px; }
.sso-note { margin: 4px 0 0; font-size: 13px; color: var(--label2); text-align: center; }
/* 3 Face ID offer / new sign-in: one small banner. */
.small-banner { padding: 12px !important; gap: 8px !important; font-size: 15px; }
.small-banner b { font-size: 15px; } .small-banner span { font-size: 13px; }
.small-banner > .icon, .small-banner > svg { width: 20px !important; height: 20px !important; }
/* 3 Compact greeting card: same sky and hills, about half the height. */
.home-hero { min-height: 0 !important; padding: 16px 16px 44px !important; }
.home-hero h1 { font-size: 28px !important; }
.home-hero .hs-art { object-fit: cover; }
/* 3 Driver: Emergency clearly apart from the everyday buttons. */
.dv-emergency { display: grid; gap: 8px; margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--sep); }
.dv-emergency-label { font-size: 13px; font-weight: 600; color: var(--red-ink); text-transform: uppercase; letter-spacing: .04em; }
.dv-actions .btn .icon, .delay-card b .icon, .offline-card b .icon { width: 20px; height: 20px; vertical-align: -4px; margin-right: 4px; }
.sos-grid .btn .icon { width: 20px; height: 20px; }
/* Wellbeing faces: the device's own emoji with the word under each. */
.well-face { display: inline-grid; justify-items: center; gap: 2px; } .well-face .emo { font-size: 24px; line-height: 1; } .well-face small { font-size: 12px; color: var(--label2); font-weight: 500; }
.lf-emoji .icon { width: 24px; height: 24px; color: var(--label2); }
.streak-card b .icon, .pause-card b .icon, .card.pad > b > .icon, .ts-good .icon { width: 20px; height: 20px; vertical-align: -4px; margin-right: 4px; }
/* 3 Grades: one quiet line colour with an up or down arrow and number. */
.spark path { stroke: var(--label2) !important; } .spark circle { fill: var(--label2) !important; }
.trend-d.up::before { content: "▲ "; } .trend-d.down::before { content: "▼ "; }
/* 3 School tab filter chips and S Automation suggestions wrap instead of running off the edge. */
.jump { flex-wrap: wrap; overflow: visible; margin: 0; padding: 0; }
.ask-chips { flex-wrap: wrap; overflow: visible; margin: 0; padding: 0; } .ask-chips .chip { white-space: normal; text-align: left; }
/* 3 Timetable lines and long details wrap instead of being clipped. */
.lesson small, .tt-block small, .tt-block span, .row .detail { white-space: normal; overflow-wrap: anywhere; }
.wrap-any { overflow-wrap: anywhere; white-space: normal; }
/* 3 Admin People: search box matches the other fields (no black 1 px border). */
.search, .search-field input, input[type="search"] { border: 0 !important; outline: none; }
/* 3 Styled upload buttons (Absence Notes). */
.up-btns { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
.up-btns .btn { position: relative; overflow: hidden; } .up-btns .btn .icon { width: 20px; height: 20px; }
.vh-input { position: absolute; inset: 0; opacity: 0; cursor: pointer; font-size: 0; }
/* 3 Dates in words under every date or time box. */
.date-words { display: block; flex-basis: 100%; font-size: 13px; color: var(--label2); text-align: right; }
.frow:has(.date-words) { flex-wrap: wrap; }
/* 2i White text on red buttons: the deeper red (5.89:1). */
:root:not([data-theme="dark"]) .btn.sos, :root:not([data-theme="dark"]) .btn.destructive { background: #c0281e !important; }
/* 2a Nothing below 12 px. */
small, .sub, .footnote { font-size: max(12px, 1em); }
'''
rep("appended CSS", "\n</style>\n\n<header", APP_CSS + "\n</style>\n\n<header")

# Calendar (owner, 9 December 2026): iPhone-style month grid with green dots;
# a tapped date opens underneath with a spring. Code in scripts/demo-parts/.
_cal_js = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "demo-parts", "calendar.js"), encoding="utf-8").read()
_cal_css = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "demo-parts", "calendar.css"), encoding="utf-8").read()
_a = "  function calendarView(people) {"
_b = "  // Students: one place for today, what's due and what's coming."
if html.count(_a) != 1 or html.count(_b) != 1 or html.index(_a) > html.index(_b):
    fail("[calendar] markers not found exactly once")
html = html[:html.index(_a)] + _cal_js + html[html.index(_b):]
log.append("calendar: month grid replaces the month list")
rep("calendar CSS", "\n</style>\n\n<header", "\n" + _cal_css + "</style>\n\n<header")

# =====================================================================
# ROUND 5 (owner, 9 December 2026)
#   1 iPhone-style motion everywhere, 2 a liquid-glass tab bar with a lens you can drag,
#   2b liquid glass across the app, 3 the timetable as a week grid, 4 a calmer Grades screen,
#   5 the auxiliary fee removed completely. Big parts live in scripts/demo-parts/.
# =====================================================================
def drop_line(item, snippet):
    """Remove the one whole line that contains `snippet` (it must occur exactly once)."""
    global html
    if html.count(snippet) != 1:
        fail(f"[{item}] expected 1 match, found {html.count(snippet)}: {snippet[:100]!r}")
    i = html.index(snippet)
    a = html.rfind("\n", 0, i) + 1
    b = html.index("\n", i) + 1
    html = html[:a] + html[b:]
    log.append(f"{item}: dropped line with {snippet[:60]!r}")


def drop_between(item, start, end):
    """Remove from `start` up to (not including) `end`; both must be unique."""
    global html
    if html.count(start) != 1 or html.count(end) != 1 or html.index(start) > html.index(end):
        fail(f"[{item}] markers not found exactly once")
    html = html[:html.index(start)] + html[html.index(end):]
    log.append(f"{item}: removed block {start.strip()[:60]!r}")


# ---- 5 Auxiliary fee: every mention and feature goes. The general "Fee reminders & meetings"
#      tool (Notices) and the school's own ScholarHelm billing stay.
rep("r5 fee draft label", 'label: "Auxiliary fee (contribution)", amt: 6000,', 'label: "Field trip fee", amt: 1500,')
drop_line("r5 parent fee card", '<div class="card pad fee-card">${fees()[k.id] ?')
rep("r5 tool title", ', fees: "Auxiliary Fees"', '')
rep("r5 section comment", 'PATH attendance, auxiliary fees and the parish', 'PATH attendance and the parish')
drop_between("r5 fee tool, intro and pay sheet", "  // ---------- Auxiliary fees, paid online through Fygaro or WiPay ----------\n",
             "  // ---------- The parish comparison, without naming any school ----------\n")
rep("r5 tool map", ' fees: feesHtml,', '')
rep("r5 search entry", '["fees pay auxiliary payment", "Auxiliary fees", `data-tool="fees"`, "admin parent"], ', '')
rep("r5 help text", 'reports, discipline, guidance, PATH and fees.', 'reports, discipline, guidance and PATH.')
rep("r5 board stats", ', paid: Object.keys(fees()).length };', ' };')
rep("r5 board intro", 'attendance, results, discipline, PATH and fees.', 'attendance, results, discipline and PATH.')
drop_line("r5 board finance", '<h3>4. Finance</h3>')
rep("r5 board renumber", '<h3>5. Staffing</h3>', '<h3>4. Staffing</h3>')
rep("r5 parent tool row", '["fees", I.card || I.doc, "Fees and balance", "Pay by card through Fygaro or WiPay", "var(--green)"], ', '')
rep("r5 admin row", ' ["fees", I.card || I.doc, "Auxiliary fees", `${Object.keys(fees()).length} of ${kidsAll().length} paid · Fygaro and WiPay`, "var(--green)"],', '')
drop_line("r5 feeRemind", '    if (d.feeRemind) {')
drop_line("r5 feeMark", '    if (d.feeMark) {')
drop_line("r5 payFee", '    if (d.payFee) { payFeeSheet(d.payFee); return true; }')
drop_line("r5 parent fees tool", '    if (el.dataset.tool === "fees" && S.role === "parent")')
drop_line("r5 fee auto switch", '    if (e.target.dataset.feeAuto) {')
rep("r5 guide parents", '; fees through Fygaro or WiPay;', ';')
rep("r5 guide principal", 'PATH, fees, board pack', 'PATH, board pack')
if re.search(r"auxiliary", html, re.I):
    fail("[r5] 'auxiliary' is still in the file")
if re.search(r"\bfees\(\)|feesHtml|payFeeSheet|\bFEE\b", html):
    fail("[r5] a removed fee function is still referenced")

# ---- 3 Timetable: a week grid (Mon to Fri across, periods down) is the default; the day view stays as a toggle.
rep("r5 tt modes", 'const modes = S.role === "parent" ? [["cal", "Calendar"], ["day", "Timetable"]] : [["day", "Timetable"], ["cal", "Calendar"]];',
    'const modes = S.role === "parent" ? [["cal", "Calendar"], ["week", "Timetable"], ["day", "Day"]] : [["week", "Week"], ["day", "Day"], ["cal", "Calendar"]];')
rep("r5 tt week view", '    return timetableDay(modeSeg);\n  };', '    return mode === "week" ? timetableWeek(modeSeg) : timetableDay(modeSeg);\n  };')
rep("r5 tt links to week", 'data-ttmode="day"', 'data-ttmode="week"', count=2)

# ---- 4 Teacher Grades: the class list comes first; importing from a spreadsheet moves below it.
rep("r5 gradebook import below", '${v === "marks" ? importCard() + gradebookBody()', '${v === "marks" ? gradebookBody() + importCard()')

# ---- 1 Motion: sheets and panels finish their closing animation before they are removed.
rep("r5 sheet close", 'const closeSheet = (el) => { el = el || $(".sso-sheet.show"); if (!el) return; el.classList.remove("show"); setTimeout(() => el.remove(), 250); };', 'const closeSheet = (el) => { el = el || $(".sso-sheet.show"); if (!el) return; el.classList.remove("show"); setTimeout(() => el.remove(), 360); };')
rep("r5 panel close", 'el.classList.remove("show"); el.id = ""; setTimeout(() => el.remove(), 320); }', 'el.classList.remove("show"); el.id = ""; setTimeout(() => el.remove(), 420); }')

# ---- Bus (owner): the map gets a camera that can fly to, and gently follow, the bus.
rep("r5 map follow api", '      setPlacing(on) { api.placing = on; host.classList.toggle("placing", on); },',
    '      setPlacing(on) { api.placing = on; host.classList.toggle("placing", on); },\n'
    '      flyToLL(loc, w, dur, off) { w = Math.min(maxW(), Math.max(MIN_W, w)); const h = w / AR, x = X(loc.lng), y = Y(loc.lat) + ((off || 0) / size.h) * h; flyTo({ x0: x - w / 2, y0: y - h / 2, w, h }, dur); },\n'
    '      nudgeTo(loc, k, off) { if (goal || pointers.size) return; const x = X(loc.lng), y = Y(loc.lat) + ((off || 0) / size.h) * cam.h, cx = cam.x0 + cam.w / 2, cy = cam.y0 + cam.h / 2; if (Math.hypot(x - cx, y - cy) < (cam.w / size.w) * 0.3) return; const nx = cx + (x - cx) * k, ny = cy + (y - cy) * k; cam = { x0: nx - cam.w / 2, y0: ny - cam.h / 2, w: cam.w, h: cam.h }; applyCam(); },\n'
    '      camW() { return cam.w; },')

# =====================================================================
# ROUND 6 (owner, 10 December 2026): primary schools look different.
#   A primary school (grades 1 to 6) has no student sign-in (young children have
#   no phone). Its only versions are Parent, Class teacher and School admin, in
#   scripts/demo-parts/primary.js (internal roles "pparent", "pteacher", "padmin").
#   The patches below only hook those versions into the existing app.
# =====================================================================
# The invented primary school, next to Demo High in the school list (St. Andrew).
rep("r6 primary school", '''    address: "Half Way Tree, St. Andrew (demo)", phone: "876-555-0100", email: "office@demohigh.example", town: "Half Way Tree" }; // the school this demo runs''',
    '''    address: "Half Way Tree, St. Andrew (demo)", phone: "876-555-0100", email: "office@demohigh.example", town: "Half Way Tree" }; // the school this demo runs
  const PRIM_SCHOOL = { id: "dps", name: "Demo Primary School", short: "Demo Primary", parish: "STA", num: 2, type: "primary", category: "Primary school (grades 1 to 6)",
    address: "Constant Spring, St. Andrew (demo)", phone: "876-555-0160", email: "office@demoprimary.example", town: "Constant Spring" }; // round 6: the invented primary school''')
rep("r6 primary in school list", "  const SCHOOLS = [HOME, ...MOE_WML];", "  const SCHOOLS = [HOME, PRIM_SCHOOL, ...MOE_WML];")
# The role picker still shows the six roles; the primary versions are reached by signing in.
rep("r6 role grid", '<div class="role-grid">${Object.entries(ROLES).map(([k, r]) =>', '<div class="role-grid">${Object.entries(ROLES).filter(([, r]) => !r.primary).map(([k, r]) =>')
# Who is signed in (Settings, the avatar button, the activity log).
rep("r6 whoAmI", "  function whoAmI() {\n    if (!S.role || !signedIn(S.role)) return null;\n",
    "  function whoAmI() {\n    if (!S.role || !signedIn(S.role)) return null;\n    if (isPrimRole()) return prWho(); // round 6: primary-school versions\n")
rep("r6 no Face ID offer", 'const r = S.role; if (!r || r === "student" || !signedIn(r)) return null;', 'const r = S.role; if (!r || r === "student" || !signedIn(r) || isPrimRole(r)) return null;')
rep("r6 no secondary tools", '    if (!S.role || !signedIn(S.role) || S.role === "driver" || S.role === "security") return "";', '    if (!S.role || !signedIn(S.role) || S.role === "driver" || S.role === "security" || isPrimRole()) return "";')
rep("r6 no tour", '    if (!S.role || !signedIn(S.role) || S.tab !== tabsFor()[0][0] || tourDone() || S.tourHide) return "";', '    if (!S.role || isPrimRole() || !signedIn(S.role) || S.tab !== tabsFor()[0][0] || tourDone() || S.tourHide) return "";')
rep("r6 settings security row", '${S.role && signedIn(S.role) ? `<div class="card list"><button class="row tap" data-tool="security">', '${S.role && signedIn(S.role) && !isPrimRole() ? `<div class="card list"><button class="row tap" data-tool="security">')
# Primary school children don't sign in: the student school lists leave primary schools out and say why.
PRIM_NOTE = "Primary school students don't sign in — your parent or guardian uses the app."
rep("r6 student school pick", 'list = pc ? SCHOOLS.filter((x) => !x.dupOf && x.parish === pc).sort(', 'list = pc ? SCHOOLS.filter((x) => !x.dupOf && x.parish === pc && x.type !== "primary").sort(', count=2)  # sign-in and sign-up
rep("r6 student sign-up note", '''        <p class="footnote" style="margin:0;text-align:center">Then you'll type the ID number on your school ID card.</p>''',
    f'''        <p class="footnote" style="margin:0;text-align:center">Then you'll type the ID number on your school ID card.</p>\n        <p class="footnote" style="margin:0;text-align:center">{PRIM_NOTE}</p>''')
rep("r6 student school pick note", '''      <span class="sub" style="font-size:13px">Demo: St. Andrew → Demo High School, or Westmoreland → Manning's High.</span></div>`;''',
    f'''      <span class="sub" style="font-size:13px">Demo: St. Andrew → Demo High School, or Westmoreland → Manning's High.</span><span class="sub" style="font-size:13px">{PRIM_NOTE}</span></div>`;''')
rep("r6 student school types", 'const types = ["", ...["high", "primary", "all-age", "early"].filter(', 'const types = ["", ...["high", "all-age", "early"].filter(')
rep("r6 student school rows", 'const list = SCHOOLS.filter((x) => !x.dupOf && x.parish === S.reg.parish && (!S.stu.stype', 'const list = SCHOOLS.filter((x) => !x.dupOf && x.type !== "primary" && x.parish === S.reg.parish && (!S.stu.stype')
rep("r6 student school rows note", '''      <div id="school-list" style="display:grid;gap:8px">${schoolRows()}</div>''',
    f'''      <div id="school-list" style="display:grid;gap:8px">${{schoolRows()}}</div>\n      <p class="footnote">{PRIM_NOTE}</p>''')
# The primary logins can also be typed on the normal sign-in screens (parent phone, staff ID, admin ID).
rep("r6 parent phone", '''        if (!p || !everyone().some((k) => k.parentId === p.id)) return formError("auth-error", "No student is registered with this number. Ask your child's school to add it.");''',
    '''        if ((!p || !everyone().some((k) => k.parentId === p.id)) && prParentByPhone(phone)) { S.authCode = { phone, prim: prParentByPhone(phone).id, code: String(100000 + Math.floor(Math.random() * 900000)) }; render(); banner({ app: "Messages", title: "ScholarHelm JA", body: `Your sign-in code is ${S.authCode.code}. (Demo: in the real app this is texted to ${phone}.)` }); return; } // round 6: a primary-school parent
        if (!p || !everyone().some((k) => k.parentId === p.id)) return formError("auth-error", "No student is registered with this number. Ask your child's school to add it.");''')
rep("r6 parent code", '''      if ((v.code || "").trim() !== S.authCode.code) return authFail("auth-error", "That code isn't right. Check the text and try again.");
      const p = S.parents.find((x) => x.id === S.authCode.parentId);''', '''      if ((v.code || "").trim() !== S.authCode.code) return authFail("auth-error", "That code isn't right. Check the text and try again.");
      if (S.authCode.prim) { const pid = S.authCode.prim; clearFails(lkKey); return primEnter("pparent", pid); } // round 6
      const p = S.parents.find((x) => x.id === S.authCode.parentId);''')
rep("r6 teacher staff ID", '''      S.staffKind = null; S.staffTitle = null;
      const c = classes.find((x) => x.schoolId === "dhs" && staffIdOf(x) === (v.sid || "").trim().toUpperCase());''', '''      const pt = prTeacherBySid(v.sid); // round 6: a primary class teacher
      if (pt) { if (!pinOk(v.sid, v.pin, STAFF_PIN)) return authFail("auth-error", "The staff ID or PIN is wrong."); clearFails(lkKey); return primEnter("pteacher", pt.id); }
      S.staffKind = null; S.staffTitle = null;
      const c = classes.find((x) => x.schoolId === "dhs" && staffIdOf(x) === (v.sid || "").trim().toUpperCase());''')
rep("r6 admin ID", '''      const a = S.staff.find((x) => x.role === "admin" && x.adminId === (v.sid || "").trim().toUpperCase());''', '''      const pa = prAdminBySid(v.sid); // round 6: the primary school's admin
      if (pa) { if (!pinOk(v.sid, v.pin, ADMIN_PIN)) return authFail("auth-error", "The admin ID or PIN is wrong."); clearFails(lkKey); return needTfa("admin:" + pa.id, pa.title, pa.phone, () => primEnter("padmin", pa.id)); }
      const a = S.staff.find((x) => x.role === "admin" && x.adminId === (v.sid || "").trim().toUpperCase());''')
rep("r6 any phone", '''    const isParent = S.parents.some((p) => (p.phone === phone''', '''    const isParent = !!prParentByPhone(phone) || S.parents.some((p) => (p.phone === phone''')

# ---- Round 7 (owner, 10 December 2026): the first screen is only "Who are you?".
# Apple, Google, Email, phone and Face ID appear after a role is picked (each
# role's own sign-in screen already has them).
rep("r7 first screen: no Face ID list", '    ${bioaWelcome()}\n    <div class="group"><div class="group-head"><span class="group-title">Who are you?</span></div>',
    '    <div class="group"><div class="group-head"><span class="group-title">Who are you?</span></div>')
_a = html.find('    <div class="or"><span>or sign in straight away</span></div>')
_end_mark = "    <p class=\"footnote\">Each version has its own sign-in, so a student can't open the parent, teacher or driver version.</p>\n"
_b = html.find(_end_mark, _a)
if _a < 0 or _b < 0 or html.count('or sign in straight away') != 1:
    fail("[r7 first screen] sign-in block not found exactly once")
html = html[:_a] + html[_b + len(_end_mark):]
rep("r7 student: change role", '    return `<div class="auth">${authHero("Sign In", "to ScholarHelm JA for Students")}\n      ${stuSchoolPick()}',
    '    return `<div class="auth">${authHero("Sign In", "to ScholarHelm JA for Students")}\n      ${ROLE_LOCK ? "" : `<p class="role-remembered">Signing in as <b>Student</b>. This phone remembers. <button type="button" class="link-btn" data-role-back="1">Change role</button></p>`}\n      ${stuSchoolPick()}')

# ---- v10 master prompt, Stage 1 patches (own file).
exec(open(os.path.join(HERE, "demo-v10-patches.py"), encoding="utf-8").read())
exec(open(os.path.join(HERE, "demo-v11-patches.py"), encoding="utf-8").read())
exec(open(os.path.join(HERE, "demo-v21-patches.py"), encoding="utf-8").read())

# ---- Parts: JS goes in just before start-up (inside the app's closure), CSS last in the stylesheet.
PARTS = os.path.join(HERE, "demo-parts")
R5_JS = ["motion.js", "glass.js", "timetable-week.js", "grades.js", "bus.js", "picker.js", "primary.js", "schoolpick.js", "v10.js", "fees.js", "home-today.js", "extras.js", "v11.js", "v12.js", "v13.js", "v14.js", "v15.js", "v16.js", "v17.js", "v20.js", "live.js", "v21auth.js", "v21more.js", "v21admin.js", "v22.js", "v24.js", "v25.js", "v26.js", "v27.js", "v28.js", "v29.js", "v30.js", "v31.js", "v32.js"]
R5_CSS = ["motion.css", "glass.css", "timetable-week.css", "grades.css", "bus.css", "picker.css", "primary.css", "schoolpick.css", "home-today.css", "extras.css", "v11.css", "v12.css", "v13.css", "v14.css", "v15.css", "v16.css", "v17.css", "v19.css", "v20.css", "live.css", "v22.css"]
_js = "".join(open(os.path.join(PARTS, n), encoding="utf-8").read() for n in R5_JS)
_css = "".join(open(os.path.join(PARTS, n), encoding="utf-8").read() for n in R5_CSS)
if "</script" in _js.lower() or "</style" in _css.lower():
    fail("[r5 parts] a part closes its own tag")
# Owner comment, 17 December 2026: the Settings button on the welcome screen opened nothing
# (with no role the screen was forced back to "Who are you?"). Settings now opens before a role is picked.
rep("v19 settings before a role", '    if (!S.role) S.tab = "role";', '    if (!S.role && S.tab !== "settings") S.tab = "role";')
# The artifact host asks every page for a short description of itself after the <title>.
rep("v20 search meta", "<title>ScholarHelm JA</title>", "<title>ScholarHelm JA</title>\n<meta name=\"claude:search\" content=\"An interactive demo of ScholarHelm JA, a school app for Jamaican parents, students, teachers and school admins. Pick who you are, sign in with a demo account, and try the timetable, grades, attendance, messages, calendar and a bus map. Frosted-glass cards on a calm, flat background, with Day and Night modes, in the style of an iPhone app. All names and records are invented demo data.\">")
rep("r5 parts JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', _js + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')
rep("r5 parts CSS", "\n</style>\n\n<header", "\n" + _css + "</style>\n\n<header")

# ---- V18 map (owner, 16 Dec): the map looks like a modern phone map (own file, parts last).
exec(open(os.path.join(HERE, "demo-map18-patches.py"), encoding="utf-8").read())

# ---- V23, Stage 2 of the owner's master prompt (25 December 2026): "clean, professional design".
# One flat page (no drifting colour blobs behind the sign-in screens), one neutral style for every
# parish badge, one accent. v23.css is the very last layer of the stylesheet, after the map's.
rep("v23 no colour blobs", '<div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>\n', "")
rep("v23 neutral parish badges", "  const parishColor = (code) => PARISH_COLORS[PARISHES.findIndex((x) => x.code === code)];",
    '  const parishColor = (code) => "var(--v23-badge)"; // V23: one neutral style for all 14 parishes (was PARISH_COLORS)')
_v23_css = open(os.path.join(PARTS, "v23.css"), encoding="utf-8").read()
if "</style" in _v23_css.lower():
    fail("[v23 CSS] the part closes its own tag")
rep("v23 CSS", "\n</style>\n\n<header", "\n" + _v23_css + "</style>\n\n<header")

# ---- V24, Stage 3 of the master prompt (25 December 2026): "MOTION AND MICRO-INTERACTIONS" (own file).
# Adds v24.css as the very last layer, then puts every curve on --ease or --spring and keeps
# transitions to transform and opacity across the whole page.
exec(open(os.path.join(HERE, "demo-v24-patches.py"), encoding="utf-8").read())

# ---- V25, Stage 4 of the master prompt (26 December 2026): "PARISH, SCHOOL AND THE REAL JAMAICA MAP"
# (own file): the school list clean-up, every map opening on the person's own school at street zoom,
# the exact credits, and v25.css as the very last layer.
exec(open(os.path.join(HERE, "demo-v25-patches.py"), encoding="utf-8").read())

# ---- V26, Checkpoint 2 of the FINAL LOCKED DESIGN prompt (26 December 2026): Apple fonts, the locked
# tokens, solid grading colours, the Liquid Glass dock, haptics (own file). v26.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v26-patches.py"), encoding="utf-8").read())

# ---- V27, Checkpoint 3 of the FINAL LOCKED DESIGN prompt (27 December 2026): SCREEN 1, the parent's Home
# with the School Day Arc and live registration; the parent dock Home, Map, Progress, Notes (own file).
# v27.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v27-patches.py"), encoding="utf-8").read())

# ---- V28, Checkpoint 4 of the FINAL LOCKED DESIGN prompt (27 December 2026): SCREEN 2, the Live Map (own
# school's buses only), My Bus Zone, the Settings bus switch, the Bus Driver role removed (own file).
# v28.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v28-patches.py"), encoding="utf-8").read())

# ---- V29, Checkpoint 5 of the FINAL LOCKED DESIGN prompt (27 December 2026): SCREEN 3, Progress with the
# solid-colour ring, legend, subject bars, Teacher Spotlight and the subject sheet with weak topics (own file).
# v29.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v29-patches.py"), encoding="utf-8").read())

# ---- V30 (owner, 27 December 2026): Google, Apple and email sign-in for every role; the student
# number, school code and PIN sign-in removed (the number stays on school records). v30.css is the
# very last layer.
exec(open(os.path.join(HERE, "demo-v30-patches.py"), encoding="utf-8").read())

# ---- V31 (owner, 28 December 2026): the student's permanent parent code and QR, the parent's
# scanner, "Type code instead" with the date of birth, Remove child, unlink requests and the school
# admin's emergency unlink. v31.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v31-patches.py"), encoding="utf-8").read())

# ---- V32 (owner, 28 December 2026): Bus settings, and the school admin's buses, GPS trackers
# (secret shown once) and routes with stops on the map. v32.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v32-patches.py"), encoding="utf-8").read())

# ---- V33 (owner, 28 December 2026): the Map tab only. The real map of Jamaica with the person's own
# school, no buses or routes until real GPS trackers; MapLibre with the free OpenFreeMap tiles when
# they can be reached, the bundled map otherwise (own file). v33.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v33-patches.py"), encoding="utf-8").read())

# ---- V34, Checkpoint 6 of the FINAL LOCKED DESIGN prompt (28 December 2026): the known bug fixes (the two
# Westmoreland pins here; stop names, student IDs and one status for every child at their source parts)
# and the school admin's parent link slip (own file). v34.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v34-patches.py"), encoding="utf-8").read())

# ---- V35, Checkpoint 7 of the FINAL LOCKED DESIGN prompt (28 December 2026): Delete my account in Settings,
# the Privacy Policy (the real app's own words), and every safe-area inset read through --sh-safe-* so the
# browser tests can stand in for an iPhone's notch and home indicator. v35.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v35-patches.py"), encoding="utf-8").read())

# ---- V36, the life pass (owner, 28 December 2026): the school building badge (no shield, no letters) with the
# picked school's own name in the top bar, homework as its own glass cards with a subject tile and the solid
# due colours, soft light behind the screens and a time-of-day sky band on Home. v36.css is the very last layer.
# (V37 is kept for the @Helm assistant.)
exec(open(os.path.join(HERE, "demo-v36-patches.py"), encoding="utf-8").read())

# ---- V37 (owner, 29 December 2026, its own checkpoint): @Helm, the school assistant: the floating glass
# button, "@Helm" typed in a box, and the glass sheet with demo answers from the preview's own data (own
# files). Runs after V36. v37.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v37-patches.py"), encoding="utf-8").read())

# ---- V38 (owner, 29 December 2026, "Fix those"): the map's school pin is the school building from the
# top bar (no shield), primary families get the real map on their own school with the honest bus note,
# and an approximate pin says so on the pin. Runs after V37. v38.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v38-patches.py"), encoding="utf-8").read())

# ---- V39 (owner, 30 December 2026, "Build gate pin screen"): the school admin's "School gate pin" from
# School settings and from the school's map when its pin is approximate or missing (that school's admin
# only), with the map, a fixed pin, Confirm it's you and the saved note. Runs after V38. v39.css is the
# very last layer.
exec(open(os.path.join(HERE, "demo-v39-patches.py"), encoding="utf-8").read())

# ---- V40 (owner, 30 December 2026, "Add location button"; decision 338): "Use my location" under the
# gate pin map, the school admin's only; the browser's location once, only on the tap. Runs after V39.
# v40.css is the layer before v41.
exec(open(os.path.join(HERE, "demo-v40-patches.py"), encoding="utf-8").read())

# ---- V41 (owner, 30 December 2026, "Start design pass"; decision 339): the app-wide design pass of the
# 27 December addendum: one four-role type scale in every stylesheet, one press, one card corner and rim.
# Runs after V40. v41.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v41-patches.py"), encoding="utf-8").read())

# ---- V42 (owner prompt, 30 December 2026, immersive design Checkpoint 1; decision 341): one token layer.
# Every root design token is stripped from the older layers and set once in theme.css, which also holds
# the warm immersive layer (warm tinted surfaces, ambient light per role, the emerald hero card, the day
# arc, the grade ring stage, the crest medallion, motion). Runs after V41. theme.css is the very last layer.
exec(open(os.path.join(HERE, "demo-v42-patches.py"), encoding="utf-8").read())

# ---------------------------------------------------------------------------
# V43: Stage 1 Checkpoint 1 of the owner's all-in-one prompt (31 December 2026): the @Helm pill in the top
# bar, one shared term state, Admin Home order, Settings, Map info, Register order, the Grades subject card,
# the locked grade colours, staff downloads off. Runs after V42; v43.css goes just before theme.css.
exec(open(os.path.join(HERE, "demo-v43-patches.py"), encoding="utf-8").read())

# ---- V44 (owner, 31 December 2026): a plain graduation cap glyph before "ScholarHelm JA" in the top bar
# pill, hidden on screens that already show the big app icon; the pill fits snugly (own files). Runs after
# the layers before it; v44.css only styles the pill and the glyph.
exec(open(os.path.join(HERE, "demo-v44-patches.py"), encoding="utf-8").read())

# ---- V45 (owner, 31 December 2026): the alignment pass. One true centre for every initials avatar, icon in a
# circle or tile, and pill (own files). Runs after V44; v45.css only centres and aligns.
exec(open(os.path.join(HERE, "demo-v45-patches.py"), encoding="utf-8").read())

# ---- V46 (owner, 31 December 2026): the sign-in look. Only the look and animation of the sign-in, Forgot
# password and Set up your account screens (own files); the V21 sign-in itself is unchanged. Runs after V45.
exec(open(os.path.join(HERE, "demo-v46-patches.py"), encoding="utf-8").read())

# ---- V47 (owner, 31 December 2026): smooth scrolling and going back. No scroll-linked light, no blur on
# cards, passive touch listeners, the swipe back from a 20 px edge strip, each screen's scroll kept on back,
# timed redraws wait for a still page (own files). Runs after V46.
exec(open(os.path.join(HERE, "demo-v47-patches.py"), encoding="utf-8").read())
# ---- V48 (owner, 31 December 2026): the Board Pack remodel, the Map redesign and one shared count-up (own
# files). Runs after V47.
exec(open(os.path.join(HERE, "demo-v48-patches.py"), encoding="utf-8").read())

# ---- V49 (owner, 1 January 2027): Stage 1 Checkpoints 2 to 4. Dead Bus Driver screens and unused bus routes
# removed, big map data read when first needed, the nine pilot features and the launch wording (own files).
# Runs after V47 and V48 (keep this line below the V48 line when the layers are merged).
exec(open(os.path.join(HERE, "demo-v49-patches.py"), encoding="utf-8").read())
# ---- V50 (owner, 1 January 2027): Stage 2 Checkpoints 2 and 3. The readability and section system and the
# store-launch features (own files). Runs after V49 (keep this line below the V49 line when the layers are merged).
exec(open(os.path.join(HERE, "demo-v50-patches.py"), encoding="utf-8").read())
# ---- V51 (owner, 1 January 2027): Stage 3, Helm AI (the name, knowledge with sources, confirm and receipt cards,
# access, guardrails, the Admin Helm AI screen). Own files. Runs after V50 (keep this line below the V50 line).
exec(open(os.path.join(HERE, "demo-v51-patches.py"), encoding="utf-8").read())
# ---- V52 (owner, Friday 1 January 2027): the school-only ID code on the student's card (never the parent code), the
# family's ID card with Report lost, and School setup (uniform, booklist, exam topics, lost cards). Own files. Runs
# after V51 (keep this line below the V51 line).
exec(open(os.path.join(HERE, "demo-v52-patches.py"), encoding="utf-8").read())
# ---- V53 (owner, Friday 1 January 2027): Stage 4, Helm, the living Helm AI character, with immersive mode, voice
# mode, the multi-step checklist, watches and Customise. Own files. Runs after V52 (keep this line below the V52 line).
exec(open(os.path.join(HERE, "demo-v53-patches.py"), encoding="utf-8").read())
# ---- V54 (owner, Friday 1 January 2027): the tab bar capsule glides between tabs like iOS, transform only, starting on
# touch. Own files. Runs after V52 (V53 is Stage 4; V55 follows it).
exec(open(os.path.join(HERE, "demo-v54-patches.py"), encoding="utf-8").read())
# ---- V55 (owner, Friday 1 January 2027): Helm AI chat Part 1, the message box (the app's composer in the Helm AI
# sheet). Own files. Runs after V54 (keep this line below the V54 line; it is now the last of the numbered layers).
exec(open(os.path.join(HERE, "demo-v55-patches.py"), encoding="utf-8").read())
exec(open(os.path.join(HERE, "demo-cp1-patches.py"), encoding="utf-8").read())  # master fix Checkpoint 1: speed
exec(open(os.path.join(HERE, "demo-cp2-patches.py"), encoding="utf-8").read())  # master fix Checkpoint 2: alignment
exec(open(os.path.join(HERE, "demo-cp3-patches.py"), encoding="utf-8").read())  # master fix Checkpoint 3: motion

# ---- V21 (owner, 25 December 2026): "I don't need to see no demo ... anything." Screen text no
# longer says "demo", except the "Demo data – not real" pill (a standing rule). Text-only rules,
# applied outside the stylesheets and the bundled data blocks.
V21_WORDS = [
    (r"Low-data mode", "Data saver"), (r"\(Demo: ", "(Testing: "), (r"Demo: (\w)", lambda m: m.group(1).upper()), (r" \(demo\)", ""), (r" \(demo history\)", ""), (r"\(demo, not saved\)", "(test, not saved)"),
    (r"this demo file", "this preview"), (r"In this demo\b", "In this preview"), (r"in this demo\b", "in this preview"), (r"This demo\b", "This preview"), (r"\bthe demo\b", "this preview"),
    (r"Use the \$\{esc\(role\)\} demo account", "Use the ${esc(role)} test account"), (r"\bdemo account", "test account"), (r"Demo accounts", "Test Accounts"),
    (r"Reset Demo", "Reset Test Data"), (r"Run the Demo Again", "Run It Again"), (r"Demo only:", "Testing only:"), (r"Demo controls", "Test controls"),
    (r"Demo reset", "Test data reset"), (r"Demo contact details", "Sample contact details"), (r"Demo amounts only", "Sample amounts only"),
    (r"Demo route", "Sample route"), (r"Demo speed", "Test speed"), (r"the Demo Bus", "the Test Bus"), (r"the Demo Trip", "the Test Trip"), (r"\bdemo trip", "test trip"),
    (r"This is a demo", "This is a preview"), (r"Your demo details", "Your test details"), (r"invented demo data", "invented data"), (r"demo logins", "test logins"),
    (r"\(the demo child\)", ""), (r"in this demo yet", "here yet"), (r"Invented demo report", "Sample report"), (r" · demo school", ""), (r"linked to the demo school", "linked to the school"),
    (r"registered at other schools in this demo", "registered at other schools"), (r"to try the demo", "to try it"),
]
_keep = []
def _hide(m):
    _keep.append(m.group(0)); return f"\x00{len(_keep) - 1}\x00"
_body = re.sub(r'<script type="application/json"[\s\S]*?</script>|<style>[\s\S]*?</style>|<meta name="claude:search"[^>]*>', _hide, html)
_v21n = 0
for _pat, _rep in V21_WORDS:
    _body, _n = re.subn(_pat, _rep, _body); _v21n += _n
html = re.sub("\x00(\\d+)\x00", lambda m: _keep[int(m.group(1))], _body)
log.append(f"v21 words: {_v21n} changes")

# =====================================================================
open(OUT, "w", encoding="utf-8").write(html)
print(f"wrote {OUT} ({os.path.getsize(OUT):,} bytes), {len(log)} patches")
if "-v" in sys.argv:
    print("\n".join(log))
