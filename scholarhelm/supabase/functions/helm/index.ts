// ScholarHelm JA - `helm` Edge Function: Helm AI, the school assistant (owner, 29 December 2026).
// Contract: docs/API.md, "Helm AI". Setup: docs/HELM-SETUP.md.
//
// Every read uses the signed-in person's own token with the public (anon) key, so the database's
// row rules decide what Helm AI sees. This function never reads the service key. The AI provider's
// key (when one is set up) is read from the function's secrets and never leaves the server.
import { env, reply, type RpcResult } from '../_shared/http.ts';
import { makeHandler } from './handler.ts';
import { providerConfig } from './provider.ts';
import { pricesFrom } from './router.ts';

const base = () => env('SUPABASE_URL');
const anon = () => env('SUPABASE_ANON_KEY');

async function rpcAsPerson<T>(fn: string, args: Record<string, unknown>, token: string): Promise<RpcResult<T>> {
  const res = await fetch(`${base()}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: anon(), Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  let json: unknown = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (res.ok) return { ok: true, status: res.status, data: json as T, code: null, detail: null };
  const e = (json ?? {}) as { message?: string; details?: string };
  return { ok: false, status: res.status, data: null, code: e.message ?? 'error', detail: e.details ?? null };
}

async function restAsPerson<T>(path: string, token: string): Promise<T | null> {
  const res = await fetch(`${base()}/rest/v1/${path}`, { headers: { apikey: anon(), Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  return await res.json().catch(() => null) as T | null;
}

// Stage 3, Part 6: the cache's signing secret and the prices per 1,000 tokens (J$), from Supabase secrets.
const handle = makeHandler({ rpc: rpcAsPerson, rest: restAsPerson, provider: providerConfig(env), cacheSecret: env('HELM_CACHE_KEY'), prices: pricesFrom(env) });
Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
