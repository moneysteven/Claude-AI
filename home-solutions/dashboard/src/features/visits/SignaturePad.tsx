import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { Button } from "@/components/ui";
import "./opening.css";

export interface SignaturePadHandle { toBlob: () => Promise<Blob | null>; clear: () => void; isEmpty: () => boolean }

/** Finger / pen / mouse signature on a white canvas (PNG). Keyboard users: the person signs on the device. */
export const SignaturePad = forwardRef<SignaturePadHandle, { label: string; onChange?: (empty: boolean) => void }>(function SignaturePad({ label, onChange }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [empty, setEmpty] = useState(true);

  const fit = () => {
    const c = canvas.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, r.width, r.height);
    ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#182333";
  };
  useEffect(() => { fit(); }, []);

  const mark = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const setEmptyState = (v: boolean) => { setEmpty(v); onChange?.(v); };

  useImperativeHandle(ref, () => ({
    toBlob: () => new Promise((res) => { if (!canvas.current || empty) res(null); else canvas.current.toBlob((b) => res(b), "image/png"); }),
    clear: () => { fit(); setEmptyState(true); },
    isEmpty: () => empty
  }));

  return (
    <div className="grid gap-2">
      <canvas ref={canvas} className="sig-pad" role="img" aria-label={label}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; last.current = mark(e); }}
        onPointerMove={(e) => {
          if (!drawing.current || !last.current) return;
          const ctx = e.currentTarget.getContext("2d");
          const p = mark(e);
          if (!ctx) return;
          ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
          last.current = p;
          if (empty) setEmptyState(false);
        }}
        onPointerUp={() => { drawing.current = false; last.current = null; }}
        onPointerCancel={() => { drawing.current = false; last.current = null; }} />
      <div className="flex items-center justify-between gap-2 text-[13px] text-muted">
        <span>{empty ? "Ask the customer to sign in the box with a finger." : "Signed."}</span>
        <Button size="sm" variant="ghost" icon={Eraser} onClick={() => { fit(); setEmptyState(true); }} disabled={empty}>Clear</Button>
      </div>
    </div>
  );
});
