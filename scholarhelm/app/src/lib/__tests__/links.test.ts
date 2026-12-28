// Every link, button and alert in the app points to a screen that exists
// (owner's answer 4, 28 December 2026: "so nothing points to a missing
// screen"). Reads the addresses in App.tsx, then every address written in
// the screens (to=, navigate(), href=, Navigate) and every link the
// database puts on an alert, and checks each one has a screen.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { allowedPaths } from '../nav';

const SRC = path.resolve(import.meta.dirname, '../..');
const MIGRATIONS = path.resolve(SRC, '../../supabase/migrations');

function* files(dir: string, ext: RegExp): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === '__tests__' || name === 'test') continue;
      yield* files(p, ext);
    } else if (ext.test(name) && !/\.test\.tsx?$/.test(name)) yield p;
  }
}

const app = readFileSync(path.join(SRC, 'App.tsx'), 'utf8');
const routes = [...app.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]!).filter((r) => r !== '*');
const patterns = routes.map((r) => new RegExp(`^${r.replace(/:[A-Za-z]+/g, '[^/]+')}$`));
const exists = (p: string) => patterns.some((re) => re.test(p.split(/[?#]/)[0]!));

/** Addresses in the screens: "/x", '/x' or `/x/${id}` after to=, navigate(, href=, Navigate to=, link:. */
function screenLinks(): { file: string; path: string }[] {
  const out: { file: string; path: string }[] = [];
  const re = /(?:\bto=\{?|navigate\(|href=\{?|\blink:\s*|\bto:\s*)(["'`])(\/[^"'`\s]*)\1/g;
  for (const f of files(SRC, /\.tsx?$/)) {
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(re)) {
      const p = m[2]!.replace(/\$\{[^}]+\}/g, 'x');
      if (p.startsWith('//') || p.startsWith('/map/') || p.startsWith('/rest/') || p.startsWith('/functions/') || p.startsWith('/auth/')) continue;
      out.push({ file: path.relative(SRC, f), path: p });
    }
  }
  return out;
}

/** Links the database writes on alerts (notifications.link) in the newest version of each function. */
function alertLinks(): string[] {
  const found = new Set<string>();
  for (const f of readdirSync(MIGRATIONS).sort()) {
    const text = readFileSync(path.join(MIGRATIONS, f), 'utf8');
    if (!/notifications \([^)]*\blink\b/.test(text)) continue;
    for (const m of text.matchAll(/'(\/(?:bus|today|notes|notices|messages|alerts|children|attendance|marks|fees|slips|meetings|calendar|report|summary|welfare|homework|people|broadcast|settings|bus-settings|buses|progress|sba|study|merits|early-warning|timetable)[a-z0-9/-]*)'/g)) {
      found.add(m[1]!);
    }
  }
  return [...found];
}

describe('links › nothing points to a missing screen', () => {
  it('reads the screens from App.tsx', () => {
    expect(routes).toContain('/bus-settings');
    expect(routes).toContain('/buses/:busId/routes/:routeId');
  });

  it('every address written in a screen has a screen', () => {
    const links = screenLinks();
    expect(links.length).toBeGreaterThan(50);
    const missing = links.filter((l) => !exists(l.path));
    expect(missing).toEqual([]);
  });

  it('every link the database puts on an alert has a screen', () => {
    // '/broadcast/' || id in SQL: the id follows the slash.
    const missing = alertLinks().filter((p) => !exists(p.endsWith('/') ? `${p}x` : p));
    expect(missing).toEqual([]);
  });

  it('every page a role is allowed to open has a screen', () => {
    for (const role of ['student', 'parent', 'teacher', 'school_admin', 'ministry_viewer'] as const) {
      // An allowed path is a screen, or the key of screens under it ("/broadcast" for /broadcast/:id).
      const missing = allowedPaths(role).filter((p) => !routes.some((r) => r === p || r.startsWith(`${p}/`)));
      expect(missing, role).toEqual([]);
    }
  });

  it('Bus settings, named by route check R5, is a screen the school admin can open', () => {
    expect(allowedPaths('school_admin')).toEqual(expect.arrayContaining(['/bus-settings', '/buses']));
    // A family's "Bus settings" is their own switch in Settings.
    expect(allowedPaths('parent')).toContain('/bus-settings');
    expect(allowedPaths('student')).toContain('/bus-settings');
  });
});
