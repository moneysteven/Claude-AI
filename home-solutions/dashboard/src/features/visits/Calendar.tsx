import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion, type PanInfo } from "motion/react";
import { AlertTriangle, GripVertical, Inbox } from "lucide-react";
import { Avatar, SampleDataLabel, StatusPill } from "@/components/ui";
import { DRAG_LIFT, SPRING, riseIn, useReducedMotion } from "@/lib/motion";
import { vtName } from "@/lib/motion/viewTransition";
import { cn } from "@/lib/cn";
import { ALL_BRANCHES, type Branch, type BranchScope } from "@/lib/branches";
import { dayNum, dowLabel, isoDow, isSlotOver, SLOT_LABEL, SLOTS, todayKey, type Slot } from "./dates";
import { useSettings } from "@/features/quotes/api";
import { DAYS, parseHours } from "@/features/settings/api";
import { NeedsChips, ContactActions } from "./bits";
import { staffName, type Contact, type StaffLite, type Visit, type VisitRequest } from "./api";

/* ------------------------------------------------------------------ drag & drop
 * Pointer-based (mouse, pen and touch) with Motion's drag: the card lifts (scale 1.02 + shadow),
 * the cell under the pointer highlights, and on release the card settles back with the spring
 * while the visit moves. Every drop target is a <div data-drop="date|slot|assignee">.
 * Keyboard / screen-reader users reschedule from the visit page (date, slot and person fields). */

export interface DropTarget { date: string; slot: Slot | null; assignee: string | null | undefined }
const encodeDrop = (t: DropTarget) => `${t.date}|${t.slot ?? ""}|${t.assignee === undefined ? "~" : t.assignee ?? "none"}`;
export function decodeDrop(s: string): DropTarget {
  const [date = "", slot = "", a = "~"] = s.split("|");
  return { date, slot: (slot || null) as Slot | null, assignee: a === "~" ? undefined : a === "none" ? null : a };
}

type SlotOver = (date: string, slot: Slot | null) => boolean;
interface DragCtx { hover: string | null; setHover: (k: string | null) => void; dragging: string | null; setDragging: (id: string | null) => void; slotOver: SlotOver }
const Ctx = createContext<DragCtx>({ hover: null, setHover: () => {}, dragging: null, setDragging: () => {}, slotOver: (d, s) => isSlotOver(d, s) });

/**
 * Whether a slot is over (earlier day, or today's morning after 12:00 / afternoon after closing time from
 * the business hours in Settings, 17:00 if unknown). Re-checked every minute so a slot closes on time.
 */
