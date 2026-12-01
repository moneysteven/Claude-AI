import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui";
import { errText, stageIndex, stageLabel, stagePatch, updateJob, type BoardJob, type JobDetail, type JobRow, type JobStage } from "./api";

export interface MoveTarget {
  id: string; number: string; from: JobStage; to: JobStage; stamps: Pick<JobRow, "ready_at" | "installed_at" | "closed_at">;
  /** The customer has already signed (signed_at / signature_path set). */
  signed: boolean;
  /** Staff chose to mark it installed without a signature (customer not there). */
  withoutSignature?: boolean;
}

/** Moving a job from before Installed to Installed or later needs the customer's sign-off (brief §4). */
export const needsSignature = (t: Pick<MoveTarget, "from" | "to" | "signed">) =>
  !t.signed && stageIndex(t.from) < stageIndex("installed") && stageIndex(t.to) >= stageIndex("installed");

/**
 * Move a job to another stage straight away (optimistic) with an Undo toast (brief §5: undo toasts for
 * reversible actions). Undo puts back the stage and the stage timestamps exactly as they were.
 * The database audit trigger records every stage change.
 */
export function useMoveJob(opts: { onNeedsSignature?: (t: MoveTarget) => void } = {}) {
  const { onNeedsSignature } = opts;
  const qc = useQueryClient();
  const toast = useToast();

  const patchCaches = useCallback((id: string, p: Partial<JobRow>) => {
    qc.setQueriesData<BoardJob[]>({ queryKey: ["jobs", "list"] }, (old) => old?.map((j) => (j.id === id ? { ...j, ...(p as Partial<BoardJob>) } : j)));
    qc.setQueriesData<JobDetail | null>({ queryKey: ["jobs", "detail"] }, (old) => (old && old.job.id === id ? { ...old, job: { ...old.job, ...p } } : old));
  }, [qc]);

  return useCallback(async (t: MoveTarget) => {
    if (t.from === t.to) return;
    // Crossing the install line without the customer's signature: send staff to the sign-off instead.
    if (needsSignature(t) && !t.withoutSignature && onNeedsSignature) { onNeedsSignature(t); return; }
    const unsigned = needsSignature(t);
    const patch = stagePatch(t.stamps, t.to);
    patchCaches(t.id, patch);
    try {
      await updateJob(t.id, patch);
      toast.show({
        title: unsigned ? `${t.number} marked ${stageLabel(t.to)} without a customer signature` : `${t.number} moved to ${stageLabel(t.to)}`,
        tone: unsigned ? "warning" : "success",
        description: unsigned ? "Take the signature on the job page when you can." : undefined,
        action: {
          label: "Undo", onClick: () => {
            const back: Partial<JobRow> = { stage: t.from };
            for (const k of ["ready_at", "installed_at", "closed_at"] as const) if (k in patch) back[k] = t.stamps[k];
            patchCaches(t.id, back);
            updateJob(t.id, back)
              .catch((e) => toast.show({ title: "Could not undo", description: errText(e), tone: "error" }))
              .finally(() => void qc.invalidateQueries({ queryKey: ["jobs"] }));
          }
        }
      });
    } catch (e) {
      patchCaches(t.id, { stage: t.from, ...t.stamps });
      toast.show({ title: `Could not move ${t.number}`, description: errText(e), tone: "error" });
    } finally {
      void qc.invalidateQueries({ queryKey: ["jobs"] });
    }
  }, [patchCaches, qc, toast, onNeedsSignature]);
}
