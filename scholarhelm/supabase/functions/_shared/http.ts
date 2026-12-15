// ScholarHelm JA - small helpers shared by the Edge Functions.
// No outside packages: plain fetch to the project's own Auth, database
// API and Storage. The service key is read from the function's settings
// (Supabase provides it to every function) and never leaves the server.

export const env = (k: string): string => Deno.env.get(k) ?? '';

/** Allowed browser origins: APP_ORIGINS (comma list) in the function settings; any origin when unset (local tests). */
function corsHeaders(req: Request): Record<string, string> {
  const allowed = env('APP_ORIGINS').split(',').map((s) => s.trim()).filter(Boolean);
  const origin = req.headers.get('origin') ?? '';
  const allow = allowed.length === 0 ? '*' : allowed.includes(origin) ? origin : allowed[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

export function reply(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...corsHeaders(req) },
  });
}

export function preflight(req: Request): Response | null {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, 405, { error: 'method_not_allowed' });
  return null;
}

/** Reads a JSON body of at most `max` bytes. */
export async function readJson(req: Request, max = 16_384): Promise<Record<string, unknown> | null> {
  const len = Number(req.headers.get('content-length') ?? 'NaN');
  if (!Number.isFinite(len) || len > max) return null;
  try {
    const text = await req.text();
    if (text.length > max) return null;
    const v = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

export function bearer(req: Request): string | null {
  const h = req.headers.get('authorization') ?? '';
  const m = /^Bearer ([A-Za-z0-9_\-.]+)$/.exec(h);
  return m ? m[1] : null;
}

/** The claims of a token. Only use AFTER the database or Auth has accepted the token. */
export function claimsOf(token: string): Record<string, unknown> {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part + '='.repeat((4 - part.length % 4) % 4)));
  } catch {
    return {};
  }
}

export interface RpcResult<T> { ok: boolean; status: number; data: T | null; code: string | null; detail: string | null }

/** Calls a database function, as the person (their token) or as the server (service key). */
export async function rpc<T>(fn: string, args: Record<string, unknown>, token: string | 'service'): Promise<RpcResult<T>> {
  const service = env('SUPABASE_SERVICE_ROLE_KEY');
  const anon = env('SUPABASE_ANON_KEY') || service;
  const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: token === 'service' ? service : anon,
      Authorization: `Bearer ${token === 'service' ? service : token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  let json: unknown = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (res.ok) return { ok: true, status: res.status, data: json as T, code: null, detail: null };
  const e = (json ?? {}) as { message?: string; details?: string };
  return { ok: false, status: res.status, data: null, code: e.message ?? 'error', detail: e.details ?? null };
}

/** Base64 helpers (standard alphabet, also accepting the URL-safe one). */
export function fromB64(s: string): Uint8Array {
  const n = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(n + '='.repeat((4 - n.length % 4) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function toB64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function sha256Hex(text: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}
