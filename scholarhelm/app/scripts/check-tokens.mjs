#!/usr/bin/env node
// Tokens are the only source of colour (docs/PHASES.md, step 1).
// Finds #hex, rgb(), rgba(), hsl() and hsla() colours written anywhere in
// the app's code except where a token is defined: a custom property line
// ("--name: value;") in src/styles.css. No packages needed.
//
//   node scripts/check-tokens.mjs           list findings, exit 1 if any
//   node scripts/check-tokens.mjs --json    the same as JSON (for the report)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src');
const TOKENS = path.join(SRC, 'styles.css');
const COLOUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g;

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === '__tests__' || name === 'test') continue;
      yield* files(p);
    } else if (/\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) yield p;
  }
}

const findings = [];
for (const file of files(SRC)) {
  const lines = readFileSync(file, 'utf8').split('\n');
  let inComment = false;
  lines.forEach((raw, i) => {
    let line = raw;
    // Ignore comments: /* ... */ and // ... (a colour named in a comment is not used).
    if (inComment) {
      const end = line.indexOf('*/');
      if (end < 0) return;
      line = line.slice(end + 2);
      inComment = false;
    }
    line = line.replace(/\/\*.*?\*\//g, '');
    const open = line.indexOf('/*');
    if (open >= 0) {
      inComment = true;
      line = line.slice(0, open);
    }
    if (!file.endsWith('.css')) line = line.replace(/(^|[^:])\/\/.*$/, '$1');
    if (file === TOKENS && /^\s*--[\w-]+\s*:/.test(line)) return; // a token definition
    // An HTML entity like &#x2014; is not a colour.
    const hits = [...line.matchAll(COLOUR)].filter((m) => !(m[0].startsWith('#') && /&$/.test(line.slice(0, m.index))) );
    for (const m of hits) findings.push({ file: path.relative(ROOT, file), line: i + 1, colour: m[0], text: raw.trim().slice(0, 120) });
  });
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ findings: findings.length, list: findings }, null, 1));
} else {
  for (const f of findings) console.log(`${f.file}:${f.line}  ${f.colour}  ${f.text}`);
  console.log(`\ncheck-tokens: ${findings.length} colour(s) outside the tokens`);
}
process.exit(findings.length ? 1 : 0);
