#!/usr/bin/env node
// Screen text goes through t() (docs/PHASES.md, step 1 builds this check;
// it reports during step 2 and blocks from the end of step 2).
// Finds words written straight into the screens: JSX text, and the
// readable attributes aria-label, title, placeholder, alt and label,
// written as plain strings instead of t('...'). Uses the TypeScript
// compiler the project already has; no new packages.
//
//   node scripts/check-strings.mjs            report, always exit 0
//   node scripts/check-strings.mjs --strict   exit 1 if anything is found
//   node scripts/check-strings.mjs --json     the counts as JSON
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src');
const READABLE = new Set(['aria-label', 'title', 'placeholder', 'alt', 'label']);

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === '__tests__' || name === 'test') continue;
      yield* files(p);
    } else if (name.endsWith('.tsx') && !name.endsWith('.test.tsx') && name !== 'Gallery.tsx') yield p;
  }
}

const findings = [];
for (const file of files(SRC)) {
  const text = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const add = (node, words) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    findings.push({ file: path.relative(ROOT, file), line: line + 1, text: words.replace(/\s+/g, ' ').trim().slice(0, 80) });
  };
  const visit = (node) => {
    if (ts.isJsxText(node) && /[A-Za-z]{2,}/.test(node.text)) add(node, node.text);
    if (ts.isJsxAttribute(node) && READABLE.has(node.name.getText(sf)) && node.initializer) {
      const init = node.initializer;
      if (ts.isStringLiteral(init) && /[A-Za-z]{2,}/.test(init.text)) add(node, init.text);
      if (ts.isJsxExpression(init) && init.expression && (ts.isStringLiteral(init.expression) || ts.isNoSubstitutionTemplateLiteral(init.expression)) && /[A-Za-z]{2,}/.test(init.expression.text)) add(node, init.expression.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

const byFile = {};
for (const f of findings) byFile[f.file] = (byFile[f.file] ?? 0) + 1;
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ findings: findings.length, files: Object.keys(byFile).length, byFile }, null, 1));
} else {
  for (const [f, n] of Object.entries(byFile).sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(4)}  ${f}`);
  console.log(`\ncheck-strings: ${findings.length} piece(s) of screen text outside t() in ${Object.keys(byFile).length} file(s)`);
}
process.exit(process.argv.includes('--strict') && findings.length ? 1 : 0);
