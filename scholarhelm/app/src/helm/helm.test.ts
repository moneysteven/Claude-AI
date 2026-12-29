// @Helm (29 December 2026): the helpers with no screen.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CUTOFFS } from '../lib/gradeColour';
import { EN } from '../lib/strings.en';
import { limitValue } from './HelmSettings';
import { askHelm, draftBox, fillBox, hasMention, isHelmRole, keyColour, onHelmOpen, openHelm, placeDraft, sourceRoute, SUGGESTED, withoutMention } from './helm';

afterEach(() => vi.restoreAllMocks());

describe('helm › "@Helm" typed in a box', () => {
  it('finds the word on its own, in any letter case', () => {
    expect(hasMention('@Helm')).toBe(true);
    expect(hasMention('Dear Miss Brown, @helm please help')).toBe(true);
    expect(hasMention('line one\n@HELM')).toBe(true);
    expect(hasMention('email@helm.example')).toBe(false);
    expect(hasMention('@Helmet')).toBe(false);
    expect(hasMention('Helm')).toBe(false);
  });
  it('takes the word back out, leaving the rest as it was', () => {
    expect(withoutMention('@Helm')).toBe('');
    expect(withoutMention('Dear Miss Brown, @Helm ')).toBe('Dear Miss Brown, ');
    expect(withoutMention('Hi @helm there')).toBe('Hi there');
  });
});

describe('helm › roles and questions', () => {
  it('is for parents, students, teachers and school admins only', () => {
    expect(['parent', 'student', 'teacher', 'school_admin'].every(isHelmRole)).toBe(true);
    expect(isHelmRole('ministry_viewer')).toBe(false);
    expect(isHelmRole(null)).toBe(false);
  });
  it('every suggested question has English words, in plain British English with no em dashes', () => {
    for (const keys of Object.values(SUGGESTED)) for (const k of keys) {
      expect(EN[k]).toBeTruthy();
      expect(EN[k]).not.toMatch(/\u2014/);
    }
    for (const [k, v] of Object.entries(EN)) if (k.startsWith('helm.')) expect(v, k).not.toMatch(/\u2014|seamless|empower|unlock|robust|leverage|actionable|data-driven/i);
  });
});

describe('helm › the key number, coloured by the shared grading function', () => {
  it('a percentage uses the school cut-offs for marks or attendance', () => {
    expect(keyColour({ text: '80%', percent: 80, kind: 'attendance' }, DEFAULT_CUTOFFS)?.band).toBe('good');
    expect(keyColour({ text: '62%', percent: 62 }, DEFAULT_CUTOFFS)?.band).toBe('watch');
    expect(keyColour({ text: '45%', percent: 45 }, DEFAULT_CUTOFFS)?.colour).toBe('var(--color-grade-support)');
    expect(keyColour({ text: '60%', percent: 60 }, { ...DEFAULT_CUTOFFS, grade: { good: 60, watch: 40 } })?.band).toBe('good');
  });
  it('a band from the server, or nothing', () => {
    expect(keyColour({ text: '2 pupils', band: 'support' }, DEFAULT_CUTOFFS)?.colour).toBe('var(--color-grade-support)');
    expect(keyColour({ text: '1', band: 'watch' }, DEFAULT_CUTOFFS)?.band).toBe('watch');
    expect(keyColour({ text: '2 pupils', band: 'support' }, DEFAULT_CUTOFFS)?.word).toBe('Support');
    expect(keyColour({ text: '3 items' }, DEFAULT_CUTOFFS)).toBeNull();
    expect(keyColour(undefined, DEFAULT_CUTOFFS)).toBeNull();
  });
});

describe('helm › sources and drafts', () => {
  it('a source opens its screen only when this person may open it', () => {
    expect(sourceRoute('/attendance', ['/today', '/attendance'])).toBe('/attendance');
    expect(sourceRoute('/messages/new', ['/messages'])).toBe('/messages/new');
    expect(sourceRoute('/early-warning', ['/today'])).toBeNull();
  });
  it('a draft goes into the box on its screen', () => {
    expect(draftBox('message')).toBe('#nm-body');
    expect(draftBox('report_comment')).toBe('#rep-comment');
    expect(draftBox('note')).toBe('main textarea');
  });
  it('fills a box the way typing would (nothing is saved or sent)', async () => {
    document.body.innerHTML = '<textarea id="nm-body"></textarea>';
    const box = document.querySelector('textarea')!;
    const seen: string[] = [];
    box.addEventListener('input', () => seen.push(box.value));
    fillBox(box, 'Dear teacher');
    expect(seen).toEqual(['Dear teacher']);
    box.value = '';
    document.body.innerHTML = '';
    const later = placeDraft('#rep-comment', 'A kind comment', 2000);
    const t = document.createElement('textarea');
    t.id = 'rep-comment';
    t.value = 'Started';
    document.body.append(t);
    expect(await later).toBe(true);
    expect(t.value).toBe('Started\n\nA kind comment');
    expect(await placeDraft('#nowhere', 'x', 10)).toBe(false);
  });
  it('the button and "@Helm" both open the one sheet', () => {
    const got: unknown[] = [];
    const off = onHelmOpen((r) => got.push(r.origin ?? null));
    openHelm();
    off();
    openHelm();
    expect(got).toEqual([null]);
  });
});

describe('helm › asking', () => {
  const body = { question: 'How is my child doing?', school_id: 's', role: 'parent' as const };
  it('a good answer, the daily limit, switched off, the Stop button and no signal', async () => {
    const reply = (status: number, data: unknown) => vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify(data), { status }));
    reply(200, { answer: 'Fine', sources: [] });
    expect(await askHelm(body)).toEqual({ ok: true, data: { answer: 'Fine', sources: [] } });
    reply(429, { error: 'rate_limited', detail: 'Try again tomorrow.' });
    expect(await askHelm(body)).toEqual({ ok: false, error: 'rate_limited', detail: 'Try again tomorrow.' });
    reply(403, { error: 'helm_off', reason: 'under_13' });
    expect(await askHelm(body)).toEqual({ ok: false, error: 'helm_off', reason: 'under_13' });
    reply(500, { error: 'error' });
    expect(await askHelm(body)).toEqual({ ok: false, error: 'other' });
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(Object.assign(new Error('stop'), { name: 'AbortError' }));
    expect(await askHelm(body)).toEqual({ ok: false, error: 'stopped' });
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('offline'));
    expect(await askHelm(body)).toEqual({ ok: false, error: 'network' });
  });
  it('the request goes to the helm function with the question, never with any key but the public one', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('{"answer":"x","sources":[]}', { status: 200 }));
    await askHelm({ ...body, tutor: true });
    const [url, init] = spy.mock.calls[0]!;
    expect(String(url)).toMatch(/\/functions\/v1\/helm$/);
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({ ...body, tutor: true });
  });
});

describe('helm › the daily limit box', () => {
  it('takes a whole number from 1 to 200', () => {
    expect(limitValue('30')).toBe(30);
    expect(limitValue(' 200 ')).toBe(200);
    expect(limitValue('0')).toBeNull();
    expect(limitValue('201')).toBeNull();
    expect(limitValue('2.5')).toBeNull();
    expect(limitValue('')).toBeNull();
  });
});
