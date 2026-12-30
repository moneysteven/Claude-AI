# One token layer for the preview (immersive design, Checkpoint 1; owner prompt, 30 December 2026:
# "Consolidate the stacked CSS version blocks into one clean, maintainable token layer with zero
# !important wars").
#
# strip_root_tokens(css) removes every custom property (--name: value) that is set on the page root for
# Day or Night: rules whose selectors are only :root / :root:root / html, optionally with
# [data-theme="light|dark"] or :not([data-theme="light|dark"]), at the top level or inside
# @media (prefers-color-scheme: light|dark). Other declarations in those rules stay; a rule left empty
# goes. Variants that are not Day or Night (high contrast html.hc, solid glass html.lg-solid) and tokens
# set on other elements (.map, .bz) are left alone. scripts/demo-parts/theme.css then sets every root
# token once, with no !important. Used by demo-v42-patches.py on the built stylesheet (the owner's
# original file's own block included); the part files under demo-parts/ were stripped with it once.
import re

_ROOT_PART = re.compile(r'^(?::root|html)(?::root)*(?:\[data-theme="(?:light|dark)"\]|:not\(\[data-theme="(?:light|dark)"\]\))?$')
_THEME_MEDIA = re.compile(r'^@media\s*\(prefers-color-scheme:\s*(?:light|dark)\)$')


def _match_brace(text, j):
    d = 0
    k = j
    n = len(text)
    while k < n:
        c = text[k]
        if c == '{':
            d += 1
        elif c == '}':
            d -= 1
            if d == 0:
                return k
        elif c == '/' and text.startswith('/*', k):
            k = text.find('*/', k + 2)
            if k < 0:
                return n - 1
            k += 1
        k += 1
    return n - 1


def _next_open(text, i):
    n = len(text)
    while i < n:
        c = text[i]
        if c == '/' and text.startswith('/*', i):
            e = text.find('*/', i + 2)
            if e < 0:
                return -1
            i = e + 2
            continue
        if c == '{':
            return i
        i += 1
    return -1


def _strip_body(body, counts, where):
    out = []
    if re.search(r'(?<![\w-])--[\w-]+\s*:', re.sub(r'/\*[\s\S]*?\*/', '', body)):
        body = re.sub(r'/\*[\s\S]*?\*/', '', body)  # notes inside a token block go with its tokens
    for decl in re.split(r';(?![^(]*\))', body):
        bare = re.sub(r'/\*[\s\S]*?\*/', '', decl).strip()
        if bare.startswith('--') and ':' in bare and 'url(' not in bare:
            counts['tokens'] += 1
            name, value = bare.split(':', 1)
            counts['found'].append((where, name.strip(), value.strip()))
            if '!important' in bare:
                counts['important'] += 1
            continue
        out.append(decl)
    kept = ';'.join(out)
    return kept if re.sub(r'/\*[\s\S]*?\*/', '', kept).strip() else ''


def _walk(text, media_ok, counts, media=''):
    res = []
    i = 0
    n = len(text)
    while i < n:
        j = _next_open(text, i)
        if j < 0:
            res.append(text[i:])
            break
        k = _match_brace(text, j)
        head = text[i:j]
        body = text[j + 1:k]
        sel = re.sub(r'/\*[\s\S]*?\*/', '', head).strip()
        if sel.startswith('@'):
            if sel.startswith('@media') or sel.startswith('@supports') or sel.startswith('@layer') or sel.startswith('@container'):
                inner = _walk(body, media_ok and bool(_THEME_MEDIA.match(sel)), counts, sel if _THEME_MEDIA.match(sel) else media)
                if re.sub(r'/\*[\s\S]*?\*/', '', inner).strip():
                    res.append(head + '{' + inner + '}')
                else:
                    counts['rules'] += 1
                    res.append(re.match(r'^\s*', head).group(0))
            else:
                res.append(text[i:k + 1])
        else:
            parts = [p.strip() for p in sel.split(',')]
            if media_ok and parts and all(_ROOT_PART.match(p) for p in parts):
                new = _strip_body(body, counts, (media, parts))
                if new:
                    res.append(head + '{' + new + '}')
                else:
                    counts['rules'] += 1
                    lead = re.match(r'^\s*', head).group(0)
                    comments = ''.join(re.findall(r'/\*[\s\S]*?\*/', head))
                    res.append(lead + comments)
            else:
                res.append(text[i:k + 1])
        i = k + 1
    return ''.join(res)


def strip_root_tokens(css):
    counts = {'tokens': 0, 'important': 0, 'rules': 0, 'found': []}
    return _walk(css, True, counts), counts
