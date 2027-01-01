// Helm AI (29 December 2026): the iOS-style glass bottom sheet with the chat, the suggested
// questions for this role, and a Stop button while it answers. Loaded only when first opened.
//
// Every answer: the key number first, coloured by the one shared grading function, short plain
// words, and where it came from ("From: Attendance, Christmas term"), which opens that screen.
// A draft (a message, a parent note, a report card comment) is only ever put into the box on
// its screen; the person checks it and taps that screen's own Save or Send. Helm AI saves nothing.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowUp, Copy, PenLine, Square } from 'lucide-react';
import { Button, Dialog, Toggle } from '../design';
import { useCutoffs } from '../lib/cutoffs';
import { t, tn } from '../lib/i18n';
import { allowedPaths, navFor } from '../lib/nav';
import { useSchoolKind } from '../lib/schoolKind';
import {
  askHelm, draftBox, fillBox, keyColour, placeDraft, selectedChild, sourceRoute, SUGGESTED,
  type HelmAnswer, type HelmRole, type HelmStatus, type OpenRequest,
} from './helm';

type Turn = { id: number; who: 'me'; text: string } | { id: number; who: 'helm'; answer: HelmAnswer } | { id: number; who: 'note'; text: string };

export default function HelmSheet({ open, role, school, schoolName, origin, status, onStatus, onPlaced, onClose }: {
  open: boolean; role: HelmRole; school: string; schoolName: string; origin: OpenRequest['origin']; status: HelmStatus;
  onStatus: (remaining: number) => void; onPlaced: () => void; onClose: () => void;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [tutor, setTutor] = useState(false);
  const [remaining, setRemaining] = useState(status.remaining);
  // Stage 3, Part 3: the label under the name reads "Agent" while a tool runs, "Assistant" otherwise.
  const [agent] = useState(false);
  const stopper = useRef<AbortController | null>(null);
  const seq = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const kind = useSchoolKind(school);
  const allowed = useMemo(() => [...allowedPaths(role), ...navFor(role, kind).map((n) => n.to)], [role, kind]);

  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [turns, busy]);
  useEffect(() => () => stopper.current?.abort(), []);

  async function ask(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setQuestion('');
    setTurns((ts) => [...ts, { id: ++seq.current, who: 'me', text: q }]);
    setBusy(true);
    const ctl = new AbortController();
    stopper.current = ctl;
    const r = await askHelm({ question: q, school_id: school, role, student_id: role === 'parent' ? selectedChild() : null, tutor: role === 'student' && tutor }, ctl.signal);
    stopper.current = null;
    setBusy(false);
    if (r.ok) {
      setTurns((ts) => [...ts, { id: ++seq.current, who: 'helm', answer: r.data }]);
      if (typeof r.data.remaining === 'number') {
        setRemaining(r.data.remaining);
        onStatus(r.data.remaining);
      }
      return;
    }
    const note = r.error === 'stopped' ? t('helm.stopped') : r.error === 'rate_limited' ? (r.detail || t('helm.err.limit'))
      : r.error === 'helm_off' ? t('helm.err.off') : r.error === 'network' ? t('helm.err.network') : t('helm.err.other');
    if (r.error === 'rate_limited') { setRemaining(0); onStatus(0); }
    setTurns((ts) => [...ts, { id: ++seq.current, who: 'note', text: note }]);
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
    <Dialog open={open} title={schoolName ? t('helm.sheetTitle', { school: schoolName }) : t('helm.sheetTitleBare')} onClose={onClose}
      subtitle={<span data-helm-label={agent ? 'agent' : 'assistant'}>{agent ? t('helm.label.agent') : t('helm.label.assistant')}</span>}
      actions={
        <div className="w-full space-y-4" data-helm-sheet="">
          {role === 'student' && <Toggle label={t('helm.tutor')} help={t('helm.tutorHelp')} checked={tutor} onChange={setTutor} />}
          <form onSubmit={submit} className="flex items-end gap-2">
            <label htmlFor="helm-q" className="sr-only">{t('helm.askLabel')}</label>
            <input id="helm-q" type="text" value={question} maxLength={500} autoComplete="off" enterKeyHint="send"
              onChange={(e) => setQuestion(e.currentTarget.value)} placeholder={t('helm.askPlaceholder')} disabled={remaining <= 0}
              className="sh-helm-input min-h-11 flex-1 rounded-full border border-ink-500 bg-white px-4 text-body focus:border-2 focus:border-helm" />
            {busy ? (
              <button type="button" onClick={() => stopper.current?.abort()} data-helm-stop="" aria-label={t('helm.stop')}
                className="sh-helm-round sh-helm-stop"><Square aria-hidden="true" className="size-4" fill="currentColor" /></button>
            ) : (
              <button type="submit" disabled={!question.trim() || remaining <= 0} aria-label={t('helm.ask')}
                className="sh-helm-round sh-helm-send"><ArrowUp aria-hidden="true" className="size-5" strokeWidth={2.5} /></button>
            )}
          </form>
          <div className="flex items-center justify-between gap-4">
            <p className="text-caption text-ink-600" data-helm-left="">{tn('helm.left', Math.max(remaining, 0))}</p>
            <Button variant="ghost" onClick={onClose}>{t('helm.close')}</Button>
          </div>
        </div>
      }>
      <div className="space-y-4" data-helm-sheet="" data-helm-role={role}>
        {turns.length === 0 && <p className="text-subhead text-ink-600">{t('helm.intro')}</p>}
        {remaining <= 0 && <p className="sh-helm-note" role="status" data-helm-limit="">{t('helm.err.limit')}</p>}
        {(turns.length === 0 || !busy) && (
          <section aria-labelledby="helm-suggested">
            <h3 id="helm-suggested" className="mb-2 text-caption font-semibold uppercase tracking-wide text-ink-600">{t('helm.suggested')}</h3>
            <ul className="flex flex-wrap gap-2">
              {SUGGESTED[role].map((k) => (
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
              {turn.who === 'helm' && <AnswerCard answer={turn.answer} allowed={allowed} onSource={onClose} onUseDraft={putDraft} canPlace={!!origin} />}
            </li>
          ))}
          {busy && <li><p className="sh-helm-note sh-helm-thinking" data-helm-thinking="">{t('helm.thinking')}</p></li>}
        </ol>
        <div ref={end} />
      </div>
    </Dialog>
  );
}

function AnswerCard({ answer, allowed, onSource, onUseDraft, canPlace }: {
  answer: HelmAnswer; allowed: string[]; onSource: () => void; canPlace: boolean;
  onUseDraft: (kind: NonNullable<HelmAnswer['draft']>['kind'], text: string, target: string | null) => void;
}) {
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
          {colour && <span aria-hidden="true" className="sh-helm-dot" style={{ background: colour.colour }} />}
          <span className="text-title-sm font-bold" style={ink ? { color: ink } : undefined}>{answer.key.text}</span>
          {colour && <span className="text-caption font-semibold" style={{ color: ink }}>{colour.word}</span>}
        </p>
      )}
      <p className="whitespace-pre-line">{answer.answer}</p>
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
    </article>
  );
}
