import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { ListChecks, Plus, Trash2 } from "lucide-react";
import { Button, Card, CardHeader, EmptyState, IconButton, Input, Select, useToast } from "@/components/ui";
import { SPRING, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { addTask, deleteTask, errText, restoreTask, updateTask, type JobDetail, type JobTask } from "./api";
import { isPast, relDay } from "./dates";

/** job_tasks: tick off, add (title + optional due date + who), remove with Undo. Installers tick the same list on their phone. */
export function TasksCard({ detail, names, staff, editable, uid }: {
  detail: JobDetail; names: Record<string, string>; staff: { id: string; name: string }[]; editable: boolean; uid: string | null;
}) {
  const { job, tasks } = detail;
  const qc = useQueryClient();
  const toast = useToast();
  const reduced = useReducedMotion();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [who, setWho] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["jobs"] }); };
  const patchLocal = (fn: (t: JobTask[]) => JobTask[]) =>
    qc.setQueriesData<JobDetail | null>({ queryKey: ["jobs", "detail"] }, (old) => (old && old.job.id === job.id ? { ...old, tasks: fn(old.tasks) } : old));

  const toggle = async (t: JobTask, done: boolean) => {
    const patch = { done_at: done ? new Date().toISOString() : null, done_by: done ? uid : null };
    patchLocal((l) => l.map((x) => (x.id === t.id ? { ...x, ...patch } : x)));
    try { await updateTask(t.id, patch); } catch (e) { toast.show({ title: "Could not update the task", description: errText(e), tone: "error" }); } finally { refresh(); }
  };
  const add = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      await addTask(job.id, title, (tasks.at(-1)?.position ?? 0) + 1, { due_date: due || null, assigned_to: who || null });
      setTitle(""); setDue(""); setWho("");
    } catch (e) { toast.show({ title: "Could not add the task", description: errText(e), tone: "error" }); } finally { setBusy(false); refresh(); }
  };
  const remove = async (t: JobTask) => {
    patchLocal((l) => l.filter((x) => x.id !== t.id));
    try {
      await deleteTask(t.id);
      toast.show({ title: `Task removed`, description: t.title, tone: "info", action: { label: "Undo", onClick: () => { void restoreTask(t).catch((e) => toast.show({ title: "Could not undo", description: errText(e), tone: "error" })).finally(refresh); } } });
    } catch (e) { toast.show({ title: "Could not remove the task", description: errText(e), tone: "error" }); } finally { refresh(); }
  };

  const done = tasks.filter((t) => t.done_at).length;
  return (
    <Card as="section" aria-labelledby="job-tasks">
      <CardHeader id="job-tasks" eyebrow="Checklist" title="Tasks" actions={tasks.length ? <span className="text-[13.5px] font-semibold text-muted tnum">{done}/{tasks.length} done</span> : undefined} />
      {tasks.length ? (
        <>
          <div className="mx-5 mb-2 h-1.5 overflow-hidden rounded-pill bg-surface-2" aria-hidden>
            <motion.div className="h-full origin-left rounded-pill bg-sky" initial={false} animate={{ scaleX: tasks.length ? done / tasks.length : 0 }} transition={reduced ? { duration: 0 } : SPRING} />
          </div>
          <ul className="px-3 pb-2">
            <AnimatePresence initial={false}>
              {tasks.map((t) => (
                <motion.li key={t.id} layout={!reduced} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={reduced ? { duration: 0.12 } : SPRING}
                  className="flex items-start gap-3 rounded-[10px] px-2 hover:bg-surface-2">
                  <label className="flex min-h-touch flex-1 cursor-pointer items-start gap-3 py-2.5">
                    <input type="checkbox" className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[#0E6F9C]" checked={Boolean(t.done_at)} disabled={!editable}
                      onChange={(e) => void toggle(t, e.target.checked)} />
                    <span className="grid gap-0.5">
                      <span className={cn("text-[15px] font-medium", t.done_at ? "text-muted line-through" : "text-ink")}>{t.title}</span>
                      <span className="text-[13px] text-muted">
                        {[
                          t.due_date ? <span key="d" className={cn(!t.done_at && isPast(t.due_date) && "font-semibold text-error dark:text-[#F2877E]")}>Due {relDay(t.due_date, true)}</span> : null,
                          t.assigned_to ? <span key="a">{names[t.assigned_to] ?? "Staff"}</span> : null,
                          t.done_at ? <span key="b">Done{t.done_by ? ` by ${names[t.done_by] ?? "staff"}` : ""}</span> : null
                        ].filter(Boolean).reduce<ReactNode[]>((a, n, i) => (i ? [...a, " · ", n] : [n]), [])}
                      </span>
                    </span>
                  </label>
                  {editable ? <IconButton icon={Trash2} label={`Remove task: ${t.title}`} className="text-muted" onClick={() => void remove(t)} /> : null}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </>
      ) : (
        <EmptyState compact icon={ListChecks} title="No tasks on this job yet">
          {editable ? "Add what has to happen before the install, for example ordering the glass or booking the van." : "Tasks added by the office show here."}
        </EmptyState>
      )}
      {editable ? (
        <form className="grid gap-2 border-t border-line px-5 py-4 md:grid-cols-[1fr_150px_170px_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); void add(); }}>
          <label className="grid gap-1.5 text-[14px] font-semibold text-ink">New task
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What needs doing?" maxLength={200} />
          </label>
          <label className="grid gap-1.5 text-[14px] font-semibold text-ink">Due <span className="sr-only">(optional)</span>
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
          <label className="grid gap-1.5 text-[14px] font-semibold text-ink">Who <span className="sr-only">(optional)</span>
            <Select value={who} onChange={(e) => setWho(e.target.value)} className="font-normal">
              <option value="">Anyone</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </label>
          <Button type="submit" icon={Plus} loading={busy} disabled={!title.trim()}>Add task</Button>
        </form>
      ) : null}
    </Card>
  );
}
