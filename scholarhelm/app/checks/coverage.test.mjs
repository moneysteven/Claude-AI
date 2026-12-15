// coverage › app code measured
// coverage › core sql functions at least 90% of statements
// (docs/PHASES.md, step 1). Run: npm run checks:coverage
// The SQL part needs the local Supabase stack (it runs the pgTAP tests
// under the plpgsql_check profiler).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';

const APP = path.resolve(import.meta.dirname, '..');
const REPO = path.resolve(APP, '..');

describe('coverage', () => {
  test('app code measured', () => {
    const started = Date.now();
    const r = spawnSync('npx', ['vitest', 'run', '--coverage'], { cwd: APP, encoding: 'utf8', timeout: 600_000 });
    assert.equal(r.status, 0, `vitest with coverage failed:\n${r.stdout}\n${r.stderr}`);
    const file = path.join(APP, 'check-results/coverage/coverage-summary.json');
    assert.ok(existsSync(file), 'no coverage summary was written');
    assert.ok(statSync(file).mtimeMs >= started - 1000, 'the coverage summary is from an earlier run');
    const total = JSON.parse(readFileSync(file, 'utf8')).total;
    for (const k of ['statements', 'branches', 'functions', 'lines']) assert.equal(typeof total[k].pct, 'number', `no ${k} figure`);
    assert.ok(total.statements.total > 1000, `only ${total.statements.total} statements measured: the app code is not all included`);
    console.log(`app code statement coverage: ${total.statements.pct}% (${total.statements.covered} of ${total.statements.total})`);
  });

  test('core sql functions at least 90% of statements', () => {
    const started = Date.now();
    const r = spawnSync(path.join(REPO, 'scripts/sql-coverage.sh'), { cwd: REPO, encoding: 'utf8', timeout: 1_800_000 });
    const file = path.join(APP, 'check-results/sql-coverage.json');
    assert.ok(existsSync(file) && statSync(file).mtimeMs >= started - 1000, `the SQL coverage run did not finish:\n${r.error ?? ""}\n${r.stdout ?? ""}\n${r.stderr ?? ""}`);
    const c = JSON.parse(readFileSync(file, 'utf8'));
    console.log(r.stdout);
    assert.equal(c.allTestsPassed, true, `some pgTAP tests failed under the profiler:\n${r.stdout}`);
    assert.ok(c.plpgsql.functions > 100, `only ${c.plpgsql.functions} functions measured`);
    assert.ok(!c.uncalledPlpgsql.some((f) => f.includes('school_setup_problems')), 'school_setup_problems is never run by a test');
    assert.ok(c.plpgsql.percent >= 90,
      `PL/pgSQL statement coverage is ${c.plpgsql.percent}% (${c.plpgsql.covered} of ${c.plpgsql.statements}); 90% needed.\n` +
      `Never run by a test (${c.uncalledPlpgsql.length}): ${c.uncalledPlpgsql.join(', ')}`);
  });
});
