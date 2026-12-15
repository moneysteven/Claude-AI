// packages › every import pinned to an exact version (docs/PHASES.md, step 3,
// "Packages"). The app's package list, its lockfile and every Edge
// Function import name one exact version, so a new release can never slip
// in unseen. React and React DOM are not in the app's runtime list: the
// phone build uses Preact (the unit tests still use real React).
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

const APP = path.resolve(import.meta.dirname, '..');
const FUNCTIONS = path.resolve(APP, '../supabase/functions');
const EXACT = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

function filesUnder(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? filesUnder(p) : [p];
  });
}

describe('packages', () => {
  test('every import pinned to an exact version', () => {
    const pkg = JSON.parse(readFileSync(path.join(APP, 'package.json'), 'utf8'));
    const lock = JSON.parse(readFileSync(path.join(APP, 'package-lock.json'), 'utf8'));
    const problems = [];
    for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
      for (const [name, v] of Object.entries(pkg[field] ?? {})) {
        if (!EXACT.test(v)) problems.push(`package.json ${field}: ${name} is "${v}", not one exact version`);
        const locked = lock.packages?.[`node_modules/${name}`]?.version;
        if (locked !== v) problems.push(`package-lock.json has ${name} ${locked}, package.json says ${v}`);
        if (lock.packages?.['']?.[field]?.[name] !== v) problems.push(`package-lock.json root ${field}: ${name} does not match`);
      }
    }
    // New packages are saved with an exact version.
    assert.match(readFileSync(path.join(APP, '.npmrc'), 'utf8'), /^save-exact=true$/m, 'app/.npmrc must say save-exact=true');

    // Edge Functions: npm:, jsr: and https:// imports must name an exact version.
    const files = filesUnder(FUNCTIONS).filter((f) => /\.(ts|js|mjs|json|jsonc)$/.test(f));
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/["'`]((?:npm|jsr):(@?[^@"'`\s]+)(?:@([^/"'`\s]+))?[^"'`\s]*)["'`]/g)) {
        if (!m[3] || !EXACT.test(m[3])) problems.push(`${path.relative(APP, f)}: "${m[1]}" is not pinned to an exact version`);
      }
      for (const m of text.matchAll(/["'`](https:\/\/(?:esm\.sh|deno\.land\/x|cdn\.jsdelivr\.net|unpkg\.com)\/[^"'`\s]+)["'`]/g)) {
        if (!/@\d+\.\d+\.\d+/.test(m[1])) problems.push(`${path.relative(APP, f)}: "${m[1]}" is not pinned to an exact version`);
      }
    }
    assert.deepEqual(problems, []);
  });

  test('react and react-dom are not runtime dependencies', () => {
    const pkg = JSON.parse(readFileSync(path.join(APP, 'package.json'), 'utf8'));
    assert.equal(pkg.dependencies.react, undefined);
    assert.equal(pkg.dependencies['react-dom'], undefined);
    assert.ok(pkg.dependencies.preact, 'Preact is the runtime');
  });
});
