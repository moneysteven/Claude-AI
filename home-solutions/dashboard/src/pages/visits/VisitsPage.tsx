import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { Button, ButtonLink, Card, EmptyState, IconButton, PageHeader, Select, Skeleton, Tabs, useToast } from "@/components/ui";
import { ALL_BRANCHES, isBranchId, scopeLabel, useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { useRegisterCommands } from "@/lib/commands";
import { cn } from "@/lib/cn";
import {
  addDays, businessDay, dateProblem, dayLabel, isDateKey, isPast, isSunday, longDayLabel, SLOT_LABEL, todayKey, weekDays, weekLabel, type Slot
} from "@/features/visits/dates";
import { DayLanes, decodeDrop, DragProvider, findConflicts, useSlotOver, WeekGrid, type GridData } from "@/features/visits/Calendar";
import { RequestsPanel, ScheduleDrawer } from "@/features/visits/Requests";
import {
  assignableFor, errorText, staffName, updateVisit, useContacts, useOpenRequests, useStaffList, useVisitsLive, useVisitsRange, visitKeys,
  type Visit, type VisitRequest
} from "@/features/visits/api";

type View = "week" | "day";

/**
 * Site visits (DASHBOARD-BRIEF §4): calendar (day / week, Mon–Sat, morning / afternoon) per branch and per
 * person, drag to reschedule with a conflict warning, incoming requests to confirm and schedule, one-tap
 * Call / WhatsApp / Directions. Reads ?date=YYYY-MM-DD&branch=<id>&view=day|week&who=<staff id|none>.
 */
export default function VisitsPage() {
  const [params, setParams] = useSearchParams();
  const { scope, setScope, locked, byId, branches } = useBranch();
  const { role } = useStaff();
  const canManage = can(role, "visit.manage");
  const toast = useToast();
  const qc = useQueryClient();

  // ?branch=<id> from the command palette ("visits today Mandeville") switches the branch once.
  const branchParam = params.get("branch");
  useEffect(() => {
    if (branchParam && !locked && isBranchId(branchParam) && branchParam !== scope && branches.some((b) => b.id === branchParam)) setScope(branchParam);
  }, [branchParam, locked, scope, setScope, branches]);

  const rawDate = params.get("date");
  const date = businessDay(isDateKey(rawDate) ? rawDate : todayKey());
  // A link with a date but no view ("Site visits today · Mandeville") opens that day; otherwise the week.
  const vp = params.get("view");
  const view: View = vp === "day" || vp === "week" ? vp : rawDate ? "day" : "week";
  const who = params.get("who") ?? "";
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === "") next.delete(k); else next.set(k, v); }
    setParams(next, { replace: true });
  };

  const days = view === "week" ? weekDays(date) : [date];
  const from = days[0]!, to = days[days.length - 1]!;
  useVisitsLive(scope);
  const visitsQ = useVisitsRange(scope, from, to);
  const requestsQ = useOpenRequests(scope);
  const staffQ = useStaffList();
  const visits = useMemo(() => visitsQ.data ?? [], [visitsQ.data]);
  const contactsQ = useContacts(visits.map((v) => v.id));
  const staffById = useMemo(() => new Map((staffQ.data ?? []).map((s) => [s.id, s])), [staffQ.data]);

  // Per-person filter (week) and lanes (day).
  const people = useMemo(() => {
    const list = scope === ALL_BRANCHES ? (staffQ.data ?? []).filter((s) => s.role !== null) : assignableFor(staffQ.data, isBranchId(scope) ? scope : null);
    const busy = new Set(visits.map((v) => v.assigned_to).filter(Boolean));
    return list.filter((s) => s.role === "installer" || busy.has(s.id) || s.branch_id === scope);
  }, [staffQ.data, scope, visits]);
  const shownVisits = useMemo(() => who === "" ? visits : visits.filter((v) => (who === "none" ? !v.assigned_to : v.assigned_to === who)), [visits, who]);
  const inRangeRequests = useMemo(() => (requestsQ.data ?? []).filter((r) => r.preferred_date >= from && r.preferred_date <= to && (who === "" || who === "none")), [requestsQ.data, from, to, who]);
  const conflicts = useMemo(() => findConflicts(visits), [visits]);

  const [scheduling, setScheduling] = useState<{ r: VisitRequest; pre?: { date?: string; slot?: Slot; assignee?: string | null } } | null>(null);

  const slotOver = useSlotOver();
  const SLOT_OVER = "That slot is already over today. Please choose a later slot or day.";
  const moveVisit = async (v: Visit, key: string) => {
    const t = decodeDrop(key);
    const slot = (t.slot ?? v.slot) as Slot;
    const assignee = t.assignee === undefined ? v.assigned_to : t.assignee;
    if (t.date === v.scheduled_date && slot === v.slot && assignee === v.assigned_to) return;
    { const dp = dateProblem(t.date); if (dp) { toast.show({ tone: "error", title: dp }); return; } }
    if (slotOver(t.date, slot)) { toast.show({ tone: "error", title: SLOT_OVER }); return; }
    if (assignee && !assignableFor(staffQ.data, v.branch_id).some((s) => s.id === assignee)) {
      toast.show({ tone: "error", title: `${staffName(staffById.get(assignee))} works at another branch`, description: "Choose someone at this visit's branch." });
      return;
    }
    const before = { scheduled_date: v.scheduled_date, slot: v.slot, assigned_to: v.assigned_to };
    const after = { scheduled_date: t.date, slot, assigned_to: assignee };
    const key0 = visitKeys.range(scope, from, to);
    qc.setQueryData<Visit[]>(key0, (old) => old?.map((x) => (x.id === v.id ? { ...x, ...after } : x)));
    try {
      await updateVisit(v.id, after);
      const clash = assignee ? visits.filter((x) => x.id !== v.id && x.assigned_to === assignee && x.scheduled_date === t.date && x.slot === slot && x.status !== "no_show") : [];
      const name = contactsQ.data?.get(v.id)?.name ?? "Visit";
      const person = assignee ? staffName(staffById.get(assignee)) : null;
      toast.show({
        tone: clash.length ? "warning" : "success",
        title: clash.length ? `Conflict: ${person} already has a visit then` : `${name} moved to ${dayLabel(t.date)} · ${SLOT_LABEL[slot]}`,
        description: clash.length
          ? `${dayLabel(t.date)}, ${SLOT_LABEL[slot].toLowerCase()}: ${clash.map((c) => contactsQ.data?.get(c.id)?.name ?? "another visit").join(", ")}. Undo, or move one of them.`
          : person ? `With ${person}.` : assignee === null && v.assigned_to ? "Not assigned to anyone now." : undefined,
        action: { label: "Undo", onClick: () => { void updateVisit(v.id, before).then(() => qc.invalidateQueries({ queryKey: ["visits"] })).catch((e) => toast.show({ tone: "error", title: errorText(e) })); } }
      });
    } catch (e) {
      toast.show({ tone: "error", title: "Could not move the visit", description: errorText(e) });
    } finally {
      void qc.invalidateQueries({ queryKey: ["visits"] });
    }
  };

  const dropRequest = (r: VisitRequest, key: string) => {
    const t = decodeDrop(key);
    if (isPast(t.date)) { toast.show({ tone: "error", title: "Please choose today or a later date." }); return; }
    if (slotOver(t.date, t.slot ?? (r.slot as Slot))) { toast.show({ tone: "error", title: SLOT_OVER }); return; }
    setScheduling({ r, pre: { date: t.date, slot: t.slot ?? (r.slot as Slot), assignee: t.assignee ?? null } });
  };

  const data: GridData = {
    visits: shownVisits, requests: inRangeRequests, contacts: contactsQ.data ?? new Map(), staffById, byBranch: byId, scope, conflicts,
    canManage, onDropVisit: (v, k) => void moveVisit(v, k), onDropRequest: dropRequest, onOpenRequest: (r) => setScheduling({ r })
  };

  const lanes = useMemo(() => {
    const list = who === "" ? people : who === "none" ? [] : people.filter((p) => p.id === who);
    return [...(who === "" || who === "none" ? [null] : []), ...list];
  }, [people, who]);

  useRegisterCommands(() => [
    { id: "visits.week", label: "Site visits: this week", group: "Actions", icon: CalendarDays, requires: "screen.visits", keywords: ["calendar", "week"],
      perform: ({ navigate }) => navigate(`/visits?view=week&date=${todayKey()}`) },
    { id: "visits.tomorrow", label: "Site visits tomorrow", group: "Actions", icon: CalendarDays, requires: "screen.visits", keywords: ["calendar", "tomorrow"],
      perform: ({ navigate }) => navigate(`/visits?view=day&date=${businessDay(addDays(todayKey(), 1))}`) },
    ...people.filter((p) => p.role === "installer").map((p) => ({
      id: `visits.who:${p.id}`, label: `Site visits for ${staffName(p)}`, group: "Actions", icon: Users, requires: "screen.visits" as const, keywords: ["installer", staffName(p)],
      perform: ({ navigate }: { navigate: (to: string) => void }) => navigate(`/visits?view=week&who=${p.id}`)
    }))
  ], [people]);

  const step = view === "week" ? 7 : 1;
  const go = (n: number) => {
    let d = addDays(date, n * step);
    if (view === "day" && isSunday(d)) d = addDays(d, n > 0 ? 1 : -1);
    set({ date: d, view });
  };
  const loading = visitsQ.isPending || staffQ.isPending;
  const total = shownVisits.length;

  return (
    <>
      <PageHeader eyebrow={`Calendar · ${scopeLabel(scope, branches)}`} title="Site visits"
        description="Monday to Saturday, morning and afternoon. Drag a visit to move it; drag a request onto a slot to book it."
        primary={canManage ? <ButtonLink to="/visits/new" variant="primary" icon={CalendarPlus}>Book a visit</ButtonLink> : undefined} />

      <div className="grid grid-cols-tiles gap-4 md:gap-6">
        <RequestsPanel className="col-span-12" requests={requestsQ.data} loading={requestsQ.isPending}
          scope={scope} byBranch={byId} canManage={canManage} onSchedule={(r, pre) => setScheduling({ r, pre })} />

        <Card as="section" className="col-span-12 min-w-0" aria-label="Visit calendar">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3">
            <div className="flex items-center gap-1">
              <IconButton icon={ChevronLeft} label={view === "week" ? "Previous week" : "Previous day"} onClick={() => go(-1)} />
              <Button size="sm" variant="secondary" onClick={() => set({ date: null })}>Today</Button>
              <IconButton icon={ChevronRight} label={view === "week" ? "Next week" : "Next day"} onClick={() => go(1)} />
            </div>
            <h2 className="order-first w-full min-w-0 text-[17px] font-bold md:order-none md:w-auto md:flex-1" aria-live="polite">
              {view === "week" ? weekLabel(date) : longDayLabel(date)}
              <span className="ml-2 text-[14px] font-medium text-muted tnum">{loading ? "" : `${total} visit${total === 1 ? "" : "s"}`}</span>
            </h2>
            <Tabs label="Calendar view" className="border-b-0" value={view}
              items={[{ id: "week", label: "Week" }, { id: "day", label: "Day" }]} onChange={(id) => set({ view: id })} />
            <label className="flex items-center gap-2 text-[14px] font-semibold text-ink">
              <span className="sr-only md:not-sr-only">Who</span>
              <Select value={who} onChange={(e) => set({ who: e.target.value || null })} className="min-w-[190px]" aria-label="Show visits for">
                <option value="">Everyone</option>
                <option value="none">Not assigned</option>
                {people.map((p) => <option key={p.id} value={p.id}>{staffName(p)}{p.role === "installer" ? "" : ` (${(p.role ?? "").replace("_", " ")})`}</option>)}
              </Select>
            </label>
          </div>
          <div className="p-3 md:p-4">
            <DragProvider>
              {loading ? <CalendarSkeleton view={view} /> : visitsQ.isError ? (
                <EmptyState icon={CalendarDays} title="The calendar could not load"
                  action={<Button onClick={() => void visitsQ.refetch()}>Try again</Button>}>{errorText(visitsQ.error)}</EmptyState>
              ) : view === "week" ? <WeekGrid days={days} data={data} /> : <DayLanes day={date} lanes={lanes} data={data} />}
              {!loading && !visitsQ.isError && total === 0 && inRangeRequests.length === 0 ? (
                <p className="mt-3 text-center text-[14px] text-muted">
                  No visits booked {view === "week" ? "this week" : "this day"}{who ? " for this person" : ""}.{" "}
                  {canManage ? "Schedule a request from the list, or press Book a visit for a caller." : ""}
                </p>
              ) : null}
            </DragProvider>
          </div>
        </Card>


      </div>

      <ScheduleDrawer request={scheduling?.r ?? null} preset={scheduling?.pre} onClose={() => setScheduling(null)} staff={staffQ.data} byBranch={byId} />
    </>
  );
}

function CalendarSkeleton({ view }: { view: View }) {
  const cols = view === "week" ? 6 : 2;
  return (
    <div aria-busy="true" aria-label="Loading calendar" className={cn("grid gap-2", view === "week" ? "md:grid-cols-6" : "md:grid-cols-2")}>
      {Array.from({ length: cols }, (_, i) => (
        <div key={i} className="grid gap-2">
          <Skeleton className="mx-auto h-10 w-16" />
          <Skeleton className="h-[140px] w-full rounded-[10px]" />
          <Skeleton className="h-[140px] w-full rounded-[10px]" />
        </div>
      ))}
    </div>
  );
}
