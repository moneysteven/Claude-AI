import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarPlus } from "lucide-react";
import { Button, Card, CardHeader, Checkbox, ChoiceGroup, Field, Input, PageHeader, Radio, Select, Textarea, useToast } from "@/components/ui";
import { isBranchId, useBranch } from "@/lib/branches";
import { normalizeJamaicanPhone } from "@/lib/format";
import { dateProblem, dayLabel, isDateKey, SLOT_LABEL, todayKey, type Slot } from "@/features/visits/dates";
import { NEEDS } from "@/features/visits/bits";
import { assignableFor, bookForCaller, errorText, staffName, updateRequest, updateVisit, useStaffList, useVisitsRange } from "@/features/visits/api";
import type { Enum } from "@/lib/database.types";

const SOURCES: Array<[Enum<"quote_source">, string]> = [["phone", "Phone call"], ["walk_in", "Walk-in"], ["whatsapp", "WhatsApp"], ["email", "Email"]];

/** Book a visit for a caller / walk-in: the website's rules (no Sundays, today or later, morning / afternoon). */
export default function VisitNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const { scope, branches, locked } = useBranch();
  const staffQ = useStaffList();
  const [f, setF] = useState({
    branchId: isBranchId(scope) ? scope : "", name: "", phone: "", date: "", slot: "morning" as Slot, needs: [] as string[],
    notes: "", source: "phone" as Enum<"quote_source">, who: "", address: ""
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const people = useMemo(() => assignableFor(staffQ.data, f.branchId || null), [staffQ.data, f.branchId]);
  const day = useVisitsRange(f.branchId || "none", isDateKey(f.date) ? f.date : "1900-01-01", isDateKey(f.date) ? f.date : "1900-01-01");
  const clash = f.who ? (day.data ?? []).filter((v) => v.slot === f.slot && v.assigned_to === f.who) : [];
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((x) => ({ ...x, [k]: v })); setErrs((e) => ({ ...e, [k]: "" })); };

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!f.branchId) e.branchId = "Choose the branch.";
    if (f.name.trim().length < 2) e.name = "Enter the customer's name.";
    if (!normalizeJamaicanPhone(f.phone)) e.phone = "Enter a phone number we can call.";
    const dp = dateProblem(f.date); if (dp) e.date = dp;
    setErrs(e);
    if (Object.values(e).some(Boolean)) return;
    setBusy(true);
    try {
      const v = await bookForCaller({
        branchId: f.branchId, name: f.name, phone: f.phone, date: f.date, slot: f.slot, needs: f.needs, notes: f.notes.trim() || null,
        source: f.source, assignedTo: f.who || null, address: f.address.trim() || null
      });
      void qc.invalidateQueries({ queryKey: ["visits"] });
      void qc.invalidateQueries({ queryKey: ["visit-requests"] });
      toast.show({
        tone: clash.length ? "warning" : "success",
        title: `Visit booked: ${dayLabel(f.date)} · ${SLOT_LABEL[f.slot]}`,
        description: `${f.name.trim()}${clash.length ? ". Conflict: that person already has a visit then." : ""}`,
        action: { label: "Undo", onClick: () => { void Promise.all([updateVisit(v.id, { status: "cancelled" }), v.request_id ? updateRequest(v.request_id, { status: "cancelled" }) : null]).then(() => qc.invalidateQueries({ queryKey: ["visits"] })).catch((er) => toast.show({ tone: "error", title: errorText(er) })); } }
      });
      navigate(`/visits/${v.id}`);
    } catch (er) {
      toast.show({ tone: "error", title: "Could not book the visit", description: errorText(er) });
    } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader eyebrow="Site visits" title="Book a site visit" description="For customers who call, message or walk in. Same rules as the website: Monday to Saturday, today or later."
        primary={<Button variant="primary" icon={CalendarPlus} loading={busy} onClick={() => void submit()}>Book the visit</Button>} />
      <form className="grid grid-cols-tiles gap-4 md:gap-6" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Card as="section" className="col-span-12 lg:col-span-7" aria-labelledby="nv-c">
          <CardHeader id="nv-c" eyebrow="Customer" title="Who and what" />
          <div className="grid gap-4 px-5 pb-5">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field label="Name" required error={errs.name}><Input value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" maxLength={80} /></Field>
              <Field label="Phone" required error={errs.phone} hint="We'll format it as 876-555-0123."><Input inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="off" /></Field>
            </div>
            <Field label="Branch" required error={errs.branchId}>
              <Select value={f.branchId} disabled={locked} onChange={(e) => { set("branchId", e.target.value); set("who", ""); }}>
                <option value="">Choose a branch</option>
                {branches.filter((b) => isBranchId(b.id)).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
            <ChoiceGroup legend="What do they need?">
              <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
                {NEEDS.map(([id, label]) => (
                  <Checkbox key={id} label={label} checked={f.needs.includes(id)}
                    onChange={(e) => set("needs", e.target.checked ? [...f.needs, id] : f.needs.filter((n) => n !== id))} />
                ))}
              </div>
            </ChoiceGroup>
            <Field label="Address" optional hint="Where to measure. Directions use it."><Input value={f.address} onChange={(e) => set("address", e.target.value)} placeholder="Street, district, parish" /></Field>
            <Field label="Notes" optional><Textarea rows={3} value={f.notes} onChange={(e) => set("notes", e.target.value)} maxLength={1000} /></Field>
            <Field label="How did they get in touch?">
              <Select value={f.source} onChange={(e) => set("source", e.target.value as Enum<"quote_source">)}>
                {SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </Field>
          </div>
        </Card>
        <Card as="section" className="col-span-12 self-start lg:col-span-5" aria-labelledby="nv-w">
          <CardHeader id="nv-w" eyebrow="Visit" title="When and who" />
          <div className="grid gap-4 px-5 pb-5">
            <Field label="Date" required error={errs.date} hint="Monday to Saturday, today or later.">
              <Input type="date" min={todayKey()} value={f.date} onChange={(e) => set("date", e.target.value)} />
            </Field>
            <ChoiceGroup legend="Time">
              <div className="flex gap-4">
                {(["morning", "afternoon"] as const).map((s) => <Radio key={s} name="nv-slot" label={SLOT_LABEL[s]} checked={f.slot === s} onChange={() => set("slot", s)} />)}
              </div>
            </ChoiceGroup>
            <Field label="Who goes" optional hint={f.branchId ? "Installers and staff at this branch." : "Choose the branch first."}>
              <Select value={f.who} disabled={!f.branchId} onChange={(e) => set("who", e.target.value)}>
                <option value="">Not assigned yet</option>
                {people.map((s) => <option key={s.id} value={s.id}>{staffName(s)}{s.role ? ` (${s.role.replace("_", " ")})` : ""}</option>)}
              </Select>
            </Field>
            {clash.length ? (
              <p role="alert" className="flex items-start gap-2 rounded-[10px] bg-warning-bg p-3 text-[14px] font-medium text-warning dark:bg-[#9A5B00]/25 dark:text-[#F0B44C]">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                Conflict: {staffName(people.find((s) => s.id === f.who))} already has {clash.length} visit{clash.length > 1 ? "s" : ""} that {SLOT_LABEL[f.slot].toLowerCase()}. You can still book it.
              </p>
            ) : null}
          </div>
        </Card>
      </form>
    </>
  );
}
