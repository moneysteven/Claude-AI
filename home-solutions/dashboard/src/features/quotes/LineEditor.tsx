import { Calculator, Trash2 } from "lucide-react";
import { Button, Checkbox, Field, IconButton, Input, Money, OwnerFill } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatJMD } from "@/lib/format";
import type { PriceRuleRow, ProductRow, SettingsRow } from "./api";
import type { DraftLine } from "./draft";
import { displayName, fixedSize, LIMITS, swatches } from "./drawing";
import { priceFromRules, round2 } from "./pricing";
import { WindowDrawing } from "./WindowDrawing";

/** One quote line: the to-scale drawing (same as the website) + size, finish, quantity and price. */
export function LineEditor({ line, index, product, rules, settings, editable, canEditCatalogue, onChange, onRemove }: {
  line: DraftLine; index: number; product: ProductRow | undefined; rules: PriceRuleRow[]; settings: SettingsRow | null;
  editable: boolean; canEditCatalogue: boolean;
  onChange: (patch: Partial<DraftLine>) => void; onRemove: () => void;
}) {
  const catalogue = product && product.sell_price !== null;
  const fixed = Boolean(product && (product.size_mode === "fixed" || fixedSize(product.name)));
  const finishes = product?.finishes_allowed ?? [];
  const madeToMeasure = !catalogue && (!product || product.size_mode === "made_to_measure");
  const rule = madeToMeasure && product
    ? priceFromRules({ product, finish: line.finish, width: line.width_in, height: line.height_in, rules, settings, withInstallation: line.withInstall })
    : null;
  const lineTotal = line.unit_price === null ? null : round2(line.unit_price * line.quantity);
  const name = displayName({ name: line.product_name, material: line.material });
  const unitLocked = !editable || (catalogue && !canEditCatalogue);
  const num = (v: string) => (v.trim() === "" ? null : Number(v));
  const archived = catalogue && /archiv/i.test(product?.price_source_note ?? "");

  return (
    <article className="card overflow-hidden" aria-labelledby={`line-${line.key}`}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 md:px-5">
        <div className="min-w-0">
          <p className="eyebrow">Item {index + 1}</p>
          <h3 id={`line-${line.key}`} className="truncate text-[16.5px] font-bold text-ink">{name}</h3>
          {line.model && line.model !== line.product_name ? <p className="text-[13px] text-muted">Model: {line.model}</p> : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="text-right">
            <p className="text-[12px] text-muted">Line total</p>
            <Money value={lineTotal} empty="tbc" strong className="text-[16px]" />
          </div>
          {editable ? <IconButton icon={Trash2} label={`Remove ${name}`} className="text-error dark:text-[#F2877E]" onClick={onRemove} /> : null}
        </div>
      </div>

      <div className="grid gap-5 p-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)] md:p-5">
        <WindowDrawing product={{ name: line.product_name, slug: line.product_slug, category: line.category, material: line.material }}
          width={line.width_in} height={line.height_in} finish={line.finish} finishSwatches={(settings?.finishes as { swatches?: Record<string, string> } | null)?.swatches} />

        <div className="grid content-start gap-4">
          <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-[1fr_1fr_96px]">
            <Field label="Width (in)" hint={fixed ? "Listed size" : undefined}>
              <Input type="number" inputMode="decimal" min={LIMITS.w[0]} max={LIMITS.w[1]} step={0.25} value={line.width_in ?? ""} readOnly={!editable || fixed}
                onChange={(e) => onChange({ width_in: num(e.target.value) })} className="tnum" />
            </Field>
            <Field label="Height (in)">
              <Input type="number" inputMode="decimal" min={LIMITS.h[0]} max={LIMITS.h[1]} step={0.25} value={line.height_in ?? ""} readOnly={!editable || fixed}
                onChange={(e) => onChange({ height_in: num(e.target.value) })} className="tnum" />
            </Field>
            <Field label="Qty" className="col-span-2 sm:col-span-1">
              <Input type="number" inputMode="numeric" min={1} max={99} step={1} value={line.quantity} readOnly={!editable}
                onChange={(e) => onChange({ quantity: Math.max(1, Math.min(99, Math.round(Number(e.target.value) || 1))) })} className="tnum" />
            </Field>
          </div>

          {finishes.length ? (
            <fieldset>
              <legend className="mb-1.5 text-[14px] font-semibold text-ink">{product?.finish_kind ? `${product.finish_kind} finish` : "Finish"}</legend>
              <div className="flex flex-wrap gap-2">
                {finishes.map((f) => {
                  const sw = swatches((settings?.finishes as { swatches?: Record<string, string> } | null)?.swatches)[f];
                  return (
                    <label key={f} className={cn("inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-pill border px-3 text-[14px] font-medium",
                      line.finish === f ? "border-sky bg-accent-tint text-ink" : "border-line bg-surface text-body hover:border-line-strong", !editable && "pointer-events-none opacity-80")}>
                      <input type="radio" className="sr-only" name={`finish-${line.key}`} value={f} checked={line.finish === f} disabled={!editable}
                        onChange={() => onChange({ finish: f })} />
                      <span className="size-4 rounded-full border border-black/20" style={{ background: sw ?? `var(--finish-${f.toLowerCase()}, #ccc)` }} aria-hidden />
                      {f}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : line.finish ? <p className="text-[14px] text-body">Finish: <strong>{line.finish}</strong></p> : null}

          <Checkbox label="Size to confirm" hint="Tick until the opening has been measured on site." checked={line.size_to_confirm} disabled={!editable}
            onChange={(e) => onChange({ size_to_confirm: e.target.checked })} />

          {/* pricing */}
          <div className="rounded-[10px] border border-line bg-surface-2 p-3.5">
            {catalogue ? (
              <p className="text-[14px] text-body">
                Catalogue price <Money value={product!.sell_price} strong />{archived ? <span className="text-muted"> · {product!.price_source_note}</span> : null}
                {!canEditCatalogue ? <span className="block text-[13px] text-muted">Only a manager can change a catalogue price.</span> : null}
              </p>
            ) : rule ? (
              <div className="grid gap-2 text-[14px]">
                <p className="flex items-center gap-2 font-semibold text-ink"><Calculator className="size-4 text-muted" aria-hidden /> Made to measure: sq ft × rate + finish + installation</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13.5px]">
                  <dt className="text-muted">Area</dt><dd className="tnum">{rule.sqft !== null ? `${rule.sqft.toFixed(2)} sq ft` : "Enter width and height"}</dd>
                  <dt className="text-muted">Rate / sq ft</dt><dd>{rule.rate !== null ? <Money value={rule.rate} /> : <OwnerFill>{`rate per sq ft (${[product?.material, product?.category].filter(Boolean).join(" ")})`}</OwnerFill>}</dd>
                  {line.finish ? (<><dt className="text-muted">{line.finish} surcharge</dt><dd>{rule.surcharge !== null ? <><Money value={rule.surcharge} /> / sq ft</> : <OwnerFill>finish surcharge per sq ft</OwnerFill>}</dd></>) : null}
                  <dt className="text-muted">Installation</dt>
                  <dd>{!line.withInstall ? "Not included" : rule.installation !== null ? <Money value={rule.installation} /> : <OwnerFill>installation rate per opening</OwnerFill>}</dd>
                </dl>
                <div className="flex flex-wrap items-center gap-3">
                  <Checkbox label="Include installation" checked={line.withInstall} disabled={!editable} onChange={(e) => onChange({ withInstall: e.target.checked })} />
                  {rule.unit !== null && editable ? (
                    <Button size="sm" variant="secondary" icon={Calculator} onClick={() => onChange({ unit_price: rule.unit, price_note: rule.note })}>
                      Use {formatJMD(rule.unit)} each
                    </Button>
                  ) : null}
                </div>
                {rule.unit === null && rule.missing.length ? <p className="text-[13px] text-muted">Until these rates are set in Settings → Price rules, type the unit price below.</p> : null}
              </div>
            ) : (
              <p className="text-[14px] text-muted">Not in the catalogue: type the unit price.</p>
            )}

            <div className="mt-3 grid items-start gap-3 md:grid-cols-[180px_1fr]">
              <Field label="Unit price (JMD)" hint={line.unit_price === null ? "Empty = TBC" : undefined}>
                <Input type="number" inputMode="decimal" min={0} step={0.01} value={line.unit_price ?? ""} readOnly={unitLocked} placeholder="TBC"
                  onChange={(e) => onChange({ unit_price: num(e.target.value) })} className="tnum" />
              </Field>
              <Field label="Price note" optional>
                <Input value={line.price_note ?? ""} readOnly={!editable} placeholder="e.g. 12 sq ft × rate + installation" onChange={(e) => onChange({ price_note: e.target.value || null })} />
              </Field>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
