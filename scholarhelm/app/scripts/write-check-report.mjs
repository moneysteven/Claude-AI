#!/usr/bin/env node
// Writes docs/checks/latest.md, the tick-and-cross table of the step 1
// checks (docs/PHASES.md). It only reads results written by the checks in
// this round; anything missing is shown as "not run", never as a pass.
//
//   npm run checks:report
//
// Reads:
//   check-results/audit/<project>.json      every screen, from e2e/audit-all.spec.ts
//   check-results/audit/playwright.json     pass or fail of each audit-all test
//   (npm run audit:screens copies these out of test-results/, which the next
//   Playwright run would wipe)
//   check-results/e2e-playwright.json       journeys and ui tests (npm run checks:journeys)
//   check-results/node-checks.tap           coverage and secret-scan tests (npm run checks:node)
//   check-results/coverage/coverage-summary.json, check-results/sql-coverage.json
// and runs check-tokens, check-strings and check-syntax itself.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const APP = path.resolve(import.meta.dirname, '..');
const REPO = path.resolve(APP, '..');
const OUT = path.join(REPO, 'docs/checks/latest.md');
const PROJECTS = ['small phone day', 'small phone night', 'phone day', 'phone night', 'computer day', 'computer night'];
const AUDIT_TESTS = ['every screen', 'no console errors', 'no sideways scroll', 'tap targets 44px', 'input text 16px', 'contrast AA',
  'keyboard focus visible', 'every button and link has a name', 'demo label on every screen', 'open time under 1.5s'];
const read = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const lines = [];
const say = (s = '') => lines.push(s);

// Fixes made in step 1, with the screen each was on (docs/PHASES.md asks for this list).
const FIXES = [
  ['Messages, a conversation (/messages/:id)', 'The Report button on a message grew from 32 px to at least 44 px tall and wide.'],
  ['Every signed-in screen (top bar)', 'The "ScholarHelm JA, go to Today" logo link was 38 px tall; now 44 px.'],
  ['Timetable, Marks, Progress (Day/Week and child choosers)', 'The segmented buttons were 36 px tall; now 44 px.'],
  ['Parent Today', 'The "Mark all read" button was 18 px tall; now 44 px.'],
  ['Teacher Today', 'The "Timetable" link on the lessons card was 16 px tall; now 44 px.'],
  ['New message, a class\'s subject page', 'The "Back to messages" and "All classes" links were 20 px tall; now 44 px.'],
  ['Privacy', 'The data protection officer\'s email link was 20 px tall; now 44 px, and long addresses wrap.'],
  ['More / Me (primary teacher)', 'A long email address made the page 10 px wider than a 390 px phone; it now wraps.'],
  ['Fees (teacher without the fees role)', 'The screen had no page title, so it never counted as open and the screen reader had no heading; it now has one.'],
  ['Every screen in Night', 'Grey secondary text was #71767b on #16181c groups (3.9 : 1); now #8b98a5 (6.0 : 1).'],
  ['Every screen in Night (demo label)', 'The "Demo data - not real" label was black on dark gold (1.4 : 1); it now has its own text colour (9.4 : 1).'],
  ['Broadcast (a family opening a school alert they cannot see; the admin\'s sent alert)', 'The waiting, error and "not available" states had no page title; now they have one.'],
  ['Driver, every screen', 'After the server refused "remember this phone" (daily limit), the app asked again on every screen, logging an error each time; now it asks once per tab.'],
  ['Settings, Security', 'The app asked the sign-in server for Face ID phones even when that feature is off on the server, which logged an error; it now asks the server\'s settings first and says the feature is not switched on.'],
];

function git(...a) {
  try { return execFileSync('git', a, { cwd: REPO, encoding: 'utf8' }).trim(); } catch { return '?'; }
}

