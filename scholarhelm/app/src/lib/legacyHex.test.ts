// Stage 1 Checkpoint 1, item 8: the old system grade colours (#34c759 green, #ff9500 orange,
// #ff3b30 red) are replaced by the locked grade colours (Good #168A5F / #30D158, Watch #E07A16 /
// #FF9F0A, Support #D6362B / #FF453A). This check fails if any of the old ones come back in the
// real app's source or in the preview's parts and patches.
//
// The built preview (docs/design/ScholarHelm-JA-demo.html) still holds a few of these hexes in
// decorative palettes that do not mean a grade or a status (parish and avatar colours, subject
// colours, the school-type map pins, the accent colour list). Those are listed below by their exact
// surrounding text; any other use fails.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const LEGACY = /#(34c759|ff9500|ff3b30)\b/gi;
const APP = resolve(__dirname, '..');
const ROOT = resolve(APP, '..', '..');
const SCRIPTS = join(ROOT, 'scripts');

function files(dir: string, ok: (f: string) => boolean): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...files(p, ok));
    else if (ok(p)) out.push(p);
  }
  return out;
}
function hits(paths: string[]): string[] {
  const found: string[] = [];
  for (const p of paths) {
    readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
      if (LEGACY.test(line)) found.push(`${relative(ROOT, p)}:${i + 1}: ${line.trim().slice(0, 120)}`);
      LEGACY.lastIndex = 0;
    });
  }
  return found;
}

describe('legacy grade hexes stay gone (item 8)', () => {
  it('none in the real app source', () => {
    const src = files(APP, (f) => /\.(ts|tsx|css|js|mjs|html)$/.test(f)).filter((f) => !f.endsWith('legacyHex.test.ts'));
    expect(hits(src)).toEqual([]);
  });
  it('none in the preview parts and patch scripts', () => {
    const parts = files(join(SCRIPTS, 'demo-parts'), (f) => /\.(js|css)$/.test(f));
    const patches = readdirSync(SCRIPTS).filter((f) => /\.py$/.test(f)).map((f) => join(SCRIPTS, f));
    // The patch scripts may name an old hex only on the "find" side of a replacement that removes it.
    expect(hits([...parts, ...patches.filter((p) => !/demo-v43-patches\.py$/.test(p))])).toEqual([]);
  });
  it('in the built preview, only the decorative palettes listed here keep an old hex', () => {
    const DECORATIVE = [
      '.map .spin.unknown { --sc: #ff9500; }', // school-type map pin: type not known
      '.map .spin.primary, .map .spin.all-age { --sc: #34c759; }', // school-type map pins
      '.tt-block.lunch { --c: #ff9500; }', // timetable lunch and break blocks
      'linear-gradient(160deg, #34c759, #1f9e45)', // the old driver "Start run" button (Checkpoint 2 removes gradients)
      '["orange", "Orange", "#ff9500"', // the accent colour list
      'PARISH_COLORS = [', // parish colours
      'avColors = [', // avatar colours
      'summary for inspectors", "#ff9500"]', // a tile colour
      '"Principles of Business": "#ff9500"', // subject colours
    ];
    const html = readFileSync(join(ROOT, 'docs', 'design', 'ScholarHelm-JA-demo.html'), 'utf8');
    const bad = html.split('\n').filter((line) => { const has = LEGACY.test(line); LEGACY.lastIndex = 0; return has && !DECORATIVE.some((d) => line.includes(d)); });
    expect(bad.map((l) => l.trim().slice(0, 140))).toEqual([]);
  });
});
