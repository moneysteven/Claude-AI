// Meet Conroy · Conroy's Brain: what Conroy remembers about each business, so it never forgets what the owner told it
// (CHANGES section 10). Conroy fills it in by itself from chats, onboarding and notes; the owner can read, edit, pin,
// forget and download it on its own screen, #brain (Conroy's Brain). Stored on this device only (localStorage 'mc-brain').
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
//   brain.businessIds()                   → every business id with memories, conversations or runs here (orphan sweep)
//   brain.reseedSample()                  → the sample salon was brought back: its demo Brain is seeded again
//   brain.contextFor(businessId, { query, thread }) → text for AI system prompts: the facts + the most relevant
//                                           messages from EVERY earlier conversation (recall)
//   brain.logMessage / conversations / messages / recall / forgetConversations / newThreadId  (see "every conversation")
//   brain.gather(businessId, { query, thread }) → { facts, relevant, past, text }  (what an answer will use)
//   brain.startRun / step / endRun / currentRun / runs / STAGES  (what Conroy is processing: tap the brain to see it)
//   await brain.learnFrom({ businessId, userText, conroyText, source })  → [saved records]   (AI, else a local reader)
//   brain.heuristicExtract(text)          → [{ topic, title, text }]  the local reader (no AI); prices are not kept here
//   brain.priceMention(text)              → { price, product } | null  (the chat asks before remembering it, B21)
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
/** The Business profile (round 5 part D, OS-09): "Your business" in Conroy's Brain, the same memory seen as a profile.
 *  It is a view over these topics, never a second store: what Conroy knows lands here as you tell it. */
export const PROFILE_TOPICS = ['about', 'goals', 'customers', 'offers', 'preferences', 'decisions'];
export function profile(businessId) {
  const all = list(businessId);
  return PROFILE_TOPICS.map(id => { const tp = topicInfo(id); return { topic: id, title: tp.title, hint: tp.hint, icon: tp.icon, items: all.filter(r => r.topic === id) }; });
}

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
  // what the owner writes in themselves is kept whole (docs/CHANGES-2026-12-17.md: no limit on what people write);
  // what Conroy picks out of a chat stays short
  text = clean(text, source.kind === 'manual' ? Infinity : 600); title = clean(title, 80);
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
  if ('text' in patch) r.text = clean(patch.text, Infinity) || r.text;   // edited by the owner on the Brain screen: kept whole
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
  // "For posts, go ahead without asking." taken out of Memory: asking is back on, and two new skips turn it off again
  // (js/ask.js counts them in 'mc-ask-skips'; round 5 B-06)
  const ref = String(r.source?.ref || '');
  if (ref.startsWith('ask-go:')) {
    try { const sk = JSON.parse(localStorage.getItem('mc-ask-skips') || '{}') || {}; delete sk[`${r.businessId}|${ref.slice(7)}`]; localStorage.setItem('mc-ask-skips', JSON.stringify(sk)); } catch (e) {}
  }
  let done = false;
  return () => { if (done) return; done = true; read().items.push(r); write(); emit({ type: 'restore', id, businessId: r.businessId }); };
}
export function forgetBusiness(businessId) {
  const s = read(), before = s.items.length;
  s.items = s.items.filter(r => r.businessId !== businessId);
  if (businessId === 'sample') s.seeded = true;     // do not re-seed after the owner cleared it
  if (s.items.length !== before) { write(); emit({ type: 'clear', businessId }); }
  forgetConversations(businessId);
  const r = readRuns(), n = r.runs.length; r.runs = r.runs.filter(x => x.businessId !== businessId);
  if (businessId === 'sample' && !r.seeded) { r.seeded = true; writeRuns(); } else if (r.runs.length !== n) writeRuns();
}
/** Every business id that has something in the Brain on this device (memories, conversations or runs). */
export function businessIds() {
  const ids = new Set();
  read().items.forEach(r => ids.add(r.businessId));
  readLog().msgs.forEach(m => m.businessId && ids.add(m.businessId));
  readRuns().runs.forEach(x => x.businessId && ids.add(x.businessId));
  return [...ids];
}
/**
 * The sample salon was brought back (business.restoreSample / bringBack after "Delete everything"): seed its demo Brain
 * again (memories, the two sample conversations and the sample run), so the restored sample is the whole demo. Parts
 * that are still there (e.g. after "Keep everything") are left as they are, never doubled.
 */
