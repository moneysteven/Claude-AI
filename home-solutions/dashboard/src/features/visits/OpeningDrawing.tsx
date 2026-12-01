import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { animate } from "motion/react";
import { EASE, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { defaultSize, displayName, drawPreview, feetInches, frameColour, iconTypeFor, LIMITS, type DrawProduct } from "./drawing";
import "./opening.css";

const clamp = (v: number, [a, b]: readonly [number, number]) => Math.min(b, Math.max(a, v));

/**
 * The website estimator's to-scale drawing (1 square = 1 ft). Redraws smoothly as width / height
 * change (550ms, the site's ease-out); the frame colour cross-fades 200ms when the finish changes.
 * Reduced motion: the drawing jumps straight to the new size.
 */
export function OpeningDrawing({ product, finish, w, h, className, caption = true }: {
  product: DrawProduct | null; finish?: string | null; w: number | null | undefined; h: number | null | undefined;
  className?: string; caption?: boolean;
}) {
  const reduced = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const type = iconTypeFor(product);
  const sized = !!w && !!h && w > 0 && h > 0;
  const fallback = defaultSize(type);
  const tw = clamp(sized ? Number(w) : fallback.w, LIMITS.w);
  const th = clamp(sized ? Number(h) : fallback.h, LIMITS.h);

  const [view, setView] = useState({ w: tw, h: th });
  const cur = useRef(view);
  useEffect(() => {
    const from = cur.current;
    if (reduced || (from.w === tw && from.h === th)) { cur.current = { w: tw, h: th }; setView(cur.current); return; }
    const c = animate(0, 1, {
      duration: 0.55, ease: EASE,
      onUpdate: (t) => { cur.current = { w: from.w + (tw - from.w) * t, h: from.h + (th - from.h) * t }; setView(cur.current); }
    });
    return () => c.stop();
  }, [tw, th, reduced]);

  const k = Math.min(1, 108 / view.w, 82 / view.h);
  const tex = /wood/i.test(finish ?? "") ? "wood" : /anodi/i.test(finish ?? "") ? "alu" : "";
  const name = product ? displayName(product) : "Opening";
  const desc = sized ? `${name}, ${tw} by ${th} inches${finish ? `, ${finish} finish` : ""}, drawn to scale` : `${name}, size to confirm`;
  const winStyle = {
    "--frame": frameColour(product, finish),
    "--pv-glass": `url(#${uid}-glass)`, "--pv-alu": `url(#${uid}-alu)`, "--pv-wood": `url(#${uid}-wood)`
  } as CSSProperties;

  return (
    <figure className={cn("m-0 grid gap-2", className)}>
      <svg className="pv-svg" viewBox="0 0 120 96" role="img" aria-label={desc} focusable="false">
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
          <g transform={`scale(${k})`}>
            <rect x="-1200" y="-1200" width="2400" height="1200" fill={`url(#${uid}-grid)`} />
            {/* Markup is built from numbers and fixed class names only (drawing.ts), never from user text. */}
            <g className="pv-win" data-tex={tex} style={winStyle} opacity={sized ? 1 : 0.55}
              dangerouslySetInnerHTML={{ __html: drawPreview(type, view.w, view.h, product) }} />
          </g>
          <path d="M-70 0H70" className="pv-ground" />
        </g>
      </svg>
      {caption ? (
        <figcaption className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-[14px] font-semibold text-ink">
          <span className="tnum">{sized ? `${tw}″ × ${th}″ (${feetInches(tw)} × ${feetInches(th)})` : "Size to confirm"}</span>
          <span className="font-normal text-muted">{k < 1 ? "Zoomed out · 1 square = 1 ft" : "1 square = 1 ft"}</span>
        </figcaption>
      ) : null}
    </figure>
  );
}
