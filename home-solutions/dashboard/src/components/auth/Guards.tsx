import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AlertTriangle, LogOut, ShieldOff } from "lucide-react";
import { useStaff, signOut } from "@/lib/session";
import { can, homePathFor, type Action } from "@/lib/permissions";
import { Button, ButtonLink, EmptyState } from "@/components/ui";
import { WaitingForActivation } from "./WaitingForActivation";
import { FullScreenMessage } from "./FullScreenMessage";
import { ShellSkeleton } from "@/components/shell/ShellSkeleton";

/** Signed in + active staff with a role, else sign-in / waiting screen. */
export function RequireStaff({ children }: { children: ReactNode }) {
  const { status, error } = useStaff();
  const loc = useLocation();
  if (status === "loading") return <ShellSkeleton />;
  if (status === "signed_out") return <Navigate to="/sign-in" replace state={{ from: loc.pathname + loc.search }} />;
  if (status === "waiting") return <WaitingForActivation />;
  if (status === "error") {
    return (
      <FullScreenMessage title="We couldn't load your account" icon={<AlertTriangle className="size-6" aria-hidden />}
        actions={<><Button variant="secondary" onClick={() => window.location.reload()}>Try again</Button><Button variant="ghost" icon={LogOut} onClick={() => void signOut()}>Sign out</Button></>}>
        <p>Check your internet connection and try again. ({error?.message})</p>
      </FullScreenMessage>
    );
  }
  return <>{children}</>;
}

/**
 * Route-level permission gate. Installers are sent to their own shell.
 * `outsideShell`: the route is not inside AppShell (e.g. /installer), so a denied role is redirected to its
 * own home instead of seeing a bare card with no landmark or heading.
 */
export function RequirePermission({ action, children, outsideShell }: { action: Action; children: ReactNode; outsideShell?: boolean }) {
  const { role } = useStaff();
  if (can(role, action)) return <>{children}</>;
  if (role === "installer") return <Navigate to="/installer" replace />;
  if (outsideShell) return <Navigate to={homePathFor(role)} replace />;
  return (
    <div className="card mt-2">
      <EmptyState icon={ShieldOff} title="This screen isn't part of your role"
        action={<ButtonLink to={homePathFor(role)} variant="secondary">Back to Today</ButtonLink>}>
        If you need it for your work, ask the owner to change your role in Settings → Staff &amp; roles.
      </EmptyState>
    </div>
  );
}

/** Redirect to the role's home ("/today" or "/installer"). */
export function HomeRedirect() {
  const { role } = useStaff();
  return <Navigate to={homePathFor(role)} replace />;
}
