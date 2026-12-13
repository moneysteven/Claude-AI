# usage: python3 tools/build_preview.py      (run from apps/meet-conroy)
# Builds _preview/index.html for the private claude.ai preview (master prompt 11.3):
#   <title> first, then the rest of <head>, then <body> contents, without the doctype/html/head/body tags and
#   without the manifest / apple-touch-icon / service-worker lines (the preview frame blocks them).
# Prints the `files` map to publish next to it (every css/js/vendor/asset path) as JSON: {"published/path": "source/path"}.
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
head = re.search(r"<head[^>]*>(.*?)</head>", src, re.S | re.I).group(1)
body = re.search(r"<body[^>]*>(.*?)</body>", src, re.S | re.I).group(1)

title = re.search(r"<title>.*?</title>", head, re.S | re.I).group(0)
head = head.replace(title, "", 1)
drop = re.compile(r'rel="(manifest|apple-touch-icon)"|serviceWorker|sw\.js|apple-mobile-web-app|mobile-web-app-capable', re.I)
head_lines = [l for l in head.splitlines() if not drop.search(l)]
body_lines = [l for l in body.splitlines() if not drop.search(l)]
out = title + "\n" + "\n".join(l for l in head_lines if l.strip()) + "\n" + "\n".join(body_lines).strip() + "\n"
assert not re.search(r"<!doctype|<html|</html>|<head[ >]|</head>|<body[ >]|</body>", out, re.I), "skeleton tags left in preview"

os.makedirs(os.path.join(ROOT, "_preview"), exist_ok=True)
open(os.path.join(ROOT, "_preview", "index.html"), "w", encoding="utf-8").write(out)

SKIP_DIRS = {"_source", "_preview", "qa", "tools", "docs", "node_modules", ".git"}
SKIP_FILES = {"index.html", "sw.js", "manifest.webmanifest", "MASTER_PROMPT_APP.md", "README.md"}
files = {}
for d in ("css", "js", "vendor", "assets"):
    for base, dirs, names in os.walk(os.path.join(ROOT, d)):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for n in sorted(names):
            full = os.path.join(base, n)
            rel = os.path.relpath(full, ROOT).replace(os.sep, "/")
            # SKIP_FILES are root files, matched by path: js/i18n/sw.js is the Swahili dictionary, not the service worker
            if n.startswith(".") or rel in SKIP_FILES or n.endswith((".md", ".map")):
                continue
            files[rel] = full
total = sum(os.path.getsize(p) for p in files.values())
print(json.dumps(files, indent=1))
print(f"# {len(files)} files, {total / 1048576:.1f} MB · page: {os.path.join(ROOT, '_preview', 'index.html')}", file=sys.stderr)
print("# publish with capabilities {\"downloads\": true, \"sample\": {}}", file=sys.stderr)
