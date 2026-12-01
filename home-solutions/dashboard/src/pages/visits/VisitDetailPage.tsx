import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardList, FileText, Save, Send } from "lucide-react";
import {
  Button, ButtonLink, Card, CardHeader, EmptyState, Field, Input, PageHeader, SampleDataLabel, Select, Skeleton, StatusPill, Textarea, useToast, VISIT_STATUSES, statusLabel
} from "@/components/ui";
import { useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { formatPhone } from "@/lib/format";
import { vtName } from "@/lib/motion/viewTransition";
import { dateProblem, longDayLabel, SLOT_LABEL, type Slot } from "@/features/visits/dates";
import { AddressLine, ContactActions, NeedsChips } from "@/features/visits/bits";
import { useSendToQuote, VisitWork } from "@/features/visits/VisitWork";
import {
  assignableFor, errorText, staffName, updateVisit, useContacts, useMeasurements, useQuoteNumber, useStaffList, useVisit, visitKeys,
  type Visit, type VisitStatus
} from "@/features/visits/api";

/** One site visit: who / where / when, measurements per opening with drawings and photos, Call / WhatsApp / Directions. */
export default function VisitDetailPage() {
  const { visitId } = useParams();
  const { byId } = useBranch();
  const { role, staff } = useStaff();
  const canManage = can(role, "visit.manage");
  const visitQ = useVisit(visitId);
  const visit = visitQ.data ?? null;
  const contactsQ = useContacts(visit ? [visit.id] : []);
  const contact = visit ? contactsQ.data?.get(visit.id) : undefined;
  const staffQ = useStaffList();
  const quoteNo = useQuoteNumber(visit?.quote_id);
  const m = useMeasurements(visit?.id);
  const { send, busy } = useSendToQuote(visit);
  const [formOpen, setFormOpen] = useState(false);

  if (visitQ.isPending) {
    return (
      <div aria-busy="true" aria-label="Loading visit">
        <Skeleton className="h-4 w-40" /><Skeleton className="mt-2 h-8 w-72" /><Skeleton className="mt-2 h-4 w-96 max-w-full" />
        <div className="mt-6 grid gap-4 lg:grid-cols-12"><Skeleton className="h-80 lg:col-span-8" /><Skeleton className="h-80 lg:col-span-4" /></div>
      </div>
    );
  }
  if (!visit) {
    return (
      <Card><EmptyState icon={ClipboardList} title="This visit could not be found"
        action={<ButtonLink to="/visits">Back to Site visits</ButtonLink>}>
        It may have been removed, or it belongs to a branch you don't work at.
      </EmptyState></Card>
    );
  }

  const branch = byId(visit.branch_id);
  const who = visit.assigned_to ? staffQ.data?.find((s) => s.id === visit.assigned_to) : undefined;
  const name = contact?.name ?? "Customer";
  return (
    <>
      <PageHeader eyebrow={<span className="flex flex-wrap items-center gap-2">Site visit · {branch?.shortName ?? "Branch"} {visit.is_sample ? <SampleDataLabel /> : null}</span>}
        title={name}
        description={<span className="flex flex-wrap items-center gap-2">{longDayLabel(visit.scheduled_date)} · {SLOT_LABEL[visit.slot as Slot]} <StatusPill status={visit.status} />
          <span className="text-muted">{who ? `with ${staffName(who)}` : "not assigned yet"}</span></span>}
        actions={visit.quote_id && quoteNo.data ? <ButtonLink to={`/quotes/${visit.quote_id}`} icon={FileText}>Open quote {quoteNo.data}</ButtonLink> : undefined}
        primary={canManage ? (
          <Button variant="primary" icon={Send} loading={busy} disabled={!m.data?.length || formOpen} onClick={() => void send()}
            title={formOpen ? "Save or cancel the opening you are measuring first" : m.data?.length ? undefined : "Measure at least one opening first"}>Send measurements to quote</Button>
        ) : undefined} />

      <div className="grid grid-cols-tiles gap-4 md:gap-6">
        <div className="col-span-12 min-w-0 lg:col-span-8" style={vtName("visit", visit.id)}>
          <VisitWork visit={visit} uid={staff?.id ?? null} editable={canManage} onEditingChange={setFormOpen} />
        </div>
        <div className="col-span-12 grid content-start gap-4 lg:col-span-4">
          <Card as="section" aria-labelledby="vd-contact">
            <CardHeader id="vd-contact" eyebrow="Customer" title={name} />
            <div className="grid gap-3 px-5 pb-5">
              {contact?.phone ? <p className="text-[15px] font-semibold text-ink tnum">{formatPhone(contact.phone)}</p> : <p className="text-muted">No phone number on this visit.</p>}
              <AddressLine address={contact?.address} />
              <NeedsChips needs={contact?.needs} />
              {contact?.request_notes ? <p className="text-[14px] text-body">“{contact.request_notes}”</p> : null}
              <ContactActions name={name} phone={contact?.phone} address={contact?.address} lat={contact?.lat} lng={contact?.lng} />
            </div>
          </Card>
          <ScheduleCard visit={visit} canManage={canManage} />
        </div>
      </div>
    </>
  );
}

function ScheduleCard({ visit, canManage }: { visit: Visit; canManage: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const staffQ = useStaffList();
  const people = useMemo(() => assignableFor(staffQ.data, visit.branch_id), [staffQ.data, visit.branch_id]);
  const [f, setF] = useState(() => toForm(visit));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setF(toForm(visit)); }, [visit]);
  const dirty = JSON.stringify(f) !== JSON.stringify(toForm(visit));

  const save = async () => {
    if (f.scheduled_date !== visit.scheduled_date) { const p = dateProblem(f.scheduled_date); if (p) { setErr(p); return; } }
    setErr(null); setBusy(true);
    const before = toForm(visit);
    const patch = (x: typeof f) => ({
      scheduled_date: x.scheduled_date, slot: x.slot, assigned_to: x.assigned_to || null, status: x.status,
      address: x.address.trim() || null, notes: x.notes.trim() || null,
      completed_at: x.status === "done" ? visit.completed_at ?? new Date().toISOString() : x.status === visit.status ? visit.completed_at : null
    });
    try {
      await updateVisit(visit.id, patch(f));
      void qc.invalidateQueries({ queryKey: ["visits"] });
      void qc.invalidateQueries({ queryKey: visitKeys.detail(visit.id) });
      toast.show({
        title: "Visit updated", description: `${longDayLabel(f.scheduled_date)} · ${SLOT_LABEL[f.slot]} · ${statusLabel(f.status)}`,
        action: { label: "Undo", onClick: () => { void updateVisit(visit.id, patch(before)).then(() => qc.invalidateQueries({ queryKey: ["visits"] })).catch((e) => toast.show({ tone: "error", title: errorText(e) })); } }
      });
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };

  return (
    <Card as="section" aria-labelledby="vd-sched">
      <CardHeader id="vd-sched" eyebrow="When and who" title="Schedule" />
      <form className="grid gap-3 px-5 pb-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="Date" error={err ?? undefined} hint="Monday to Saturday.">
          <Input type="date" value={f.scheduled_date} disabled={!canManage} onChange={(e) => setF({ ...f, scheduled_date: e.target.value })} />
        </Field>
        <Field label="Time">
          <Select value={f.slot} disabled={!canManage} onChange={(e) => setF({ ...f, slot: e.target.value as Slot })}>
            <option value="morning">Morning</option><option value="afternoon">Afternoon</option>
          </Select>
        </Field>
        <Field label="Who goes">
          <Select value={f.assigned_to} disabled={!canManage} onChange={(e) => setF({ ...f, assigned_to: e.target.value })}>
            <option value="">Not assigned yet</option>
            {people.map((s) => <option key={s.id} value={s.id}>{staffName(s)}{s.role ? ` (${s.role.replace("_", " ")})` : ""}</option>)}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={f.status} disabled={!canManage} onChange={(e) => setF({ ...f, status: e.target.value as VisitStatus })}>
            {VISIT_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </Select>
        </Field>
        <Field label="Address" optional>
          <Input value={f.address} disabled={!canManage} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="Street, district, parish" />
        </Field>
        <Field label="Notes" optional>
          <Textarea rows={3} value={f.notes} disabled={!canManage} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        </Field>
        {canManage ? <div className="flex justify-end"><Button type="submit" icon={Save} loading={busy} disabled={!dirty}>Save changes</Button></div> : null}
      </form>
    </Card>
  );
}

const toForm = (v: Visit) => ({
  scheduled_date: v.scheduled_date, slot: v.slot as Slot, assigned_to: v.assigned_to ?? "", status: v.status as VisitStatus,
  address: v.address ?? "", notes: v.notes ?? ""
});
