import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast, statusLabel } from "@/components/ui";
import { errText, priceQuote, type BoardQuote, type QuoteStatus } from "./api";
import { LostReasonDrawer } from "./LostReasonDrawer";
import { useStaff } from "@/lib/session";

/** The DB only lets an owner or manager reopen an accepted quote. */
export const canLeaveAccepted = (role: string | null | undefined) => role === "owner" || role === "manager";

interface Target { id: string; number: string; from: QuoteStatus; to: QuoteStatus }

/**
 * Move a quote between statuses through price_quote (the DB records the status times and keeps a version).
 * Done straight away with an Undo toast; moving to Lost first asks for the reason (required by the DB).
 */
export function useMoveQuote() {
  const qc = useQueryClient();
  const toast = useToast();
  const [lost, setLost] = useState<Target | null>(null);
  const [busy, setBusy] = useState(false);
  const { role } = useStaff();

  const patchBoards = useCallback((id: string, status: QuoteStatus) => {
    qc.setQueriesData<BoardQuote[]>({ queryKey: ["quotes", "list"] }, (old) => old?.map((q) => (q.id === id ? { ...q, status } : q)));
  }, [qc]);

  const run = useCallback(async (t: Target, lostReason?: string) => {
    patchBoards(t.id, t.to);
    try {
      await priceQuote(t.id, { status: t.to, ...(t.to === "lost" ? { lost_reason: lostReason } : {}) });
      // Undo would reopen an accepted quote (or put one back into Accepted after reopening it): only owner / manager may.
      const undoable = canLeaveAccepted(role) || (t.from !== "accepted" && t.to !== "accepted");
      toast.show({
        title: `${t.number} moved to ${statusLabel(t.to)}`, tone: "success",
        ...(undoable ? {} : { description: "Accepted cannot be undone. Ask the owner or a manager if it was a mistake." }),
        ...(!undoable ? {} : { action: {
          label: "Undo", onClick: () => {
            patchBoards(t.id, t.from);
            priceQuote(t.id, { status: t.from, ...(t.to === "lost" ? { lost_reason: null } : {}) })
              .catch((e) => toast.show({ title: "Could not undo", description: errText(e), tone: "error" }))
              .finally(() => void qc.invalidateQueries({ queryKey: ["quotes"] }));
          }
        } })
      });
    } catch (e) {
      patchBoards(t.id, t.from);
      toast.show({ title: `Could not move ${t.number}`, description: errText(e), tone: "error" });
    } finally {
      void qc.invalidateQueries({ queryKey: ["quotes"] });
    }
  }, [patchBoards, qc, toast, role]);

  const move = useCallback((t: Target) => {
    if (t.from === t.to) return;
    if (t.from === "accepted" && !canLeaveAccepted(role)) {
      toast.show({ title: `${t.number} is accepted`, description: "Only the owner or a manager can reopen an accepted quote.", tone: "warning" });
      return;
    }
    if (t.to === "lost") { setLost(t); return; }
    void run(t);
  }, [run, role, toast]);

  const drawer = (
    <LostReasonDrawer open={Boolean(lost)} quoteNumber={lost?.number ?? ""} busy={busy} onClose={() => setLost(null)}
      onSave={async (reason) => { if (!lost) return; setBusy(true); await run(lost, reason); setBusy(false); setLost(null); }} />
  );
  return { move, drawer };
}