export function useSlotOver(): SlotOver {
  const hoursRaw = useSettings().data?.hours;
  const hours = useMemo(() => parseHours(hoursRaw), [hoursRaw]);
  const [minute, setMinute] = useState(0);
  useEffect(() => { const t = setInterval(() => setMinute((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  return useCallback((date: string, slot: Slot | null) => {
    void minute;
    const h = hours?.[DAYS[isoDow(date) - 1]!];
    return isSlotOver(date, slot, h ? h[1] : "17:00");
  }, [hours, minute]);
}

function targetAt(point: { x: number; y: number }): string | null {
  const els = document.elementsFromPoint(point.x - window.scrollX, point.y - window.scrollY);
  for (const el of els) {
    if ((el as HTMLElement).closest?.("[data-dragging]")) continue; // skip the card being dragged (it sits under the pointer)
    const d = (el as HTMLElement).closest?.("[data-drop]") as HTMLElement | null;
    if (d?.dataset.drop) return d.dataset.drop;
  }
  return null;
}

function useDraggable(id: string, onDrop: (key: string) => void) {
  const { setHover, setDragging } = useContext(Ctx);
  const moved = useRef(false);
  const last = useRef<string | null>(null);
  return {
    moved,
    handlers: {
      onDragStart: () => { moved.current = true; setDragging(id); },
      onDrag: (_: unknown, info: PanInfo) => { const k = targetAt(info.point); if (k !== last.current) { last.current = k; setHover(k); } },
      onDragEnd: (_: unknown, info: PanInfo) => {
        const k = targetAt(info.point);
        setHover(null); setDragging(null); last.current = null;
        if (k) onDrop(k);
        window.setTimeout(() => { moved.current = false; }, 0);
      }
    }
  };
}

/* ------------------------------------------------------------------ cards */

export function VisitCard({ visit, contact, staff, branch, showBranch, conflict, onDrop, canDrag, index = 0 }: {
  visit: Visit; contact: Contact | undefined; staff: StaffLite | undefined; branch: Branch | undefined; showBranch: boolean;
  conflict: boolean; onDrop: (v: Visit, key: string) => void; canDrag: boolean; index?: number;
}) {
  const reduced = useReducedMotion();
  const { dragging } = useContext(Ctx);
  const { moved, handlers } = useDraggable(visit.id, (k) => onDrop(visit, k));
  const name = contact?.name ?? "Customer";
  const isDragging = dragging === visit.id;
  return (
    <motion.article
      layout={!reduced} variants={riseIn(reduced)} initial="hidden" animate="show" custom={index}
      drag={canDrag} dragSnapToOrigin dragMomentum={false} dragElastic={1} whileDrag={reduced ? undefined : DRAG_LIFT}
      transition={SPRING} {...(canDrag ? handlers : {})}
      className={cn("group relative min-w-0 rounded-[10px] border bg-surface p-2.5 text-left shadow-card",
        conflict ? "border-error ring-1 ring-error" : "border-line",
        visit.status === "done" && "opacity-80",
        isDragging ? "z-50 cursor-grabbing shadow-lift" : canDrag && "cursor-grab")}
      style={{ touchAction: canDrag ? "none" : undefined }} data-dragging={isDragging || undefined}
      aria-label={`${name}, ${SLOT_LABEL[visit.slot as Slot]}${staff ? `, ${staffName(staff)}` : ", not assigned"}`}>
      <div className="flex min-w-0 items-start gap-1.5">
        {canDrag ? <GripVertical className="mt-0.5 size-4 shrink-0 text-muted opacity-60 group-hover:opacity-100" aria-hidden /> : null}
        <div className="min-w-0 flex-1">
          <Link to={`/visits/${visit.id}`} viewTransition draggable={false} style={vtName("visit", visit.id)}
            onClick={(e) => { if (moved.current) e.preventDefault(); }}
            className="block truncate font-semibold text-ink no-underline hover:underline">{name}</Link>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-muted">
            {showBranch && branch ? <span>{branch.shortName}</span> : null}
            {showBranch && branch ? <span aria-hidden>·</span> : null}
            <span className="truncate">{contact?.address ? contact.address.split(",")[0] : "No address yet"}</span>
          </p>
        </div>
      </div>
      <NeedsChips needs={contact?.needs} className="mt-1.5" />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
        <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-body">
          {staff ? <Avatar name={staffName(staff)} size={22} /> : null}
          <span className={cn("truncate", !staff && "text-warning dark:text-[#F0B44C]")}>{staff ? staffName(staff) : "Not assigned"}</span>
        </span>
        <StatusPill status={visit.status} />
      </div>
      {conflict ? (
        <p className="mt-1.5 flex items-center gap-1 text-[12.5px] font-semibold text-error dark:text-[#F2877E]">
          <AlertTriangle className="size-3.5" aria-hidden /> Double-booked
        </p>
      ) : null}
      {visit.is_sample ? <SampleDataLabel className="mt-1.5" /> : null}
      <ContactActions name={contact?.name} phone={contact?.phone} address={contact?.address} lat={contact?.lat} lng={contact?.lng}
        size="sm" labels={false} className="mt-2 gap-1.5" />
    </motion.article>
  );
}

/** A website / phone request on its preferred date: dashed, drag it onto a slot (or press Schedule) to book it. */
export function RequestGhost({ request, onDrop, onOpen, showBranch, branch, canDrag }: {
  request: VisitRequest; onDrop: (r: VisitRequest, key: string) => void; onOpen: (r: VisitRequest) => void;
  showBranch: boolean; branch: Branch | undefined; canDrag: boolean;
}) {
  const { dragging } = useContext(Ctx);
  const reduced = useReducedMotion();
  const { moved, handlers } = useDraggable(`r:${request.id}`, (k) => onDrop(request, k));
  return (
    <motion.div drag={canDrag} dragSnapToOrigin dragMomentum={false} dragElastic={1} whileDrag={reduced ? undefined : DRAG_LIFT} transition={SPRING}
      {...(canDrag ? handlers : {})}
      className={cn("relative min-w-0 rounded-[10px] border border-dashed border-sky-ink/60 bg-accent-tint p-2.5 dark:border-sky-hover",
        dragging === `r:${request.id}` ? "z-50 cursor-grabbing shadow-lift" : canDrag && "cursor-grab")}
      style={{ touchAction: canDrag ? "none" : undefined }} data-dragging={dragging === `r:${request.id}` || undefined}>
      <button type="button" className="block w-full text-left" onClick={() => { if (!moved.current) onOpen(request); }}
        aria-label={`Request from ${request.name}: schedule it`}>
        <span className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[.08em] text-sky-ink dark:text-sky-hover">
          <Inbox className="size-3.5" aria-hidden /> Requested{showBranch && branch ? ` · ${branch.shortName}` : ""}
        </span>
        <span className="mt-0.5 block truncate font-semibold text-ink">{request.name}</span>
        <NeedsChips needs={request.needs} className="mt-1" />
      </button>
      {request.is_sample ? <SampleDataLabel className="mt-1.5" /> : null}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ grid */

export function DragProvider({ children }: { children: ReactNode }) {
  const [hover, setHover] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const slotOver = useSlotOver();
  const value = useMemo(() => ({ hover, setHover, dragging, setDragging, slotOver }), [hover, dragging, slotOver]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function Cell({ target, label, children, empty, className }: { target: DropTarget; label: string; children: ReactNode; empty: boolean; className?: string }) {
  const { hover, dragging, slotOver } = useContext(Ctx);
  const key = encodeDrop(target);
  const past = slotOver(target.date, target.slot);
  const over = hover === key;
  return (
    <div data-drop={past ? undefined : key} aria-label={label} role="group"
      className={cn("relative grid min-h-[92px] min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2 rounded-[10px] border p-2 transition-colors duration-150",
        over ? "border-sky bg-accent-tint" : past ? "border-line bg-surface-2" : dragging ? "border-dashed border-line-strong bg-surface" : "border-line bg-surface",
        className)}>
      {children}
      {empty ? <span className="self-center text-center text-[12.5px] text-muted">{past ? "—" : dragging ? "Drop here" : "Free"}</span> : null}
    </div>
  );
}

export interface GridData {
  visits: Visit[]; requests: VisitRequest[]; contacts: Map<string, Contact>; staffById: Map<string, StaffLite>;
  byBranch: (id: string) => Branch | undefined; scope: BranchScope; conflicts: Set<string>;
  canManage: boolean; onDropVisit: (v: Visit, key: string) => void; onDropRequest: (r: VisitRequest, key: string) => void; onOpenRequest: (r: VisitRequest) => void;
}

function cardsFor(d: GridData, pred: (v: Visit) => boolean, reqPred: ((r: VisitRequest) => boolean) | null) {
  const vs = d.visits.filter(pred);
  const rs = reqPred ? d.requests.filter(reqPred) : [];
  const showBranch = d.scope === ALL_BRANCHES;
  return {
    empty: vs.length === 0 && rs.length === 0,
    nodes: (
      <>
        {vs.map((v, i) => (
          <VisitCard key={v.id} visit={v} index={i} contact={d.contacts.get(v.id)} staff={v.assigned_to ? d.staffById.get(v.assigned_to) : undefined}
            branch={d.byBranch(v.branch_id)} showBranch={showBranch} conflict={d.conflicts.has(v.id)} onDrop={d.onDropVisit}
            canDrag={d.canManage && v.status !== "done" && v.status !== "no_show"} />
        ))}
        {rs.map((r) => (
          <RequestGhost key={r.id} request={r} onDrop={d.onDropRequest} onOpen={d.onOpenRequest} showBranch={showBranch}
            branch={d.byBranch(r.branch_id)} canDrag={d.canManage} />
        ))}
      </>
    )
  };
}

/** Week: Mon–Sat columns × Morning / Afternoon rows. Below 768px the days stack (agenda). */
export function WeekGrid({ days, data }: { days: string[]; data: GridData }) {
  const today = todayKey();
  return (
    <div className="grid gap-3 md:grid-flow-col md:grid-cols-6 md:grid-rows-[auto_auto_auto] md:gap-x-2 md:gap-y-1">
      {days.map((day) => (
        <DayColumn key={day} day={day} today={today} data={data} />
      ))}
    </div>
  );
}

function DayColumn({ day, today, data }: { day: string; today: string; data: GridData }) {
  return (
    <>
      <div className={cn("flex items-baseline gap-2 border-b-2 px-1 pb-1.5 pt-2 md:block md:text-center",
        day === today ? "border-sky" : "border-line")}>
        <span className="eyebrow">{dowLabel(day)}</span>
        <span className={cn("font-head text-[22px] font-extrabold tnum md:block", day === today ? "text-sky-ink dark:text-sky-hover" : "text-ink")}>{dayNum(day)}</span>
        {day === today ? <span className="text-[12px] font-semibold text-sky-ink dark:text-sky-hover">Today</span> : null}
      </div>
      {SLOTS.map((slot) => {
        const { nodes, empty } = cardsFor(data, (v) => v.scheduled_date === day && v.slot === slot,
          (r) => r.preferred_date === day && r.slot === slot);
        return (
          <div key={slot} className="md:contents">
            <p className="mt-1 px-1 text-[12px] font-semibold uppercase tracking-[.08em] text-muted md:hidden">{SLOT_LABEL[slot]}</p>
            <Cell target={{ date: day, slot, assignee: undefined }} label={`${dowLabel(day)} ${dayNum(day)}, ${SLOT_LABEL[slot]}`} empty={empty}
              className="md:min-h-[140px]">
              <span className="hidden text-[11.5px] font-semibold uppercase tracking-[.08em] text-muted md:block">{SLOT_LABEL[slot]}</span>
              {nodes}
            </Cell>
          </div>
        );
      })}
    </>
  );
}

/** Day: one lane per person (plus "Not assigned") × Morning / Afternoon. Dropping in a lane also reassigns. */
export function DayLanes({ day, lanes, data }: { day: string; lanes: Array<StaffLite | null>; data: GridData }) {
  return (
    <div className="overflow-x-auto scroll-thin">
      <div className="grid min-w-full gap-3 md:min-w-[640px]" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
        <div className="hidden grid-cols-[180px_1fr_1fr] gap-2 px-1 md:grid">
          <span />
          {SLOTS.map((s) => <span key={s} className="eyebrow">{SLOT_LABEL[s]}</span>)}
        </div>
        {lanes.map((p) => {
          const id = p?.id ?? null;
          return (
            <section key={id ?? "none"} className="grid gap-2 rounded-card border border-line bg-surface p-2 md:grid-cols-[180px_1fr_1fr] md:border-0 md:bg-transparent md:p-0"
              aria-label={p ? staffName(p) : "Not assigned"}>
              <div className="flex items-center gap-2 px-1 md:py-2">
                {p ? <Avatar name={staffName(p)} size={30} /> : <span className="grid size-[30px] place-items-center rounded-full border border-dashed border-line-strong text-muted">?</span>}
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{p ? staffName(p) : "Not assigned"}</p>
                  {p?.role ? <p className="text-[12.5px] capitalize text-muted">{p.role.replace("_", " ")}</p> : null}
                </div>
              </div>
              {SLOTS.map((slot) => {
                const { nodes, empty } = cardsFor(data, (v) => v.scheduled_date === day && v.slot === slot && (v.assigned_to ?? null) === id,
                  id === null ? (r) => r.preferred_date === day && r.slot === slot : null);
                return (
                  <div key={slot} className="grid gap-1">
                    <p className="px-1 text-[12px] font-semibold uppercase tracking-[.08em] text-muted md:hidden">{SLOT_LABEL[slot]}</p>
                    <Cell target={{ date: day, slot, assignee: id }} label={`${p ? staffName(p) : "Not assigned"}, ${SLOT_LABEL[slot]}`} empty={empty}
                      className="md:min-h-[110px]">{nodes}</Cell>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Visits that share a person, date and slot (the conflict the calendar warns about). */
export function findConflicts(visits: Visit[]): Set<string> {
  const groups = new Map<string, string[]>();
  for (const v of visits) {
    if (!v.assigned_to || v.status === "cancelled" || v.status === "no_show") continue;
    const k = `${v.assigned_to}|${v.scheduled_date}|${v.slot}`;
    groups.set(k, [...(groups.get(k) ?? []), v.id]);
  }
  const out = new Set<string>();
  for (const ids of groups.values()) if (ids.length > 1) ids.forEach((i) => out.add(i));
  return out;
}

export const useStableCallback = <A extends unknown[], R>(fn: (...a: A) => R) => {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...a: A) => ref.current(...a), []);
};
