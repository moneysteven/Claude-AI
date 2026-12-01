// Settings sections that edit columns of the single settings row.
// Unknowns stay NULL and show [Owner to fill in: …]; nothing is invented or pre-filled.
import { ExternalLink } from "lucide-react";
import { BUSINESS } from "@website/config";
import { Card, CardBody, CardHeader, ChoiceGroup, Field, Input, OwnerFill, Radio, Textarea } from "@/components/ui";
import { formatPhone, normalizeJamaicanPhone, whatsappHref } from "@/lib/format";
import { hoursError, parseHours, type Hours } from "../api";
import { HoursEditor, hoursSummary } from "../HoursEditor";
import { nullIfBlank, NumInput, SettingsForm } from "../SettingsForm";

const s = (v: string | null | undefined) => v ?? "";
const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const urlOk = (v: string) => { try { const u = new URL(v); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; } };

/** Yes / No / not decided yet (NULL ⇒ [Owner to fill in]). */
function TriState({ legend, value, onChange, yes, no, unknown }: { legend: string; value: boolean | null; onChange: (v: boolean | null) => void; yes: string; no: string; unknown: string }) {
  const name = legend.replace(/\W+/g, "-").toLowerCase();
  return (
    <ChoiceGroup legend={legend}>
      <Radio name={name} label={yes} checked={value === true} onChange={() => onChange(true)} />
      <Radio name={name} label={no} checked={value === false} onChange={() => onChange(false)} />
      <Radio name={name} label={unknown} checked={value === null} onChange={() => onChange(null)} />
    </ChoiceGroup>
  );
}

/* ---------------------------------------------------------------- business details */

const BUSINESS_KEYS = ["business_name", "legal_name", "tagline", "strapline", "email", "founded_year", "mission", "vision", "instagram_url", "facebook_url", "findyello_url", "hours"] as const;

export function BusinessSection() {
  return (
    <SettingsForm keys={BUSINESS_KEYS}
      normalise={(d) => {
        const errors: Record<string, string> = {};
        const v = { ...d, business_name: s(d.business_name).trim(), legal_name: nullIfBlank(d.legal_name), tagline: nullIfBlank(d.tagline), strapline: nullIfBlank(d.strapline),
          email: nullIfBlank(d.email), mission: nullIfBlank(d.mission), vision: nullIfBlank(d.vision),
          instagram_url: nullIfBlank(d.instagram_url), facebook_url: nullIfBlank(d.facebook_url), findyello_url: nullIfBlank(d.findyello_url) };
        if (!v.business_name) errors.business_name = "Enter the business name.";
        if (v.email && !emailOk(v.email)) errors.email = "Check the email address.";
        for (const k of ["instagram_url", "facebook_url", "findyello_url"] as const) if (v[k] && !urlOk(v[k]!)) errors[k] = "Enter a full link starting with https://";
        if (v.founded_year !== null && (!Number.isInteger(v.founded_year) || v.founded_year < 1900 || v.founded_year > 2100)) errors.founded_year = "Enter a year like 2004.";
        const h = parseHours(v.hours);
        if (!h) errors.hours = "Set the opening hours."; else { const e = hoursError(h); if (e) errors.hours = e; }
        return { value: v, errors };
      }}>
      {(d, set, err) => {
        const hours = parseHours(d.hours) ?? (parseHours(BUSINESS.hours) as Hours);
        return (
          <>
            <Card as="section" aria-labelledby="biz-h">
              <CardHeader id="biz-h" title="Business" eyebrow="Shown on the website, quotes and receipts" />
              <CardBody className="grid gap-4 md:grid-cols-2">
                <Field label="Business name" required error={err.business_name}><Input value={s(d.business_name)} onChange={(e) => set("business_name", e.target.value)} /></Field>
                <Field label="Legal name" optional error={err.legal_name}><Input value={s(d.legal_name)} onChange={(e) => set("legal_name", e.target.value)} /></Field>
                <Field label="Tagline" optional><Input value={s(d.tagline)} onChange={(e) => set("tagline", e.target.value)} /></Field>
                <Field label="Strapline" optional><Input value={s(d.strapline)} onChange={(e) => set("strapline", e.target.value)} /></Field>
                <Field label="Email" optional error={err.email}><Input type="email" inputMode="email" value={s(d.email)} onChange={(e) => set("email", e.target.value)} /></Field>
                <Field label="Founded (year)" optional error={err.founded_year}>
                  <NumInput inputMode="numeric" className="max-w-[160px]" value={d.founded_year} onValue={(n) => set("founded_year", n)} />
                </Field>
                <Field label="Mission" optional className="md:col-span-2"><Textarea rows={2} value={s(d.mission)} onChange={(e) => set("mission", e.target.value)} /></Field>
                <Field label="Vision" optional className="md:col-span-2"><Textarea rows={2} value={s(d.vision)} onChange={(e) => set("vision", e.target.value)} /></Field>
              </CardBody>
            </Card>
            <Card as="section" aria-labelledby="links-h">
              <CardHeader id="links-h" title="Links" eyebrow="Social and listings" />
              <CardBody className="grid gap-4 md:grid-cols-3">
                <Field label="Instagram" optional error={err.instagram_url}><Input type="url" value={s(d.instagram_url)} onChange={(e) => set("instagram_url", e.target.value)} /></Field>
                <Field label="Facebook" optional error={err.facebook_url}><Input type="url" value={s(d.facebook_url)} onChange={(e) => set("facebook_url", e.target.value)} /></Field>
                <Field label="FindYello" optional error={err.findyello_url}><Input type="url" value={s(d.findyello_url)} onChange={(e) => set("findyello_url", e.target.value)} /></Field>
              </CardBody>
            </Card>
            <Card as="section" aria-labelledby="hrs-h">
              <CardHeader id="hrs-h" title="Business hours" eyebrow="Every branch uses these unless it has its own" />
              <CardBody className="grid gap-3">
                <p className="flex flex-wrap items-center gap-2 text-[14px] text-muted">
                  The website shows these hours and its OPEN NOW / Closed badges from them (Jamaica time). Sources disagree on Saturday, so please confirm.
                  <OwnerFill>confirm opening hours</OwnerFill>
                </p>
                <HoursEditor value={hours} onChange={(h) => set("hours", h)} error={err.hours} legend="Business hours" />
                <p className="text-[13.5px] text-muted">Now: {hoursSummary(hours)}</p>
              </CardBody>
            </Card>
          </>
        );
      }}
    </SettingsForm>
  );
}

