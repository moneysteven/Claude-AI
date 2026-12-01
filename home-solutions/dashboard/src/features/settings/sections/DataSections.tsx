// Sample data switch and backups.
// Sample data: off by default. On = load_sample_data() (owner only) adds rows flagged is_sample and
// named "Sample data · …", labelled "Sample data" on every screen; Off = clear_sample_data() removes
// every sample row (and its audit entries). Turning it off deletes rows, so it asks first.
// Backups: everything the owner can read, downloaded in the browser as one JSON file or one CSV per
// table. Nothing is uploaded anywhere. PIN hashes (staff_pins) can never be read, by design.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DatabaseBackup, Download, FileJson, FileSpreadsheet, FlaskConical } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, SampleDataLabel, Skeleton, Table, TBody, Td, Th, THead, Tr, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatNumber, jamaicaDateKey } from "@/lib/format";
import { download, csvRows } from "@/features/reports/export";
import { BACKUP_TABLES, errText, invalidateSettings, readTable, setSampleData, useSettingsRow, type BackupTable } from "../api";
import { SectionHeader } from "../SettingsForm";

/* ---------------------------------------------------------------- sample data */

export function SampleDataSection() {
  const q = useSettingsRow();
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const on = Boolean(q.data?.sample_data_enabled);

  const refreshAll = () => { invalidateSettings(qc); void qc.invalidateQueries(); };
  async function turn(next: boolean) {
    setBusy(true);
    try {
      await setSampleData(next);
      await q.refetch();
      refreshAll();
      setConfirmOff(false);
      toast.show(next
        ? { title: "Sample data switched on", description: "Every sample record is labelled “Sample data”.", action: { label: "Undo", onClick: () => void turn(false) } }
        : { title: "Sample data removed", description: "Only your real records are left." });
    } catch (err) {
      toast.show({ title: next ? "Sample data not loaded" : "Sample data not removed", description: errText(err), tone: "error" });
    } finally { setBusy(false); }
  }

  return (
    <>
      <SectionHeader />
      <Card as="section" aria-labelledby="sd-h">
        <CardHeader id="sd-h" title="Sample data" eyebrow="For training and trying things out" actions={on ? <SampleDataLabel /> : <Badge tone="neutral">Off</Badge>} />
        <CardBody className="grid gap-5">
          {q.isPending ? <Skeleton className="h-16 w-full" /> : (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-line p-4">
              <div className="grid max-w-2xl gap-1">
                <span id="sd-label" className="font-semibold text-ink">Show sample data</span>
                <span id="sd-desc" className="text-[14px] text-muted">
                  Adds example quotes, visits, jobs, sales and website activity using your real catalogue, each named “Sample data · …” and labelled on every screen.
                  Real receipts and quote numbers are never affected. Off by default; switch it off before you start trading.
                </span>
              </div>
              <button type="button" role="switch" aria-checked={on} aria-labelledby="sd-label" aria-describedby="sd-desc" disabled={busy}
                onClick={() => (on ? setConfirmOff(true) : void turn(true))}
                className={cn("relative inline-flex h-[32px] w-[56px] shrink-0 items-center rounded-pill border transition-colors duration-200 disabled:opacity-60",
                  "after:absolute after:-inset-[6px] after:content-['']", on ? "border-sky-ink bg-sky-ink" : "border-line-strong bg-surface-2")}>
                <span aria-hidden className={cn("ml-[3px] size-6 rounded-full bg-white shadow-card transition-transform duration-200 ease-out", on && "translate-x-[24px]")} />
                <span className="sr-only">{on ? "On" : "Off"}</span>
              </button>
            </div>
          )}
          <p className="flex items-center gap-2 text-[13.5px] text-muted"><FlaskConical className="size-4" aria-hidden />
            {on ? "Sample data is ON. Reports and the Today screen include it, clearly labelled." : "Sample data is off. Everything you see is real."}</p>
        </CardBody>
      </Card>
      <ConfirmDialog open={confirmOff} onCancel={() => setConfirmOff(false)} onConfirm={() => void turn(false)} busy={busy}
        title="Delete all sample data?" description="Every record named “Sample data · …” is removed for good. Your real quotes, sales and customers are not touched."
        confirmLabel="Delete sample data" />
    </>
  );
}

/* ---------------------------------------------------------------- backups */

type Status = { state: "idle" | "busy" | "done" | "error"; rows?: number; error?: string };
const LABEL = (t: string) => t.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return "﻿" + csvRows([cols, ...rows.map((r) => cols.map((c) => { const v = r[c]; return v !== null && typeof v === "object" ? JSON.stringify(v) : v; }))]);
}

