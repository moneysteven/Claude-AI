// Helm AI (29 December 2026): the iOS-style glass bottom sheet with the chat, the suggested
// questions for this role, and a Stop button while it answers. Loaded only when first opened.
//
// Every answer: the key number first, coloured by the one shared grading function, short plain
// words, and where it came from ("From: Attendance, Christmas term"), which opens that screen.
// A draft (a message, a parent note, a report card comment) is only ever put into the box on
// its screen; the person checks it and taps that screen's own Save or Send. Helm AI saves nothing.
//
// Stage 4 (Friday 1 January 2027): the chat now lives in immersive mode (HelmImmersive.tsx: the full-screen
// glass sheet with the big living Helm), with voice mode (captions, hands-free), rich cards, the multi-step
// "Confirm all" checklist card, reading a notice from a text file (or the labelled sample), and Helm's
// reactions (thinking while it waits, done after Confirm, a head shake for a locked card, a flip for good news).
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowUp, AudioLines, BellPlus, CalendarPlus, Check, CircleCheck, Copy, FileText, ImagePlus, Lock, Mic, PenLine, Square, ThumbsDown, ThumbsUp, Volume2, X } from 'lucide-react';
import { Button, Toggle } from '../design';
import { useCutoffs } from '../lib/cutoffs';
import { t, tn } from '../lib/i18n';
import { allowedPaths, navFor } from '../lib/nav';
import { useSchoolKind } from '../lib/schoolKind';
import {
  askHelm, clearQueue, decideAction, draftBox, enqueue, fillBox, keyColour, placeDraft, queued, rateAnswer, screenSuggested, selectedChild, sourceRoute, SUGGESTED,
  type HelmAction, type HelmAnswer, type HelmPlan, type HelmReceipt, type HelmRole, type HelmStatus, type HelmStepReceipt, type OpenRequest,
} from './helm';
import { HelmImmersive } from './HelmImmersive';
import { AnswerVisual, RingKey } from './HelmCards';
import { helmGlance, helmLevel, helmMode, helmReact } from './character/bus';
import type { HelmEngine } from './character/engine';
import { getLook, type Look } from './character/look';
import { downloadIcs } from './ics';
import { readDocument, SAMPLE_NOTICE, type ReadDoc } from './reading';

type Turn = { id: number; who: 'me'; text: string } | { id: number; who: 'helm'; answer: HelmAnswer } | { id: number; who: 'note'; text: string };

// Stage 3, Part 8: the device's own speech recognition (hold to talk) and speech (read aloud), where it has them.
type Recogniser = { lang: string; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const Recognition = typeof window !== 'undefined'
  ? ((window as unknown as { SpeechRecognition?: new () => Recogniser; webkitSpeechRecognition?: new () => Recogniser }).SpeechRecognition
    ?? (window as unknown as { webkitSpeechRecognition?: new () => Recogniser }).webkitSpeechRecognition) : undefined;
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

/** Speaks with the voice and speed chosen in Customise (the device's own voices). */
export function speak(text: string, on: { boundary?: () => void; end?: () => void } = {}, look: Look = getLook()): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-JM';
  u.rate = look.rate;
  const v = look.voice ? window.speechSynthesis.getVoices?.().find((x) => x.name === look.voice) : undefined;
  if (v) { u.voice = v; u.lang = v.lang; }
  u.onboundary = () => on.boundary?.();
  u.onend = () => on.end?.();
  u.onerror = () => on.end?.();
  window.speechSynthesis.speak(u);
  return u;
}

/** Good news for the flip and confetti: a Good mark, 100% attendance, or a merit given. */
function goodNews(a: HelmAnswer): 'good' | null {
  if (a.locked || a.refused || a.action) return null;
  if (a.key?.kind === 'attendance' && a.key.percent === 100) return 'good';
  if (a.key?.kind === 'grade' && a.key.band === 'good') return 'good';
  if (a.key?.kind === 'grade' && typeof a.key.percent === 'number' && a.key.percent >= 85) return 'good';
  return null;
}

type Voice = { on: boolean; state: 'idle' | 'listening' | 'thinking' | 'speaking'; me: string; helm: string };

