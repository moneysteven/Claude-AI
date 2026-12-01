// Formatting rules (DASHBOARD-BRIEF "Facts"): currency JMD shown "JMD $25,650.00",
// time zone America/Jamaica, sizes in inches, phones shown 876-957-9360.
// Always render money with the <Money> component (tabular numerals) or formatJMD().

export const TIME_ZONE = "America/Jamaica";
export const LOCALE = "en-JM";

const moneyFmt = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true });

/** 25650 -> "JMD $25,650.00". null/undefined -> null (caller decides "Price on request" vs "TBC"). */
export function formatJMD(value: number | string | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return null;
  const sign = n < 0 ? "-" : "";
  return `${sign}JMD $${moneyFmt.format(Math.abs(n))}`;
}

/** Compact for tight tiles: 1250000 -> "JMD $1.25M". Use only where the full value is one tap away. */
export function formatJMDCompact(value: number | null | undefined): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const c = new Intl.NumberFormat(LOCALE, { notation: "compact", maximumFractionDigits: 2 }).format(value);
  return `JMD $${c}`;
}

export function formatNumber(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

/** Inches: 36 -> 36″ ; sizeInches(36, 48) -> 36″ × 48″ */
export const inches = (n: number) => `${formatNumber(n, Number.isInteger(n) ? 0 : 2)}″`;
export const sizeInches = (w: number, h: number) => `${inches(w)} × ${inches(h)}`;

/* ---------- phones (Jamaica, NANP area codes 876 / 658) ---------- */

/** Digits-only 10-digit national number or null. Accepts +1 876…, 1876…, 876…, 957-9360 (assumes 876). */
export function normalizeJamaicanPhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let d = input.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  if (d.length === 7) d = "876" + d;
  if (d.length !== 10) return null;
  if (!/^(876|658)/.test(d)) return null;
  return d;
}

/** "+18769579360" -> "876-957-9360". Unparseable input is returned unchanged. */
export function formatPhone(input: string | null | undefined): string {
  if (!input) return "";
  const d = normalizeJamaicanPhone(input);
  if (!d) return input;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

/** tel: link target, E.164. */
export const telHref = (input: string) => {
  const d = normalizeJamaicanPhone(input);
  return d ? `tel:+1${d}` : `tel:${input}`;
};
/** wa.me link (free; staff press send, nothing auto-sends). */
export const whatsappHref = (input: string, text?: string) => {
  const d = normalizeJamaicanPhone(input);
  const q = text ? `?text=${encodeURIComponent(text)}` : "";
  return d ? `https://wa.me/1${d}${q}` : null;
};

/* ---------- dates (America/Jamaica, no DST: UTC-5 all year) ---------- */

type DateInput = string | number | Date;
const toDate = (d: DateInput) => (d instanceof Date ? d : new Date(d));

export function formatDate(d: DateInput, style: "short" | "medium" | "long" = "medium"): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, dateStyle: style }).format(toDate(d));
}
/** "2:05 PM" */
export function formatTime(d: DateInput): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true }).format(toDate(d));
  return parts;
}
export function formatDateTime(d: DateInput): string {
  return `${formatDate(d, "medium")}, ${formatTime(d)}`;
}
/** Weekday + date, e.g. "Tue, 1 Dec 2026" */
export function formatDay(d: DateInput): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(toDate(d));
}

/** YYYY-MM-DD for "today" in Jamaica (use for date filters, not the browser's zone). */
export function jamaicaDateKey(d: DateInput = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(toDate(d));
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const SHORT: Record<string, string> = { minute: "min", minutes: "mins" };
/** "just now", "1 min ago", "3 hours ago", "yesterday". */
export function formatRelative(d: DateInput, now: Date = new Date()): string {
  const diff = (toDate(d).getTime() - now.getTime()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 45) return "just now";
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["minute", 60], ["hour", 3600], ["day", 86400], ["week", 604800], ["month", 2629800], ["year", 31557600]
  ];
  let unit: Intl.RelativeTimeFormatUnit = "minute";
  let size = 60;
  for (const [u, s] of units) if (abs >= s) { unit = u; size = s; }
  return rtf.format(Math.round(diff / size), unit).replace(/\bminutes?\b/, (m) => SHORT[m] ?? m);
}
