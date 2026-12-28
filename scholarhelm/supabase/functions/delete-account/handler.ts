// ScholarHelm JA - delete-account, the part that can be tested on its own.
// index.ts wires it to the real database API and Supabase Auth's admin API;
// tests/delete-account.test.ts runs it against fakes.
//
// Contract (docs/API.md, "Delete my account"):
//   POST { confirm: "DELETE" } with the person's own token
//   200 { deleted: true }                 the sign-in and everything theirs alone are gone
//   200 { deleted: false, demo: true }    a demo account: nothing was deleted
//   400 invalid_input                     not "DELETE", or no body
//   401 not_signed_in                     no token, an expired token, or an account already deleted
//   403 reauth_required                   the last proof of who they are is over 5 minutes old
//   409 last_admin { detail }             the only school admin of a school
//   429 rate_limited                      more than 5 tries in an hour
//   502 auth_delete_pending               the details are gone but the sign-in could not be
//                                         deleted yet; asking again tries the sign-in again
import { bearer, preflight, readJson, reply, type RpcResult } from '../_shared/http.ts';

export interface DeleteDeps {
  rpc: <T>(fn: string, args: Record<string, unknown>, token: string) => Promise<RpcResult<T>>;
  /** Deletes the Supabase Auth user with the service key. True when it is gone (or was already). */
  deleteAuthUser: (id: string) => Promise<boolean>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function makeHandler(deps: DeleteDeps) {
  return async (req: Request): Promise<Response> => {
    const early = preflight(req);
    if (early) return early;
    const token = bearer(req);
    if (!token) return reply(req, 401, { error: 'not_signed_in' });
    const body = await readJson(req, 1024);
    if (!body || body.confirm !== 'DELETE') return reply(req, 400, { error: 'invalid_input' });

    const r = await deps.rpc<{ deleted?: boolean; demo?: boolean; user_id?: string }>('delete_my_account', { p_confirm: 'DELETE' }, token);
    if (!r.ok || !r.data) {
      const code = r.code ?? 'error';
      if (r.status === 401 || code === 'not_signed_in' || /JWT/i.test(code)) return reply(req, 401, { error: 'not_signed_in' });
      if (code === 'reauth_required') return reply(req, 403, { error: 'reauth_required' });
      if (code === 'last_admin') return reply(req, 409, { error: 'last_admin', detail: r.detail ?? '' });
      if (code === 'rate_limited') return reply(req, 429, { error: 'rate_limited' });
      if (code === 'invalid_input') return reply(req, 400, { error: 'invalid_input' });
      return reply(req, 500, { error: 'error' });
    }
    if (r.data.demo) return reply(req, 200, { deleted: false, demo: true });
    const id = String(r.data.user_id ?? '');
    if (!r.data.deleted || !UUID.test(id)) return reply(req, 500, { error: 'error' });
    // Up to three tries: a short blip should not leave the sign-in behind.
    for (let i = 0; i < 3; i++) {
      if (await deps.deleteAuthUser(id)) return reply(req, 200, { deleted: true });
      await new Promise((ok) => setTimeout(ok, 200 * (i + 1)));
    }
    return reply(req, 502, { error: 'auth_delete_pending' });
  };
}
