import { useEffect, useRef, useState, type FormEvent } from "react";
import { CameraOff, Keyboard } from "lucide-react";
import { Button, Drawer, Field, Input } from "@/components/ui";

/**
 * Barcode scanner: free ZXing (@zxing/browser) on the device camera, loaded only when opened.
 * Manual entry is always there as the fallback (no camera, permission refused, damaged label).
 * A USB / Bluetooth scanner needs none of this: it types into the search box and presses Enter.
 */
export function ScannerDrawer({ open, onClose, onCode }: { open: boolean; onClose: () => void; onCode: (code: string) => boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"starting" | "scanning" | "unavailable">("starting");
  const [why, setWhy] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [last, setLast] = useState<{ code: string; ok: boolean } | null>(null);
  const onCodeRef = useRef(onCode);
  useEffect(() => { onCodeRef.current = onCode; });

  useEffect(() => {
    if (!open) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    let lastCode = "";
    let lastAt = 0;
    setState("starting"); setWhy(null); setLast(null);
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setState("unavailable"); setWhy("This device or browser has no camera access."); return; }
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        // wait for the drawer to mount the <video>
        for (let i = 0; i < 20 && !video.current; i++) await new Promise((r) => setTimeout(r, 25));
        if (cancelled || !video.current) return;
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } } }, video.current, (result) => {
          if (!result) return;
          const code = result.getText();
          const now = Date.now();
          if (code === lastCode && now - lastAt < 2000) return; // same label still in view
          lastCode = code; lastAt = now;
          const ok = onCodeRef.current(code);
          setLast({ code, ok });
          if (ok && "vibrate" in navigator) navigator.vibrate?.(40);
        });
        if (cancelled) { controls.stop(); return; }
        stop = () => controls.stop();
        setState("scanning");
      } catch (err) {
        if (cancelled) return;
        const name = (err as Error)?.name;
        setState("unavailable");
        setWhy(name === "NotAllowedError" ? "Camera permission was refused. Allow the camera in the browser, or type the code below."
          : name === "NotFoundError" || name === "OverconstrainedError" ? "No camera found on this device. Type the code below."
          : "The camera could not start. Type the code below.");
      }
    })();
    return () => { cancelled = true; stop?.(); };
  }, [open]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const c = manual.trim();
    if (!c) return;
    const ok = onCode(c);
    setLast({ code: c, ok });
    if (ok) setManual("");
  };

  return (
    <Drawer open={open} onClose={onClose} title="Scan barcode" width={480}
      footer={<Button variant="secondary" onClick={onClose}>Done</Button>}>
      <div className="grid gap-4">
        <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-navy">
          {state !== "unavailable" ? (
            <video ref={video} className="size-full object-cover" muted playsInline aria-label="Camera preview" />
          ) : (
            <div className="grid size-full place-items-center p-6 text-center text-[14.5px] text-white">
              <div className="grid justify-items-center gap-2"><CameraOff className="size-8" aria-hidden />{why}</div>
            </div>
          )}
          {state === "scanning" ? <span className="pointer-events-none absolute inset-x-[12%] top-1/2 h-0.5 -translate-y-1/2 bg-sky" aria-hidden /> : null}
          {state === "starting" ? <p className="absolute inset-x-0 bottom-3 text-center text-[14px] text-white">Starting camera…</p> : null}
        </div>
        <p role="status" aria-live="polite" className="min-h-[22px] text-[14.5px]">
          {last ? (last.ok ? <span className="font-semibold text-success-ink dark:text-[#5BC48A]">Added {last.code}. Scan the next item.</span>
            : <span className="font-semibold text-error dark:text-[#F2877E]">No item with code {last.code} at this branch.</span>)
            : state === "scanning" ? <span className="text-muted">Hold the barcode inside the frame.</span> : null}
        </p>
        <form onSubmit={submit} className="grid gap-2">
          <Field label={<span className="inline-flex items-center gap-1.5"><Keyboard className="size-4" aria-hidden /> Type the code instead</span>} hint="Barcode or SKU, then Enter.">
            <Input value={manual} onChange={(e) => setManual(e.target.value)} inputMode="text" autoComplete="off" />
          </Field>
          <Button type="submit" variant="secondary" disabled={!manual.trim()}>Add item</Button>
        </form>
      </div>
    </Drawer>
  );
}
