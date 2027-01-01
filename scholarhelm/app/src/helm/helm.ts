// Helm AI, the school assistant (29 December 2026): the parts with no screen, shared by the
// floating button, the sheet and the tests. The answers come from the `helm` Edge Function,
// which reads only with the person's own sign-in (docs/API.md, "Helm AI").
import { supabase, supabaseAnon, supabaseBase } from '../lib/supabase';
import { BAND_WORD, registrationColour, gradeColour, type GradeColour, type SchoolCutoffs } from '../lib/gradeColour';
import type { StringKey } from '../lib/i18n';
import type { Role } from '../lib/types';

export type HelmRole = 'parent' | 'student' | 'teacher' | 'school_admin';
export type Band = 'good' | 'watch' | 'support';

export interface HelmSource { label: string; route: string }
export interface HelmDraft { kind: 'message' | 'note' | 'report_comment' | 'quiz'; text: string; target: string | null; for?: string }
export interface HelmKey { text: string; percent?: number; kind?: 'grade' | 'attendance'; band?: Band }
// Stage 3, Part 3: actions. A write only ever comes back as a card to confirm; nothing is saved until Confirm.
export interface HelmField { name: string; label: string; kind: 'text' | 'name' | 'check'; value?: string; required?: boolean; help?: string }
export interface HelmAction { id: string; tool: string; risk: 'low' | 'high'; title: string; lines: string[]; confirm: string; fields?: HelmField[]; note?: string; link?: HelmSource }
export interface HelmReceipt { text: string; at: string; link?: HelmSource; followUp?: string; /** Stage 4, Part D: events for the phone's calendar (.ics). */ ics?: HelmEvent[] }
// Stage 4, Part D: an event for the phone's calendar, and the rich cards (timetable, fee, map, week plan, checklist, drafts pack).
export interface HelmEvent { title: string; start: string; end?: string; allDay?: boolean; where?: string }
export type HelmCard =
  | { kind: 'timetable'; title: string; lessons: { subject: string; starts_at: string; ends_at: string; room?: string | null }[] }
  | { kind: 'fee'; child: string; balance: number; charged: number; paid: number }
  | { kind: 'map'; school: string; route: string }
  | { kind: 'week'; title: string; days: { day: string; label: string; items: { kind: string; text: string; time?: string }[] }[] }
  | { kind: 'checklist'; title: string; items: string[]; dates: { day: string; label: string; text: string }[]; sample?: boolean; summary?: string }
  | { kind: 'pack'; title: string; sections: { heading: string; lines: string[] }[] };
/** Stage 4, Part D: a multi-step task: one checklist card of every action, run only after "Confirm all". */
export interface HelmPlan { id: string; title: string; steps: HelmAction[] }
export interface HelmStepReceipt { id: string; ok: boolean; text: string; at?: string; link?: HelmSource; ics?: HelmEvent[] }
export interface HelmAnswer {
  answer: string;
  agent?: boolean;
  tool?: string;
  action?: HelmAction;
  receipt?: HelmReceipt;
  locked?: 'child' | 'class' | 'school' | 'family';
  cancelled?: boolean;
  key?: HelmKey;
  sources: HelmSource[];
  draft?: HelmDraft;
  quiz?: { q: string; a: string }[];
  steps?: string[];
  refused?: string;
  remaining?: number;
  limit?: number;
  mode?: 'demo' | 'provider';
  // Stage 3, Parts 6 and 7: how the answer was made, whether it was a saved one, and its trace (for thumbs).
  route?: 'cache' | 'rules' | 'small' | 'big' | 'tool' | 'guard' | 'locked';
  cached?: boolean;
  safeguarding?: boolean;
  trace_id?: string;
  // Part 8: a smart reminder to offer.
  followUp?: string;
  // Stage 4: a rich card, a multi-step plan, and the receipts after "Confirm all".
  card?: HelmCard;
  plan?: HelmPlan;
  receipts?: HelmStepReceipt[];
}
export interface HelmStatus { available: boolean; reason: string | null; limit: number; used: number; remaining: number }

export const HELM_ROLES: readonly HelmRole[] = ['parent', 'student', 'teacher', 'school_admin'];
export const isHelmRole = (r: Role | string | null | undefined): r is HelmRole => HELM_ROLES.includes(r as HelmRole);

/** The questions offered in the sheet, per role (only what that role may ask). */
export const SUGGESTED: Record<HelmRole, StringKey[]> = {
  parent: ['helm.q.parent.summary', 'helm.q.parent.homework', 'helm.q.parent.timetable', 'helm.q.parent.bus', 'helm.q.parent.explain', 'helm.q.parent.draft'],
  student: ['helm.q.student.due', 'helm.q.student.timetable', 'helm.q.student.tutor', 'helm.q.student.quiz'],
  teacher: ['helm.q.teacher.absent', 'helm.q.teacher.below', 'helm.q.teacher.comment', 'helm.q.teacher.quiz', 'helm.q.teacher.note'],
  school_admin: ['helm.q.admin.today', 'helm.q.admin.warning', 'helm.q.admin.bus', 'helm.q.admin.trend'],
};

