// Copies the advice knowledge from content/advice-knowledge.md into js/wisdom.js, so the Smart model gets it word for
// word when a message is about personal development (js/advice.js loadWisdom; the owner, 24 December 2026). It is split (review
// P3): WISDOM_BASE (the header, when to use it, the rules, how to use it and the topic finder: everything before the
// "---" line) and WISDOM_THEMES { a: '## A. …', …, z: '## Z. …' }, one entry per theme. A prompt carries the base and at
// most 3 themes (js/advice.js adviceThemes), never the whole 80,000 characters.
//   node tools/build_wisdom.js          (run after editing the .md; tools/qa-advice.js checks they match)
//   node tools/build_wisdom.js --check  (exit 1 if js/wisdom.js is out of date)
// Each value is one JSON string on one line, so tools/extract_strings.js never takes it for screen words: it is
// model-facing English and is never shown to a person. The split must rebuild the knowledge word for word, or this fails.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const MD = path.join(ROOT, 'content/advice-knowledge.md'), JS = path.join(ROOT, 'js/wisdom.js');
const RULE = '\n\n---\n\n';

const text = () => fs.readFileSync(MD, 'utf8').replace(/\r\n/g, '\n').trim();
/** → { base, themes: { a … z } }; throws when the knowledge is not base, "---", then themes A to Z in order. */
function split(t = text()) {
  const cut = t.indexOf(`${RULE}## A. `);
  if (cut < 0) throw new Error('content/advice-knowledge.md: no "---" line before "## A."');
  const base = t.slice(0, cut), themes = {};
  for (const part of t.slice(cut + RULE.length).split(/\n\n(?=## [A-Z]\. )/)) {
    const m = /^## ([A-Z])\. /.exec(part);
    if (!m) throw new Error(`content/advice-knowledge.md: a theme does not start with "## X. ": ${part.slice(0, 40)}`);
    themes[m[1].toLowerCase()] = part;
  }
  if (Object.keys(themes).join('') !== 'abcdefghijklmnopqrstuvwxyz') throw new Error(`content/advice-knowledge.md: themes ${Object.keys(themes).join('')}, want a to z in order`);
  if (`${base}${RULE}${Object.values(themes).join('\n\n')}` !== t) throw new Error('the split does not rebuild content/advice-knowledge.md word for word');
  return { base, themes };
}
function render() {
  const js = fs.readFileSync(JS, 'utf8'), { base, themes } = split();
  const body = `/* @generated:wisdom (tools/build_wisdom.js from content/advice-knowledge.md) */\nexport const WISDOM_BASE = ${JSON.stringify(base)};\nexport const WISDOM_THEMES = ${JSON.stringify(themes)};\n/* @end:wisdom */`;
  if (!/\/\* @generated:wisdom[\s\S]*?\/\* @end:wisdom \*\//.test(js)) throw new Error('js/wisdom.js has no @generated:wisdom block');
  return js.replace(/\/\* @generated:wisdom[\s\S]*?\/\* @end:wisdom \*\//, () => body);
}
if (require.main === module) {
  const next = render(), cur = fs.readFileSync(JS, 'utf8');
  if (process.argv.includes('--check')) { if (next !== cur) { console.log('js/wisdom.js is out of date: run node tools/build_wisdom.js'); process.exit(1); } console.log('wisdom: in sync'); }
  else { fs.writeFileSync(JS, next); const { base, themes } = split(); console.log(`js/wisdom.js: ${text().length} characters from content/advice-knowledge.md (rules ${base.length}, 26 themes ${Object.values(themes).map(x => x.length).join('/')})`); }
}
module.exports = { text, split, render };
