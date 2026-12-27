// Meet Conroy · "How did you hear about us?" (the owner, 26 December 2026; docs/CHANGES-2026-12-26.md).
//
//   import { HEARD, heardLabel, heardRecord, heardEnglish } from './heard.js';
//   HEARD                       → the options, in the owner's order: { id, icon, brand?, name?, en?, say?() }
//   heardLabel(o, esc)          → one option's label as HTML in the language in use (a brand name kept as written)
//   heardRecord(v)              → a stored answer checked again: { source, other, at } | { skipped: true, at } | null
//   heardOther(text)            → what was typed under "Other", as plain text (one line, at most 80 characters)
//   heardClip(text)             → text cut to 80 characters as the real app's server counts them (code points), never
//                                 half an emoji
//   heardEnglish(o)             → the label in English, plain text ("Download all my data" and the owner's summary)
//
// Asked once, on Welcome's first run, right before the step where the person becomes a member (js/views/welcome.js,
// panel "heard"). The answer is kept with the new business profile (profile.heard) and in "Download all my data". This
// device remembers that it was asked (ui.store 'heard': { at, skipped }) only once the business is added (the preview's
// stand-in for "the sign-up succeeded"), so it never asks again; leaving before that (Skip to the sample from an earlier
// step) leaves the device unasked. The preview sends nothing. In the real app the answer travels with the sign-up (never
// on its own), the server drops an unknown code or bad "Other" text without failing the sign-up, and the owner gets ONE
// summary email a day at the info address.
//
// The list: the owner's image (11 options, her order), with its ChatGPT row said as "ChatGPT / chat assistant" (the word
// rule: Smart, never that word), and "Steven's live stream" (her follow-up the same day) after Reddit. `id` is the code
// the real app keeps and counts (never shown): the SAME codes as the real app's server (HEARD_ABOUT_OPTIONS in
// packages/shared/src/schemas/heard-about.ts and the private.heard_about CHECK), which drops any other code without a
// word, so a code changed here must change there too. A brand name (and Steven's name) is shown as written and never
// translated (its own translate="no" piece); the rest goes through t(), each a literal so the string list collects it.
// `en` is the same words in English, for the export.
import { t } from './i18n.js';

export const HEARD = [
  { id: 'twitter_x', icon: 'brand-x', brand: ['Twitter', 'X'].join(' / ') },      // joined: one name, not a sentence for the string scan
  { id: 'google', icon: 'google', brand: 'Google', en: 'search engine', say: () => t('search engine') },
  { id: 'chat_assistant', icon: 'sparkle', brand: 'ChatGPT', en: 'chat assistant', say: () => t('chat assistant') },
  { id: 'linkedin', icon: 'linkedin', brand: 'LinkedIn' },
  { id: 'cold_email', icon: 'mail', en: 'Cold email', say: () => t('Cold email') },
  { id: 'instagram', icon: 'instagram', brand: 'Instagram' },
  { id: 'facebook', icon: 'facebook', brand: 'Facebook' },
  { id: 'youtube', icon: 'youtube', brand: 'YouTube' },
  { id: 'reddit', icon: 'reddit', brand: 'Reddit' },
  { id: 'steven_live', icon: 'live', name: 'Steven', en: '{name}’s live stream', say: () => t('{name}’s live stream') },
  { id: 'friend', icon: 'users', en: 'Friend or colleague', say: () => t('Friend or colleague') },
  { id: 'other', icon: 'more', en: 'Other', say: () => t('Other') },
];
export const HEARD_IDS = new Set(HEARD.map(o => o.id));
/** ui.store key: this device was asked (the answer or the skip), written once the business is added, so it never asks again */
export const HEARD_KEY = 'heard';
export const HEARD_OTHER_MAX = 80;

/** One option's label as HTML: a brand name in its own translate="no" piece, the rest in the language in use. */
export function heardLabel(o, esc) {
  const keep = v => `<bdi translate="no">${esc(v)}</bdi>`;
  if (o.name) return esc(o.say()).replace('{name}', keep(o.name));
  const words = o.say ? esc(o.say()) : '';
  return o.brand && words ? `${keep(o.brand)} / ${words}` : o.brand ? keep(o.brand) : words;
}
/** The label in English, plain text. */
export function heardEnglish(o) {
  if (!o) return '';
  if (o.name) return o.en.replace('{name}', o.name);
  return [o.brand, o.en].filter(Boolean).join(' / ');
}
/** Text cut to at most 80 characters, counted as the real app's server counts them (Unicode code points, like
 *  char_length in Postgres), so 80 emoji fit as 80 letters do and an emoji is never cut in half. */
export function heardClip(s) {
  return [...String(s ?? '')].slice(0, HEARD_OTHER_MAX).join('');
}
/** What the person typed under "Other": plain text, one line, at most 80 characters. Line breaks and tabs become spaces;
 *  control characters and the invisible ones (zero-width, direction marks and overrides, tag characters) go. Their own
 *  words are otherwise kept as typed, "<" and ">" included: every place that shows them escapes them (the box shows its
 *  value, the download is JSON, and the real app escapes them in the owner's email). */
export function heardOther(s) {
  return heardClip(String(s ?? '').normalize('NFC')
    .replace(/[\t\n\v\f\r\u0085\u2028\u2029]/g, ' ')
    .replace(/[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\u{E0000}-\u{E007F}]/gu, '')
    .replace(/\s+/g, ' ').trim()).trim();
}
/** A stored answer, checked again: { source, other, at } for a known option, { skipped: true, at }, or null. */
export function heardRecord(v) {
  if (!v || typeof v !== 'object') return null;
  const at = typeof v.at === 'string' && !Number.isNaN(Date.parse(v.at)) ? new Date(v.at).toISOString() : new Date().toISOString();
  if (v.skipped === true) return { skipped: true, at };
  if (!HEARD_IDS.has(v.source)) return null;          // an unknown code is dropped, never a reason to stop
  return { source: v.source, other: v.source === 'other' ? heardOther(v.other) : '', at };
}
