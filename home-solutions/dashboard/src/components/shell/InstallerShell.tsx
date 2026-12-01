import { useEffect } from "react";
import { NavLink, Outlet, Link } from "react-router-dom";
import { INSTALLER_NAV } from "@/app/nav";
import { Logo } from "@/components/brand/Logo";
import { Avatar } from "@/components/ui";
import { displayName, useSession, useStaff } from "@/lib/session";
import { useRouteMeta } from "@/app/routeMeta";
import { cn } from "@/lib/cn";

/** Installer phone-first shell: navy header, single column (max 640px), big bottom tabs. */
export function InstallerShell() {
  const { title } = useRouteMeta();
  const { user } = useSession();
  const { staff } = useStaff();
  useEffect(() => { document.title = `${title} · Home Solutions`; }, [title]);
  return (
    <div className="min-h-dvh bg-page">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="on-navy sticky top-0 z-20 bg-navy pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-[640px] items-center justify-between px-4">
          <Link to="/installer" aria-label="Home Solutions, today's route"><Logo tone="white" className="h-auto w-[150px]" /></Link>
          <Link to="/installer/me" aria-label="My account"><Avatar name={displayName(staff, user)} size={34} tone="onDark" /></Link>
        </div>
        <div className="alu-header h-[3px]" aria-hidden />
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-[640px] px-4 pb-[calc(88px+env(safe-area-inset-bottom))] pt-5 outline-none">
        <Outlet />
      </main>
      <nav aria-label="Installer" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-[640px]">
          {INSTALLER_NAV.map((n) => {
            const Icon = n.icon;
            return (
              <li key={n.to} className="flex flex-1">
                <NavLink to={n.to} end={n.end} className={({ isActive }) => cn("flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold no-underline", isActive ? "text-sky-ink dark:text-sky-hover" : "text-muted")}>
                  {({ isActive }) => (<>
                    <span className={cn("grid h-8 w-14 place-items-center rounded-pill", isActive && "bg-accent-tint")}><Icon className="size-[22px]" aria-hidden /></span>
                    {n.label}
                  </>)}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
