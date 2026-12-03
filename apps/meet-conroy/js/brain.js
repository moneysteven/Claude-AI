// Meet Conroy · Conroy's Brain: what Conroy remembers about each business, so it never forgets what the owner told it
// (CHANGES section 10). Conroy fills it in by itself from chats, onboarding and notes; the owner can read, edit, pin,
// forget and download it in Smart Notes › Conroy's Brain. Stored on this device only (localStorage 'mc-brain').
//
//   import * as brain from '../brain.js';
//   brain.TOPICS                          → [{ id, title, hint, icon }] the titled sections, in display order
//   brain.isOn() / brain.setOn(false)     → "Let Conroy remember things" (on by default)
//   brain.list(businessId, { topic, q })  → memories, pinned first, then newest first
//   brain.byTopic(businessId)             → [{ topic, title, icon, items: [...] }] only topics that have memories
//   brain.count(businessId)               → number
//   brain.remember({ businessId, topic, title, text, source: { kind: 'chat'|'onboarding'|'note'|'manual', ref, label } })
//                                         → the record (near-duplicates update the existing one: record.merged = true)
//   brain.update(id, { title, text, topic, pinned })
//   const undo = brain.forget(id); … undo()
//   brain.forgetBusiness(businessId)      → removes every memory of that business (used by "Delete everything")
//   brain.contextFor(businessId)          → a short text block for AI system prompts ("What you remember: …")
//   await brain.learnFrom({ businessId, userText, conroyText, source })  → [saved records]   (AI, else a local reader)
//   brain.heuristicExtract(text)          → [{ topic, title, text }]  the local reader (no AI)
//   brain.exportMarkdown(businessId)      → Markdown of the whole Brain (for TXT / MD / PDF downloads)
//   document.addEventListener('mc:brain', e => e.detail)   // { type: 'add'|'merge'|'update'|'forget'|'restore'|'clear'|'toggle', id, businessId }
//
// Record: { id, businessId, topic, title, text, pinned, source: { kind, ref, label }, createdAt, updatedAt, sample? }
// The sample salon is seeded once with sample memories (sample: true) that match js/data.js.
import { ask } from './ai.js';

const KEY = 'mc-brain';
const MAX = 600;

export const TOPICS = [
  { id: 'about', title: 'About you and the business', hint: 'What you do, where, who you are', icon: 'store' },
  { id: 'goals', title: 'Goals and plans', hint: 'What you want to reach, and by when', icon: 'target' },
  { id: 'customers', title: 'Customers and clients', hint: 'People, what they like, how they pay', icon: 'users' },
  { id: 'offers', title: 'Products, services and prices', hint: 'What you sell and for how much', icon: 'bag' },
  { id: 'money', title: 'Money and numbers', hint: 'Targets, costs, what is owed', icon: 'money' },
  { id: 'suppliers', title: 'Suppliers and partners', hint: 'Who you buy from, deals, contacts', icon: 'link' },
  { id: 'dates', title: 'Dates and deadlines', hint: 'Hours, appointments, things due', icon: 'calendar' },
  { id: 'ideas', title: 'Ideas', hint: 'Things you want to try', icon: 'sparkle' },
  { id: 'decisions', title: 'Decisions', hint: 'What you decided, so it stays decided', icon: 'check-circle' },
  { id: 'preferences', title: 'How you like things', hint: 'Your style, tone and what to avoid', icon: 'heart' },
];
const TOPIC_IDS = new Set(TOPICS.map(t => t.id));
export const topicInfo = id => TOPICS.find(t => t.id === id) || TOPICS[0];

/* ------------------------------------------------------------------ storage */
let mem = null;
function read() {
  if (mem) return mem;
  let v = null;
  try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  mem = { on: !(v && v.on === false), seeded: !!(v && v.seeded), items: Array.isArray(v?.items) ? v.items.filter(r => r && r.id && r.businessId) : [] };
  return mem;
}
function write() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} }
function emit(detail) { if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('mc:brain', { detail })); }
const newId = () => 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clean = (s, n = 400) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const norm = s => clean(s).toLowerCase().replace(/[^\p{L}\p{N}$ ]+/gu, ' ').replace(/\s+/g, ' ').trim();