/* ---------------------------------------------------------------- GCT */

export function GctSection() {
  return (
    <SettingsForm keys={["gct_registered", "gct_number", "gct_rate"] as const}
      normalise={(d) => {
        const errors: Record<string, string> = {};
        const v = { ...d, gct_number: nullIfBlank(d.gct_number) };
        if (v.gct_rate !== null && (!Number.isFinite(v.gct_rate) || v.gct_rate < 0 || v.gct_rate > 100)) errors.gct_rate = "Enter a rate between 0 and 100, e.g. 15.";
        if (v.gct_registered === true && v.gct_rate === null) errors.gct_rate = "Enter the GCT rate, or choose “Not decided yet”.";
        return { value: v, errors };
      }}>
      {(d, set, err) => (
        <Card as="section" aria-labelledby="gct-h">
          <CardHeader id="gct-h" title="General Consumption Tax" eyebrow="Added to quotes when you choose" />
          <CardBody className="grid gap-5">
            {d.gct_registered === null || d.gct_rate === null ? <p className="flex flex-wrap gap-2"><OwnerFill>GCT registered / rate</OwnerFill></p> : null}
            <TriState legend="Is the business registered for GCT?" value={d.gct_registered} onChange={(v) => set("gct_registered", v)}
              yes="Yes, registered" no="No, not registered" unknown="Not decided yet (quotes show GCT as [Owner to fill in])" />
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="GCT registration number" optional><Input value={s(d.gct_number)} onChange={(e) => set("gct_number", e.target.value)} disabled={d.gct_registered === false} /></Field>
              <Field label="GCT rate (%)" optional error={err.gct_rate} hint="Leave empty until confirmed. Sales reps can only use this rate on quotes.">
                <NumInput className="max-w-[160px]" value={d.gct_rate} placeholder="[Owner to fill in]" disabled={d.gct_registered === false}
                  onValue={(n) => set("gct_rate", n)} />
              </Field>
            </div>
          </CardBody>
        </Card>
      )}
    </SettingsForm>
  );
}

/* ---------------------------------------------------------------- quote terms & validity */

export function QuoteTermsSection() {
  return (
    <SettingsForm keys={["quote_validity_days", "quote_terms"] as const}
      normalise={(d) => {
        const errors: Record<string, string> = {};
        const v = { ...d, quote_terms: nullIfBlank(d.quote_terms) };
        if (v.quote_validity_days !== null && (!Number.isInteger(v.quote_validity_days) || v.quote_validity_days < 1 || v.quote_validity_days > 365)) errors.quote_validity_days = "Enter a whole number of days between 1 and 365.";
        return { value: v, errors };
      }}>
      {(d, set, err) => (
        <Card as="section" aria-labelledby="qt-h">
          <CardHeader id="qt-h" title="Printed on every quote" eyebrow="Quote PDF" />
          <CardBody className="grid gap-4">
            <Field label="Quotes stay valid for (days)" optional error={err.quote_validity_days}
              hint="When a quote is sent, its valid-until date is filled in from this. Quotes past that date move to Expired each night.">
              <NumInput inputMode="numeric" className="max-w-[200px]" value={d.quote_validity_days} placeholder="[Owner to fill in]"
                onValue={(n) => set("quote_validity_days", n)} />
            </Field>
            {d.quote_validity_days === null ? <p><OwnerFill>quote validity (days)</OwnerFill></p> : null}
            <Field label="Quote terms" optional hint="Payment terms, deposit, lead times, warranty… exactly as you want them printed.">
              <Textarea rows={8} value={s(d.quote_terms)} onChange={(e) => set("quote_terms", e.target.value)} placeholder="[Owner to fill in: quote terms]" />
            </Field>
            {!d.quote_terms ? <p><OwnerFill>quote terms</OwnerFill></p> : null}
          </CardBody>
        </Card>
      )}
    </SettingsForm>
  );
}

