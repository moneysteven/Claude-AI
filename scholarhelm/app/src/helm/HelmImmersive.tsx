// Stage 4 (Friday 1 January 2027): immersive mode. The owner's two prompts merged: the full-screen glass
// sheet that grows out of the avatar, with a soft living light in the person's Helm colour that moves
// slowly and leans toward a touch (all-in-one Stage 4 Part C), and Helm jumping from the top bar to the
// middle-top of the sheet in a smooth arc, landing with a squash at 160 pt, keeping its idle life and
// reactions, glancing at new messages, and hopping back to the top bar when the sheet closes (living
// character Part 4). Swipe down, the Close button, Escape or a tap on Helm closes it. Helm can be
// dragged a little within its stage (it stretches, then wobbles back on a spring).
//
// This file is only the shell: the stage, the light and the frame. What goes inside (today's chat, and
// the owner's next step, the full chat screen) is passed in as `children` (the conversation) and
// `footer` (the question box), so the chat can be replaced without touching the character or the sheet.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { t } from '../lib/i18n';
import { prefersReducedMotion } from '../lib/prefs';
import { HelmCharacter } from './character/HelmCharacter';
import { helmReact } from './character/bus';
import type { HelmEngine } from './character/engine';
import type { Look } from './character/look';
import './immersive.css';

export interface ImmersiveProps {
  open: boolean;
  title: string;
  subtitle: ReactNode;
  look: Look;
  /** The name for the Initials style. */
  name: string;
  onClose: () => void;
  /** The conversation. */
  children: ReactNode;
  /** The question box and anything fixed under the conversation. */
  footer: ReactNode;
  /** Something over the conversation (voice mode's captions). */
  overlay?: ReactNode;
  /** The engine of the big Helm, for the chat to glance with. */
  engineRef?: React.MutableRefObject<HelmEngine | null>;
}

const JUMP_MS = 620;
const ease = (p: number) => 1 - Math.pow(1 - p, 3);

/** Where the top-bar button is (or was): the visible Helm slot. */
function buttonRect(): DOMRect | null {
  for (const el of document.querySelectorAll<HTMLElement>('[data-helm-slot]')) {
    if (!el.parentElement?.getClientRects().length) continue;
    const r = el.getBoundingClientRect();
    if (r.width || r.height) {
      // An empty slot (the button is hidden while the sheet is open) has no size: use where the button sits.
      return r.width ? r : new DOMRect(r.left - 44, r.top + (r.height - 44) / 2, 44, 44);
    }
  }
  return null;
}

