import { History } from "lucide-react";
import { Card, CardHeader, EmptyState, ListSkeleton, RelativeTime } from "@/components/ui";
import { formatDateTime, formatJMD } from "@/lib/format";
import { KIND_LABEL, errText, methodLabel, stageLabel, useJobAudit, type AuditRow, type JobDetail, type JobStage, type PaymentKind, type PaymentMethod } from "./api";
import { dayLabel } from "./dates";

/** Audit trail for the job, its invoice(s) and payments (public.audit_log; RLS: owner and manager only). */
export function AuditCard({ detail, names }: { detail: JobDetail; names: Record<string, string> }) {
  const q = useJobAudit(detail, true);
  const rows = q.data ?? [];
  const invNo = (id: string | null) => detail.invoices.find((i) => i.id === id)?.number ?? "Invoice";
  return (
    <Card as="section" aria-labelledby="job-audit">
      <CardHeader id="job-audit" eyebrow="Owner and manager only" title="Audit trail" />
      {q.isPending ? <div className="px-5 pb-5"><ListSkeleton rows={3} /></div> : q.isError ? (
        <p className="px-5 pb-5 text-[14px] text-muted">The audit trail could not load: {errText(q.error)}</p>
      ) : rows.length === 0 ? (
        <EmptyState compact icon={History} title="Nothing recorded yet">Stage moves, installer changes, the signature and every payment, refund and void are recorded here automatically.</EmptyState>
      ) : (
        <ol className="relative mx-5 mb-5 grid gap-3 border-l border-line pl-4">
          {rows.map((r) => (
            <li key={r.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-surface bg-sky" aria-hidden />
              <p className="text-[14px] text-ink">{describe(r, invNo)}</p>
              <p className="text-[12.5px] text-muted">
                {r.actor ? names[r.actor] ?? "Staff" : "System"} · <RelativeTime value={r.at} /> <span className="sr-only">({formatDateTime(r.at)})</span>
              </p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

const str = (v: unknown) => (v === null || v === undefined || v === "" ? null : String(v));

function describe(r: AuditRow, invNo: (id: string | null) => string): string {
  const o = r.old_data ?? {};
  const n = r.new_data ?? {};
  const f = new Set(r.changed_fields ?? []);
  if (r.table_name === "payments") {
    const what = `${n.is_refund ? "Refund" : KIND_LABEL[(n.kind as PaymentKind) ?? "balance"] ?? "Payment"} ${formatJMD(n.amount as number) ?? ""} (${methodLabel(n.method as PaymentMethod)})`;
    if (r.action === "INSERT") return `${what} recorded${str(n.reference) ? `, ref ${n.reference}` : ""}`;
    if (f.has("voided_at") && n.voided_at) return `${what} voided: ${str(n.void_reason) ?? "no reason given"}`;
    return `${what} changed (${[...f].join(", ")})`;
  }
  if (r.table_name === "invoices") {
    const no = invNo(str(n.id ?? o.id));
    if (r.action === "INSERT") return `${no} issued for ${formatJMD(n.total as number) ?? "TBC"}`;
    const parts: string[] = [];
    if (f.has("amount_paid")) parts.push(`paid now ${formatJMD(n.amount_paid as number)}`);
    if (f.has("status")) parts.push(`status ${str(o.status)} → ${str(n.status)}`);
    if (f.has("voided_at") && n.voided_at) parts.push("voided");
    return `${no}: ${parts.join(", ") || [...f].join(", ")}`;
  }
  if (r.action === "INSERT") return `Job ${str(n.number) ?? ""} created${n.contract_total !== null && n.contract_total !== undefined ? ` for ${formatJMD(n.contract_total as number)}` : ""}`;
  const parts: string[] = [];
  if (f.has("stage")) parts.push(`Stage ${stageLabel(o.stage as JobStage)} → ${stageLabel(n.stage as JobStage)}`);
  if (f.has("assigned_installer")) parts.push(n.assigned_installer ? "Installer assigned" : "Installer removed");
  if (f.has("signature_path") && n.signature_path) parts.push(`Customer signature taken${str(n.signed_by_name) ? ` (${n.signed_by_name})` : ""}`);
  if (f.has("deposit_due")) parts.push(`Deposit due ${formatJMD(o.deposit_due as number) ?? "not set"} → ${formatJMD(n.deposit_due as number) ?? "not set"}`);
  if (f.has("contract_total")) parts.push(`Contract total ${formatJMD(o.contract_total as number) ?? "TBC"} → ${formatJMD(n.contract_total as number) ?? "TBC"}`);
  if (f.has("install_date")) parts.push(`Install date ${n.install_date ? dayLabel(String(n.install_date)) : "cleared"}`);
  return parts.join(" · ") || `Job updated (${[...f].join(", ")})`;
}
