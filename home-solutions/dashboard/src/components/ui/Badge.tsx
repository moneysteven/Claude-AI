import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Enum } from "@/lib/database.types";

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "error" | "navy";

// All tone pairs pass WCAG AA for 12–13px text (success uses the derived #18753F ink).
const TONE: Record<BadgeTone, string> = {
  neutral: "bg-surface-2 text-muted border border-line",
  info: "bg-sky-tint text-sky-ink dark:bg-accent-tint dark:text-sky-hover",
  success: "bg-success-bg text-success-ink dark:bg-[#1F8A4C]/20 dark:text-[#5BC48A]",
  warning: "bg-warning-bg text-warning dark:bg-[#9A5B00]/25 dark:text-[#F0B44C]",
  error: "bg-error-bg text-error dark:bg-[#B42318]/25 dark:text-[#F2877E]",
  navy: "bg-navy text-white dark:bg-white/10"
};

export function Badge({ tone = "neutral", children, dot, className }: { tone?: BadgeTone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-[12.5px] font-semibold leading-5 whitespace-nowrap", TONE[tone], className)}>
      {dot ? <span className="size-1.5 rounded-full bg-current" aria-hidden /> : null}
      {children}
    </span>
  );
}

/* ---------- statuses (DASHBOARD-BRIEF §2) ---------- */
export const QUOTE_STATUSES = ["new", "measuring", "pricing", "sent", "accepted", "lost", "expired"] as const;
export const VISIT_STATUSES = ["requested", "confirmed", "done", "no_show", "cancelled"] as const;
export const JOB_STATUSES = ["deposit", "production", "ready", "install_scheduled", "installed", "snagging", "closed"] as const;
// Kept identical to the DB enums (checked at compile time below).
export type QuoteStatus = Enum<"quote_status">;
export type VisitStatus = Enum<"site_visit_status">;
export type JobStatus = Enum<"job_stage">;
export type VisitRequestStatus = Enum<"visit_request_status">;
const _q: readonly QuoteStatus[] = QUOTE_STATUSES; const _v: readonly VisitStatus[] = VISIT_STATUSES; const _j: readonly JobStatus[] = JOB_STATUSES;
void _q; void _v; void _j;

const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  // quotes
  new: { label: "New", tone: "info" },
  measuring: { label: "Measuring", tone: "neutral" },
  pricing: { label: "Pricing", tone: "warning" },
  sent: { label: "Sent", tone: "navy" },
  accepted: { label: "Accepted", tone: "success" },
  lost: { label: "Lost", tone: "error" },
  expired: { label: "Expired", tone: "neutral" },
  // site visits
  requested: { label: "Requested", tone: "info" },
  confirmed: { label: "Confirmed", tone: "navy" },
  done: { label: "Done", tone: "success" },
  no_show: { label: "No-show", tone: "error" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  // website visit requests (visit_request_status: new | contacted | scheduled | cancelled)
  contacted: { label: "Contacted", tone: "warning" },
  scheduled: { label: "Scheduled", tone: "success" },
  // jobs
  deposit: { label: "Deposit", tone: "info" },
  production: { label: "Production / ordering", tone: "warning" },
  ready: { label: "Ready", tone: "navy" },
  install_scheduled: { label: "Install scheduled", tone: "info" },
  installed: { label: "Installed", tone: "success" },
  snagging: { label: "Snagging", tone: "warning" },
  closed: { label: "Closed", tone: "neutral" }
};

export const statusLabel = (s: string) => STATUS[s]?.label ?? s.replace(/_/g, " ");

/** Quote / visit / job status pill with a dot. Unknown statuses render neutral. */
export function StatusPill({ status, className }: { status: QuoteStatus | VisitStatus | JobStatus | VisitRequestStatus | (string & {}); className?: string }) {
  const s = STATUS[status] ?? { label: statusLabel(status), tone: "neutral" as BadgeTone };
  return <Badge tone={s.tone} dot className={className}>{s.label}</Badge>;
}
