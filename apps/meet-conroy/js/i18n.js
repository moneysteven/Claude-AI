// Meet Conroy · languages (CHANGES 0.3). Twenty languages, picked on Welcome step 1 and in Account › Appearance.
//
//   import { LANGS, getLang, setLang, t, openLanguageSheet } from './i18n.js';
//   getLang()                 → 'en' (saved as 'mc-lang'; the <head> script sets <html lang dir> before first paint)
//   await setLang('es')       → loads js/i18n/es.js, translates the page, fires 'mc:lang' { lang, dir, previous }
//   t('Save to this device')  → the translation for code that builds strings (toasts, aria text, document.title)
//   openLanguageSheet()       → the searchable sheet of the 20 languages (native names); resolves to the code picked or null
//
// The DOM translator: while a language other than English is on, a MutationObserver over document.body translates
// every text node and the aria-label / placeholder / title / alt attributes by EXACT match against the dictionary
// (English source → translation). Matching trims and collapses whitespace, and numbers, money, times, dates and hex
// colours become {0} {1} … on both sides ("J$4,500 owed" ↔ key "{0} owed"). The originals are kept (WeakMap), so
// switching back to English restores them. Skipped: anything inside [translate="no"] (brand names, the wordmark,
// what the person typed, file names), <script> <style> <code> <pre> <kbd> <samp> <textarea>, contenteditable, and
// form fields' typed values (never touched). A text field marked translate="no" (or a <textarea>) keeps what the person
// types as written, but its own placeholder / aria-label / title are UI text and are translated.
// Dictionaries: js/i18n/<code>.js → `export default { "English source": "translation", … }`, made from the real UI
// text that tools/extract_strings.js collects (content/strings.en.json). Add the code to AVAILABLE when its file exists.
import { openSheet, toast, announce, esc } from './ui.js';
import { icon } from './icons.js';

/** Codes that have a dictionary file in js/i18n/ (the translation step adds them here). */
const AVAILABLE = new Set(['es', 'jam', 'fr']);

/** The twenty languages: code, native name (shown), English name (searchable), BCP 47 tag for <html lang>, direction. */
export const LANGS = [
  { code: 'en', name: 'English', english: 'English', tag: 'en', dir: 'ltr' },
  { code: 'jam', name: 'Patwa (Jamaican)', english: 'Jamaican Patwa', tag: 'jam', dir: 'ltr' },
  { code: 'es', name: 'Español', english: 'Spanish', tag: 'es', dir: 'ltr' },
  { code: 'fr', name: 'Français', english: 'French', tag: 'fr', dir: 'ltr' },
  { code: 'ht', name: 'Kreyòl ayisyen', english: 'Haitian Creole', tag: 'ht', dir: 'ltr' },
  { code: 'pt', name: 'Português', english: 'Portuguese', tag: 'pt', dir: 'ltr' },
  { code: 'nl', name: 'Nederlands', english: 'Dutch', tag: 'nl', dir: 'ltr' },
  { code: 'de', name: 'Deutsch', english: 'German', tag: 'de', dir: 'ltr' },
  { code: 'it', name: 'Italiano', english: 'Italian', tag: 'it', dir: 'ltr' },
  { code: 'tr', name: 'Türkçe', english: 'Turkish', tag: 'tr', dir: 'ltr' },
  { code: 'zh', name: '中文（简体）', english: 'Chinese (Simplified)', tag: 'zh-Hans', dir: 'ltr' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi', tag: 'hi', dir: 'ltr' },
  { code: 'ar', name: 'العربية', english: 'Arabic', tag: 'ar', dir: 'rtl' },
  { code: 'ja', name: '日本語', english: 'Japanese', tag: 'ja', dir: 'ltr' },
  { code: 'ko', name: '한국어', english: 'Korean', tag: 'ko', dir: 'ltr' },
  { code: 'ru', name: 'Русский', english: 'Russian', tag: 'ru', dir: 'ltr' },
  { code: 'fil', name: 'Filipino', english: 'Filipino', tag: 'fil', dir: 'ltr' },
  { code: 'sw', name: 'Kiswahili', english: 'Swahili', tag: 'sw', dir: 'ltr' },
  { code: 'yo', name: 'Yorùbá', english: 'Yoruba', tag: 'yo', dir: 'ltr' },
  { code: 'vi', name: 'Tiếng Việt', english: 'Vietnamese', tag: 'vi', dir: 'ltr' },
];
const BY_CODE = new Map(LANGS.map(l => [l.code, l]));
export const langInfo = (code = getLang()) => BY_CODE.get(code) || BY_CODE.get('en');

/* ------------------------------------------------------------------ normalising (shared by the runtime and tools/extract_strings.js) */
// hex colours · money (J$4,500 · US$9 · $12.50 · €5) · plain numbers, times, dates, percentages (8% · 10:00 · 2026-12-03 · 1,234.5)
const TOKEN = /#[0-9a-fA-F]{6}\b|(?:[A-Z]{1,3}\$|[$€£¥])?\d(?:[\d,.:/-]*\d)?%?/g;
const LETTER = /\p{L}/u;
/**
 * normalize('  Saved 3 of 12  ') → { key: 'Saved {0} of {1}', args: ['3', '12'], lead: '  ', trail: '  ' }
 * key is '' when there is nothing to translate (no letters once numbers are taken out).
 */
export function normalize(str) {
  const s = String(str ?? '');
  const lead = s.match(/^\s*/)[0], trail = s.slice(lead.length).match(/\s*$/)[0];
  const args = [];
  const key = s.replace(/\s+/g, ' ').trim().replace(TOKEN, m => `{${args.push(m) - 1}}`);
  return { key: LETTER.test(key.replace(/\{\d+\}/g, '')) ? key : '', args, lead, trail };
}
const fill = (tpl, args) => tpl.replace(/\{(\d+)\}/g, (m, i) => (args[+i] != null ? args[+i] : m));

/* ------------------------------------------------------------------ state */
const KEY = 'mc-lang';
let lang = readLang();
let dict = null;                     // the active dictionary (null for English or while loading)
const loaded = new Map();            // code → dictionary
const registered = new Map();        // code → dictionary given at runtime (tests, previews)
let observer = null;
let readyP = Promise.resolve();

function readLang() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return BY_CODE.has(v) ? v : 'en'; } catch (e) { return 'en'; }
}
/** The language code in use ('en' by default). */
export const getLang = () => lang;
/** 'ltr' | 'rtl' for the language in use. */
export const dir = () => langInfo(lang).dir;
export const isRTL = () => dir() === 'rtl';
/** True when this language has a dictionary (shipped or registered). English always does. */
export const hasDictionary = code => code === 'en' || AVAILABLE.has(code) || registered.has(code);
/** Give a dictionary at runtime (tests, a preview of new translations). Re-translates the page if it is the active language. */
export function registerDictionary(code, d) {
  registered.set(code, d || {}); loaded.delete(code);
  if (code === lang && code !== 'en') { dict = registered.get(code); retranslate(); }
}

