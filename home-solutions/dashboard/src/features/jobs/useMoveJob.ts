import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui";
import { errText, stageLabel, stagePatch, updateJob, type BoardJob, type JobDetail, type JobRow, type JobStage } from "./api";

export interface MoveTarget { id: string; number: string; from: JobStage; to: JobStage; stamps: Pick<JobRow, "ready_at" | "installed_at" | "closed_at"> }

/**
 * Move a job to another stage straight away (optimistic) with an Undo toast (brief §5: undo toasts for
 * reversible actions). Undo puts back the stage and the stage timestamps exactly as they were.
 * The database audit trigger records every stage change.
 */
export function useMoveJob() {
  const qc = useQueryClient();
  const toast = useToast();

  const patchCaches = useCallback((id: string, p: Partial<JobRow>) => {
    qc.setQueriesData<BoardJob[]>({ queryKey: ["jobs", "list"] }, (old) => old?.map((j) => (j.id === id ? { ...j, ...(p as Partial<BoardJob>) } : j)));
    qc.setQueriesData<JobDetail | null>({ queryKey: ["jobs", "detail"] }, (old) => (old && old.job.id === id ? { ...old, job: { ...old.job, ...p } } : old));
  }, [qc]);

  return useCallback(async (t: MoveTarget) => {
    if (t.from === t.to) return;
    const patch = stagePatch(t.stamps, t.to);
    patchCaches(t.id, patch);
    try {
      await updateJob(t.id, patch);
      toast.show({
        title: `${t.number} moved to ${stageLabel(t.to)}`, tone: "success",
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
  }, [patchCaches, qc, toast]);
}
