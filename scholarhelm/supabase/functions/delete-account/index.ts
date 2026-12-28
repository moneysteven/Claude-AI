// ScholarHelm JA - `delete-account` Edge Function: "Delete my account" in
// Settings (Checkpoint 7, owner, 28 December 2026: "Apple requires it").
// Contract: docs/API.md, "Delete my account (Edge Function delete-account)".
//
//   1. public.delete_my_account('DELETE'), with the person's own token, checks
//      it is really them (a fresh proof), the last-admin and demo rules and the
//      hourly limit, then removes what is theirs alone and keeps the school's
//      records (supabase/migrations/20261228100000_ck7_delete_account.sql).
//   2. This function then deletes the sign-in with Supabase Auth's admin API.
//      The service key is read from the function's settings and never leaves
//      the server. Deleting the sign-in ends every session at once.
import { rpc } from '../_shared/http.ts';
import { deleteUserChecked } from '../_shared/authadmin.ts';
import { reply } from '../_shared/http.ts';
import { makeHandler } from './handler.ts';

const handle = makeHandler({ rpc: (fn, args, token) => rpc(fn, args, token), deleteAuthUser: deleteUserChecked });
Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
