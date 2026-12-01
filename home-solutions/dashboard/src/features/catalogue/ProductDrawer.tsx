import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, RotateCcw, Save } from "lucide-react";
import { Badge, Button, Drawer, Field, Input, Money, OwnerFill, Textarea, useToast } from "@/components/ui";
import { sizeInches } from "@/lib/format";
import {
  FINISHES, PHOTO_MAX, PHOTO_TYPES, catalogueKeys, errText, parseAmount, productCategoryLabel, productSnapshot, saveProductCost,
  swatchOf, updateProduct, uploadProductPhoto, type Product, type ProductCost, type ProductPatch
} from "./api";
import { ProductPhoto, productPhotoUrl } from "./ProductPhoto";
import { Switch } from "./bits";

/** Edit one website product: name, spec, finishes, price (blank = Price on request), photo, active, show on website;
 *  cost (owner / manager only). Saves immediately; Undo restores every field as it was. */
export function ProductDrawer({ product, cost, canEdit, canCost, onClose }: {
  product: Product | null; cost: ProductCost | undefined; canEdit: boolean; canCost: boolean; onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState(() => init(product, cost));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { setF(init(product, cost)); setErrors({}); }, [product, cost]);
  if (!product) return <Drawer open={false} onClose={onClose} title="" />;

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const original = productSnapshot(product);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) { setErrors((e) => ({ ...e, photo: "Choose a JPG, PNG or WebP photo." })); return; }
    if (file.size > PHOTO_MAX) { setErrors((e) => ({ ...e, photo: "Photos must be 5 MB or smaller." })); return; }
    setUploading(true); setErrors((e) => ({ ...e, photo: "" }));
    try { set("image_path", await uploadProductPhoto(product.slug, file)); }
    catch (e) { setErrors((x) => ({ ...x, photo: errText(e) })); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  };

  const save = async () => {
    const errs: Record<string, string> = {};
    const price = parseAmount(f.price);
    const unitCost = parseAmount(f.cost);
    if (!f.name.trim()) errs.name = "Enter the product name as it should show on the website.";
    if (Number.isNaN(price) || (price !== null && price < 0)) errs.price = "Enter a price in JMD, like 25650, or leave it blank for “Price on request”.";
    if (canCost && (Number.isNaN(unitCost) || (unitCost !== null && unitCost < 0))) errs.cost = "Enter a cost in JMD, or leave it blank.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const patch: ProductPatch = {
      name: f.name.trim(), spec: f.spec.trim() || null, finishes_allowed: FINISHES.filter((x) => f.finishes.includes(x)).concat(f.finishes.filter((x) => !FINISHES.includes(x))),
      sell_price: price === null ? null : Math.round(price * 100) / 100, price_source_note: f.note.trim() || null,
      image_path: f.image_path, active: f.active, show_on_website: f.show
    };
    setBusy(true);
    try {
      await updateProduct(product.id, patch);
      const costChanged = canCost && (unitCost !== (cost?.unit_cost ?? null) || (f.costNote.trim() || null) !== (cost?.cost_note ?? null));
      const prevCost = { unit: cost?.unit_cost ?? null, note: cost?.cost_note ?? null };
      if (costChanged) await saveProductCost(product.id, unitCost === null ? null : Math.round(unitCost * 100) / 100, f.costNote.trim() || null);
      await qc.invalidateQueries({ queryKey: catalogueKeys.products });
      if (costChanged) await qc.invalidateQueries({ queryKey: catalogueKeys.productCosts });
      onClose();
      toast.show({
        title: `${patch.name} saved`, description: "The website shows the change after a reload.",
        action: { label: "Undo", onClick: () => void (async () => {
          try {
            await updateProduct(product.id, original);
            if (costChanged) await saveProductCost(product.id, prevCost.unit, prevCost.note);
            await qc.invalidateQueries({ queryKey: catalogueKeys.products });
            await qc.invalidateQueries({ queryKey: catalogueKeys.productCosts });
            toast.show({ title: "Change undone", tone: "info" });
          } catch (e) { toast.show({ title: "Couldn't undo", description: errText(e), tone: "error" }); }
        })() }
      });
    } catch (e) {
      toast.show({ title: "Couldn't save the product", description: errText(e), tone: "error" });
    } finally { setBusy(false); }
  };

  const size = product.size_mode === "fixed" && product.fixed_width_in && product.fixed_height_in
    ? sizeInches(Number(product.fixed_width_in), Number(product.fixed_height_in)) : "Made to measure";
  const ro = !canEdit;

  return (
    <Drawer open onClose={onClose} title={ro ? product.name : `Edit ${product.name}`} width={520}
      footer={ro ? <Button onClick={onClose}>Close</Button> : <>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" icon={Save} loading={busy} disabled={uploading} onClick={() => void save()}>Save changes</Button>
      </>}>
      <div className="grid gap-5">
        <div className="flex items-start gap-4">
          <ProductPhoto path={f.image_path} name={product.name} size={112} />
          <div className="grid min-w-0 gap-1.5 text-[14px]">
            <p className="font-semibold text-ink">{productCategoryLabel(product.category)}{product.material ? ` · ${product.material}` : ""}</p>
            <p className="text-muted">{size} · <span className="font-mono text-[13px]">{product.slug}</span></p>
            {canEdit ? (
              <div className="flex flex-wrap gap-2 pt-1">
                <input ref={fileRef} type="file" accept={PHOTO_TYPES.join(",")} className="visually-hidden" id={`photo-${product.id}`}
                  onChange={(e) => void pickPhoto(e.target.files?.[0])} />
                <Button size="sm" icon={ImagePlus} loading={uploading} onClick={() => fileRef.current?.click()}>Upload photo</Button>
                {f.image_path !== product.image_path ? (
                  <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => set("image_path", product.image_path)}>Keep current photo</Button>
                ) : null}
              </div>
            ) : null}
            {errors.photo ? <p role="alert" className="text-[13.5px] font-medium text-error">{errors.photo}</p>
              : canEdit ? <p className="text-[13px] text-muted">JPG, PNG or WebP, up to 5 MB. {productPhotoUrl(f.image_path) ? "" : "No photo yet: the website shows a drawing."}</p> : null}
          </div>
        </div>

        <Field label="Name" required error={errors.name}>
          <Input value={f.name} onChange={(e) => set("name", e.target.value)} disabled={ro} maxLength={120} />
        </Field>
        <Field label="Spec" optional hint="One line, as on the website card (e.g. 3″ frame, 2 moving panels).">
          <Textarea rows={2} value={f.spec} onChange={(e) => set("spec", e.target.value)} disabled={ro} maxLength={300} />
        </Field>

        <fieldset className="grid gap-1">
          <legend className="mb-1 text-[14px] font-semibold text-ink">Finishes allowed</legend>
          <p className="mb-1 text-[13px] text-muted">The finishes customers can pick for this product on the website. None = no finish choice.</p>
          <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
            {FINISHES.map((fin) => (
              <label key={fin} className="flex min-h-touch cursor-pointer items-center gap-2.5">
                <input type="checkbox" className="size-5 accent-[#0E6F9C]" disabled={ro} checked={f.finishes.includes(fin)}
                  onChange={(e) => set("finishes", e.target.checked ? [...f.finishes, fin] : f.finishes.filter((x) => x !== fin))} />
                <span className="size-5 rounded-full border border-line-strong" style={{ background: swatchOf(fin) }} aria-hidden />
                <span className="text-[14.5px] text-ink">{fin}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="Price (JMD)" error={errors.price}
            hint={<>Blank = “Price on request”. Now: <Money value={product.sell_price} /></>}>
            <Input inputMode="decimal" value={f.price} onChange={(e) => set("price", e.target.value)} disabled={ro} placeholder="Price on request" className="tnum" />
          </Field>
          <Field label="Price note" optional hint="e.g. Archived price, Feb 2025">
            <Input value={f.note} onChange={(e) => set("note", e.target.value)} disabled={ro} maxLength={160} />
          </Field>
        </div>
        {product.sell_price === null && !f.price ? <p className="-mt-2 text-[13.5px]"><OwnerFill>current price</OwnerFill></p> : null}

        <div className="grid gap-1 rounded-card border border-line bg-surface-2 px-4 py-2">
          <Switch checked={f.show} onChange={(v) => set("show", v)} label="Show on the website" showLabel disabled={ro} />
          <Switch checked={f.active} onChange={(v) => set("active", v)} label="Active (can be quoted and sold)" showLabel disabled={ro} />
          {!f.active && f.show ? <p className="pb-1 text-[13px] text-warning dark:text-[#F0B44C]">Inactive products are hidden from the website even when “Show on the website” is on.</p> : null}
        </div>

        {canCost ? (
          <section className="grid gap-3 rounded-card border border-dashed border-line-strong p-4" aria-labelledby="cost-h">
            <div className="flex items-center justify-between gap-2">
              <h3 id="cost-h" className="text-[15px] font-bold">Cost price</h3>
              <Badge tone="navy">Owner & managers only</Badge>
            </div>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field label="Unit cost (JMD)" error={errors.cost} hint={cost?.unit_cost === null || cost?.unit_cost === undefined ? undefined : <>Now: <Money value={cost.unit_cost} /></>}>
                <Input inputMode="decimal" value={f.cost} onChange={(e) => set("cost", e.target.value)} disabled={ro} className="tnum" placeholder="Not set" />
              </Field>
              <Field label="Cost note" optional>
                <Input value={f.costNote} onChange={(e) => set("costNote", e.target.value)} disabled={ro} maxLength={200} />
              </Field>
            </div>
            {cost?.unit_cost === null || cost?.unit_cost === undefined ? <p className="text-[13.5px]"><OwnerFill>cost price</OwnerFill></p> : null}
          </section>
        ) : null}
      </div>
    </Drawer>
  );
}

function init(p: Product | null, c: ProductCost | undefined) {
  return {
    name: p?.name ?? "", spec: p?.spec ?? "", finishes: [...(p?.finishes_allowed ?? [])],
    price: p?.sell_price === null || p?.sell_price === undefined ? "" : String(p.sell_price),
    note: p?.price_source_note ?? "", image_path: p?.image_path ?? null, active: p?.active ?? true, show: p?.show_on_website ?? true,
    cost: c?.unit_cost === null || c?.unit_cost === undefined ? "" : String(c.unit_cost), costNote: c?.cost_note ?? ""
  };
}
