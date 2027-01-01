// Stage 4 (owner's "Helm AI living character" prompt, Friday 1 January 2027): Helm, drawn as one inline
// SVG with separate parts (shadow, body, left eye, right eye, cap or another accessory, tassel, and the
// reaction layer: pulse ring, orbiting dot, sparkle, confetti, the "needs you" dot), so each part can move.
// Crisp at 44 pt in the top bar and at 160 pt in immersive mode (vector, one viewBox of 120).
//
// Movement: helm/character/engine.ts works out a pose every animation frame (requestAnimationFrame) and
// only transform and opacity are changed. The loop stops while the app is in the background, the screen
// is off, the battery saver is on, or the character is scrolled out of view. Reduce Motion: a still
// character with slow blinks; reactions become simple fades. Calm mode: float and blink only.
//
// The whole drawing is decorative (aria-hidden): the button around it carries "Helm AI assistant".
import { useEffect, useRef, type MutableRefObject } from 'react';
import { prefersReducedMotion } from '../../lib/prefs';
import { installActivity, mouseAt, onActivity, paused, signalsNow } from './activity';
import { helmNow, onHelmEvent } from './bus';
import { HelmEngine, type Pose } from './engine';
import { initialsOf, type Look } from './look';
import './character.css';

export interface HelmCharacterProps {
  /** Shown size in px (44 in the top bar, 40 on small phones, 160 in immersive mode). */
  size: number;
  look: Look;
  /** The Initials style: whose initials. */
  name?: string;
  className?: string;
  /** Hand the engine to the caller (the launcher's tap and long-press, the immersive drag, the preview). */
  engineRef?: MutableRefObject<HelmEngine | null>;
  /** Follow the mouse on desktop (eyes within 300 px). */
  follow?: boolean;
  /** Listen to the app's reactions (the chat's thinking, done, error ...). Default yes. */
  listen?: boolean;
  /** For tests and stills: the clock to use (ms). */
  now?: () => number;
  hour?: () => number;
  rand?: () => number;
}

const hourInJamaica = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Jamaica', hour: 'numeric', hour12: false }).format(new Date())) % 24;
const f1 = (n: number) => (Math.round(n * 100) / 100).toString();

// Eye centres (viewBox units) for the pills and round eyes.
const EYE_L = { x: 51, y: 67 };
const EYE_R = { x: 68, y: 67 };
// Confetti directions (fixed, so it is the same every time).
const CONFETTI: [number, number][] = [[-1, -1.2], [-0.5, -1.5], [0.2, -1.6], [0.8, -1.3], [1.2, -0.8], [-1.3, -0.6], [0.5, -0.9]];