/* ---------------------------------------------------------------- receipt footer */

export function ReceiptSection() {
  return (
    <SettingsForm keys={["receipt_footer"] as const} normalise={(d) => ({ value: { receipt_footer: nullIfBlank(d.receipt_footer) }, errors: {} })}>
      {(d, set) => (
        <Card as="section" aria-labelledby="rf-h">
          <CardHeader id="rf-h" title="Receipt footer" eyebrow="80mm counter receipts and WhatsApp receipts" />
          <CardBody className="grid gap-4 md:grid-cols-[minmax(0,1fr)_300px]">
            <Field label="Footer text" optional hint="Returns policy, thank-you note… Keep it short: receipts are 80mm wide.">
              <Textarea rows={5} maxLength={400} value={s(d.receipt_footer)} onChange={(e) => set("receipt_footer", e.target.value)} placeholder="[Owner to fill in: receipt footer]" />
            </Field>
            <div aria-label="Receipt preview" className="self-start rounded-[8px] border border-dashed border-line-strong bg-surface-2 p-4 font-mono text-[12.5px] leading-5 text-ink">
              <div className="text-center font-bold">{BUSINESS.legalName}</div>
              <div className="my-2 border-t border-dashed border-line-strong" />
              <div className="text-center text-muted">… items and totals …</div>
              <div className="my-2 border-t border-dashed border-line-strong" />
              <div className="whitespace-pre-wrap text-center">{d.receipt_footer || "[Owner to fill in: receipt footer]"}</div>
            </div>
          </CardBody>
        </Card>
      )}
    </SettingsForm>
  );
}

/* ---------------------------------------------------------------- WhatsApp */

export function WhatsAppSection() {
  return (
    <SettingsForm keys={["whatsapp"] as const}
      normalise={(d) => {
        const raw = nullIfBlank(d.whatsapp);
        if (!raw) return { value: { whatsapp: null }, errors: {} };
        const n = normalizeJamaicanPhone(raw);
        return n ? { value: { whatsapp: `+1${n}` }, errors: {} } : { value: { whatsapp: raw }, errors: { whatsapp: "Enter a Jamaican number, e.g. 876-555-0123." } };
      }}>
      {(d, set, err) => {
        const href = d.whatsapp ? whatsappHref(d.whatsapp, "Hello Home Solutions") : null;
        return (
          <Card as="section" aria-labelledby="wa-h">
            <CardHeader id="wa-h" title="Business WhatsApp" eyebrow="Website buttons and quote sending" />
            <CardBody className="grid gap-4">
              {!d.whatsapp ? <p className="flex flex-wrap items-center gap-2 text-[14px] text-muted">The website hides its WhatsApp buttons until this is set. <OwnerFill>WhatsApp number</OwnerFill></p> : null}
              <Field label="WhatsApp number" optional error={err.whatsapp} hint="Saved as +1 876… so wa.me links work. Staff always press send themselves; nothing is sent automatically.">
                <Input inputMode="tel" autoComplete="off" className="max-w-[260px]" value={s(d.whatsapp)} placeholder="[Owner to fill in]" onChange={(e) => set("whatsapp", e.target.value)} />
              </Field>
              {href ? (
                <p className="text-[14px]">
                  Test it: <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-sky-ink dark:text-sky-hover">
                    Open a chat with {formatPhone(d.whatsapp)} <ExternalLink className="size-4" aria-hidden /></a>
                </p>
              ) : null}
            </CardBody>
          </Card>
        );
      }}
    </SettingsForm>
  );
}

/* ---------------------------------------------------------------- reviews permission */

export function ReviewsSection() {
  return (
    <SettingsForm keys={["reviews_permission"] as const}>
      {(d, set) => (
        <Card as="section" aria-labelledby="rv-h">
          <CardHeader id="rv-h" title="Customer reviews on the website" eyebrow="Website" />
          <CardBody className="grid gap-4">
            {d.reviews_permission === null ? <p><OwnerFill>review permission</OwnerFill></p> : null}
            <TriState legend="May the website show customer reviews?" value={d.reviews_permission} onChange={(v) => set("reviews_permission", v)}
              yes="Yes, show reviews" no="No, keep reviews hidden" unknown="Not decided yet (reviews stay hidden)" />
            <p className="text-[13.5px] text-muted">Reviews stay hidden on the website unless this is “Yes”.</p>
          </CardBody>
        </Card>
      )}
    </SettingsForm>
  );
}
