// Price rules & rates: per-sq-ft rates for made-to-measure work (by category / material / finish),
// finish surcharge, installation per opening, plus the settings-row rates (installation per opening
// default, delivery, sales rep discount limit). All NULL until the owner fills them in; the quote
// editor prices made-to-measure lines as sq ft × rate + finish surcharge + installation.
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Save } from "lucide-react";
import { Button, Card, CardBody, CardHeader, EmptyState, Field, Input, OwnerFill, Skeleton, Table, TBody, Td, Th, THead, Tr, useToast } from "@/components/ui";
import type { Update } from "@/lib/database.types";
import { errText, invalidateSettings, updatePriceRule, updateSettings, usePriceRules, useSettingsRow, type PriceRuleRow, type SettingsRow } from "../api";
import { nullIfBlank, NumInput, SectionHeader } from "../SettingsForm";

type RuleDraft = Pick<PriceRuleRow, "rate_per_sq_ft" | "finish_surcharge_per_sq_ft" | "installation_per_opening" | "notes">;
type RatesDraft = Pick<SettingsRow, "installation_rate_per_opening" | "delivery_rate" | "delivery_rate_note" | "sales_rep_max_discount_pct">;
const RULE_KEYS = ["rate_per_sq_ft", "finish_surcharge_per_sq_ft", "installation_per_opening", "notes"] as const;
const RATE_KEYS = ["installation_rate_per_opening", "delivery_rate", "delivery_rate_note", "sales_rep_max_discount_pct"] as const;
const CAT: Record<string, string> = { windows: "Windows", doors: "Doors", showers: "Showers", railings: "Railings", blinds: "Blinds", commercial: "Commercial" };
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const bad = (n: number | null) => n !== null && (!Number.isFinite(n) || n < 0);

