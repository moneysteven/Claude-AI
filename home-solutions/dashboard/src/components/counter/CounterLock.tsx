import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Check, Delete, KeyRound, Lock, LockKeyhole } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useStaff } from "@/lib/session";
import { EASE, DUR, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/cn";

/**
 * Counter PIN lock (DASHBOARD-BRIEF §3): the Counter screen auto-locks after 5 minutes idle;
 * unlocking needs the staff member's own PIN (4–6 digits); 5 wrong tries ⇒ 5-minute lockout.
 *
 * Server: public.verify_my_pin(p_pin) → { ok, reason?: "wrong_pin"|"locked"|"no_pin"|"inactive", attempts_left?, locked_until? }
 *         public.set_my_pin(p_pin) → true   (bcrypt; the DB also counts tries and locks out — it is authoritative)
 * Client: attempts + lockout are ALSO stored locally per staff id, so a reload or a flaky network can't reset them.
 * If the RPC can't be reached the attempt is not counted and the pad explains why.
 */
export const IDLE_MS = 5 * 60_000;
export const MAX_TRIES = 5;
export const LOCKOUT_MS = 5 * 60_000;
const PIN_MIN = 4, PIN_MAX = 6;

interface Store { tries: number; until: number }
const key = (id: string) => `hs:counter-pin:${id}`;
const load = (id: string): Store => { try { return { tries: 0, until: 0, ...JSON.parse(localStorage.getItem(key(id)) ?? "{}") }; } catch { return { tries: 0, until: 0 }; } };
const save = (id: string, s: Store) => { try { localStorage.setItem(key(id), JSON.stringify(s)); } catch { /* ignore */ } };

type Verify = { kind: "ok" } | { kind: "wrong"; left?: number } | { kind: "locked"; until?: number } | { kind: "no_pin" } | { kind: "unavailable"; message: string };

async function verifyPin(pin: string): Promise<Verify> {
  const { data, error } = await supabase.rpc("verify_my_pin", { p_pin: pin });
  if (error) return { kind: "unavailable", message: error.message };
  const r = (data ?? {}) as { ok?: boolean; reason?: string; attempts_left?: number; locked_until?: string };
  if (r.ok) return { kind: "ok" };
  if (r.reason === "locked") return { kind: "locked", until: r.locked_until ? Date.parse(r.locked_until) : undefined };
  if (r.reason === "no_pin") return { kind: "no_pin" };
  if (r.reason === "wrong_pin") return { kind: "wrong", left: r.attempts_left };
  return { kind: "unavailable", message: r.reason === "inactive" ? "Your account isn't active." : "PIN check failed." };
}

async function setPin(pin: string): Promise<string | null> {
  const { error } = await supabase.rpc("set_my_pin", { p_pin: pin });
  return error ? error.message : null;
}

// Lock state is stored per staff id (not only in component state), so leaving the Counter screen and coming
// back, or reloading, can't skip the PIN. The flag is set by lock() and cleared ONLY by unlock(), which the
// pad calls after verify_my_pin returns ok (or a new PIN was saved). Last activity is kept too, so time spent
// away from the Counter counts towards the 5-minute idle lock.
const lockKey = (id: string) => `hs:counter-locked:${id}`;
const activityKey = (id: string) => `hs:counter-activity:${id}`;
const readNum = (k: string) => { try { return Number(localStorage.getItem(k) ?? 0) || 0; } catch { return 0; } };
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } };

