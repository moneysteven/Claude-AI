#!/usr/bin/env python3
"""Makes the six single-role versions of the app from ScholarHelm-JA.html.

Each version is the same file with ROLE_LOCK set, so the welcome screen is skipped and only
that role can sign in. Usage: python3 build-role-versions.py   (writes into ./roles/)
"""
import os
src = open(os.path.join(os.path.dirname(__file__), "ScholarHelm-JA.html"), encoding="utf-8").read()
assert 'const ROLE_LOCK = null;' in src, "ROLE_LOCK line not found"
os.makedirs("roles", exist_ok=True)
for role, name in [("parent", "Parent"), ("student", "Student"), ("teacher", "Teacher"), ("driver", "Bus Driver"), ("admin", "School Admin"), ("security", "Gate Security")]:
    out = src.replace('const ROLE_LOCK = null;', f'const ROLE_LOCK = "{role}";', 1).replace("<title>ScholarHelm JA</title>", f"<title>ScholarHelm JA {name}</title>", 1)
    open(f"roles/scholarhelm-{role}.html", "w", encoding="utf-8").write(out)
    print("wrote", f"roles/scholarhelm-{role}.html")
