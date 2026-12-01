import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PackageCheck, Send, Truck, X } from "lucide-react";
import {
  Badge, Button, Card, ConfirmDialog, DateTime, Drawer, EmptyState, Field, Input, ListSkeleton, Money, SampleDataLabel, Select, Textarea, useToast, type BadgeTone
} from "@/components/ui";
import { isBranchId, useBranch, type BranchScope } from "@/lib/branches";
import { jamaicaDateKey } from "@/lib/format";
import {
  PO_STATUS_LABEL, createPurchaseOrder, errText, parseAmount, qtyText, receivePurchaseOrder, setPoStatus,
  type PoStatus, type PoWithLines, type StockItem, type Supplier
} from "../api";
import { LinesEditor, newLine, type DraftLine } from "./LinesEditor";

const TONE: Record<PoStatus, BadgeTone> = { draft: "neutral", ordered: "info", partly_received: "warning", received: "success", cancelled: "neutral" };

const refreshAll = (qc: ReturnType<typeof useQueryClient>) => Promise.all([
  qc.invalidateQueries({ queryKey: ["purchase_orders"] }), qc.invalidateQueries({ queryKey: ["stock_levels"] }), qc.invalidateQueries({ queryKey: ["stock_movements"] })
]);

/** Receiving: purchase orders per branch; receive what arrived (receive_purchase_order adds it to stock). */
export function ReceivingTab({ pos, loading, error, items, suppliers, canStock, canCost, onNew }: {
  pos: PoWithLines[]; loading: boolean; error: string | null; items: StockItem[]; suppliers: Supplier[]; canStock: boolean; canCost: boolean; onNew: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const { byId } = useBranch();
  const [show, setShow] = useState<"open" | "all">("open");
  const [receiving, setReceiving] = useState<PoWithLines | null>(null);
  const [cancelling, setCancelling] = useState<PoWithLines | null>(null);
  const [busy, setBusy] = useState(false);
  const supplierName = (id: string | null) => suppliers.find((s) => s.id === id)?.name ?? "No supplier";
  const list = pos.filter((p) => show === "all" || ["draft", "ordered", "partly_received"].includes(p.status));

  const markOrdered = async (po: PoWithLines) => {
    try {
      await setPoStatus(po.id, "ordered", { ordered_at: new Date().toISOString() });
      await refreshAll(qc);
      toast.show({ title: `${po.number} marked ordered`, action: { label: "Undo", onClick: () => void setPoStatus(po.id, "draft", { ordered_at: null }).then(() => refreshAll(qc), (e) => toast.show({ title: "Couldn't undo", description: errText(e), tone: "error" })) } });
    } catch (e) { toast.show({ title: "Couldn't update the order", description: errText(e), tone: "error" }); }
  };
  const cancel = async (po: PoWithLines) => {
    setBusy(true);
    try {
      await setPoStatus(po.id, "cancelled");
      await refreshAll(qc);
      setCancelling(null);
      const undoable = po.status === "draft" || po.status === "ordered";
      toast.show({ title: `${po.number} cancelled`, ...(undoable ? { action: { label: "Undo", onClick: () => void setPoStatus(po.id, po.status).then(() => refreshAll(qc), (e) => toast.show({ title: "Couldn't undo", description: errText(e), tone: "error" })) } } : {}) });
    } catch (e) { toast.show({ title: "Couldn't cancel the order", description: errText(e), tone: "error" }); }
    finally { setBusy(false); }
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <p className="text-[14.5px] text-muted">When a delivery arrives, press <b className="text-ink">Receive</b> and enter what came in. It is added to that branch's stock.</p>
        <div className="w-full sm:w-48">
          <Select aria-label="Show orders" value={show} onChange={(e) => setShow(e.target.value as "open" | "all")}>
            <option value="open">Open orders</option><option value="all">All orders</option>
          </Select>
        </div>
      </div>
      {loading ? <div className="p-4"><ListSkeleton rows={4} /></div> : error ? (
        <EmptyState icon={Truck} title="Couldn't load purchase orders">{error}</EmptyState>
      ) : !list.length ? (
        <EmptyState icon={Truck} title={pos.length ? "No open purchase orders" : "No purchase orders yet"}
          action={canStock && items.length ? <Button onClick={onNew}>New purchase order</Button> : undefined}>
          {!items.length ? "Add stock items first, then order them from a supplier here."
            : canStock ? "Create a purchase order when you order from a supplier, then receive it when the delivery arrives." : "Purchase orders for your branch will show here."}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((po) => {
            const open = ["draft", "ordered", "partly_received"].includes(po.status);
            const received = po.purchase_order_lines.reduce((a, l) => a + Number(l.quantity_received), 0);
            const ordered = po.purchase_order_lines.reduce((a, l) => a + Number(l.quantity), 0);
            return (
              <li key={po.id} className="grid gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                <div className="grid min-w-0 gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[14px] font-semibold text-ink">{po.number}</span>
                    <Badge tone={TONE[po.status]} dot>{PO_STATUS_LABEL[po.status]}</Badge>
                    {po.is_sample ? <SampleDataLabel /> : null}
                  </div>
                  <p className="text-[14.5px] text-ink">{supplierName(po.supplier_id)} → {byId(po.branch_id)?.shortName ?? "Branch"}</p>
                  <p className="text-[13.5px] text-muted">
                    {po.purchase_order_lines.length} line{po.purchase_order_lines.length === 1 ? "" : "s"} · received {qtyText(received)} of {qtyText(ordered)}
                    {po.expected_date ? <> · expected <DateTime value={`${po.expected_date}T12:00:00-05:00`} format="date" /></> : null}
                    {canCost ? <>{" · "}<Money value={po.total} empty="dash" /></> : null}
                  </p>
                  <p className="truncate text-[13px] text-muted">{po.purchase_order_lines.map((l) => `${qtyText(Number(l.quantity))}× ${l.description}`).join(" · ")}</p>
                </div>
                {canStock && open ? (
                  <div className="flex flex-wrap gap-2">
                    {po.status === "draft" ? <Button size="sm" icon={Send} onClick={() => void markOrdered(po)}>Mark ordered</Button> : null}
                    <Button size="sm" icon={PackageCheck} onClick={() => setReceiving(po)}>Receive</Button>
                    <Button size="sm" variant="ghost" icon={X} onClick={() => (po.status === "partly_received" ? setCancelling(po) : void cancel(po))}>Cancel</Button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <ReceiveDrawer po={receiving} items={items} onClose={() => setReceiving(null)} />
      <ConfirmDialog open={Boolean(cancelling)} onCancel={() => setCancelling(null)} onConfirm={() => cancelling && void cancel(cancelling)} busy={busy}
        title={`Cancel ${cancelling?.number ?? "order"}?`} confirmLabel="Cancel the rest of this order"
        description="Part of this order has been received. What was received stays in stock; the rest will not be received. This can't be undone." />
    </Card>
  );
}

function ReceiveDrawer({ po, items, onClose }: { po: PoWithLines | null; items: StockItem[]; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { byId } = useBranch();
  const [qty, setQty] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setQty(Object.fromEntries((po?.purchase_order_lines ?? []).map((l) => [l.id, String(Math.max(0, Number(l.quantity) - Number(l.quantity_received)))])));
  }, [po]);
  const submit = async () => {
    if (!po) return;
    const lines = Object.entries(qty).map(([line_id, v]) => ({ line_id, quantity: parseAmount(v) ?? 0 }));
    if (lines.some((l) => Number.isNaN(l.quantity) || l.quantity < 0)) { toast.show({ title: "Check the quantities", tone: "warning" }); return; }
    const pos = lines.filter((l) => l.quantity > 0);
    if (!pos.length) { toast.show({ title: "Enter what arrived", description: "At least one line needs a quantity.", tone: "warning" }); return; }
    setBusy(true);
    try {
      const r = await receivePurchaseOrder(po.id, pos);
      await refreshAll(qc);
      onClose();
      toast.show({ title: `${po.number} ${r.status === "received" ? "fully received" : "partly received"}`, description: `Added to stock at ${byId(po.branch_id)?.shortName ?? "the branch"}.` });
    } catch (e) { toast.show({ title: "Couldn't receive the order", description: errText(e), tone: "error" }); }
    finally { setBusy(false); }
  };
  return (
    <Drawer open={Boolean(po)} onClose={onClose} title={`Receive ${po?.number ?? ""}`} width={520}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon={PackageCheck} loading={busy} onClick={() => void submit()}>Add to stock</Button></>}>
      <div className="grid gap-3">
        <p className="text-[14.5px] text-muted">Enter what actually arrived at {byId(po?.branch_id)?.name ?? "the branch"}. Lines that are not stock items are recorded but don't change stock.</p>
        {(po?.purchase_order_lines ?? []).map((l) => {
          const left = Number(l.quantity) - Number(l.quantity_received);
          const unit = items.find((i) => i.id === l.stock_item_id)?.unit ?? "";
          return (
            <Field key={l.id} label={l.description} hint={`Ordered ${qtyText(Number(l.quantity))} ${unit} · received so far ${qtyText(Number(l.quantity_received))} · still to come ${qtyText(Math.max(0, left))}`}>
              <Input inputMode="decimal" className="tnum" value={qty[l.id] ?? ""} onChange={(e) => { const v = e.target.value; setQty((q) => ({ ...q, [l.id]: v })); }} />
            </Field>
          );
        })}
      </div>
    </Drawer>
  );
}

/** New purchase order (draft or ordered), with lines, in one call. */
export function PoDrawer({ open, onClose, scope, items, suppliers, branchLocked, canCost }: {
  open: boolean; onClose: () => void; scope: BranchScope; items: StockItem[]; suppliers: Supplier[]; branchLocked: boolean; canCost: boolean;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const { branches } = useBranch();
  const [f, setF] = useState({ branch: "", supplier: "", expected: "", notes: "" });
  const [lines, setLines] = useState<DraftLine[]>(() => [newLine()]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<"" | "draft" | "ordered">("");
  useEffect(() => { if (open) { setF({ branch: isBranchId(scope) ? scope : "", supplier: "", expected: "", notes: "" }); setLines([newLine()]); setErr(""); } }, [open, scope]);
  const real = useMemo(() => branches.filter((b) => isBranchId(b.id)), [branches]);

  const save = async (status: "draft" | "ordered") => {
    if (!f.branch) { setErr("Choose the branch receiving the order."); return; }
    const out = [];
    for (const l of lines) {
      const q = parseAmount(l.qty); const c = parseAmount(l.cost);
      if (!l.item && !l.description.trim()) { setErr("Pick a stock item or describe every line."); return; }
      if (q === null || Number.isNaN(q) || q <= 0) { setErr("Enter a quantity above 0 on every line."); return; }
      if (Number.isNaN(c) || (c !== null && c < 0)) { setErr("Unit costs must be numbers."); return; }
      out.push({ stock_item_id: l.item || null, description: l.description.trim(), quantity: q, unit_cost: c });
    }
    if (f.expected && f.expected < jamaicaDateKey()) { setErr("The expected date is in the past."); return; }
    setErr(""); setBusy(status);
    try {
      const po = await createPurchaseOrder({ branch_id: f.branch, supplier_id: f.supplier || null, expected_date: f.expected || null, notes: f.notes.trim() || null, status, lines: out });
      await qc.invalidateQueries({ queryKey: ["purchase_orders"] });
      onClose();
      toast.show({ title: `${po.number} ${status === "ordered" ? "placed" : "saved as a draft"}`, description: "Receive it here when the delivery arrives." });
    } catch (e) { setErr(errText(e)); }
    finally { setBusy(""); }
  };

  return (
    <Drawer open={open} onClose={onClose} title="New purchase order" width={560}
      footer={<>
        <Button onClick={() => void save("draft")} loading={busy === "draft"} disabled={Boolean(busy)}>Save draft</Button>
        <Button variant="primary" icon={Send} loading={busy === "ordered"} disabled={Boolean(busy)} onClick={() => void save("ordered")}>Place order</Button>
      </>}>
      <div className="grid gap-4">
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="Deliver to branch" required>
            <Select value={f.branch} disabled={branchLocked} onChange={(e) => setF((s) => ({ ...s, branch: e.target.value }))}>
              <option value="">Choose…</option>
              {real.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
          <Field label="Supplier" optional hint={suppliers.length ? undefined : "Add suppliers on the Suppliers tab"}>
            <Select value={f.supplier} onChange={(e) => setF((s) => ({ ...s, supplier: e.target.value }))}>
              <option value="">No supplier</option>
              {suppliers.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Expected delivery" optional>
            <Input type="date" min={jamaicaDateKey()} value={f.expected} onChange={(e) => setF((s) => ({ ...s, expected: e.target.value }))} />
          </Field>
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-[14px] font-semibold text-ink">What you are ordering</legend>
          <LinesEditor lines={lines} setLines={setLines} items={items} withCost={canCost} freeText unitOf={(id) => items.find((i) => i.id === id)?.unit ?? ""} />
        </fieldset>
        <Field label="Notes" optional><Textarea rows={2} value={f.notes} onChange={(e) => setF((s) => ({ ...s, notes: e.target.value }))} maxLength={500} /></Field>
        {err ? <p role="alert" className="text-[14px] font-medium text-error dark:text-[#F2877E]">{err}</p> : null}
      </div>
    </Drawer>
  );
}
