import { useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FilePlus2, Mail, MessageCircle, Phone, Plus, Store, Trash2, UserCheck } from "lucide-react";
import { Button, Card, CardBody, CardHeader, Checkbox, EmptyState, Field, IconButton, Input, Money, PageHeader, Select, Textarea, useToast } from "@/components/ui";
import { ALL_BRANCHES, isBranchId, useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { formatJMD, formatPhone, normalizeJamaicanPhone } from "@/lib/format";
import { cn } from "@/lib/cn";
import { errText, SOURCE_LABEL, useProducts, useSettings, type ProductRow } from "@/features/quotes/api";
import { fromProduct, type DraftLine } from "@/features/quotes/draft";
import { displayName, fixedSize, LIMITS, swatches } from "@/features/quotes/drawing";
import { WindowDrawing } from "@/features/quotes/WindowDrawing";
import { createQuote, findCustomer } from "@/features/quotes/newQuote";

type Source = "phone" | "walk_in" | "whatsapp" | "email";
const SOURCES: { id: Source; icon: typeof Phone }[] = [
  { id: "phone", icon: Phone }, { id: "walk_in", icon: Store }, { id: "whatsapp", icon: MessageCircle }, { id: "email", icon: Mail }
];
const CAT: Record<string, string> = { windows: "Windows", doors: "Doors", showers: "Showers", railings: "Railings", blinds: "Blinds", commercial: "Commercial" };

export default function QuoteNewPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { role, staff } = useStaff();
  const { branches, scope, locked } = useBranch();
  const products = useProducts().data ?? [];
  const settings = useSettings().data ?? null;
  const sw = swatches((settings?.finishes as { swatches?: Record<string, string> } | null)?.swatches);

  const [source, setSource] = useState<Source>("phone");
  const [branchId, setBranchId] = useState<string>(() => (scope !== ALL_BRANCHES && isBranchId(scope) ? scope : staff?.branch_id ?? ""));
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [needsVisit, setNeedsVisit] = useState(false);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [addSlug, setAddSlug] = useState("");
  const [found, setFound] = useState<{ id: string; name: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const effectiveBranch = locked ? (staff?.branch_id ?? "") : branchId;
  const grouped = useMemo(() => {
    const m = new Map<string, ProductRow[]>();
    for (const p of products) { const k = CAT[p.category] ?? p.category; m.set(k, [...(m.get(k) ?? []), p]); }
    return [...m.entries()];
  }, [products]);

  const lookup = async () => {
    setFound(null);
    if (!normalizeJamaicanPhone(phone)) return;
    const c = await findCustomer(phone);
    if (c) { setFound({ id: c.id, name: c.name }); if (!name.trim()) setName(c.name); if (!email.trim() && c.email) setEmail(c.email); }
  };

  const patch = (key: string, p: Partial<DraftLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const add = () => { const p = products.find((x) => x.slug === addSlug); if (p) { setLines((ls) => [...ls, fromProduct(p)]); setAddSlug(""); } };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!isBranchId(effectiveBranch)) e.branch = "Choose the branch this quote is for.";
    if (!name.trim()) e.name = "Enter the customer's name.";
    if (source === "email" ? !email.trim() && !phone.trim() : !phone.trim()) e.phone = source === "email" ? "Enter a phone number or an email address." : "Enter the customer's phone number.";
    else if (phone.trim() && !normalizeJamaicanPhone(phone)) e.phone = "Enter a Jamaican number, e.g. 876-957-9360.";
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = "Check the email address.";
    lines.forEach((l) => {
      if (l.width_in !== null && (l.width_in < LIMITS.w[0] || l.width_in > LIMITS.w[1])) e[`w-${l.key}`] = `${LIMITS.w[0]}–${LIMITS.w[1]} in`;
      if (l.height_in !== null && (l.height_in < LIMITS.h[0] || l.height_in > LIMITS.h[1])) e[`h-${l.key}`] = `${LIMITS.h[0]}–${LIMITS.h[1]} in`;
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!validate()) { document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); return; }
    setSaving(true);
    try {
      const q = await createQuote({ branchId: effectiveBranch, source, name, phone, email, notes, needsVisit, lines, canCreateCustomer: can(role, "customer.manage") });
      await qc.invalidateQueries({ queryKey: ["quotes"] });
      toast.show({ title: `${q.number} saved`, description: lines.length ? "Now price each item and send it." : "Add the items once you know them.", tone: "success" });
      navigate(`/quotes/${q.id}`, { replace: true });
    } catch (e) {
      toast.show({ title: "Could not save the quote", description: errText(e), tone: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form id="new-quote" onSubmit={submit} noValidate>
      <PageHeader eyebrow="Quotes" title="New quote" description="Log a quote taken by phone, walk-in, WhatsApp or email. Website quotes arrive on the board by themselves."
        primary={<Button type="submit" variant="primary" icon={FilePlus2} loading={saving}>Save quote</Button>} />

      <div className="grid gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
        <Card as="section" aria-labelledby="nq-cust" className="self-start">
          <CardHeader id="nq-cust" title="Customer" />
          <CardBody className="grid gap-4">
            <fieldset>
              <legend className="mb-1.5 text-[14px] font-semibold text-ink">How did the request come in?</legend>
              <div className="grid grid-cols-2 gap-2">
                {SOURCES.map(({ id, icon: Icon }) => (
                  <label key={id} className={cn("flex min-h-touch cursor-pointer items-center gap-2 rounded-[10px] border px-3 text-[14.5px] font-medium",
                    source === id ? "border-sky bg-accent-tint text-ink" : "border-line bg-surface text-body hover:border-line-strong")}>
                    <input type="radio" name="source" value={id} checked={source === id} onChange={() => setSource(id)} className="sr-only" />
                    <Icon className="size-4 text-muted" aria-hidden /> {SOURCE_LABEL[id]}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Branch" required error={errors.branch}>
              <Select value={effectiveBranch} disabled={locked} onChange={(e) => setBranchId(e.target.value)}>
                <option value="">Choose a branch…</option>
                {branches.filter((b) => isBranchId(b.id)).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
            <Field label="Phone" required={source !== "email"} error={errors.phone}
              hint={found ? undefined : "We'll match an existing customer by phone."}>
              <Input inputMode="tel" autoComplete="off" value={phone} placeholder="876-957-9360" onChange={(e) => { setPhone(e.target.value); setFound(null); }}
                onBlur={() => { if (normalizeJamaicanPhone(phone)) setPhone(formatPhone(phone)); void lookup(); }} />
            </Field>
            {found ? <p className="-mt-2 flex items-center gap-1.5 text-[13.5px] font-medium text-success-ink dark:text-[#5BC48A]"><UserCheck className="size-4" aria-hidden /> Existing customer: {found.name}</p> : null}
            <Field label="Name" required error={errors.name}>
              <Input autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Email" optional={source !== "email"} error={errors.email}>
              <Input type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Notes" optional>
              <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything the customer told you: rooms, timing, access…" />
            </Field>
            <Checkbox label="Needs a site visit to measure" hint="Puts the quote in the Measuring column." checked={needsVisit} onChange={(e) => setNeedsVisit(e.target.checked)} />
          </CardBody>
        </Card>

        <section aria-labelledby="nq-items" className="grid content-start gap-4">
          <div className="flex items-end justify-between gap-3">
            <h2 id="nq-items" className="text-[18px] font-bold">Items</h2>
            <p className="text-[13px] text-muted">Sizes in inches, width × height. Leave a size if you don't know it yet and tick “Size to confirm”.</p>
          </div>
          {lines.length === 0 ? (
            <div className="card"><EmptyState compact icon={Plus} title="No items yet">Choose a product below and press Add item. You can also save without items and add them after the site visit.</EmptyState></div>
          ) : lines.map((l, i) => {
            const p = products.find((x) => x.id === l.product_id);
            const fixed = Boolean(p && (p.size_mode === "fixed" || fixedSize(p.name)));
            return (
              <article key={l.key} className="card grid gap-4 p-4 md:grid-cols-[220px_minmax(0,1fr)] md:p-5" aria-label={`Item ${i + 1}`}>
                <WindowDrawing size="sm" product={{ name: l.product_name, slug: l.product_slug, category: l.category, material: l.material }} width={l.width_in} height={l.height_in} finish={l.finish} finishSwatches={sw} />
                <div className="grid content-start gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="eyebrow">Item {i + 1}</p>
                      <h3 className="truncate text-[16px] font-bold">{displayName({ name: l.product_name, material: l.material })}</h3>
                      <p className="text-[13.5px] text-muted">{p?.sell_price != null ? <>Catalogue <Money value={p.sell_price} /> each{p.price_source_note ? ` · ${p.price_source_note}` : ""}</> : "Price on request: priced in the quote editor"}</p>
                    </div>
                    <IconButton icon={Trash2} label={`Remove item ${i + 1}`} className="text-error dark:text-[#F2877E]" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} />
                  </div>
                  <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-[1fr_1fr_96px]">
                    <Field label="Width (in)" error={errors[`w-${l.key}`]}>
                      <Input type="number" inputMode="decimal" step={0.25} value={l.width_in ?? ""} readOnly={fixed} className="tnum"
                        onChange={(e) => patch(l.key, { width_in: e.target.value === "" ? null : Number(e.target.value) })} />
                    </Field>
                    <Field label="Height (in)" error={errors[`h-${l.key}`]}>
                      <Input type="number" inputMode="decimal" step={0.25} value={l.height_in ?? ""} readOnly={fixed} className="tnum"
                        onChange={(e) => patch(l.key, { height_in: e.target.value === "" ? null : Number(e.target.value) })} />
                    </Field>
                    <Field label="Qty" className="col-span-2 sm:col-span-1">
                      <Input type="number" inputMode="numeric" min={1} max={99} value={l.quantity} className="tnum"
                        onChange={(e) => patch(l.key, { quantity: Math.max(1, Math.min(99, Math.round(Number(e.target.value) || 1))) })} />
                    </Field>
                  </div>
                  {p?.finishes_allowed.length ? (
                    <Field label="Finish">
                      <Select value={l.finish ?? ""} onChange={(e) => patch(l.key, { finish: e.target.value || null })}>
                        {p.finishes_allowed.map((f) => <option key={f} value={f}>{f}</option>)}
                      </Select>
                    </Field>
                  ) : null}
                  <Checkbox label="Size to confirm" checked={l.size_to_confirm} onChange={(e) => patch(l.key, { size_to_confirm: e.target.checked })} />
                </div>
              </article>
            );
          })}
          <div className="card flex flex-wrap items-end gap-3 p-4">
            <Field label="Add an item" className="min-w-[240px] flex-1">
              <Select value={addSlug} onChange={(e) => setAddSlug(e.target.value)}>
                <option value="">Choose a product…</option>
                {grouped.map(([cat, ps]) => (
                  <optgroup key={cat} label={cat}>
                    {ps.map((p) => <option key={p.id} value={p.slug}>{displayName(p)}{p.sell_price !== null ? ` · ${formatJMD(p.sell_price)}` : ""}</option>)}
                  </optgroup>
                ))}
              </Select>
            </Field>
            <Button icon={Plus} onClick={add} disabled={!addSlug}>Add item</Button>
          </div>
        </section>
      </div>
    </form>
  );
}
