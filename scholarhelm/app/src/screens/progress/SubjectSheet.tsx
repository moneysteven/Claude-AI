// Checkpoint 5: the subject sheet on the Progress screen. Tapping a subject
// opens its topics, coursework and grades on a layered frosted-glass sheet (the
// app's one Liquid Glass rule, decision 188) over the Progress screen. Weak
// topics are flagged in orange or red WITH the word (Watch / Support). The sheet
// has two heights (half and tall): drag the grabber or the title bar, or flick;
// drag it well below half to close. The round Back button and Escape close it.
// Reduce Motion: no slide, no settle (the app-wide rule).
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BackButton } from '../../shell/BackButton';
import { gradeColour, type SchoolCutoffs } from '../../lib/gradeColour';
import { formatDay } from '../../lib/format';
import { t } from '../../lib/i18n';
import { letterFor, type GradeBand } from '../../lib/grades';
import { flagTopics, scoreText, topicName, type ProgressSubject } from '../../lib/progress';
import { prefersReducedMotion } from '../../lib/prefs';
import { KINDS } from '../grades/Classes';

type Detent = 'half' | 'full';

/** Where the sheet sits for a detent, as a distance down from fully open (px). */
function offsetFor(detent: Detent, height: number): number {
  return detent === 'full' ? 0 : Math.max(0, height - Math.round(window.innerHeight * 0.66));
}