export function HelmCharacter({ size, look, name = '', className = '', engineRef, follow = true, listen = true, now, hour, rand }: HelmCharacterProps) {
  const svg = useRef<SVGSVGElement>(null);
  const engine = useRef<HelmEngine | null>(null);
  const clock = useRef({ now: now ?? (() => performance.now()), hour: hour ?? hourInJamaica, rand: rand ?? Math.random });

  if (!engine.current) {
    engine.current = new HelmEngine(clock.current.now(), { energy: look.energy, calm: look.calm, reduced: prefersReducedMotion(), eyes: look.eyes },
      { rand: clock.current.rand, hour: clock.current.hour });
    const m = helmNow();
    if (listen) { engine.current.setMode(m.mode, clock.current.now()); if (m.needs) engine.current.react('needs', clock.current.now() - 2_000); }
  }
  if (engineRef) engineRef.current = engine.current;

  useEffect(() => { engine.current?.setOptions({ energy: look.energy, calm: look.calm, eyes: look.eyes }, clock.current.now()); }, [look.energy, look.calm, look.eyes]);

  useEffect(() => {
    if (!listen) return;
    return onHelmEvent((e) => {
      const eng = engine.current; const t = clock.current.now();
      if (!eng) return;
      if (e.kind === 'react') eng.react(e.reaction, t, e.band);
      else if (e.kind === 'mode') eng.setMode(e.mode, t);
      else if (e.kind === 'glance') eng.glance(e.x, e.y, t);
      else if (e.kind === 'level') eng.setLevel(e.level);
      else eng.clearNeeds();
    });
  }, [listen]);

  useEffect(() => {
    const el = svg.current;
    const eng = engine.current;
    if (!el || !eng) return;
    installActivity();
    const q = <T extends SVGElement>(sel: string) => el.querySelector<T>(`[data-part="${sel}"]`);
    const parts = {
      all: q('all'), shadow: q('shadow'), eyes: q('eyes'), eyeL: q('eye-l'), eyeR: q('eye-r'), arcs: q('arcs'), pupils: q('pupils'),
      cap: q('cap'), tassel: q('tassel'), ring: q('ring'), orbit: q('orbit'), sparkle: q('sparkle'), confetti: q('confetti'), dot: q('dot'),
    };
    const set = (node: Element | null, attr: string, v: string) => {
      if (!node) return;
      const key = `${attr}`;
      const k = node as Element & { _c?: Record<string, string> };
      const cache = (k._c ??= {});
      if (cache[key] === v) return;
      cache[key] = v;
      node.setAttribute(attr, v);
    };
    let rect = el.getBoundingClientRect();
    let rectAt = 0;
    let raf = 0;
    let visible = true;
    let reducedAt = 0;
    let lastState = '';

    const draw = (p: Pose) => {
      set(parts.all, 'transform', `translate(${f1(p.x)} ${f1(p.y)}) rotate(${f1(p.rot)} 60 68) translate(60 94) scale(${f1(p.sx)} ${f1(p.sy)}) translate(-60 -94)`);
      set(parts.shadow, 'transform', `translate(60 108) scale(${f1(p.shadow)} 1) translate(-60 -108)`);
      set(parts.shadow, 'opacity', f1(p.shadowOpacity));
      set(parts.eyes, 'transform', `translate(${f1(p.eyeX)} ${f1(p.eyeY)})`);
      const sy = p.eyes === 'flat' ? 0.18 : p.eyeSY;
      for (const [node, c] of [[parts.eyeL, EYE_L], [parts.eyeR, EYE_R]] as const) {
        set(node, 'transform', `translate(${c.x} ${c.y}) scale(${f1(p.eyeSX)} ${f1(sy)}) translate(${-c.x} ${-c.y})`);
      }
      set(parts.pupils, 'opacity', p.eyes === 'arc' ? '0' : '1');
      set(parts.arcs, 'opacity', p.eyes === 'arc' ? '1' : '0');
      set(parts.cap, 'transform', `translate(0 ${f1(p.capY)}) rotate(${f1(p.capRot - 8)} 62 36)`);
      set(parts.tassel, 'transform', `rotate(${f1(p.tassel)} 62 35)`);
      set(parts.ring, 'opacity', f1(p.ring));
      set(parts.ring, 'transform', `translate(60 66) scale(${f1(p.ringScale)}) translate(-60 -66)`);
      set(parts.orbit, 'opacity', f1(p.orbitOpacity));
      set(parts.orbit, 'transform', `rotate(${f1(p.orbit ?? 0)} 60 66)`);
      set(parts.sparkle, 'opacity', f1(p.sparkle));
      set(parts.confetti, 'opacity', p.confetti > 0 ? f1(1 - p.confetti) : '0');
      if (parts.confetti && p.confetti > 0) {
        parts.confetti.querySelectorAll('circle').forEach((c, i) => {
          const [vx, vy] = CONFETTI[i % CONFETTI.length]!;
          set(c, 'transform', `translate(${f1(vx * 44 * p.confetti)} ${f1(vy * 40 * p.confetti + 36 * p.confetti * p.confetti)})`);
        });
      }
      set(parts.dot, 'opacity', p.dot ? '1' : '0');
    };

    const frame = () => {
      raf = 0;
      if (paused() || !visible) { el.dataset.paused = 'true'; return; }
      el.dataset.paused = 'false';
      const t = clock.current.now();
      if (t - reducedAt > 1_000) { reducedAt = t; const r = prefersReducedMotion(); if (r !== eng.opts.reduced) eng.setOptions({ reduced: r }, t); }
      eng.setSignals(signalsNow(t), t);
      if (follow) {
        const m = mouseAt();
        if (t - rectAt > 500) { rect = el.getBoundingClientRect(); rectAt = t; }
        if (m && rect.width) {
          const dx = m.x - (rect.left + rect.width / 2);
          const dy = m.y - (rect.top + rect.height / 2);
          eng.setPointer(Math.hypot(dx, dy) <= 300 ? { x: dx / 300, y: dy / 300 } : null, t);
        } else eng.setPointer(null, t);
      }
      eng.step(t);
      draw(eng.pose(t));
      const state = `${eng.currentTrick ?? ''}|${eng.currentReaction ?? ''}|${eng.currentMode}|${eng.sleep}|${eng.needsYou}`;
      if (state !== lastState) {
        lastState = state;
        el.dataset.trick = eng.currentTrick ?? '';
        el.dataset.reaction = eng.currentReaction ?? '';
        el.dataset.mode = eng.currentMode;
        el.dataset.sleep = eng.sleep;
        el.dataset.needs = String(eng.needsYou);
        el.dataset.band = eng.band ?? '';
      }
      raf = requestAnimationFrame(frame);
    };
    const start = () => { if (!raf && !paused() && visible) raf = requestAnimationFrame(frame); else if (paused()) el.dataset.paused = 'true'; };
    const off = onActivity((kind, at) => {
      const t = clock.current.now();
      if (kind === 'input') {
        let rel: { x: number; y: number } | undefined;
        if (at) {
          const r = el.getBoundingClientRect();
          rel = { x: (at.x - (r.left + r.width / 2)) / Math.max(120, window.innerWidth / 2), y: (at.y - (r.top + r.height / 2)) / Math.max(120, window.innerHeight / 2) };
        }
        eng.input(t, rel);
      }
      start();
    });
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); start(); }) : null;
    io?.observe(el);
    draw(eng.pose(clock.current.now()));
    start();
    return () => { off(); io?.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [follow, look.style, look.accessory, look.eyes]);

  const style = look.style;
  return (
    <svg ref={svg} viewBox="0 0 120 120" width={size} height={size} aria-hidden="true" focusable="false" className={`hc ${className}`}
      data-helm-character="" data-style={style} data-colour={look.colour} data-accessory={look.accessory} data-eyes={look.eyes} data-calm={look.calm ? 'true' : 'false'}>
      <circle data-part="ring" className="hc-ring" cx="60" cy="66" r="42" opacity="0" />
      <ellipse data-part="shadow" className="hc-shadow" cx="60" cy="108" rx="22" ry="4" />
      <g data-part="all">
        {style === 'helm' ? <HelmBody look={look} /> : <Emblem style={style} initials={initialsOf(name || 'Helm AI')} />}
      </g>
      <g data-part="orbit" opacity="0"><circle className="hc-orbit" cx="104" cy="66" r="3.4" /></g>
      <path data-part="sparkle" className="hc-sparkle" opacity="0" d="M94 24 L96.4 31.6 L104 34 L96.4 36.4 L94 44 L91.6 36.4 L84 34 L91.6 31.6 Z" />
      <g data-part="confetti" opacity="0">
        {CONFETTI.map((_, i) => <circle key={i} className={`hc-confetti hc-confetti-${i % 3}`} cx="60" cy="62" r="2.6" />)}
      </g>
      <circle data-part="dot" className="hc-dot" cx="100" cy="22" r="8" opacity="0" />
    </svg>
  );
}

