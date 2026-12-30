// The School Day Arc (Checkpoint 3, SCREEN 1 of the owner's final locked design):
// a semicircle from the first lesson (left) to the last (right), small gold and
// ivory ticks outside, a recessed groove track, the elapsed part ONE solid
// colour, and a tactile golden sun orb with a soft halo at the current time,
// labelled with the time. Immersive Checkpoint 1 (owner prompt, 30 December
// 2026; decision 341): the groove is glass, the elapsed part is solid brand
// emerald (the registration colour stays on the pill's dot and words), and
// the champagne sun orb pulses gently (not with Reduce Motion). Inside the arc: the registration pill
// and the headline, which is sized so it never touches the arc. No gradients:
// every part is a solid colour from the tokens in styles.css.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { arcPath, arcPoint, chordWidth, clock, pillShort, type DayState } from '../../lib/schoolDay';
import { registrationColour } from '../../lib/gradeColour';
import { t } from '../../lib/i18n';

// The drawing is 360 units wide; everything scales with the screen.
const W = 360;
const CX = 180;
const R = 150;
const CY = 186;
const H = 200;
const TRACK = 14;
const INNER = R - TRACK / 2;
const u = (n: number) => `${(n * 100) / W}cqw`;

function toneColour(tone: DayState['tone']): string {
  return tone === 'neutral' ? 'var(--color-arc-neutral)' : registrationColour(tone).colour;
}
function toneInk(tone: DayState['tone']): string {
  return tone === 'neutral' ? 'var(--color-ink-600)' : registrationColour(tone).ink;
}

/**
 * Keeps the pill and the headline inside the arc at every width. In turn: shrink the headline to
 * the chord at its top; let the pair sit lower, the headline's lower half between the arc's two ends
 * (the row under the arc moves down with it); shrink the pill (to 11 px); use the pill's shorter word;
 * then shrink both a little more. Never grows them past their size in CSS.
 */
function useFitInside(box: React.RefObject<HTMLDivElement | null>, stack: React.RefObject<HTMLDivElement | null>,
  row: React.RefObject<HTMLDivElement | null>, head: React.RefObject<HTMLElement | null>, pill: React.RefObject<HTMLElement | null>, key: string) {
  useLayoutEffect(() => {
    const b = box.current;
    if (!b) return;
    const fit = () => {
      const h = head.current;
      const p = pill.current;
      const st = stack.current;
      if (!h || !st) return;
      const s = b.clientWidth / W;
      if (!s) return;
      const inner = INNER * s;
      const gap = 12 * s;
      const pillGap = 6 * s; // the pill may come a little nearer the arc than the headline
      const base = 8 * s; // with no drop, the headline's bottom sits this far above the arc's centre line
      const space = parseFloat(getComputedStyle(st).rowGap) || 12;
      h.style.fontSize = '';
      if (p) { p.style.fontSize = ''; delete p.dataset.compact; }
      let hs = parseFloat(getComputedStyle(h).fontSize);
      let ps = p ? parseFloat(getComputedStyle(p).fontSize) : 0;
      const minHead = Math.min(hs, 28);
      let drop = 0;
      const maxDrop = () => base + h.offsetHeight * 0.55;
      for (let i = 0; i < 60; i++) {
        const hTop = base - drop + h.offsetHeight;
        const hAllowed = chordWidth(hTop, inner, gap);
        const pAllowed = p ? chordWidth(hTop + space + p.offsetHeight, inner, pillGap) : Infinity;
        const hOver = h.scrollWidth > hAllowed;
        const pOver = !!p && p.offsetWidth > pAllowed;
        if (!hOver && !pOver) break;
        if (hOver && hs > minHead) hs = Math.max(minHead, Math.floor(hs * Math.max(0.85, (hAllowed / h.scrollWidth) * 0.98)));
        else if (drop < maxDrop()) drop = Math.min(maxDrop(), drop + 4 * s);
        else if (pOver && ps > 11) ps = Math.max(11, Math.floor(ps * 0.93 * 10) / 10);
        else if (pOver && p && !p.dataset.compact && p.querySelector('.sh-day-pill-short')) p.dataset.compact = '';
        else if (hs > 20) hs = Math.max(20, Math.floor(hs * 0.94));
        else if (ps > 9) ps = Math.max(9, Math.floor(ps * 0.93 * 10) / 10);
        else break;
        h.style.fontSize = `${hs}px`;
        if (p) p.style.fontSize = `${ps}px`;
      }
      st.style.transform = drop ? `translateY(${drop.toFixed(1)}px)` : '';
      if (row.current) row.current.style.marginTop = drop ? `${(6 + drop).toFixed(1)}px` : '';
    };
    fit();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    ro?.observe(b);
    void document.fonts?.ready.then(fit);
    return () => ro?.disconnect();
  }, [box, stack, row, head, pill, key]);
}

