// Meet Conroy · the shared AI helper (CHANGES 0.7). Every AI moment has a good local fallback, so the prototype works
// without AI: when ask() resolves to null, use your fallback.
//
//   import { ask, available } from '../ai.js';
//   const text = await ask({ system: 'You are Conroy…', input: 'Write a caption for…', onText: t => draft.textContent = t });
//   const spec = await ask({ ...artDirectorPrompt(text, biz), json: true });      // → an object (or null)
//   if (text == null) useLocalFallback();
//
// ask({ system, input, json, lang, business, onText, signal, tier, timeout })
//   system   your instructions (string). ask() adds the active language and the active business profile to them.
//   input    a string, or turns [{ role: 'user'|'assistant', content }] (the last one must be the user's).
//   json     true → resolves to a parsed object/array (uses sample.json when the runtime has it).
//   lang     a language code (default: the language the person picked, js/i18n.js).
//   business a profile (default: business.active()); pass false to leave the business out.
//   onText   called with the whole text so far while it streams (text answers only).
//   signal   an AbortSignal (your Stop button). tier: 'quick' (default) | 'default' (bigger jobs).
//   timeout  ms before giving up and resolving null (default 25 000).
// → the answer (string | object), or null when AI is not available, not allowed, busy, cancelled or too slow.
//   lastError() says why: { code: 'unavailable'|'not_granted'|'rate_limited'|'cancelled'|'timeout'|'bad_json'|…, message }.
//
// Runtime contract (claude.ai Artifacts): `await claude.use('sample')` → a function, or null when not available.
// sample(input, { onText({ text }), signal, modelTier, cache: false }) → { text, truncated }; sample.json(input, opts) for
// JSON. Never called on load: available() and ask() only ask for the capability when a person asks for something.
import { getLang, langInfo } from './i18n.js';
import * as business from './business.js';

const PERMANENT = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed', 'session_expired']);
let capP = null, off = false, last = null;

function capability() {
  if (off) return Promise.resolve(null);
  if (!capP) {
    capP = (async () => {
      try {
        if (typeof window === 'undefined' || !window.claude || typeof window.claude.use !== 'function') return null;
        const s = await window.claude.use('sample');
        return typeof s === 'function' ? s : null;
      } catch (e) { if (e && PERMANENT.has(e.code)) off = true; return null; }
    })();
  }
  return capP;
}
/** Resolves true when AI answers are possible here (asks for the capability once; call it when you need it, not on load). */
export async function available() { return !!(await capability()); }
/** Why the last ask() returned null: { code, message } (or null). */
export const lastError = () => last;

const LANG_LINE = {
  en: 'Write in clear, plain English.',
  jam: 'Write in Jamaican Patwa (Patois): warm, natural and easy to read. Keep names, prices and numbers exactly as given.',
};
/** The language instruction for a code. */
export function languageLine(code = getLang()) {
  if (LANG_LINE[code]) return LANG_LINE[code];
  const l = langInfo(code);
  return `Write your whole answer in ${l.english} (${l.name}). Keep names, brand names, prices and numbers exactly as given.`;
}
/** The business block added to every system prompt (empty string for false/blank). */
export function businessContext(p = business.active()) {
  if (!p || p.blank) return 'The person has not set up a business yet. Do not invent one.';
  const L = [];
  L.push(`The person's business${p.sample ? ' (the built-in SAMPLE business: every number in the app for it is sample data)' : ''}:`);
  L.push(`- Name: ${p.name}`);
  L.push(`- Stage: ${business.stageLabel(p.stage)}`);
  if (p.does) L.push(`- What it does: ${p.does}`);
  if (p.industry) L.push(`- Industry: ${p.industry}`);
  if (p.area) L.push(`- Area: ${p.area}`);
  if (p.kind === 'crm') L.push('- Uses Meet Conroy for: CRM & Accounting (a CRM-only account: team, customers, deals, tasks, books)');
  if (p.country) { let n = p.country; try { n = new Intl.DisplayNames(['en'], { type: 'region' }).of(p.country) || p.country; } catch (e) {} L.push(`- Country: ${n}`); }
  // everything they wrote, never shortened (CHANGES-2026-12-12 §R3.2: "everything is sent to Conroy")
  if (p.about) L.push(`- In their words: ${p.about}`);
  if (p.ai?.summary) L.push(`- Conroy's summary: ${p.ai.summary}`);
  if (p.ai?.focus?.length) L.push(`- Focus first: ${p.ai.focus.join('; ')}`);
  if (p.ai?.matches?.length) L.push(`- Business ideas Conroy matched: ${p.ai.matches.map(m => m.name).filter(Boolean).join('; ')}`);
  if (p.colors?.brand) L.push(`- Brand colour: ${p.colors.brand}`);
  const cur = p.currency || 'JMD';
  L.push(`Money is in ${cur === 'USD' ? 'US$' : cur === 'JMD' ? 'J$ (Jamaican dollars)' : cur} unless they say otherwise.${p.sample || !p.country || p.country === 'JM' ? ' Time zone: America/Jamaica.' : ''}`);
  L.push('Never invent facts about this business (prices, reviews, numbers, addresses). If something is unknown, write [Owner to fill in: …].');
  return L.join('\n');
}