export function HelmImmersive({ open, title, subtitle, look, name, onClose, children, footer, overlay, engineRef }: ImmersiveProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const localEngine = useRef<HelmEngine | null>(null);
  const engine = engineRef ?? localEngine;
  const justDragged = useRef(false);
  const id = useId();
  const [tall, setTall] = useState(() => typeof window === 'undefined' || window.innerHeight >= 740);
  const from = useRef<DOMRect | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const selfClose = useRef(false);
  const anim = useRef(0);
  const size = tall ? 160 : 120;

  useEffect(() => {
    const on = () => setTall(window.innerHeight >= 740);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  // Fly Helm between the top bar and the stage: an arc with a squash on landing (Reduce Motion: a fade).
  function fly(direction: 'in' | 'out', done?: () => void) {
    const el = flyer.current;
    cancelAnimationFrame(anim.current);
    const b = direction === 'in' ? from.current : buttonRect() ?? from.current;
    if (!el || !b || prefersReducedMotion()) {
      if (el) el.style.transform = '';
      done?.();
      return;
    }
    const r = el.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (r.left + r.width / 2);
    const dy = b.top + b.height / 2 - (r.top + r.height / 2);
    const s = b.width / Math.max(1, r.width);
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / JUMP_MS);
      const k = ease(p);
      const q = direction === 'in' ? 1 - k : k;
      const arc = -Math.min(140, Math.abs(dy) * 0.45 + 40) * Math.sin(Math.PI * p);
      el.style.transform = `translate(${(dx * q).toFixed(1)}px, ${(dy * q + arc).toFixed(1)}px) scale(${(1 + (s - 1) * q).toFixed(3)})`;
      if (p < 1) { anim.current = requestAnimationFrame(step); return; }
      if (direction === 'in') { el.style.transform = ''; helmReact('land'); }
      done?.();
    };
    el.style.transform = direction === 'in' ? `translate(${dx}px, ${dy}px) scale(${s})` : '';
    anim.current = requestAnimationFrame(step);
  }

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
      from.current = buttonRect();
      d.removeAttribute('data-closing');
      if (panel.current) panel.current.style.transform = '';
      if (from.current) {
        d.style.setProperty('--helm-from-x', `${from.current.left + from.current.width / 2}px`);
        d.style.setProperty('--helm-from-y', `${from.current.top + from.current.height / 2}px`);
      }
      if (!d.open) d.showModal();
      d.setAttribute('data-opening', '');
      requestAnimationFrame(() => {
        d.removeAttribute('data-opening');
        fly('in');
      });
    }
    if (!open && d.open) {
      d.setAttribute('data-closing', '');
      let gone = false;
      const finish = () => {
        if (gone) return;
        gone = true;
        d.removeAttribute('data-closing');
        if (d.open) { selfClose.current = true; d.close(); }
        // Back in the top bar, it lands with a little squash.
        window.setTimeout(() => helmReact('land'), 30);
      };
      fly('out', finish);
      const safety = window.setTimeout(finish, prefersReducedMotion() ? 0 : JUMP_MS + 120);
      return () => window.clearTimeout(safety);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // The light leans gently toward a touch.
  function touchLight(x: number, y: number) {
    const el = light.current;
    if (!el || prefersReducedMotion()) return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    el.style.transform = `translate(${(((x / w) - 0.5) * 48).toFixed(1)}px, ${(((y / h) - 0.5) * 36).toFixed(1)}px)`;
  }

  // Swipe down on the stage to close (phones and desktop alike). A short move is a tap.
  const swipe = useRef<{ id: number; y0: number; dy: number } | null>(null);
  function downOnStage(e: React.PointerEvent) {
    if (e.button > 0 || (e.target as Element).closest('button, a, input, textarea, [data-helm-drag]')) return;
    swipe.current = { id: e.pointerId, y0: e.clientY, dy: 0 };
  }
  function moveOnStage(e: React.PointerEvent) {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId || !panel.current) return;
    s.dy = Math.max(0, e.clientY - s.y0);
    if (s.dy > 6) panel.current.style.transform = `translateY(${s.dy}px)`;
  }
  function upOnStage(e: React.PointerEvent) {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    swipe.current = null;
    if (s.dy > 110) { onClose(); return; }
    if (panel.current) panel.current.style.transform = '';
  }

  // Drag Helm within its stage (desktop and immersive): it stretches when pulled and wobbles back.
  // A tap without a drag closes the sheet (Part C: "tap the avatar to close").
  const drag = useRef<{ id: number; x0: number; y0: number; moved: boolean } | null>(null);
  function downOnHelm(e: React.PointerEvent) {
    if (e.button > 0) return;
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }
  function moveOnHelm(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    const k = 120 / size;
    engine.current?.dragTo(dx * k, dy * k);
  }
  function upOnHelm(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved) { engine.current?.release(performance.now()); justDragged.current = true; window.setTimeout(() => { justDragged.current = false; }, 50); }
  }

  return (
    <dialog ref={ref} aria-labelledby={id} className="sh-helm-immersive" data-colour={look.colour} data-helm-immersive=""
      onClose={() => { if (selfClose.current) { selfClose.current = false; return; } if (openRef.current) onClose(); }}
      onPointerDown={(e) => touchLight(e.clientX, e.clientY)}>
      <div className="sh-helm-amb" aria-hidden="true">
        <div ref={light} className="sh-helm-amb-lean">
          <span className="sh-helm-amb-blob sh-helm-amb-a" />
          <span className="sh-helm-amb-blob sh-helm-amb-b" />
          <span className="sh-helm-amb-blob sh-helm-amb-c" />
        </div>
      </div>
      <div ref={panel} className="sh-helm-im-panel">
        <div className="sh-helm-im-top" onPointerDown={downOnStage} onPointerMove={moveOnStage} onPointerUp={upOnStage} onPointerCancel={upOnStage}>
          <span className="sh-sheet-grab sh-helm-im-grab" aria-hidden="true" />
          <button type="button" className="sh-helm-im-close sh-glass" onClick={onClose} aria-label={t('helm.close')} data-helm-close="">
            <X aria-hidden="true" className="size-5" strokeWidth={2.2} />
          </button>
          <div className="sh-helm-stage" style={{ height: size + 8 }}>
            <div ref={flyer} className="sh-helm-flyer" style={{ width: size, height: size }}>
              <button type="button" className="sh-helm-stage-btn" data-helm-drag="" aria-label={t('s4.stageHelm')}
                onClick={() => { if (!justDragged.current) onClose(); }}
                onPointerDown={downOnHelm} onPointerMove={moveOnHelm} onPointerUp={upOnHelm} onPointerCancel={upOnHelm}>
                <HelmCharacter size={size} look={look} name={name} engineRef={engine} />
              </button>
            </div>
          </div>
          {look.nickname && <p className="sh-helm-nick" data-helm-nick="">{look.nickname}</p>}
          <div className="sh-helm-im-title">
            <h2 id={id}>{title}</h2>
            <p className="sh-helm-im-sub" data-sheet-sub="">{subtitle}</p>
          </div>
        </div>
        <div className="sh-helm-im-body" data-helm-scroll="">{children}</div>
        {overlay}
        <div className="sh-helm-im-foot">{footer}</div>
      </div>
    </dialog>
  );
}