/* ------------------------------------------------------------------ on / off */
export const isOn = () => read().on;
export function setOn(on) { read().on = !!on; write(); emit({ type: 'toggle', on: !!on }); }

/* ------------------------------------------------------------------ read */
export function list(businessId, { topic, q } = {}) {
  seedSample();
  const query = norm(q || '');
  return read().items
    .filter(r => r.businessId === businessId && (!topic || r.topic === topic) && (!query || norm(r.title + ' ' + r.text).includes(query)))
    .sort((a, b) => (b.pinned - a.pinned) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
}
export const count = businessId => list(businessId).length;
export function byTopic(businessId) {
  const all = list(businessId);
  return TOPICS.map(t => ({ topic: t.id, title: t.title, icon: t.icon, hint: t.hint, items: all.filter(r => r.topic === t.id) })).filter(g => g.items.length);
}

/* ------------------------------------------------------------------ write */
function similar(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  const A = new Set(x.split(' ')), B = new Set(y.split(' '));
  let n = 0; A.forEach(w => { if (B.has(w)) n++; });
  return n / Math.max(A.size, B.size) >= 0.7;
}
export function remember({ businessId, topic, title, text, source = {}, pinned = false, sample } = {}) {
  const s = read();
  text = clean(text, 600); title = clean(title, 80);
  if (!businessId || !text) return null;
  topic = TOPIC_IDS.has(topic) ? topic : 'about';
  if (!title) title = text.split(/[.!?]/)[0].slice(0, 60);
  const now = new Date().toISOString();
  const src = { kind: source.kind || 'manual', ref: source.ref || null, label: clean(source.label, 80) || null };
  const dup = s.items.find(r => r.businessId === businessId && r.topic === topic && (similar(r.text, text) || norm(r.title) === norm(title) && similar(r.text, text)));
  if (dup) {
    if (text.length >= dup.text.length) dup.text = text;
    dup.updatedAt = now; dup.source = src;
    write(); emit({ type: 'merge', id: dup.id, businessId });
    return { ...dup, merged: true };
  }
  const rec = { id: newId(), businessId, topic, title, text, pinned: !!pinned, source: src, createdAt: now, updatedAt: now };
  if (sample) rec.sample = true;
  s.items.push(rec);
  if (s.items.length > MAX) {                       // keep pinned ones; drop the oldest unpinned
    const drop = s.items.filter(r => !r.pinned).sort((a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt)))[0];
    if (drop) s.items.splice(s.items.indexOf(drop), 1);
  }
  write(); emit({ type: 'add', id: rec.id, businessId });
  return { ...rec };
}
export function update(id, patch = {}) {
  const r = read().items.find(x => x.id === id); if (!r) return null;
  if ('title' in patch) r.title = clean(patch.title, 80) || r.title;
  if ('text' in patch) r.text = clean(patch.text, 600) || r.text;
  if ('topic' in patch && TOPIC_IDS.has(patch.topic)) r.topic = patch.topic;
  if ('pinned' in patch) r.pinned = !!patch.pinned;
  r.updatedAt = new Date().toISOString();
  write(); emit({ type: 'update', id, businessId: r.businessId });
  return { ...r };
}
export function forget(id) {
  const s = read(), i = s.items.findIndex(x => x.id === id);
  if (i < 0) return () => {};
  const [r] = s.items.splice(i, 1);
  write(); emit({ type: 'forget', id, businessId: r.businessId });
  let done = false;
  return () => { if (done) return; done = true; read().items.push(r); write(); emit({ type: 'restore', id, businessId: r.businessId }); };
}
export function forgetBusiness(businessId) {
  const s = read(), before = s.items.length;
  s.items = s.items.filter(r => r.businessId !== businessId);
  if (businessId === 'sample') s.seeded = true;     // do not re-seed after the owner cleared it
  if (s.items.length !== before) { write(); emit({ type: 'clear', businessId }); }
}