export function DayArc({ state, nowLabel, headingId = 'page-title', children }:
  { state: DayState; nowLabel: string; headingId?: string; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  useFitInside(box, stack, row, head, pill, `${state.kind}|${state.headline}|${state.pill}|${state.pillTime}`);

  const win = state.window;
  const ticks = Array.from({ length: 25 }, (_, i) => i / 24);
  const fill = Math.max(0, Math.min(1, state.fill));
  const orb = state.orb != null && win ? arcPoint(state.orb, CX, CY, R) : null;
  const label = win
    ? t('day.arcLabel', { start: clock(win.start), end: clock(win.end), now: nowLabel })
    : state.kind === 'no_school' ? t('day.arcNoSchool') : t('day.arcNoTimes');

  return (
    <div className="sh-arc" data-hero="" data-day-kind={state.kind} data-tone={state.tone}>
      <div ref={box} className="sh-arc-box" style={{ height: u(H) }}>
        <svg className="sh-arc-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} data-arc="">
          {/* Ticks outside the arc: gold every quarter, ivory between. */}
          {ticks.map((f, i) => {
            const major = i % 6 === 0;
            const a = arcPoint(f, CX, CY, R + TRACK / 2 + 5);
            const b = arcPoint(f, CX, CY, R + TRACK / 2 + (major ? 14 : 9));
            return <line key={f} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={major ? 'sh-arc-tick-major' : 'sh-arc-tick'} />;
          })}
          {/* A faint dotted guide just inside the groove. */}
          <path d={arcPath(0, 1, CX, CY, R - 22)} className="sh-arc-guide" />
          {/* The recessed groove: a darker edge, then the track a hair lower, so it reads as pressed in. */}
          <path d={arcPath(0, 1, CX, CY, R)} className="sh-arc-groove" strokeWidth={TRACK + 1.5} />
          <path d={arcPath(0, 1, CX, CY + 1, R)} className="sh-arc-track" strokeWidth={TRACK - 3} />
          {fill > 0.002 && (
            <g className="sh-arc-fillg" data-arc-fill={fill.toFixed(3)}>
              <path d={arcPath(0, fill, CX, CY, R)} className="sh-arc-fill" strokeWidth={TRACK - 3} data-fill-tone={state.fillTone} pathLength={1} />
              <path d={arcPath(0, fill, CX, CY, R - 2.6)} className="sh-arc-shine" pathLength={1} />
            </g>
          )}
          {orb && (
            <g className="sh-orb" style={{ transform: `translate(${orb.x.toFixed(2)}px, ${orb.y.toFixed(2)}px)` }} data-orb={state.orb?.toFixed(3)}>
              <g className="sh-orb-in">
                <circle r="27" className="sh-orb-halo" />
                <circle r="19" className="sh-orb-halo2" />
                <circle r="15.5" className="sh-orb-ring" />
                <circle cy="1.6" r="13" className="sh-orb-shadow" />
                <circle r="13" className="sh-orb-body" />
                <circle cx="2.5" cy="3.5" r="8.5" className="sh-orb-deep" />
                <circle cx="-4" cy="-4.6" r="4.6" className="sh-orb-shine" />
              </g>
            </g>
          )}
        </svg>
        {orb && state.orbLabel && (
          <span className="sh-orb-label sh-num" aria-hidden="true" data-orb-label=""
            style={{ transform: `translate(calc(${u(orb.x)} - 50%), calc(${u(orb.y - 31)} - 50%))` }}>{state.orbLabel}</span>
        )}
        <div ref={stack} className="sh-arc-inner" style={{ bottom: u(H - CY + 8) }}>
          <span key={`p-${state.kind}`} ref={pill} className="sh-day-pill sh-glass sh-day-swap" data-day-pill={state.kind}
            style={{ color: toneInk(state.tone) }}>
            <i aria-hidden="true" className="sh-day-dot" style={{ background: toneColour(state.tone) }} />
            <span className="sh-day-pill-word">{state.pill}</span>
            {pillShort(state) !== state.pill && <span className="sh-day-pill-short">{pillShort(state)}</span>}
            {state.pillTime && (
              <>
                <span aria-hidden="true" className="sh-day-pill-bar" />
                <span className="sh-num sh-day-pill-time" aria-hidden="true">{state.pillTime}</span>
                <span className="sr-only">{state.pillTimeLabel}</span>
              </>
            )}
          </span>
          <h1 key={`h-${state.kind}`} id={headingId} ref={head} tabIndex={-1} className="sh-day-head sh-day-swap" data-day-head="">{state.headline}</h1>
        </div>
      </div>
      <div ref={row} className="sh-arc-row">
        <span className="sh-arc-end sh-num" data-arc-start="">{win ? clock(win.start) : ''}</span>
        <p key={`l-${state.kind}`} className="sh-day-line1 sh-day-swap">{state.line1}</p>
        <span className="sh-arc-end sh-num" data-arc-end="">{win ? clock(win.end) : ''}</span>
      </div>
      {(state.line2 || children) && (
        <div className="sh-day-line2 sh-day-swap" key={`m-${state.kind}`}>
          {state.line2 && (
            <span style={state.line2Tone !== 'neutral' ? { color: toneInk(state.line2Tone) } : undefined}>
              {state.line2Tone !== 'neutral' && <i aria-hidden="true" className="sh-day-dot" style={{ background: toneColour(state.line2Tone) }} />}
              {state.line2}
            </span>
          )}
          {children}
        </div>
      )}
    </div>
  );
}
