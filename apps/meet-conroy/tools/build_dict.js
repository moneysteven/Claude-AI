// Meet Conroy · build and check one language dictionary (CHANGES 0.3).
//
//   node tools/build_dict.js <code> <partsDir>      merge <partsDir>/*.json ({ "English": "translation" } objects)
//                                                    → js/i18n/<code>.js, then check it
//   node tools/build_dict.js <code> --check          check the existing js/i18n/<code>.js only
//   node tools/build_dict.js --all --check           check every js/i18n/*.js (exit 1 if any fails)
//
// Checks against content/strings.en.json (the source list from tools/extract_strings.js):
//   · every source string has a translation (missing → fail); keys not in the source are dropped (reported)
//   · the same placeholders on both sides: {0} {1} … and named ones like {name} {section} (mismatch → fail)
//   · no word for "free" / "no cost" in this language (CHANGES 0.1: "nothing is free") (found → fail)
//   · brand and format words survive: Meet Conroy, Conroy, Whop, WhatsApp, Instagram, TikTok, Facebook, PDF, PNG,
//     SVG, ZIP, TXT, CSV, MP4, vCard, Face ID, Touch ID, US$, J$ (missing → fail)
//   · "[Owner to fill in…]" and other [BRACKETED] placeholders stay exactly as in English (changed → fail)
//   · empty values fail; values identical to English are counted (reported, not a failure: some words are the same)
//   · one way of saying "you" (round 5 review R-2): German speaks to the owner with du and Russian with ты, as the app
//     always has. Formal Sie/Ihr and вы/ваш belong only in messages the owner sends to customers (and German "Sie" for
//     "they/it"), so when more than 1 value in 10 uses the formal form against the informal one, the language fails
const fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'content', 'strings.en.json');
const OUT_DIR = path.join(ROOT, 'js', 'i18n');
const CODES = ['jam', 'es', 'fr', 'ht', 'pt', 'nl', 'de', 'it', 'tr', 'zh', 'hi', 'ar', 'ja', 'ko', 'ru', 'fil', 'sw', 'yo', 'vi'];

// Words for "free" (as in "no cost") per language. Matched case-insensitively, accents folded, on word edges.
const BANNED = {
  en: ['free', 'for free', 'no cost', 'free of charge'],
  jam: ['free', 'fi free', 'no cost'],
  es: ['gratis', 'gratuito', 'gratuita', 'gratuitos', 'gratuitas', 'sin costo', 'sin coste'],
  fr: ['gratuit', 'gratuite', 'gratuits', 'gratuites', 'gratis', 'sans frais'],
  ht: ['gratis', 'gratuit', 'san peye'],
  pt: ['gratis', 'gratuito', 'gratuita', 'gratuitos', 'gratuitas', 'sem custo'],
  nl: ['gratis', 'kosteloos', 'kostenloos'],
  de: ['kostenlos', 'gratis', 'umsonst', 'unentgeltlich', 'kostenfrei'],
  it: ['gratis', 'gratuito', 'gratuita', 'gratuiti', 'gratuite', 'senza costi'],
  tr: ['ucretsiz', 'bedava'],
  zh: ['免费'],
  hi: ['मुफ़्त', 'मुफ्त', 'निःशुल्क', 'नि:शुल्क', 'पैसा नहीं लगता', 'पैसे नहीं लगते'],   // "costs no money" (review W-4): say "बिल नहीं बनता" (not billed)
  ar: ['مجاني', 'مجانا', 'مجانًا', 'مجانية', 'بالمجان'],
  ja: ['無料', 'タダ', 'フリー'],
  ko: ['무료', '공짜'],
  ru: ['бесплатн', 'даром'],
  fil: ['libre', 'walang bayad'],
  sw: ['bure', 'bila malipo'],
  yo: ['ofe', 'lofe', 'kò ní owó'],   // "has no cost" (review W-4): say "A kò ní gba owó fún …" (we do not charge for …)
  vi: ['mien phi'],
};
const SCRIPT_NO_EDGES = new Set(['zh', 'ja', 'ko', 'hi', 'ar', 'ru']); // substring match (no Latin word edges)

const BRANDS = ['Meet Conroy', 'Conroy', 'Whop', 'WhatsApp', 'Instagram', 'TikTok', 'Facebook', 'PDF', 'PNG', 'SVG', 'ZIP',
  'TXT', 'CSV', 'MP4', 'vCard', 'Face ID', 'Touch ID', 'US$', 'J$'];

// The owner is "du" / "ты"; the formal forms stay for customer messages only (see the header).
const REGISTER = {
  de: { informal: /(^|[^\p{L}])(du|dich|dir|dein\p{L}*)(?![\p{L}])/iu, formal: /(^|[^\p{L}])(Sie|Ihnen|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihres)(?![\p{L}])/u, say: ['du', 'Sie/Ihr'] },
  ru: { informal: /(^|[^\p{L}])(ты|тебя|тебе|тобой|тво[йяеёи]\p{L}*)(?![\p{L}])/iu, formal: /(^|[^\p{L}])(вы|вас|вам|вами|ваш\p{L}*)(?![\p{L}])/iu, say: ['ты', 'вы/ваш'] },
};

const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').toLowerCase();
const placeholders = s => (s.match(/\{[A-Za-z0-9_]+\}/g) || []).sort().join(' ');
const brackets = s => (s.match(/\[[^\]]*\]/g) || []).join(' | ');
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function bannedIn(code, text) {
  const words = BANNED[code] || [];
  const f = fold(text), hits = [];
  for (const w of words) {
    const fw = fold(w);
    const re = SCRIPT_NO_EDGES.has(code) ? new RegExp(escRe(fw), 'u') : new RegExp(`(^|[^\\p{L}])${escRe(fw)}($|[^\\p{L}])`, 'u');
    if (re.test(f)) hits.push(w);
  }
  // English "free" left untranslated in any language is also a fail
  if (!['en', 'jam'].includes(code) && /(^|[^\p{L}])free($|[^\p{L}])/u.test(f)) hits.push('free');
  return hits;
}

