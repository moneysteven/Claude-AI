// Command registry for the Ctrl/Cmd+K palette. Any screen can register commands while mounted:
//
//   useRegisterCommands(() => [
//     { id: "quote.new", label: "New quote", group: "Actions", icon: FilePlus, keywords: ["create"],
//       perform: ({ navigate }) => navigate("/quotes/new"), requires: "quote.create" },
//   ], []);
//
// Global commands (navigation, "visits today <branch>", theme…) are registered in
// src/app/globalCommands.ts. A command can also be "parametric": `match(query)` returns a
// label for a free-text query ("find Marsha" → search for Marsha).
import { useEffect, useSyncExternalStore } from "react";
import type { LucideIcon } from "lucide-react";
import type { NavigateFunction } from "react-router-dom";
import type { Action, Role } from "./permissions";
import type { BranchScope } from "./branches";

export interface CommandContext {
  navigate: NavigateFunction;
  role: Role | null;
  setScope: (s: BranchScope) => void;
  /** text typed after the command's prefix, for parametric commands */
  arg?: string;
}

export interface Command {
  id: string;
  label: string;
  group: "Go to" | "Actions" | "Branches" | "Search" | "Settings" | string;
  icon?: LucideIcon;
  keywords?: string[];
  /** keyboard hint shown on the right, e.g. ["G", "Q"] */
  shortcut?: string[];
  /** permission needed to see the command */
  requires?: Action;
  perform: (ctx: CommandContext) => void | Promise<void>;
  /** Parametric: given the raw query, return the label to show (or null to hide). */
  match?: (query: string) => { label: string; arg: string } | null;
}

let commands: Command[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Register commands; returns an unregister function. Later registrations with the same id win. */
export function registerCommands(list: Command[]): () => void {
  const ids = new Set(list.map((c) => c.id));
  commands = [...commands.filter((c) => !ids.has(c.id)), ...list];
  emit();
  return () => {
    commands = commands.filter((c) => !list.includes(c));
    emit();
  };
}

export function useCommands(): Command[] {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => commands, () => commands);
}

/** Register commands for the lifetime of the calling component. */
export function useRegisterCommands(factory: () => Command[], deps: unknown[]) {
  useEffect(() => registerCommands(factory()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    deps);
}

/** Simple fuzzy score: every query word must appear in label/keywords; earlier = better. */
export function scoreCommand(c: Command, q: string): number {
  const query = q.trim().toLowerCase();
  if (!query) return 1;
  const hay = [c.label, ...(c.keywords ?? []), c.group].join(" ").toLowerCase();
  let score = 0;
  for (const word of query.split(/\s+/)) {
    const i = hay.indexOf(word);
    if (i < 0) return 0;
    score += 100 - Math.min(i, 99);
  }
  if (c.label.toLowerCase().startsWith(query)) score += 200;
  return score;
}

/* ---------- open/close the palette from anywhere ---------- */
let open = false;
const openListeners = new Set<() => void>();
export function setPaletteOpen(v: boolean) { open = v; openListeners.forEach((l) => l()); }
export function usePaletteOpen(): [boolean, (v: boolean) => void] {
  const v = useSyncExternalStore((l) => { openListeners.add(l); return () => openListeners.delete(l); }, () => open, () => false);
  return [v, setPaletteOpen];
}
