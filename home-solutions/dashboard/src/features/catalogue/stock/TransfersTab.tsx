import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ArrowRightLeft, PackageCheck, Send, X } from "lucide-react";
import { Badge, Button, Card, ConfirmDialog, Drawer, EmptyState, Field, ListSkeleton, RelativeTime, SampleDataLabel, Select, Textarea, useToast, type BadgeTone } from "@/components/ui";
import { ALL_BRANCHES, isBranchId, useBranch, type BranchScope } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import {
  TRANSFER_STATUS_LABEL, createTransfer, errText, parseAmount, qtyText, setTransferStatus,
  type StockItem, type StockLevel, type TransferStatus, type TransferWithLines
} from "../api";
import { LinesEditor, newLine, type DraftLine } from "./LinesEditor";

const TONE: Record<TransferStatus, BadgeTone> = { draft: "neutral", sent: "info", received: "success", cancelled: "neutral" };
const refresh = (qc: ReturnType<typeof useQueryClient>) => Promise.all([
  qc.invalidateQueries({ queryKey: ["stock_transfers"] }), qc.invalidateQueries({ queryKey: ["stock_levels"] }), qc.invalidateQueries({ queryKey: ["stock_movements"] })
]);

/** Transfers between branches: stock leaves the sender when sent and arrives when the receiver marks it received. */
export function TransfersTab({ transfers, loading, error, items, scope, canTransfer, onNew }: {
  transfers: TransferWithLines[]; loading: boolean; error: string | null; items: StockItem[]; scope: BranchScope; canTransfer: boolean; onNew: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const { byId } = useBranch();
  const { staff, role } = useStaff();
  const allBranch = can(role, "branch.viewAll");
  const mine = staff?.branch_id ?? null;
  const [show, setShow] = useState<"open" | "all">("open");
  const [cancelling, setCancelling] = useState<TransferWithLines | null>(null);
  const [busy, setBusy] = useState(false);
  const itemName = (id: string) => items.find((i) => i.id === id)?.name ?? "Item";
  const list = transfers.filter((t) => show === "all" || t.status === "draft" || t.status === "sent");

  const act = async (t: TransferWithLines, status: TransferStatus) => {
    setBusy(true);
    try {
      await setTransferStatus(t.id, status);
      await refresh(qc);
      setCancelling(null);
      const from = byId(t.from_branch_id)?.shortName, to = byId(t.to_branch_id)?.shortName;
      toast.show(status === "sent" ? { title: `${t.number} sent`, description: `Taken out of ${from}; ${to} marks it received when it arrives.` }
        : status === "received" ? { title: `${t.number} received`, description: `Added to stock at ${to}.` }
        : { title: `${t.number} cancelled`, description: t.status === "sent" ? `The stock is back at ${from}.` : undefined });
    } catch (e) { toast.show({ title: "Couldn't update the transfer", description: errText(e), tone: "error" }); }
    finally { setBusy(false); }
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <p className="text-[14.5px] text-muted">Stock leaves the sending branch when the transfer is <b className="text-ink">sent</b>, and is added at the other branch when it is <b className="text-ink">received</b>.</p>
        <div className="w-full sm:w-48">
          <Select aria-label="Show transfers" value={show} onChange={(e) => setShow(e.target.value as "open" | "all")}>
            <option value="open">Open transfers</option><option value="all">All transfers</option>
          </Select>
        </div>
      </div>
      {loading ? <div className="p-4"><ListSkeleton rows={4} /></div> : error ? (
        <EmptyState icon={ArrowRightLeft} title="Couldn't load transfers">{error}</EmptyState>
      ) : !list.length ? (
        <EmptyState icon={ArrowRightLeft} title={transfers.length ? "No open transfers" : "No transfers yet"}
          action={canTransfer && items.length ? <Button onClick={onNew}>New transfer</Button> : undefined}>
          {canTransfer ? "To move stock to another branch, start a transfer, add the items and send it." : "Transfers to and from your branch will show here."}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((t) => {
            const isSender = allBranch || t.from_branch_id === mine;
            const isReceiver = allBranch || t.to_branch_id === mine;
            const inbound = scope !== ALL_BRANCHES && t.to_branch_id === scope;
            return (
              <li key={t.id} className="grid gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                <div className="grid min-w-0 gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[14px] font-semibold text-ink">{t.number}</span>
                    <Badge tone={TONE[t.status]} dot>{TRANSFER_STATUS_LABEL[t.status]}</Badge>
                    {scope !== ALL_BRANCHES ? <Badge tone={inbound ? "info" : "neutral"}>{inbound ? "Coming in" : "Going out"}</Badge> : null}
                    {t.is_sample ? <SampleDataLabel /> : null}
                  </div>
                  <p className="flex flex-wrap items-center gap-1.5 text-[14.5px] text-ink">
                    {byId(t.from_branch_id)?.shortName ?? "Branch"} <ArrowRight className="size-4 text-muted" aria-label="to" /> {byId(t.to_branch_id)?.shortName ?? "Branch"}
                    <span className="text-[13px] text-muted">· <RelativeTime value={t.received_at ?? t.sent_at ?? t.created_at} /></span>
                  </p>
                  <p className="truncate text-[13px] text-muted">{t.stock_transfer_lines.map((l) => `${qtyText(Number(l.quantity))}× ${itemName(l.stock_item_id)}`).join(" · ")}{t.notes ? ` · ${t.notes}` : ""}</p>
                </div>
                {canTransfer ? (
                  <div className="flex flex-wrap gap-2">
                    {t.status === "draft" && isSender ? <Button size="sm" icon={Send} loading={busy} onClick={() => void act(t, "sent")}>Send</Button> : null}
                    {t.status === "sent" && isReceiver ? <Button size="sm" icon={PackageCheck} loading={busy} onClick={() => void act(t, "received")}>Mark received</Button> : null}
                    {(t.status === "draft" || t.status === "sent") && isSender ? <Button size="sm" variant="ghost" icon={X} onClick={() => setCancelling(t)}>Cancel</Button> : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <ConfirmDialog open={Boolean(cancelling)} onCancel={() => setCancelling(null)} onConfirm={() => cancelling && void act(cancelling, "cancelled")} busy={busy}
        title={`Cancel ${cancelling?.number ?? "transfer"}?`} confirmLabel="Cancel transfer"
        description={cancelling?.status === "sent" ? `The items go back into stock at ${byId(cancelling.from_branch_id)?.shortName ?? "the sending branch"}. This can't be undone.` : "The draft is closed and nothing moves. This can't be undone."} />
    </Card>
  );
}

/** New transfer with its lines (one call). Send now, or keep it as a draft. */
export function TransferDrawer({ open, onClose, scope, items, levels, branchLocked }: {
  open: boolean; onClose: () => void; scope: BranchScope; items: StockItem[]; levels: StockLevel[]; branchLocked: boolean;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const { branches, byId } = useBranch();
  const [f, setF] = useState({ from: "", to: "", notes: "" });
  const [lines, setLines] = useState<DraftLine[]>(() => [newLine()]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<"" | "draft" | "send">("");
  useEffect(() => { if (open) { setF({ from: isBranchId(scope) ? scope : "", to: "", notes: "" }); setLines([newLine()]); setErr(""); } }, [open, scope]);
  const real = useMemo(() => branches.filter((b) => isBranchId(b.id)), [branches]);
  const avail = (id: string) => {
    if (!f.from) return null;
    const l = levels.find((x) => x.stock_item_id === id && x.branch_id === f.from);
    return l ? Number(l.qty) : 0;
  };

  const save = async (send: boolean) => {
    if (!f.from || !f.to) { setErr("Choose the branch sending and the branch receiving."); return; }
    if (f.from === f.to) { setErr("Choose two different branches."); return; }
    const out: { stock_item_id: string; quantity: number }[] = [];
    for (const l of lines) {
      const q = parseAmount(l.qty);
      if (!l.item) { setErr("Choose an item on every line."); return; }
      if (q === null || Number.isNaN(q) || q <= 0) { setErr("Enter a quantity above 0 on every line."); return; }
      out.push({ stock_item_id: l.item, quantity: q });
    }
    if (new Set(out.map((o) => o.stock_item_id)).size !== out.length) { setErr("Each item once, please: add the quantities together."); return; }
    setErr(""); setBusy(send ? "send" : "draft");
    try {
      const t = await createTransfer({ from_branch_id: f.from, to_branch_id: f.to, notes: f.notes.trim() || null, send, lines: out });
      await refresh(qc);
      onClose();
      toast.show({ title: `${t.number} ${send ? "sent" : "saved as a draft"}`, description: send ? `${byId(f.to)?.shortName} marks it received when it arrives.` : "Send it when the items leave the branch." });
    } catch (e) { setErr(errText(e)); }
    finally { setBusy(""); }
  };

  return (
    <Drawer open={open} onClose={onClose} title="New transfer" width={520}
      footer={<>
        <Button onClick={() => void save(false)} loading={busy === "draft"} disabled={Boolean(busy)}>Save draft</Button>
        <Button variant="primary" icon={Send} loading={busy === "send"} disabled={Boolean(busy)} onClick={() => void save(true)}>Send now</Button>
      </>}>
      <div className="grid gap-4">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="From branch" required>
            <Select value={f.from} disabled={branchLocked} onChange={(e) => setF((s) => ({ ...s, from: e.target.value }))}>
              <option value="">Choose…</option>
              {real.map((b) => <option key={b.id} value={b.id}>{b.shortName}</option>)}
            </Select>
          </Field>
          <Field label="To branch" required>
            <Select value={f.to} onChange={(e) => setF((s) => ({ ...s, to: e.target.value }))}>
              <option value="">Choose…</option>
              {real.filter((b) => b.id !== f.from).map((b) => <option key={b.id} value={b.id}>{b.shortName}</option>)}
            </Select>
          </Field>
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-[14px] font-semibold text-ink">Items</legend>
          <LinesEditor lines={lines} setLines={setLines} items={items} available={avail} unitOf={(id) => items.find((i) => i.id === id)?.unit ?? ""} />
        </fieldset>
        <Field label="Notes" optional><Textarea rows={2} value={f.notes} onChange={(e) => setF((s) => ({ ...s, notes: e.target.value }))} maxLength={500} /></Field>
        {err ? <p role="alert" className="text-[14px] font-medium text-error dark:text-[#F2877E]">{err}</p> : null}
      </div>
    </Drawer>
  );
}
