import { Hourglass, LogOut, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui";
import { signOut, useSession } from "@/lib/session";
import { FullScreenMessage } from "./FullScreenMessage";

/** Shown when the signed-in user has no active staff row or no role yet (DASHBOARD-BRIEF §3). */
export function WaitingForActivation() {
  const { user } = useSession();
  const qc = useQueryClient();
  return (
    <FullScreenMessage title="Your account is waiting for the owner to activate it" icon={<Hourglass className="size-6" aria-hidden />}
      actions={<>
        <Button variant="secondary" icon={RefreshCw} onClick={() => qc.invalidateQueries({ queryKey: ["staff"] })}>Check again</Button>
        <Button variant="ghost" icon={LogOut} onClick={() => void signOut()}>Sign out</Button>
      </>}>
      <p>You're signed in as <strong className="text-ink">{user?.email}</strong>. Ask the owner to give you a role and a home branch in Settings → Staff &amp; roles, then press “Check again”.</p>
    </FullScreenMessage>
  );
}
