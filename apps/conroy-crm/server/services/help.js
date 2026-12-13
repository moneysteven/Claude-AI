// The written guide (PHASE-1-BRIEF.md §1.7, §8 step 8; UI.md §16): help/guide.md, read once and served as sections,
// and a plain search over it that needs no assistant.
//   GET /api/help/guide          { sections: [{ id, title, blocks }] }
//   GET /api/help/search?q=      { items: [{ id, title, snippet }] }   (best first, at most 10)
//
// The guide is our own file, but the page still draws it as data: every block is plain text in parts
// ({ t: 'text' | 'bold' | 'link', v, to? }), never HTML. Blocks:
//   { type: 'p', parts }  { type: 'h3', id, text }  { type: 'steps', items: [parts] }  { type: 'list', items: [parts] }
//   { type: 'tip', parts }
// The format is described at the top of help/guide.md.
//
// Search: the words you type (accents and capitals ignored; "a", "how", "do" and the like dropped) must all appear in
// the same part of the guide (a section's opening or one of its small headings), each as the start of a word, so
// "pass" finds "password". A few everyday words find the guide's words: "login" finds "sign in", "color" finds
// "colour", "picture" finds "logo". Words in a title count more than words in the text.
import { readFileSync } from 'node:fs';

const GUIDE_FILE = new URL('../../help/guide.md', import.meta.url);
const MAX_RESULTS = 10;
const SNIPPET = 200;

// ---- Reading the guide -------------------------------------------------------------------------------------------

export function slug(text) {
  return plain(text).trim().replace(/\s+/g, '-').slice(0, 80) || 'part';
}

// **bold** and [words](#id); everything else is text.
export function inline(text) {
  const parts = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(#([a-z0-9-]+)\)/g;
  let at = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > at) parts.push({ t: 'text', v: text.slice(at, m.index) });
    if (m[1] !== undefined) parts.push({ t: 'bold', v: m[1] });
    else parts.push({ t: 'link', v: m[2], to: m[3] });
    at = re.lastIndex;
  }
  if (at < text.length) parts.push({ t: 'text', v: text.slice(at) });
  return parts;
}