/* ------------------------------------------------------------------ for AI prompts */
export function contextFor(businessId, { max = 30 } = {}) {
  const items = list(businessId).slice(0, max);
  if (!items.length || !isOn()) return '';
  const lines = items.map(r => `- [${topicInfo(r.topic).title}] ${r.title}: ${r.text}`);
  return `WHAT YOU REMEMBER ABOUT THIS OWNER AND BUSINESS (from earlier conversations; use it naturally, never recite it, and say so if something seems out of date):\n${lines.join('\n')}`;
}

/* ------------------------------------------------------------------ learning */
export const EXTRACT_PROMPT = `You are the memory of Conroy, an AI business partner. Read the latest exchange between the owner and Conroy and pull out ONLY facts worth remembering for later conversations: goals and plans, customers and what they like, products/services and prices, money and numbers, suppliers and partners, dates, hours and deadlines, ideas, decisions, and how the owner likes things done. Skip small talk, questions with no answer, and anything Conroy only suggested that the owner did not agree to. Keep each fact short, specific and in the owner's own terms (keep names, prices, currencies and numbers exactly). Never invent anything.
Answer with JSON only: {"memories":[{"topic":"about|goals|customers|offers|money|suppliers|dates|ideas|decisions|preferences","title":"2 to 6 words","text":"one sentence"}]} — an empty list when there is nothing worth keeping.`;

