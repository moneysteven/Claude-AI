// Branches: hours (own or the business hours), phones, fax, email, address and map pin with its
// "approximate" flag. The website reads these through public_branches(): after a reload its branch
// cards and OPEN NOW / Closed badges use the new values (no code change). A branch with its own hours
// lists them on its card ("Hours at this branch") and under the footer/FAQ hours tables ("Branches
// with different hours"); those tables themselves show the business hours.
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, MapPin, Save } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, Checkbox, EmptyState, Field, Input, OwnerFill, Select, Skeleton, Textarea, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatPhone, normalizeJamaicanPhone } from "@/lib/format";
import type { Update } from "@/lib/database.types";
import { errText, hoursError, invalidateSettings, parseHours, updateBranch, useBranchRows, useSettingsRow, type BranchRow, type Hours } from "../api";
import { HoursEditor, hoursSummary } from "../HoursEditor";
import { nullIfBlank, NumInput, SectionHeader } from "../SettingsForm";

interface Draft {
  name: string; address: string; parish: string; phones: string; fax: string; email: string;
  lat: number | null; lng: number | null; location_approximate: boolean; ownHours: boolean; hours: Hours;
}
const PARISHES = ["Hanover", "Westmoreland", "St. James", "Trelawny", "St. Ann", "St. Mary", "Portland", "St. Thomas", "Kingston", "St. Andrew", "St. Catherine", "Clarendon", "Manchester", "St. Elizabeth"];

function toDraft(b: BranchRow, business: Hours): Draft {
  const own = parseHours(b.hours);
  return {
    name: b.name, address: b.address, parish: b.parish ?? "", phones: (b.phones ?? []).map((p) => formatPhone(p)).join("\n"), fax: b.fax ?? "", email: b.email ?? "",
    lat: b.lat === null ? null : Number(b.lat), lng: b.lng === null ? null : Number(b.lng), location_approximate: b.location_approximate,
    ownHours: Boolean(own), hours: own ?? business
  };
}

function toPatch(d: Draft): { patch: Update<"branches">; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const phones: string[] = [];
  for (const line of d.phones.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean)) {
    const n = normalizeJamaicanPhone(line);
    if (!n) { errors.phones = `“${line}” is not a Jamaican phone number (e.g. 876-957-9360).`; break; }
    phones.push(`+1${n}`);
  }
  if (!d.name.trim()) errors.name = "Enter the branch name.";
  if (!d.address.trim()) errors.address = "Enter the address customers see.";
  if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) errors.email = "Check the email address.";
  if (d.lat !== null && (!Number.isFinite(d.lat) || d.lat < 17.6 || d.lat > 18.6)) errors.lat = "Jamaica's latitude is between 17.6 and 18.6.";
  if (d.lng !== null && (!Number.isFinite(d.lng) || d.lng < -78.5 || d.lng > -76.1)) errors.lng = "Jamaica's longitude is between -78.5 and -76.1.";
  if ((d.lat === null) !== (d.lng === null)) errors.lat = "Enter both latitude and longitude, or neither.";
  if (d.ownHours) { const e = hoursError(d.hours); if (e) errors.hours = e; }
  return {
    errors,
    patch: {
      name: d.name.trim(), address: d.address.trim(), parish: nullIfBlank(d.parish), phones, fax: nullIfBlank(d.fax), email: nullIfBlank(d.email),
      lat: d.lat, lng: d.lng, location_approximate: d.location_approximate, hours: d.ownHours ? d.hours : null
    }
  };
}