async function loadDict(code) {
  if (code === 'en') return null;
  if (registered.has(code)) return registered.get(code);
  if (loaded.has(code)) return loaded.get(code);
  if (!AVAILABLE.has(code)) { loaded.set(code, {}); return loaded.get(code); }
  try { const m = await import(`./i18n/${code}.js`); loaded.set(code, m.default || {}); }
  catch (e) { console.warn(`[i18n] no dictionary for ${code}`, e); loaded.set(code, {}); }
  return loaded.get(code);
}

/** Resolves once the saved language's dictionary is in (the router waits for it before the first screen). */
export const ready = () => readyP;

/**
 * Translate one string (for code that builds text). Unknown strings come back unchanged.
 *   t('Save to this device')
 *   t('Packing 2 of 3…')                                   numbers are placeholders: key "Packing {0} of {1}…"
 *   t('Switched to {name}', { name: biz.name })            named values for names and other words (never translated)
 * tools/extract_strings.js also collects every literal t('…') in js/ for the dictionaries.
 */
export function t(str, named) {
  let out = String(str ?? '');
  if (lang !== 'en' && dict) {
    const n = normalize(out);
    const tr = n.key && dict[n.key];
    if (tr) out = n.lead + fill(tr, n.args) + n.trail;
  }
  if (named) out = out.replace(/\{([a-zA-Z_]\w*)\}/g, (m, k) => (named[k] != null ? String(named[k]) : m));
  return out;
}

function applyHtml() {
  const info = langInfo(lang), r = document.documentElement;
  r.lang = info.tag; r.dir = info.dir;
}

/**
 * Switch language. Persists 'mc-lang', sets <html lang dir>, loads the dictionary, translates the page (or restores
 * English), and fires 'mc:lang' on document with { lang, dir, previous }.
 */
export async function setLang(code) {
  if (!BY_CODE.has(code)) code = 'en';
  const previous = lang;
  lang = code;
  try { localStorage.setItem(KEY, JSON.stringify(code)); } catch (e) {}
  applyHtml();
  readyP = loadDict(code).then(d => { if (lang === code) { dict = d; retranslate(); } });
  await readyP;
  document.dispatchEvent(new CustomEvent('mc:lang', { detail: { lang: code, dir: langInfo(code).dir, previous } }));
  return code;
}