const RX = [
  { topic: 'offers', re: /\b(?:J\$|US\$|\$|JMD|USD)\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*\s?(?:dollars|bucks)\b/i, title: 'Price mentioned' },
  { topic: 'goals', re: /\b(?:i|we)\s+(?:want|plan|hope|need|am going|'m going|wanna|a go|ago)\s+to\b|\bmy goal\b|\btarget\b/i, title: 'A goal' },
  { topic: 'suppliers', re: /\b(?:supplier|distributor|wholesale|vendor|bulk)\b/i, title: 'Supplier note' },
  { topic: 'dates', re: /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week|deadline|due|by the|\d{1,2}(?::\d{2})?\s?(?:am|pm))\b/i, title: 'Date or time' },
  { topic: 'customers', re: /\b(?:customer|client|regular|she likes|he likes|they like)\b/i, title: 'About a customer' },
  { topic: 'decisions', re: /\b(?:i decided|we decided|i'll|i will|let's go with|mi a go|mi decide)\b/i, title: 'A decision' },
  { topic: 'preferences', re: /\b(?:i prefer|i like|i don't like|i do not like|i hate|never use|always use|mi like|mi nuh like)\b/i, title: 'How you like it' },
  { topic: 'ideas', re: /\b(?:idea|maybe we|what if|try)\b/i, title: 'An idea' },
];
/** A short title from a sentence: "I want to open a second shop by June." → "Open a second shop by June" */
function titleFrom(s) {
  const w = String(s).replace(/[.!?]+$/, '')
    .replace(/^(?:so|and|but|well|ok|okay)\b[,\s]*/i, '')
    .replace(/^(?:i|we|mi|wi|my|our|me)\s+(?:really\s+)?(?:want to|wanna|plan to|need to|hope to|am going to|'m going to|a go|decided to|will|'ll|prefer|like|love|have to|haffi)?\s*/i, '')
    .split(/\s+/).filter(Boolean);
  if (!w.length) return '';
  let t = w.slice(0, 6).join(' ').replace(/\s+(?:a|an|the|to|of|for|fi|by|in|on|at|and|with|is|are)$/i, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
/** The local reader: no AI. Picks sentences that look worth remembering. */
export function heuristicExtract(text) {
  const out = [];
  const sentences = String(text || '').split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => s.length >= 12 && s.length <= 300);
  for (const s of sentences) {
    if (/\?\s*$/.test(s) && !/\b(?:J\$|US\$|\$)\d/.test(s)) continue;      // plain questions are not facts
    const hit = RX.find(r => r.re.test(s));
    if (hit) { const text = s.replace(/^(?:conroy[,:]?\s*)/i, ''); out.push({ topic: hit.topic, title: titleFrom(text) || hit.title, text }); }
    if (out.length >= 3) break;
  }
  return out;
}
/**
 * Learn from one exchange. Uses AI when it is available (the extractor above), else the local reader on the owner's
 * words only. → the saved records (each with .merged when it updated an existing memory). [] when the Brain is off.
 */
export async function learnFrom({ businessId, userText = '', conroyText = '', source = { kind: 'chat' }, signal } = {}) {
  if (!isOn() || !businessId || !String(userText).trim()) return [];
  let found = null;
  try {
    const ans = await ask({ system: EXTRACT_PROMPT, input: `OWNER: ${userText}\n\nCONROY: ${conroyText}`.slice(0, 6000), json: true, signal, timeout: 15000 });
    if (ans && Array.isArray(ans.memories)) found = ans.memories;
  } catch (e) {}
  if (!found) found = heuristicExtract(userText);
  return found.slice(0, 5).map(m => remember({ businessId, topic: m.topic, title: m.title, text: m.text, source })).filter(Boolean);
}

/* ------------------------------------------------------------------ export */
export function exportMarkdown(businessId, businessName = '') {
  const groups = byTopic(businessId);
  const L = [`# Conroy's Brain${businessName ? ` · ${businessName}` : ''}`, '', 'What Conroy remembers so it never forgets what matters to you. You can edit or forget any of it in Smart Notes.', ''];
  if (!groups.length) L.push('Nothing saved yet.');
  for (const g of groups) {
    L.push(`## ${g.title}`, '');
    for (const r of g.items) L.push(`- **${r.title}**${r.pinned ? ' (pinned)' : ''}: ${r.text}${r.sample ? ' (sample)' : ''}  `, `  _${r.source?.label || r.source?.kind || 'saved'} · ${String(r.updatedAt).slice(0, 10)}_`);
    L.push('');
  }
  return L.join('\n');
}

/* ------------------------------------------------------------------ the sample salon's Brain (matches js/data.js) */
function seedSample() {
  const s = read();
  if (s.seeded) return;
  s.seeded = true;
  const days = n => new Date(Date.now() - n * 864e5).toISOString();
  const seed = [
    ['about', 'The salon', "Tasha runs Tasha's Beauty Salon in Half Way Tree, Kingston: silk presses, braids and treatments.", 'Onboarding', 30, true],
    ['goals', 'Fill Sunday afternoons', 'Wants every Sunday chair booked from 2pm to 4pm, not only the mornings.', 'Chat about Sunday hours', 4, true],
    ['offers', 'Silk press price', 'Silk press is J$4,500 (wash, blow-dry and press).', 'Chat: Sunday post', 1, false],
    ['dates', 'Sunday hours', 'Open Sundays 10am to 4pm. Closed Mondays.', 'Chat: Sunday post', 1, false],
    ['customers', 'Shanique B.', 'Prefers Sunday mornings. Offer her a weekly 10am slot.', 'Note: Sunday ideas', 4, false],
    ['customers', 'Shelly-Ann T.', 'Pays by bank transfer.', 'Chat', 6, false],
    ['suppliers', 'Edge control supplier', 'Big tubs of edge control are back next week. Ask for the bulk price on twelve.', 'Note: Supplier call', 2, false],
    ['ideas', 'Third chair on Sundays', 'Add a third chair from 2pm to 4pm if bookings come.', 'Note: Sunday ideas', 4, false],
    ['decisions', 'Post days', 'Post the Sunday promo on Thursday and Saturday.', 'Note: Sunday ideas', 4, false],
    ['money', 'Daily target', "Today's target is J$25,000.", 'Home', 0, false],
    ['preferences', 'Talk to me in Patois', 'Tasha often writes in Patois. Answer warmly, short and plain.', 'Chat', 1, false],
  ];
  for (const [topic, title, text, label, ago, pinned] of seed) {
    const at = days(ago);
    s.items.push({ id: newId(), businessId: 'sample', topic, title, text: `${text}`, pinned, sample: true,
      source: { kind: label.startsWith('Note') ? 'note' : label === 'Onboarding' ? 'onboarding' : 'chat', ref: null, label }, createdAt: at, updatedAt: at });
  }
  write();
}
if (typeof window !== 'undefined') addEventListener('storage', e => { if (e.key === KEY) { mem = null; emit({ type: 'sync' }); } });
