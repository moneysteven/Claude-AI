// Palette commands added while a Jobs screen is mounted. Ids are prefixed "jobs." so they never clash with global ones.
import { Hammer, Search } from "lucide-react";
import { useRegisterCommands, type Command } from "@/lib/commands";

/** "j-12", "HS-J-0012", "job 12" -> "HS-J-0012" */
export function parseJobNumber(q: string): string | null {
  const m = q.trim().match(/^(?:hs-?)?j(?:ob)?[-\s]?0*(\d{1,6})$/i);
  return m ? `HS-J-${m[1]!.padStart(4, "0")}` : null;
}

export function useJobCommands(extra: Command[] = [], deps: unknown[] = []) {
  useRegisterCommands(() => [
    { id: "jobs.open", label: "Open job…", group: "Search", icon: Hammer, requires: "screen.jobs", keywords: ["job", "hs-j"],
      match: (q) => { const n = parseJobNumber(q); return n ? { label: `Open job ${n}`, arg: n } : null; },
      perform: ({ navigate, arg }) => navigate(`/jobs/${encodeURIComponent(arg ?? "")}`) },
    { id: "jobs.search", label: "Search jobs…", group: "Search", icon: Search, requires: "screen.jobs", keywords: ["jobs"],
      match: (q) => { const m = q.match(/^\s*jobs\s+(.+)$/i); return m ? { label: `Search jobs for “${m[1]!.trim()}”`, arg: m[1]!.trim() } : null; },
      perform: ({ navigate, arg }) => navigate(`/jobs?q=${encodeURIComponent(arg ?? "")}`) },
    ...extra
  ], deps);
}