export function parseGuide(source) {
  const lines = source.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const sections = [];
  const used = new Set();
  const unique = (id) => {
    let out = id;
    for (let n = 2; used.has(out); n += 1) out = `${id}-${n}`;
    used.add(out);
    return out;
  };
  let section = null;
  let open = null; // the block lines are being added to: { kind, block, last }

  const close = () => { open = null; };
  const add = (block) => { section.blocks.push(block); return block; };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    let m;
    if (/^# /.test(line)) { close(); continue; }
    if ((m = /^## (.+?)(?:\s+\{#([a-z0-9-]+)\})?$/.exec(line))) {
      close();
      section = { id: unique(m[2] || slug(m[1])), title: m[1].trim(), blocks: [] };
      sections.push(section);
      continue;
    }
    if (!section) continue;
    if (!line.trim()) { close(); continue; }
    if ((m = /^### (.+)$/.exec(line))) {
      close();
      add({ type: 'h3', id: unique(slug(m[1])), text: m[1].trim() });
      continue;
    }
    if ((m = /^\d+\.\s+(.+)$/.exec(line))) {
      if (open?.kind !== 'steps') open = { kind: 'steps', block: add({ type: 'steps', items: [] }) };
      open.block.items.push(m[1]);
      continue;
    }
    if ((m = /^-\s+(.+)$/.exec(line))) {
      if (open?.kind !== 'list') open = { kind: 'list', block: add({ type: 'list', items: [] }) };
      open.block.items.push(m[1]);
      continue;
    }
    if ((m = /^>\s?(.*)$/.exec(line))) {
      if (open?.kind !== 'tip') open = { kind: 'tip', block: add({ type: 'tip', text: '' }) };
      open.block.text = `${open.block.text} ${m[1]}`.trim();
      continue;
    }
    // A plain line: carries on the item, tip or paragraph above it, or starts a paragraph.
    if (open?.kind === 'steps' || open?.kind === 'list') {
      const items = open.block.items;
      items[items.length - 1] = `${items[items.length - 1]} ${line.trim()}`;
    } else if (open?.kind === 'tip' || open?.kind === 'p') {
      open.block.text = `${open.block.text} ${line.trim()}`;
    } else {
      open = { kind: 'p', block: add({ type: 'p', text: line.trim() }) };
    }
  }

  for (const s of sections) {
    s.blocks = s.blocks.map((b) => {
      if (b.type === 'steps' || b.type === 'list') return { type: b.type, items: b.items.map(inline) };
      if (b.type === 'p' || b.type === 'tip') return { type: b.type, parts: inline(b.text) };
      return b;
    });
  }
  return sections;
}

// ---- Search ------------------------------------------------------------------------------------------------------

export function plain(text) {
  return String(text).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
}

const STOP = new Set(['a', 'an', 'the', 'to', 'i', 'my', 'me', 'how', 'do', 'does', 'can', 'is', 'are', 'of', 'in',
  'on', 'for', 'what', 'where', 'when', 'it', 'you', 'and', 'or', 'with', 'from', 'get', 'please', 'want', 'need',
  'should', 'would', 'could', 'be', 'am', 'at', 'by', 'up']);

// Everyday words → the guide's words. Each one finds any of the words listed (as the start of a word).
const ALSO = {
  login: ['sign'], logon: ['sign'], log: ['sign'], logout: ['sign'], logoff: ['sign'], signin: ['sign'],
  signout: ['sign'], signup: ['sign', 'creating'], register: ['sign', 'creating'], join: ['sign', 'creating'],
  color: ['colour'], colors: ['colour'], colour: ['colour', 'color'], brand: ['logo', 'colour', 'name'],
  branding: ['logo', 'colour', 'name'], picture: ['logo', 'picture'], image: ['logo', 'picture'],
  photo: ['logo', 'picture'], pic: ['logo', 'picture'], icon: ['logo'],
  pwd: ['password'], passcode: ['password', 'code'], pin: ['password', 'code'],
  mail: ['email'], 'e-mail': ['email'], address: ['email'],
  staff: ['staff', 'share'], team: ['staff', 'share'], employee: ['staff', 'share'], employees: ['staff', 'share'],
  url: ['link'], web: ['link'], website: ['link'],
  delete: ['remove'], erase: ['remove'], phone: ['phone', 'device'], mobile: ['phone', 'device'],
  computer: ['computer', 'device'], laptop: ['computer', 'device'], devices: ['device'],
  lost: ['lost', 'forgot'], forget: ['forgot'], forgotten: ['forgot'], reset: ['forgot', 'new'],
  money: ['currency'], timezone: ['time'], business: ['business'], company: ['business'], shop: ['business'],
  switch: ['switching', 'another'], second: ['another'], other: ['another', 'other'], new: ['new'],
  security: ['safe', 'code'], secure: ['safe', 'code'], verification: ['code'], otp: ['code'],
  kicked: ['signed'], logged: ['signed'],
};

function queryWords(q) {
  const all = plain(q).split(' ').filter(Boolean);
  const kept = all.filter((w) => !STOP.has(w));
  return (kept.length ? kept : all).slice(0, 12);
}

const partsText = (parts) => parts.map((p) => p.v).join('');

function blockText(b) {
  if (b.type === 'steps' || b.type === 'list') return b.items.map(partsText).join(' ');
  if (b.type === 'p' || b.type === 'tip') return partsText(b.parts);
  return '';
}

// One searchable part per section opening and per small heading.
export function searchUnits(sections) {
  const units = [];
  for (const s of sections) {
    let unit = { id: s.id, title: s.title, heading: '', sentences: [] };
    units.push(unit);
    for (const b of s.blocks) {
      if (b.type === 'h3') {
        unit = { id: b.id, title: `${s.title} › ${b.text}`, heading: b.text, sentences: [] };
        units.push(unit);
        continue;
      }
      if (b.type === 'steps' || b.type === 'list') unit.sentences.push(...b.items.map(partsText));
      else unit.sentences.push(...blockText(b).split(/(?<=[.!?])\s+/));
    }
  }
  for (const u of units) {
    u.sectionWords = plain(u.title.split(' › ')[0]).split(' ').filter(Boolean);
    u.headingWords = plain(u.heading || u.title).split(' ').filter(Boolean); // a section's opening: its own title
    u.bodyWords = plain(u.sentences.join(' ')).split(' ').filter(Boolean);
  }
  return units.filter((u) => u.sentences.length || u.heading);
}

const starts = (words, forms) => words.some((w) => forms.some((f) => w.startsWith(f)));

function snippetOf(unit, formsList) {
  const hit = unit.sentences.find((sen) => {
    const ws = plain(sen).split(' ').filter(Boolean);
    return formsList.some((forms) => starts(ws, forms));
  }) || unit.sentences[0] || '';
  const text = hit.replace(/\s+/g, ' ').trim();
  return text.length <= SNIPPET ? text : `${text.slice(0, SNIPPET - 1).replace(/\s+\S*$/, '')}…`;
}

// How well these forms of one word match a part: in its heading 3, in its section's title 2, in its text 1 (more for
// each mention, up to four), and a little more for the very word rather than only its start.
function weigh(u, forms) {
  let best = 0;
  if (starts(u.headingWords, forms)) best = 3;
  else if (starts(u.sectionWords, forms)) best = 2;
  const inBody = u.bodyWords.filter((w) => forms.some((f) => w.startsWith(f))).length;
  if (inBody) best = Math.max(best, 1) + Math.min(inBody, 4) * 0.25;
  if (best && [...u.headingWords, ...u.bodyWords].some((w) => forms.includes(w))) best += 0.5;
  return best;
}

export function search(units, q) {
  const words = queryWords(q || '');
  if (!words.length) return [];
  const formsList = words.map((w) => [w, ...(ALSO[w] || [])]);
  const found = [];
  for (const u of units) {
    let score = 0;
    let all = true;
    for (const forms of formsList) {
      // The word typed counts fully; a word it stands for ("login" for "sign") a little less.
      const best = Math.max(weigh(u, [forms[0]]), forms.length > 1 ? 0.8 * weigh(u, forms.slice(1)) : 0);
      if (!best) { all = false; break; }
      score += best;
    }
    if (all) found.push({ u, score });
  }
  found.sort((a, b) => b.score - a.score);
  return found.slice(0, MAX_RESULTS).map(({ u }) => ({ id: u.id, title: u.title, snippet: snippetOf(u, formsList) }));
}

// ---- Routes ------------------------------------------------------------------------------------------------------

let loaded = null;
export function loadGuide(file = GUIDE_FILE) {
  if (!loaded || file !== GUIDE_FILE) {
    const sections = parseGuide(readFileSync(file, 'utf8'));
    const out = { sections, units: searchUnits(sections) };
    if (file !== GUIDE_FILE) return out;
    loaded = out;
  }
  return loaded;
}

// GET /api/help/guide
export function guide() {
  return { sections: loadGuide().sections };
}

// GET /api/help/search?q=
export function searchGuide(rq) {
  return { items: search(loadGuide().units, rq.query?.q || '') };
}
