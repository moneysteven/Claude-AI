// Great Vibes is used ONLY here (sign-in tagline): its @font-face is declared in the shared CSS, but the
// font file is downloaded only when this screen renders the tagline.
import "@fontsource/great-vibes/latin-400.css";
import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { AlertTriangle, ArrowRight, Mail, MailCheck } from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useStaff } from "@/lib/session";
import { homePathFor } from "@/lib/permissions";
import { armDoors } from "@/lib/entrance";
import { Logo } from "@/components/brand/Logo";
import { SlidingDoors } from "@/components/brand/SlidingDoors";
import { Button, Field, Input, PasswordInput, Tabs } from "@/components/ui";
import { riseIn, useReducedMotion } from "@/lib/motion";

type Mode = "signin" | "signup" | "magic";
const TAGLINE = "Everything your home needs in one place";

function friendly(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return "That email and password don't match. Check them and try again.";
  if (/email not confirmed/i.test(msg)) return "Please confirm your email first. Check your inbox for the link.";
  if (/already registered|already exists/i.test(msg)) return "There's already an account with this email. Sign in instead.";
  if (/password.*(6|characters)/i.test(msg)) return "Use a password of at least 8 characters.";
  if (/fetch|network/i.test(msg)) return "We can't reach the server. Check your internet connection and try again.";
  return msg;
}

export default function SignInPage() {
  const { status, role } = useStaff();
  const loc = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const from = (loc.state as { from?: string } | null)?.from;
  // Warm the first screen so the doors part onto a ready dashboard (not a skeleton).
  useEffect(() => { void import("@/pages/today/TodayPage"); }, []);

  // Already signed in (and not mid-transition): go straight in.
  if (!closing && (status === "active" || status === "waiting")) return <Navigate to={from ?? homePathFor(role)} replace />;

  const v = riseIn(reduced);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null); setSent(null);
    if (!isSupabaseConfigured) { setError("The dashboard isn't connected to the database yet (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)."); return; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError("Enter your work email address, e.g. name@homesolutionsjm.com."); return; }
    setBusy(true);
    try {
      if (mode === "magic") {
        const { error: err } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: window.location.origin } });
        if (err) throw err;
        setSent(`We've emailed a sign-in link to ${email}. Open it on this device.`);
        return;
      }
      if (password.length < 8) { setError("Use a password of at least 8 characters."); return; }
      if (mode === "signup") {
        // New accounts are INACTIVE until the owner gives them a role (the staff row is created by a DB trigger).
        const { data, error: err } = await supabase.auth.signUp({ email, password, options: { data: { name: name.trim() || undefined }, emailRedirectTo: window.location.origin } });
        if (err) throw err;
        if (!data.session) { setSent(`Account created. Confirm your email from the link we sent to ${email}, then sign in. The owner will then activate your account.`); return; }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      }
      // Success: doors close over this screen, then part on the dashboard.
      armDoors();
      setClosing(true);
    } catch (err) {
      setError(friendly((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh bg-page lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand panel (navy, like the website's intro stage) */}
      <section aria-label="Home Solutions" className="on-navy relative isolate flex flex-col justify-between overflow-hidden bg-navy px-6 pb-7 pt-7 text-white sm:px-10 lg:min-h-dvh lg:px-14 lg:py-12">
        <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "radial-gradient(120% 70% at 30% 35%,rgba(38,168,224,.16),transparent 60%),linear-gradient(180deg,#1a2638,#121b29 70%,#0e1520)" }} />
        <span aria-hidden className="alu-edge absolute inset-y-0 right-0 hidden w-[6px] opacity-70 lg:block" />
        <span aria-hidden className="alu-edge absolute bottom-0 left-0 right-0 h-[4px] opacity-70 lg:hidden" style={{ background: "var(--alu-gradient)" }} />
        <Logo tone="white" className="h-auto w-[200px] sm:w-[230px]" />
        <div className="mb-2 mt-6 lg:my-0">
          <p className="font-script text-[38px] leading-[1.08] text-white md:text-[56px] lg:text-[68px]" style={{ textShadow: "0 0 18px rgba(38,168,224,.35),0 2px 14px rgba(0,0,0,.45)" }}>
            {TAGLINE}
          </p>
          <p className="mt-5 text-[12px] font-semibold uppercase tracking-[.24em] text-white/80">Command Centre · Staff sign-in</p>
        </div>
        <p className="hidden text-[13px] text-white/70 lg:block">Windows · Doors · Glass · 9 branches across Jamaica</p>
      </section>

      {/* Form */}
      <main className="flex flex-col items-center justify-center px-4 py-8 sm:px-8 lg:py-10">
        <motion.div className="w-full max-w-[420px]" variants={v} initial="hidden" animate="show" custom={0}>
          <h1 className="text-[28px] font-extrabold">{mode === "signup" ? "Create your staff account" : "Sign in"}</h1>
          <p className="mt-1 text-[15px] text-muted">
            {mode === "signup" ? "The owner activates new accounts and sets your role and branch." : "Use the email and password the owner set up for you."}
          </p>

          {!isSupabaseConfigured ? (
            <p role="alert" className="mt-4 flex gap-2 rounded-[10px] bg-warning-bg p-3 text-[14px] font-medium text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> Not connected: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see .env.example).
            </p>
          ) : null}

          <Tabs className="mt-6" label="Sign-in method" value={mode} onChange={(m) => { setMode(m as Mode); setError(null); setSent(null); }}
            items={[{ id: "signin", label: "Password" }, { id: "magic", label: "Email link" }, { id: "signup", label: "New account" }]} />

          <form className="mt-5 grid gap-4" onSubmit={onSubmit} noValidate>
            {mode === "signup" ? (
              <Field label="Your name" optional><Input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            ) : null}
            <Field label="Work email" required>
              <Input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@homesolutionsjm.com" />
            </Field>
            {mode !== "magic" ? (
              <Field label="Password" required hint={mode === "signup" ? "At least 8 characters." : undefined}>
                <PasswordInput autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
            ) : null}

            {error ? <p role="alert" className="flex gap-2 rounded-[10px] bg-error-bg p-3 text-[14px] font-medium text-error"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{error}</p> : null}
            {sent ? <p role="status" className="flex gap-2 rounded-[10px] bg-success-bg p-3 text-[14px] font-medium text-success-ink"><MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden />{sent}</p> : null}

            <Button type="submit" variant="primary" size="lg" loading={busy} iconRight={mode === "magic" ? Mail : ArrowRight} className="mt-1 w-full">
              {mode === "signup" ? "Create account" : mode === "magic" ? "Email me a sign-in link" : "Sign in"}
            </Button>
          </form>

          <p className="mt-10 text-center text-[13px] text-muted">
            Powered by <a href="https://stevenscalesolutions.com" target="_blank" rel="noopener" className="font-semibold">stevenscalesolutions.com</a>
          </p>
        </motion.div>
      </main>

      {closing ? <SlidingDoors mode="close" onDone={() => navigate(from ?? "/", { replace: true })} /> : null}
    </div>
  );
}
