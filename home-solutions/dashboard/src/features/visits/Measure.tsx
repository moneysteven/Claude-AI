import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Minus, Pencil, Plus, Ruler, Save, Trash2, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Button, ConfirmDialog, Field, IconButton, Input, Select, Textarea, Checkbox, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { sizeInches } from "@/lib/format";
import { OpeningDrawing } from "./OpeningDrawing";
import { displayName, LIMITS, SWATCHES } from "./drawing";
import {
  deleteMeasurement, errorText, photoProblem, saveMeasurement, uploadVisitPhoto, visitKeys,
  type Measurement, type ProductLite, type VisitPhoto
} from "./api";

const CATS: Array<[ProductLite["category"], string]> = [
  ["windows", "Windows"], ["doors", "Doors"], ["showers", "Showers"], ["railings", "Railings"], ["blinds", "Blinds"], ["commercial", "Commercial"]
];

const num = (s: string) => (s.trim() === "" ? null : Number(s));

/** Measure one opening: width × height in inches with the live to-scale drawing, product, finish, quantity, photos. */
export function MeasureForm({ visitId, products, existing, nextPosition, uid, onDone }: {
  visitId: string; products: ProductLite[]; existing?: Measurement | null; nextPosition: number; uid: string | null; onDone: () => void;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [label, setLabel] = useState(existing?.label ?? "");
  const [productId, setProductId] = useState(existing?.product_id ?? "");
  const [finish, setFinish] = useState(existing?.finish ?? "");
  const [w, setW] = useState(existing?.width_in != null ? String(Number(existing.width_in)) : "");
  const [h, setH] = useState(existing?.height_in != null ? String(Number(existing.height_in)) : "");
  const [qty, setQty] = useState(existing?.quantity ?? 1);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [toConfirm, setToConfirm] = useState(!!existing && (existing.width_in == null || existing.height_in == null));
  const [files, setFiles] = useState<File[]>([]);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  /** Clear a field's error as soon as it is edited (as VisitNewPage's set() does). */
  const clearErr = (...keys: string[]) => setErrs((e) => (keys.some((k) => k in e) ? Object.fromEntries(Object.entries(e).filter(([k]) => !keys.includes(k))) : e));
  const fileInput = useRef<HTMLInputElement>(null);

  const product = useMemo(() => products.find((p) => p.id === productId) ?? null, [products, productId]);
  const fixed = product?.size_mode === "fixed" && product.fixed_width_in != null && product.fixed_height_in != null;
  const finishes = product?.finishes_allowed ?? [];

  useEffect(() => {
    if (!product) return;
    if (fixed) { setW(String(Number(product.fixed_width_in))); setH(String(Number(product.fixed_height_in))); setToConfirm(false); }
    if (finish && !product.finishes_allowed.includes(finish)) setFinish("");
  }, [product, fixed]); // eslint-disable-line react-hooks/exhaustive-deps

  const previews = useMemo(() => files.map((f) => ({ f, url: URL.createObjectURL(f) })), [files]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (label.trim().length < 2) e.label = "Name the opening, for example Kitchen window.";
    if (finishes.length && !finish) e.finish = "Choose a finish.";
    if (!toConfirm) {
      const wn = num(w), hn = num(h);
      if (wn === null || !Number.isFinite(wn) || wn < LIMITS.w[0] || wn > LIMITS.w[1]) e.w = `Enter a width between ${LIMITS.w[0]} and ${LIMITS.w[1]} inches.`;
      if (hn === null || !Number.isFinite(hn) || hn < LIMITS.h[0] || hn > LIMITS.h[1]) e.h = `Enter a height between ${LIMITS.h[0]} and ${LIMITS.h[1]} inches.`;
    }
    if (!Number.isInteger(qty) || qty < LIMITS.qty[0] || qty > LIMITS.qty[1]) e.qty = "Enter a quantity between 1 and 99.";
    setErrs(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    setBusy(true);
    try {
      const m = await saveMeasurement({
        id: existing?.id, site_visit_id: visitId, label, position: existing?.position ?? nextPosition, created_by: uid,
        width_in: toConfirm ? null : num(w), height_in: toConfirm ? null : num(h), quantity: qty,
        product_id: productId || null, finish: finishes.length ? finish || null : null, notes
      });
      let failed = 0;
      for (const f of files) {
        try { await uploadVisitPhoto({ visitId, file: f, measurementId: m.id, uid }); } catch { failed++; }
      }
      void qc.invalidateQueries({ queryKey: visitKeys.measurements(visitId) });
      void qc.invalidateQueries({ queryKey: visitKeys.photos(visitId) });
      toast.show({
        tone: failed ? "warning" : "success",
        title: existing ? `${m.label} updated` : `${m.label} saved`,
        description: failed ? `${failed} photo${failed > 1 ? "s" : ""} did not upload. Try adding ${failed > 1 ? "them" : "it"} again.` : files.length ? `${files.length} photo${files.length > 1 ? "s" : ""} added.` : undefined
      });
      onDone();
    } catch (e) {
      toast.show({ tone: "error", title: "Could not save the opening", description: errorText(e) });
    } finally { setBusy(false); }
  };

  const wn = num(w), hn = num(h);
  return (
    <form className="grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }} aria-label={existing ? `Edit ${existing.label}` : "Measure an opening"}>
      <OpeningDrawing product={product} finish={finish || null} w={toConfirm ? null : wn} h={toConfirm ? null : hn} />
      <Field label="Opening" required error={errs.label} hint="Where it is, so the office knows which one.">
        <Input value={label} onChange={(e) => { setLabel(e.target.value); clearErr("label"); }} placeholder="Kitchen window" maxLength={80} autoFocus={!existing} />
      </Field>
      <Field label="Product" optional>
        <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
          <option value="">Not sure yet</option>
          {CATS.map(([cat, title]) => {
            const list = products.filter((p) => p.category === cat);
            return list.length ? <optgroup key={cat} label={title}>{list.map((p) => <option key={p.id} value={p.id}>{displayName(p)}</option>)}</optgroup> : null;
          })}
        </Select>
      </Field>
      {product ? (
        finishes.length ? (
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-[14px] font-semibold text-ink">Finish <span className="text-error" aria-hidden>*</span></legend>
            <div className="flex flex-wrap gap-2">
              {finishes.map((f) => (
                <label key={f} className={cn("flex min-h-touch cursor-pointer items-center gap-2 rounded-pill border px-3 text-[14.5px] font-semibold",
                  finish === f ? "border-sky bg-accent-tint text-ink" : "border-line-strong text-ink")}>
                  <input type="radio" name={`finish-${existing?.id ?? "new"}`} value={f} checked={finish === f} onChange={() => { setFinish(f); clearErr("finish"); }} className="sr-only" />
                  <span className="size-5 rounded-full border border-[rgba(24,35,51,.35)]" style={{ background: SWATCHES[f] ?? "#B9BEC4" }} aria-hidden />
                  {f}
                </label>
              ))}
            </div>
            {errs.finish ? <p role="alert" className="text-[13.5px] font-medium text-error dark:text-[#F2877E]">{errs.finish}</p> : null}
          </fieldset>
        ) : <p className="text-[14px] text-muted">No frame finish to choose for this product.</p>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Width (inches)" required={!toConfirm} error={errs.w}>
          <Input type="number" inputMode="decimal" step="0.25" min={LIMITS.w[0]} max={LIMITS.w[1]} value={w} readOnly={fixed} disabled={toConfirm}
            onChange={(e) => { setW(e.target.value); clearErr("w"); }} className="tnum" />
        </Field>
        <Field label="Height (inches)" required={!toConfirm} error={errs.h}>
          <Input type="number" inputMode="decimal" step="0.25" min={LIMITS.h[0]} max={LIMITS.h[1]} value={h} readOnly={fixed} disabled={toConfirm}
            onChange={(e) => { setH(e.target.value); clearErr("h"); }} className="tnum" />
        </Field>
      </div>
      <p className="-mt-2 text-[13px] text-muted">
        {fixed ? `${product?.name} comes in this listed size.` : `Measure the opening. ${LIMITS.w[0]}–${LIMITS.w[1]} in wide, ${LIMITS.h[0]}–${LIMITS.h[1]} in high.`}
      </p>
      {!fixed ? <Checkbox label="Size to confirm" hint="Could not measure it today: the office will see “Size to confirm”." checked={toConfirm} onChange={(e) => { setToConfirm(e.target.checked); clearErr("w", "h"); }} /> : null}
      <div className="grid gap-1.5">
        <span className="text-[14px] font-semibold text-ink" id={`qty-${existing?.id ?? "new"}`}>How many</span>
        <div className="flex items-center gap-2" role="group" aria-labelledby={`qty-${existing?.id ?? "new"}`}>
          <IconButton icon={Minus} label="One fewer" className="border border-line-strong" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} />
          <Input type="number" inputMode="numeric" min={1} max={99} value={qty} aria-label="Quantity" className="w-20 text-center tnum"
            onChange={(e) => { setQty(Math.round(Number(e.target.value) || 1)); clearErr("qty"); }} />
          <IconButton icon={Plus} label="One more" className="border border-line-strong" onClick={() => setQty((q) => Math.min(99, q + 1))} disabled={qty >= 99} />
        </div>
        {errs.qty ? <p role="alert" className="text-[13.5px] font-medium text-error">{errs.qty}</p> : null}
      </div>
      <Field label="Notes" optional>
        <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opening out of square, needs a sill…" />
      </Field>
      <div className="grid gap-2">
        <span className="text-[14px] font-semibold text-ink">Photos <span className="font-normal text-muted">(optional, private to staff)</span></span>
        <div className="flex flex-wrap gap-2">
          {previews.map((p, i) => (
            <span key={p.url} className="relative">
              <img src={p.url} alt={`New photo ${i + 1}`} className="size-[72px] rounded-[10px] border border-line object-cover" />
              <button type="button" className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full bg-navy text-white" aria-label={`Remove new photo ${i + 1}`}
                onClick={() => setFiles((l) => l.filter((x) => x !== p.f))}><X className="size-4" aria-hidden /></button>
            </span>
          ))}
          <Button icon={Camera} onClick={() => fileInput.current?.click()}>Add photo</Button>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" capture="environment" multiple className="sr-only" tabIndex={-1}
            aria-label="Add photos of this opening"
            onChange={(e) => {
              const picked = Array.from(e.target.files ?? []);
              const bad = picked.find((f) => photoProblem(f));
              if (bad) toast.show({ tone: "error", title: photoProblem(bad)! });
              setFiles((l) => [...l, ...picked.filter((f) => !photoProblem(f))].slice(0, 10));
              e.target.value = "";
            }} />
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="secondary" icon={Save} loading={busy}>{existing ? "Save changes" : "Save opening"}</Button>
      </div>
    </form>
  );
}

/** The openings measured so far, each with its drawing and photos. */
export function MeasurementList({ items, products, photos, editable, visitId, uid, onEdit }: {
  items: Measurement[]; products: ProductLite[]; photos: Array<VisitPhoto & { url: string | null }>; editable: boolean;
  visitId: string; uid: string | null; onEdit: (m: Measurement) => void;
}) {
  const reduced = useReducedMotion();
  const toast = useToast();
  const qc = useQueryClient();
  const [del, setDel] = useState<Measurement | null>(null);
  const [busy, setBusy] = useState(false);
  void uid;
  if (!items.length) return null;
  return (
    <>
      <ol className="grid gap-3">
        <AnimatePresence initial={false}>
          {items.map((m, i) => {
            const p = products.find((x) => x.id === m.product_id) ?? null;
            const pics = photos.filter((x) => x.measurement_id === m.id);
            return (
              <motion.li key={m.id} layout={!reduced} variants={riseIn(reduced)} initial="hidden" animate="show" exit={{ opacity: 0 }} custom={i}
                className="grid grid-cols-[88px_1fr] gap-3 rounded-[12px] border border-line bg-surface p-3 min-[480px]:grid-cols-[112px_1fr] md:grid-cols-[140px_1fr]">
                <OpeningDrawing product={p} finish={m.finish} w={m.width_in} h={m.height_in} caption={false} />
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink [overflow-wrap:anywhere]"><span className="mr-1.5 text-muted tnum">{i + 1}.</span>{m.label}</p>
                      <p className="text-[14px] text-body">{p ? displayName(p) : "Product not chosen"}</p>
                    </div>
                    {editable ? (
                      <div className="-mr-2 -mt-2 flex shrink-0">
                        <IconButton icon={Pencil} label={`Edit ${m.label}`} onClick={() => onEdit(m)} />
                        <IconButton icon={Trash2} label={`Delete ${m.label}`} onClick={() => setDel(m)} />
                      </div>
                    ) : null}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
                    <span className="font-semibold text-ink tnum">{m.width_in != null && m.height_in != null ? sizeInches(Number(m.width_in), Number(m.height_in)) : "Size to confirm"}</span>
                    <span className="text-muted tnum">× {m.quantity}</span>
                    {m.finish ? (
                      <span className="flex items-center gap-1.5 text-body">
                        <span className="size-3.5 rounded-full border border-[rgba(24,35,51,.35)]" style={{ background: SWATCHES[m.finish] ?? "#B9BEC4" }} aria-hidden />{m.finish}
                      </span>
                    ) : null}
                  </p>
                  {m.notes ? <p className="mt-1 text-[13.5px] text-muted">{m.notes}</p> : null}
                  {pics.length ? <PhotoStrip photos={pics} className="mt-2" small /> : null}
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
      <ConfirmDialog open={!!del} onCancel={() => setDel(null)} busy={busy} title={`Delete ${del?.label ?? "this opening"}?`}
        description="Its measurements are removed from this visit. Lines already sent to the quote stay on the quote."
        confirmLabel="Delete opening"
        onConfirm={() => {
          if (!del) return;
          setBusy(true);
          void deleteMeasurement(del.id)
            .then(() => { toast.show({ title: `${del.label} deleted` }); void qc.invalidateQueries({ queryKey: visitKeys.measurements(visitId) }); setDel(null); })
            .catch((e) => toast.show({ tone: "error", title: "Could not delete it", description: errorText(e) }))
            .finally(() => setBusy(false));
        }} />
    </>
  );
}

export function PhotoStrip({ photos, className, small }: { photos: Array<VisitPhoto & { url: string | null }>; className?: string; small?: boolean }) {
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {photos.map((p, i) => (
        <li key={p.id}>
          {p.url ? (
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="block rounded-[10px]" aria-label={`Open ${p.caption ?? `photo ${i + 1}`} in a new tab`}>
              <img src={p.url} alt={p.caption ?? `Photo ${i + 1}`} loading="lazy"
                className={cn("rounded-[10px] border border-line bg-white object-cover", small ? "size-14" : "size-24")} />
            </a>
          ) : <span className={cn("grid place-items-center rounded-[10px] border border-dashed border-line text-muted", small ? "size-14" : "size-24")}><Ruler className="size-4" aria-hidden /></span>}
        </li>
      ))}
    </ul>
  );
}