export function reseedSample() {
  const s = read(), l = readLog(), R = readRuns();
  if (!s.items.some(r => r.businessId === 'sample')) s.seeded = false;
  if (!l.msgs.some(m => m.businessId === 'sample')) l.seeded = false;
  if (!R.runs.some(x => x.businessId === 'sample')) R.seeded = false;
  seedSample(); seedSampleLog(); seedSampleRuns();
  emit({ type: 'sync', businessId: 'sample' });
}

/* ------------------------------------------------------------------ every conversation (recall) */
// Conroy keeps EVERY conversation per business (not only the Brain's highlights) and, before each answer, recalls the
// past messages that matter for the new question. Here: on this device (localStorage 'mc-chatlog'), keyword recall.
// In the real app: the encrypted chat history on the server, with semantic search (embeddings) for recall.
//   brain.logMessage(businessId, { role: 'owner'|'conroy', text, thread })    call for every message, both sides
//   brain.conversations(businessId)  → [{ thread, title, startedAt, lastAt, count }] newest first ("Past conversations")
//   brain.messages(businessId, thread) → [{ role, text, at, thread }]
//   brain.recall(businessId, query, { max, skipThread }) → [{ role, text, at, thread, reply? }] most relevant first
//   brain.forgetConversations(businessId)
//   brain.newThreadId() → a fresh thread id for "New chat"
const LOG = 'mc-chatlog';
const LOG_MAX = 3000;                                // messages per device (oldest dropped first)
let logMem = null;
function readLog() {
  if (logMem) return logMem;
  try { const v = JSON.parse(localStorage.getItem(LOG) || 'null'); logMem = v && Array.isArray(v.msgs) ? v : { seeded: false, msgs: [] }; }
  catch (e) { logMem = { seeded: false, msgs: [] }; }
  return logMem;
}
function writeLog() {
  const l = readLog();
  if (l.msgs.length > LOG_MAX) l.msgs.splice(0, l.msgs.length - LOG_MAX);
  try { localStorage.setItem(LOG, JSON.stringify(l)); } catch (e) { l.msgs.splice(0, Math.ceil(l.msgs.length / 4)); try { localStorage.setItem(LOG, JSON.stringify(l)); } catch (_) {} }
}
export const newThreadId = () => 't-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export function logMessage(businessId, { role, text, thread = 'main', at } = {}) {
  // the whole message is kept (CHANGES-2026-12-12 §R3.2 "nothing they write is cut"); writeLog drops the oldest when full
  text = String(text ?? '').trim();
  if (!businessId || !text) return null;
  const m = { businessId, role: role === 'conroy' ? 'conroy' : 'owner', text, thread, at: at || new Date().toISOString() };
  readLog().msgs.push(m); writeLog();
  emit({ type: 'log', businessId, thread });
  return m;
}
export function messages(businessId, thread) {
  seedSample(); seedSampleLog();
  return readLog().msgs.filter(m => m.businessId === businessId && (!thread || m.thread === thread));
}
export function conversations(businessId) {
  const by = new Map();
  for (const m of messages(businessId)) {
    const c = by.get(m.thread) || { thread: m.thread, title: '', startedAt: m.at, lastAt: m.at, count: 0 };
    if (!c.title && m.role === 'owner') c.title = m.text.replace(/\s+/g, ' ').slice(0, 70);
    c.lastAt = m.at; c.count++; by.set(m.thread, c);
  }
  return [...by.values()].sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)));
}
export function forgetConversations(businessId) {
  const l = readLog(), n = l.msgs.length;
  l.msgs = l.msgs.filter(m => m.businessId !== businessId);
  if (businessId === 'sample') l.seeded = true;
  if (l.msgs.length !== n) { writeLog(); emit({ type: 'clear-log', businessId }); }
}
const STOP = new Set('the and for you your with that this have from what when will just about they them then than there here are was were been can could would should into onto our out get got how why who whom which also not but all any its it\'s i\'m mi wi fi dem deh nuh seh dat dis yuh unu inna pon fi wah'.split(' '));
const words = s => norm(s).split(' ').filter(w => w.length > 2 && !STOP.has(w));
/** The past messages that matter most for `query` (keyword overlap, rarer words count more, newer counts a little more). */
export function recall(businessId, query, { max = 6, skipThread = null } = {}) {
  const q = [...new Set(words(query))];
  if (!q.length) return [];
  const all = messages(businessId);
  const df = new Map();
  for (const m of all) for (const w of new Set(words(m.text))) df.set(w, (df.get(w) || 0) + 1);
  const N = all.length || 1, now = Date.now();
  const scored = [];
  all.forEach((m, i) => {
    if (skipThread && m.thread === skipThread) return;
    const ws = new Set(words(m.text));
    let sc = 0; for (const w of q) if (ws.has(w) || [...ws].some(x => x.length > 4 && (x.startsWith(w) || w.startsWith(x)))) sc += Math.log(1 + N / (df.get(w) || 1));
    if (!sc) return;
    const ageDays = (now - Date.parse(m.at)) / 864e5;
    sc *= 1 + 0.25 / (1 + Math.max(0, ageDays) / 30);
    if (m.role === 'owner') sc *= 1.15;                 // what the owner said matters most
    const next = all[i + 1];
    scored.push({ role: m.role, text: m.text, at: m.at, thread: m.thread, score: sc,
      reply: m.role === 'owner' && next && next.thread === m.thread && next.role === 'conroy' ? next.text.slice(0, 400) : undefined });
  });
  scored.sort((a, b) => b.score - a.score);
  const top = scored[0]?.score || 0, out = [], replies = new Set();
  for (const x of scored) {
    if (x.score < top * 0.45) break;                   // only what is really about this question
    if (x.role === 'conroy' && replies.has(x.text.slice(0, 400))) continue;   // already attached as a reply
    out.push(x); if (x.reply) replies.add(x.reply);
    if (out.length >= max) break;
  }
  return out;
}

