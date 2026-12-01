import { useMatches, type Params } from "react-router-dom";
import type { Crumb } from "@/components/ui";

/**
 * Every route declares `handle: { title, crumb }`. Breadcrumbs are built from the matched
 * route chain; document.title = "<title> · Home Solutions".
 *   handle: { title: "Quotes", crumb: { label: "Quotes", to: "/quotes" } }
 *   handle: { title: "Quote", crumb: (p) => ({ label: p.quoteId! }) }
 */
export interface RouteHandle {
  title?: string | ((params: Params) => string);
  crumb?: Crumb | ((params: Params) => Crumb);
}

export function useRouteMeta(): { title: string; crumbs: Crumb[] } {
  const matches = useMatches();
  const crumbs: Crumb[] = [];
  let title = "Command Centre";
  for (const m of matches) {
    const h = m.handle as RouteHandle | undefined;
    if (!h) continue;
    if (h.crumb) crumbs.push(typeof h.crumb === "function" ? h.crumb(m.params) : h.crumb);
    if (h.title) title = typeof h.title === "function" ? h.title(m.params) : h.title;
  }
  return { title, crumbs };
}