export function useIdleLock(staffId: string, ms = IDLE_MS, initiallyLocked = false) {
  const [locked, setLocked] = useState(() => {
    if (initiallyLocked || readNum(lockKey(staffId)) === 1) return true;
    const last = readNum(activityKey(staffId));
    return last > 0 && Date.now() - last >= ms;
  });
  const timer = useRef<number | undefined>(undefined);
  const lastWrite = useRef(0);
  const lock = useCallback(() => { write(lockKey(staffId), "1"); setLocked(true); }, [staffId]);
  const unlock = useCallback(() => {
    write(lockKey(staffId), null);
    write(activityKey(staffId), String(Date.now()));
    setLocked(false);
  }, [staffId]);
  // Persist the lock whenever it is shown (covers the initial idle/?lock=1 cases).
  useEffect(() => { if (locked) write(lockKey(staffId), "1"); }, [locked, staffId]);
  const reset = useCallback(() => {
    const now = Date.now();
    if (now - lastWrite.current > 5000) { lastWrite.current = now; write(activityKey(staffId), String(now)); }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(lock, ms);
  }, [ms, lock, staffId]);
  useEffect(() => {
    if (locked) { window.clearTimeout(timer.current); return; }
    const ev = ["pointerdown", "keydown", "mousemove", "touchstart", "wheel"] as const;
    ev.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => { ev.forEach((e) => window.removeEventListener(e, reset)); window.clearTimeout(timer.current); };
  }, [locked, reset]);
  return { locked, lock, unlock };
}

export function CounterLock({ children, initiallyLocked }: { children: (api: { lock: () => void }) => ReactNode; initiallyLocked?: boolean }) {
  const { staff } = useStaff();
  const { locked, lock, unlock } = useIdleLock(staff?.id ?? "anon", IDLE_MS, initiallyLocked);
  return (
    <>
      {/* Only the Counter content is covered: the sidebar/top bar stay usable so staff can leave. */}
      <div className="relative min-h-[680px]">
        <div aria-hidden={locked || undefined} inert={locked || undefined} className={locked ? "invisible" : undefined}>{children({ lock })}</div>
        <AnimatePresence>{locked ? <PinPad onUnlock={unlock} /> : null}</AnimatePresence>
      </div>
    </>
  );
}

