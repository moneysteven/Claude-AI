#!/usr/bin/env node
// Runs the test suites against one throwaway PostgreSQL cluster (PHASE-1-BRIEF.md §9): starts the cluster, runs
// node:test on test/<suite>/*.test.js with modest concurrency, then stops and deletes the cluster whatever happens.
// Each test file makes its own database in the cluster (or its own cluster when it changes cluster-wide roles).
//
//   node tools/run-tests.mjs unit api rls        (npm test)
//   node tools/run-tests.mjs e2e                 (npm run test:e2e)
//   CRM_TEST_CONCURRENCY=1 node tools/run-tests.mjs rls
//   node tools/run-tests.mjs --coverage unit api rls
//   node tools/run-tests.mjs test/rls/coverage.test.js   (single files work too)
import { spawn } from 'node:child_process';
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startCluster } from '../test/helpers/cluster.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const coverage = args.includes('--coverage');
const targets = args.filter((a) => !a.startsWith('--'));
if (!targets.length) targets.push('unit', 'api', 'rls');

const files = [];
for (const t of targets) {
  const dir = join(root, 'test', t);
  if (existsSync(dir) && statSync(dir).isDirectory()) {
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.test.js')).sort()) files.push(join(dir, f));
  } else if (existsSync(resolve(t))) {
    files.push(resolve(t));
  } else {
    console.error(`No test suite or file named ${t}`);
    process.exit(2);
  }
}
if (!files.length) { console.error('No test files found.'); process.exit(2); }

const onlyE2e = targets.every((t) => t === 'e2e' || t.includes('/e2e/'));
const concurrency = Number(process.env.CRM_TEST_CONCURRENCY || (onlyE2e ? 1 : 2));

const cluster = await startCluster({ name: 'crm-test-shared' });
let finished = false;
function cleanup() { if (!finished) { finished = true; cluster.stop(); } }
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { cleanup(); process.exit(130); });
process.on('exit', cleanup);

const nodeArgs = ['--test', `--test-concurrency=${concurrency}`, '--test-reporter=spec'];
if (coverage) {
  nodeArgs.push('--experimental-test-coverage',
    '--test-coverage-include=server/**', '--test-coverage-include=shared/**');
}
const child = spawn(process.execPath, [...nodeArgs, ...files], {
  cwd: root,
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'test',
    CRM_TEST_PG_HOST: cluster.host,
    CRM_TEST_PG_PORT: String(cluster.port),
    CRM_TEST_PG_MAJOR: String(cluster.major),
  },
});
const code = await new Promise((r) => child.on('exit', (c, s) => r(c ?? (s ? 1 : 0))));
cleanup();
process.exit(code);
