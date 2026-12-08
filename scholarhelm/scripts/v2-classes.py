#!/usr/bin/env python3
"""Moves screen files from the design v1 class names to design v2.

Usage: python3 scripts/v2-classes.py <file.tsx> [...]

Only Tailwind class names and the design import path are changed; no logic.
Colours: old flag palette -> v2 tokens. Type: old size names -> v2 scale,
weights 700/500 -> 600. Shape: 12 px cards and pills -> 8 px / 6 px, no card
shadows. Spacing: off-grid steps (6, 10, 12, 20, 28, 40 px) -> the 8-point
grid (8, 8, 16, 24, 32, 48).
"""
import re
import sys

WORD = r'(?<![\w\-/\[])({})(?![\w\-\[])'

# Order matters: longer names first.
SWAPS = [
    ('text-ink-600', 'text-fg-2'), ('text-ink-500', 'text-fg-3'), ('border-ink-500', 'border-rule-strong'),
    ('text-ink', 'text-fg'), ('bg-ink', 'bg-ink-900'), ('border-ink', 'border-ink-900'),
    ('bg-page', 'bg-surface-2'), ('border-line', 'border-rule'), ('divide-line', 'divide-rule'),
    ('bg-white', 'bg-surface'),
    ('text-helm-dark', 'text-green-800'), ('bg-helm-dark', 'bg-green-800'),
    ('text-helm', 'text-green-700'), ('bg-helm', 'bg-green-700'), ('border-helm', 'border-green-700'),
    ('bg-ok-50', 'bg-success-bg'), ('text-flag', 'text-green-700'), ('bg-flag', 'bg-green-700'),
    ('bg-deep', 'bg-ink-900'), ('text-deep', 'text-ink-900'),
    ('text-danger', 'text-error'), ('bg-danger-50', 'bg-error-bg'), ('bg-danger', 'bg-error'), ('border-danger', 'border-error'),
    ('text-warn', 'text-warning'), ('bg-warn-50', 'bg-warning-bg'), ('border-warn', 'border-warning'),
    ('text-gold-ink', 'text-warning'), ('bg-gold-50', 'bg-warning-bg'), ('bg-gold', 'bg-warning-bg'), ('text-gold', 'text-warning'),
    ('border-gold', 'border-gold-500'),
    ('text-caption', 'text-sec'), ('text-title-sm', 'text-section'), ('text-title', 'text-heading'),
    ('text-lead', 'text-intro'), ('text-display', 'text-figure'),
    ('font-bold', 'font-semibold'), ('font-medium', 'font-semibold'), ('font-extrabold', 'font-semibold'),
    ('rounded-card', 'rounded-box'), ('rounded-control', 'rounded-ctl'), ('rounded-full', 'rounded-ctl'),
    ('rounded-lg', 'rounded-box'), ('rounded-xl', 'rounded-box'), ('rounded-md', 'rounded-ctl'), ('rounded', 'rounded-ctl'),
    ('shadow-card', ''), ('shadow-dialog', 'shadow-float'), ('shadow', ''),
]

SPACE_PREFIX = r'(?:-?(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y))'
SPACE_MAP = {'1.5': '2', '2.5': '2', '3': '4', '3.5': '4', '5': '6', '7': '8', '10': '12'}


def convert(text: str) -> str:
    text = text.replace("from '../../design'", "from '../../design/v2'").replace("from '../design'", "from '../design/v2'")
    for old, new in SWAPS:
        text = re.sub(WORD.format(re.escape(old)), new, text)

    def space(m: re.Match) -> str:
        return f'{m.group(1)}-{SPACE_MAP[m.group(2)]}'
    keys = '|'.join(re.escape(k) for k in sorted(SPACE_MAP, key=len, reverse=True))
    text = re.sub(rf'(?<![\w\-/])({SPACE_PREFIX})-({keys})(?![\w.\-])', space, text)
    # Decorative icons (Lucide, aria-hidden) are grey and 20 px: green is kept
    # for actions only. Navigation icons (24 px) live in the shell, not here.
    def icon(m: re.Match) -> str:
        cls = re.sub(r'(?<![\w-])text-green-700(?![\w-])', 'text-fg-2', m.group(2))
        cls = re.sub(r'(?<![\w-])size-6(?![\w-])', 'size-5', cls)
        return f'{m.group(1)}{cls}"'
    text = re.sub(r'(<[A-Z]\w* aria-hidden="true" className=")([^"]*)"', icon, text)
    # Tidy double spaces left inside class strings by removed shadows.
    text = re.sub(r'className="([^"]*)"', lambda m: 'className="' + ' '.join(m.group(1).split()) + '"', text)
    return text


if __name__ == '__main__':
    for path in sys.argv[1:]:
        with open(path, encoding='utf8') as f:
            before = f.read()
        after = convert(before)
        if after != before:
            with open(path, 'w', encoding='utf8') as f:
                f.write(after)
            print(f'converted {path}')
