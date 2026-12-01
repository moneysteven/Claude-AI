// Global search (top bar + command palette): customers by name/phone, quotes by number (HS-Q-0001).
// Providers plug in with registerSearchProvider(); results are merged and grouped.
// STUB: the database provider below is a placeholder until the customers/quotes tables exist.
// TODO(db): replace `databaseProvider` with a call to a search RPC, e.g.
//   supabase.rpc("staff_search", { q, branch: scope === "all" ? null : scope })
// returning { kind, id, title, subtitle, href } rows (RLS-scoped to the user's branch).
import { normalizeJamaicanPhone } from "./format";
import type { BranchScope } from "./branches";

export type SearchKind = "customer" | "quote" | "job" | "visit" | "product" | "sale";

export interface SearchResult {
  kind: SearchKind;
  id: string;
  title: string;
  subtitle?: string;
  href: string;
}

export interface SearchQuery {
  q: string;
  scope: BranchScope;
  /** what the query looks like, so providers can pick the right column */
  intent: "phone" | "quoteNumber" | "text";
  phone: string | null;
  quoteNumber: string | null;
}

export type SearchProvider = (q: SearchQuery, signal: AbortSignal) => Promise<SearchResult[]>;

const providers = new Map<string, SearchProvider>();

export function registerSearchProvider(id: string, provider: SearchProvider): () => void {
  providers.set(id, provider);
  return () => { if (providers.get(id) === provider) providers.delete(id); };
}

/** "q-12", "HS-Q-0012", "hsq12" -> "HS-Q-0012" */
export function parseQuoteNumber(q: string): string | null {
  const m = q.trim().match(/^(?:hs-?)?q-?0*(\d{1,6})$/i);
  return m ? `HS-Q-${m[1]!.padStart(4, "0")}` : null;
}

export function classify(q: string, scope: BranchScope): SearchQuery {
  const quoteNumber = parseQuoteNumber(q);
  const digits = q.replace(/\D/g, "");
  const phone = digits.length >= 7 && /^[\d\s()+-]+$/.test(q.trim()) ? normalizeJamaicanPhone(q) : null;
  return { q: q.trim(), scope, quoteNumber, phone, intent: quoteNumber ? "quoteNumber" : phone ? "phone" : "text" };
}

// Placeholder DB provider: returns nothing until wired. Keep the signature.
const databaseProvider: SearchProvider = async () => [];
registerSearchProvider("database", databaseProvider);

export async function globalSearch(q: string, scope: BranchScope, signal: AbortSignal): Promise<SearchResult[]> {
  if (q.trim().length < 2) return [];
  const query = classify(q, scope);
  const all = await Promise.all([...providers.values()].map((p) => p(query, signal).catch(() => [] as SearchResult[])));
  return all.flat().slice(0, 30);
}

export const SEARCH_KIND_LABEL: Record<SearchKind, string> = {
  customer: "Customers", quote: "Quotes", job: "Jobs", visit: "Site visits", product: "Products", sale: "Counter sales"
};
