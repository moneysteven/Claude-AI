import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { animate, motion } from "motion/react";
import { EASE, DUR, useReducedMotion } from "@/lib/motion";
import { clamp, displayName, drawPreview, finishTexture, ftIn, iconTypeFor, LIMITS, previewColour, swatches, zoomFor, type DrawProduct } from "./drawing";
import "./drawing.css";

/**
 * To-scale drawing of one quote line, the SAME style as the website estimator (DASHBOARD-BRIEF §4/§6):
 *  - width/height change ⇒ the drawing grows/shrinks smoothly from its on-screen size (transform only),
 *    and the camera zooms out for big openings, exactly like the website's GSAP tween;
 *  - finish change ⇒ the new frame colour cross-fades in over 200ms (opacity only).
 * Reduced motion: no scaling tween; the finish change is a 120ms fade.
 */
export function WindowDrawing({ product, width, height, finish, finishSwatches, className, caption = true, size = "md" }: {
  product: DrawProduct & { name: string };
  width: number | null; height: number | null; finish: string | null;
  finishSwatches?: Record<string, string> | null; className?: string; caption?: boolean; size?: "sm" | "md";
}) {
  const reduced = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const w = clamp(Number(width) || 36, LIMITS.w);
  const h = clamp(Number(height) || 48, LIMITS.h);
  const type = iconTypeFor(product);
  const k = zoomFor(w, h);
  const sw = swatches(finishSwatches);
  const colour = previewColour(product, finish, sw);
  const tex = finishTexture(finish);

  // finish layers: the newest fades in on top, the previous one is removed once it is covered
  const seq = useRef(0);
  const [layers, setLayers] = useState(() => [{ id: 0, colour, tex, first: true }]);
  useEffect(() => {
    setLayers((ls) => {
      const top = ls[ls.length - 1]!;
      if (top.colour === colour && top.tex === tex) return ls;
      return [...ls.slice(-1), { id: ++seq.current, colour, tex, first: false }];
    });
  }, [colour, tex]);
  useEffect(() => {
    if (layers.length < 2) return;
    const t = window.setTimeout(() => setLayers((ls) => ls.slice(-1)), (reduced ? DUR.reduced : 0.2) * 1000 + 40);
    return () => window.clearTimeout(t);
  }, [layers, reduced]);

  // size tween (transform only): from the size on screen now to the new size
  const winRef = useRef<SVGGElement>(null);
  const camRef = useRef<SVGGElement>(null);
  const shown = useRef<{ w: number; h: number; sx: number; sy: number; k: number } | null>(null);
  useLayoutEffect(() => {
    const win = winRef.current, cam = camRef.current;
    if (!win || !cam) return;
    const prev = shown.current;
    const fromSx = prev ? (prev.w * prev.sx) / w : 1, fromSy = prev ? (prev.h * prev.sy) / h : 1, fromK = prev ? prev.k : k;
    const apply = (p: number) => {
      const sx = fromSx + (1 - fromSx) * p, sy = fromSy + (1 - fromSy) * p, kk = fromK + (k - fromK) * p;
      win.setAttribute("transform", `scale(${sx} ${sy})`);
      cam.setAttribute("transform", `scale(${kk})`);
      shown.current = { w, h, sx, sy, k: kk };
    };
    if (!prev || reduced || (fromSx === 1 && fromSy === 1 && fromK === k)) { apply(1); return; }
    apply(0);
    const ctl = animate(0, 1, { duration: 0.5, ease: EASE, onUpdate: apply });
    return () => ctl.stop();
  }, [w, h, k, reduced]);

  const markup = drawPreview(type, w, h, product);
  const label = `${displayName(product)}, ${w} by ${h} inches${finish ? `, ${finish} finish` : ""}, drawn to scale`;
  const vars = { "--est-wood": `url(#${uid}-wood)`, "--est-alu": `url(#${uid}-alu)`, "--est-glass": `url(#${uid}-glass)` } as CSSProperties;

  return (
    <figure className={className} style={{ margin: 0 }}>
      <svg className="qd-pv" viewBox="0 0 120 96" role="img" aria-label={label} focusable="false" style={{ ...vars, maxWidth: size === "sm" ? 220 : undefined }}>
        <defs>
          <pattern id={`${uid}-grid`} patternUnits="userSpaceOnUse" width="12" height="12"><path d="M12 0H0V12" fill="none" stroke="#C9CED6" strokeWidth=".3" /></pattern>
          <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#E8F6FC" /><stop offset=".5" stopColor="#CFEAF7" /><stop offset="1" stopColor="#F2FAFE" />
          </linearGradient>
          <linearGradient id={`${uid}-alu`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F7F8FA" /><stop offset=".38" stopColor="#D9DEE4" /><stop offset=".52" stopColor="#FFFFFF" /><stop offset=".70" stopColor="#C9CED6" /><stop offset="1" stopColor="#EEF0F3" />
          </linearGradient>
          <pattern id={`${uid}-wood`} patternUnits="userSpaceOnUse" width="3" height="40">
            <rect width="3" height="40" fill="#8A5A3B" /><path d="M.6 0C1.1 10 .2 22 .8 40M2.1 0C1.8 14 2.5 26 2.2 40" fill="none" stroke="#3B2314" strokeOpacity=".35" strokeWidth=".25" />
          </pattern>
        </defs>
        <g transform="translate(60 90)">
          <g ref={camRef}>
            <rect x="-1200" y="-1200" width="2400" height="1200" fill={`url(#${uid}-grid)`} />
            <g ref={winRef}>
              {layers.map((l) => (
                <motion.g key={l.id} className="est-pv-win" data-tex={l.tex || undefined} style={{ ["--est-frame" as string]: l.colour }}
                  initial={l.first ? false : { opacity: 0 }} animate={{ opacity: 1 }}
                  transition={{ duration: reduced ? DUR.reduced : 0.2, ease: "linear" }}
                  dangerouslySetInnerHTML={{ __html: markup }} />
              ))}
            </g>
          </g>
          <path d="M-70 0H70" className="est-pv-ground" />
        </g>
      </svg>
      {caption ? (
        <figcaption className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-[14px] font-semibold text-ink">
          <span className="tnum">{w}″ × {h}″ ({ftIn(w)} × {ftIn(h)})</span>
          <span className="font-normal text-muted">{k < 1 ? "Zoomed out · 1 square = 1 ft" : "1 square = 1 ft"}</span>
        </figcaption>
      ) : null}
    </figure>
  );
}
