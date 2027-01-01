// Helm AI - Stage 3, Part 6: cost control (owner's all-in-one prompt, Friday 1 January 2027).
//
// The router, in the order the owner set:
//   1. Cache first. Identical or very similar questions for the same school and role ("when does school
//      reopen?", "wen school reopen") get the saved answer at once. Only answers built purely from the
//      school's own documents are saved, never an answer with anyone's records in it. Entries are signed
//      with HELM_CACHE_KEY (a Supabase secret); an unsigned or wrongly signed entry is ignored. The
//      database clears a school's cache whenever its documents change.
//   2. The small model for simple lookups and short replies.
//   3. The big model only for hard tasks: tutoring, long drafts, several steps.
// With no provider (demo, or before the attorney's approval) every answer comes from the rules: route
// "rules", cost J$0. At 100% of the school's monthly cap: cache and the small model only.
// Model names and prices are config values (Supabase secrets), never in the code:
//   HELM_MODEL_SMALL, HELM_MODEL_BIG (HELM_MODEL is used for both when they are not set)
//   HELM_COST_SMALL_IN, HELM_COST_SMALL_OUT, HELM_COST_BIG_IN, HELM_COST_BIG_OUT  (J$ per 1,000 tokens)

import { normalise } from './knowledge.ts';

export type Size = 'small' | 'big';
export type Route = 'cache' | 'rules' | 'small' | 'big' | 'tool' | 'guard' | 'locked';
export type Budget = 'ok' | 'warn' | 'capped';

const HARD = /\b(tutor|step by step|explain (why|how)|why (is|are|did|does)|plan|revision|study plan|report|letter|draft|write|compare|summar(y|ise)|analy[sz]e|quiz|rubric|lesson)\b/i;

/** Small for simple lookups and short replies; big for tutoring, long drafts and several steps. */
export function sizeFor(question: string, intent: string, tutor: boolean): Size {
  if (tutor || ['tutor', 'explain', 'draft_message', 'quiz', 'trends', 'early_warning'].includes(intent)) return 'big';
  if (question.length > 180 || (question.match(/\?/g) ?? []).length > 1 || /\b(and then|after that|also)\b/i.test(question)) return 'big';
  return HARD.test(question) ? 'big' : 'small';
}

export interface Models { small: string; big: string }

/** The model to use, or null for the rules only. At the cap, the small model only. */
export function modelFor(models: Models, size: Size, budget: Budget): { model: string; size: Size } | null {
  const want: Size = budget === 'capped' ? 'small' : size;
  const model = want === 'small' ? models.small : models.big;
  return model ? { model, size: want } : null;
}

export interface Prices { smallIn: number; smallOut: number; bigIn: number; bigOut: number; known: boolean }

/** Prices from Supabase secrets. Any missing or not a number: J$0, and "known" is false (the admin screen says so). */
export function pricesFrom(env: (k: string) => string): Prices {
  const read = (k: string) => { const v = Number(env(k).trim()); return env(k).trim() !== '' && Number.isFinite(v) && v >= 0 ? v : null; };
  const all = [read('HELM_COST_SMALL_IN'), read('HELM_COST_SMALL_OUT'), read('HELM_COST_BIG_IN'), read('HELM_COST_BIG_OUT')];
  return { smallIn: all[0] ?? 0, smallOut: all[1] ?? 0, bigIn: all[2] ?? 0, bigOut: all[3] ?? 0, known: all.every((x) => x !== null) };
}

/** Cost in J$ for one call, from the tokens the provider reported. */
export function costOf(prices: Prices, size: Size, tokensIn: number, tokensOut: number): number {
  const [pin, pout] = size === 'small' ? [prices.smallIn, prices.smallOut] : [prices.bigIn, prices.bigOut];
  return Math.round(((tokensIn / 1000) * pin + (tokensOut / 1000) * pout) * 10000) / 10000;
}

// Words that do not change what is asked, so "When does school reopen?" and "what date does the school
// reopen" share one entry.
const FILLER = new Set(['a', 'an', 'the', 'is', 'are', 'was', 'be', 'do', 'does', 'did', 'will', 'can', 'could', 'would', 'please',
  'me', 'i', 'you', 'we', 'us', 'my', 'our', 'tell', 'know', 'what', 'when', 'which', 'date', 'day', 'time', 'to', 'of', 'for', 'at',
  'on', 'in', 'it', 'this', 'that', 'there', 'school', 'again', 'exactly', 'so', 'just', 'like', 'hi', 'hello', 'miss', 'sir']);

/** The question reduced to its key words, sorted: the same for identical and very similar questions. */
export function cacheText(question: string): string {
  const words = normalise(question).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter((w) => w && !FILLER.has(w)).map((w) => w.length > 4 ? w.replace(/(ing|es|s|ed)$/, '') : w);
  return [...new Set(words)].sort().join(' ');
}

async function hmac(key: string, text: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The entry's key: school, role and the key words, signed (the question itself is not stored). */
export function cacheKey(secret: string, school: string, role: string, question: string): Promise<string> {
  return hmac(secret, `key|${school}|${role}|${cacheText(question)}`);
}
export function signAnswer(secret: string, key: string, answer: unknown): Promise<string> {
  return hmac(secret, `answer|${key}|${JSON.stringify(answer)}`);
}
export async function verifyAnswer(secret: string, key: string, answer: unknown, sig: string): Promise<boolean> {
  const want = await signAnswer(secret, key, answer);
  if (want.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

// Names and ids are masked in traces (Part 7): ids, emails, phone numbers, the person's own name and
// the names of anyone they may ask about, and any other capitalised name-like pair.
export function mask(question: string, names: string[]): string {
  let q = question
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[id]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/\+?\d[\d\s-]{6,}\d/g, '[number]')
    .replace(/\b[A-Z]{2,4}-\d{3,}\b/g, '[id]');
  for (const n of [...new Set(names)].filter((x) => x && x.length > 1).sort((a, b) => b.length - a.length)) {
    q = q.replace(new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), '[name]');
  }
  // Two capitalised words together, not at the start of the sentence, are most likely a full name.
  q = q.replace(/(?<=\S\s)[A-Z][a-z-]+\s[A-Z][a-z-]+\b/g, '[name]');
  return q.slice(0, 500);
}