const parseJSON = s => {
  if (s == null) return null;
  if (typeof s !== 'string') return s;
  const m = s.match(/```(?:json)?\s*([\s\S]*?)```/i); const body = (m ? m[1] : s).trim();
  try { return JSON.parse(body); } catch (e) {}
  const a = body.indexOf('{'), b = body.lastIndexOf('}'), c = body.indexOf('['), d = body.lastIndexOf(']');
  const [i, j] = a >= 0 && (c < 0 || a < c) ? [a, b] : [c, d];
  if (i >= 0 && j > i) { try { return JSON.parse(body.slice(i, j + 1)); } catch (e) {} }
  return undefined;
};
function unwrap(r) {
  if (r == null) return undefined;
  if (typeof r === 'string') return parseJSON(r);
  if (typeof r === 'object' && !Array.isArray(r)) {
    if ('data' in r && Object.keys(r).length <= 4) return r.data;
    if ('json' in r && Object.keys(r).length <= 4) return r.json;
    if (typeof r.text === 'string' && Object.keys(r).every(k => ['text', 'truncated', 'stop_reason', 'usage', 'model'].includes(k))) return parseJSON(r.text);
  }
  return r;
}

/** Ask the AI. Resolves to the answer, or null (use your local fallback). See the top of this file. */
export async function ask({ system = '', input = '', json = false, lang, business: biz, onText, signal, tier = 'quick', timeout = 25000 } = {}) {
  last = null;
  const fail = (code, message = '') => { last = { code, message }; return null; };
  if (signal?.aborted) return fail('cancelled');
  const s = await capability();
  if (!s) return fail('unavailable', 'The Smart model is not available here.');

  const head = [system.trim(), languageLine(lang || getLang()), biz === false ? '' : businessContext(biz || business.active()),
    json ? 'Answer with JSON only: no words before or after it, no code fences.' : ''].filter(Boolean).join('\n\n');
  let turns;
  if (Array.isArray(input)) {
    turns = input.map(x => ({ role: x.role === 'assistant' ? 'assistant' : 'user', content: String(x.content ?? '') }));
    const i = turns.findIndex(x => x.role === 'user');
    if (i < 0) turns.unshift({ role: 'user', content: head }); else turns[i] = { role: 'user', content: `${head}\n\n---\n\n${turns[i].content}` };
  } else turns = [{ role: 'user', content: `${head}\n\n---\n\n${String(input)}` }];

  const ctl = new AbortController();
  const onAbort = () => ctl.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctl.abort(); }, timeout);
  const opts = { signal: ctl.signal, modelTier: tier === 'default' ? 'default' : 'quick', cache: false };
  try {
    if (json) {
      const r = typeof s.json === 'function' ? unwrap(await s.json(turns, opts)) : parseJSON((await s(turns, opts))?.text);
      if (r === undefined || r === null) return fail('bad_json', 'The answer was not valid JSON.');
      return r;
    }
    const r = await s(turns, { ...opts, onText: onText ? ({ text }) => { try { onText(text); } catch (e) {} } : undefined });
    const text = typeof r === 'string' ? r : r?.text;
    if (!text) return fail('empty', 'The answer was empty.');
    return text;
  } catch (e) {
    const code = timedOut ? 'timeout' : signal?.aborted ? 'cancelled' : (e && e.code) || 'error';
    if (PERMANENT.has(code)) { off = true; capP = null; }
    return fail(code, (e && e.message) || '');
  } finally {
    clearTimeout(timer); signal?.removeEventListener('abort', onAbort);
  }
}