/* ------------------------------------------------------------------ the DOM translator */
const ATTRS = ['aria-label', 'placeholder', 'title', 'alt'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'KBD', 'SAMP', 'TEXTAREA', 'NOSCRIPT', 'TEMPLATE']);
const textRec = new WeakMap();       // Text → { src, out }
const attrRec = new WeakMap();       // Element → { [attr]: { src, out } }

const skipEl = el => SKIP.has(el.tagName) || el.isContentEditable || el.getAttribute('translate') === 'no';
function skipped(node) {
  for (let el = node && (node.nodeType === 1 ? node : node.parentElement); el; el = el.parentElement) {
    if (el === document.body) return false;
    if (skipEl(el)) return true;
  }
  return false;
}
/** A text field skipped only for itself (translate="no" on the field, or a <textarea>): its placeholder, aria-label and
 *  title are still UI text. Its typed value is never touched (values are not among ATTRS). */
const FIELD = new Set(['INPUT', 'TEXTAREA']);
const ownField = el => el.nodeType === 1 && FIELD.has(el.tagName) && !el.isContentEditable && !skipped(el.parentElement);
function lookup(src) {
  if (!dict) return null;
  const n = normalize(src); if (!n.key) return null;
  const tr = dict[n.key];
  return tr == null || tr === '' ? null : n.lead + fill(tr, n.args) + n.trail;
}
function doText(node) {
  const rec = textRec.get(node), cur = node.nodeValue;
  const mine = rec && cur === rec.out;
  const src = mine ? rec.src : cur;
  const out = lang === 'en' ? null : lookup(src);
  if (out == null) { if (mine) node.nodeValue = src; textRec.delete(node); return; }
  if (out !== cur) node.nodeValue = out;
  textRec.set(node, { src, out });
}
function doAttr(el, name) {
  if (!el.hasAttribute(name)) return;
  let recs = attrRec.get(el);
  const rec = recs && recs[name], cur = el.getAttribute(name);
  const mine = rec && cur === rec.out;
  const src = mine ? rec.src : cur;
  const out = lang === 'en' ? null : lookup(src);
  if (out == null) { if (mine) el.setAttribute(name, src); if (recs) delete recs[name]; return; }
  if (out !== cur) el.setAttribute(name, out);
  if (!recs) attrRec.set(el, recs = {});
  recs[name] = { src, out };
}
const fieldAttrs = el => { for (const a of ATTRS) if (el.hasAttribute(a)) doAttr(el, a); };
function walk(root) {
  if (root.nodeType === 3) { if (!skipped(root)) doText(root); return; }
  if (root.nodeType !== 1) return;
  if (skipped(root)) { if (ownField(root)) fieldAttrs(root); return; }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: n => {
      if (n.nodeType !== 1 || !skipEl(n)) return NodeFilter.FILTER_ACCEPT;
      if (FIELD.has(n.tagName) && !n.isContentEditable) fieldAttrs(n);      // its ancestors were all accepted
      return NodeFilter.FILTER_REJECT;
    },
  });
  for (let n = w.currentNode; n; n = w.nextNode()) {
    if (n.nodeType === 3) doText(n);
    else for (const a of ATTRS) if (n.hasAttribute(a)) doAttr(n, a);
  }
}
function onMutations(list) {
  for (const m of list) {
    if (m.type === 'childList') m.addedNodes.forEach(n => { if (n.isConnected) walk(n); });
    else if (m.type === 'characterData') {
      const rec = textRec.get(m.target);
      if (rec && m.target.nodeValue === rec.out) continue;          // our own write
      if (!skipped(m.target)) doText(m.target);
    } else if (m.type === 'attributes') {
      const rec = attrRec.get(m.target)?.[m.attributeName];
      if (rec && m.target.getAttribute(m.attributeName) === rec.out) continue;
      if (!skipped(m.target) || ownField(m.target)) doAttr(m.target, m.attributeName);
    }
  }
}
function retranslate() {
  if (typeof document === 'undefined' || !document.body) return;
  observer?.disconnect();
  walk(document.body);                 // translates, or (English / no dictionary) restores the originals
  if (lang !== 'en' && dict && Object.keys(dict).length) {
    observer = observer || new MutationObserver(onMutations);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.title) document.title = titleFor(document.title);
}
const titleSrc = new Map();
function titleFor(cur) {
  const src = titleSrc.get(cur) || cur;
  const parts = src.split(' · ');
  const out = parts.map((p, i) => (i === parts.length - 1 && p === 'Meet Conroy' ? p : t(p))).join(' · ');
  titleSrc.set(out, src);
  return out;
}
/** Set document.title through the dictionary ("Home · Meet Conroy"). The router uses it. */
export function setTitle(title) { document.title = titleFor(title); }