export function SubjectSheet({ subject, cutoffs, scale, kid, onClose }:
  { subject: ProgressSubject | null; cutoffs: SchoolCutoffs; scale: GradeBand[]; kid: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState<ProgressSubject | null>(subject);
  const [detent, setDetent] = useState<Detent>('half');
  const [y, setY] = useState(0);
  const drag = useRef<{ id: number; y0: number; start: number; t0: number; last: number; lastT: number } | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (subject) {
      setShown(subject);
      setDetent('half');
      d.removeAttribute('data-closing');
      if (!d.open) d.showModal();
      requestAnimationFrame(() => setY(offsetFor('half', d.offsetHeight)));
    } else if (d.open) {
      d.setAttribute('data-closing', '');
      const tm = window.setTimeout(() => { d.removeAttribute('data-closing'); d.close(); }, prefersReducedMotion() ? 0 : 280);
      return () => window.clearTimeout(tm);
    }
  }, [subject]);

  useEffect(() => {
    const onResize = () => { const d = ref.current; if (d?.open) setY(offsetFor(detent, d.offsetHeight)); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [detent]);

  const down = (e: ReactPointerEvent) => {
    if (e.button > 0) return;
    const now = performance.now();
    drag.current = { id: e.pointerId, y0: e.clientY, start: y, t0: now, last: e.clientY, lastT: now };
  };
  const move = (e: ReactPointerEvent) => {
    const g = drag.current;
    const d = ref.current;
    if (!g || !d || g.id !== e.pointerId) return;
    const dy = e.clientY - g.y0;
    if (Math.abs(dy) > 4) d.setAttribute('data-dragging', '');
    // Rubber band above fully open.
    const next = g.start + dy;
    setY(next < 0 ? next / 3 : next);
    g.lastT = performance.now();
    g.last = e.clientY;
  };
  const up = (e: ReactPointerEvent) => {
    const g = drag.current;
    const d = ref.current;
    drag.current = null;
    if (!g || !d || g.id !== e.pointerId) return;
    const wasDrag = d.hasAttribute('data-dragging');
    d.removeAttribute('data-dragging');
    if (!wasDrag) return;
    const v = (e.clientY - g.y0) / Math.max(1, performance.now() - g.t0); // px per ms, + is down
    const half = offsetFor('half', d.offsetHeight);
    const at = g.start + (e.clientY - g.y0) + v * 180; // where a flick would carry it
    if (at > half + 90) { onClose(); return; }
    const pick: Detent = at < half / 2 ? 'full' : 'half';
    setDetent(pick);
    setY(offsetFor(pick, d.offsetHeight));
  };

  const s = shown;
  const sg = s ? gradeColour(s.average, 'grade', cutoffs) : null;
  const topics = s ? flagTopics(s.topics, cutoffs) : [];
  const weak = topics.filter((tp) => tp.band !== 'good');
  const rest = topics.filter((tp) => tp.band === 'good');
  const kindWord = (k: string) => KINDS.find(([v]) => v === k)?.[1] ?? k;

  return (
    <dialog ref={ref} className="sh-subj sh-glass" aria-labelledby="sh-subj-title" data-subject-sheet="" data-detent={detent}
      style={{ ['--sheet-y' as string]: `${Math.round(y)}px`, ['--sheet-hidden' as string]: `${Math.max(0, Math.round(y))}px` }}
      onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {s && sg && (
        <>
          <div className="sh-subj-top" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <span className="sh-subj-grab" role="presentation" title={t('ck5.grabber')} />
            <div className="sh-subj-bar">
              <BackButton onBack={onClose} />
              <h2 id="sh-subj-title" className="sh-subj-title">{s.subject}</h2>
            </div>
          </div>
          <div className="sh-subj-body" aria-label={t('ck5.sheetLabel', { subject: s.subject })}>
            <div className="sh-subj-sum" data-band={sg.band}>
              <p className="sh-subj-big" style={{ color: sg.ink }}>{s.average}%<span className="sh-subj-word"><i aria-hidden="true" style={{ background: sg.colour }} />{sg.word}</span></p>
              <p className="sh-subj-cap">{s.count === 1 ? t('ck5.subjectAverageOne') : t('ck5.subjectAverage', { n: s.count })}{` · ${kid}`}</p>
              <span className="sh-prog-track sh-subj-track" aria-hidden="true"><i className="sh-prog-fill" style={{ width: `${Math.max(2, Math.min(100, s.average))}%`, background: sg.colour }} /></span>
            </div>

            <h3 className="sh-subj-h">{t('ck5.weak')}</h3>
            {weak.length ? (
              <ul className="sh-subj-topics" data-weak-topics="">
                {weak.map((tp) => <TopicRow key={tp.topic ?? '-'} tp={tp} />)}
              </ul>
            ) : <p className="sh-subj-none">{t('ck5.weakNone')}</p>}
            {rest.length > 0 && (
              <>
                <h3 className="sh-subj-h">{t('ck5.topics')}</h3>
                <ul className="sh-subj-topics" data-good-topics="">
                  {rest.map((tp) => <TopicRow key={tp.topic ?? '-'} tp={tp} />)}
                </ul>
              </>
            )}

            <h3 className="sh-subj-h">{t('ck5.work')}</h3>
            <ul className="sh-subj-work" data-coursework="">
              {s.items.map((it, i) => {
                const ig = gradeColour(it.percent, 'grade', cutoffs)!;
                const letter = letterFor(it.percent, scale);
                return (
                  <li key={`${it.title}-${i}`} className="sh-subj-item" data-band={ig.band}>
                    <span className="sh-subj-item-main">
                      <span className="sh-subj-item-title">{it.title}</span>
                      <span className="sh-subj-item-meta">{[kindWord(it.kind), topicName(it.topic), t('ck5.released', { date: formatDay(it.released_on) })].join(' · ')}</span>
                      {it.comment && <span className="sh-subj-item-comment">“{it.comment}”</span>}
                    </span>
                    <span className="sh-subj-item-score">
                      <span className="sh-subj-item-raw">{scoreText(it.score, it.max)}</span>
                      <span className="sh-subj-item-pct" style={{ color: ig.ink }}>{letter ? `${it.percent}% · ${letter.letter}` : `${it.percent}%`}</span>
                      <span className="sh-subj-item-word" style={{ color: ig.ink }}><i aria-hidden="true" style={{ background: ig.colour }} />{ig.word}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="sh-prog-foot">{t('ck5.footnote')}</p>
          </div>
        </>
      )}
    </dialog>
  );
}

function TopicRow({ tp }: { tp: ReturnType<typeof flagTopics>[number] }) {
  const ink = `var(--color-grade-${tp.band}-ink)`;
  const fill = `var(--color-grade-${tp.band})`;
  return (
    <li className="sh-subj-topic" data-band={tp.band} data-topic={topicName(tp.topic)}>
      <span className="sh-subj-topic-name">{topicName(tp.topic)}</span>
      <span className="sh-prog-track" aria-hidden="true"><i className="sh-prog-fill" style={{ width: `${Math.max(2, Math.min(100, tp.average))}%`, background: fill }} /></span>
      <span className="sh-subj-topic-pct" style={{ color: ink }}>{tp.average}%</span>
      <span className="sh-subj-topic-word" style={{ color: ink }}><i aria-hidden="true" style={{ background: fill }} />{tp.word}</span>
    </li>
  );
}
