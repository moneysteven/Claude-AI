import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { AnimatedNumber } from "./AnimatedNumber";
import { formatJMD, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * Live KPI tile. `value` null ⇒ "—" (not loaded / not connected). Money tiles use format="money".
 * When the value goes UP, the number rolls up over 600ms and the tile pulses ONE thin sky ring.
 */
export function StatTile({ label, value, format = "count", icon: Icon, hint, href, className, loading }: {
  label: string; value: number | null; format?: "count" | "money"; icon?: LucideIcon; hint?: string; href?: string; className?: string; loading?: boolean;
}) {
  const prev = useRef(value);
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    if (value !== null && prev.current !== null && value > prev.current && !prefersReducedMotion()) setPulse((p) => p + 1);
    prev.current = value;
  }, [value]);

  const fmt = (n: number) => (format === "money" ? formatJMD(Math.round(n * 100) / 100) ?? "—" : formatNumber(Math.round(n)));
  const body = (
    <>
      {pulse ? (
        <span key={pulse} aria-hidden className="pointer-events-none absolute -inset-px rounded-card border border-sky"
          style={{ animation: "hs-ring 600ms cubic-bezier(.22,1,.36,1) forwards" }} />
      ) : null}
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-semibold leading-5 text-muted md:text-[13.5px]">{label}</p>
        {Icon ? <span className="hidden size-9 shrink-0 place-items-center rounded-[10px] bg-accent-tint text-sky-ink md:grid dark:text-sky-hover"><Icon className="size-[18px]" aria-hidden /></span> : null}
      </div>
      <div className={cn("mt-auto flex h-10 items-center pt-2 text-ink num", format === "money" ? "text-[19px] md:text-[22px] xl:text-[24px]" : "text-[26px] md:text-[30px]")} aria-live="polite">
        {loading ? <span className="skeleton inline-block h-8 w-24 align-middle" /> : value === null ? <span className="text-muted">—<span className="sr-only">not available</span></span> : (
          <>
            {/* The rolling digits are visual only; screen readers get the final value. */}
            <AnimatedNumber value={value} format={fmt} aria-hidden />
            <span className="sr-only">{fmt(value)}</span>
          </>
        )}
      </div>
      {hint ? <p className="mt-1 hidden text-[13px] text-muted md:block">{hint}</p> : null}
    </>
  );
  const cls = cn("card relative flex h-full flex-col p-4 md:min-h-[136px]", href && "no-underline transition-shadow duration-200 ease-out hover:shadow-lift", className);
  // No aria-label: the link's name is its own text (label, value, hint), so it always matches what is shown.
  return href ? <Link to={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}
