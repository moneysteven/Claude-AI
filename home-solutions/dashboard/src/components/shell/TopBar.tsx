import { Bell, Command, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { Breadcrumbs, GlobalSearch, IconButton, Kbd, modKey, Popover, EmptyState, type Crumb } from "@/components/ui";
import { setPaletteOpen } from "@/lib/commands";
import { LogoMark } from "@/components/brand/Logo";
import { BranchSwitcher } from "./BranchSwitcher";
import { UserMenu } from "./UserMenu";

/** Breadcrumbs · global search · command-palette hint · notifications · user menu. */
export function TopBar({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-content items-center gap-3 px-4 md:px-6">
        <Link to="/today" className="md:hidden" aria-label="Today"><LogoMark size={32} /></Link>
        <Breadcrumbs items={crumbs} className="hidden min-w-0 shrink-0 md:block md:max-w-[30%]" />
        <div className="hidden flex-1 justify-center md:flex">
          <GlobalSearch className="w-full max-w-[480px]" />
        </div>
        <div className="min-w-0 flex-1 md:hidden"><BranchSwitcher tone="default" /></div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <IconButton icon={Search} label="Search and commands" className="md:hidden" onClick={() => setPaletteOpen(true)} />
          {/* No aria-label: the name is built from the text shown (plus a hidden lead-in), so it always contains it. */}
          <button type="button" onClick={() => setPaletteOpen(true)}
            className="hidden min-h-touch items-center gap-2 rounded-pill px-3 text-[14px] font-medium text-muted hover:bg-surface-2 hover:text-ink lg:flex">
            <Command className="size-4" aria-hidden /> <span className="sr-only">Open command palette:</span> <span className="hidden xl:inline">Commands</span> <Kbd>{modKey()}</Kbd><Kbd>K</Kbd>
          </button>
          <Popover label="Notifications" className="w-[320px]"
            trigger={({ open, toggle, id, ref }) => <IconButton ref={ref} icon={Bell} label="Notifications" onClick={toggle} aria-expanded={open} aria-controls={id} />}>
            {/* TODO(realtime): notification feed (new quote requests, visit bookings, low stock). */}
            <EmptyState compact icon={Bell} title="You're all caught up">New quote requests and site-visit bookings will show here the moment they arrive.</EmptyState>
          </Popover>
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