/**
 * Every translatable string under `root`, normalised exactly like the runtime: text nodes + aria-label / placeholder /
 * title / alt, skipping the same subtrees. tools/extract_strings.js calls this in every screen state.
 */
export function collectStrings(root = document.body) {
  const out = new Set();
  const add = s => { const n = normalize(s); if (n.key) out.add(n.key); };
  const attrs = n => { for (const a of ATTRS) if (n.hasAttribute(a)) {
    const rec = attrRec.get(n)?.[a]; add(rec && n.getAttribute(a) === rec.out ? rec.src : n.getAttribute(a));
  } };
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: n => {
      if (n.nodeType !== 1 || !skipEl(n)) return NodeFilter.FILTER_ACCEPT;
      if (FIELD.has(n.tagName) && !n.isContentEditable) attrs(n);         // a field's own placeholder / label (see ownField)
      return NodeFilter.FILTER_REJECT;
    },
  });
  for (let n = w.currentNode; n; n = w.nextNode()) {
    if (n.nodeType === 3) {
      const rec = textRec.get(n); add(rec && n.nodeValue === rec.out ? rec.src : n.nodeValue);
    } else attrs(n);
  }
  return [...out];
}

/** Boot: apply <html lang dir> and start translating the saved language (app.js calls this once). */
export function initI18n() {
  applyHtml();
  if (lang === 'en') return readyP;
  readyP = loadDict(lang).then(d => { dict = d; retranslate(); });
  return readyP;
}

/* ------------------------------------------------------------------ the language sheet */
/**
 * openLanguageSheet({ eyebrow }) → Promise<code|null>. A searchable list of the 20 languages in their own names
 * (English name underneath, also searchable), the current one marked. Picking one switches at once and closes.
 */
export function openLanguageSheet({ eyebrow = 'Make it yours' } = {}) {
  const cur = getLang();
  const body = document.createElement('div');
  body.className = 'langs';
  body.innerHTML = `
    <div class="field"><label class="label sr-only" for="langs-q">Search languages</label>
      <div class="input-wrap">${icon('search')}<input class="input input--pill" id="langs-q" type="search" placeholder="Search languages" autocomplete="off" spellcheck="false"></div></div>
    <ul class="langs__list" role="list">${LANGS.map(l => `
      <li><button type="button" class="langs__row" data-lang="${l.code}" aria-pressed="${l.code === cur}">
        <span class="langs__text"><span class="langs__name" translate="no" lang="${l.tag}" dir="${l.dir}">${esc(l.name)}</span><span class="langs__en">${esc(l.english)}${l.dir === 'rtl' ? ' · right to left' : ''}</span></span>
        <span class="langs__check" aria-hidden="true">${icon('check', { stroke: 2.6 })}</span>
      </button></li>`).join('')}</ul>
    <p class="langs__empty muted" hidden>No language matches that. Try its English name.</p>
    <p class="small muted">Conroy answers in the language you pick.</p>`;
  let picked = null;
  const s = openSheet({ title: 'Language', eyebrow, body, size: 'md', className: 'langs-sheet', initialFocus: `.langs__row[aria-pressed="true"]` });
  const q = body.querySelector('#langs-q'), rows = [...body.querySelectorAll('.langs__row')], empty = body.querySelector('.langs__empty');
  const hay = new Map(rows.map(r => { const l = BY_CODE.get(r.dataset.lang); return [r, `${l.name} ${l.english} ${l.code}`.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')]; }));
  q.addEventListener('input', () => {
    const v = q.value.trim().toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
    let n = 0;
    rows.forEach(r => { const on = !v || hay.get(r).includes(v); r.parentElement.hidden = !on; if (on) n++; });
    empty.hidden = n > 0;
    announce(n === 1 ? '1 language' : `${n} languages`);
  });
  rows.forEach(r => r.addEventListener('click', async () => {
    picked = r.dataset.lang;
    rows.forEach(x => x.setAttribute('aria-pressed', x === r));
    const info = BY_CODE.get(picked);
    await setLang(picked);
    s.close('picked');
    if (picked !== 'en' && !hasDictionary(picked)) toast(`The app's words in ${info.english} are not in this preview yet. Conroy answers in ${info.english}.`, { icon: 'globe', duration: 5200 });
  }));
  return s.closed.then(() => picked);
}