/* ------------------------------------------------------------------ for AI prompts */
/**
 * contextFor(businessId, { query, thread }) → text for an AI system prompt: the Brain's facts, plus (with `query`)
 * the most relevant messages from EVERY earlier conversation (not the current thread, which the caller already sends).
 */
export function contextFor(businessId, { max = 30, query = '', thread = null, recallMax = 6 } = {}) {
  if (!isOn()) return '';
  const parts = [];
  const items = list(businessId).slice(0, max);
  if (items.length) parts.push(`WHAT YOU REMEMBER ABOUT THIS OWNER AND BUSINESS (from earlier conversations; use it naturally, never recite it, and say so if something seems out of date):\n${items.map(r => `- [${topicInfo(r.topic).title}] ${r.title}: ${r.text}`).join('\n')}`);
  const past = query ? recall(businessId, query, { max: recallMax, skipThread: thread }) : [];
  if (past.length) {
    const d = at => String(at).slice(0, 10);
    parts.push(`FROM EARLIER CONVERSATIONS (the parts that matter for this message; you may mention when it was said):\n${past.map(p => `- ${d(p.at)} ${p.role === 'owner' ? 'Owner' : 'You'}: ${p.text.slice(0, 400)}${p.reply ? `\n  You answered: ${p.reply}` : ''}`).join('\n')}`);
  }
  return parts.join('\n\n');
}

/**
 * gather(businessId, { query, thread }) → { facts, relevant, past, text }
 *   facts    the memories that go into the prompt (all, up to `max`)
 *   relevant the few memories that matter most for this question (for showing "what I'm using")
 *   past     the recalled messages from earlier conversations
 *   text     the same block contextFor() returns
 */
export function gather(businessId, { max = 30, query = '', thread = null, recallMax = 6 } = {}) {
  if (!isOn()) return { facts: [], relevant: [], past: [], text: '' };
  const facts = list(businessId).slice(0, max);
  const q = new Set(words(query));
  const relevant = q.size ? facts.map(r => ({ r, sc: words(r.title + ' ' + r.text).filter(w => q.has(w)).length + (r.pinned ? 0.2 : 0) }))
    .filter(x => x.sc >= 1).sort((a, b) => b.sc - a.sc).slice(0, 5).map(x => x.r) : [];
  const past = query ? recall(businessId, query, { max: recallMax, skipThread: thread }) : [];
  return { facts, relevant, past, text: contextFor(businessId, { max, query, thread, recallMax }) };
}

