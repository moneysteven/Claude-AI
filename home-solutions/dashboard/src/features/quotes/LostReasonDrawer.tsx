import { useEffect, useState } from "react";
import { Button, Drawer, Field, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { LOST_REASONS } from "./api";

/** Asks why a quote was lost (the database requires a reason). Not a confirmation: just the one field it needs. */
export function LostReasonDrawer({ open, quoteNumber, onClose, onSave, busy }: {
  open: boolean; quoteNumber: string; onClose: () => void; onSave: (reason: string) => void; busy?: boolean;
}) {
  const [pick, setPick] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (open) { setPick(null); setText(""); setErr(null); } }, [open]);
  const reason = [pick, text.trim()].filter(Boolean).join(": ");
  const phone = typeof window !== "undefined" && window.matchMedia?.("(max-width: 767px)").matches;
  return (
    <Drawer open={open} onClose={onClose} title={`Why was ${quoteNumber} lost?`} side={phone ? "bottom" : "right"}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="secondary" loading={busy} onClick={() => (reason ? onSave(reason) : setErr("Choose a reason or type one."))}>Mark as lost</Button>
        </div>
      }>
      <p className="text-[14.5px] text-muted">The reason shows in Reports (lost-reason breakdown).</p>
      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Reason">
        {LOST_REASONS.map((r) => (
          <button key={r} type="button" role="radio" aria-checked={pick === r} onClick={() => { setPick(pick === r ? null : r); setErr(null); }}
            className={cn("min-h-touch rounded-pill border px-3.5 text-[14px] font-medium transition-colors",
              pick === r ? "border-sky bg-accent-tint text-ink" : "border-line bg-surface text-body hover:border-line-strong")}>
            {r}
          </button>
        ))}
      </div>
      <Field label="Details" optional className="mt-4" error={err}>
        <Textarea rows={3} value={text} onChange={(e) => { setText(e.target.value); setErr(null); }} placeholder="e.g. Customer chose a cheaper aluminium quote" />
      </Field>
    </Drawer>
  );
}
