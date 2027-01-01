// Stage 4 (Friday 1 January 2027): how each person's Helm AI looks and talks (Settings > Helm AI >
// Customise). One merged screen for the owner's two prompts: the living character's body colour,
// accessory, eyes, energy and Calm mode (living-character Part 5), and the avatar style, nickname,
// personality, answer length and voice (all-in-one Stage 4 Part B).
//
// Saved per person in Supabase (public.helm_looks, row rules: your own only) through helm_look_set,
// which checks every value again and refuses an option the school admin has fixed for students.
// A copy is kept on this phone so the character looks right the moment the screen opens.
import { friendlyError, supabase } from '../../lib/supabase';

export const STYLES = ['helm', 'orb', 'wheel', 'book', 'star', 'bird', 'initials'] as const;
export type Style = (typeof STYLES)[number];
/** The 8 accent swatches (never a grade colour's meaning), plus "Match app" (the app's emerald). */
export const COLOURS = ['app', 'emerald', 'champagne', 'ocean', 'plum', 'coral', 'slate', 'gold', 'teal'] as const;
export type Colour = (typeof COLOURS)[number];
export const ACCESSORIES = ['cap', 'headphones', 'tie', 'glasses', 'flag', 'none'] as const;
export type Accessory = (typeof ACCESSORIES)[number];
export const EYES = ['pills', 'round', 'sleepy'] as const;
export const ENERGIES = ['calm', 'normal', 'playful'] as const;
export const PERSONALITIES = ['friendly', 'direct', 'coach'] as const;
export type Personality = (typeof PERSONALITIES)[number];
export const LENGTHS = ['short', 'detailed'] as const;
/** The options a school admin can fix for students (public.helm_student_locks). */
export const LOCKABLE = ['style', 'colour', 'accessory', 'eyes', 'energy', 'nickname', 'personality', 'answer_length'] as const;
export type Lockable = (typeof LOCKABLE)[number];

export interface Look {
  style: Style;
  colour: Colour;
  accessory: Accessory;
  eyes: (typeof EYES)[number];
  energy: (typeof ENERGIES)[number];
  calm: boolean;
  nickname: string;
  personality: Personality;
  answer_length: (typeof LENGTHS)[number];
  voice: string;
  rate: number;
}

export const DEFAULT_LOOK: Look = {
  style: 'helm', colour: 'app', accessory: 'cap', eyes: 'pills', energy: 'normal', calm: false,
  nickname: '', personality: 'friendly', answer_length: 'short', voice: '', rate: 1,
};

/** The 6 built-in characters: the living Helm dressed six ways (accessory and eyes together). */
export const PRESETS: { id: string; accessory: Accessory; eyes: Look['eyes'] }[] = [
  { id: 'scholar', accessory: 'cap', eyes: 'pills' },
  { id: 'dj', accessory: 'headphones', eyes: 'round' },
  { id: 'prefect', accessory: 'tie', eyes: 'pills' },
  { id: 'reader', accessory: 'glasses', eyes: 'round' },
  { id: 'patriot', accessory: 'flag', eyes: 'pills' },
  { id: 'dreamer', accessory: 'none', eyes: 'sleepy' },
];

// ---- the nickname ------------------------------------------------------------------------
export const NICKNAME_MAX = 16;
// Words that are never allowed in a nickname (checked again on the server, private.helm_bad_nickname).
// Letters people swap in (0 for o, 1 and ! for i, 3 for e, 4 and @ for a, 5 and $ for s) are read as letters.
const BAD = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'whore', 'slut', 'bastard', 'nigg', 'fag', 'rape', 'porn', 'sex',
  'bumbo', 'bumba', 'raasclaat', 'rassclaat', 'rasclaat', 'bloodclaat', 'bloodclot', 'pussyclaat', 'batty', 'kill', 'hitler', 'nazi', 'wank', 'twat', 'asshole'];
