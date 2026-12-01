import { useEffect, useState } from "react";
import { formatDate, formatDateTime, formatDay, formatRelative, formatTime } from "@/lib/format";

type D = string | number | Date;
const iso = (d: D) => new Date(d).toISOString();

/** A date/time in America/Jamaica inside a <time> element. */
export function DateTime({ value, format = "datetime", className }: { value: D; format?: "date" | "time" | "datetime" | "day"; className?: string }) {
  const text = format === "date" ? formatDate(value) : format === "time" ? formatTime(value) : format === "day" ? formatDay(value) : formatDateTime(value);
  return <time dateTime={iso(value)} className={className}>{text}</time>;
}

/** "1 min ago" that refreshes every 30s; full Jamaica date/time on hover. */
export function RelativeTime({ value, className }: { value: D; className?: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 30_000);
    return () => window.clearInterval(t);
  }, []);
  return <time dateTime={iso(value)} title={formatDateTime(value)} className={className}>{formatRelative(value)}</time>;
}
