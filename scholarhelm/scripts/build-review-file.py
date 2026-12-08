#!/usr/bin/env python3
"""ScholarHelm JA - builds ONE self-contained HTML file of the app's screens
for a design review. It opens in any browser, needs no sign-in and no
internet, and lets the reader switch between roles and screens.

The screens are the REAL app screens, rendered with the fake demo data and
captured by app/e2e/catalogue.spec.ts, with the app's own built stylesheet
inlined. They are pictures of the app in HTML form: links between screens
work inside the file, but buttons and forms do nothing.

Usage (from the scholarhelm folder):
  CATALOGUE=/tmp/cat npx --prefix app playwright test catalogue   (run in app/)
  python3 scripts/build-review-file.py /tmp/cat app/dist out.html "Before the design pass"
"""
import glob
import html
import json
import os
import re
import sys

cat, dist, out = sys.argv[1], sys.argv[2], sys.argv[3]
label = sys.argv[4] if len(sys.argv) > 4 else 'Review copy'

css = ''.join(open(f, encoding='utf-8').read() for f in sorted(glob.glob(f'{dist}/assets/*.css')))

ROLES = [
    ('sign-in', 'Sign-in'), ('student', 'Student'), ('parent', 'Parent'), ('teacher', 'Teacher'),
    ('school_admin', 'School admin'), ('driver', 'Bus driver'), ('ministry_viewer', 'Ministry'),
]
FIRST = {'sign-in': '/sign-in'}
NAMES = {
    '/sign-in': 'Sign in (parent or staff)', '/sign-in-student': 'Sign in (student)', '/forgot-password': 'Forgot password',
    '/code': 'Authenticator code', '/first-run': 'First sign-in: privacy notice', '/today': 'Home (Today)',
    '/settings': 'Settings: display', '/settings/security': 'Settings: password and code', '/settings/devices': 'Settings: signed-in devices',
    '/notifications': 'Alerts list', '/privacy': 'Privacy', '/help': 'Help', '/about': 'About', '/more': 'More',
    '/register/detail': 'Register: one class', '/classes/detail': 'Classes: one subject', '/messages/detail': 'Messages: one conversation',
    '/fees/detail': 'Fees: one student', '/roster/detail': 'Roster: running route', '/alerts/broadcast': 'Emergency broadcast',
    '/ministry/attendance': 'Attendance', '/ministry/schools': 'Schools', '/school-settings': 'School settings',
}

def path_of(fname):
    p = os.path.basename(fname)[:-5].replace('_', '/')
    return p.replace('/detail', '/detail') if p.startswith('/') else '/' + p

screens = {}
for key, _ in ROLES:
    for f in sorted(glob.glob(f'{cat}/{key}/*.html')):
        p = path_of(f)
        # school-settings keeps its hyphen; sign-in-student etc. too.
        p = p.replace('/school/settings', '/school-settings')
        body = open(f, encoding='utf-8').read()
        # No outside requests: drop remote pictures (map tiles).
        body = re.sub(r'<img[^>]+src="https?://[^"]*"[^>]*>', '<span class="rv-tile"></span>', body)
        screens.setdefault(key, {})[p] = body

order = ['/today', '/sign-in', '/sign-in-student', '/code', '/first-run', '/forgot-password']
def sort_key(p):
    return (order.index(p) if p in order else 50, p)

blocks, menu = [], {}
for key, _ in ROLES:
    paths = sorted(screens.get(key, {}), key=sort_key)
    menu[key] = [[p, NAMES.get(p, p.strip('/').replace('-', ' ').capitalize() or 'Home')] for p in paths]
    for p in paths:
        blocks.append(f'<template data-role="{key}" data-path="{html.escape(p)}">{screens[key][p]}</template>')

