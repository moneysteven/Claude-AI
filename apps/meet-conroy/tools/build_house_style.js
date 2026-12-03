// Copies the Studio style text from content/house-style.md into js/house-style.js (the BLOCKS object).
//   node tools/build_house_style.js          (run after editing the .md; tools/qa.js checks they match)
//   node tools/build_house_style.js --check  (exit 1 if js/house-style.js is out of date)
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const MD = path.join(ROOT, 'content/house-style.md'), JS = path.join(ROOT, 'js/house-style.js');

function blocks() {
  const md = fs.readFileSync(MD, 'utf8');
  const out = {};
  const parts = md.split(/<!--\s*block:\s*([\w-]+)\s*-->/);
  for (let i = 1; i < parts.length; i += 2) out[parts[i]] = parts[i + 1].trim();
  return out;
}
function render() {
  const js = fs.readFileSync(JS, 'utf8');
  const b = blocks();
  const body = `/* @generated:blocks (tools/build_house_style.js from content/house-style.md) */\nexport const BLOCKS = ${JSON.stringify(b, null, 2)};\n/* @end:blocks */`;
  return js.replace(/\/\* @generated:blocks[\s\S]*?\/\* @end:blocks \*\//, () => body);
}
if (require.main === module) {
  const next = render(), cur = fs.readFileSync(JS, 'utf8');
  if (process.argv.includes('--check')) { if (next !== cur) { console.log('js/house-style.js is out of date: run node tools/build_house_style.js'); process.exit(1); } console.log('house style: in sync'); }
  else { fs.writeFileSync(JS, next); console.log(`js/house-style.js: ${Object.keys(blocks()).length} blocks from content/house-style.md`); }
}
module.exports = { blocks, render };