function playwrightOutcomes(file) {
  const j = read(file);
  const out = new Map(); // "project|title path" -> status
  if (!j) return { out, ok: false };
  const walk = (suite, titles) => {
    for (const s of suite.suites ?? []) walk(s, s.title && !s.title.endsWith('.ts') ? [...titles, s.title] : titles);
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const last = t.results?.[t.results.length - 1];
        const status = t.status === 'skipped' ? 'skipped' : last?.status === 'passed' ? 'pass' : last ? 'FAIL' : 'not run';
        out.set(`${t.projectName}|${[...titles, spec.title].join(' › ')}`, status);
      }
    }
  };
  for (const s of j.suites ?? []) walk(s, []);
  return { out, ok: true, startTime: j.stats?.startTime };
}

function tapOutcomes(file) {
  const out = new Map();
  if (!existsSync(file)) return out;
  const stack = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const sub = line.match(/^(\s*)# Subtest: (.+)$/);
    if (sub) {
      const depth = sub[1].length / 4;
      stack.length = depth;
      stack[depth] = sub[2];
      continue;
    }
    const res = line.match(/^(\s*)(not ok|ok) \d+ - (.+?)(\s+#\s*SKIP.*)?$/);
    if (res) {
      const depth = res[1].length / 4;
      const name = [...stack.slice(0, depth), res[3]].join(' › ');
      out.set(name, res[4] ? 'skipped' : res[2] === 'ok' ? 'pass' : 'FAIL');
    }
  }
  return out;
}

const commit = git('rev-parse', '--short', 'HEAD');
const dirty = git('status', '--porcelain', '--', '.').split('\n').filter((l) => l && !l.includes('docs/checks/') && !l.includes('docs/design/mockups')).length;
say('# Check results (step 1 check script)');
say();
say(`Written ${new Date().toISOString().replace('T', ' ').slice(0, 16)} UTC from commit ${commit}${dirty ? ` with ${dirty} uncommitted change(s)` : ''}. How to read it: \`docs/CHECKS.md\`.`);
say('Screenshots are not committed; they are kept with the test run (`app/check-results/audit/shots/`, made with `AUDIT_SHOTS=1`).');
say();

// ---- audit-all
const audit = playwrightOutcomes(path.join(APP, 'check-results/audit/playwright.json'));
const results = Object.fromEntries(PROJECTS.map((p) => [p, read(path.join(APP, 'check-results/audit', `${p.replace(/\s+/g, '-')}.json`))]));
say('## audit-all, in each of the six projects');
say();
if (!audit.ok) say('**The audit was not run this round** (no `check-results/audit/playwright.json`). Every cell below reads "not run".');
say(`| Test | ${PROJECTS.join(' | ')} |`);
say(`|---|${PROJECTS.map(() => '---').join('|')}|`);
for (const t of AUDIT_TESTS) {
  say(`| audit-all › ${t} | ${PROJECTS.map((p) => audit.out.get(`${p}|audit-all › ${t}`) ?? 'not run').join(' | ')} |`);
}
say();

// ---- other named tests
const e2e = playwrightOutcomes(path.join(APP, 'check-results/e2e-playwright.json'));
const tap = tapOutcomes(path.join(APP, 'check-results/node-checks.tap'));
const OTHER = [
  ['journeys › sign in and take the register with keyboard only', e2e.out.get('phone|journeys › sign in and take the register with keyboard only')],
  ['journeys › parent reads marks with keyboard only', e2e.out.get('phone|journeys › parent reads marks with keyboard only')],
  ['ui › report button 44px', e2e.out.get('phone|ui › report button 44px')],
  ['coverage › app code measured', tap.get('coverage › app code measured')],
  ['coverage › core sql functions at least 90% of statements', tap.get('coverage › core sql functions at least 90% of statements')],
  ['secret-scan › repository and history clean', tap.get('secret-scan › repository and history clean')],
  ['secret-scan › scanner finds a planted fake key (self-test)', tap.get('secret-scan › scanner finds a planted fake key')],
  ['secret-scan › allow-list names exactly the two demo values', tap.get('secret-scan › allow-list names exactly the two demo values')],
];
say('## The other step 1 tests');
say();
say('| Test | Result |');
say('|---|---|');
for (const [n, s] of OTHER) say(`| ${n} | ${s ?? 'not run'} |`);
say();

// ---- coverage figures
const cov = read(path.join(APP, 'check-results/coverage/coverage-summary.json'));
const sql = read(path.join(REPO, 'app/check-results/sql-coverage.json'));
say('## Coverage');
say();
if (cov) {
  const t = cov.total;
  say(`- App code (Vitest unit tests, \`@vitest/coverage-v8\`): statements ${t.statements.pct}% (${t.statements.covered} of ${t.statements.total}), branches ${t.branches.pct}%, functions ${t.functions.pct}%, lines ${t.lines.pct}%. The browser tests (Playwright) are not counted in this figure.`);
} else say('- App code: not measured this round.');
if (sql) {
  say(`- Server code, PL/pgSQL functions (plpgsql_check profiler while the pgTAP tests run): **${sql.plpgsql.percent}% of statements** (${sql.plpgsql.covered} of ${sql.plpgsql.statements}) in ${sql.plpgsql.functions} functions. ${sql.uncalledPlpgsql.length} function(s) are never run by a test${sql.uncalledPlpgsql.length ? `: ${sql.uncalledPlpgsql.map((f) => `\`${f}\``).join(', ')}` : ''}.`);
  say(`- Server code, SQL-language functions: the profiler cannot count their statements, so this is **functions called, not coverage**: ${sql.sqlLanguage.calledByATest} of ${sql.sqlLanguage.functions} are called by name in a test${sql.sqlLanguage.notCalled.length ? ` (not called: ${sql.sqlLanguage.notCalled.map((f) => `\`${f}\``).join(', ')})` : ''}.`);
  if (sql.functionsBelow90.length) {
    say();
    say(`<details><summary>${sql.functionsBelow90.length} PL/pgSQL function(s) below 90% of statements</summary>`);
    say();
    say('| Function | Statements | Run by a test | % |');
    say('|---|---|---|---|');
    for (const f of sql.functionsBelow90) say(`| \`${f.function}\` | ${f.statements} | ${f.covered} | ${f.percent} |`);
    say();
    say('</details>');
  }
} else say('- Server code: not measured this round (needs the local Supabase stack: `scripts/sql-coverage.sh`).');
say();

// ---- the plain Node check scripts
const node = (script, ...args) => spawnSync(process.execPath, [path.join(APP, 'scripts', script), ...args], { cwd: APP, encoding: 'utf8' });
const tokens = JSON.parse(node('check-tokens.mjs', '--json').stdout);
const strings = JSON.parse(node('check-strings.mjs', '--json').stdout);
const syntax = node('check-syntax.mjs');
say('## Small check scripts');
say();
say('| Check | Result | When it blocks |');
say('|---|---|---|');
say(`| Syntax (\`app/scripts/check-syntax.mjs\`: demo file script parts with \`node --check\`, changed files) | ${syntax.status === 0 ? 'pass' : 'FAIL'}: ${syntax.stdout.trim().split('\n').pop()} | Every round |`);
say(`| Colours only from tokens (\`app/scripts/check-tokens.mjs\`) | ${tokens.findings} colour(s) outside the tokens | From step 2 (\`tokens are the only source of colour\`) |`);
say(`| Screen text through \`t()\` (\`app/scripts/check-strings.mjs\`) | ${strings.findings} piece(s) of text in ${strings.files} file(s) | Reports in step 2, blocks from the end of step 2 |`);
say();

// ---- every screen
say('## Every screen');
say();
say('Each cell: **pass** or **FAIL** for that screen in that project, then the open time (median of three, CPU 4 times slower, Fast 3G, warm service worker). The open time is measured once per address pattern, on the first role that opens it.');
say();
const rows = new Map(); // "role path" -> { route, cells }
for (const p of PROJECTS) {
  for (const s of results[p]?.screens ?? []) {
    const key = `${s.role}|${s.path.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, ':id')}`;
    if (!rows.has(key)) rows.set(key, { cells: {} });
    rows.get(key).cells[p] = s;
  }
}
const faultsOf = (s) => {
  if (!s.opened) return [`not checked: ${s.openError ?? 'did not open'}`];
  const f = [];
  f.push(...s.consoleErrors.map((e) => `console: ${e}`));
  if (s.overflow && s.overflow.scrollWidth > s.overflow.viewportWidth) f.push(`sideways scroll: ${s.overflow.scrollWidth}px on ${s.overflow.viewportWidth}px`);
  f.push(...s.smallTargets.map((t) => `small target: ${t}`));
  f.push(...s.smallInputs.map((t) => `small input text: ${t}`));
  if (!s.contrastChecked) f.push('contrast: axe did not run');
  f.push(...s.contrast.map((c) => `contrast: ${c}`));
  f.push(...s.focus);
  if (!s.focusComplete) f.push('focus: not every control reached');
  f.push(...s.unnamed.map((u) => `no name: ${u}`));
  if (!s.demoLabel) f.push('demo label missing');
  if (s.openTimeError) f.push(`open time not measured: ${s.openTimeError}`);
  if (s.openTimeMs !== undefined && s.openTimeMs > 1500) f.push(`slow: opens in ${(s.openTimeMs / 1000).toFixed(2)} s`);
  return f;
};
say(`| Role | Screen | ${PROJECTS.join(' | ')} |`);
say(`|---|---|${PROJECTS.map(() => '---').join('|')}|`);
const details = [];
for (const [key, row] of rows) {
  const [role, p] = key.split('|');
  const cells = PROJECTS.map((proj) => {
    const s = row.cells[proj];
    if (!s) return 'not run';
    const f = faultsOf(s);
    if (f.length) details.push([`${role} ${p} (${proj})`, f]);
    const time = s.openTimeMs !== undefined ? ` ${(s.openTimeMs / 1000).toFixed(2)} s` : '';
    return `${f.length ? 'FAIL' : 'pass'}${time}`;
  });
  say(`| ${role} | \`${p}\` | ${cells.join(' | ')} |`);
}
say();
const missing = PROJECTS.flatMap((p) => (results[p]?.missingRoutes ?? []).map((r) => `${r} (${p})`));
say('## Faults found this round');
say();
if (!details.length && !missing.length) say('None.');
for (const [where, f] of details) {
  say(`- **${where}**`);
  for (const x of f.slice(0, 12)) say(`  - ${x.replace(/\|/g, '/')}`);
  if (f.length > 12) say(`  - and ${f.length - 12} more`);
}
for (const m of missing) say(`- route ${m}: no role opened it`);
say();

say('## Not checked, and why');
say();
const notes = new Set(PROJECTS.flatMap((p) => results[p]?.notes ?? []));
for (const n of notes) say(`- ${n}`);
say('- Map tiles: the test machine cannot reach tile.openstreetmap.org, so the check answers tile requests with a blank tile. Everything else is the real app and the local Supabase server.');
say('- Screen readers: no automated tool can fully check VoiceOver or TalkBack; a person tries them in step 5. The check script only makes sure every button and link has a name.');
say('- Tap targets: links inside a sentence are allowed to be smaller (the WCAG 2.5.8 "inline" exception); each screen counts them in its results file.');
say();
say('## Fixes made in step 1');
say();
say('| Screen | Fix |');
say('|---|---|');
for (const [s, f] of FIXES) say(`| ${s} | ${f} |`);
say();

mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, lines.join('\n'));
console.log(`Wrote ${path.relative(REPO, OUT)}`);