/** The living Helm: a rounded squircle body, two tall white pill eyes, and the chosen accessory. */
function HelmBody({ look }: { look: Look }) {
  const round = look.eyes === 'round';
  const eye = (c: { x: number; y: number }, part: string) => round
    ? <rect data-part={part} className="hc-eye" x={c.x - 5.5} y={c.y - 5.5} width="11" height="11" rx="5.5" />
    : <rect data-part={part} className="hc-eye" x={c.x - 4.5} y={c.y - 10} width="9" height="20" rx="4.5" />;
  return (
    <>
      {look.accessory === 'headphones' && <path className="hc-ink-line" d="M33 66 Q33 30 60 30 Q87 30 87 66" />}
      <rect className="hc-body" x="31" y="42" width="58" height="52" rx="21" />
      {/* The glossy highlight: two solid, see-through shapes (no gradient: the one-solid-colour rule). */}
      <ellipse className="hc-gloss-b" cx="50" cy="55" rx="17" ry="10" transform="rotate(-20 50 55)" />
      <ellipse className="hc-gloss-a" cx="44" cy="51" rx="6" ry="3.4" transform="rotate(-24 44 51)" />
      <ellipse className="hc-shine" cx="45" cy="51" rx="9" ry="4.5" transform="rotate(-24 45 51)" />
      <g data-part="eyes">
        <g data-part="pupils">{eye(EYE_L, 'eye-l')}{eye(EYE_R, 'eye-r')}</g>
        <g data-part="arcs" opacity="0">
          <path className="hc-arc" d={`M${EYE_L.x - 5} ${EYE_L.y + 2} Q${EYE_L.x} ${EYE_L.y - 6} ${EYE_L.x + 5} ${EYE_L.y + 2}`} />
          <path className="hc-arc" d={`M${EYE_R.x - 5} ${EYE_R.y + 2} Q${EYE_R.x} ${EYE_R.y - 6} ${EYE_R.x + 5} ${EYE_R.y + 2}`} />
        </g>
      </g>
      {look.accessory === 'glasses' && (
        <g className="hc-glasses">
          <circle cx={EYE_L.x} cy={EYE_L.y} r="8" /><circle cx={EYE_R.x} cy={EYE_R.y} r="8" />
          <path d={`M${EYE_L.x + 8} ${EYE_L.y - 1} L${EYE_R.x - 8} ${EYE_R.y - 1}`} />
        </g>
      )}
      {look.accessory === 'headphones' && (
        <g className="hc-ink-fill"><rect x="26" y="58" width="9" height="18" rx="4" /><rect x="85" y="58" width="9" height="18" rx="4" /></g>
      )}
      {look.accessory === 'tie' && (
        <g className="hc-tie"><path d="M57.5 80 L62.5 80 L61.6 83.5 L58.4 83.5 Z" /><path d="M58.4 83.5 L61.6 83.5 L63.4 91 L60 94 L56.6 91 Z" /></g>
      )}
      {look.accessory === 'flag' && (
        <g transform="translate(70 80)" data-flag="">
          <rect className="hc-flag-green" x="0" y="0" width="13" height="8" rx="1" />
          <path className="hc-flag-black" d="M0 0 L6.5 4 L0 8 Z M13 0 L6.5 4 L13 8 Z" />
          <path className="hc-flag-gold" d="M0 0 L13 8 M13 0 L0 8" />
        </g>
      )}
      {look.accessory === 'cap' && (
        <g data-part="cap" transform="rotate(-8 62 36)">
          <path className="hc-cap" d="M48 38 L48 44 Q62 50 76 44 L76 38 Z" />
          <path className="hc-cap" d="M36 35 L62 26 L88 35 L62 44 Z" />
          <g data-part="tassel">
            <path className="hc-cord" d="M62 35 Q74 36 81 38 L82 47" />
            <rect className="hc-tassel" x="79.6" y="46" width="5" height="8" rx="2" />
          </g>
          <circle className="hc-button" cx="62" cy="35" r="2" />
        </g>
      )}
    </>
  );
}

