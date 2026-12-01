import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Card, CardHeader, DateTime, Field, Input, OwnerFill, Select, Textarea, useToast } from "@/components/ui";
import { errText, updateJob, type JobDetail, type JobRow } from "./api";
import { dayLabel } from "./dates";

type Editable = Pick<JobRow, "install_date" | "production_due" | "assigned_installer" | "deposit_due" | "notes">;
const LABEL: Record<keyof Editable, string> = {
  install_date: "Install date", production_due: "Production due", assigned_installer: "Installer", deposit_due: "Deposit due", notes: "Notes"
};

/** Dates, installer, deposit due and notes. Each change saves straight away with an Undo toast. */
export function DetailsCard({ detail, staff, editable }: { detail: JobDetail; staff: { id: string; name: string; role: string | null }[]; editable: boolean }) {
  const { job, quote } = detail;
  const qc = useQueryClient();
  const toast = useToast();
  const [deposit, setDeposit] = useState(job.deposit_due === null ? "" : String(job.deposit_due));
  const [notes, setNotes] = useState(job.notes ?? "");
  useEffect(() => setDeposit(job.deposit_due === null ? "" : String(job.deposit_due)), [job.deposit_due]);
  useEffect(() => setNotes(job.notes ?? ""), [job.notes]);

  const save = async <K extends keyof Editable>(field: K, value: Editable[K]) => {
    const before = job[field];
    if (before === value) return;
    const local = (v: Editable[K]) => qc.setQueriesData<JobDetail | null>({ queryKey: ["jobs", "detail"] }, (old) => (old && old.job.id === job.id ? { ...old, job: { ...old.job, [field]: v } } : old));
    local(value);
    try {
      await updateJob(job.id, { [field]: value } as Partial<JobRow>);
      toast.show({
        title: `${LABEL[field]} saved`, tone: "success",
        action: { label: "Undo", onClick: () => { local(before); void updateJob(job.id, { [field]: before } as Partial<JobRow>).catch((e) => toast.show({ title: "Could not undo", description: errText(e), tone: "error" })).finally(() => void qc.invalidateQueries({ queryKey: ["jobs"] })); } }
      });
    } catch (e) {
      local(before);
      toast.show({ title: `Could not save ${LABEL[field].toLowerCase()}`, description: errText(e), tone: "error" });
    } finally { void qc.invalidateQueries({ queryKey: ["jobs"] }); }
  };

  const timeline: { label: string; at: string | null; date?: boolean }[] = [
    { label: "Job created", at: job.created_at },
    { label: "Quote accepted", at: quote?.accepted_at ?? null },
    { label: "First deposit taken", at: job.deposit_paid_at },
    { label: "Ready to install", at: job.ready_at },
    { label: "Installed", at: job.installed_at },
    { label: "Customer signed", at: job.signed_at },
    { label: "Closed", at: job.closed_at }
  ];

  return (
    <Card as="section" aria-labelledby="job-dates">
      <CardHeader id="job-dates" eyebrow="Schedule" title="Dates and installer" />
      <div className="grid gap-3 px-5 pb-4 md:grid-cols-2">
        <Field label="Install date" hint={job.install_date ? dayLabel(job.install_date) : "Not booked yet"}>
          <Input type="date" value={job.install_date ?? ""} disabled={!editable} onChange={(e) => void save("install_date", e.target.value || null)} />
        </Field>
        <Field label="Production due" hint={job.production_due ? dayLabel(job.production_due) : "When the items should be ready"}>
          <Input type="date" value={job.production_due ?? ""} disabled={!editable} onChange={(e) => void save("production_due", e.target.value || null)} />
        </Field>
        <Field label="Installer">
          <Select value={job.assigned_installer ?? ""} disabled={!editable} onChange={(e) => void save("assigned_installer", e.target.value || null)}>
            <option value="">Not assigned</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.name}{s.role && s.role !== "installer" ? ` (${s.role.replace("_", " ")})` : ""}</option>)}
            {job.assigned_installer && !staff.some((s) => s.id === job.assigned_installer) ? <option value={job.assigned_installer}>Current installer</option> : null}
          </Select>
        </Field>
        <Field label="Deposit due (JMD)" hint={job.deposit_due === null ? undefined : "What the customer should pay up front"}>
          <Input type="number" inputMode="decimal" min={0} step={0.01} value={deposit} disabled={!editable} placeholder="Not set" className="tnum"
            onChange={(e) => setDeposit(e.target.value)}
            onBlur={() => { const v = deposit.trim() === "" ? null : Math.round(Number(deposit) * 100) / 100; if (v === null || v >= 0) void save("deposit_due", v); }} />
        </Field>
        {job.deposit_due === null ? <p className="text-[13px] text-muted md:col-span-2"><OwnerFill>deposit policy</OwnerFill></p> : null}
        <Field label="Notes" optional className="md:col-span-2">
          <Textarea rows={3} value={notes} disabled={!editable} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {editable && notes !== (job.notes ?? "") ? (
          <div className="md:col-span-2"><Button size="sm" onClick={() => void save("notes", notes.trim() ? notes : null)}>Save notes</Button></div>
        ) : null}
      </div>
      <div className="border-t border-line px-5 py-4">
        <h3 className="mb-2 text-[14px] font-bold text-ink">Key dates</h3>
        <ol className="grid gap-1.5 text-[14px]">
          {timeline.map((t) => (
            <li key={t.label} className="flex items-baseline justify-between gap-3">
              <span className={t.at ? "text-body" : "text-muted"}>{t.label}</span>
              {t.at ? <DateTime value={t.at} className="text-right text-ink" /> : <span className="text-muted">—</span>}
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}
