import { QueryClient } from "@tanstack/react-query";

/** One QueryClient for the app. Realtime events invalidate queries rather than refetching on a timer. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      retry: (count, err) => count < 2 && !/JWT|permission|denied|401|403/i.test(String((err as Error)?.message)),
      refetchOnWindowFocus: true
    },
    mutations: { retry: 0 }
  }
});

/** Query-key conventions: [entity, scope, ...params]. e.g. qk.list("quotes", branchScope, { status }) */
export const qk = {
  list: (entity: string, scope: string, params?: Record<string, unknown>) => [entity, "list", scope, params ?? {}] as const,
  detail: (entity: string, id: string) => [entity, "detail", id] as const,
  stats: (name: string, scope: string, params?: Record<string, unknown>) => ["stats", name, scope, params ?? {}] as const
};
