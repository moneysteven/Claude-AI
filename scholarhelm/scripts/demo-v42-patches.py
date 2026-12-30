# V42, immersive design Checkpoint 1 (owner prompt, Wednesday 30 December 2026: unified design tokens and
# the warm immersive layer; decision 341). Run by build-polished-demo.py (exec) after V41. It never edits
# the owner's original file; it rewrites the built copy:
#  - every root design token is stripped from every stylesheet of the page (the owner's original block
#    and every older layer; scripts/demo_theme_strip.py), so no layer can fight another with !important;
#  - theme.css, the one token layer and the warm immersive layer, is added as the very last layer.
import sys as _v42_sys
if HERE not in _v42_sys.path:
    _v42_sys.path.insert(0, HERE)
_v42_sys.dont_write_bytecode = True  # no __pycache__ folder left in scripts/
from demo_theme_strip import strip_root_tokens as _v42_strip

_v42_css = open(os.path.join(PARTS, "theme.css"), encoding="utf-8").read()
if "</style" in _v42_css.lower():
    fail("[v42] a part closes its own tag")
_v42_counts = {"tokens": 0, "important": 0}


def _v42_style(m):
    css, c = _v42_strip(m.group(1))
    _v42_counts["tokens"] += c["tokens"]
    _v42_counts["important"] += c["important"]
    return "<style>" + css + "</style>"


html = re.sub(r"<style>([\s\S]*?)</style>", _v42_style, html)
rep("v42 theme CSS", "\n</style>\n\n<header", "\n" + _v42_css + "</style>\n\n<header")
log.append(f"v42: one token layer (theme.css; {_v42_counts['tokens']} older root tokens stripped, {_v42_counts['important']} of them !important)")
