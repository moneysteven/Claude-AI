import { useState } from "react";
import { AlertTriangle, CloudUpload, RefreshCw, WifiOff } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, Money, RelativeTime, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useOnline, useQueue } from "@/features/counter/data";
import { discardQueued, retryAtChargedPrice, retryQueued } from "@/features/counter/queue";
import { isPriceMismatch, type QueuedSale } from "@/features/counter/types";

const plural = (n: number) => `${n} ${n === 1 ? "sale" : "sales"}`;

/** "Offline – N sales waiting to sync" (brief §4). Hidden when online with nothing waiting. */
export function OfflinePill({ className }: { className?: string }) {
  const online = useOnline();
  const { pending, parked, syncing } = useQueue();
  const n = pending.length;
  if (online && n === 0 && parked.length === 0) return null;
  const text = !online
    ? `Offline – ${n === 0 ? "sales will wait on this device" : `${plural(n)} waiting to sync`}`
    : n > 0 ? `${syncing ? "Syncing" : "Online –"} ${plural(n)} waiting to sync`
    : `${plural(parked.length)} ${parked.length === 1 ? "needs" : "need"} attention`;
  const tone = !online ? "bg-warning-bg text-warning border-[#E8C77A] dark:bg-[#9A5B00]/25 dark:text-[#F0B44C] dark:border-[#9A5B00]"
    : parked.length && !n ? "bg-error-bg text-error border-[#F3B8B2] dark:bg-[#B42318]/25 dark:text-[#F2877E] dark:border-[#B42318]"
    : "bg-sky-tint text-sky-ink border-[#B9E2F5] dark:bg-accent-tint dark:text-sky-hover dark:border-[#0E6F9C]";
  const Icon = !online ? WifiOff : parked.length && !n ? AlertTriangle : CloudUpload;
  return (
    <span role="status" aria-live="polite" data-testid="offline-pill"
      className={cn("inline-flex min-h-9 items-center gap-2 rounded-pill border px-3.5 text-[14px] font-semibold tnum", tone, className)}>
      <Icon className={cn("size-4 shrink-0", online && n > 0 && syncing && "animate-pulse")} aria-hidden />
      {text}
    </span>
  );
}

/** A price changed while the sale waited offline: the money was taken at the old price, so it must be recorded at it. */
function errorText(s: QueuedSale, canSetPrice: boolean) {
  if (!isPriceMismatch(s.last_error)) return s.last_error;
  return canSetPrice
    ? "A price changed while this sale waited offline. Record it at the price the customer paid."
    : "A price changed while this sale waited offline. Ask a manager to record it at the price the customer paid; don't remove it.";
}

/** The sales waiting on this device, with Sync now and (for refused ones) Retry / Remove. */
export function QueueCard({ branchId, canSetPrice = false }: { branchId: string; canSetPrice?: boolean }) {
  const online = useOnline();
  const toast = useToast();
  const { list, pending, syncing, syncNow } = useQueue();
  const [removing, setRemoving] = useState<QueuedSale | null>(null);
  const mine = list.filter((s) => s.branch_id === branchId);
  if (!mine.length) return null;
  const sync = async () => {
    const o = await syncNow();
    if (o.synced.length) toast.show({ title: `${plural(o.synced.length)} synced`, description: "Recorded once each; stock updated at the branch." });
    else if (o.offline) toast.show({ title: "Still offline", description: "They'll sync by themselves when the connection is back.", tone: "info" });
  };
  return (
    <Card as="section" aria-labelledby="queue-h">
      <CardHeader id="queue-h" eyebrow="This device" title="Waiting to sync"
        actions={<Button size="sm" variant="secondary" icon={RefreshCw} loading={syncing} disabled={!online || pending.length === 0} onClick={() => void sync()}>Sync now</Button>} />
      <CardBody className="grid gap-2">
        <ul className="divide-y divide-line">
          {mine.map((s) => (
            <li key={s.client_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="font-semibold text-ink"><Money value={s.receipt.total} /> · {s.receipt.lines.length} {s.receipt.lines.length === 1 ? "item" : "items"}</p>
                <p className="text-[13px] text-muted">Made <RelativeTime value={s.created_at} />{s.last_error ? <> · <span className="text-error dark:text-[#F2877E]">{errorText(s, canSetPrice)}</span></> : null}</p>
              </div>
              {s.status === "error" ? (
                <div className="flex flex-wrap gap-1.5">
                  {isPriceMismatch(s.last_error) && canSetPrice
                    ? <Button size="sm" variant="secondary" onClick={() => void retryAtChargedPrice(s.client_id).then(() => syncNow())}>Record at price charged</Button>
                    : <Button size="sm" variant="secondary" onClick={() => void retryQueued(s.client_id).then(() => syncNow())}>Retry</Button>}
                  <Button size="sm" variant="ghost" onClick={() => setRemoving(s)}>Remove</Button>
                </div>
              ) : <Badge tone="warning" dot>Waiting</Badge>}
            </li>
          ))}
        </ul>
        <p className="text-[13px] text-muted">Each sale has its own id, so it is recorded once even if it is sent twice.</p>
      </CardBody>
      <ConfirmDialog open={Boolean(removing)} onCancel={() => setRemoving(null)} title="Remove this sale from the device?"
        description={<>The database refused it ({removing ? errorText(removing, canSetPrice) : ""}). Removing it means it will <strong>not</strong> be recorded. Give back any money taken for it.</>}
        confirmLabel="Remove sale" onConfirm={() => { if (removing) void discardQueued(removing.client_id); setRemoving(null); }} />
    </Card>
  );
}
