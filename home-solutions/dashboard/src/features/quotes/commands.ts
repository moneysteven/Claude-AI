// Palette commands added while a Quotes screen is mounted (runtime registration via useRegisterCommands).
// Ids must not reuse a global command id ("quote.new" is global): unregistering would remove the global one too.
import { FileText, Search } from "lucide-react";
import { useRegisterCommands, type Command } from "@/lib/commands";
import { parseQuoteNumber } from "@/lib/search";

export function useQuoteCommands(extra: Command[] = [], deps: unknown[] = []) {
  useRegisterCommands(() => [
    { id: "quotes.open", label: "Open quote…", group: "Search", icon: FileText, requires: "screen.quotes", keywords: ["quote", "hs-q"],
      match: (q) => { const n = parseQuoteNumber(q); return n ? { label: `Open quote ${n}`, arg: n } : null; },
      perform: ({ navigate, arg }) => navigate(`/quotes/${encodeURIComponent(arg ?? "")}`) },
    { id: "quotes.search", label: "Search quotes…", group: "Search", icon: Search, requires: "screen.quotes", keywords: ["quotes"],
      match: (q) => { const m = q.match(/^\s*quotes?\s+(.+)$/i); return m ? { label: `Search quotes for “${m[1]!.trim()}”`, arg: m[1]!.trim() } : null; },
      perform: ({ navigate, arg }) => navigate(`/quotes?q=${encodeURIComponent(arg ?? "")}`) },
    ...extra
  ], deps);
}
