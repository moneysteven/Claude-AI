import { LayoutDashboard, FileText, CalendarDays, Hammer, ShoppingCart, Package, Users, BarChart3, Settings, Route as RouteIcon, ClipboardList, Wrench, UserRound, type LucideIcon } from "lucide-react";
import type { Action } from "@/lib/permissions";

export interface NavItem { to: string; label: string; icon: LucideIcon; requires: Action; /** shown in the phone bottom bar (in this order) */ phoneRank?: number }

/** Sidebar: max 8 items, icon + label (DASHBOARD-BRIEF §4). Settings is NOT a 9th sidebar link: it is in the
 *  account menu (top bar), the command palette ("settings") and the phone "More" sheet. */
export const NAV: NavItem[] = [
  { to: "/today", label: "Today", icon: LayoutDashboard, requires: "screen.today", phoneRank: 1 },
  { to: "/quotes", label: "Quotes", icon: FileText, requires: "screen.quotes", phoneRank: 2 },
  { to: "/visits", label: "Site visits", icon: CalendarDays, requires: "screen.visits", phoneRank: 3 },
  { to: "/jobs", label: "Jobs", icon: Hammer, requires: "screen.jobs", phoneRank: 5 },
  { to: "/counter", label: "Counter", icon: ShoppingCart, requires: "screen.counter", phoneRank: 4 },
  { to: "/catalogue", label: "Catalogue & stock", icon: Package, requires: "screen.catalogue" },
  { to: "/customers", label: "Customers", icon: Users, requires: "screen.customers", phoneRank: 6 },
  { to: "/reports", label: "Reports", icon: BarChart3, requires: "screen.reports" }
];

/** Settings entry: account menu + command palette + phone More sheet only (never the sidebar). */
export const SETTINGS_NAV: NavItem = { to: "/settings", label: "Settings", icon: Settings, requires: "screen.settings" };

/** Installer phone-first shell tabs. */
export const INSTALLER_NAV = [
  { to: "/installer", label: "Today", icon: RouteIcon, end: true },
  { to: "/installer/visits", label: "Visits", icon: ClipboardList, end: false },
  { to: "/installer/jobs", label: "Installs", icon: Wrench, end: false },
  { to: "/installer/me", label: "Me", icon: UserRound, end: false }
] as const;
