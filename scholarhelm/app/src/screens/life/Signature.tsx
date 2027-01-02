// Signing a permission slip (step 4c, owner 16 December 2026). A box to
// draw a signature with a finger or mouse, kept as whole-number strokes in
// a 320 by 120 box (the server checks every number and the sizes again),
// and a view that draws a stored signature back as lines. No picture file
// is made or opened. Drawing is optional: with a keyboard or screen reader
// the typed full name alone is the signature, and the screen says so.
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { Eraser } from 'lucide-react';
import { Button } from '../../design';
import { t } from '../../lib/i18n';
import { nightMedia } from '../../lib/theme';

export const SIG_W = 320;
export const SIG_H = 120;
export const MAX_STROKES = 40;
export const MAX_POINTS = 1200;
export type Strokes = number[][];

/** Total points in a set of strokes. */
export function pointCount(strokes: Strokes): number {
  return strokes.reduce((n, s) => n + s.length / 2, 0);
}

/** Adds a point to the last stroke if it is at least 2 units from the one before; keeps the limits. */
export function addPoint(strokes: Strokes, x: number, y: number): boolean {
  const last = strokes[strokes.length - 1];
  if (!last || pointCount(strokes) >= MAX_POINTS || last.length >= 1200) return false;
  const px = Math.max(0, Math.min(SIG_W, Math.round(x)));
  const py = Math.max(0, Math.min(SIG_H, Math.round(y)));
  const n = last.length;
  if (n >= 2 && Math.hypot(px - last[n - 2]!, py - last[n - 1]!) < 2) return true;
  last.push(px, py);
  return true;
}

/** Strokes ready to send: strokes of one point get a second point so they show as a dot. */
export function finished(strokes: Strokes): Strokes | null {
  const out = strokes.filter((s) => s.length >= 2).map((s) => (s.length === 2 ? [s[0]!, s[1]!, s[0]! + 1, s[1]!] : s));
  return pointCount(out) >= 3 ? out : null;
}

export function SignaturePad({ onChange }: { onChange: (s: Strokes | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Strokes>([]);
  const drawing = useRef(false);
  const [full, setFull] = useState(false);
  const [empty, setEmpty] = useState(true);

  function paint() {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const ratio = window.devicePixelRatio || 1;
    const w = c.clientWidth || SIG_W;
    const h = c.clientHeight || SIG_H;
    if (c.width !== Math.round(w * ratio)) { c.width = Math.round(w * ratio); c.height = Math.round(h * ratio); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform((c.width / SIG_W), 0, 0, (c.height / SIG_H), 0, 0);
    ctx.strokeStyle = getComputedStyle(c).color;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strokes.current) {
      ctx.beginPath();
      ctx.moveTo(s[0]!, s[1]!);
      if (s.length === 2) ctx.lineTo(s[0]! + 0.5, s[1]!);
      for (let i = 2; i + 1 < s.length; i += 2) ctx.lineTo(s[i]!, s[i + 1]!);
      ctx.stroke();
    }
  }

  useEffect(() => {
    paint();
    const scheme = nightMedia(); // the phone's dark mode or Settings > Appearance
    const again = () => paint();
    window.addEventListener('resize', again);
    scheme?.addEventListener?.('change', again);
    return () => { window.removeEventListener('resize', again); scheme?.removeEventListener?.('change', again); };
  }, []);

  function at(e: RPointerEvent<HTMLCanvasElement>): [number, number] {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * SIG_W, ((e.clientY - r.top) / r.height) * SIG_H];
  }
  function down(e: RPointerEvent<HTMLCanvasElement>) {
    if (strokes.current.length >= MAX_STROKES || pointCount(strokes.current) >= MAX_POINTS) { setFull(true); return; }
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drawing.current = true;
    strokes.current.push([]);
    const [x, y] = at(e);
    addPoint(strokes.current, x, y);
    setEmpty(false);
    paint();
  }
  function move(e: RPointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    e.preventDefault();
    const [x, y] = at(e);
    if (!addPoint(strokes.current, x, y)) { setFull(true); drawing.current = false; }
    paint();
  }
  function up() {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(finished(strokes.current));
  }
  function clear() {
    strokes.current = [];
    setFull(false);
    setEmpty(true);
    onChange(null);
    paint();
  }

  return (
    <div className="space-y-2">
      <canvas
        ref={canvas}
        role="img"
        aria-label={t('sign.pad')}
        data-signature-pad=""
        data-empty={empty ? 'true' : 'false'}
        className="block aspect-[8/3] w-full touch-none rounded-2xl border-[1.5px] border-ink-500 bg-white text-ink"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={up}
      />
      {full && <p className="text-caption text-warn" aria-live="polite">{t('sign.full')}</p>}
      <Button variant="secondary" icon={Eraser} onClick={clear} disabled={empty}>{t('sign.clear')}</Button>
    </div>
  );
}

/** A stored signature, drawn back as lines (never as a picture file). */
export function SignatureView({ strokes, name }: { strokes: Strokes; name: string }) {
  return (
    <svg viewBox={`0 0 ${SIG_W} ${SIG_H}`} role="img" aria-label={t('sign.drawnBy', { name })} data-signature=""
      className="block h-auto w-full max-w-60 rounded-xl border border-line bg-white text-ink">
      {strokes.map((s, i) => {
        const pts: string[] = [];
        for (let j = 0; j + 1 < s.length; j += 2) pts.push(`${s[j]!},${s[j + 1]!}`);
        return <polyline key={i} points={pts.join(' ')} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />;
      })}
    </svg>
  );
}