export function normaliseNick(s: string): string {
  return s.toLowerCase().replace(/[0]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[4@]/g, 'a').replace(/[5$]/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '');
}
export type NickProblem = 'long' | 'chars' | 'word' | null;
export function nicknameProblem(raw: string): NickProblem {
  const s = raw.trim();
  if (!s) return null;
  if ([...s].length > NICKNAME_MAX) return 'long';
  if (!/^[\p{L}\p{N} '.-]+$/u.test(s)) return 'chars';
  const flat = normaliseNick(s);
  if (BAD.some((w) => flat.includes(w))) return 'word';
  return null;
}

// ---- checking a look from anywhere (this phone's copy, the server) ----------------------
const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d);
export function cleanLook(v: Partial<Record<keyof Look, unknown>> | null | undefined): Look {
  const o = v ?? {};
  const rate = Number(o.rate);
  const nick = typeof o.nickname === 'string' && !nicknameProblem(o.nickname) ? o.nickname.trim() : '';
  return {
    style: pick(STYLES, o.style, DEFAULT_LOOK.style),
    colour: pick(COLOURS, o.colour, DEFAULT_LOOK.colour),
    accessory: pick(ACCESSORIES, o.accessory, DEFAULT_LOOK.accessory),
    eyes: pick(EYES, o.eyes, DEFAULT_LOOK.eyes),
    energy: pick(ENERGIES, o.energy, DEFAULT_LOOK.energy),
    calm: o.calm === true,
    nickname: nick,
    personality: pick(PERSONALITIES, o.personality, DEFAULT_LOOK.personality),
    answer_length: pick(LENGTHS, o.answer_length, DEFAULT_LOOK.answer_length),
    voice: typeof o.voice === 'string' ? o.voice.slice(0, 100) : '',
    rate: Number.isFinite(rate) ? Math.min(1.5, Math.max(0.6, Math.round(rate * 10) / 10)) : 1,
  };
}

/** The first letters of a name, for the Initials style. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length >= 2 ? parts[0]![0]! + parts[parts.length - 1]![0]! : (parts[0] ?? 'H').slice(0, 2)).toUpperCase();
}

// ---- this phone's copy, and everyone who shows the character -----------------------------
const KEY = 'sh.helm.look';
let current: Look = (() => {
  try { return cleanLook(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return DEFAULT_LOOK; }
})();
let locked: Lockable[] = [];
const subs = new Set<() => void>();
export function getLook(): Look { return current; }
export function lockedOptions(): Lockable[] { return locked; }
export function setLocalLook(l: Look, lock?: Lockable[]): void {
  current = l;
  if (lock) locked = lock;
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* storage off */ }
  subs.forEach((f) => f());
}
export function onLook(f: () => void): () => void { subs.add(f); return () => subs.delete(f); }

export type SaveResult = { ok: true } | { ok: false; error: string; code?: string };

/** The saved look for this person at this school, and what the school has fixed for students. */
export async function loadLook(school: string): Promise<{ look: Look; locked: Lockable[] } | null> {
  const { data, error } = await supabase.rpc('helm_look_get', { p_school: school });
  if (error || !data) return null;
  const d = data as { look: Partial<Look> | null; locked: string[] | null };
  const out = { look: cleanLook(d.look ?? {}), locked: (d.locked ?? []).filter((x): x is Lockable => (LOCKABLE as readonly string[]).includes(x)) };
  setLocalLook(out.look, out.locked);
  return out;
}

export async function saveLook(school: string, look: Look): Promise<SaveResult> {
  const { error } = await supabase.rpc('helm_look_set', { p_school: school, p_look: look });
  // The server's own words ("Please choose a different nickname.") are in details.
  if (error) return { ok: false, error: (error as { details?: string }).details || friendlyError(error), code: (error as { code?: string }).code };
  setLocalLook(look);
  return { ok: true };
}

export async function resetLook(school: string): Promise<SaveResult & { look?: Look }> {
  const { data, error } = await supabase.rpc('helm_look_reset', { p_school: school });
  if (error) return { ok: false, error: (error as { details?: string }).details || friendlyError(error) };
  const look = cleanLook((data as Partial<Look> | null) ?? {});
  setLocalLook(look);
  return { ok: true, look };
}
