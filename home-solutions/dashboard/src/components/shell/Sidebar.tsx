import { Link, NavLink } from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NAV, type NavItem } from "@/app/nav";
import { can } from "@/lib/permissions";
import { useStaff } from "@/lib/session";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { BranchSwitcher } from "./BranchSwitcher";
import { cn } from "@/lib/cn";

function Item({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const Icon = item.icon;
  return (
    <li>
      <NavLink to={item.to} title={collapsed ? item.label : undefined} aria-label={collapsed ? item.label : undefined}
        className={({ isActive }) => cn(
          "group relative flex min-h-touch items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium no-underline transition-colors duration-150",
          collapsed && "justify-center px-0",
          isActive ? "bg-[var(--c-sidebar-active)] text-white" : "text-[var(--c-sidebar-text)] hover:bg-white/[.06] hover:text-white"
        )}>
        {({ isActive }) => (
          <>
            {isActive ? <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-pill bg-sky" aria-hidden /> : null}
            <Icon className={cn("size-5 shrink-0", isActive ? "text-sky-hover" : "")} aria-hidden />
            {!collapsed ? <span className="fade-in truncate">{item.label}</span> : null}
          </>
        )}
      </NavLink>
    </li>
  );
}

/**
 * Navy sidebar, 248px / 76px collapsed, aluminium-gradient edge. Max 8 items (DASHBOARD-BRIEF §4):
 * Settings is NOT a sidebar link; it lives in the account menu and the command palette.
 * Collapse/expand snaps the width (no per-frame layout); only the labels and logo fade (opacity).
 */
export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { role } = useStaff();
  const items = NAV.filter((n) => can(role, n.requires)).slice(0, 8);
  return (
    <aside aria-label="Main" className={cn("on-navy sticky top-0 z-30 hidden h-dvh shrink-0 overflow-hidden bg-[var(--c-sidebar)] md:flex",
      collapsed ? "w-sidebar-collapsed" : "w-sidebar")}>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className={cn("flex h-16 shrink-0 items-center", collapsed ? "justify-center" : "px-5")}>
          <Link to="/today" className="no-underline" aria-label="Home Solutions Command Centre, Today">
            {collapsed ? <LogoMark key="mark" size={34} tone="white" className="fade-in" /> : <Logo key="logo" tone="white" className="fade-in h-auto w-[168px]" />}
          </Link>
        </div>
        <div className={cn("pb-3", collapsed ? "px-3" : "px-4")}><BranchSwitcher collapsed={collapsed} /></div>
        <nav aria-label="Screens" className={cn("flex-1 overflow-y-auto overflow-x-hidden scroll-thin", collapsed ? "px-3" : "px-4")}>
          <ul className="grid gap-1">{items.map((i) => <Item key={i.to} item={i} collapsed={collapsed} />)}</ul>
        </nav>
        <div className={cn("grid gap-1 border-t border-white/10 py-3", collapsed ? "px-3" : "px-4")}>
          <button type="button" onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : undefined}
            className={cn("flex min-h-touch items-center gap-3 rounded-[10px] px-3 text-[14.5px] text-[var(--c-sidebar-text)] hover:bg-white/[.06] hover:text-white", collapsed && "justify-center px-0")}>
            {collapsed ? <PanelLeftOpen className="size-5" aria-hidden /> : <><PanelLeftClose className="size-5" aria-hidden /><span className="fade-in">Collapse</span></>}
          </button>
          {!collapsed ? (
            <p className="fade-in px-3 pt-1 text-[12px] text-white/70">
              Powered by <a className="text-[#C8D1DC] underline-offset-2 hover:text-white" href="https://stevenscalesolutions.com" target="_blank" rel="noopener">stevenscalesolutions.com</a>
            </p>
          ) : null}
        </div>
      </div>
      {/* aluminium-gradient edge */}
      <span className="alu-edge w-[4px] shrink-0" aria-hidden />
    </aside>
  );
}
