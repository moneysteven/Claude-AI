import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast, statusLabel } from "@/components/ui";
import { errText, priceQuote, type BoardQuote, type QuoteStatus } from "./api";
import { LostReasonDrawer } from "./LostReasonDrawer";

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

  const patchBoards = useCallback((id: string, status: QuoteStatus) => {
    qc.setQueriesData<BoardQuote[]>({ queryKey: ["quotes", "list"] }, (old) => old?.map((q) => (q.id === id ? { ...q, status } : q)));
  }, [qc]);

  const run = useCallback(async (t: Target, lostReason?: string) => {
    patchBoards(t.id, t.to);
    try {
      await priceQuote(t.id, { status: t.to, ...(t.to === "lost" ? { lost_reason: lostReason } : {}) });
      toast.show({
        title: `${t.number} moved to ${statusLabel(t.to)}`, tone: "success",
        action: {
          label: "Undo", onClick: () => {
            patchBoards(t.id, t.from);
            priceQuote(t.id, { status: t.from, ...(t.to === "lost" ? { lost_reason: null } : {}) })
              .catch((e) => toast.show({ title: "Could not undo", description: errText(e), tone: "error" }))
              .finally(() => void qc.invalidateQueries({ queryKey: ["quotes"] }));
          }
        }
      });
    } catch (e) {
      patchBoards(t.id, t.from);
      toast.show({ title: `Could not move ${t.number}`, description: errText(e), tone: "error" });
    } finally {
      void qc.invalidateQueries({ queryKey: ["quotes"] });
    }
  }, [patchBoards, qc, toast]);

  const move = useCallback((t: Target) => {
    if (t.from === t.to) return;
    if (t.to === "lost") { setLost(t); return; }
    void run(t);
  }, [run]);

  const drawer = (
    <LostReasonDrawer open={Boolean(lost)} quoteNumber={lost?.number ?? ""} busy={busy} onClose={() => setLost(null)}
      onSave={async (reason) => { if (!lost) return; setBusy(true); await run(lost, reason); setBusy(false); setLost(null); }} />
  );
  return { move, drawer };
}