/** The simple alternative styles (all-in-one Stage 4 Part B). They float and react; only Helm has eyes. */
function Emblem({ style, initials }: { style: string; initials: string }) {
  const wheel = (r: number, w: number) => (
    <g className="hc-wheel" strokeWidth={w}>
      <circle cx="60" cy="66" r={r} />
      {[0, 45, 90, 135].map((a) => <path key={a} d={`M60 ${66 - r - 5} L60 ${66 + r + 5}`} transform={`rotate(${a} 60 66)`} />)}
      <circle cx="60" cy="66" r={r / 3.2} />
    </g>
  );
  return (
    <g data-emblem={style}>
      {style === 'orb' && (
        <>
          <circle className="hc-body hc-rim" cx="60" cy="66" r="31" />
          <ellipse className="hc-gloss-b" cx="50" cy="52" rx="16" ry="9" transform="rotate(-20 50 52)" />
          <g className="hc-on-body">{wheel(13, 3.2)}</g>
        </>
      )}
      {style === 'wheel' && <g className="hc-body-stroke">{wheel(22, 6)}</g>}
      {style === 'book' && (
        <g>
          <path className="hc-body" d="M60 50 Q46 42 30 46 L30 88 Q46 84 60 92 Z" />
          <path className="hc-body hc-page-r" d="M60 50 Q74 42 90 46 L90 88 Q74 84 60 92 Z" />
          <path className="hc-page-line" d="M37 58 Q47 56 54 60 M37 66 Q47 64 54 68 M66 60 Q73 56 83 58 M66 68 Q73 64 83 66" />
        </g>
      )}
      {style === 'star' && <path className="hc-body hc-rim" d="M60 34 L69 56 L93 57 L74 72 L81 95 L60 82 L39 95 L46 72 L27 57 L51 56 Z" />}
      {style === 'bird' && (
        <g>
          <path className="hc-body" d="M44 70 Q46 54 62 54 Q76 54 78 66 Q72 80 56 80 Q48 80 44 70 Z" />
          <path className="hc-body" d="M60 60 Q70 38 92 40 Q80 52 70 62 Z" />
          <path className="hc-body-stroke-thin" d="M48 78 Q40 96 28 102 M52 79 Q48 98 40 106" />
          <path className="hc-beak" d="M78 63 L100 58 L78 67 Z" />
          <circle className="hc-eye" cx="70" cy="62" r="2.4" />
        </g>
      )}
      {style === 'initials' && (
        <g>
          <circle className="hc-body hc-rim" cx="60" cy="66" r="30" />
          <text className="hc-initials" x="60" y="66" textAnchor="middle" dominantBaseline="central">{initials}</text>
        </g>
      )}
    </g>
  );
}
