import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Logo } from "./Logo";
import { EASE_CSS, DUR_MS, prefersReducedMotion } from "@/lib/motion";
import { DOORS_DELAY_S, isRouteLoading, markDoorsStarted } from "@/lib/entrance";

/**
 * The website's sliding-door transition (../src/sections/intro): two panels with an aluminium
 * stile + handle meet in the middle and part. Here the panels are the aluminium gradient
 * (DASHBOARD-BRIEF §6) and carry the logo split down the middle.
 *  mode "close": panels slide in from the sides (used on the sign-in screen after success)
 *  mode "open":  panels start closed and slide apart over 500ms to reveal the dashboard. While the first route's
 *                 code is still loading (a route Suspense fallback is mounted) they stay closed.
 * WAAPI only, transform/opacity only. Reduced motion: 120ms fade.
 */
const HOLD_MAX_MS = 2500;

export function SlidingDoors({ mode, onDone }: { mode: "open" | "close"; onDone?: () => void }) {
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });

  const started = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => {
    if (started.current) return;
    const t0 = performance.now();
    let raf = 0, readyFrames = 0;
    // "open": hold the doors closed until the screen itself has rendered in <main> and no route Suspense
    // fallback is mounted (its code is still loading), steady for 2 frames, so they reveal the real screen
    // and never a skeleton. Gives up after HOLD_MAX_MS so a slow or failed chunk can't keep them shut.
    const tick = () => {
      if (mode === "open" && performance.now() - t0 < HOLD_MAX_MS) {
        const ready = !isRouteLoading() && (document.getElementById("main")?.childElementCount ?? 0) > 0;
        readyFrames = ready ? readyFrames + 1 : 0;
        if (readyFrames < 2) { raf = requestAnimationFrame(tick); return; }
      }
      start();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);

    function start() {
      const l = left.current, r = right.current, el = root.current;
      if (!l || !r || !el) return;
      started.current = true;
      if (mode === "open") markDoorsStarted();
      const reduced = prefersReducedMotion();
      let anims: Animation[];
      if (reduced) {
        anims = [el.animate(mode === "open" ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: DUR_MS.reduced, fill: "forwards" })];
      } else {
        const shut = "translateX(0)";
        const offL = "translateX(-101%)", offR = "translateX(101%)";
        const opts: KeyframeAnimationOptions = { duration: mode === "open" ? DUR_MS.door : 280, easing: EASE_CSS, fill: "forwards", delay: mode === "open" ? DOORS_DELAY_S * 1000 : 0 };
        anims = [
          l.animate(mode === "open" ? [{ transform: shut }, { transform: offL }] : [{ transform: offL }, { transform: shut }], opts),
          r.animate(mode === "open" ? [{ transform: shut }, { transform: offR }] : [{ transform: offR }, { transform: shut }], opts)
        ];
      }
      Promise.all(anims.map((a) => a.finished)).then(() => { if (alive.current) done.current?.(); }).catch(() => {});
    }
  }, [mode]);

  const half = (side: "l" | "r") => (
    <div ref={side === "l" ? left : right} data-door={side}
      className="absolute inset-y-0 w-[50.5%] overflow-hidden will-change-transform"
      style={{ [side === "l" ? "left" : "right"]: 0, background: "var(--alu-gradient)", transform: mode === "close" ? `translateX(${side === "l" ? "-101%" : "101%"})` : undefined }}>
      {/* the logo sits at the viewport centre; each door shows its half */}
      <div className="absolute inset-y-0 grid w-[100vw] place-items-center" style={{ [side === "l" ? "left" : "right"]: 0 }}>
        <Logo className="h-auto w-[min(62vw,320px)] opacity-90" />
      </div>
      {/* meeting stile + handle, like the site's doors */}
      <span className="absolute inset-y-0 w-[6px]" style={{ [side === "l" ? "right" : "left"]: 0, background: "linear-gradient(180deg,#C9CED6,#9AA1AB 50%,#C9CED6)" }} />
      <span className="absolute top-1/2 -mt-12 h-24 w-[5px] rounded" style={{ [side === "l" ? "right" : "left"]: 18, background: "linear-gradient(180deg,#9AA1AB,#5B6472 50%,#9AA1AB)" }} />
      <span className="absolute inset-0" style={{ background: "linear-gradient(112deg,transparent 30%,rgba(255,255,255,.35) 45%,transparent 55%)" }} />
    </div>
  );

  return createPortal(
    <div ref={root} className="fixed inset-0 z-[200] pointer-events-none" aria-hidden data-doors={mode}>
      {half("l")}
      {half("r")}
    </div>,
    document.body
  );
}