export default function HelmSheet({ open, role, school, schoolName, origin, status, first, how, look, onStatus, onPlaced, onClose }: {
  open: boolean; role: HelmRole; school: string; schoolName: string; origin: OpenRequest['origin']; status: HelmStatus; first?: { text: string; n: number } | null;
  how?: { fresh?: boolean; voice?: boolean; n: number }; look: Look;
  onStatus: (remaining: number) => void; onPlaced: () => void; onClose: () => void;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [tutor, setTutor] = useState(false);
  const [remaining, setRemaining] = useState(status.remaining);
  // Stage 3, Part 3: the label under the name reads "Agent" while a tool runs (and after one has run
  // for the latest answer), "Assistant" otherwise.
  const [working, setWorking] = useState(false);
  const lastHelm = [...turns].reverse().find((x) => x.who === 'helm');
  const agent = working || (lastHelm?.who === 'helm' && lastHelm.answer.agent === true);
  const stopper = useRef<AbortController | null>(null);
  const seq = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const kind = useSchoolKind(school);
  const allowed = useMemo(() => [...allowedPaths(role), ...navFor(role, kind).map((n) => n.to)], [role, kind]);

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [turns, busy]);
  // Stage 4: Helm thinks while it waits, and glances down at each new message.
  useEffect(() => { if (!voice.on) helmMode(busy ? 'thinking' : 'idle'); }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (turns.length) helmGlance(0, 1); }, [turns.length]);
  useEffect(() => () => { helmMode('idle'); }, []);
  const bigHelm = useRef<HelmEngine | null>(null);
  useEffect(() => () => stopper.current?.abort(), []);
  const { pathname } = useLocation();
  const chips = useMemo(() => [...new Set([...screenSuggested(pathname, role), ...SUGGESTED[role]])], [pathname, role]);

  // Part 8: the morning brief (or another question the app opened Helm AI with) is asked at once.
  const askedFirst = useRef(0);
  useEffect(() => {
    if (!open || !first || askedFirst.current === first.n) return;
    askedFirst.current = first.n;
    void ask(first.text);
  }, [open, first]); // eslint-disable-line react-hooks/exhaustive-deps

  // Part 8: questions asked with no signal wait here and go when the signal is back.
  const [waiting, setWaiting] = useState(() => queued().filter((q) => q.school_id === school && q.role === role).length);
  useEffect(() => {
    const send = () => {
      const mine = queued().filter((q) => q.school_id === school && q.role === role);
      if (!mine.length) return;
      clearQueue();
      setWaiting(0);
      void (async () => { for (const q of mine) await ask(q.question); })();
    };
    window.addEventListener('online', send);
    if (navigator.onLine) send();
    return () => window.removeEventListener('online', send);
  }, [school, role]); // eslint-disable-line react-hooks/exhaustive-deps

  // Part 8: hold to talk.
  const [listening, setListening] = useState(false);
  const rec = useRef<Recogniser | null>(null);
  function talk(start: boolean) {
    if (!Recognition) return;
    if (!start) { rec.current?.stop(); return; }
    const r = new Recognition();
    r.lang = 'en-JM'; r.interimResults = false;
    r.onresult = (e) => { const text = Array.from(e.results).map((x) => x[0]?.transcript ?? '').join(' ').trim(); if (text) setQuestion(text); };
    r.onend = () => { setListening(false); rec.current = null; };
    r.onerror = () => { setListening(false); rec.current = null; };
    rec.current = r; setListening(true);
    try { r.start(); } catch { setListening(false); }
  }

  async function ask(text: string, document?: ReadDoc): Promise<HelmAnswer | null> {
    const q = text.trim();
    if (!q || busy) return null;
    setQuestion('');
    setTurns((ts) => [...ts, { id: ++seq.current, who: 'me', text: document ? `${q} (${document.name})` : q }]);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (!document) { enqueue({ question: q, school_id: school, role }); setWaiting((n) => n + 1); }
      setTurns((ts) => [...ts, { id: ++seq.current, who: 'note', text: t('s3.wait') }]);
      return null;
    }
    setBusy(true);
    const ctl = new AbortController();
    stopper.current = ctl;
    const r = await askHelm({ question: q, school_id: school, role, student_id: role === 'parent' ? selectedChild() : null, tutor: role === 'student' && tutor,
      ...(document ? { document } : {}) }, ctl.signal);
    stopper.current = null;
    setBusy(false);
    if (r.ok) {
      setTurns((ts) => [...ts, { id: ++seq.current, who: 'helm', answer: r.data }]);
      if (typeof r.data.remaining === 'number') {
        setRemaining(r.data.remaining);
        onStatus(r.data.remaining);
      }
      // Stage 4, Part 3: a head shake for a locked or refused answer, a flip with confetti for good news.
      if (r.data.locked || (r.data.refused && r.data.refused !== 'not_found')) helmReact('error');
      else if (goodNews(r.data)) helmReact('celebrate', 'good');
      return r.data;
    }
    const note = r.error === 'stopped' ? t('helm.stopped') : r.error === 'rate_limited' ? (r.detail || t('helm.err.limit'))
      : r.error === 'helm_off' ? t('helm.err.off') : r.error === 'network' ? t('helm.err.network') : t('helm.err.other');
    if (r.error === 'rate_limited') { setRemaining(0); onStatus(0); }
    if (r.error === 'network') { if (!document) { enqueue({ question: q, school_id: school, role }); setWaiting((n) => n + 1); } setTurns((ts) => [...ts, { id: ++seq.current, who: 'note', text: t('s3.wait') }]); return null; }
    if (r.error !== 'stopped') helmReact('error');
    setTurns((ts) => [...ts, { id: ++seq.current, who: 'note', text: note }]);
    return null;
  }

  // Stage 4, the quick actions: New chat starts empty; Voice mode opens with the mic on.
  const howSeen = useRef(0);
  useEffect(() => {
    if (!open || !how || how.n === howSeen.current) return;
    howSeen.current = how.n;
    if (how.fresh) { stopper.current?.abort(); setTurns([]); }
    if (how.voice) startVoice();
  }, [open, how]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stage 4, Part C: voice mode. The device's speech recognition listens (captions show the words as they
  // come), Helm AI answers, and the answer is read aloud with the chosen voice (captions again); then it
  // listens again, hands-free, until End voice mode. Nothing is recorded or sent except the words.
  const [voice, setVoice] = useState<Voice>({ on: false, state: 'idle', me: '', helm: '' });
  const voiceOn = useRef(false);
  const vrec = useRef<Recogniser | null>(null);
  const asking = useRef(false);
  function setVoiceState(state: Voice['state']) {
    setVoice((v) => ({ ...v, state }));
    helmMode(state === 'idle' ? 'idle' : state);
  }
  function listenOnce() {
    // One listener at a time, and never while an answer is on its way (a second tap, or the end of reading aloud).
    if (!Recognition || !voiceOn.current || vrec.current || asking.current) return;
    const r = new Recognition();
    r.lang = 'en-JM'; r.interimResults = true;
    let heard = '';
    r.onresult = (e) => { heard = Array.from(e.results).map((x) => x[0]?.transcript ?? '').join(' ').trim(); setVoice((v) => ({ ...v, me: heard })); };
    r.onend = () => {
      vrec.current = null;
      if (!voiceOn.current) return;
      if (!heard) { setVoiceState('idle'); return; }
      setVoiceState('thinking');
      asking.current = true;
      void ask(heard).then((a) => {
        asking.current = false;
        if (!voiceOn.current) return;
        const said = a ? [a.key?.text, a.answer].filter(Boolean).join('. ') : t('helm.err.other');
        setVoice((v) => ({ ...v, helm: said }));
        if (!canSpeak) { listenAgain(); return; }
        setVoiceState('speaking');
        speak(said, { boundary: () => helmLevel(0.9), end: () => listenAgain() });
      });
    };
    r.onerror = () => { vrec.current = null; if (voiceOn.current) setVoiceState('idle'); };
    vrec.current = r;
    setVoice((v) => ({ ...v, me: '' }));
    setVoiceState('listening');
    try { r.start(); } catch { setVoiceState('idle'); }
  }
  function listenAgain() { if (voiceOn.current) listenOnce(); }
  function startVoice() {
    if (!Recognition) return;
    voiceOn.current = true;
    setVoice({ on: true, state: 'idle', me: '', helm: '' });
    listenOnce();
  }
  function endVoice() {
    voiceOn.current = false;
    vrec.current?.stop();
    if (canSpeak) window.speechSynthesis.cancel();
    setVoice({ on: false, state: 'idle', me: '', helm: '' });
    helmMode('idle');
  }
  useEffect(() => { if (!open && voiceOn.current) endVoice(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stage 4, Part D: read a notice, booklist or timetable. A text file is read on this phone; a photo or PDF
  // cannot be read without the AI service yet, so the person is told so and can try the labelled sample.
  // Nothing is kept: the words are sent once with the question and not saved.
  const [docNote, setDocNote] = useState<string | null>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  async function pickFile(f: File | undefined) {
    setDocNote(null);
    if (!f) return;
    const got = await readDocument(f, role);
    if (!got.ok) { setDocNote(t(got.reason === 'photo_student' ? 's4.doc.noPhotosStudent' : got.reason === 'too_big' ? 's4.doc.tooBig' : got.reason === 'empty' ? 's4.doc.empty' : 's4.doc.needsService')); return; }
    void ask(t('s4.doc.ask'), got.doc);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void ask(question);
  }

  const navigate = useNavigate();
  function putDraft(kindOf: NonNullable<HelmAnswer['draft']>['kind'], text: string, target: string | null) {
    if (origin && origin.isConnected) {
      // Opened by "Helm AI" typed in a box: the draft goes back into that box.
      fillBox(origin, origin.value.trim() ? `${origin.value.trim()}\n\n${text}` : text);
      onClose();
      window.setTimeout(() => origin.focus(), 320);
      onPlaced();
      return;
    }
    const to = target ? sourceRoute(target, allowed) : null;
    if (!to) return;
    onClose();
    navigate(to);
    void placeDraft(draftBox(kindOf), text).then((placed) => { if (placed) onPlaced(); });
  }

  return (
    <HelmImmersive open={open} title={schoolName ? t('helm.sheetTitle', { school: schoolName }) : t('helm.sheetTitleBare')} onClose={onClose}
      look={look} name={schoolName} engineRef={bigHelm}
      subtitle={<span data-helm-label={agent ? 'agent' : 'assistant'}>{agent ? t('helm.label.agent') : t('helm.label.assistant')}</span>}
      overlay={voice.on && (
        <section className="sh-helm-voice" aria-label={t('s4.voice.title')} data-helm-voice={voice.state}>
          <p className="sh-helm-voice-state" role="status">{t(`s4.voice.${voice.state}`)}</p>
          {voice.me && <p className="sh-helm-caption" data-who="me" data-helm-caption="me">{voice.me}</p>}
          {voice.helm && <p className="sh-helm-caption" data-helm-caption="helm" aria-live="polite">{voice.helm}</p>}
          <div className="sh-helm-voice-row">
            <button type="button" className="sh-helm-voice-mic" aria-pressed={voice.state === 'listening'} data-helm-voice-mic=""
              aria-label={voice.state === 'listening' ? t('s4.voice.stopListening') : t('s4.voice.talk')}
              onClick={() => { if (voice.state === 'listening') vrec.current?.stop(); else if (voice.state !== 'thinking') { if (canSpeak) window.speechSynthesis.cancel(); listenOnce(); } }}>
              <Mic aria-hidden="true" className="size-7" strokeWidth={2.2} />
            </button>
            <button type="button" className="sh-helm-voice-end" onClick={endVoice} data-helm-voice-end="">{t('s4.voice.end')}</button>
          </div>
        </section>
      )}
      footer={
        <div className="w-full space-y-4" data-helm-sheet="">
          {role === 'student' && <Toggle label={t('helm.tutor')} help={t('helm.tutorHelp')} checked={tutor} onChange={setTutor} />}
          <form onSubmit={submit} className="flex items-end gap-2">
            <label htmlFor="helm-q" className="sr-only">{t('helm.askLabel')}</label>
            <input id="helm-q" type="text" value={question} maxLength={500} autoComplete="off" enterKeyHint="send"
              onChange={(e) => setQuestion(e.currentTarget.value)} placeholder={t('helm.askPlaceholder')} disabled={remaining <= 0}
              className="sh-helm-input min-h-11 min-w-0 flex-1 rounded-full border border-ink-500 bg-white px-4 text-body focus:border-2 focus:border-helm" />
            <input ref={fileIn} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" data-helm-file=""
              accept={role === 'student' ? '.txt,text/plain' : '.txt,text/plain,image/*,application/pdf'} onChange={(e) => { void pickFile(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
            {!busy && (
              <button type="button" className="sh-helm-round sh-helm-mic" aria-label={t('s4.doc.add')} data-helm-attach="" onClick={() => fileIn.current?.click()}>
                {role === 'student' ? <FileText aria-hidden="true" className="size-5" strokeWidth={2} /> : <ImagePlus aria-hidden="true" className="size-5" strokeWidth={2} />}
              </button>
            )}
            {Recognition && !busy && !voice.on && (
              <button type="button" className="sh-helm-round sh-helm-voice-open" aria-label={t('s4.voice.open')} data-helm-voice-open="" onClick={startVoice}>
                <AudioLines aria-hidden="true" className="size-5" strokeWidth={2} />
              </button>
            )}
            {Recognition && !busy && (
              <button type="button" className="sh-helm-round sh-helm-mic" aria-label={listening ? t('s3.voice.listening') : t('s3.voice.hold')} aria-pressed={listening} data-helm-mic=""
                onPointerDown={(e) => { e.preventDefault(); talk(true); }} onPointerUp={() => talk(false)} onPointerLeave={() => listening && talk(false)}
                onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !listening) { e.preventDefault(); talk(true); } }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') talk(false); }}>
                <Mic aria-hidden="true" className="size-5" strokeWidth={2.2} />
              </button>
            )}
            {busy ? (
              <button type="button" onClick={() => stopper.current?.abort()} data-helm-stop="" aria-label={t('helm.stop')}
                className="sh-helm-round sh-helm-stop"><Square aria-hidden="true" className="size-4" fill="currentColor" /></button>
            ) : (
              <button type="submit" disabled={!question.trim() || remaining <= 0} aria-label={t('helm.ask')}
                className="sh-helm-round sh-helm-send"><ArrowUp aria-hidden="true" className="size-5" strokeWidth={2.5} /></button>
            )}
          </form>
          {docNote && (
            <div className="sh-helm-note space-y-2" role="status" data-helm-doc-note="">
              <p>{docNote}</p>
              <Button variant="secondary" icon={FileText} onClick={() => { setDocNote(null); void ask(t('s4.doc.ask'), SAMPLE_NOTICE); }} data-helm-sample="">{t('s4.doc.useSample')}</Button>
            </div>
          )}
          <p className="text-caption text-ink-600" data-helm-left="">{tn('helm.left', Math.max(remaining, 0))}</p>
        </div>
      }>
      <div className="space-y-4" data-helm-sheet="" data-helm-role={role}>
        {turns.length === 0 && <p className="text-subhead text-ink-600">{t('helm.intro')}</p>}
        {remaining <= 0 && <p className="sh-helm-note" role="status" data-helm-limit="">{t('helm.err.limit')}</p>}
        {waiting > 0 && <p className="sh-helm-note" role="status" data-helm-waiting="">{tn('s3.waiting', waiting)}</p>}
        {(turns.length === 0 || !busy) && (
          <section aria-labelledby="helm-suggested">
            <h3 id="helm-suggested" className="mb-2 text-caption font-semibold uppercase tracking-wide text-ink-600">{t('helm.suggested')}</h3>
            <ul className="flex flex-wrap gap-2">
              {chips.map((k) => (
                <li key={k}>
                  <button type="button" onClick={() => void ask(t(k))} disabled={busy || remaining <= 0} className="sh-helm-chip">{t(k)}</button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <ol className="space-y-4" aria-live="polite" aria-busy={false}>
          {turns.map((turn) => (
            <li key={turn.id}>
              {turn.who === 'me' && <p className="sh-helm-me"><span className="sr-only">{t('helm.you')}: </span>{turn.text}</p>}
              {turn.who === 'note' && <p className="sh-helm-note" role="status">{turn.text}</p>}
              {turn.who === 'helm' && <AnswerCard answer={turn.answer} allowed={allowed} onSource={onClose} onUseDraft={putDraft} canPlace={!!origin}
                school={school} role={role} onWorking={setWorking} onAsk={(q) => void ask(q)} />}
            </li>
          ))}
          {busy && <li><p className="sh-helm-note sh-helm-thinking" data-helm-thinking="">{t('helm.thinking')}</p></li>}
        </ol>
        <div ref={end} />
      </div>
    </HelmImmersive>
  );
}

function AnswerCard({ answer, allowed, onSource, onUseDraft, canPlace, school, role, onWorking, onAsk }: {
  answer: HelmAnswer; allowed: string[]; onSource: () => void; canPlace: boolean; school: string; role: HelmRole; onWorking: (on: boolean) => void; onAsk: (q: string) => void;
  onUseDraft: (kind: NonNullable<HelmAnswer['draft']>['kind'], text: string, target: string | null) => void;
}) {
  if (answer.locked) return <LockedCard answer={answer} />;
  const cutoffs = useCutoffs();
  const colour = keyColour(answer.key, cutoffs);
  // The words' shade, falling back to the solid fill where the build left the Day -ink token out.
  const ink = colour ? colour.ink.replace(/\)$/, `, ${colour.colour})`) : undefined;
  const [draft, setDraft] = useState(answer.draft?.text ?? '');
  const [copied, setCopied] = useState(false);
  const target = answer.draft?.target ? sourceRoute(answer.draft.target, allowed) : null;
  return (
    <article className="sh-helm-answer" data-helm-answer="" data-refused={answer.refused ?? undefined}>
      {answer.key && (
        <p className="sh-helm-key" data-helm-key="" data-band={colour?.band}>
          {colour && typeof answer.key.percent === 'number' ? <RingKey percent={answer.key.percent} colour={colour.colour} />
            : colour && <span aria-hidden="true" className="sh-helm-dot" style={{ background: colour.colour }} />}
          <span className="text-title-sm font-bold" style={ink ? { color: ink } : undefined}>{answer.key.text}</span>
          {colour && <span className="text-caption font-semibold" style={{ color: ink }}>{colour.word}</span>}
        </p>
      )}
      <p className="whitespace-pre-line">{answer.answer}</p>
      {answer.card && <AnswerVisual card={answer.card} allowed={allowed} onSource={onSource} />}
      {answer.plan && <PlanCard plan={answer.plan} school={school} role={role} allowed={allowed} onSource={onSource} onWorking={onWorking} />}
      {answer.action && <ActionCard action={answer.action} school={school} role={role} allowed={allowed} onSource={onSource} onWorking={onWorking} onAsk={onAsk} />}
      {answer.followUp && <FollowUp text={answer.followUp} onAsk={onAsk} />}
      {answer.steps && answer.steps.length > 0 && (
        <ol className="list-decimal space-y-1 pl-6" data-helm-steps="">{answer.steps.map((s) => <li key={s}>{s.replace(/^Step \d+:\s*/, '')}</li>)}</ol>
      )}
      {answer.quiz && answer.quiz.length > 0 && (
        <ol className="space-y-2" data-helm-quiz="">
          {answer.quiz.map((q, i) => (
            <li key={q.q}>
              <p className="font-semibold">{i + 1}. {q.q}</p>
              <details className="sh-helm-reveal"><summary>{t('helm.quizShow')}</summary><p>{q.a}</p></details>
            </li>
          ))}
        </ol>
      )}
      {answer.draft && answer.draft.kind !== 'quiz' && (
        <div className="sh-helm-draft" data-helm-draft={answer.draft.kind}>
          <p className="flex items-center gap-2 font-semibold"><PenLine aria-hidden="true" className="size-4" />{t('helm.draftTitle')}</p>
          <label className="sr-only" htmlFor={`helm-d-${answer.draft.kind}`}>{t('helm.draftLabel')}</label>
          <textarea id={`helm-d-${answer.draft.kind}`} rows={5} maxLength={2000} value={draft} onChange={(e) => setDraft(e.currentTarget.value)}
            className="block w-full rounded-control border border-ink-500 bg-white p-4 text-body focus:border-2 focus:border-helm" />
          <p className="text-caption text-ink-600">{t('helm.draftNote')}</p>
          <div className="flex flex-wrap gap-2">
            {(canPlace || target) && <Button icon={PenLine} onClick={() => onUseDraft(answer.draft!.kind, draft, answer.draft!.target)} data-helm-use="">{t('helm.draftUse')}</Button>}
            <Button variant="secondary" icon={Copy} onClick={() => { void navigator.clipboard?.writeText(draft).then(() => setCopied(true), () => undefined); }}>
              {copied ? t('helm.draftCopied') : t('helm.draftCopy')}
            </Button>
          </div>
        </div>
      )}
      {answer.sources.length > 0 && (
        <ul className="flex flex-wrap gap-2" data-helm-sources="">
          {answer.sources.map((s) => {
            const to = sourceRoute(s.route, allowed);
            return (
              <li key={s.label + s.route}>
                {to ? (
                  <Link to={to} onClick={onSource} className="sh-helm-source" aria-label={t('helm.openSource', { label: s.label })}>{t('helm.from', { label: s.label })}</Link>
                ) : (
                  <span className="sh-helm-source sh-helm-source-plain">{t('helm.from', { label: s.label })}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!answer.action && !answer.plan && (canSpeak || answer.trace_id) && (
        <div className="flex items-start gap-1">
          {canSpeak && <ReadAloud text={[answer.key?.text, answer.answer, ...(answer.steps ?? [])].filter(Boolean).join('. ')} />}
          {answer.trace_id && <div className="min-w-0 flex-1"><Rate trace={answer.trace_id} /></div>}
        </div>
      )}
    </article>
  );
}

// Stage 3, Part 8: a smart reminder, offered after an answer or a confirmed action. It asks the question,
// which comes back as its own confirm card: nothing is set without a tap on Confirm.
function FollowUp({ text, onAsk }: { text: string; onAsk: (q: string) => void }) {
  return <button type="button" className="sh-helm-chip" data-helm-followup="" onClick={() => onAsk(text)}><BellPlus aria-hidden="true" className="mr-2 inline size-4" />{text}</button>;
}

// Stage 3, Part 8: read the answer aloud with the device's own voice.
function ReadAloud({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => () => { if (on) window.speechSynthesis.cancel(); }, [on]);
  function toggle() {
    window.speechSynthesis.cancel();
    if (on) { setOn(false); return; }
    setOn(true);
    helmMode('speaking');
    speak(text, { boundary: () => helmLevel(0.9), end: () => { setOn(false); helmMode('idle'); } });
  }
  return (
    <button type="button" className="sh-helm-thumb" aria-pressed={on} onClick={toggle} data-helm-read="" aria-label={on ? t('s3.voice.stopReading') : t('s3.voice.read')}>
      <Volume2 aria-hidden="true" className="size-5" strokeWidth={2} />
    </button>
  );
}

// Stage 3, Part 7: thumbs up or down on the answer, and after a thumbs down an optional reason.
function Rate({ trace }: { trace: string }) {
  const [vote, setVote] = useState<'up' | 'down' | null>(null);
  const [reason, setReason] = useState('');
  const [said, setSaid] = useState<'thanks' | 'failed' | null>(null);
  async function send(up: boolean, why?: string) {
    setVote(up ? 'up' : 'down');
    const ok = await rateAnswer(trace, up, why);
    setSaid(ok ? (up || why !== undefined ? 'thanks' : null) : 'failed');
  }
  return (
    <div className="space-y-2" data-helm-rate="">
      <div className="sh-helm-rate">
        <button type="button" className="sh-helm-thumb" aria-pressed={vote === 'up'} aria-label={t('s3.rate.up')} onClick={() => void send(true)} data-helm-thumb="up">
          <ThumbsUp aria-hidden="true" className="size-5" strokeWidth={2} />
        </button>
        <button type="button" className="sh-helm-thumb" aria-pressed={vote === 'down'} aria-label={t('s3.rate.down')} onClick={() => void send(false)} data-helm-thumb="down">
          <ThumbsDown aria-hidden="true" className="size-5" strokeWidth={2} />
        </button>
        {said && <span className="text-caption text-ink-600" role="status">{said === 'thanks' ? t('s3.rate.thanks') : t('s3.rate.failed')}</span>}
      </div>
      {vote === 'down' && said !== 'thanks' && (
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void send(false, reason.trim()); }}>
          <label htmlFor={`why-${trace}`} className="sr-only">{t('s3.rate.why')}</label>
          <input id={`why-${trace}`} type="text" value={reason} maxLength={300} placeholder={t('s3.rate.why')} onChange={(e) => setReason(e.currentTarget.value)}
            className="min-h-11 min-w-0 flex-1 rounded-full border border-ink-500 bg-white px-4 text-body focus:border-2 focus:border-helm" data-helm-why="" />
          <Button variant="secondary" type="submit">{t('s3.rate.send')}</Button>
        </form>
      )}
    </div>
  );
}

// Stage 3, Part 4: someone else's child, class or school. It says so and shows nothing else.
function LockedCard({ answer }: { answer: HelmAnswer }) {
  const title = answer.locked === 'class' ? t('s3.lock.class') : answer.locked === 'school' ? t('s3.lock.school') : answer.locked === 'family' ? t('s3.lock.family') : t('s3.lock.child');
  return (
    <article className="sh-helm-answer sh-helm-locked" data-helm-answer="" data-helm-locked={answer.locked} data-refused={answer.refused ?? undefined}>
      <p className="flex items-center gap-2 font-semibold"><Lock aria-hidden="true" className="size-5" strokeWidth={2.2} />{title}</p>
      <p className="text-subhead text-ink-600">{t('s3.lock.body')}</p>
    </article>
  );
}

// Stage 3, Part 3: the glass confirm card. Nothing is saved until Confirm; then the receipt shows here.
type Phase = { at: 'ask' } | { at: 'working' } | { at: 'done'; receipt: HelmReceipt } | { at: 'cancelled' } | { at: 'failed'; text: string };
function ActionCard({ action, school, role, allowed, onSource, onWorking, onAsk }: {
  action: HelmAction; school: string; role: HelmRole; allowed: string[]; onSource: () => void; onWorking: (on: boolean) => void; onAsk: (q: string) => void;
}) {
  const [phase, setPhase] = useState<Phase>({ at: 'ask' });
  const [values, setValues] = useState<Record<string, string | boolean>>(() =>
    Object.fromEntries((action.fields ?? []).map((f) => [f.name, f.kind === 'check' ? false : (f.value ?? '')])));
  const [problem, setProblem] = useState<string | null>(null);
  const filled = (action.fields ?? []).every((f) => !f.required || (f.kind === 'check' ? values[f.name] === true : String(values[f.name] ?? '').trim().length > 1));

  async function go(confirm: boolean) {
    setProblem(null);
    if (confirm && !filled) { setProblem(t('s3.act.required')); return; }
    setPhase({ at: 'working' });
    onWorking(true);
    const r = await decideAction(confirm ? { confirm: action.id, fields: values, school_id: school, role } : { cancel: action.id, school_id: school, role });
    onWorking(false);
    if (!r.ok) { setPhase({ at: 'ask' }); setProblem(r.error === 'network' ? t('s3.act.network') : r.detail || t('helm.err.other')); return; }
    if (!confirm) { setPhase({ at: 'cancelled' }); return; }
    if (r.data.receipt) { setPhase({ at: 'done', receipt: r.data.receipt }); helmReact(action.tool === 'merit' ? 'celebrate' : 'done', 'good'); }
    else { setPhase({ at: 'failed', text: r.data.answer }); helmReact('error'); }
  }

  if (phase.at === 'done') {
    const to = phase.receipt.link ? sourceRoute(phase.receipt.link.route, allowed) : null;
    return (
      <div className="sh-helm-receipt" data-helm-receipt="" role="status">
        <p className="flex items-center gap-2 font-semibold"><CircleCheck aria-hidden="true" className="sh-helm-receipt-icon size-5" strokeWidth={2.2} />{t('s3.act.done')}</p>
        <p data-helm-receipt-text="">{phase.receipt.text} · {phase.receipt.at}</p>
        {to && <Link to={to} onClick={onSource} className="sh-helm-source" aria-label={t('helm.openSource', { label: phase.receipt.link!.label })}>{phase.receipt.link!.label}</Link>}
        {phase.receipt.ics && phase.receipt.ics.length > 0 && <IcsButton events={phase.receipt.ics} />}
        {phase.receipt.followUp && <FollowUp text={phase.receipt.followUp} onAsk={onAsk} />}
      </div>
    );
  }
  if (phase.at === 'cancelled') return <p className="sh-helm-note" role="status" data-helm-cancelled="">{t('s3.act.cancelled')}</p>;
  if (phase.at === 'failed') return <p className="sh-helm-note" role="alert" data-helm-failed=""><b>{t('s3.act.failed')}:</b> {phase.text}</p>;
  const busy = phase.at === 'working';
  const noteTo = action.link ? sourceRoute(action.link.route, allowed) : null;
  return (
    <section className="sh-helm-action sh-glass" data-helm-action={action.tool} data-risk={action.risk} aria-labelledby={`act-${action.id}`}>
      <p className="text-caption font-semibold uppercase tracking-wide text-ink-600">{t('s3.act.heading')}</p>
      <h3 id={`act-${action.id}`} className="text-headline font-semibold">{action.title}</h3>
      <ul className="space-y-1" data-helm-action-lines="">{action.lines.map((l) => <li key={l}>{l}</li>)}</ul>
      {action.risk === 'high' && <p className="text-caption font-semibold text-ink-600" data-helm-high="">{t('s3.act.high')}</p>}
      {(action.fields ?? []).map((f) => f.kind === 'check' ? (
        <label key={f.name} className="flex min-h-11 items-start gap-3" data-helm-field={f.name}>
          <input type="checkbox" className="mt-1 size-5 flex-none" checked={values[f.name] === true} disabled={busy}
            onChange={(e) => { const v = e.currentTarget.checked; setValues((x) => ({ ...x, [f.name]: v })); }} />
          <span>{f.label}</span>
        </label>
      ) : (
        <div key={f.name} data-helm-field={f.name}>
          <label htmlFor={`act-${action.id}-${f.name}`} className="mb-1 block text-caption font-semibold text-ink-600">{f.label}</label>
          <input id={`act-${action.id}-${f.name}`} type="text" value={String(values[f.name] ?? '')} maxLength={f.kind === 'name' ? 80 : 1000} disabled={busy}
            autoComplete={f.kind === 'name' ? 'name' : 'off'} onChange={(e) => { const v = e.currentTarget.value; setValues((x) => ({ ...x, [f.name]: v })); }}
            className="min-h-11 w-full rounded-control border border-ink-500 bg-white px-4 text-body focus:border-2 focus:border-helm" />
        </div>
      ))}
      {action.note && (
        <p className="text-caption text-ink-600">{action.note}{noteTo && <> <Link to={noteTo} onClick={onSource} className="font-semibold text-accent underline">{action.link!.label}</Link></>}</p>
      )}
      <p className="text-caption text-ink-600">{t('s3.act.nothingYet', { confirm: action.confirm })}</p>
      {problem && <p className="text-caption font-semibold" role="alert" data-helm-action-problem="">{problem}</p>}
      <div className="flex flex-wrap gap-2">
        <Button icon={Check} onClick={() => void go(true)} disabled={busy} data-helm-confirm="">{busy ? t('s3.act.working') : action.confirm}</Button>
        <Button variant="secondary" icon={X} onClick={() => void go(false)} disabled={busy} data-helm-cancel="">{t('s3.act.cancel')}</Button>
      </div>
    </section>
  );
}

// Stage 4, Part D: the calendar file from a confirmed "Add to my calendar".
function IcsButton({ events }: { events: NonNullable<HelmReceipt['ics']> }) {
  return <Button variant="secondary" icon={CalendarPlus} onClick={() => downloadIcs(events)} data-helm-ics="">{t('s4.cal.download')}</Button>;
}

// Stage 4, Part D: a multi-step task as ONE checklist card. Every step is ticked to start with; the person
// can untick a step or edit its fields. Nothing runs until "Confirm all"; then each step runs in order, as
// the person, through the app's own function, and a receipt shows for each. Cancel runs nothing.
type PlanPhase = { at: 'ask' } | { at: 'working' } | { at: 'done'; receipts: HelmStepReceipt[] } | { at: 'cancelled' };
function PlanCard({ plan, school, role, allowed, onSource, onWorking }: {
  plan: HelmPlan; school: string; role: HelmRole; allowed: string[]; onSource: () => void; onWorking: (on: boolean) => void;
}) {
  const [phase, setPhase] = useState<PlanPhase>({ at: 'ask' });
  const [include, setInclude] = useState<Record<string, boolean>>(() => Object.fromEntries(plan.steps.map((s) => [s.id, true])));
  const [values, setValues] = useState<Record<string, Record<string, string | boolean>>>(() => Object.fromEntries(plan.steps.map((s) =>
    [s.id, Object.fromEntries((s.fields ?? []).map((f) => [f.name, f.kind === 'check' ? false : (f.value ?? '')]))])));
  const [problem, setProblem] = useState<string | null>(null);
  const chosen = plan.steps.filter((s) => include[s.id]);
  const filled = chosen.every((s) => (s.fields ?? []).every((f) => !f.required || (f.kind === 'check' ? values[s.id]?.[f.name] === true : String(values[s.id]?.[f.name] ?? '').trim().length > 1)));

  async function all(confirm: boolean) {
    setProblem(null);
    if (confirm && !chosen.length) { setProblem(t('s4.plan.none')); return; }
    if (confirm && !filled) { setProblem(t('s3.act.required')); return; }
    setPhase({ at: 'working' });
    onWorking(true);
    const r = await decideAction(confirm
      ? { confirm_all: plan.id, steps: plan.steps.map((s) => ({ id: s.id, include: !!include[s.id], fields: values[s.id] })), school_id: school, role }
      : { cancel_all: plan.id, school_id: school, role });
    onWorking(false);
    if (!r.ok) { setPhase({ at: 'ask' }); setProblem(r.error === 'network' ? t('s3.act.network') : r.detail || t('helm.err.other')); return; }
    if (!confirm) { setPhase({ at: 'cancelled' }); return; }
    const receipts = r.data.receipts ?? [];
    setPhase({ at: 'done', receipts });
    helmReact(receipts.length && receipts.every((x) => x.ok) ? 'done' : 'error', 'good');
  }

  if (phase.at === 'cancelled') return <p className="sh-helm-note" role="status" data-helm-cancelled="">{t('s3.act.cancelled')}</p>;
  if (phase.at === 'done') {
    return (
      <div className="space-y-2" data-helm-plan-receipts="">
        {phase.receipts.map((x) => {
          const to = x.link ? sourceRoute(x.link.route, allowed) : null;
          return x.ok ? (
            <div key={x.id} className="sh-helm-receipt" data-helm-receipt="" role="status">
              <p className="flex items-center gap-2 font-semibold"><CircleCheck aria-hidden="true" className="sh-helm-receipt-icon size-5" strokeWidth={2.2} />{t('s3.act.done')}</p>
              <p data-helm-receipt-text="">{x.text}{x.at ? ` · ${x.at}` : ''}</p>
              {to && <Link to={to} onClick={onSource} className="sh-helm-source" aria-label={t('helm.openSource', { label: x.link!.label })}>{x.link!.label}</Link>}
              {x.ics && x.ics.length > 0 && <IcsButton events={x.ics} />}
            </div>
          ) : x.text === 'skipped' ? (
            <p key={x.id} className="sh-helm-note" data-helm-skipped="">{t('s4.plan.skipped')}</p>
          ) : (
            <p key={x.id} className="sh-helm-note" role="alert" data-helm-failed=""><b>{t('s3.act.failed')}:</b> {x.text}</p>
          );
        })}
      </div>
    );
  }
  const busy = phase.at === 'working';
  return (
    <section className="sh-helm-action sh-glass" data-helm-plan="" aria-labelledby={`plan-${plan.id}`}>
      <p className="text-caption font-semibold uppercase tracking-wide text-ink-600">{t('s4.plan.heading')}</p>
      <h3 id={`plan-${plan.id}`} className="text-headline font-semibold">{plan.title}</h3>
      <ol>
        {plan.steps.map((s, i) => (
          <li key={s.id} className="sh-helm-plan-step" data-helm-plan-step={s.tool} data-off={include[s.id] ? 'false' : 'true'}>
            <label className="sh-helm-check">
              <input type="checkbox" checked={!!include[s.id]} disabled={busy} data-helm-plan-tick=""
                onChange={(e) => { const v = e.currentTarget.checked; setInclude((x) => ({ ...x, [s.id]: v })); }} />
              <span className="font-semibold">{t('s4.plan.step', { n: i + 1 })}: {s.title}</span>
            </label>
            <ul className="sh-helm-plan-lines space-y-1 pl-8">{s.lines.map((l) => <li key={l}>{l}</li>)}</ul>
            {include[s.id] && (s.fields ?? []).map((f) => f.kind === 'check' ? (
              <label key={f.name} className="sh-helm-check pl-8" data-helm-field={f.name}>
                <input type="checkbox" checked={values[s.id]?.[f.name] === true} disabled={busy}
                  onChange={(e) => { const v = e.currentTarget.checked; setValues((x) => ({ ...x, [s.id]: { ...x[s.id], [f.name]: v } })); }} />
                <span>{f.label}</span>
              </label>
            ) : (
              <div key={f.name} className="pl-8" data-helm-field={f.name}>
                <label htmlFor={`plan-${s.id}-${f.name}`} className="mb-1 block text-caption font-semibold text-ink-600">{f.label}</label>
                <input id={`plan-${s.id}-${f.name}`} type="text" value={String(values[s.id]?.[f.name] ?? '')} maxLength={1000} disabled={busy}
                  onChange={(e) => { const v = e.currentTarget.value; setValues((x) => ({ ...x, [s.id]: { ...x[s.id], [f.name]: v } })); }}
                  className="min-h-11 w-full rounded-control border border-ink-500 bg-white px-4 text-body focus:border-2 focus:border-helm" />
              </div>
            ))}
          </li>
        ))}
      </ol>
      <p className="text-caption text-ink-600">{t('s4.plan.nothingYet')}</p>
      {problem && <p className="text-caption font-semibold" role="alert" data-helm-action-problem="">{problem}</p>}
      <div className="flex flex-wrap gap-2">
        <Button icon={Check} onClick={() => void all(true)} disabled={busy} data-helm-confirm-all="">{busy ? t('s3.act.working') : t('s4.plan.confirmAll', { n: chosen.length })}</Button>
        <Button variant="secondary" icon={X} onClick={() => void all(false)} disabled={busy} data-helm-cancel="">{t('s3.act.cancel')}</Button>
      </div>
    </section>
  );
}
