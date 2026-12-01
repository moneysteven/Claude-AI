import { Building2, Check, ChevronsUpDown, Lock } from "lucide-react";
import { ALL_BRANCHES, scopeLabel, useBranch } from "@/lib/branches";
import { Popover, MenuItem } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Sidebar-top branch switcher. Owner/manager: All branches + any branch. Others: locked to home branch. */
export function BranchSwitcher({ collapsed, tone = "onDark" }: { collapsed?: boolean; tone?: "onDark" | "default" }) {
  const { branches, scope, setScope, locked } = useBranch();
  const label = scopeLabel(scope, branches);
  const base = cn("flex min-h-touch w-full items-center gap-2.5 rounded-[10px] px-3 text-left",
    tone === "onDark" ? "bg-white/[.06] text-white ring-1 ring-white/10" : "bg-surface-2 text-ink ring-1 ring-line",
    collapsed && "justify-center px-0");

  if (locked) {
    return (
      <div className={base} title={`Branch: ${label} (your home branch)`} aria-label={`Branch: ${label}. Locked to your home branch.`}>
        <Building2 className="size-[18px] shrink-0 opacity-80" aria-hidden />
        {!collapsed ? <><span className="flex-1 truncate text-[14.5px] font-semibold">{label}</span><Lock className="size-4 opacity-70" aria-hidden /></> : null}
      </div>
    );
  }
  return (
    <Popover portal label="Choose branch" panelRole="listbox" align="start" className="max-h-[70dvh] w-[260px] overflow-auto scroll-thin"
      trigger={({ open, toggle, id, ref }) => (
        <button ref={ref} type="button" onClick={toggle} aria-haspopup="listbox" aria-expanded={open} aria-controls={id}
          className={cn(base, tone === "onDark" ? "hover:bg-white/10" : "hover:bg-surface")} title={collapsed ? `Branch: ${label}` : undefined}>
          <Building2 className="size-[18px] shrink-0 opacity-80" aria-hidden />
          {!collapsed ? <>
            <span className="grid flex-1 leading-tight">
              <span className={cn("text-[11px] font-semibold uppercase tracking-[.14em]", tone === "onDark" ? "text-white/80" : "text-muted")}>Branch</span>
              <span className="truncate text-[14.5px] font-semibold">{label}</span>
            </span>
            <ChevronsUpDown className="size-4 opacity-70" aria-hidden />
          </> : <span className="sr-only">Branch: {label}</span>}
        </button>
      )}>
      {(close) => (
        <>
          <MenuItem role="option" selected={scope === ALL_BRANCHES} onClick={() => { setScope(ALL_BRANCHES); close(); }}
            right={scope === ALL_BRANCHES ? <Check className="size-4 text-sky-ink" aria-hidden /> : null}>All branches</MenuItem>
          <div className="my-1 h-px bg-line" role="separator" />
          {branches.map((b) => (
            <MenuItem key={b.id} role="option" selected={scope === b.id} onClick={() => { setScope(b.id); close(); }}
              right={scope === b.id ? <Check className="size-4 text-sky-ink" aria-hidden /> : null}>{b.name}</MenuItem>
          ))}
        </>
      )}
    </Popover>
  );
}
