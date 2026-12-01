import { useEffect, useState } from "react";
import { globalSearch, type SearchResult } from "@/lib/search";
import type { BranchScope } from "@/lib/branches";

/** Debounced global search (200ms), aborts stale requests. */
export function useGlobalSearch(q: string, scope: BranchScope) {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); setLoading(false); return; }
    const ctl = new AbortController();
    setLoading(true);
    const t = window.setTimeout(() => {
      globalSearch(q, scope, ctl.signal)
        .then((r) => { if (!ctl.signal.aborted) setResults(r); })
        .finally(() => { if (!ctl.signal.aborted) setLoading(false); });
    }, 200);
    return () => { ctl.abort(); window.clearTimeout(t); };
  }, [q, scope]);
  return { results, loading };
}