function loadModule(file) {
  const src = fs.readFileSync(file, 'utf8');
  const m = src.match(/export\s+default\s+(\{[\s\S]*\})\s*;?\s*$/);
  if (!m) throw new Error(`${file}: no "export default {…}"`);
  return JSON.parse(m[1]);
}

function check(code, dict, { quiet = false } = {}) {
  const src = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const srcSet = new Set(src);
  const problems = [], notes = [];
  const missing = src.filter(k => !(k in dict) || typeof dict[k] !== 'string');
  const empty = src.filter(k => typeof dict[k] === 'string' && !dict[k].trim());
  const extra = Object.keys(dict).filter(k => !srcSet.has(k));
  let same = 0;
  for (const k of src) {
    const v = dict[k]; if (typeof v !== 'string' || !v.trim()) continue;
    if (v === k) same++;
    if (placeholders(k) !== placeholders(v)) problems.push(`placeholders differ: ${JSON.stringify(k)} → ${JSON.stringify(v)}`);
    if (k.startsWith('[') && brackets(k) !== brackets(v)) problems.push(`[bracketed] text must stay as in English: ${JSON.stringify(k)} → ${JSON.stringify(v)}`);
    const b = bannedIn(code, v); if (b.length) problems.push(`banned word (${b.join(', ')}): ${JSON.stringify(k)} → ${JSON.stringify(v)}`);
    for (const w of BRANDS) {
      const re = new RegExp(`(^|[^A-Za-z])${escRe(w)}($|[^A-Za-z])`);
      if (re.test(k) && !v.includes(w)) problems.push(`keep "${w}" as written: ${JSON.stringify(k)} → ${JSON.stringify(v)}`);
    }
  }
  const reg = REGISTER[code];
  if (reg) {
    const vals = src.map(k => dict[k]).filter(v => typeof v === 'string');
    const inf = vals.filter(v => reg.informal.test(v)).length, frm = vals.filter(v => reg.formal.test(v)).length;
    notes.push(`"you": ${inf} values say ${reg.say[0]}, ${frm} say ${reg.say[1]} (customer messages${code === 'de' ? ' and "they/it"' : ''} only)`);
    if (frm * 10 > inf) problems.push(`too many values speak to the owner formally (${frm} ${reg.say[1]} against ${inf} ${reg.say[0]}): the app says ${reg.say[0]}; keep ${reg.say[1]} for messages to customers`);
  }
  if (missing.length) problems.unshift(`${missing.length} missing, e.g. ${missing.slice(0, 8).map(s => JSON.stringify(s)).join(', ')}`);
  if (empty.length) problems.unshift(`${empty.length} empty, e.g. ${empty.slice(0, 5).map(s => JSON.stringify(s)).join(', ')}`);
  if (extra.length) notes.push(`${extra.length} keys not in the source list were dropped, e.g. ${extra.slice(0, 5).map(s => JSON.stringify(s)).join(', ')}`);
  notes.push(`${same} of ${src.length} are the same as English`);
  if (!quiet) {
    console.log(`[${code}] ${problems.length ? 'FAIL' : 'OK'} · ${src.length - missing.length}/${src.length} translated`);
    for (const p of problems.slice(0, 60)) console.log('  ✗ ' + p);
    if (problems.length > 60) console.log(`  … and ${problems.length - 60} more`);
    for (const n of notes) console.log('  · ' + n);
  }
  return { ok: !problems.length, problems, missing, extra };
}

function write(code, dict) {
  const src = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const ordered = {};
  for (const k of src) if (typeof dict[k] === 'string') ordered[k] = dict[k];
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const info = `// Meet Conroy · ${code} dictionary (CHANGES 0.3). English source → translation, from content/strings.en.json.\n`
    + `// Built by tools/build_dict.js. Edit a value here to change the wording; keep {0} {name} placeholders as they are.\n`;
  fs.writeFileSync(path.join(OUT_DIR, `${code}.js`), info + 'export default ' + JSON.stringify(ordered, null, 1) + ';\n');
}

const [a, b] = process.argv.slice(2);
if (a === '--all') {
  let bad = 0;
  for (const code of CODES) {
    const f = path.join(OUT_DIR, `${code}.js`);
    if (!fs.existsSync(f)) { console.log(`[${code}] FAIL · no js/i18n/${code}.js`); bad++; continue; }
    if (!check(code, loadModule(f)).ok) bad++;
  }
  process.exit(bad ? 1 : 0);
} else if (a && b === '--check') {
  const r = check(a, loadModule(path.join(OUT_DIR, `${a}.js`)));
  process.exit(r.ok ? 0 : 1);
} else if (a && b) {
  const dir = path.resolve(b);
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  if (!files.length) { console.error(`no .json parts in ${dir}`); process.exit(2); }
  const dict = {};
  for (const f of files) {
    let part; try { part = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); }
    catch (e) { console.error(`${f}: not valid JSON (${e.message})`); process.exit(2); }
    Object.assign(dict, part);
  }
  write(a, dict);
  const r = check(a, dict);
  console.log(`wrote js/i18n/${a}.js from ${files.length} part(s)`);
  process.exit(r.ok ? 0 : 1);
} else {
  console.log('usage: node tools/build_dict.js <code> <partsDir> | <code> --check | --all --check');
  process.exit(2);
}
