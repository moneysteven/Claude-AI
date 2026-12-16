// The driver and Ministry roles are switched off on the server (step 4,
// docs/PHASES.md). The older browser tests check how their screens work
// when the owner switches them on, so a run switches them on at the start
// and off again at the end (globalSetup and globalTeardown in
// playwright.config.ts). Loading the demo again also switches them off.
import { execFileSync } from 'node:child_process';

const DB = process.env.SCHOLARHELM_TEST_DB_URL ?? process.env.SCHOLARHELM_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

export function hiddenRoles(on: boolean): void {
  execFileSync('psql', [DB, '-qAtc', `update private.role_switches set enabled = ${on} where role in ('driver', 'ministry_viewer')`]);
}

export default function setup(): () => void {
  hiddenRoles(true);
  return () => hiddenRoles(false);
}
