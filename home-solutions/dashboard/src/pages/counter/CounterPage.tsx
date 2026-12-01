import { useSearchParams } from "react-router-dom";
import { Lock, ScanBarcode, ShoppingCart, WifiOff } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui";
import { ScreenPlaceholder } from "@/components/shell/ScreenPlaceholder";
import { CounterLock } from "@/components/counter/CounterLock";
import { useStaff } from "@/lib/session";
import { can } from "@/lib/permissions";

// PLACEHOLDER (foundation). TODO(CounterPage): POS: search / ZXing barcode scan, qty steppers, customer by phone,
// cash with change / card terminal / bank transfer / Lynk / split, 80mm receipt or WhatsApp receipt,
// offline IndexedDB queue with idempotent client id + "Offline – N sales waiting to sync" pill,
// deposits/balances against a quote/job, CheckmarkDraw on payment success.
// The PIN lock wrapper below is final: keep the page inside <CounterLock>.
export default function CounterPage() {
  const [params] = useSearchParams();
  const { role } = useStaff();
  return (
    <CounterLock initiallyLocked={params.get("lock") === "1"}>
      {({ lock }) => (
        <ScreenPlaceholder title="Counter" eyebrow="Walk-in sales" description="Tiles, bathroom fixtures, kitchen supplies and hardware. Works offline."
          actions={<>
            <Button variant="secondary" icon={Lock} onClick={lock}>Lock counter</Button>
            {can(role, "counter.closeDay") ? <ButtonLink to="/counter/close" variant="secondary">End-of-day close</ButtonLink> : null}
          </>}
          icon={ShoppingCart} emptyTitle="The till is being set up"
          emptyAction={<><Button variant="secondary" icon={ScanBarcode} disabled>Scan barcode</Button></>}
          aside={
            <div className="card p-5">
              <h2 className="flex items-center gap-2 text-[16px] font-bold"><WifiOff className="size-[18px] text-muted" aria-hidden /> No internet? Keep selling.</h2>
              <p className="mt-1.5 text-[14.5px] text-muted">Sales made offline wait on this device and sync once, with no duplicates, as soon as you're back online.</p>
            </div>
          }>
          Search or scan an item, set the quantity, take the payment and print or WhatsApp the receipt. The screen locks itself after 5 minutes without use.
        </ScreenPlaceholder>
      )}
    </CounterLock>
  );
}