page = f'''<!doctype html>
<html lang="en-JM">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ScholarHelm JA: app review copy</title>
<style>
.rv-bar{{position:sticky;top:0;z-index:100;background:#fff;border-bottom:1px solid #b9b2a1;padding:8px 16px;font:14px/20px system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#14202e;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center}}
.rv-bar label{{display:flex;gap:8px;align-items:center;font-weight:600}}
.rv-bar select{{font:inherit;min-height:40px;padding:0 8px;border:1px solid #5f6b7a;border-radius:6px;background:#fff;color:#14202e;max-width:70vw}}
.rv-note{{color:#4a5565}}
.rv-stage{{padding:16px;display:flex;justify-content:center;background:#e9e6de;min-height:calc(100vh - 60px)}}
#rv-view{{width:390px;height:844px;max-width:100%;border:1px solid #b9b2a1;background:#fff}}
#rv-view.rv-wide{{width:1280px;height:800px}}
body{{margin:0;background:#e9e6de}}
</style>
</head>
<body>
<div class="rv-bar" role="region" aria-label="Review controls">
  <strong>ScholarHelm JA: {html.escape(label)}</strong>
  <label for="rv-role">Role <select id="rv-role"></select></label>
  <label for="rv-path">Screen <select id="rv-path"></select></label>
  <label><input type="checkbox" id="rv-wide"> Wide screen</label>
  <span class="rv-note">Real app screens with fake demo data. Links between screens work; buttons and forms do nothing here.</span>
</div>
<div class="rv-stage"><iframe id="rv-view" title="App screen"></iframe></div>
<div hidden>{''.join(blocks)}</div>
<style id="rv-app-css">{css}
.rv-tile{{display:inline-block;width:256px;height:256px;background:#e5e7eb}}</style>
<script>
{{
const MENU = {json.dumps(menu)};
const ROLES = {json.dumps(ROLES)};
const roleSel = document.getElementById('rv-role');
const pathSel = document.getElementById('rv-path');
const view = document.getElementById('rv-view');
const appCss = document.getElementById('rv-app-css').textContent;
roleSel.innerHTML = ROLES.map(([k, n]) => `<option value="${{k}}">${{n}}</option>`).join('');
function show(role, path) {{
  const list = MENU[role] || [];
  if (!list.some(([p]) => p === path)) path = list.length ? list[0][0] : '';
  roleSel.value = role;
  pathSel.innerHTML = list.map(([p, n]) => `<option value="${{p}}">${{n}}</option>`).join('');
  pathSel.value = path;
  const t = [...document.querySelectorAll('template')].find((el) => el.dataset.role === role && el.dataset.path === path);
  view.srcdoc = `<!doctype html><html lang="en-JM" data-design="v2"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${{appCss}}</style></head><body><div id="root">${{t ? t.innerHTML : ''}}</div></body></html>`;
}}
view.addEventListener('load', () => {{
  const doc = view.contentDocument;
  if (!doc) return;
  doc.addEventListener('click', (e) => {{
    const a = e.target.closest('a');
    if (a) {{
      e.preventDefault();
      const href = a.getAttribute('href') || '';
      const role = roleSel.value;
      const list = MENU[role] || [];
      const exact = list.find(([p]) => p === href);
      const detail = list.find(([p]) => p.endsWith('/detail') && href.startsWith(p.replace('/detail', '/')));
      if (exact) show(role, exact[0]); else if (detail) show(role, detail[0]);
      return;
    }}
    if (e.target.closest('button')) e.preventDefault();
  }});
  doc.addEventListener('submit', (e) => e.preventDefault());
}});
roleSel.addEventListener('change', () => show(roleSel.value, '/today'));
pathSel.addEventListener('change', () => show(roleSel.value, pathSel.value));
document.getElementById('rv-wide').addEventListener('change', (e) => view.classList.toggle('rv-wide', e.target.checked));
show('sign-in', '/sign-in');
}}
</script>
</body>
</html>
'''
open(out, 'w', encoding='utf-8').write(page)
print(f'{out}: {sum(len(v) for v in screens.values())} screens, {len(page) // 1024} KB')
