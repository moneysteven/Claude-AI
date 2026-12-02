import { CalendarDays, FilePlus2, LogOut, Moon, PanelLeft, Search, ShoppingCart, Building2, UserPlus } from "lucide-react";
import { NAV, SETTINGS_NAV } from "./nav";
import { registerCommands, useRegisterCommands, type Command } from "@/lib/commands";
import { ALL_BRANCHES, useBranch } from "@/lib/branches";
import { setTheme } from "@/lib/theme";
import { signOut } from "@/lib/session";
import { jamaicaDateKey } from "@/lib/format";
import { parseQuoteNumber } from "@/lib/search";

export { registerCommands };

/**
 * App-wide palette commands. Screens add their own with useRegisterCommands() while mounted.
 * Examples from the brief: "new quote", "visits today Mandeville", "find Marsha".
 */
export function useGlobalCommands({ toggleSidebar }: { toggleSidebar: () => void }) {
  const { branches, locked, scope } = useBranch();
  useRegisterCommands(() => {
    const go: Command[] = [...NAV, SETTINGS_NAV].map((n) => ({
      id: `go:${n.to}`, label: n.label, group: "Go to", icon: n.icon, requires: n.requires, keywords: ["open", "go", n.to.slice(1)],
      perform: ({ navigate }) => navigate(n.to)
    }));
    const today = jamaicaDateKey();
    const actions: Command[] = [
      { id: "quote.new", label: "New quote", group: "Actions", icon: FilePlus2, requires: "quote.create", keywords: ["create", "add", "phone", "walk-in"], perform: ({ navigate }) => navigate("/quotes/new") },
      { id: "visit.new", label: "Book a site visit", group: "Actions", icon: CalendarDays, requires: "visit.manage", keywords: ["new", "schedule", "measure"], perform: ({ navigate }) => navigate("/visits/new") },
      { id: "sale.new", label: "New counter sale", group: "Actions", icon: ShoppingCart, requires: "counter.sell", keywords: ["pos", "sell", "receipt"], perform: ({ navigate }) => navigate("/counter") },
      { id: "customer.new", label: "New customer", group: "Actions", icon: UserPlus, requires: "customer.manage", keywords: ["add", "create"], perform: ({ navigate }) => navigate("/customers/new") },
      { id: "visits.today", label: "Site visits today", group: "Actions", icon: CalendarDays, requires: "screen.visits", keywords: ["visits today", "calendar"],
        perform: ({ navigate }) => navigate(`/visits?date=${today}`) },
      // "visits today Mandeville" — one per branch (switches branch first). Branch-locked roles only get their own branch.
      ...(locked ? branches.filter((b) => b.id === scope) : branches).map<Command>((b) => ({
        id: `visits.today:${b.id}`, label: `Site visits today · ${b.shortName}`, group: "Actions", icon: CalendarDays, requires: "screen.visits",
        keywords: ["visits today", b.shortName, b.name],
        perform: ({ navigate, setScope }) => { if (!locked) setScope(b.id); navigate(`/visits?date=${today}&branch=${encodeURIComponent(b.id)}`); }
      })),
      // "find Marsha" / "find 876-555-…" / "find HS-Q-0012"
      { id: "find", label: "Find…", group: "Search", icon: Search, keywords: ["find", "search"],
        match: (q) => { const m = q.match(/^\s*(?:find|search)\s+(.+)$/i); return m ? { label: `Find “${m[1]!.trim()}” in customers, phones and quotes`, arg: m[1]!.trim() } : null; },
        perform: ({ navigate, arg }) => {
          const qn = parseQuoteNumber(arg ?? "");
          navigate(qn ? `/quotes?q=${encodeURIComponent(qn)}` : `/customers?q=${encodeURIComponent(arg ?? "")}`);
        } },
      { id: "theme.toggle", label: "Toggle dark mode", group: "Settings", icon: Moon, keywords: ["theme", "night", "light", "navy"],
        perform: () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark") },
      { id: "sidebar.toggle", label: "Collapse / expand sidebar", group: "Settings", icon: PanelLeft, keywords: ["menu", "navigation"], perform: () => toggleSidebar() },
      { id: "signout", label: "Sign out", group: "Settings", icon: LogOut, keywords: ["log out", "logout"], perform: () => void signOut() }
    ];
    const branchCmds: Command[] = locked ? [] : [
      { id: "branch:all", label: "Switch to All branches", group: "Branches", icon: Building2, requires: "branch.viewAll", keywords: ["branch", "all"], perform: ({ setScope }) => setScope(ALL_BRANCHES) },
      ...branches.map<Command>((b) => ({ id: `branch:${b.id}`, label: `Switch to ${b.name}`, group: "Branches", icon: Building2, requires: "branch.viewAll",
        keywords: ["branch", b.shortName], perform: ({ setScope }) => setScope(b.id) }))
    ];
    return [...go, ...actions, ...branchCmds];
  }, [branches, locked, scope]);
}
