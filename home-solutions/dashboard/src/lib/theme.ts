import { useCallback, useSyncExternalStore } from "react";

/** Light by default (matches the website); navy dark mode is opt-in and remembered per device. */
export type Theme = "light" | "dark";
const KEY = "hs:theme";
const listeners = new Set<() => void>();

function read(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "dark" ? "#0F1722" : "#182333");
  try { localStorage.setItem(KEY, t); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}
export function useTheme(): [Theme, (t: Theme) => void, () => void] {
  const theme = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, read, () => "light" as Theme);
  const toggle = useCallback(() => setTheme(read() === "dark" ? "light" : "dark"), []);
  return [theme, setTheme, toggle];
}
