import { formatJMD } from "@/lib/format";
import { cn } from "@/lib/cn";

/**
 * Money, always "JMD $25,650.00" with tabular numerals.
 * null/undefined ⇒ "Price on request" (catalogue) or "TBC" (quotes/kanban): pick with `empty`.
 * Never invent a price: pass null when the DB has null.
 */
export function Money({ value, empty = "request", className, strong }: {
  value: number | string | null | undefined; empty?: "request" | "tbc" | "dash"; className?: string; strong?: boolean;
}) {
  const text = formatJMD(value);
  if (text === null) {
    const label = empty === "tbc" ? "TBC" : empty === "dash" ? "—" : "Price on request";
    return <span className={cn("text-muted", className)}>{label}</span>;
  }
  return <span className={cn("tnum whitespace-nowrap", strong && "font-semibold text-ink", className)}>{text}</span>;
}
