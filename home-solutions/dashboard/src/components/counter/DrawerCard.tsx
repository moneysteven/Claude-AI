import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Lock, Wallet } from "lucide-react";
import { Badge, ButtonLink, Card, CardBody, CardHeader, Money, Skeleton, useToast } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { formatJMD, formatTime } from "@/lib/format";
import { useOnline, useOpenDrawer } from "@/features/counter/data";
import { MoneyInput, parseMoney } from "./PaymentFields";
import { navyButton } from "./styles";

/** Cash drawer for the branch: open it with a float (open_cash_drawer); closing is on the End-of-day page. */
export function DrawerCard({ branchId, canClose }: { branchId: string; canClose: boolean }) {
  const { data: drawer, isLoading, error } = useOpenDrawer(branchId);
  const online = useOnline();
  const qc = useQueryClient();
  const toast = useToast();
  const [float, setFloat] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const open = async () => {
    const f = parseMoney(float);
    if (f === null) { setErr("Enter the cash in the drawer to start with (0 if empty)."); return; }
    setBusy(true); setErr(null);
    const { error: e } = await supabase.rpc("open_cash_drawer", { p_branch_id: branchId, p_opening_float: f });
    setBusy(false);
    if (e) { setErr(e.message); return; }
    setFloat("");
    toast.show({ title: "Cash drawer opened", description: `Float ${formatJMD(f)} recorded.` });
    void qc.invalidateQueries({ queryKey: ["cash-drawer"] });
  };

  return (
    <Card as="section" aria-labelledby="drawer-h">
      <CardHeader id="drawer-h" eyebrow="Cash drawer" title={isLoading ? "Checking…" : drawer ? "Drawer open" : "Drawer closed"}
        actions={drawer ? <Badge tone="success" dot>Open</Badge> : !isLoading ? <Badge tone="neutral">Closed</Badge> : null} />
      <CardBody className="grid gap-3">
        {isLoading ? <Skeleton className="h-16 w-full" />
          : error ? <p className="text-[14px] text-muted">Drawer status needs the internet. Sales still work offline.</p>
          : drawer ? (
            <>
              <p className="text-[14.5px] text-body">Opened at <strong className="tnum text-ink">{formatTime(drawer.opened_at)}</strong> with a float of <Money value={drawer.opening_float} strong />.</p>
              {canClose ? <ButtonLink to="/counter/close" variant="secondary" icon={Lock}>Count and close the day</ButtonLink>
                : <p className="text-[13.5px] text-muted">Your branch manager counts and closes the drawer at the end of the day.</p>}
            </>
          ) : (
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void open(); }}>
              <p className="text-[14px] text-muted">Count the float before the first cash sale, so the end-of-day count can be checked.</p>
              <MoneyInput label="Opening float" value={float} onChange={setFloat} error={err} />
              <button type="submit" className={navyButton} disabled={busy || !online}><Wallet className="size-[18px]" aria-hidden />{busy ? "Opening…" : online ? "Open drawer" : "Open drawer (needs internet)"}</button>
            </form>
          )}
      </CardBody>
    </Card>
  );
}
