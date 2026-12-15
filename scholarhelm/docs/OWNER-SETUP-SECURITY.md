# ScholarHelm JA: owner set-up for the security features

Written Tuesday 15 December 2026 for the owner's "five security features" (`docs/SPEC.md`), as changed by "stay signed in". Everything here is free. Real keys never go in the repository or in chat: they go only where each step says.

Sources were checked on 15 December 2026 with a web search. The official pages themselves (supabase.com, resend.com, developers.cloudflare.com) could not be opened from the build computer, so the names below come from their search results and summaries. Screen names change from time to time: if a name differs slightly, look for the nearest match.

## 1. Authenticator app and backup codes

Nothing to buy or switch on: authenticator apps (TOTP) are free on every Supabase plan and on by default.

1. Check it is on: Supabase dashboard, your project, **Authentication**, then **Multi-Factor** (sometimes shown under **Sign In / Providers**). "Authenticator app (TOTP)" must be enabled for both enrolling and verifying. Phone (SMS) codes stay off.
2. After the database changes are pushed (`supabase db push`), check the guard that stops someone removing an authenticator without the password. In the dashboard, **SQL Editor**, run:

   ```sql
   select tgname from pg_trigger where tgname = 'scholarhelm_guard_factor_delete';
   ```

   One row means it is in place. No row means the hosted project refused it (the push prints "could not add the authenticator removal guard"); then tell Steven Scale Solutions, because removing an authenticator through Supabase directly would need only a code.
3. Lost phone (decision Q22, school admin with Steven Scale Solutions as back-up). The person signs in with the password and one of their backup codes. To give them a new authenticator, the platform team removes the old one in the **SQL Editor** (the dashboard's own "remove factor" button is refused on purpose):

   ```sql
   delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'PERSON@EXAMPLE');
   ```

   The person then signs in again and sets up the authenticator from scratch, with new backup codes.
4. Tell staff: the authenticator is required for admins, teachers and drivers; the code is asked only the first time they sign in on a new phone or computer; they save the 10 backup codes somewhere private.
