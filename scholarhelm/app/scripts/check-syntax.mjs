#!/usr/bin/env node
// Syntax check (docs/PHASES.md, step 1), run every round:
//  1. The demo file docs/design/ScholarHelm-JA-demo.html: every script part
//     is checked with "node --check", every JSON part is parsed.
//  2. Every file changed since the base (default: the last commit, plus
//     anything not yet committed): .js/.mjs/.cjs with node --check, .sh with
//     bash -n, .py with python3 -m py_compile, .json parsed. TypeScript is
//     checked as a whole by "npm run typecheck".
//
//   node scripts/check-syntax.mjs [--base <git ref>]
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO = path.resolve(import.meta.dirname, '../..');
const DEMO = path.join(REPO, 'docs/design/ScholarHelm-JA-demo.html');
const tmp = mkdtempSync(path.join(os.tmpdir(), 'sh-syntax-'));
const faults = [];
let checked = 0;

function nodeCheck(code, label, module) {
  const file = path.join(tmp, `part-${checked}.${module ? 'mjs' : 'js'}`);
  writeFileSync(file, code);
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  checked++;
  if (r.status !== 0) faults.push(`${label}: ${(r.stderr || '').split('\n').slice(0, 5).join(' ').replace(file, '')}`);
}

// 1. The demo file.
if (existsSync(DEMO)) {
  const html = readFileSync(DEMO, 'utf8');
  const re = /<script([^>]*)>([\s\S]*?)<\/script>/g;
  let m;
  let n = 0;
  while ((m = re.exec(html))) {
    n++;
    const attrs = m[1];
    const body = m[2];
    const id = (attrs.match(/id="([^"]+)"/) || [])[1] || `script ${n}`;
    const type = (attrs.match(/type="([^"]+)"/) || [])[1] || 'text/javascript';
    if (/src=/.test(attrs)) continue;
    if (type === 'application/json') {
      checked++;
      try { JSON.parse(body); } catch (e) { faults.push(`demo ${id}: JSON does not parse: ${e.message}`); }
    } else if (type === 'module') nodeCheck(body, `demo ${id}`, true);
    else if (type === 'text/javascript' || type === 'text/plain') {
      // The vendor parts are kept as text and run later; they may be modules.
      const asScript = spawnSync(process.execPath, ['--check', '-'], { input: body, encoding: 'utf8' });
      checked++;
      if (asScript.status !== 0) nodeCheck(body, `demo ${id}`, true);
    }
  }
} else faults.push('demo file docs/design/ScholarHelm-JA-demo.html is missing');

// 2. Changed files.
const argBase = process.argv.indexOf('--base');
const base = argBase > 0 ? process.argv[argBase + 1] : 'HEAD~1';
const git = (...a) => execFileSync('git', a, { cwd: REPO, encoding: 'utf8' });
const changed = new Set([
  ...git('diff', '--name-only', '--diff-filter=ACMR', base).split('\n'),
  ...git('ls-files', '--others', '--exclude-standard').split('\n'),
].filter(Boolean).map((f) => path.join(REPO, f)).filter((f) => f.includes(`${path.sep}scholarhelm${path.sep}`) && existsSync(f)));
for (const f of changed) {
  const rel = path.relative(REPO, f);
  let r = null;
  if (/\.(mjs|cjs|js)$/.test(f)) r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  else if (f.endsWith('.sh')) r = spawnSync('bash', ['-n', f], { encoding: 'utf8' });
  else if (f.endsWith('.py')) r = spawnSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1]).read())', f], { encoding: 'utf8' });
  else if (f.endsWith('.json')) {
    checked++;
    try { JSON.parse(readFileSync(f, 'utf8')); } catch (e) { faults.push(`${rel}: ${e.message}`); }
    continue;
  } else continue;
  checked++;
  if (r.status !== 0) faults.push(`${rel}: ${(r.stderr || '').split('\n').slice(0, 3).join(' ')}`);
}

rmSync(tmp, { recursive: true, force: true });
for (const f of faults) console.log(`FAULT ${f}`);
console.log(`check-syntax: ${checked} part(s) and file(s) checked, ${faults.length} fault(s)`);
process.exit(faults.length ? 1 : 0);
