import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Home, MapPin, Navigation, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Button, Card, CardBody, CardHeader, ConfirmDialog, Drawer, EmptyState, Field, IconButton, Input, Money, SampleDataLabel, Select, Textarea, useToast
} from "@/components/ui";
import { useBranch } from "@/lib/branches";
import { formatDateTime } from "@/lib/format";
import { CustomerFields } from "./CustomerForm";
import { PARISHES, displayPhone } from "./phone";
import {
  customerKeys, customerPatch, deleteProperty, errText, saveProperty, updateCustomer, validateCustomer,
  type CustomerInput, type CustomerRow, type FormErrors, type PaymentFull, type PropertyInput, type PropertyRow, type SaleLite
} from "./api";
import { METHOD_LABEL } from "./History";

const mapsHref = (address: string, parish?: string | null) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([address, parish, "Jamaica"].filter(Boolean).join(", "))}`;

/* ------------------------------------------------------------------ notes */

/** Customer notes: save, with Undo in the toast (reversible, so no confirmation). */
export function NotesCard({ customer, canEdit }: { customer: CustomerRow; canEdit: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [text, setText] = useState(customer.notes ?? "");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setText(customer.notes ?? ""); }, [customer.notes]);
  const dirty = text.trim() !== (customer.notes ?? "").trim();

  const save = async (value: string | null, undoTo?: string | null) => {
    setBusy(true);
    try {
      await updateCustomer(customer.id, { notes: value });
      await qc.invalidateQueries({ queryKey: customerKeys.detail(customer.id) });
      if (undoTo !== undefined) {
        toast.show({ title: "Notes saved", action: { label: "Undo", onClick: () => { setText(undoTo ?? ""); void save(undoTo); } } });
      } else toast.show({ title: "Notes restored", tone: "info" });
    } catch (e) {
      toast.show({ title: "Notes were not saved", description: errText(e), tone: "error" });
    } finally { setBusy(false); }
  };

  return (
    <Card as="section" aria-labelledby="cust-notes">
      <CardHeader id="cust-notes" title="Notes" />
      <CardBody>
        {canEdit ? (
          <form onSubmit={(e) => { e.preventDefault(); if (dirty) void save(text.trim() || null, customer.notes); }} className="grid gap-3">
            <label htmlFor="cust-notes-text" className="visually-hidden">Notes about {customer.name}</label>
            <Textarea id="cust-notes-text" value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={2000}
              placeholder="Best time to call, gate code, what they're planning next…" />
            <div className="flex justify-end gap-2">
              {dirty ? <Button variant="ghost" onClick={() => setText(customer.notes ?? "")}>Discard</Button> : null}
              <Button type="submit" disabled={!dirty} loading={busy}>Save notes</Button>
            </div>
          </form>
        ) : customer.notes ? (
          <p className="whitespace-pre-wrap text-[15px] text-body">{customer.notes}</p>
        ) : (
          <p className="text-[14.5px] text-muted">No notes. Only {customer.branch_id ? "this customer's branch" : "the owner or a manager"} can add them.</p>
        )}
      </CardBody>
    </Card>
  );
}

/* ------------------------------------------------------------------ properties */

export function PropertiesCard({ customer, properties, canEdit, canDelete }: { customer: CustomerRow; properties: PropertyRow[]; canEdit: boolean; canDelete: boolean }) {
  const [editing, setEditing] = useState<PropertyRow | "new" | null>(null);
  return (
    <Card as="section" aria-labelledby="cust-props">
      <CardHeader id="cust-props" title="Properties & sites" eyebrow={`${properties.length} ${properties.length === 1 ? "address" : "addresses"}`}
        actions={canEdit ? <Button icon={Plus} onClick={() => setEditing("new")}>Add</Button> : undefined} />
      {properties.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {properties.map((p) => (
            <li key={p.id} className="flex items-start gap-3 px-5 py-3">
              <MapPin className="mt-0.5 size-[18px] shrink-0 text-muted" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{p.address}</p>
                <p className="text-[13.5px] text-muted">{p.parish ?? "Parish not given"}</p>
                {p.notes ? <p className="mt-1 whitespace-pre-wrap text-[14px] text-body">{p.notes}</p> : null}
                {p.is_sample ? <SampleDataLabel className="mt-1" /> : null}
              </div>
              <a href={mapsHref(p.address, p.parish)} target="_blank" rel="noreferrer" aria-label={`Directions to ${p.address}`}
                className="grid size-touch shrink-0 place-items-center rounded-pill text-sky-ink hover:bg-surface-2 dark:text-sky-hover">
                <Navigation className="size-[18px]" aria-hidden />
              </a>
              {canEdit ? <IconButton icon={Pencil} label={`Edit ${p.address}`} onClick={() => setEditing(p)} /> : null}
            </li>
          ))}
        </ul>
      ) : (
        <CardBody>
          <EmptyState compact icon={Home} title="No address yet">
            {canEdit ? "Press Add to save where the windows or doors are going, so the installer can find it." : "The customer's branch can add their address."}
          </EmptyState>
        </CardBody>
      )}
      <PropertyDrawer customer={customer} property={editing} onClose={() => setEditing(null)} canDelete={canDelete} />
    </Card>
  );
}

function PropertyDrawer({ customer, property, onClose, canDelete }: { customer: CustomerRow; property: PropertyRow | "new" | null; onClose: () => void; canDelete: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const existing = property && property !== "new" ? property : null;
  const [v, setV] = useState<PropertyInput>({ address: "", parish: "", notes: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    setV(existing ? { address: existing.address, parish: existing.parish ?? "", notes: existing.notes ?? "" } : { address: "", parish: customer.parish ?? "", notes: "" });
    setError(null);
  }, [property]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => qc.invalidateQueries({ queryKey: customerKeys.detail(customer.id) });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (v.address.trim().length < 3) { setError("Enter the address."); return; }
    setBusy(true);
    try {
      const before = existing ? { address: existing.address, parish: existing.parish ?? "", notes: existing.notes ?? "" } : null;
      const saved = await saveProperty(customer.id, v, existing?.id);
      await refresh();
      onClose();
      toast.show({
        title: existing ? "Address updated" : "Address added",
        action: before ? { label: "Undo", onClick: () => { void saveProperty(customer.id, before, saved.id).then(refresh).catch((err) => toast.show({ title: "Could not undo", description: errText(err), tone: "error" })); } } : undefined
      });
    } catch (err) { setError(errText(err)); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!existing) return;
    setBusy(true);
    try { await deleteProperty(existing.id); await refresh(); setConfirm(false); onClose(); toast.show({ title: "Address deleted" }); }
    catch (err) { setError(errText(err)); setConfirm(false); } finally { setBusy(false); }
  };

  return (
    <>
      <Drawer open={property !== null} onClose={onClose} title={existing ? "Edit address" : `Add an address for ${customer.name}`}
        footer={<>
          {existing && canDelete ? (
            <button type="button" onClick={() => setConfirm(true)} className="mr-auto inline-flex min-h-touch items-center gap-2 rounded-pill px-3 text-[14px] font-semibold text-error hover:bg-error-bg dark:text-[#F2877E]">
              <Trash2 className="size-4" aria-hidden />Delete
            </button>
          ) : null}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="prop-form" loading={busy}>{existing ? "Save address" : "Add address"}</Button>
        </>}>
        <form id="prop-form" onSubmit={submit} className="grid gap-4" noValidate>
          {error ? <p role="alert" className="rounded-[10px] bg-error-bg px-3 py-2 text-[14px] font-medium text-error">{error}</p> : null}
          <Field label="Address" required hint="Street, district and town, as the installer would look for it.">
            <Input value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} maxLength={300} autoComplete="off" />
          </Field>
          <Field label="Parish" optional>
            <Select value={v.parish} onChange={(e) => setV({ ...v, parish: e.target.value })}>
              <option value="">Not given</option>
              {PARISHES.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </Field>
          <Field label="Notes" optional hint="Landmarks, gate code, dogs, best way in.">
            <Textarea value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} rows={3} maxLength={1000} />
          </Field>
        </form>
      </Drawer>
      <ConfirmDialog open={confirm} onCancel={() => setConfirm(false)} onConfirm={() => void remove()} busy={busy}
        title="Delete this address?" confirmLabel="Delete address"
        description="Quotes, visits and jobs that used it keep their own copy of the address. This cannot be undone." />
    </>
  );
}

/* ------------------------------------------------------------------ edit customer */

export function EditCustomerDrawer({ open, onClose, customer, canMoveBranch }: { open: boolean; onClose: () => void; customer: CustomerRow; canMoveBranch: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const fromRow = (c: CustomerRow): CustomerInput => ({ name: c.name, phone: displayPhone(c.phone), email: c.email ?? "", parish: c.parish ?? "", branch_id: c.branch_id, notes: c.notes ?? "" });
  const [v, setV] = useState<CustomerInput>(() => fromRow(customer));
  const [errors, setErrors] = useState<FormErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setV(fromRow(customer)); setErrors({}); setError(null); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validateCustomer(v, canMoveBranch);
    setErrors(errs);
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>("form#edit-customer [aria-invalid=true]")?.focus());
      return;
    }
    setBusy(true); setError(null);
    const before = fromRow(customer);
    try {
      await updateCustomer(customer.id, customerPatch(v, canMoveBranch && v.branch_id !== customer.branch_id));
      await qc.invalidateQueries({ queryKey: customerKeys.all });
      onClose();
      toast.show({
        title: "Customer updated",
        action: { label: "Undo", onClick: () => {
          void updateCustomer(customer.id, customerPatch(before, canMoveBranch && before.branch_id !== v.branch_id))
            .then(() => qc.invalidateQueries({ queryKey: customerKeys.all }))
            .catch((err) => toast.show({ title: "Could not undo", description: errText(err), tone: "error" }));
        } }
      });
    } catch (err) { setError(errText(err)); } finally { setBusy(false); }
  };

  return (
    <Drawer open={open} onClose={onClose} title={`Edit ${customer.name}`} width={560}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="edit-customer" loading={busy}>Save changes</Button></>}>
      <form id="edit-customer" onSubmit={submit} noValidate>
        {error ? <p role="alert" className="mb-4 rounded-[10px] bg-error-bg px-3 py-2 text-[14px] font-medium text-error">{error}</p> : null}
        <CustomerFields value={v} onChange={setV} errors={errors} branchMode={canMoveBranch ? "pick" : "fixed"} selfId={customer.id} single hideNotes />
        {canMoveBranch ? <p className="mt-3 text-[13px] text-muted">Moving a customer to another branch hands them over: that branch will look after them from now on.</p> : null}
      </form>
    </Drawer>
  );
}

/* ------------------------------------------------------------------ receipt */

export function ReceiptDrawer({ sale, payments, onClose }: { sale: SaleLite | null; payments: PaymentFull[]; onClose: () => void }) {
  const { byId } = useBranch();
  const pays = sale ? payments.filter((p) => p.sale_id === sale.id) : [];
  return (
    <Drawer open={!!sale} onClose={onClose} title={sale ? `Receipt #${sale.receipt_no}` : "Receipt"} width={460}>
      {sale ? (
        <div className="grid gap-4">
          <div>
            <p className="font-semibold text-ink">{byId(sale.branch_id)?.name ?? "Counter"}</p>
            <p className="text-[14px] text-muted">{formatDateTime(sale.sold_at)}{sale.customer_name ? ` · ${sale.customer_name}` : ""}</p>
            {sale.status === "voided" ? <p className="mt-2 rounded-[10px] bg-error-bg px-3 py-2 text-[14px] font-medium text-error">Voided{sale.void_reason ? `: ${sale.void_reason}` : ""}</p> : null}
            {sale.is_sample ? <SampleDataLabel className="mt-2" /> : null}
          </div>
          <ul className="divide-y divide-line rounded-card border border-line">
            {sale.sale_items.map((it) => (
              <li key={it.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                <span className="min-w-0">
                  <span className="block text-[14.5px] text-ink">{it.description}</span>
                  <span className="text-[13px] text-muted tnum">{Number(it.quantity)} × <Money value={it.unit_price} />{it.sku ? ` · ${it.sku}` : ""}</span>
                </span>
                <Money value={it.line_total ?? Number(it.unit_price) * Number(it.quantity)} />
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-[14.5px]">
            <dt className="text-muted">Subtotal</dt><dd className="text-right"><Money value={sale.subtotal} /></dd>
            {Number(sale.discount) > 0 ? <><dt className="text-muted">Discount</dt><dd className="text-right">−<Money value={sale.discount} /></dd></> : null}
            {Number(sale.gct_amount) > 0 ? <><dt className="text-muted">GCT</dt><dd className="text-right"><Money value={sale.gct_amount} /></dd></> : null}
            <dt className="font-semibold text-ink">Total</dt><dd className="text-right"><Money value={sale.total} strong /></dd>
          </dl>
          {pays.length ? (
            <div>
              <h3 className="eyebrow mb-1.5">Paid by</h3>
              <ul className="grid gap-1 text-[14.5px]">
                {pays.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span className={p.voided_at ? "text-muted line-through" : "text-body"}>{p.is_refund ? "Refund · " : ""}{METHOD_LABEL[p.method] ?? p.method}{p.reference ? ` · ${p.reference}` : ""}</span>
                    <Money value={Number(p.amount) * (p.is_refund ? -1 : 1)} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-[13px] text-muted">Reprints, voids and refunds are done on the Counter screen.</p>
        </div>
      ) : null}
    </Drawer>
  );
}