export function PriceRulesSection() {
  const rules = usePriceRules();
  const settings = useSettingsRow();
  const qc = useQueryClient();
  const toast = useToast();
  const [draft, setDraft] = useState<Record<string, RuleDraft> | null>(null);
  const [rates, setRates] = useState<RatesDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => { if (rules.data && !draft) setDraft(Object.fromEntries(rules.data.map((r) => [r.id, pickRule(r)]))); }, [rules.data, draft]);
  useEffect(() => { if (settings.data && !rates) setRates(pickRates(settings.data)); }, [settings.data, rates]);

  const orig = useMemo(() => Object.fromEntries((rules.data ?? []).map((r) => [r.id, pickRule(r)])), [rules.data]);
  const origRates = settings.data ? pickRates(settings.data) : null;
  const changedRules = draft ? Object.keys(draft).filter((id) => orig[id] && RULE_KEYS.some((k) => !same(draft[id]![k], orig[id]![k]))) : [];
  const changedRates = rates && origRates ? RATE_KEYS.filter((k) => !same(rates[k], origRates[k])) : [];
  const dirty = changedRules.length + changedRates.length > 0;
  const unfilled = (rules.data ?? []).filter((r) => r.active && r.rate_per_sq_ft === null).length;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!draft || !rates || !origRates) return;
    const errs: Record<string, string> = {};
    for (const id of changedRules) for (const k of ["rate_per_sq_ft", "finish_surcharge_per_sq_ft", "installation_per_opening"] as const) if (bad(draft[id]![k])) errs[`${id}.${k}`] = "Enter an amount of 0 or more.";
    for (const k of ["installation_rate_per_opening", "delivery_rate"] as const) if (bad(rates[k])) errs[k] = "Enter an amount of 0 or more.";
    const pct = rates.sales_rep_max_discount_pct;
    if (pct !== null && (!Number.isFinite(pct) || pct < 0 || pct > 100)) errs.sales_rep_max_discount_pct = "Enter a percentage between 0 and 100.";
    setErrors(errs);
    if (Object.keys(errs).length) { toast.show({ title: "Check the highlighted amounts", tone: "error" }); return; }
    if (!dirty) { toast.show({ title: "Nothing to save", tone: "info", description: "You haven't changed anything yet." }); return; }
    setSaving(true);
    const undoRules = changedRules.map((id) => [id, orig[id]!] as const);
    const undoRates = Object.fromEntries(changedRates.map((k) => [k, origRates[k]])) as Update<"settings">;
    try {
      for (const id of changedRules) await updatePriceRule(id, { ...draft[id]!, notes: nullIfBlank(draft[id]!.notes) });
      if (changedRates.length) await updateSettings(Object.fromEntries(changedRates.map((k) => [k, k === "delivery_rate_note" ? nullIfBlank(rates[k]) : rates[k]])) as Update<"settings">);
      await Promise.all([rules.refetch(), settings.refetch()]);
      setDraft(null); setRates(null);
      invalidateSettings(qc);
      void qc.invalidateQueries({ queryKey: ["price_rules"] });
      toast.show({
        title: "Price rules saved", description: "New quotes are priced with these rates.",
        action: { label: "Undo", onClick: async () => {
          try {
            for (const [id, r] of undoRules) await updatePriceRule(id, r);
            if (changedRates.length) await updateSettings(undoRates);
            await Promise.all([rules.refetch(), settings.refetch()]);
            setDraft(null); setRates(null); invalidateSettings(qc);
            toast.show({ title: "Change undone", tone: "info" });
          } catch (err) { toast.show({ title: "Could not undo", description: errText(err), tone: "error" }); }
        } }
      });
    } catch (err) {
      toast.show({ title: "Not saved", description: errText(err), tone: "error" });
    } finally { setSaving(false); }
  }

  const setRule = (id: string, k: keyof RuleDraft, v: number | string | null) => setDraft((d) => (d ? { ...d, [id]: { ...d[id]!, [k]: v } } : d));
  const setRate = <K extends keyof RatesDraft>(k: K, v: RatesDraft[K]) => setRates((r) => (r ? { ...r, [k]: v } : r));

  return (
    <>
      <SectionHeader primary={<Button type="submit" form="settings-form" variant="primary" icon={Save} loading={saving} disabled={!draft || !rates}>{dirty ? "Save changes" : "Saved"}</Button>} />
      {rules.isError || settings.isError ? (
        <Card><CardBody className="pt-5"><EmptyState compact title="Price rules could not load" action={<Button onClick={() => { void rules.refetch(); void settings.refetch(); }}>Try again</Button>}>{errText(rules.error ?? settings.error)}</EmptyState></CardBody></Card>
      ) : !draft || !rates ? (
        <Card><CardBody className="grid gap-4 pt-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</CardBody></Card>
      ) : (
        <form id="settings-form" onSubmit={onSubmit} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Card as="section" aria-labelledby="rates-h">
            <CardHeader id="rates-h" title="Installation, delivery and discounts" eyebrow="Used on every quote" />
            <CardBody className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Field label="Installation per opening (JMD)" optional error={errors.installation_rate_per_opening} hint="Default when a rule below has none.">
                <NumInput value={rates.installation_rate_per_opening} placeholder="[Owner to fill in]" onValue={(n) => setRate("installation_rate_per_opening", n)} />
              </Field>
              <Field label="Delivery rate (JMD)" optional error={errors.delivery_rate}>
                <NumInput value={rates.delivery_rate} placeholder="[Owner to fill in]" onValue={(n) => setRate("delivery_rate", n)} />
              </Field>
              <Field label="Delivery note" optional hint="e.g. per trip, within 10 miles">
                <Input value={rates.delivery_rate_note ?? ""} onChange={(e) => setRate("delivery_rate_note", e.target.value)} />
              </Field>
              <Field label="Sales rep discount limit (%)" optional error={errors.sales_rep_max_discount_pct} hint="Empty = sales reps cannot give discounts.">
                <NumInput value={rates.sales_rep_max_discount_pct} placeholder="None" onValue={(n) => setRate("sales_rep_max_discount_pct", n)} />
              </Field>
              {rates.installation_rate_per_opening === null || rates.delivery_rate === null ? <p className="md:col-span-2 xl:col-span-4"><OwnerFill>installation & delivery rates</OwnerFill></p> : null}
            </CardBody>
          </Card>

          <Card as="section" aria-labelledby="rules-h">
            <CardHeader id="rules-h" title="Made-to-measure rates" eyebrow="Per square foot, by product type" />
            <CardBody>
              <p className="mb-3 flex flex-wrap items-center gap-2 text-[14px] text-muted">
                A made-to-measure line is priced as width × height in sq ft × rate, plus the finish surcharge per sq ft, plus installation per opening.
                Fixed-size products (like the steel doors) use their catalogue price instead: <Link to="/catalogue" className="font-semibold text-sky-ink dark:text-sky-hover">edit them in Catalogue & stock</Link>.
                {unfilled ? <OwnerFill>{`current prices (${unfilled} ${unfilled === 1 ? "rate" : "rates"} empty)`}</OwnerFill> : null}
              </p>
              {!rules.data?.length ? (
                <EmptyState compact title="No price rules yet">The database creates one empty rule per made-to-measure category and material. Ask whoever set up the database to run the seed.</EmptyState>
              ) : (
                <Table caption="Price rules" className="relative -mx-5 w-[calc(100%+40px)]">
                  <THead><Tr><Th>Product type</Th><Th numeric>Rate / sq ft</Th><Th numeric>Finish surcharge / sq ft</Th><Th numeric>Installation / opening</Th><Th>Notes</Th></Tr></THead>
                  <TBody>
                    {rules.data.map((r) => {
                      const d = draft[r.id]!;
                      const changed = changedRules.includes(r.id);
                      return (
                        <Tr key={r.id} className={changed ? "bg-accent-tint" : undefined}>
                          <Td className="min-w-[160px]">
                            <div className="font-semibold text-ink">{CAT[r.category ?? ""] ?? "Any category"}{r.material ? ` · ${r.material}` : ""}</div>
                            <div className="text-[12.5px] text-muted">{r.finish ? `${r.finish} finish` : "Any finish"}{r.active ? "" : " · not in use"}</div>
                          </Td>
                          {(["rate_per_sq_ft", "finish_surcharge_per_sq_ft", "installation_per_opening"] as const).map((k) => (
                            <Td key={k} numeric className="min-w-[150px]">
                              <NumInput aria-label={`${CAT[r.category ?? ""] ?? "Rule"} ${r.material ?? ""} ${k.replace(/_/g, " ")}`} className="text-right"
                                aria-invalid={errors[`${r.id}.${k}`] ? true : undefined} value={d[k]} placeholder="—" onValue={(n) => setRule(r.id, k, n)} />
                              {errors[`${r.id}.${k}`] ? <span className="text-[12.5px] text-error">{errors[`${r.id}.${k}`]}</span> : null}
                            </Td>
                          ))}
                          <Td className="min-w-[180px]"><Input aria-label="Notes" value={d.notes ?? ""} onChange={(e) => setRule(r.id, "notes", e.target.value)} /></Td>
                        </Tr>
                      );
                    })}
                  </TBody>
                </Table>
              )}
            </CardBody>
          </Card>
          {dirty ? <p className="text-[13.5px] text-muted" role="status">You have unsaved changes. Press <strong className="text-ink">Save changes</strong> at the top.</p> : null}
        </form>
      )}
    </>
  );
}

const pickRule = (r: PriceRuleRow): RuleDraft => ({ rate_per_sq_ft: r.rate_per_sq_ft, finish_surcharge_per_sq_ft: r.finish_surcharge_per_sq_ft, installation_per_opening: r.installation_per_opening, notes: r.notes });
const pickRates = (s: SettingsRow): RatesDraft => ({ installation_rate_per_opening: s.installation_rate_per_opening, delivery_rate: s.delivery_rate, delivery_rate_note: s.delivery_rate_note, sales_rep_max_discount_pct: s.sales_rep_max_discount_pct });
