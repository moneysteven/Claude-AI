import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Mail, Phone, Save, Trash2, Truck } from "lucide-react";
import { Badge, Button, Card, ConfirmDialog, Drawer, EmptyState, Field, Input, ListSkeleton, SampleDataLabel, Textarea, useToast } from "@/components/ui";
import { formatPhone, telHref } from "@/lib/format";
import { catalogueKeys, createSupplier, deleteSupplier, errText, updateSupplier, type StockItem, type Supplier } from "../api";
import { Switch } from "../bits";

/** Suppliers (owner / manager / branch managers). Only the owner deletes one. */
export function SuppliersTab({ suppliers, loading, error, items, canStock, onOpen, onNew }: {
  suppliers: Supplier[]; loading: boolean; error: string | null; items: StockItem[]; canStock: boolean; onOpen: (id: string) => void; onNew: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const toggle = async (s: Supplier, active: boolean) => {
    try {
      await updateSupplier(s.id, { active });
      await qc.invalidateQueries({ queryKey: catalogueKeys.suppliers });
      toast.show({ title: `${s.name} ${active ? "active" : "inactive"}`, action: { label: "Undo", onClick: () => void updateSupplier(s.id, { active: !active }).then(() => qc.invalidateQueries({ queryKey: catalogueKeys.suppliers })) } });
    } catch (e) { toast.show({ title: "Couldn't change the supplier", description: errText(e), tone: "error" }); }
  };
  return (
    <Card>
      {loading ? <div className="p-4"><ListSkeleton rows={4} /></div> : error ? (
        <EmptyState icon={Truck} title="Couldn't load suppliers">{error}</EmptyState>
      ) : !suppliers.length ? (
        <EmptyState icon={Truck} title="No suppliers yet" action={canStock ? <Button onClick={onNew}>Add a supplier</Button> : undefined}>
          Add the companies you buy stock from, so purchase orders and stock items can name them.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {suppliers.map((s) => {
            const n = items.filter((i) => i.supplier_id === s.id).length;
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <button type="button" onClick={() => onOpen(s.id)} className="grid min-w-0 flex-1 gap-0.5 text-left">
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">{s.name}{s.is_sample ? <SampleDataLabel /> : null}{!s.active ? <Badge>Inactive</Badge> : null}</span>
                  <span className="truncate text-[13.5px] text-muted">{[s.phone ? formatPhone(s.phone) : null, s.email, `${n} stock item${n === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</span>
                </button>
                {s.phone ? <a href={telHref(s.phone)} className="inline-grid size-touch place-items-center rounded-pill text-ink hover:bg-surface-2" aria-label={`Call ${s.name}`}><Phone className="size-5" aria-hidden /></a> : null}
                {s.email ? <a href={`mailto:${s.email}`} className="inline-grid size-touch place-items-center rounded-pill text-ink hover:bg-surface-2" aria-label={`Email ${s.name}`}><Mail className="size-5" aria-hidden /></a> : null}
                {canStock ? <Switch checked={s.active} label={`${s.name} active`} onChange={(v) => void toggle(s, v)} /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function SupplierDrawer({ open, supplier, canStock, canDelete, onClose }: { open: boolean; supplier: Supplier | null; canStock: boolean; canDelete: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState({ name: "", phone: "", email: "", address: "", notes: "" });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    if (open) { setF({ name: supplier?.name ?? "", phone: supplier?.phone ?? "", email: supplier?.email ?? "", address: supplier?.address ?? "", notes: supplier?.notes ?? "" }); setErr({}); }
  }, [open, supplier]);
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));

  const save = async () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Enter the supplier's name.";
    if (f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) e.email = "Check the email address, or leave it blank.";
    setErr(e);
    if (Object.keys(e).length) return;
    const patch = { name: f.name.trim(), phone: f.phone.trim() || null, email: f.email.trim() || null, address: f.address.trim() || null, notes: f.notes.trim() || null };
    setBusy(true);
    try {
      if (supplier) {
        const before = { name: supplier.name, phone: supplier.phone, email: supplier.email, address: supplier.address, notes: supplier.notes };
        await updateSupplier(supplier.id, patch);
        toast.show({ title: `${patch.name} saved`, action: { label: "Undo", onClick: () => void updateSupplier(supplier.id, before).then(() => qc.invalidateQueries({ queryKey: catalogueKeys.suppliers })) } });
      } else {
        await createSupplier(patch);
        toast.show({ title: `${patch.name} added` });
      }
      await qc.invalidateQueries({ queryKey: catalogueKeys.suppliers });
      onClose();
    } catch (x) { toast.show({ title: "Couldn't save the supplier", description: errText(x), tone: "error" }); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!supplier) return;
    setBusy(true);
    try {
      await deleteSupplier(supplier.id);
      await Promise.all([qc.invalidateQueries({ queryKey: catalogueKeys.suppliers }), qc.invalidateQueries({ queryKey: catalogueKeys.stockItems })]);
      setDeleting(false); onClose();
      toast.show({ title: `${supplier.name} deleted` });
    } catch (x) { toast.show({ title: "Couldn't delete the supplier", description: errText(x), tone: "error" }); }
    finally { setBusy(false); }
  };

  return (
    <>
      <Drawer open={open} onClose={onClose} title={supplier ? supplier.name : "Add a supplier"} width={480}
        footer={canStock ? <>
          {supplier && canDelete ? <Button variant="ghost" icon={Trash2} className="mr-auto text-error" onClick={() => setDeleting(true)}>Delete</Button> : null}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" icon={Save} loading={busy} onClick={() => void save()}>{supplier ? "Save changes" : "Add supplier"}</Button>
        </> : <Button onClick={onClose}>Close</Button>}>
        <div className="grid gap-4">
          <Field label="Name" required error={err.name}><Input value={f.name} onChange={(e) => set("name", e.target.value)} disabled={!canStock} maxLength={120} /></Field>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Field label="Phone" optional><Input inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} disabled={!canStock} maxLength={40} /></Field>
            <Field label="Email" optional error={err.email}><Input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} disabled={!canStock} maxLength={120} /></Field>
          </div>
          <Field label="Address" optional><Input value={f.address} onChange={(e) => set("address", e.target.value)} disabled={!canStock} maxLength={200} /></Field>
          <Field label="Notes" optional hint="Account number, rep's name, delivery days…"><Textarea rows={3} value={f.notes} onChange={(e) => set("notes", e.target.value)} disabled={!canStock} maxLength={1000} /></Field>
        </div>
      </Drawer>
      <ConfirmDialog open={deleting} onCancel={() => setDeleting(false)} onConfirm={() => void remove()} busy={busy}
        title={`Delete ${supplier?.name ?? "supplier"}?`} confirmLabel="Delete supplier"
        description="Stock items and purchase orders that name this supplier keep their history but show “No supplier”. This can't be undone. To stop using a supplier without deleting it, switch it to inactive instead." />
    </>
  );
}
