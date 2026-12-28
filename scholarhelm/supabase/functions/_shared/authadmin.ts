// ScholarHelm JA - Supabase Auth's admin API, with the service key (step 4).
// Only the Edge Functions use it; the key never leaves the server.
import { env } from './http.ts';

function admin(path: string, init: RequestInit): Promise<Response> {
  const service = env('SUPABASE_SERVICE_ROLE_KEY');
  return fetch(`${env('SUPABASE_URL')}/auth/v1/admin/${path}`, {
    ...init,
    headers: { apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
}

/** Makes an account with no password (it is set later with the set-up code). Returns its id, or null. */
export async function createUser(email: string): Promise<string | null> {
  const res = await admin('users', { method: 'POST', body: JSON.stringify({ email, email_confirm: true }) }).catch(() => null);
  if (!res) return null;
  const json = await res.json().catch(() => ({})) as { id?: string };
  return res.ok && typeof json.id === 'string' ? json.id : null;
}

export async function deleteUser(id: string): Promise<void> {
  await admin(`users/${id}`, { method: 'DELETE' }).then((r) => r.body?.cancel()).catch(() => undefined);
}

/** Sets a new password. Returns 'ok', 'weak' (Supabase Auth refused it) or 'error'. */
export async function setPassword(id: string, password: string): Promise<'ok' | 'weak' | 'error'> {
  const res = await admin(`users/${id}`, { method: 'PUT', body: JSON.stringify({ password }) }).catch(() => null);
  if (!res) return 'error';
  const json = await res.json().catch(() => ({})) as { error_code?: string; code?: string };
  if (res.ok) return 'ok';
  const code = String(json.error_code ?? json.code ?? '');
  return res.status === 422 || /weak|password/.test(code) ? 'weak' : 'error';
}

/** Deletes an account and says whether it is gone (true also when it was already gone). */
export async function deleteUserChecked(id: string): Promise<boolean> {
  const res = await admin(`users/${id}`, { method: 'DELETE' }).catch(() => null);
  if (!res) return false;
  await res.body?.cancel();
  return res.ok || res.status === 404;
}