/* ------------------------------------------------------------------ what Conroy is processing (CHANGES 10c) */
// Tap the brain in the logo → see what Conroy is processing right now (live), or the last thing it processed.
// These are the app's REAL steps (what it read, recalled, used, wrote and saved), never invented "thoughts".
//   const run = brain.startRun({ businessId, kind: 'chat'|'note'|'onboarding'|'create', label: 'Answering "…"' })
//   brain.step(run, { stage, label, detail, items })   stage: 'read'|'recall'|'brain'|'think'|'write'|'learn'|'done'|'error'
//                                                       items: [{ title, text, at?, href? }] (what was used or saved)
//   brain.endRun(run, { status: 'done'|'error'|'cancelled', label })
//   brain.currentRun(businessId) → the running run or null · brain.runs(businessId, { max }) → newest first
//   document.addEventListener('mc:brain-activity', e => e.detail)   // { type: 'start'|'step'|'end', runId, businessId }
export const STAGES = {
  read: { label: 'Reading your message', icon: 'eye' },
  recall: { label: 'Looking through our past conversations', icon: 'search' },
  brain: { label: 'Checking what I remember', icon: 'brain' },
  think: { label: 'Thinking it through', icon: 'sparkle' },
  write: { label: 'Writing my answer', icon: 'edit' },
  learn: { label: 'Saving what matters', icon: 'check-circle' },
  done: { label: 'Done', icon: 'check' },
  error: { label: 'Something went wrong', icon: 'alert' },
};
const RUNS = 'mc-brain-runs';
let runsMem = null;
function readRuns() {
  if (runsMem) return runsMem;
  try { const v = JSON.parse(localStorage.getItem(RUNS) || 'null'); runsMem = v && Array.isArray(v.runs) ? v : { seeded: false, runs: [] }; }
  catch (e) { runsMem = { seeded: false, runs: [] }; }
  return runsMem;
}
function writeRuns() { const r = readRuns(); if (r.runs.length > 30) r.runs.splice(0, r.runs.length - 30); try { localStorage.setItem(RUNS, JSON.stringify(r)); } catch (e) {} }
const actEmit = detail => { if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('mc:brain-activity', { detail })); };
const slim = it => ({ title: clean(it.title, 80), text: clean(it.text, 240), at: it.at || null, href: it.href || null });
export function startRun({ businessId, kind = 'chat', label = '' } = {}) {
  if (!businessId) return null;
  seedSampleRuns();                                  // seed BEFORE pushing, so the sample run never lands after a real one
  const run = { id: 'r-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), businessId, kind, label: clean(label, 120),
    status: 'running', startedAt: new Date().toISOString(), endedAt: null, steps: [] };
  readRuns().runs.push(run); writeRuns();
  actEmit({ type: 'start', runId: run.id, businessId });
  return run.id;
}
export function step(runId, { stage = 'think', label, detail = '', items = [] } = {}) {
  const run = readRuns().runs.find(r => r.id === runId); if (!run) return;
  const st = STAGES[stage] ? stage : 'think';
  const prev = run.steps[run.steps.length - 1];
  if (prev && !prev.endedAt) prev.endedAt = new Date().toISOString();
  run.steps.push({ stage: st, label: clean(label || STAGES[st].label, 120), detail: clean(detail, 240), items: (items || []).slice(0, 8).map(slim), at: new Date().toISOString(), endedAt: null });
  writeRuns(); actEmit({ type: 'step', runId, businessId: run.businessId, stage: st });
}
export function endRun(runId, { status = 'done', label } = {}) {
  const run = readRuns().runs.find(r => r.id === runId); if (!run || run.status !== 'running') return;
  const now = new Date().toISOString();
  run.steps.forEach(s => { if (!s.endedAt) s.endedAt = now; });
  run.status = status; run.endedAt = now; if (label) run.label = clean(label, 120);
  writeRuns(); actEmit({ type: 'end', runId, businessId: run.businessId, status });
}
export function runs(businessId, { max = 10 } = {}) {
  seedSampleRuns();
  const r = readRuns();
  // a run left "running" by a closed tab is shown as stopped
  const stale = Date.now() - 10 * 60e3;
  r.runs.forEach(x => { if (x.status === 'running' && Date.parse(x.startedAt) < stale) { x.status = 'cancelled'; x.endedAt = x.endedAt || x.startedAt; } });
  // newest first by start time (never by insertion order: a seeded sample run must not count as the "last" one)
  const at = x => Date.parse(x.startedAt) || 0;
  return r.runs.filter(x => x.businessId === businessId).sort((a, b) => at(b) - at(a)).slice(0, max).map(x => JSON.parse(JSON.stringify(x)));
}
export const currentRun = businessId => { seedSampleRuns(); return runs(businessId, { max: 5 }).find(r => r.status === 'running') || null; };

