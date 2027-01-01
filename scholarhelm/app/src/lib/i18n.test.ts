/// <reference types="node" />
// Screen text through t() (docs/PHASES.md, step 2b).
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { EN } from './strings.en';
import { t, tn } from './i18n';

const SRC = path.resolve(__dirname, '..');
const APP = path.resolve(SRC, '..');

/** Screens redesigned in step 2b: every word on them goes through t(). Add each screen as it is redone. */
export const REDESIGNED = [
  'src/design/bold.tsx',
  'src/shell/AppShell.tsx',
  'src/shell/TabBar.tsx',
  'src/shell/DemoBanner.tsx',
  'src/auth/SignIn.tsx',
  'src/auth/AuthLayout.tsx',
  'src/screens/learning/Timetable.tsx',
  'src/screens/grades/Marks.tsx',
  'src/screens/messages/Messages.tsx',
  'src/screens/bus/LiveMap.tsx',
  'src/screens/bus/BusLiveMap.tsx',
  'src/screens/primary/Overview.tsx',
  'src/screens/home/FamilyHome.tsx',
  'src/screens/home/StudentHome.tsx',
  'src/screens/home/TeacherHome.tsx',
  'src/screens/home/AdminHome.tsx',
  'src/screens/home/WarningList.tsx',
  'src/screens/boardpack/BoardPack.tsx',
  // Step 4
  'src/auth/SchoolPicker.tsx',
  'src/auth/SetUp.tsx',
  'src/screens/people/Codes.tsx',
  'src/screens/people/Invite.tsx',
  'src/screens/people/AddStudent.tsx',
  'src/screens/people/Import.tsx',
  'src/screens/life/Calendar.tsx',
  'src/screens/life/Slips.tsx',
  'src/screens/life/Meetings.tsx',
  'src/screens/life/Summary.tsx',
  'src/screens/life/Report.tsx',
  'src/screens/life/Search.tsx',
];

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) yield p;
  }
}

describe('i18n', () => {
  it('every string has an English line', () => {
    const missing: string[] = [];
    for (const f of files(SRC)) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/\b(t|tn)\('([a-zA-Z0-9.]+)'/g)) {
        const key = m[2]!;
        const ok = m[1] === 'tn' ? `${key}.one` in EN && `${key}.other` in EN : key in EN;
        if (!ok) missing.push(`${path.relative(APP, f)}: ${key}`);
      }
      // Keys built from a prefix, like t(`family.mark.${status}`): the prefix must exist.
      for (const m of text.matchAll(/\bt\(`([a-zA-Z0-9.]+)\.\$\{/g)) {
        if (!Object.keys(EN).some((k) => k.startsWith(`${m[1]}.`))) missing.push(`${path.relative(APP, f)}: ${m[1]}.*`);
      }
    }
    expect(missing).toEqual([]);
    for (const [k, v] of Object.entries(EN)) expect(v.trim(), k).not.toBe('');
  });

  it('no hard-coded strings in screens', () => {
    const r = spawnSync('node', [path.join(APP, 'scripts/check-strings.mjs'), '--json'], { encoding: 'utf8' });
    const byFile = (JSON.parse(r.stdout) as { byFile: Record<string, number> }).byFile;
    // Step 4 finished the move: every screen, not only the redesigned ones.
    const left = REDESIGNED.filter((f) => byFile[f]).map((f) => `${f}: ${byFile[f]}`);
    expect(left).toEqual([]);
    expect(Object.entries(byFile).map(([f, n]) => `${f}: ${n}`)).toEqual([]);
  });

  it('fills names and picks plurals', () => {
    expect(t('greeting.line', { hello: 'Good morning', name: 'Marcia' })).toBe('Good morning, Marcia');
    expect(tn('teacher.notes', 1)).toBe('1 absence note to review');
    expect(tn('teacher.notes', 3)).toBe('3 absence notes to review');
  });
});
