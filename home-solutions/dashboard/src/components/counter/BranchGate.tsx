import type { ReactNode } from "react";
import { Store } from "lucide-react";
import { EmptyState, Field, Select } from "@/components/ui";
import { isBranchId, useBranch, type Branch } from "@/lib/branches";

/**
 * The counter always sells at ONE branch (stock comes off there). Owners/managers on "All branches"
 * pick the branch here; branch-locked staff always use their home branch.
 */
export function BranchGate({ children, what = "selling" }: { children: (b: Branch) => ReactNode; what?: string }) {
  const { scope, setScope, branches, locked, current } = useBranch();
  if (isBranchId(scope) && current) return <>{children(current)}</>;
  if (locked) {
    return (
      <div className="card">
        <EmptyState icon={Store} title="Your account has no branch yet">Ask the owner to set your home branch on the Staff screen. The counter sells at your own branch.</EmptyState>
      </div>
    );
  }
  const real = branches.filter((b) => isBranchId(b.id));
  return (
    <div className="card">
      <EmptyState icon={Store} title={`Choose the branch you're ${what} at`}>
        <p>Stock comes off and cash is counted at one branch. Pick it here (or with the branch switcher at the top).</p>
        <div className="mx-auto mt-4 max-w-xs text-left">
          <Field label="Branch">
            <Select value="" onChange={(e) => e.target.value && setScope(e.target.value)} disabled={!real.length}>
              <option value="">{real.length ? "Choose a branch…" : "Branches are loading…"}</option>
              {real.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
        </div>
      </EmptyState>
    </div>
  );
}
