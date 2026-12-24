#!/usr/bin/env node
// Meet Conroy · the 6-word runs of the saved source pages, as a hash list (review P7 of the clarification round,
// 24 December 2026). The pages the advice knowledge was studied from are kept outside the repository (they are other
// people's writing); this keeps only a one-way fingerprint of every run of 6 words in them, so tools/qa-advice.js A2b
// can check that no shipped file and no knowledge line repeats one, without the pages and without their words.
//
//   node tools/build_source_runs.js <folder of saved .html pages>        writes docs/source-runs-2026-12-24.bin
//   node tools/build_source_runs.js <folder> --check                     exits 1 if the file would change
//
// The text of a page: comments, styles and scripts dropped (the JSON-escaped text a Next.js page keeps in its
// __next_f scripts is read), tags and entities taken out, then folded the way qa-advice.js folds (lowercase, apostrophes
// dropped, everything that is not a letter or a digit a space). Only runs of 6 words of plain letters a to z are kept.
// Each run is the first 5 bytes (40 bits) of its SHA-1; the sorted, de-duplicated list is stored as LEB128 gaps after
// a small header ("MCSR1", the run length, the count). 40 bits for about 400,000 runs: a chance match is about 1 in
// 3 million per run checked.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'source-runs-2026-12-24.bin');
const RUN = 6;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', mdash: '—', ndash: '–', hellip: '…' };
const entities = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, c) => c[0] === '#'
  ? String.fromCodePoint(c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : parseInt(c.slice(1), 10)) : (ENT[c.toLowerCase()] || ' '));
const unjs = t => { for (let i = 0; i < 2; i++) t = t.replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\[nrt]/g, ' ').replace(/\\"/g, '"').replace(/\\'/g, "'").replace(/\\\\/g, '\\'); return t; };
/** The readable text of a saved page. */
function pageText(html) {
  let t = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ');
  t = t.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (m, body) => (/__next_f/.test(body) ? ` ${unjs(body)} ` : ' '));
  return entities(t.replace(/<[^>]+>/g, ' ')).replace(/<[^>]+>/g, ' ');
}
const fold = s => String(s).replace(/\\[nrt]/g, ' ').replace(/\\u2019/gi, '’').toLowerCase().replace(/[‘’`´']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const PLAIN = new RegExp(`^[a-z]+(?: [a-z]+){${RUN - 1}}$`);
/** The 6-word runs of plain letters in a text. → Set(run) */
function runsOf(text, n = RUN) {
  const w = fold(text).split(' ').filter(Boolean), out = new Set();
  for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n).join(' '); if (PLAIN.test(g)) out.add(g); }
  return out;
}
/** A run's fingerprint: the first 40 bits of its SHA-1, as a Number (exact below 2^53). */
const hashRun = g => { const b = crypto.createHash('sha1').update(g, 'utf8').digest(); return b.readUIntBE(0, 5); };

function encode(hashes) {
  const sorted = [...new Set(hashes)].sort((a, b) => a - b), bytes = [];
  let prev = 0;
  for (const h of sorted) { let d = h - prev; prev = h; do { let b = d % 128; d = Math.floor(d / 128); if (d) b |= 128; bytes.push(b); } while (d); }
  const head = Buffer.alloc(10); head.write('MCSR1', 0, 'ascii'); head.writeUInt8(RUN, 5); head.writeUInt32BE(sorted.length, 6);
  return Buffer.concat([head, Buffer.from(bytes)]);
}
/** The stored list. → { n: run length, set: Set(hash) } */
function decode(buf) {
  if (buf.toString('ascii', 0, 5) !== 'MCSR1') throw new Error('not a source-runs file');
  const n = buf.readUInt8(5), count = buf.readUInt32BE(6), set = new Set();
  let i = 10, prev = 0;
  for (let k = 0; k < count; k++) { let d = 0, mul = 1, b; do { b = buf[i++]; d += (b & 127) * mul; mul *= 128; } while (b & 128); prev += d; set.add(prev); }
  return { n, set };
}
/** The stored list from docs/, or null when it is missing. */
function load(file = OUT) { try { return decode(fs.readFileSync(file)); } catch (e) { return null; } }

module.exports = { pageText, fold, runsOf, hashRun, encode, decode, load, OUT, RUN };

if (require.main === module) {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(dir)) { console.error('usage: node tools/build_source_runs.js <folder of saved .html pages> [--check]'); process.exit(2); }
  const files = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.html?$/i.test(e.name)) files.push(f); } };
  walk(path.resolve(dir));
  const hashes = [];
  for (const f of files) for (const g of runsOf(pageText(fs.readFileSync(f, 'utf8')))) hashes.push(hashRun(g));
  const buf = encode(hashes), count = buf.readUInt32BE(6);
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(OUT) && Buffer.compare(fs.readFileSync(OUT), buf) === 0;
    console.log(same ? `${path.relative(ROOT, OUT)} is in step (${files.length} pages, ${count} runs)` : `${path.relative(ROOT, OUT)} is out of step with ${files.length} pages`);
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(OUT, buf);
  console.log(`${path.relative(ROOT, OUT)}: ${files.length} pages, ${count} runs of ${RUN} words, ${buf.length} bytes`);
}
