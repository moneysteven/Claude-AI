import { cn } from "@/lib/cn";
import { LogOut, Moon, Sun, Building2, Settings } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Avatar, Popover, MenuItem } from "@/components/ui";
import { displayName, signOut, useSession, useStaff } from "@/lib/session";
import { ROLE_LABEL, can } from "@/lib/permissions";
import { SETTINGS_NAV } from "@/app/nav";
import { scopeLabel, useBranch } from "@/lib/branches";
import { useTheme } from "@/lib/theme";

/** Avatar → name, role, home branch, Settings (owner; kept out of the 8-item sidebar), dark mode, sign out. */
export function UserMenu({ compact }: { compact?: boolean }) {
  const { user } = useSession();
  const { staff, role, isMock } = useStaff();
  const { branches } = useBranch();
  const [theme, , toggle] = useTheme();
  const navigate = useNavigate();
  const name = displayName(staff, user);
  return (
    <Popover label="Account" panelRole="menu" className="w-[280px]"
      trigger={({ open, toggle: t, id, ref }) => (
        <button ref={ref} type="button" onClick={t} aria-haspopup="menu" aria-expanded={open} aria-controls={id}
          className="flex min-h-touch items-center gap-2.5 rounded-pill pl-1 pr-1 hover:bg-surface-2 xl:pr-3">
          {/* Accessible name = "Account:" + the name shown (no aria-label, so it always contains the visible text). */}
          <span className="sr-only">Account: </span>
          <Avatar name={name} size={34} />
          <span className={cn("sr-only", !compact && "xl:hidden")}>{name}</span>
          {!compact ? (
            <span className="hidden text-left leading-tight xl:grid">
              <span className="max-w-[140px] truncate text-[14px] font-semibold text-ink">{name}</span>
              <span className="text-[12.5px] text-muted">{role ? ROLE_LABEL[role] : ""}</span>
            </span>
          ) : null}
        </button>
      )}>
      {(close) => (
        <>
          <div className="px-3 pb-2 pt-2">
            <p className="truncate font-semibold text-ink">{name}</p>
            <p className="truncate text-[13.5px] text-muted">{user?.email}</p>
            <p className="mt-1 text-[13.5px] text-muted">
              {role ? ROLE_LABEL[role] : "No role"}
              {staff?.branch_id ? <> · <Building2 className="inline size-3.5 align-[-2px]" aria-hidden /> {scopeLabel(staff.branch_id, branches)}</> : null}
            </p>
            {isMock ? <p className="mt-1 rounded-[6px] bg-warning-bg px-2 py-1 text-[12px] font-semibold text-warning">DEV mock staff role (VITE_DEV_MOCK_STAFF_ROLE)</p> : null}
          </div>
          <div className="my-1 h-px bg-line" role="separator" />
          {can(role, SETTINGS_NAV.requires) ? <MenuItem icon={Settings} onClick={() => { close(); navigate(SETTINGS_NAV.to); }}>Settings</MenuItem> : null}
          <MenuItem role="menuitemcheckbox" selected={theme === "dark"} icon={theme === "dark" ? Sun : Moon} onClick={() => { toggle(); }}
            right={<span className="text-[13px] text-muted">{theme === "dark" ? "On" : "Off"}</span>}>Dark mode</MenuItem>
          <MenuItem icon={LogOut} onClick={() => { close(); void signOut(); }}>Sign out</MenuItem>
        </>
      )}
    </Popover>
  );
}