export function BackupsSection() {
  const toast = useToast();
  const [status, setStatus] = useState<Partial<Record<BackupTable, Status>>>({});
  const [all, setAll] = useState<{ busy: boolean; done: number }>({ busy: false, done: 0 });
  const stamp = () => jamaicaDateKey();

  async function fullBackup() {
    setAll({ busy: true, done: 0 });
    const out: Record<string, unknown> = { exported_at_utc: new Date().toISOString(), exported_on_jamaica_date: jamaicaDateKey(), exported_at_jamaica: new Date().toLocaleString("en-JM", { timeZone: "America/Jamaica", dateStyle: "medium", timeStyle: "short" }), note: "Home Solutions backup: every table the owner can read. Counter PIN hashes are never exported.", tables: {} };
    const tables = out.tables as Record<string, unknown>;
    const failed: string[] = [];
    let i = 0;
    for (const t of BACKUP_TABLES) {
      setStatus((s) => ({ ...s, [t]: { state: "busy" } }));
      try {
        const rows = await readTable(t);
        tables[t] = rows;
        setStatus((s) => ({ ...s, [t]: { state: "done", rows: rows.length } }));
      } catch (err) {
        failed.push(t);
        setStatus((s) => ({ ...s, [t]: { state: "error", error: errText(err) } }));
      }
      setAll({ busy: true, done: ++i });
    }
    download(`home-solutions-backup-${stamp()}.json`, new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }));
    setAll({ busy: false, done: i });
    toast.show(failed.length
      ? { title: "Backup downloaded with gaps", description: `Could not read: ${failed.map(LABEL).join(", ")}.`, tone: "warning" }
      : { title: "Backup downloaded", description: "Keep it somewhere safe, e.g. a USB drive or your email." });
  }

  async function oneCsv(t: BackupTable) {
    setStatus((s) => ({ ...s, [t]: { state: "busy" } }));
    try {
      const rows = await readTable(t);
      setStatus((s) => ({ ...s, [t]: { state: "done", rows: rows.length } }));
      if (!rows.length) { toast.show({ title: `${LABEL(t)} is empty`, tone: "info", description: "Nothing to download yet." }); return; }
      download(`home-solutions-${t}-${stamp()}.csv`, new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
    } catch (err) {
      setStatus((s) => ({ ...s, [t]: { state: "error", error: errText(err) } }));
      toast.show({ title: `${LABEL(t)} not downloaded`, description: errText(err), tone: "error" });
    }
  }

  return (
    <>
      <SectionHeader primary={<Button variant="primary" icon={FileJson} loading={all.busy} onClick={fullBackup}>
        {all.busy ? `Reading ${all.done + 1} of ${BACKUP_TABLES.length}…` : "Download full backup"}</Button>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Card as="section" aria-labelledby="bk-h">
          <CardHeader id="bk-h" title="What a backup contains" eyebrow="Free · stays on your computer" />
          <CardBody className="grid gap-2 text-[14.5px]">
            <p><strong className="text-ink">Full backup (JSON)</strong>: every record you can see in all {BACKUP_TABLES.length} tables, in one file. Use it to keep a copy or to move to another system.</p>
            <p><strong className="text-ink">One table (CSV)</strong>: opens in Excel, Google Sheets or Numbers.</p>
            <p className="text-muted">Download one regularly (for example every Friday) and keep it off this computer too.</p>
          </CardBody>
        </Card>
        <Card as="section" aria-labelledby="bt-h">
          <CardHeader id="bt-h" title="Tables" eyebrow="Download one at a time as CSV" />
          <CardBody>
            {!BACKUP_TABLES.length ? <EmptyState compact icon={DatabaseBackup} title="No tables" /> : (
              <Table caption="Tables you can download" className="relative -mx-5 w-[calc(100%+40px)]">
                <THead><Tr><Th>Table</Th><Th numeric>Rows</Th><Th><span className="sr-only">Download</span></Th></Tr></THead>
                <TBody>
                  {BACKUP_TABLES.map((t) => {
                    const st = status[t];
                    return (
                      <Tr key={t}>
                        <Td className="font-semibold text-ink">{LABEL(t)}{st?.state === "error" ? <span className="block text-[12.5px] font-normal text-error">{st.error}</span> : null}</Td>
                        <Td numeric>{st?.state === "done" ? formatNumber(st.rows ?? 0) : st?.state === "busy" ? "Reading…" : "—"}</Td>
                        <Td className="text-right">
                          <Button size="sm" variant="ghost" icon={st?.state === "done" ? Download : FileSpreadsheet} loading={st?.state === "busy"} onClick={() => void oneCsv(t)}>CSV</Button>
                        </Td>
                      </Tr>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
