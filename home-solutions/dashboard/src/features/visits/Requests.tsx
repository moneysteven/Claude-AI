import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarCheck, Inbox, PhoneCall, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Badge, Button, Card, CardHeader, Drawer, EmptyState, Field, Input, ListSkeleton, Radio, ChoiceGroup, RelativeTime, SampleDataLabel, Select, StatusPill, Textarea, useToast } from "@/components/ui";
import { ALL_BRANCHES, type Branch, type BranchScope } from "@/lib/branches";
import { formatPhone } from "@/lib/format";
import { feedItem, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { dateProblem, dayLabel, isDateKey, SLOT_LABEL, todayKey, type Slot } from "./dates";
import { ContactActions, NeedsChips } from "./bits";
import { assignableFor, errorText, scheduleRequest, staffName, updateRequest, updateVisit, useVisitsRange, type StaffLite, type VisitRequest } from "./api";

const SOURCE_LABEL: Record<string, string> = { website: "Website", phone: "Phone", walk_in: "Walk-in", whatsapp: "WhatsApp", email: "Email" };

/** Incoming "Book a free site visit" requests to confirm and schedule (website bookings land in their own branch). */
export function RequestsPanel({ requests, loading, scope, byBranch, canManage, onSchedule, className }: {
  requests: VisitRequest[] | undefined; loading: boolean; scope: BranchScope; byBranch: (id: string) => Branch | undefined;
  canManage: boolean; onSchedule: (r: VisitRequest, pre?: { date?: string; slot?: Slot; assignee?: string | null }) => void; className?: string;
}) {
  const reduced = useReducedMotion();
  const toast = useToast();
  const qc = useQueryClient();
  const refresh = () => void qc.invalidateQueries({ queryKey: ["visit-requests"] });
  const [all, setAll] = useState(false);
  const LIMIT = 3;
  const shown = all ? requests ?? [] : (requests ?? []).slice(0, LIMIT);

  const setStatus = async (r: VisitRequest, status: "contacted" | "cancelled") => {
    const prev = r.status;
    try {
      await updateRequest(r.id, { status });
      refresh();
      toast.show({
        title: status === "contacted" ? `${r.name} marked contacted` : `Request from ${r.name} cancelled`,
        action: { label: "Undo", onClick: () => { void updateRequest(r.id, { status: prev }).then(refresh).catch((e) => toast.show({ tone: "error", title: errorText(e) })); } }
      });
    } catch (e) { toast.show({ tone: "error", title: "Could not update the request", description: errorText(e) }); }
  };

  return (
    <Card as="section" className={cn("flex flex-col", className)} aria-labelledby="vr-h">
      <CardHeader id="vr-h" eyebrow="To confirm" title={<span className="flex items-center gap-2">Visit requests <Badge tone={requests?.length ? "info" : "neutral"}>{requests?.length ?? 0}</Badge></span>}
        actions={(requests?.length ?? 0) > LIMIT ? <Button size="sm" variant="ghost" aria-expanded={all} onClick={() => setAll((x) => !x)}>{all ? "Show fewer" : `Show all ${requests!.length}`}</Button> : undefined} />
      <div className="px-3 pb-3">
        {loading ? <div className="p-2"><ListSkeleton rows={3} /></div> : !requests?.length ? (
          <EmptyState compact icon={Inbox} title="No requests waiting">
            New bookings from the website's “Book a free site visit” form appear here for their branch. Call the customer, then press Schedule.
          </EmptyState>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence initial={false}>
              {shown.map((r) => {
                const b = byBranch(r.branch_id);
                return (
                  <motion.li key={r.id} layout={!reduced} variants={feedItem(reduced)} initial="hidden" animate="show" exit={{ opacity: 0 }}
                    className="flex flex-col rounded-[10px] border border-line bg-surface p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">{r.name}</p>
                        <p className="text-[13.5px] text-muted tnum">{formatPhone(r.phone)}{scope === ALL_BRANCHES && b ? ` · ${b.shortName}` : ""}</p>
                      </div>
                      <StatusPill status={r.status} />
                    </div>
                    <p className="mt-1.5 text-[14px] text-body">
                      Wants <strong className="font-semibold text-ink">{dayLabel(r.preferred_date)} · {SLOT_LABEL[r.slot as Slot]}</strong>
                    </p>
                    <NeedsChips needs={r.needs} className="mt-1.5" />
                    {r.notes ? <p className="mt-1.5 line-clamp-3 text-[13.5px] text-body">“{r.notes}”</p> : null}
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
                      <span>{SOURCE_LABEL[r.source] ?? r.source} · <RelativeTime value={r.created_at} /></span>
                      {r.bulk_flagged ? <Badge tone="warning"><AlertTriangle className="size-3.5" aria-hidden />Check before calling</Badge> : null}
                      {r.is_sample ? <SampleDataLabel /> : null}
                    </p>
                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-2.5">
                      {canManage ? <Button size="sm" icon={CalendarCheck} onClick={() => onSchedule(r)}>Schedule</Button> : null}
                      <ContactActions name={r.name} phone={r.phone} size="sm" labels={false} className="gap-1.5" />
                      {canManage ? (
                        <span className="ml-auto flex gap-1">
                          {r.status === "new" ? <Button size="sm" variant="ghost" icon={PhoneCall} onClick={() => void setStatus(r, "contacted")}>Contacted</Button> : null}
                          <Button size="sm" variant="ghost" icon={X} onClick={() => void setStatus(r, "cancelled")} aria-label={`Cancel the request from ${r.name}`}>Cancel</Button>
                        </span>
                      ) : null}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </Card>
  );
}

/** Schedule a request: date (today or later, never Sunday), morning / afternoon, who goes, address. */
export function ScheduleDrawer({ request, preset, onClose, staff, byBranch }: {
  request: VisitRequest | null; preset?: { date?: string; slot?: Slot; assignee?: string | null };
  onClose: () => void; staff: StaffLite[] | undefined; byBranch: (id: string) => Branch | undefined;
}) {
  const toast = useToast();
  const qc = useQueryClient();
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState<Slot>("morning");
  const [who, setWho] = useState<string>("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!request) return;
    const pre = preset?.date ?? request.preferred_date;
    setDate(pre && pre >= todayKey() ? pre : todayKey());
    setSlot((preset?.slot ?? request.slot) as Slot);
    setWho(preset?.assignee ?? "");
    setAddress("");
    setNotes(request.notes ?? "");
    setErr(null);
  }, [request, preset]);

  const people = useMemo(() => assignableFor(staff, request?.branch_id), [staff, request?.branch_id]);
  const dayVisits = useVisitsRange(request?.branch_id ?? "none", isDateKey(date) ? date : "1900-01-01", isDateKey(date) ? date : "1900-01-01");
  const sameSlot = (dayVisits.data ?? []).filter((v) => v.slot === slot);
  const clash = who ? sameSlot.filter((v) => v.assigned_to === who) : [];

  const save = async () => {
    if (!request) return;
    const p = dateProblem(date);
    if (p) { setErr(p); return; }
    setBusy(true);
    try {
      const v = await scheduleRequest({ requestId: request.id, date, slot, assignedTo: who || null, address: address.trim() || null, notes: notes.trim() || null });
      void qc.invalidateQueries({ queryKey: ["visits"] });
      void qc.invalidateQueries({ queryKey: ["visit-requests"] });
      const person = people.find((s) => s.id === who);
      toast.show({
        title: `Visit booked: ${dayLabel(date)} · ${SLOT_LABEL[slot]}`,
        description: `${request.name}${person ? ` with ${staffName(person)}` : ""}. Call them to confirm.`,
        tone: clash.length ? "warning" : "success",
        action: {
          label: "Undo", onClick: () => {
            void Promise.all([updateVisit(v.id, { status: "cancelled" }), updateRequest(request.id, { status: request.status })])
              .then(() => { void qc.invalidateQueries({ queryKey: ["visits"] }); void qc.invalidateQueries({ queryKey: ["visit-requests"] }); })
              .catch((e) => toast.show({ tone: "error", title: errorText(e) }));
          }
        }
      });
      onClose();
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };

  const b = request ? byBranch(request.branch_id) : undefined;
  return (
    <Drawer open={!!request} onClose={onClose} title={request ? `Schedule ${request.name}` : "Schedule"}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="secondary" icon={CalendarCheck} loading={busy} onClick={() => void save()}>Book the visit</Button></>}>
      {request ? (
        <div className="grid gap-4">
          <div className="rounded-[10px] bg-surface-2 p-3 text-[14px]">
            <p className="font-semibold text-ink">{request.name} · <span className="tnum">{formatPhone(request.phone)}</span></p>
            <p className="text-muted">{b?.name ?? "Branch"} · wants {dayLabel(request.preferred_date)}, {SLOT_LABEL[request.slot as Slot].toLowerCase()}</p>
            <NeedsChips needs={request.needs} className="mt-1.5" />
            <ContactActions name={request.name} phone={request.phone} size="sm" className="mt-2" />
          </div>
          <Field label="Date" required error={err ?? undefined} hint="Monday to Saturday, today or later.">
            <Input type="date" value={date} min={todayKey()} onChange={(e) => { setDate(e.target.value); setErr(null); }} />
          </Field>
          <ChoiceGroup legend="Time">
            <div className="flex gap-4">
              {(["morning", "afternoon"] as const).map((s) => (
                <Radio key={s} name="sched-slot" label={SLOT_LABEL[s]} checked={slot === s} onChange={() => setSlot(s)}
                  hint={`${(dayVisits.data ?? []).filter((v) => v.slot === s).length} booked`} />
              ))}
            </div>
          </ChoiceGroup>
          <Field label="Who goes" optional hint="Installers and staff at this branch.">
            <Select value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">Not assigned yet</option>
              {people.map((s) => <option key={s.id} value={s.id}>{staffName(s)}{s.role ? ` (${s.role.replace("_", " ")})` : ""}</option>)}
            </Select>
          </Field>
          {clash.length ? (
            <p role="alert" className="flex items-start gap-2 rounded-[10px] bg-warning-bg p-3 text-[14px] font-medium text-warning dark:bg-[#9A5B00]/25 dark:text-[#F0B44C]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              Conflict: {staffName(people.find((s) => s.id === who))} already has {clash.length} visit{clash.length > 1 ? "s" : ""} that {SLOT_LABEL[slot].toLowerCase()}. You can still book it.
            </p>
          ) : null}
          <Field label="Address" optional hint="Where to measure. Directions use it.">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" placeholder="Street, district, parish" />
          </Field>
          <Field label="Notes for the visit" optional>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      ) : null}
    </Drawer>
  );
}
