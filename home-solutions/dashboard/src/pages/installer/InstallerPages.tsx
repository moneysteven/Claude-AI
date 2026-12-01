import { useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  ArrowLeft, CheckCircle2, ChevronRight, ClipboardList, LogOut, Map as MapIcon, Moon, PenLine, Route as RouteIcon, Send, Sun, UserX, Wrench
} from "lucide-react";
import {
  Button, ButtonLink, Card, CardHeader, Checkbox, EmptyState, Field, Input, ListSkeleton, SampleDataLabel, Skeleton, StatusPill, Textarea, useToast
} from "@/components/ui";
import { displayName, signOut, useSession, useStaff } from "@/lib/session";
import { ROLE_LABEL } from "@/lib/permissions";
import { useTheme } from "@/lib/theme";
import { formatDay } from "@/lib/format";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { addDays, longDayLabel, relativeDayLabel, SLOT_LABEL, todayKey, type Slot } from "@/features/visits/dates";
import { AddressLine, ContactActions, NeedsChips, routeHref, SlotChip } from "@/features/visits/bits";
import { useSendToQuote, VisitWork } from "@/features/visits/VisitWork";
import { SignaturePad, type SignaturePadHandle } from "@/features/visits/SignaturePad";
import {
  errorText, setTaskDone, signOffJob, updateVisit, useContacts, useJob, useMeasurements, useMyJobs, useMyLive, useMyVisits, useVisit, visitKeys,
  type Contact, type Job, type Visit
} from "@/features/visits/api";

// Installer phone-first view (DASHBOARD-BRIEF §3/§4): only their own visits and installs.
// Every query is filtered to the signed-in installer on top of Row Level Security (which
// already limits installers to the visits / jobs assigned to them).

function Head({ title, eyebrow, back }: { title: string; eyebrow?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <div className="mb-4">
      {back ? (
        <Link to={back.to} className="-ml-1 mb-2 inline-flex min-h-touch items-center gap-1 text-[14.5px] font-semibold text-sky-ink no-underline dark:text-sky-hover">
          <ArrowLeft className="size-4" aria-hidden />{back.label}
        </Link>
      ) : null}
      {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
      <h1 className="text-[24px] font-extrabold leading-tight">{title}</h1>
    </div>
  );
}

const ACTIVE = (v: Visit) => v.status === "requested" || v.status === "confirmed";
const slotOrder = (a: Visit, b: Visit) => a.scheduled_date.localeCompare(b.scheduled_date) || (a.slot === b.slot ? a.created_at.localeCompare(b.created_at) : a.slot === "morning" ? -1 : 1);

function useMe() {
  const { staff } = useStaff();
  const uid = staff?.id;
  useMyLive(uid);
  return uid;
}

/* ------------------------------------------------------------------ Today */

export function InstallerTodayPage() {
  const uid = useMe();
  const today = todayKey();
  const reduced = useReducedMotion();
  const visitsQ = useMyVisits(uid, today, today);
  const jobsQ = useMyJobs(uid);
  const visits = useMemo(() => (visitsQ.data ?? []).filter((v) => v.status !== "cancelled").sort(slotOrder), [visitsQ.data]);
  const contactsQ = useContacts(visits.map((v) => v.id));
  const installs = (jobsQ.data ?? []).filter((j) => j.install_date === today && j.stage !== "installed");
  const todo = visits.filter(ACTIVE);
  const route = routeHref(todo.map((v) => contactsQ.data?.get(v.id) ?? {}));

  return (
    <>
      <Head eyebrow={formatDay(new Date())} title="Today's route" />
      {visitsQ.isPending ? <Card className="p-4"><ListSkeleton rows={3} /></Card> : visits.length === 0 && installs.length === 0 ? (
        <Card><EmptyState icon={RouteIcon} title="No visits or installs assigned to you today"
          action={<ButtonLink to="/installer/visits">See my upcoming visits</ButtonLink>}>
          When the office assigns you a site visit or an install, it shows here in route order with the address, a Directions button and a Call button.
        </EmptyState></Card>
      ) : (
        <>
          <Card className="mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="font-head text-[28px] font-extrabold leading-none text-ink tnum">{todo.length}<span className="ml-1.5 text-[15px] font-semibold text-muted">to go</span></p>
              <p className="mt-1 text-[14px] text-muted">{visits.length - todo.length} done · {installs.length} install{installs.length === 1 ? "" : "s"}</p>
            </div>
            {route ? (
              <a href={route} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-2 rounded-pill bg-sky px-4 font-semibold text-navy no-underline shadow-card hover:bg-sky-hover active:scale-[.98]">
                <MapIcon className="size-[18px]" aria-hidden /> Open route in Maps
              </a>
            ) : <p className="max-w-[220px] text-[13.5px] text-muted">No addresses yet. Call each customer for directions.</p>}
          </Card>
          <ol className="grid gap-3" aria-label="Today's visits in route order">
            {visits.map((v, i) => (
              <motion.li key={v.id} variants={riseIn(reduced)} initial="hidden" animate="show" custom={i}>
                <StopCard visit={v} n={i + 1} contact={contactsQ.data?.get(v.id)} />
              </motion.li>
            ))}
          </ol>
          {installs.length ? (
            <section className="mt-6" aria-labelledby="it-inst">
              <h2 id="it-inst" className="mb-2 text-[18px] font-bold">Installs today</h2>
              <ul className="grid gap-3">{installs.map((j) => <li key={j.id}><JobRow job={j} /></li>)}</ul>
            </section>
          ) : null}
        </>
      )}
    </>
  );
}

function StopCard({ visit, n, contact }: { visit: Visit; n: number; contact: Contact | undefined }) {
  const finished = !ACTIVE(visit);
  return (
    <Card className={cn("p-4", finished && "opacity-75")}>
      <div className="flex items-start gap-3">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-full font-head text-[16px] font-extrabold tnum",
          finished ? "bg-success-bg text-success-ink" : "bg-navy text-white")} aria-hidden>
          {finished ? <CheckCircle2 className="size-5" /> : n}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <SlotChip slot={visit.slot as Slot} />
            <StatusPill status={visit.status} />
            {visit.is_sample ? <SampleDataLabel /> : null}
          </div>
          <p className="mt-1 text-[18px] font-bold text-ink">{contact?.name ?? "Customer"}</p>
          <AddressLine address={contact?.address} className="mt-0.5" />
          <NeedsChips needs={contact?.needs} className="mt-2" />
          {visit.notes ? <p className="mt-2 text-[14px] text-body">{visit.notes}</p> : null}
        </div>
      </div>
      <ContactActions name={contact?.name} phone={contact?.phone} address={contact?.address} lat={contact?.lat} lng={contact?.lng} className="mt-3" />
      <ButtonLink to={`/installer/visits/${visit.id}`} variant={finished ? "ghost" : "secondary"} iconRight={ChevronRight} className="mt-2 w-full justify-between">
        {finished ? "View measurements" : "Measure openings"}
      </ButtonLink>
    </Card>
  );
}

