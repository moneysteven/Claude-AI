import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileCheck2 } from "lucide-react";
import { Button, ButtonLink, Drawer, EmptyState, Field, Input, ListSkeleton, Money, RelativeTime, SampleDataLabel, Select, useToast } from "@/components/ui";
import { useBranch, type BranchScope } from "@/lib/branches";
import { cn } from "@/lib/cn";
import { convertQuote, errText, useAcceptedQuotes, useAssignable, type AcceptedQuote } from "./api";

/** Accepted quotes that are not jobs yet → convert_quote_to_job (job + invoice; safe to press twice). */
export function ConvertDrawer({ open, onClose, scope, onConverted }: {
  open: boolean; onClose: () => void; scope: BranchScope; onConverted: (jobId: string) => void;
}) {
  const { byId } = useBranch();
  const toast = useToast();
  const qc = useQueryClient();
  const list = useAcceptedQuotes(scope, open);
  const [pick, setPick] = useState<AcceptedQuote | null>(null);
  const [installer, setInstaller] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const staff = useAssignable(pick?.branch_id);
  useEffect(() => { if (!open) { setPick(null); setInstaller(""); setDate(""); } }, [open]);

  const convert = async () => {
    if (!pick) return;
    setBusy(true);
    try {
      const r = await convertQuote(pick.id, installer || null, date || null);
      toast.show({ title: r.created ? `Job ${r.job_number} created` : `Job ${r.job_number} already exists`, description: "Take the deposit from the job page.", tone: "success" });
      void qc.invalidateQueries({ queryKey: ["jobs"] });
      void qc.invalidateQueries({ queryKey: ["quotes"] });
      onConverted(r.job_id);
    } catch (e) {
      toast.show({ title: "Could not convert to a job", description: errText(e), tone: "error" });
    } finally { setBusy(false); }
  };

  const rows = list.data ?? [];
  return (
    <Drawer open={open} onClose={onClose} title="Convert an accepted quote" width={480}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="secondary" loading={busy} disabled={!pick || pick.total === null} onClick={() => void convert()}>
          {pick ? `Convert ${pick.number}` : "Choose a quote"}
        </Button>
      </>}>
      {list.isPending ? <ListSkeleton rows={4} /> : list.isError ? (
        <p className="text-[14px] text-error">{errText(list.error)}</p>
      ) : rows.length === 0 ? (
        <EmptyState compact icon={FileCheck2} title="No accepted quotes waiting"
          action={<ButtonLink to="/quotes" variant="secondary" onClick={onClose}>Go to Quotes</ButtonLink>}>
          Move a quote to Accepted on the Quotes board when the customer says yes. It then shows here, ready to become a job.
        </EmptyState>
      ) : (
        <div className="grid gap-4">
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-[14px] font-semibold text-ink">Accepted quotes without a job</legend>
            {rows.map((q) => (
              <label key={q.id} className={cn("flex min-h-touch cursor-pointer items-start gap-3 rounded-[10px] border px-3 py-2.5 transition-colors",
                pick?.id === q.id ? "border-sky bg-accent-tint" : "border-line hover:border-line-strong")}>
                <input type="radio" name="convert-quote" className="mt-1 size-5 accent-[#0E6F9C]" checked={pick?.id === q.id} onChange={() => { setPick(q); setInstaller(""); }} />
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="flex flex-wrap items-center gap-2"><span className="font-semibold text-sky-ink tnum dark:text-sky-hover">{q.number}</span>{q.is_sample ? <SampleDataLabel /> : null}</span>
                  <span className="truncate font-semibold text-ink">{q.name}</span>
                  <span className="text-[13px] text-muted">{byId(q.branch_id)?.shortName ?? "Branch"}{q.accepted_at ? <> · accepted <RelativeTime value={q.accepted_at} /></> : null}</span>
                </span>
                <Money value={q.total} empty="tbc" className="font-semibold text-ink" />
              </label>
            ))}
          </fieldset>
          {pick && pick.total === null ? <p className="text-[13.5px] text-warning dark:text-[#F0B44C]">Price every line of {pick.number} before converting it.</p> : null}
          {pick ? (
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Installer" optional>
                <Select value={installer} onChange={(e) => setInstaller(e.target.value)}>
                  <option value="">Decide later</option>
                  {(staff.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}{s.role === "installer" ? "" : ` (${s.role?.replace("_", " ")})`}</option>)}
                </Select>
              </Field>
              <Field label="Install date" optional>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
            </div>
          ) : null}
        </div>
      )}
    </Drawer>
  );
}