/** "@Helm" typed in a notes or message box (a word on its own, any letter case). */
const MENTION = /(^|\s)@helm(?![\w-])/i;
export function hasMention(text: string): boolean {
  return MENTION.test(text);
}
/** The box's words with the "@Helm" taken out (once), so the box is left as it was. */
export function withoutMention(text: string): string {
  return text.replace(/(^|\s)@helm(?![\w-])[ \t]?/i, '$1');
}

/**
 * The colour for the key number, from the one shared grading function: a percentage by the
 * school's cut-offs (marks or attendance), or a band the server already worked out.
 */
export function keyColour(key: HelmKey | undefined, cutoffs: SchoolCutoffs): GradeColour | null {
  if (!key) return null;
  if (typeof key.percent === 'number') return gradeColour(key.percent, key.kind ?? 'grade', cutoffs);
  // The same solid colours through the shared function, with the Good / Watch / Support word.
  if (key.band) return { ...registrationColour(key.band === 'good' ? 'present' : key.band === 'watch' ? 'late' : 'absent'), word: BAND_WORD[key.band] };
  return null;
}

/** A source chip opens its screen only when this person may open that screen. */
export function sourceRoute(route: string, allowed: readonly string[]): string | null {
  // Stage 3: a document's chip carries which document and page (/school-info?doc=<id>#p4).
  const path = route.split(/[?#]/)[0]!;
  return allowed.some((a) => path === a || path.startsWith(`${a}/`)) ? route : null;
}

/** Where a draft goes, and the box it fills there. */
export function draftBox(kind: HelmDraft['kind']): string {
  return kind === 'report_comment' ? '#rep-comment' : kind === 'message' ? '#nm-body' : 'main textarea';
}

/** Puts words into a box the way typing would, so the screen's own state follows. Nothing is saved or sent. */
export function fillBox(el: HTMLTextAreaElement | HTMLInputElement, text: string): void {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, text);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Waits for the box on the next screen (up to `ms`), then fills it if it is still empty. */
export function placeDraft(selector: string, text: string, ms = 120_000): Promise<boolean> {
  return new Promise((resolve) => {
    const tryNow = () => {
      const el = document.querySelector<HTMLTextAreaElement>(selector);
      if (!el) return false;
      fillBox(el, el.value.trim() ? `${el.value.trim()}\n\n${text}` : text);
      el.focus({ preventScroll: false });
      return true;
    };
    if (tryNow()) return resolve(true);
    const obs = new MutationObserver(() => {
      if (tryNow()) {
        obs.disconnect();
        window.clearTimeout(timer);
        resolve(true);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
    const timer = window.setTimeout(() => {
      obs.disconnect();
      resolve(false);
    }, ms);
  });
}

/** The child a parent is looking at (the id Home keeps on this phone), if any. */
export function selectedChild(): string | null {
  try {
    return localStorage.getItem('sh.child');
  } catch {
    return null;
  }
}

export type AskResult = { ok: true; data: HelmAnswer } | { ok: false; error: 'stopped' | 'network' | 'rate_limited' | 'helm_off' | 'other'; detail?: string; reason?: string };

/** One question to the `helm` function, with the person's own sign-in. `signal` is the Stop button. */
export async function askHelm(body: { question: string; school_id: string; role: HelmRole; student_id?: string | null; tutor?: boolean;
                                /** Stage 4, Part D: the text of a notice, booklist or timetable to read (never kept). */
                                document?: { name: string; text: string; sample?: boolean } },
                              signal?: AbortSignal): Promise<AskResult> {
  let res: Response;
  try {
    const { data } = await supabase.auth.getSession();
    res = await fetch(`${supabaseBase}/functions/v1/helm`, {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json', apikey: supabaseAnon, Authorization: `Bearer ${data.session?.access_token ?? supabaseAnon}` },
      body: JSON.stringify(body),
    });
  } catch (e) {
    return { ok: false, error: (e as Error)?.name === 'AbortError' ? 'stopped' : 'network' };
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.ok) return { ok: true, data: data as unknown as HelmAnswer };
  if (res.status === 429) return { ok: false, error: 'rate_limited', detail: String(data.detail ?? '') };
  if (data.error === 'helm_off' || data.error === 'not_allowed') return { ok: false, error: 'helm_off', reason: String(data.reason ?? data.error) };
  return { ok: false, error: 'other' };
}

/** Stage 3, Part 3: Confirm or Cancel an action card, with the person's own sign-in. Stage 4: or "Confirm all" on a plan. */
export async function decideAction(body: { confirm?: string; cancel?: string; fields?: Record<string, string | boolean>; school_id: string; role: HelmRole;
  confirm_all?: string; steps?: { id: string; include: boolean; fields?: Record<string, string | boolean> }[]; cancel_all?: string }): Promise<AskResult> {
  let res: Response;
  try {
    const { data } = await supabase.auth.getSession();
    res = await fetch(`${supabaseBase}/functions/v1/helm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: supabaseAnon, Authorization: `Bearer ${data.session?.access_token ?? supabaseAnon}` },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: 'network' };
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.ok) return { ok: true, data: data as unknown as HelmAnswer };
  if (data.error === 'helm_off') return { ok: false, error: 'helm_off', reason: String(data.reason ?? '') };
  return { ok: false, error: 'other', detail: String(data.detail ?? '') };
}

/** May the button show? Asked once the screen has its content, so it never slows a screen down. */
// Whether the button shows is kept for this tab for a few minutes, so opening screen after screen
// (or reloading) does not ask the server each time. The server still checks every rule on every question.
const STATUS_KEY = 'sh-helm-status';
const STATUS_TTL_MS = 5 * 60 * 1000;
function statusKey(school: string, role: HelmRole, uid: string) { return `${STATUS_KEY}:${uid}:${school}:${role}`; }

export async function helmStatus(school: string, role: HelmRole): Promise<HelmStatus | null> {
  const uid = (await supabase.auth.getSession()).data.session?.user.id ?? '';
  const key = statusKey(school, role, uid);
  try {
    const hit = JSON.parse(sessionStorage.getItem(key) ?? 'null') as { at: number; s: HelmStatus } | null;
    if (hit && Date.now() - hit.at < STATUS_TTL_MS) return hit.s;
  } catch { /* no saved answer */ }
  const { data, error } = await supabase.rpc('helm_status', { p_school: school, p_role: role });
  if (error) return null;
  try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), s: data })); } catch { /* storage full or off */ }
  return data as HelmStatus;
}

/** Forget the saved answers (after an admin changes the Helm AI settings). */
export function forgetHelmStatus(): void {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k?.startsWith(STATUS_KEY)) sessionStorage.removeItem(k);
    }
  } catch { /* storage off */ }
}

// The sheet opens from the floating button and from "@Helm" typed in a box.
export interface OpenRequest {
  origin?: HTMLTextAreaElement | HTMLInputElement | null;
  /** Stage 3, Part 8: a question to ask at once (the morning brief). */
  ask?: string;
  /** Stage 4: the quick actions. New chat starts an empty conversation; Voice mode opens with the mic on. */
  fresh?: boolean;
  voice?: boolean;
}
const openers = new Set<(r: OpenRequest) => void>();
export function onHelmOpen(f: (r: OpenRequest) => void): () => void {
  openers.add(f);
  return () => openers.delete(f);
}
export function openHelm(r: OpenRequest = {}): void {
  openers.forEach((f) => f(r));
}

/** Stage 3, Part 7: thumbs up or down on one's own answer, with an optional reason (checked and logged on the server). */
export async function rateAnswer(trace: string, up: boolean, reason?: string): Promise<boolean> {
  const { error } = await supabase.rpc('helm_rate', { p_trace: trace, p_up: up, p_reason: reason ?? null });
  return !error;
}

// ---------------------------------------------------------------------------------------------
// Stage 3, Part 8: questions for the screen the person is on, and the offline queue.
// ---------------------------------------------------------------------------------------------
/** Extra suggested questions for the screen the sheet was opened on (the role's own list follows). */
export const SCREEN_SUGGESTED: { path: RegExp; roles: HelmRole[]; keys: StringKey[] }[] = [
  { path: /^\/(progress|marks)/, roles: ['parent', 'student'], keys: ['s3.q.whyWatch', 's3.q.studyPlan'] },
  { path: /^\/attendance/, roles: ['parent', 'student'], keys: ['s3.q.whatWatch'] },
  { path: /^\/fees/, roles: ['parent'], keys: ['s3.q.feeBalance'] },
  { path: /^\/(today|home|)$/, roles: ['parent', 'student', 'teacher', 'school_admin'], keys: ['s3.q.brief'] },
  { path: /^\/register/, roles: ['teacher'], keys: ['s3.q.followUp'] },
  { path: /^\/(overview|school-settings)/, roles: ['school_admin'], keys: ['s3.q.path'] },
];
export function screenSuggested(pathname: string, role: HelmRole): StringKey[] {
  return SCREEN_SUGGESTED.filter((x) => x.roles.includes(role) && x.path.test(pathname)).flatMap((x) => x.keys);
}

// Questions asked with no signal wait on this phone (only the question text, the school and role,
// never an answer) and are sent, in order, when the signal is back.
const QUEUE = 'sh.helm.queue';
export interface Queued { question: string; school_id: string; role: HelmRole; at: number }
export function queued(): Queued[] {
  try { const v = JSON.parse(localStorage.getItem(QUEUE) ?? '[]') as Queued[]; return Array.isArray(v) ? v.filter((q) => Date.now() - q.at < 86_400_000).slice(0, 5) : []; } catch { return []; }
}
export function enqueue(q: Omit<Queued, 'at'>): void {
  localStorage.setItem(QUEUE, JSON.stringify([...queued(), { ...q, at: Date.now() }].slice(-5)));
}
export function clearQueue(): void { localStorage.removeItem(QUEUE); }
