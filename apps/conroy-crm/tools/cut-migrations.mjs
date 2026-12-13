#!/usr/bin/env node
// Cuts docs/schema.sql into numbered migrations by rule (PHASE-1-BRIEF.md §4; the same rules as docs/rls-proof.js
// section 30). Never edit a migration by hand: change docs/schema.sql, then run `npm run cut-migrations`.
//
//   0001 = the statements of the phase-1 PARTs (0-6, 11, 11b, 11d, 12, 13, 14) that carry no "[from phase N]" marker,
//          plus the "[each phase]" statements and every SET ROLE / RESET ROLE / SET search_path line, unchanged and in
//          file order.
//   later = every other statement (PARTs 7-10 and 11c, and the marked ones), plus the same "[each phase]" statements
//          and role lines, in file order. Phase 2's brief splits "later" into 0002...0006; until then it is used only
//          by the migration test (migrations.phase1_matches_schema), which loads it on top of 0001.
//
// A marker on a comment line covers the statements after it, up to the next blank line.
//
// Usage: node tools/cut-migrations.mjs           write server/db/migrations/0001_phase1.sql
//        node tools/cut-migrations.mjs --check   exit 1 if the committed file differs from a fresh cut
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SCHEMA_PATH = join(ROOT, 'docs', 'schema.sql');
export const MIGRATIONS_DIR = join(ROOT, 'server', 'db', 'migrations');
export const PHASE1_FILE = '0001_phase1.sql';
export const PHASE1_PARTS = new Set(['0', '1', '2', '3', '4', '5', '6', '11', '11b', '11d', '12', '13', '14']);

const HEADER = '-- 0001_phase1.sql: cut from docs/schema.sql by tools/cut-migrations.mjs (PHASE-1-BRIEF.md §4).\n'
  + '-- Do not edit by hand. Change docs/schema.sql and run `npm run cut-migrations`.\n';

// Splits SQL text into statements, each ending at its own semicolon. Comments, quoted strings, quoted names and
// dollar-quoted bodies are skipped, so a semicolon inside them never ends a statement.
export function splitStatements(text) {
  const out = []; let start = 0, i = 0; const len = text.length;
  while (i < len) {
    const ch = text[i];
    if (ch === '-' && text[i + 1] === '-') { while (i < len && text[i] !== '\n') i++; continue; }
    if (ch === "'") {
      i++;
      while (i < len) { if (text[i] === "'") { if (text[i + 1] === "'") { i += 2; continue; } break; } i++; }
      i++; continue;
    }
    if (ch === '"') { const e = text.indexOf('"', i + 1); i = (e < 0 ? len : e) + 1; continue; }
    if (ch === '$') {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(text.slice(i, i + 64));
      if (m) {
        const e = text.indexOf(m[0], i + m[0].length);
        if (e < 0) throw new Error(`unclosed ${m[0]}`);
        i = e + m[0].length; continue;
      }
    }
    if (ch === ';') { out.push(text.slice(start, i + 1)); start = i + 1; }
    i++;
  }
  if (text.slice(start).replace(/--[^\n]*/g, '').trim()) throw new Error('statement without a closing semicolon');
  return out;
}

// psql meta-commands (\set ON_ERROR_STOP on) become comments: the runner sends plain SQL.
export function plainSql(text) {
  return text.replace(/^\\[^\n]*$/gm, (m) => `-- ${m}`);
}

export function cutMigrations(text) {
  const src = plainSql(text);
  let part = null, mark = null; const p1 = [], later = []; let total = 0;
  for (const s of splitStatements(src)) {
    const lead = /^(?:[ \t]*(?:--[^\n]*)?\n)*/.exec(s)[0];
    // The first piece ends the previous statement's line; the last is the indent before this statement's first word.
    for (const l of lead.split('\n').slice(1, -1)) {
      const h = /^-- PART (\d+[a-z]?)\./.exec(l);
      if (h) { part = h[1]; mark = null; }
      if (!l.trim()) mark = null;
      const m = /^\s*--\s*\[(?:from phase ([2-6])|(each) phase)\]/.exec(l);
      if (m) mark = m[1] ? Number(m[1]) : 'each';
    }
    const body = s.slice(lead.length);
    total++;
    const role = /^\s*(SET ROLE|RESET ROLE|SET search_path)\b/i.test(body);
    const phase1Part = PHASE1_PARTS.has(part);
    if (role || (phase1Part && (mark === null || mark === 'each'))) p1.push(s);
    if (role || !phase1Part || mark !== null) later.push(s);
  }
  return { p1: p1.join('\n'), later: later.join('\n'), total, p1Count: p1.length, laterCount: later.length };
}

// The exact text of the committed 0001 file.
export function renderPhase1(schemaText) {
  return HEADER + cutMigrations(schemaText).p1 + '\n';
}

export function readSchema() { return readFileSync(SCHEMA_PATH, 'utf8'); }

function main() {
  const check = process.argv.includes('--check');
  const want = renderPhase1(readSchema());
  const file = join(MIGRATIONS_DIR, PHASE1_FILE);
  if (check) {
    let have = '';
    try { have = readFileSync(file, 'utf8'); } catch { /* missing counts as different */ }
    if (have !== want) { console.error(`${PHASE1_FILE} differs from the cut of docs/schema.sql. Run npm run cut-migrations.`); process.exit(1); }
    console.log(`${PHASE1_FILE} matches the cut of docs/schema.sql.`);
    return;
  }
  mkdirSync(MIGRATIONS_DIR, { recursive: true });
  writeFileSync(file, want);
  const c = cutMigrations(readSchema());
  console.log(`Wrote ${file}: ${c.p1Count} statements (of ${c.total} in schema.sql; ${c.laterCount} for later phases).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