function PinPad({ onUnlock }: { onUnlock: () => void }) {
  const { staff } = useStaff();
  const id = staff?.id ?? "anon";
  const [pin, setPinValue] = useState("");
  const [mode, setMode] = useState<"verify" | "set" | "confirm">("verify");
  const [firstPin, setFirstPin] = useState("");
  const [state, setState] = useState<Store>(() => load(id));
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const reduced = useReducedMotion();
  const lockedOut = state.until > now;
  const padRef = useRef<HTMLDivElement>(null);
  // Move focus into the pad when it appears (after the shell's route-change focus on <main>).
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const a = document.activeElement;
      if (a && a !== document.body && a.id !== "main" && !padRef.current?.contains(a)) return; // don't steal focus from a field the user is in
      padRef.current?.querySelector<HTMLElement>("#pin-title")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!lockedOut) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [lockedOut]);
  useEffect(() => {
    if (state.until && state.until <= now) { const s = { tries: 0, until: 0 }; setState(s); save(id, s); }
  }, [now, state.until, id]);

  const record = (s: Store) => { save(id, s); setState(s); setNow(Date.now()); };

  const submit = useCallback(async () => {
    if (busy || lockedOut || pin.length < PIN_MIN) { if (pin.length < PIN_MIN) setMsg(`Enter at least ${PIN_MIN} digits.`); return; }
    const value = pin;
    setPinValue("");
    if (mode === "set") { setFirstPin(value); setMode("confirm"); setMsg(null); return; }
    setBusy(true);
    try {
      if (mode === "confirm") {
        if (value !== firstPin) { setMode("set"); setFirstPin(""); setMsg("The two PINs didn't match. Choose your PIN again."); return; }
        const err = await setPin(value);
        if (err) { setMode("set"); setMsg(err); return; }
        record({ tries: 0, until: 0 }); onUnlock(); return;
      }
      const r = await verifyPin(value);
      if (r.kind === "ok") { record({ tries: 0, until: 0 }); onUnlock(); return; }
      if (r.kind === "no_pin") { setMode("set"); setMsg(null); return; }
      if (r.kind === "unavailable") { setMsg(`We couldn't check your PIN: ${r.message}`); return; }
      if (r.kind === "locked") { record({ tries: MAX_TRIES, until: r.until ?? Date.now() + LOCKOUT_MS }); setMsg(null); return; }
      const tries = state.tries + 1;
      const left = Math.min(r.left ?? MAX_TRIES - tries, MAX_TRIES - tries);
      if (left <= 0) { record({ tries, until: Date.now() + LOCKOUT_MS }); setMsg(null); return; }
      record({ tries, until: 0 });
      setMsg(`Wrong PIN. ${left} ${left === 1 ? "try" : "tries"} left.`);
    } finally {
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, lockedOut, pin, mode, firstPin, state.tries, onUnlock]);

  const press = (d: string) => {
    if (lockedOut || busy) return;
    setMsg(null);
    setPinValue((p) => (p + d).slice(0, PIN_MAX));
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Only keys meant for the pad: ignore typing in the palette, top-bar search or any other field.
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t && (t.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [role=dialog][aria-modal=true]") || (t as HTMLElement).isContentEditable)) return;
      // A focused pad button already handles Enter/Space through its own click.
      if ((e.key === "Enter" || e.key === " ") && t?.closest("[data-pin-pad] button")) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setPinValue((p) => p.slice(0, -1));
      else if (e.key === "Enter") void submit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const left = Math.max(0, state.until - now);
  const mmss = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}`;
  const keyCls = "grid h-16 place-items-center rounded-card border border-line bg-surface text-[24px] font-head font-bold text-ink tnum transition-colors hover:bg-surface-2 active:bg-accent-tint disabled:opacity-40";
  const title = lockedOut ? "Counter locked" : mode === "set" ? "Choose your counter PIN" : mode === "confirm" ? "Enter the same PIN again" : "Enter your PIN to unlock";
  const sub = lockedOut ? <>Too many wrong tries. Try again in <strong className="tnum text-ink">{mmss}</strong>.</>
    : mode === "verify" ? "The counter locks itself after 5 minutes without use." : `${PIN_MIN} to ${PIN_MAX} digits. Don't share it.`;

  return (
    <motion.div ref={padRef} data-pin-pad role="region" aria-labelledby="pin-title" className="absolute inset-0 z-10 grid place-items-start justify-center pt-4 md:pt-10"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? DUR.reduced : DUR.ui, ease: EASE }}>
      <div className="card w-full max-w-[360px] p-6 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent-tint text-sky-ink dark:text-sky-hover">
          {lockedOut ? <LockKeyhole className="size-6" aria-hidden /> : mode === "verify" ? <Lock className="size-6" aria-hidden /> : <KeyRound className="size-6" aria-hidden />}
        </span>
        <h2 id="pin-title" tabIndex={-1} className="mt-4 text-[20px] font-extrabold outline-none">{title}</h2>
        <p className="mt-1 text-[14.5px] text-muted">{sub}</p>
        <div className="my-5 flex h-4 justify-center gap-3" aria-label={`${pin.length} digits entered`} role="status">
          {Array.from({ length: Math.max(PIN_MIN, pin.length) }, (_, i) => (
            <span key={i} className={cn("size-3.5 rounded-full border-2 transition-colors", i < pin.length ? "border-sky bg-sky" : "border-line-strong")} />
          ))}
        </div>
        <p className="min-h-[22px] text-[14px] font-medium text-error dark:text-[#F2877E]" role="alert">{msg}</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button key={d} type="button" className={keyCls} onClick={() => press(d)} disabled={lockedOut || busy}>{d}</button>
          ))}
          <button type="button" className={keyCls} onClick={() => setPinValue((p) => p.slice(0, -1))} disabled={lockedOut || busy || !pin} aria-label="Delete last digit">
            <Delete className="size-6" aria-hidden />
          </button>
          <button type="button" className={keyCls} onClick={() => press("0")} disabled={lockedOut || busy}>0</button>
          <button type="button" className={cn(keyCls, "border-transparent bg-sky text-navy hover:bg-sky-hover active:bg-sky active:translate-y-px")} onClick={() => void submit()}
            disabled={lockedOut || busy || pin.length < PIN_MIN} aria-label={mode === "verify" ? "Unlock" : "Save PIN"}>
            <Check className="size-7" aria-hidden />
          </button>
        </div>
        <p className="mt-4 text-[12.5px] text-muted">{MAX_TRIES} wrong tries locks the counter for 5 minutes.</p>
      </div>
    </motion.div>
  );
}
