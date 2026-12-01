import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import { Briefcase, CalendarDays, Hammer, HandCoins, Search, Wallet, X } from "lucide-react";
import { Button, ButtonLink, EmptyState, IconButton, Input, PageHeader, Skeleton, StatTile } from "@/components/ui";
import { useBranch, scopeLabel } from "@/lib/branches";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { entranceDelay } from "@/lib/entrance";
import { riseIn, useReducedMotion } from "@/lib/motion";
import { errText, matchJob, useJobBoard } from "@/features/jobs/api";
import { JobBoard } from "@/features/jobs/JobBoard";
import { ConvertDrawer } from "@/features/jobs/ConvertDrawer";
import { useJobCommands } from "@/features/jobs/commands";
import { thisWeek } from "@/features/jobs/dates";

/** Jobs pipeline (DASHBOARD-BRIEF §4): deposit → production/ordering → ready → install scheduled → installed → snagging → closed. */
export default function JobsPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const focusId = params.get("job");
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);
  const { scope, branches } = useBranch();
  const { role } = useStaff();
  const reduced = useReducedMotion();
  const board = useJobBoard(scope);
  const [converting, setConverting] = useState(false);
  const canConvert = can(role, "quote.convertToJob");

  useJobCommands(canConvert ? [{
    id: "jobs.convert", label: "Convert an accepted quote to a job", group: "Actions", icon: Briefcase, requires: "quote.convertToJob",
    keywords: ["new job", "convert", "accepted"], perform: () => setConverting(true)
  }] : [], [canConvert]);

  useEffect(() => {
    if (text === q) return;
    const t = window.setTimeout(() => setParams((p) => { const n = new URLSearchParams(p); if (text.trim()) n.set("q", text.trim()); else n.delete("q"); return n; }, { replace: true }), 250);
    return () => window.clearTimeout(t);
  }, [text, q, setParams]);

  const all = useMemo(() => board.data ?? [], [board.data]);
  const jobs = useMemo(() => all.filter((j) => matchJob(j, q)), [all, q]);
  const stats = useMemo(() => {
    if (!board.data) return null;
    const open = all.filter((j) => j.stage !== "closed");
    const wk = thisWeek();
    return {
      open: open.length,
      installs: open.filter((j) => j.install_date && j.install_date >= wk.from && j.install_date <= wk.to).length,
      owing: Math.round(open.reduce((a, j) => a + (j.balance !== null && j.balance > 0 ? j.balance : 0), 0) * 100) / 100,
      noDeposit: open.filter((j) => j.stage === "deposit" && j.depositPaid <= 0).length
    };
  }, [board.data, all]);

  const tiles = [
    { label: "Open jobs", value: stats?.open ?? null, icon: Hammer, hint: "Not closed yet" },
    { label: "Installs this week", value: stats?.installs ?? null, icon: CalendarDays, hint: "Mon–Sun, Jamaica time" },
    { label: "Balance due", value: stats?.owing ?? null, icon: Wallet, money: true, hint: "Owing on open jobs" },
    { label: "Waiting for a deposit", value: stats?.noDeposit ?? null, icon: HandCoins, hint: "In Deposit with nothing taken" }
  ];

  return (
    <>
      <PageHeader eyebrow="Pipeline" title="Jobs"
        description={<>From deposit to installed: production, install dates, tasks, photos and balance due · {scopeLabel(scope, branches)}</>}
        primary={canConvert ? <Button variant="primary" icon={Briefcase} onClick={() => setConverting(true)}>Convert accepted quote</Button> : undefined} />

      <div className="mb-6 grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {tiles.map((t, i) => (
          <motion.div key={t.label} variants={riseIn(reduced, entranceDelay())} initial="hidden" animate="show" custom={i}>
            <StatTile label={t.label} value={t.value} icon={t.icon} hint={t.hint} format={t.money ? "money" : "count"} loading={board.isPending} />
          </motion.div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
          <Input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, phone or HS-J-0001" aria-label="Search jobs" className="pl-10 pr-11" />
          {text ? <IconButton icon={X} label="Clear search" className="absolute right-0.5 top-1/2 -translate-y-1/2" onClick={() => setText("")} /> : null}
        </div>
        {can(role, "job.manage") ? (
          <p className="hidden max-w-xl text-[13px] text-muted md:block">
            Drag a card to move it, press <span className="font-semibold text-body">Move to…</span> on the card, or use its Move button (Alt+← / Alt+→ on a focused card). Every move can be undone.
          </p>
        ) : null}
      </div>

      {board.isPending ? (
        <div className="grid auto-cols-[minmax(264px,84vw)] grid-flow-col gap-3 overflow-hidden md:auto-cols-[272px]" aria-busy="true" aria-label="Loading jobs">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="rounded-card border border-line bg-surface-2 p-3">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="mt-2 h-3 w-36" />
              {Array.from({ length: 3 - (i % 3) }, (_, j) => <Skeleton key={j} className="mt-3 h-[150px] w-full rounded-card" />)}
            </div>
          ))}
        </div>
      ) : board.isError ? (
        <div className="card">
          <EmptyState icon={Hammer} title="The jobs could not load">{errText(board.error)}. Check your connection, then reload the page.</EmptyState>
        </div>
      ) : all.length === 0 ? (
        <div className="card">
          <EmptyState icon={Hammer} title="No jobs yet"
            action={<ButtonLink to="/quotes" variant="secondary">Go to Quotes</ButtonLink>}>
            A job starts when a customer accepts a quote. Move the quote to Accepted, then press <strong>Convert accepted quote</strong> here
            (or <strong>Convert to job</strong> on the quote) and take the deposit.
          </EmptyState>
        </div>
      ) : jobs.length === 0 ? (
        <div className="card">
          <EmptyState icon={Search} title={`No jobs match “${q}”`} action={<Button variant="secondary" onClick={() => setText("")}>Clear search</Button>}>
            Check the spelling, or search by the job number (HS-J-0001), the quote number or the last 7 digits of the phone number.
          </EmptyState>
        </div>
      ) : (
        <JobBoard jobs={jobs} canMove={can(role, "job.manage")} focusId={focusId} />
      )}

      {canConvert ? (
        <ConvertDrawer open={converting} onClose={() => setConverting(false)} scope={scope}
          onConverted={(id) => { setConverting(false); setParams((p) => { const n = new URLSearchParams(p); n.set("job", id); return n; }, { replace: true }); }} />
      ) : null}
    </>
  );
}
