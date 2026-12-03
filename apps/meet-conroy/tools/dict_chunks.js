// Meet Conroy · translation work in chunks, for one language (CHANGES 0.3). Works for a new language and for the
// strings added since a dictionary was made (a delta): it only hands out what js/i18n/<code>.js does not have yet.
//
//   node tools/dict_chunks.js <code> <workDir>            → <workDir>/<code>/src.json + chunks/NN.txt ("N<tab>English", 250 a chunk)
//   (translate: write <workDir>/<code>/out/NN.txt, one "N|translation" line per chunk line, same N, same {placeholders},
//    [bracketed] text and brand words kept exactly, never "free"/"no cost" in any language)
//   node tools/dict_chunks.js <code> <workDir> --build    → merges the existing js/i18n/<code>.js + the out/ lines + kept
//                                                           strings into <workDir>/<code>/parts/, then runs build_dict
// Then add the code to AVAILABLE in js/i18n.js. Strings kept as written (brand words, file formats, no letters) are
// never handed out; they go straight in as English.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const [code, work] = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (!code || !work) { console.log('usage: node tools/dict_chunks.js <code> <workDir> [--build]'); process.exit(1); }
const KEEP = /^(?:[^A-Za-z]*|(?:\{[a-z0-9_]+\}|PNG|SVG|PDF|ZIP|TXT|CSV|MP4|JPG|JPEG|WEBM|MOV|vCard|WhatsApp|Instagram|TikTok|Facebook|Whop|Meet Conroy|Conroy|Face ID|Touch ID|Windows Hello|US\$|J\$|px|cm|in|mm|kb|KB|MB|GB|AA|QR|ID|AI|OK|x|×|·|\s|[^A-Za-z])+)$/;
const dir = path.resolve(work, code), dictFile = path.join(ROOT, 'js', 'i18n', `${code}.js`);
const existing = () => {
  if (!fs.existsSync(dictFile)) return {};
  const src = fs.readFileSync(dictFile, 'utf8').replace(/^[\s\S]*?export default\s*/, '').replace(/;\s*$/, '');
  return Function(`"use strict"; return (${src});`)();
};
if (!process.argv.includes('--build')) {
  const have = existing();
  const list = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'strings.en.json'), 'utf8')).filter(s => !(s in have));
  fs.mkdirSync(path.join(dir, 'chunks'), { recursive: true }); fs.mkdirSync(path.join(dir, 'out'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src.json'), JSON.stringify(list));
  for (const f of fs.readdirSync(path.join(dir, 'chunks'))) fs.unlinkSync(path.join(dir, 'chunks', f));
  const todo = list.map((s, i) => i).filter(i => !KEEP.test(list[i])), N = 250;
  for (let c = 0; c * N < todo.length; c++) {
    fs.writeFileSync(path.join(dir, 'chunks', String(c).padStart(2, '0') + '.txt'), todo.slice(c * N, (c + 1) * N).map(i => `${i}\t${list[i]}`).join('\n') + '\n');
  }
  console.log(`[${code}] ${list.length} strings to add (${todo.length} to translate) → ${Math.ceil(todo.length / N)} chunks in ${path.join(dir, 'chunks')}`);
} else {
  const list = JSON.parse(fs.readFileSync(path.join(dir, 'src.json'), 'utf8')), add = {}, bad = [];
  list.forEach(s => { if (KEEP.test(s)) add[s] = s; });
  for (const f of fs.readdirSync(path.join(dir, 'out')).filter(f => f.endsWith('.txt')).sort()) {
    for (const line of fs.readFileSync(path.join(dir, 'out', f), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const m = /^(\d+)[\t|](.*)$/.exec(line);
      if (!m || !(+m[1] in list)) { bad.push(`${f}: ${line.slice(0, 60)}`); continue; }
      add[list[+m[1]]] = m[2].trim();
    }
  }
  console.log(`[${code}] ${Object.keys(add).length}/${list.length} lines in, ${bad.length} bad`); bad.slice(0, 10).forEach(b => console.log('  bad', b));
  const parts = path.join(dir, 'parts'); fs.mkdirSync(parts, { recursive: true });
  fs.writeFileSync(path.join(parts, 'a-existing.json'), JSON.stringify(existing()));
  fs.writeFileSync(path.join(parts, 'b-new.json'), JSON.stringify(add));
  const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'build_dict.js'), code, parts], { encoding: 'utf8', cwd: ROOT });
  process.stdout.write(r.stdout); process.stderr.write(r.stderr); process.exit(r.status || 0);
}