/* ------------------------------------------------------------------ learning */
export const EXTRACT_PROMPT = `You are the memory of Conroy, a Smart business partner. Read the latest exchange between the owner and Conroy and pull out ONLY facts worth remembering for later conversations: goals and plans, customers and what they like, products/services and prices, money and numbers, suppliers and partners, dates, hours and deadlines, ideas, decisions, and how the owner likes things done. Skip small talk, questions with no answer, and anything Conroy only suggested that the owner did not agree to. Keep each fact short, specific and in the owner's own terms (keep names, prices, currencies and numbers exactly). Never invent anything.
Answer with JSON only: {"memories":[{"topic":"about|goals|customers|offers|money|suppliers|dates|ideas|decisions|preferences","title":"2 to 6 words","text":"one sentence"}]} — an empty list when there is nothing worth keeping.`;

// A price said in chat is never saved silently (round 5 B21, ask-first.md 5.3): the chat offers one tap instead,
// "Remember {price} as your price for {product}?" [Yes] [No] (priceMention below, js/ask.js rememberPrice).
const PRICE_RX = /\b(?:J\$|US\$|JMD|USD)\s?\d[\d,]*(?:\.\d+)?|(?:^|[^\w$])\$\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*\s?(?:dollars|bucks)\b/i;
// A question or a what-if is never a price they state as theirs ("If I sell something for US$20, how much do I get?",
// "How much is the fee if I sell at US$50?", "Is US$9 too low for my cake?"): no chip for those (review R-1).
const ASKING_RX = /^\s*(?:if|what|whats|what's|how|should|would|could|can|is|are|do|does|did|why|when|which|will|suppose|wah|weh|how much)\b/i;
const WHATIF_RX = /\?|\bif (?:i|we|mi|wi|you|u)\b|\bwhat if\b|\bhow much\b|\btoo (?:low|high|much|little|cheap|dear|expensive)\b|\b(?:is|would|does|will) (?:that|it|this) (?:be |sound )?(?:ok|okay|right|fair|good|enough|work)/i;
const PRODUCT_LEAD = /^(?:if|what|whats|what's|how|should|would|could|can|is|are|do|does|did|why|when|which|will|suppose|wah|weh)\b/i;
/** "the rum cake is J$2,500" → { price: 'J$2,500', product: 'the rum cake' } | null (a price someone states as theirs) */
export function priceMention(text) {
  const s = String(text || '');
  if (/\b(made|make|mek|earned|sold|sales (?:were|was|today|this)|took in|profit|owe|owes|paid me|lost|spent|rent|loan|borrow|cost me|costs me|bought|balance|withdraw|refund|link|invoice|receipt)\b/i.test(s)) return null;
  if (ASKING_RX.test(s) || WHATIF_RX.test(s)) return null;
  // a fee is Whop's or the seller fee unless they say it is theirs ("my consultation fee is US$40")
  if (/\bfees?\b/i.test(s) && !/\b(?:my|our|mi|wi)\s+(?:[a-z]+\s+){0,2}fee\b/i.test(s)) return null;
  const m = PRICE_RX.exec(s); if (!m) return null;
  const price = m[0].replace(/^[^\w$]+/, '').replace(/[,.]+$/, '').trim();
  const pm = /(?:^|\b)(?:my|the|our|a|di|mi)?\s*([a-z][\w' -]{1,40}?)\s+(?:is|are|costs?|for|=|at|sells? for)\s*$/i.exec(s.slice(0, m.index));
  const pm2 = /^\s*(?:for|per|each)\s+(?:a|an|the|one)?\s*([a-z][\w' -]{1,40}?)(?:[.,!?]|$)/i.exec(s.slice(m.index + m[0].length));
  const tidy = x => String(x || '').replace(/^(?:i|we|mi|wi)\s+(?:sell|charge|do)\s+(?:my|our|the|di|mi)?\s*/i, '')
    .replace(/^(?:price of|price for|charge for|charge)\s+/i, '').replace(/^(?:.*\b)?(?:the |my |our )?price$/i, '')
    .replace(/^(?:the |my |our )?(?:fee|rate|charge|cost)$/i, '').replace(/\s+(?:fee|rate|charge)$/i, '').trim();
  const product = tidy(pm && pm[1]) || tidy(pm2 && pm2[1]);
  if (PRODUCT_LEAD.test(product)) return null;
  return /\bprice|charge|cost|sell|\bis\b|for\b/i.test(s) ? { price, product } : null;
}
const RX = [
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
    const ans = await ask({ system: EXTRACT_PROMPT, input: `OWNER: ${userText}\n\nCONROY: ${conroyText}`.slice(0, 24000), json: true, signal, timeout: 15000 });
    if (ans && Array.isArray(ans.memories)) found = ans.memories;
  } catch (e) {}
  if (!found) found = heuristicExtract(userText);
  // prices are offered as a one-tap chip in the chat, never saved here without asking (B21)
  found = found.filter(m => !(m && PRICE_RX.test(`${m.title || ''} ${m.text || ''}`) && (m.topic === 'offers' || m.topic === 'money')));
  return found.slice(0, 5).map(m => remember({ businessId, topic: m.topic, title: m.title, text: m.text, source })).filter(Boolean);
}

/* ------------------------------------------------------------------ export */
export function exportMarkdown(businessId, businessName = '') {
  const groups = byTopic(businessId);
  const L = [`# Conroy's Brain${businessName ? ` · ${businessName}` : ''}`, '', 'What Conroy remembers so it never forgets what matters to you. You can edit or forget any of it in Conroy\'s Brain.', ''];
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
  seedSampleLog();
}
/** Two earlier sample conversations for the salon, so "Conroy remembers every conversation" can be seen in the demo. */
function seedSampleLog() {
  const l = readLog();
  if (l.seeded) return;
  l.seeded = true;
  const at = (daysAgo, min) => new Date(Date.now() - daysAgo * 864e5 + min * 6e4).toISOString();
  const conv = [
    ['t-sample-braids', 12, [
      ['owner', 'Conroy, mi waan raise mi braids price. Knotless medium is J$9,000 and it take me four hours.'],
      ['conroy', 'Four hours for J$9,000 is about J$2,250 an hour (sample). Before you raise it, tell your regulars two weeks ahead and keep the old price for anyone who books this month.'],
      ['owner', 'Ok. Mi will tell dem from next week and go up to J$10,000 in January.'],
      ['conroy', "Good plan. I'll remind you to post the new braids price in the first week of January."],
    ]],
    ['t-sample-supplier', 6, [
      ['owner', 'The edge control supplier in Cross Roads seh if mi buy twelve tubs mi get bulk price.'],
      ['conroy', "That's worth it if you use about two tubs a month. Ask them for the bulk price in writing, and check the heat protectant price too."],
    ]],
  ];
  for (const [thread, ago, msgs] of conv) msgs.forEach(([role, text], i) => l.msgs.push({ businessId: 'sample', role, text, thread, at: at(ago, i * 2), sample: true }));
  writeLog();
}
/** One finished sample run for the salon, so "what I processed last" is not empty in the demo. */
function seedSampleRuns() {
  seedSample();
  const R = readRuns();
  if (!R.seeded) {
    R.seeded = true;
    const t0 = Date.now() - 864e5, iso = s => new Date(t0 + s * 1000).toISOString();
    R.runs.push({ id: 'r-sample-1', businessId: 'sample', kind: 'chat', label: 'Answered "mi need a post fi tell people seh wi open Sunday" (sample)', status: 'done', sample: true,
      startedAt: iso(0), endedAt: iso(9), steps: [
        { stage: 'read', label: 'Read your message (in Patois)', detail: 'You want a post that says the salon is open on Sundays.', items: [], at: iso(0), endedAt: iso(1) },
        { stage: 'recall', label: 'Looked through our past conversations', detail: 'Found 1 that matters.', items: [{ title: '21 Nov', text: 'Braids price: going to J$10,000 in January.' }], at: iso(1), endedAt: iso(2) },
        { stage: 'brain', label: 'Checked what I remember', detail: 'Used 3 things.', items: [{ title: 'Sunday hours', text: 'Open Sundays 10am to 4pm. Closed Mondays.' }, { title: 'Silk press price', text: 'Silk press is J$4,500.' }, { title: 'Talk to me in Patois', text: 'Answer warmly, short and plain.' }], at: iso(2), endedAt: iso(3) },
        { stage: 'write', label: 'Wrote the Sunday post', detail: 'A caption with your hours and a [YOUR PRICE] tag.', items: [], at: iso(3), endedAt: iso(8) },
        { stage: 'learn', label: 'Saved 1 new thing', detail: '', items: [{ title: 'Post days', text: 'Post the Sunday promo on Thursday and Saturday.' }], at: iso(8), endedAt: iso(9) },
      ] });
    writeRuns();
  }
}
if (typeof window !== 'undefined') addEventListener('storage', e => { if (e.key === KEY) { mem = null; emit({ type: 'sync' }); } if (e.key === LOG) { logMem = null; emit({ type: 'sync-log' }); } if (e.key === RUNS) { runsMem = null; actEmit({ type: 'sync' }); } });