/* ------------------------------------------------------------------ Visits */

export function InstallerVisitsPage() {
  const uid = useMe();
  const today = todayKey();
  const visitsQ = useMyVisits(uid, addDays(today, -14));
  const all = useMemo(() => (visitsQ.data ?? []).filter((v) => v.status !== "cancelled").sort(slotOrder), [visitsQ.data]);
  const upcoming = all.filter((v) => v.scheduled_date >= today && ACTIVE(v));
  const earlier = all.filter((v) => !(v.scheduled_date >= today && ACTIVE(v))).reverse();
  const contactsQ = useContacts(all.map((v) => v.id));
  const groups = useMemo(() => {
    const m = new Map<string, Visit[]>();
    for (const v of upcoming) m.set(v.scheduled_date, [...(m.get(v.scheduled_date) ?? []), v]);
    return [...m.entries()];
  }, [upcoming]);

  return (
    <>
      <Head title="My site visits" eyebrow="Monday to Saturday" />
      {visitsQ.isPending ? <Card className="p-4"><ListSkeleton rows={4} /></Card> : !upcoming.length && !earlier.length ? (
        <Card><EmptyState icon={ClipboardList} title="No site visits assigned">Your upcoming measuring visits will be listed here, Monday to Saturday. The office assigns them from the visit calendar.</EmptyState></Card>
      ) : (
        <div className="grid gap-5">
          {groups.length ? groups.map(([day, list]) => (
            <section key={day} aria-label={longDayLabel(day)}>
              <h2 className="mb-2 text-[16px] font-bold">{relativeDayLabel(day)}</h2>
              <ul className="grid gap-2">{list.map((v) => <li key={v.id}><VisitRow visit={v} contact={contactsQ.data?.get(v.id)} /></li>)}</ul>
            </section>
          )) : <Card className="p-4 text-[14.5px] text-muted">Nothing coming up. New visits appear here as soon as the office assigns them.</Card>}
          {earlier.length ? (
            <section aria-labelledby="iv-earlier">
              <h2 id="iv-earlier" className="mb-2 text-[16px] font-bold text-muted">Last two weeks</h2>
              <ul className="grid gap-2">{earlier.map((v) => <li key={v.id}><VisitRow visit={v} contact={contactsQ.data?.get(v.id)} showDay /></li>)}</ul>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}

function VisitRow({ visit, contact, showDay }: { visit: Visit; contact: Contact | undefined; showDay?: boolean }) {
  return (
    <Link to={`/installer/visits/${visit.id}`} className="card flex min-h-[64px] items-center gap-3 p-3 no-underline hover:border-line-strong">
      <SlotChip slot={visit.slot as Slot} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-ink">{contact?.name ?? "Customer"}</span>
        <span className="block truncate text-[13.5px] text-muted">{showDay ? `${relativeDayLabel(visit.scheduled_date)} · ` : ""}{contact?.address ?? "No address yet"}</span>
      </span>
      <StatusPill status={visit.status} />
      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}

/* ------------------------------------------------------------------ One visit */

export function InstallerVisitPage() {
  const { visitId } = useParams();
  const { staff } = useStaff();
  const uid = useMe();
  const toast = useToast();
  const qc = useQueryClient();
  const visitQ = useVisit(visitId);
  const raw = visitQ.data ?? null;
  // Only ever their own visits (RLS already enforces this; an owner testing the view sees only theirs too).
  const visit = raw && raw.assigned_to === uid ? raw : null;
  const contactsQ = useContacts(visit ? [visit.id] : []);
  const contact = visit ? contactsQ.data?.get(visit.id) : undefined;
  const m = useMeasurements(visit?.id);
  const { send, busy: sending } = useSendToQuote(visit);
  const [busy, setBusy] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  if (visitQ.isPending || !uid) return <><Skeleton className="h-8 w-56" /><Skeleton className="mt-4 h-48 w-full" /></>;
  if (!visit) {
    return (
      <>
        <Head title="Visit not found" back={{ to: "/installer/visits", label: "My visits" }} />
        <Card><EmptyState icon={ClipboardList} title="This visit isn't assigned to you" action={<ButtonLink to="/installer/visits">Back to my visits</ButtonLink>}>
          Ask the office to assign it to you if you are doing it.
        </EmptyState></Card>
      </>
    );
  }

  const mark = async (status: "done" | "no_show") => {
    if (formOpen) return; // the buttons are disabled too: an open, unsaved opening must not be lost
    const measured = m.data?.length ?? 0;
    setBusy(status);
    const before = { status: visit.status, completed_at: visit.completed_at };
    try {
      let sent: Awaited<ReturnType<typeof send>> = null;
      if (status === "done" && measured > 0) {
        sent = await send({ quiet: true });
        // send() already showed why; keep the visit open so the measurements are not stranded
        if (!sent) return;
      }
      await updateVisit(visit.id, { status, completed_at: status === "done" ? new Date().toISOString() : null });
      void qc.invalidateQueries({ queryKey: ["visits"] });
      void qc.invalidateQueries({ queryKey: visitKeys.detail(visit.id) });
      toast.show({
        title: status === "done" ? "Visit marked done" : "Marked as no-show",
        description: status === "done" ? (sent ? `Measurements are on ${sent.quote_number}.` : measured === 0 ? "No openings were measured." : undefined) : "The office will call the customer to rebook.",
        action: { label: "Undo", onClick: () => { void updateVisit(visit.id, before).then(() => qc.invalidateQueries({ queryKey: ["visits"] })).catch((e) => toast.show({ tone: "error", title: errorText(e) })); } }
      });
    } catch (e) {
      toast.show({ tone: "error", title: "Could not update the visit", description: errorText(e) });
    } finally { setBusy(null); }
  };

  const active = ACTIVE(visit);
  return (
    <>
      <Head back={{ to: "/installer", label: "Today's route" }} eyebrow={`${relativeDayLabel(visit.scheduled_date)} · ${SLOT_LABEL[visit.slot as Slot]}`} title={contact?.name ?? "Customer"} />
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-2"><StatusPill status={visit.status} />{visit.is_sample ? <SampleDataLabel /> : null}</div>
        <AddressLine address={contact?.address} className="mt-2" />
        <NeedsChips needs={contact?.needs} className="mt-2" />
        {contact?.request_notes ? <p className="mt-2 text-[14px] text-body">“{contact.request_notes}”</p> : null}
        {visit.notes && visit.notes !== contact?.request_notes ? <p className="mt-2 text-[14px] text-body">{visit.notes}</p> : null}
        <ContactActions name={contact?.name} phone={contact?.phone} address={contact?.address} lat={contact?.lat} lng={contact?.lng} className="mt-3" />
      </Card>

      <VisitWork visit={visit} uid={staff?.id ?? null} editable={visit.status !== "cancelled"} onEditingChange={setFormOpen} />

      <Card className="mt-4 grid gap-2 p-4">
        {active ? (
          <>
            {formOpen ? <p className="text-[14px] font-medium text-body" role="status">Save or cancel the opening you are measuring first.</p> : null}
            <Button variant="primary" size="lg" icon={CheckCircle2} loading={busy === "done"} disabled={!!busy || formOpen || m.isPending || sending} onClick={() => void mark("done")}>
              {(m.data?.length ?? 0) > 0 ? "Mark done and send to quote" : "Mark done"}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button icon={Send} loading={sending && !busy} disabled={!m.data?.length || !!busy || formOpen || sending} onClick={() => void send()}>Send to quote</Button>
              <Button variant="ghost" icon={UserX} loading={busy === "no_show"} disabled={!!busy || formOpen} onClick={() => void mark("no_show")}>No-show</Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-[14.5px] text-body">This visit is <strong>{visit.status === "no_show" ? "a no-show" : visit.status}</strong>. Added more openings? Send them to the quote.</p>
            {formOpen ? <p className="text-[14px] font-medium text-body" role="status">Save or cancel the opening you are measuring first.</p> : null}
            <Button icon={Send} loading={sending} disabled={!m.data?.length || formOpen} onClick={() => void send()}>Send to quote</Button>
          </>
        )}
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------ Installs */

function JobRow({ job }: { job: Job }) {
  return (
    <Link to={`/installer/jobs/${job.id}`} className="card flex min-h-[64px] items-center gap-3 p-3 no-underline hover:border-line-strong">
      <Wrench className="size-5 shrink-0 text-muted" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink tnum">{job.number}</span>
        <span className="block text-[13.5px] text-muted">{job.install_date ? `Install ${relativeDayLabel(job.install_date)}` : "Install date to confirm"}</span>
      </span>
      <StatusPill status={job.stage} />
      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}

export function InstallerJobsPage() {
  const uid = useMe();
  const jobsQ = useMyJobs(uid);
  const jobs = jobsQ.data ?? [];
  return (
    <>
      <Head title="My installs" />
      {jobsQ.isPending ? <Card className="p-4"><ListSkeleton rows={3} /></Card> : !jobs.length ? (
        <Card><EmptyState icon={Wrench} title="No installs assigned">Installs scheduled for you appear here with the job's tasks and address. Get the customer's signature when it's done.</EmptyState></Card>
      ) : <ul className="grid gap-2">{jobs.map((j) => <li key={j.id}><JobRow job={j} /></li>)}</ul>}
    </>
  );
}

export function InstallerJobPage() {
  const { jobId } = useParams();
  const uid = useMe();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useJob(jobId);
  const pad = useRef<SignaturePadHandle>(null);
  const [signer, setSigner] = useState("");
  const [notes, setNotes] = useState("");
  const [empty, setEmpty] = useState(true);
  const [snag, setSnag] = useState(false);
  const [busy, setBusy] = useState(false);

  if (q.isPending || !uid) return <><Skeleton className="h-8 w-56" /><Skeleton className="mt-4 h-48 w-full" /></>;
  const d = q.data && q.data.job.assigned_installer === uid ? q.data : null;
  if (!d) {
    return (
      <>
        <Head title="Install not found" back={{ to: "/installer/jobs", label: "My installs" }} />
        <Card><EmptyState icon={Wrench} title="This install isn't assigned to you" action={<ButtonLink to="/installer/jobs">Back to my installs</ButtonLink>}>Ask the office to assign it to you if you are doing it.</EmptyState></Card>
      </>
    );
  }
  const { job, tasks, customer, property, signatureUrl } = d;
  const signed = !!job.signature_path;

  const finish = async () => {
    const blob = await pad.current?.toBlob();
    if (!blob || signer.trim().length < 2) return;
    setBusy(true);
    try {
      await signOffJob({ jobId: job.id, png: blob, signedBy: signer, notes: notes.trim() ? [job.notes, notes.trim()].filter(Boolean).join("\n") : null, snagging: snag });
      void qc.invalidateQueries({ queryKey: ["visits"] });
      toast.show({ title: snag ? "Signed off with snags" : "Install signed off", description: snag ? "The office will book the follow-up." : "The office can close the job and take the balance." });
    } catch (e) { toast.show({ tone: "error", title: "Could not save the sign-off", description: errorText(e) }); } finally { setBusy(false); }
  };

  return (
    <>
      <Head back={{ to: "/installer/jobs", label: "My installs" }} eyebrow={job.install_date ? `Install ${relativeDayLabel(job.install_date)}` : "Install"} title={job.number} />
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-2"><StatusPill status={job.stage} />{job.is_sample ? <SampleDataLabel /> : null}</div>
        <p className="mt-2 text-[18px] font-bold text-ink">{customer?.name ?? "Customer"}</p>
        <AddressLine address={property?.address} className="mt-1" />
        {job.notes ? <p className="mt-2 whitespace-pre-line text-[14px] text-body">{job.notes}</p> : null}
        <ContactActions name={customer?.name} phone={customer?.phone} address={property?.address} lat={property?.lat} lng={property?.lng} className="mt-3" />
      </Card>
      <Card as="section" className="mb-4" aria-labelledby="ij-tasks">
        <CardHeader id="ij-tasks" eyebrow="Checklist" title="Tasks" />
        <div className="px-4 pb-3">
          {tasks.length ? tasks.map((t) => (
            <Checkbox key={t.id} label={t.title} checked={!!t.done_at} disabled={signed}
              onChange={(e) => { void setTaskDone(t, e.target.checked, uid ?? null).then(() => qc.invalidateQueries({ queryKey: visitKeys.job(job.id) })).catch((er) => toast.show({ tone: "error", title: errorText(er) })); }} />
          )) : <p className="pb-2 text-[14px] text-muted">No tasks on this job. The office adds them from the Jobs screen.</p>}
        </div>
      </Card>
      <Card as="section" aria-labelledby="ij-sign">
        <CardHeader id="ij-sign" eyebrow="Sign-off" title="Customer signature" />
        <div className="grid gap-3 px-4 pb-4">
          {signed ? (
            <>
              {signatureUrl ? <img src={signatureUrl} alt={`Signature of ${job.signed_by_name ?? "the customer"}`} className="w-full rounded-[12px] border border-line bg-white" /> : null}
              <p className="text-[14.5px] text-body">Signed by <strong>{job.signed_by_name}</strong>{job.signed_at ? ` on ${formatDay(job.signed_at)}` : ""}.</p>
            </>
          ) : (
            <>
              <Field label="Customer's name" required><Input value={signer} onChange={(e) => setSigner(e.target.value)} autoComplete="off" /></Field>
              <SignaturePad ref={pad} label="Customer signature box" onChange={setEmpty} />
              <Field label="Notes" optional><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything left to fix?" /></Field>
              <Checkbox label="Something still needs fixing (snagging)" checked={snag} onChange={(e) => setSnag(e.target.checked)} />
              <Button variant="primary" size="lg" icon={PenLine} loading={busy} disabled={empty || signer.trim().length < 2} onClick={() => void finish()}>
                {snag ? "Sign off with snags" : "Mark installed and sign off"}
              </Button>
            </>
          )}
        </div>
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------ Me */

export function InstallerMePage() {
  const { user } = useSession();
  const { staff, role } = useStaff();
  const [theme, , toggle] = useTheme();
  return (
    <>
      <Head title="My account" />
      <Card className="p-5">
        <p className="font-head text-[18px] font-bold text-ink">{displayName(staff, user)}</p>
        <p className="text-muted">{user?.email}</p>
        <p className="mt-1 text-muted">{role ? ROLE_LABEL[role] : ""}</p>
        <div className="mt-5 grid gap-2">
          <Button variant="secondary" icon={theme === "dark" ? Sun : Moon} onClick={toggle}>{theme === "dark" ? "Light mode" : "Dark mode"}</Button>
          <Button variant="ghost" icon={LogOut} onClick={() => void signOut()}>Sign out</Button>
        </div>
      </Card>
    </>
  );
}
