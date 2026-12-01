import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, FileText, HandCoins, Hammer, MapPin, MessageCircle, Phone } from "lucide-react";
import { Button, ButtonLink, Card, CardHeader, EmptyState, PageHeader, SampleDataLabel, Skeleton, StatusPill } from "@/components/ui";
import { useBranch } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { formatPhone, telHref, whatsappHref } from "@/lib/format";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { vtName } from "@/lib/motion/viewTransition";
import { errText, nextStage, stageLabel, useAssignable, useJobDetail, useStaffNames } from "@/features/jobs/api";
import { useMoveJob } from "@/features/jobs/useMoveJob";
import { useJobCommands } from "@/features/jobs/commands";
import { StageStepper } from "@/features/jobs/StageStepper";
import { MoneyCard } from "@/features/jobs/MoneyCard";
import { TasksCard } from "@/features/jobs/TasksCard";
import { DetailsCard } from "@/features/jobs/DetailsCard";
import { SignOffCard } from "@/features/jobs/SignOffCard";
import { PhotosCard } from "@/features/jobs/PhotosCard";
import { AuditCard } from "@/features/jobs/AuditCard";
import { PaymentDrawer } from "@/features/jobs/PaymentDrawer";

/** Job detail (DASHBOARD-BRIEF §4 Jobs): /jobs/:jobId takes the uuid or the job number (HS-J-0001). */
export default function JobDetailPage() {
  const { jobId = "" } = useParams();
  const idOrNumber = decodeURIComponent(jobId);
  const q = useJobDetail(idOrNumber);
  const { byId } = useBranch();
  const { role, staff } = useStaff();
  const names = useStaffNames().data ?? {};
  const people = useAssignable(q.data?.job.branch_id).data ?? [];
  // A move to Installed (stepper, header button, palette) without the customer's signature opens the sign-off pad instead.
  const [signReq, setSignReq] = useState(0);
  const move = useMoveJob({ onNeedsSignature: () => setSignReq((n) => n + 1) });
  const { hash } = useLocation();
  const reduced = useReducedMotion();
  const [paying, setPaying] = useState(false);
  const d = q.data;
  const canManage = can(role, "job.manage");
  const canTake = can(role, "job.takePayment");
  const canVoid = can(role, "counter.void");
  const seesAudit = can(role, "branch.viewAll"); // owner + manager (audit_log RLS matches)

  const next = d ? nextStage(d.job.stage) : null;
  const goStage = (to: NonNullable<typeof next>, withoutSignature = false) => d && void move({
    id: d.job.id, number: d.job.number, from: d.job.stage, to, withoutSignature,
    stamps: { ready_at: d.job.ready_at, installed_at: d.job.installed_at, closed_at: d.job.closed_at }, signed: Boolean(d.job.signature_path)
  });
  // The board sends "Move to Installed" here as /jobs/<id>#sign-off.
  const loaded = Boolean(d);
  useEffect(() => { if (loaded && hash === "#sign-off") setSignReq((n) => n + 1); }, [loaded, hash]);

  useJobCommands(d ? [
    ...(canTake ? [{ id: "jobs.current.pay", label: `Take a payment on ${d.job.number}`, group: "This job", icon: HandCoins, keywords: ["deposit", "balance", "payment", "pay"], perform: () => setPaying(true) }] : []),
    ...(canManage && next ? [{ id: "jobs.current.next", label: `Move ${d.job.number} to ${stageLabel(next)}`, group: "This job", icon: ArrowRight, keywords: ["stage", "next", "move"], perform: () => goStage(next) }] : [])
  ] : [], [d?.job.id, d?.job.stage, canTake, canManage]);

  if (q.isPending) {
    return (
      <div aria-busy="true" aria-label="Loading job">
        <Skeleton className="h-4 w-32" /><Skeleton className="mt-2 h-8 w-72 max-w-full" /><Skeleton className="mt-6 h-14 w-full rounded-card" />
        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="grid gap-4"><Skeleton className="h-64 rounded-card" /><Skeleton className="h-48 rounded-card" /></div>
          <div className="grid content-start gap-4"><Skeleton className="h-40 rounded-card" /><Skeleton className="h-72 rounded-card" /></div>
        </div>
      </div>
    );
  }
  if (q.isError || !d) {
    return (
      <>
        <PageHeader eyebrow="Jobs" title={q.isError ? "This job could not load" : "Job not found"} />
        <div className="card">
          <EmptyState icon={Hammer} title={q.isError ? errText(q.error) : `There is no job ${idOrNumber} you can open`}
            action={<ButtonLink to="/jobs" variant="secondary">Back to Jobs</ButtonLink>}>
            {q.isError ? "Check your connection, then reload the page." : "Check the job number (HS-J-0001), or ask your manager if it belongs to another branch."}
          </EmptyState>
        </div>
      </>
    );
  }

  const { job, customer, property, quote } = d;
  const branch = byId(job.branch_id);
  const custName = customer?.name || "Customer";
  const wa = customer?.phone ? whatsappHref(customer.phone) : null;
  const tel = customer?.phone ? telHref(customer.phone) : null;
  const primary = canTake
    ? <Button variant="primary" icon={HandCoins} onClick={() => setPaying(true)}>Take payment</Button>
    : undefined;

  const cards = {
    money: <MoneyCard detail={d} names={names} canTake={canTake} canVoid={canVoid} onTake={() => setPaying(true)} />,
    tasks: <TasksCard detail={d} names={names} staff={people} editable={canManage} uid={staff?.id ?? null} />,
    photos: <PhotosCard detail={d} />,
    audit: seesAudit ? <AuditCard detail={d} names={names} /> : null,
    details: <DetailsCard detail={d} staff={people} editable={canManage} />,
    sign: <SignOffCard detail={d} editable={canManage} openSignal={signReq} onInstallWithout={() => goStage("installed", true)} />
  };
  const customerCard = (hid: string) => (
            <Card as="section" aria-labelledby={hid}>
              <CardHeader id={hid} eyebrow="Customer" title={custName}
                actions={customer ? <ButtonLink to={`/customers/${customer.id}`} size="sm" variant="ghost">Profile</ButtonLink> : undefined} />
              <div className="grid gap-2 px-5 pb-5 text-[14.5px]">
                {customer?.phone ? <p className="tnum text-body">{formatPhone(customer.phone)}</p> : <p className="text-muted">No phone on file</p>}
                {property?.address ? <p className="flex items-start gap-1.5 text-body"><MapPin className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />{property.address}{property.parish ? `, ${property.parish}` : ""}</p> : null}
                <div className="mt-1 flex flex-wrap gap-2">
                  {tel ? <a href={tel} className="inline-flex min-h-touch items-center gap-2 rounded-pill border border-line bg-surface px-4 text-[14.5px] font-semibold text-ink hover:bg-surface-2"><Phone className="size-4" aria-hidden />Call</a> : null}
                  {wa ? <a href={wa} target="_blank" rel="noreferrer" className="inline-flex min-h-touch items-center gap-2 rounded-pill border border-line bg-surface px-4 text-[14.5px] font-semibold text-ink hover:bg-surface-2"><MessageCircle className="size-4" aria-hidden />WhatsApp</a> : null}
                  {quote ? <ButtonLink to={`/quotes/${quote.id}`} variant="ghost" icon={FileText}>Quote {quote.number}</ButtonLink> : null}
                </div>
              </div>
            </Card>
  );
  const rise = (i: number, el: ReactNode) => el ? <motion.div variants={riseIn(reduced)} initial="hidden" animate="show" custom={i}>{el}</motion.div> : null;

  return (
    <section style={vtName("job", job.id)} aria-label={`Job ${job.number}`}>
      <PageHeader
        eyebrow={<span className="inline-flex flex-wrap items-center gap-2">Job · {branch?.name ?? "Branch"} {job.is_sample ? <SampleDataLabel /> : null}</span>}
        title={`${job.number} · ${custName}`}
        description={<span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
          <StatusPill status={job.stage} />
          {quote ? <>from <Link to={`/quotes/${quote.id}`} className="font-semibold text-sky-ink underline-offset-2 hover:underline dark:text-sky-hover">{quote.number}</Link></> : null}
        </span>}
        actions={canManage && next ? <Button variant="secondary" iconRight={ArrowRight} onClick={() => goStage(next)}>Move to {stageLabel(next)}</Button> : undefined}
        primary={primary} />

      <div className="mb-6"><StageStepper stage={job.stage} editable={canManage} onMove={(to) => goStage(to)} /></div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 content-start gap-4">
          {rise(0, <div className="xl:hidden">{customerCard("job-cust-m")}</div>)}
          {rise(0, cards.money)}
          {rise(1, cards.tasks)}
          {rise(2, cards.photos)}
          {rise(3, cards.audit)}
        </div>
        <aside className="grid min-w-0 content-start gap-4" aria-label="Customer, schedule and sign-off">
          {rise(1, <div className="hidden xl:block">{customerCard("job-cust")}</div>)}
          {rise(2, cards.details)}
          {rise(3, cards.sign)}
        </aside>
      </div>

      {canTake ? <PaymentDrawer open={paying} onClose={() => setPaying(false)} detail={d} branchName={branch?.shortName ?? "Branch"} /> : null}
    </section>
  );
}