const rowPatch = (b: BranchRow): Update<"branches"> => ({ name: b.name, address: b.address, parish: b.parish, phones: b.phones, fax: b.fax, email: b.email, lat: b.lat, lng: b.lng, location_approximate: b.location_approximate, hours: b.hours });
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function BranchesSection() {
  const q = useBranchRows();
  const settings = useSettingsRow();
  const qc = useQueryClient();
  const toast = useToast();
  const business = useMemo(() => parseHours(settings.data?.hours) ?? parseHours({ mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null })!, [settings.data]);
  const [selected, setSelected] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (q.data?.length && !selected) setSelected(q.data[0]!.id); }, [q.data, selected]);
  const rows = q.data ?? [];
  const branch = rows.find((b) => b.id === selected);
  const draft = branch ? drafts[branch.id] ?? toDraft(branch, business) : null;
  const isDirty = (b: BranchRow) => { const d = drafts[b.id]; if (!d) return false; const p = toPatch(d).patch; return Object.entries(p).some(([k, v]) => !same(v, (b as Record<string, unknown>)[k])); };
  const dirtyRows = rows.filter(isDirty);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { if (!branch || !draft) return; setDrafts((m) => ({ ...m, [branch.id]: { ...draft, [k]: v } })); setErrors((e) => ({ ...e, [k]: "" })); };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!dirtyRows.length) { toast.show({ title: "Nothing to save", tone: "info", description: "You haven't changed anything yet." }); return; }
    for (const b of dirtyRows) {
      const { errors: errs } = toPatch(drafts[b.id]!);
      if (Object.values(errs).some(Boolean)) { setSelected(b.id); setErrors(errs); toast.show({ title: `Check ${b.name}`, description: Object.values(errs).find(Boolean), tone: "error" }); return; }
    }
    setSaving(true);
    const undo = dirtyRows.map((b) => [b.id, rowPatch(b)] as const);
    try {
      for (const b of dirtyRows) await updateBranch(b.id, toPatch(drafts[b.id]!).patch);
      await q.refetch();
      setDrafts({}); setErrors({});
      invalidateSettings(qc);
      toast.show({
        title: dirtyRows.length === 1 ? `${dirtyRows[0]!.name} saved` : `${dirtyRows.length} branches saved`,
        description: "The website shows the new details and hours after a reload.",
        action: { label: "Undo", onClick: async () => {
          try { for (const [id, p] of undo) await updateBranch(id, p); await q.refetch(); setDrafts({}); invalidateSettings(qc); toast.show({ title: "Change undone", tone: "info" }); }
          catch (err) { toast.show({ title: "Could not undo", description: errText(err), tone: "error" }); }
        } }
      });
    } catch (err) {
      toast.show({ title: "Not saved", description: errText(err), tone: "error" });
    } finally { setSaving(false); }
  }

  const approxCount = rows.filter((b) => b.location_approximate).length;

  return (
    <>
      <SectionHeader primary={<Button type="submit" form="settings-form" variant="primary" icon={Save} loading={saving} disabled={!q.data}>
        {dirtyRows.length > 1 ? `Save ${dirtyRows.length} branches` : dirtyRows.length ? "Save changes" : "Saved"}</Button>} />
      {q.isError ? (
        <Card><CardBody className="pt-5"><EmptyState compact title="Branches could not load" action={<Button onClick={() => q.refetch()}>Try again</Button>}>{errText(q.error)}</EmptyState></CardBody></Card>
      ) : !q.data || !draft || !branch ? (
        <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]"><Skeleton className="h-[420px]" /><Skeleton className="h-[420px]" /></div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
          <nav aria-label="Branches" className="card hidden self-start p-2 lg:block">
            <ul className="grid gap-0.5">
              {rows.map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => { setSelected(b.id); setErrors({}); }} aria-current={b.id === selected ? "true" : undefined}
                    className={cn("flex min-h-touch w-full items-center justify-between gap-2 rounded-[10px] px-3 text-left text-[14.5px] font-semibold transition-colors",
                      b.id === selected ? "bg-accent-tint text-ink" : "text-body hover:bg-surface-2")}>
                    <span className="truncate">{b.name}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {isDirty(b) ? <Badge tone="info">Edited</Badge> : null}
                      {b.location_approximate ? <span title="Approximate map pin" className="size-2.5 rounded-full border border-dashed border-warning" /> : <MapPin className="size-4 text-success" aria-label="Exact map pin" />}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {approxCount ? <p className="px-3 pb-2 pt-3 text-[12.5px] text-muted">{approxCount} of {rows.length} pins are approximate (town level).</p> : null}
          </nav>

          <form id="settings-form" onSubmit={onSubmit} noValidate className="grid min-w-0 gap-4">
            <div className="lg:hidden">
              <Field label="Branch"><Select value={selected ?? ""} onChange={(e) => { setSelected(e.target.value); setErrors({}); }}>
                {rows.map((b) => <option key={b.id} value={b.id}>{b.name}{isDirty(b) ? " (edited)" : ""}</option>)}
              </Select></Field>
            </div>
            <Card as="section" aria-labelledby="bd-h">
              <CardHeader id="bd-h" title={branch.name} eyebrow="Branch details" />
              <CardBody className="grid gap-4 md:grid-cols-2">
                <Field label="Name" required error={errors.name}><Input value={draft.name} onChange={(e) => set("name", e.target.value)} /></Field>
                <Field label="Parish" optional>
                  <Select value={draft.parish} onChange={(e) => set("parish", e.target.value)}>
                    <option value="">Not set</option>
                    {PARISHES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </Select>
                </Field>
                <Field label="Address" required error={errors.address} className="md:col-span-2"><Input value={draft.address} onChange={(e) => set("address", e.target.value)} /></Field>
                <Field label="Phone numbers" optional error={errors.phones} hint="One per line, in the order the website lists them.">
                  <Textarea rows={3} inputMode="tel" value={draft.phones} onChange={(e) => set("phones", e.target.value)} />
                </Field>
                <div className="grid content-start gap-4">
                  <Field label="Fax" optional><Input value={draft.fax} onChange={(e) => set("fax", e.target.value)} /></Field>
                  <Field label="Branch email" optional error={errors.email}><Input type="email" value={draft.email} onChange={(e) => set("email", e.target.value)} /></Field>
                </div>
              </CardBody>
            </Card>

            <Card as="section" aria-labelledby="bh-h">
              <CardHeader id="bh-h" title="Opening hours" eyebrow="Website hours and OPEN NOW badge" />
              <CardBody className="grid gap-3">
                <Checkbox label="This branch has its own hours" hint={`Otherwise it uses the business hours: ${hoursSummary(business)}`}
                  checked={draft.ownHours} onChange={(e) => set("ownHours", e.target.checked)} />
                {draft.ownHours ? <HoursEditor value={draft.hours} onChange={(h) => set("hours", h)} error={errors.hours} legend={`${branch.name} hours`} /> : null}
                <p className="text-[13.5px] text-muted">Website shows: {hoursSummary(draft.ownHours ? draft.hours : business)} (Jamaica time).</p>
              </CardBody>
            </Card>

            <Card as="section" aria-labelledby="bp-h">
              <CardHeader id="bp-h" title="Map pin" eyebrow="Directions and the Today map" />
              <CardBody className="grid gap-4 md:grid-cols-2">
                <Field label="Latitude" optional error={errors.lat}><NumInput value={draft.lat} onValue={(n) => set("lat", n)} /></Field>
                <Field label="Longitude" optional error={errors.lng}><NumInput value={draft.lng} onValue={(n) => set("lng", n)} /></Field>
                <div className="md:col-span-2">
                  <Checkbox label="This pin is approximate (town level)" hint="Approximate pins show with a dashed ring. Untick once you've put in the exact spot, e.g. copied from Google Maps (right-click the shop → the numbers at the top)."
                    checked={draft.location_approximate} onChange={(e) => set("location_approximate", e.target.checked)} />
                  {draft.location_approximate ? <OwnerFill>{`exact map pin for ${branch.name}`}</OwnerFill> : null}
                </div>
                {draft.lat !== null && draft.lng !== null && Number.isFinite(draft.lat) && Number.isFinite(draft.lng) ? (
                  <a className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-sky-ink dark:text-sky-hover md:col-span-2" target="_blank" rel="noopener noreferrer"
                    href={`https://www.openstreetmap.org/?mlat=${draft.lat}&mlon=${draft.lng}#map=17/${draft.lat}/${draft.lng}`}>
                    <MapPin className="size-4" aria-hidden /> Check this pin on the map <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                ) : null}
              </CardBody>
            </Card>
            {dirtyRows.length ? <p className="text-[13.5px] text-muted" role="status">Unsaved changes in {dirtyRows.map((b) => b.name).join(", ")}. Press <strong className="text-ink">Save</strong> at the top.</p> : null}
          </form>
        </div>
      )}
    </>
  );
}
