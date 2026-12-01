import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { Button } from "@/components/ui";

export interface SignaturePadHandle { toBlob: () => Promise<Blob | null>; clear: () => void }

/**
 * Finger / pen / mouse signature on a white canvas, exported as PNG (≤2 MB, the job-signatures bucket limit).
 * The canvas stays white in dark mode so the saved image always looks like ink on paper.
 */
export const SignaturePad = forwardRef<SignaturePadHandle, { label: string; onChange?: (empty: boolean) => void }>(function SignaturePad({ label, onChange }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [empty, setEmpty] = useState(true);
  const setE = (v: boolean) => { setEmpty(v); onChange?.(v); };

  const fit = () => {
    const c = canvas.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.max(1, Math.round(r.width * dpr));
    c.height = Math.max(1, Math.round(r.height * dpr));
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, r.width, r.height);
    ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#182333";
  };
  useEffect(() => { fit(); }, []);

  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  useImperativeHandle(ref, () => ({
    toBlob: () => new Promise((res) => { if (!canvas.current || empty) res(null); else canvas.current.toBlob((b) => res(b), "image/png"); }),
    clear: () => { fit(); setE(true); }
  }));

  return (
    <div className="grid gap-2">
      <canvas ref={canvas} role="img" aria-label={label}
        className="block h-[200px] w-full cursor-crosshair rounded-card border border-dashed border-[#9AA1AB] bg-white [touch-action:none]"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; last.current = at(e);
          const ctx = e.currentTarget.getContext("2d");
          if (ctx && last.current) { ctx.beginPath(); ctx.arc(last.current.x, last.current.y, 1.1, 0, Math.PI * 2); ctx.fillStyle = "#182333"; ctx.fill(); }
        }}
        onPointerMove={(e) => {
          if (!drawing.current || !last.current) return;
          const ctx = e.currentTarget.getContext("2d");
          const p = at(e);
          if (!ctx) return;
          ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
          last.current = p;
          if (empty) setE(false);
        }}
        onPointerUp={() => { drawing.current = false; last.current = null; }}
        onPointerCancel={() => { drawing.current = false; last.current = null; }} />
      <div className="flex items-center justify-between gap-2 text-[13px] text-muted">
        <span aria-live="polite">{empty ? "Ask the customer to sign in the box with a finger or the mouse." : "Signed. Press Clear to start again."}</span>
        <Button size="sm" variant="ghost" icon={Eraser} onClick={() => { fit(); setE(true); }} disabled={empty}>Clear</Button>
      </div>
    </div>
  );
});
