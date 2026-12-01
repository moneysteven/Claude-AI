import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { MoreHorizontal } from "lucide-react";
import { NAV, SETTINGS_NAV } from "@/app/nav";
import { can } from "@/lib/permissions";
import { useStaff } from "@/lib/session";
import { Drawer } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Phones (<768px): bottom tab bar with the 5 most-used screens the role can open + More sheet. */
export function BottomTabs() {
  const { role } = useStaff();
  const [more, setMore] = useState(false);
  const navigate = useNavigate();
  const allowed = NAV.filter((n) => can(role, n.requires));
  const primary = [...allowed].filter((n) => n.phoneRank).sort((a, b) => a.phoneRank! - b.phoneRank!).slice(0, 5);
  const rest = [...allowed.filter((n) => !primary.includes(n)), ...(can(role, SETTINGS_NAV.requires) ? [SETTINGS_NAV] : [])];
  const tab = "flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11.5px] font-semibold no-underline";
  return (
    <>
      <nav aria-label="Screens" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="flex">
          {primary.map((n) => {
            const Icon = n.icon;
            return (
              <li key={n.to} className="flex flex-1">
                <NavLink to={n.to} className={({ isActive }) => cn(tab, isActive ? "text-sky-ink dark:text-sky-hover" : "text-muted")}>
                  {({ isActive }) => (<>
                    <span className={cn("grid h-7 w-12 place-items-center rounded-pill transition-colors", isActive && "bg-accent-tint")}><Icon className="size-5" aria-hidden /></span>
                    <span className="max-w-full truncate px-1">{n.label}</span>
                  </>)}
                </NavLink>
              </li>
            );
          })}
          {rest.length ? (
            <li className="flex flex-1">
              <button type="button" className={cn(tab, "text-muted")} onClick={() => setMore(true)} aria-haspopup="dialog" aria-expanded={more}>
                <span className="grid h-7 w-12 place-items-center"><MoreHorizontal className="size-5" aria-hidden /></span>More
              </button>
            </li>
          ) : null}
        </ul>
      </nav>
      <Drawer open={more} onClose={() => setMore(false)} title="More" side="bottom">
        <ul className="grid gap-1 pb-2">
          {rest.map((n) => {
            const Icon = n.icon;
            return (
              <li key={n.to}>
                <button type="button" onClick={() => { setMore(false); navigate(n.to); }}
                  className="flex min-h-[52px] w-full items-center gap-3 rounded-[10px] px-3 text-left text-[16px] font-medium text-ink hover:bg-surface-2">
                  <Icon className="size-5 text-muted" aria-hidden /> {n.label}
                </button>
              </li>
            );
          })}
        </ul>
      </Drawer>
    </>
  );
}
