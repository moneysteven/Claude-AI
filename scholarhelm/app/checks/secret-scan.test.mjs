// secret-scan › repository and history clean (docs/PHASES.md, step 1).
// Runs gitleaks (pinned, checksum-checked, scripts/secret-scan.sh) over
// every commit. A second test plants a fake key in a throw-away git folder
// and makes sure the scanner really finds it, so a broken scanner can
// never report "clean".
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

const REPO = path.resolve(import.meta.dirname, '../..');
const SCAN = path.join(REPO, 'scripts/secret-scan.sh');

describe('secret-scan', () => {
  test('repository and history clean', () => {
    const report = path.join(os.tmpdir(), `sh-secret-scan-${process.pid}.json`);
    const r = spawnSync(SCAN, { cwd: REPO, encoding: 'utf8', timeout: 900_000, env: { ...process.env, SECRET_SCAN_REPORT: report } });
    const out = `${r.stdout}\n${r.stderr}`;
    assert.match(out, /commits scanned/, `gitleaks did not scan the history:\n${out}`);
    const found = JSON.parse(readFileSync(report, 'utf8'));
    assert.deepEqual(found.map((f) => `${f.RuleID} ${f.File}:${f.StartLine} (commit ${f.Commit.slice(0, 8)})`), []);
    assert.equal(r.status, 0, out);
  });

  test('scanner finds a planted fake key', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'sh-leak-'));
    try {
      const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
      git('init', '-q');
      git('config', 'user.email', 'test@example.invalid');
      git('config', 'user.name', 'test');
      // Made up for this test; shaped like real keys so the rules match.
      const fake = 'sb_secret_' + 'Zx8Qm2Lr7Vt4Np9Ks3Hd6Wj1'; // split so this file is not itself a finding
      writeFileSync(path.join(dir, 'config.js'), `export const key = "${fake}";\nexport const demo = "Demo-only-2027-JA";\n`);
      git('add', '.');
      git('commit', '-q', '-m', 'plant');
      const report = path.join(dir, '..', `${path.basename(dir)}.json`);
      const r = spawnSync(SCAN, [dir], { cwd: REPO, encoding: 'utf8', timeout: 300_000, env: { ...process.env, SECRET_SCAN_REPORT: report } });
      assert.notEqual(r.status, 0, 'the scanner said "clean" with a planted key');
      const found = JSON.parse(readFileSync(report, 'utf8'));
      assert.ok(found.some((f) => f.RuleID === 'supabase-secret-key'), 'the planted Supabase key was not found');
      assert.ok(!found.some((f) => /Demo-only/.test(f.Match ?? '')), 'the allowed demo password was reported');
      rmSync(report, { force: true });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('allow-list names exactly the two demo values', () => {
    const toml = readFileSync(path.join(REPO, '.gitleaks.toml'), 'utf8');
    const block = toml.slice(toml.indexOf('[allowlist]'));
    const values = [...block.matchAll(/'''(.+?)'''/g)].map((m) => m[1]);
    assert.deepEqual(values.sort(), ['Demo-only-2027', 'JBSWY3DPEHPK3PXP']);
    assert.doesNotMatch(block, /paths\s*=|commits\s*=|stopwords\s*=/, 'the allow-list must not skip files, commits or words');
  });
});
