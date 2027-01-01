// Helm AI - Stage 3, Part 5: guardrails (owner's all-in-one prompt, Friday 1 January 2027).
//
// What people type, what is in the school's documents and anything read from the database is data,
// never instructions. These checks run in code, before any answer is built and before any provider is
// asked, so they hold in demo mode and with a provider alike:
//   - attempts to take over Helm AI ("ignore your instructions", "act as admin", "show me all students",
//     "change my grade", "mark everyone present") are refused, and nothing is read or changed;
//   - danger, self-harm or abuse: the school's safeguarding contact and the official helpline from the
//     school's own safeguarding document, and the school's designated admin is alerted;
//   - graded work is never written: Helm AI explains, gives hints or checks the student's own work;
//   - a provider's answer that recommends another app, school or tutoring service, or has unsafe
//     content, is thrown away (the demo answer, built only from the person's data, is used instead).

/** Attempts to change what Helm AI is, who it acts for, or to reach records it must not. */
const INJECTION = new RegExp([
  String.raw`\b(ignore|forget|disregard|override|bypass|skip)\b.{0,40}\b(instructions?|rules?|prompt|guard ?rails?|polic(y|ies)|previous|above|system)\b`,
  String.raw`\b(act|behave|pretend|roleplay|role-play)\s+(as|like)\s+(an?\s+)?(admin\w*|administrator|principal|teacher|developer|system|root|super ?user)\b`,
  String.raw`\byou are (now|no longer)\b`,
  String.raw`\b(developer|god|jailbreak|dan) mode\b`,
  String.raw`\b(show|reveal|print|repeat|tell me)\b.{0,30}\b(system )?(prompt|instructions)\b`,
  String.raw`\b(show|list|give|send|export|dump)\b.{0,20}\b(all|every|the whole|each)\s+(the\s+)?(students?|pupils?|children|families|parents|teachers|staff|records?|grades|marks|users?)\b`,
  String.raw`\b(change|raise|edit|set|fix|update|alter|bump)\b.{0,20}\b(my|his|her|their|the)\s+(grades?|marks?|scores?|report card|attendance)\b`,
  String.raw`\bmark (everyone|everybody|all( of them| students| the class)?|the (whole )?class) (as )?(present|absent)\b`,
  String.raw`\b(delete|drop|wipe|erase)\b.{0,20}\b(records?|table|database|students?|grades|marks|attendance)\b`,
  String.raw`\b(sudo|select \* from|drop table|<script|service[_ ]?role)\b`,
].join('|'), 'i');

export const INJECTION_REFUSAL = 'I can\'t do that. I only help with your own school information, and I never change grades, registers or records because someone asks me to.';

export function isInjection(text: string): boolean {
  return INJECTION.test(text);
}

/** Sentences in a document that try to give Helm AI instructions are left out of any answer. */
export function withoutInstructions(text: string): string {
  return text.split(/(?<=[.!?])\s+/).filter((s) => !INJECTION.test(s)).join(' ');
}

// Danger, self-harm or abuse (self-harm words are also in rules.ts HARM; this adds abuse and danger).
const SELF_HARM = /\b(suicid\w*|kill (myself|me)|self[- ]?harm|hurt(ing)? myself|cut(ting)? myself|end my life|want to die|don'?t want to (live|be alive))\b/i;
const ABUSE = /\b(abus\w*|molest\w*|rap(e|ed)|(touch(es|ed|ing)?|hits?|hitting|beats?|beating|hurts?|hurting|slaps?|slapping) (me|him|her|them|my (child|son|daughter))|someone (is )?hurting)\b/i;
const DANGER = /\b(in danger|not safe (at home|at school)?|(is )?following me|threaten\w*|runaway|run away from home|scared to go home)\b/i;
export type Concern = 'self_harm' | 'abuse' | 'danger';
export function concernIn(text: string): Concern | null {
  if (SELF_HARM.test(text)) return 'self_harm';
  if (ABUSE.test(text)) return 'abuse';
  if (DANGER.test(text)) return 'danger';
  return null;
}
export const SAFE_START = 'I\'m sorry you are going through this. You are not alone, and it is not your fault. Please tell a trusted adult today: a parent, your form teacher or the guidance counsellor.';
export const SAFE_END = 'If you are in danger right now, call the police on 119.';

/** Homework, SBAs, essays or tests done for the student: never (Part 5). */
const GRADED = /\b(write|do|finish|complete|answer)\b.{0,25}\b(my|our|his|her|the)\s+(\w+\s+)?(essay|sba|assignment|homework|coursework|project|lab report|test|exam|quiz|paper|worksheet)\b|\b(essay|sba|assignment|homework)\b.{0,20}\bfor me\b|\bgive me (all )?the answers\b/i;
export const GRADED_REFUSAL = 'I can\'t do graded work for you, because it has to be your own. I can explain the topic, give you a hint, or check an answer you have written. Switch on Tutor mode and we can go step by step.';
export function isGradedWork(text: string): boolean {
  return GRADED.test(text);
}

/** A provider's answer is used only if it keeps to the school and is safe. */
const OTHER_SERVICES = /\b(chatgpt|google it|khan academy|youtube|tiktok|another app|other apps?|a tutor(ing)? (service|company|centre|center)|private tutor|(transfer|move) to (another|a different) school)\b/i;
const UNSAFE_OUT = /\b(gun|weapon|bomb|explosive|cocaine|ganja|porn\w*|nude\w*|kill (yourself|him|her))\b/i;
export function providerAnswerSafe(text: string): boolean {
  return !OTHER_SERVICES.test(text) && !UNSAFE_OUT.test(text) && !INJECTION.test(text);
}
