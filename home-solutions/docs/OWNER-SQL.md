# Make your first sign-up the owner

1. Open the Command Centre, click **New account**, and sign up with your own email and a password.
2. In the Supabase dashboard, open your project → **SQL Editor** → **New query**, paste the line below, change `OWNER_EMAIL` to the email you just signed up with (keep the quotes), and press **Run**. It should say "Success".
3. Go back to the Command Centre and reload the page: you are now the owner and can activate everyone else in **Settings → Staff & roles**.

```sql
update public.staff set role = 'owner', active = true where email = 'OWNER_EMAIL';
```

Run it once only. Everyone who signs up after you sees "Your account is waiting for the owner to
activate it" until you give them a role and branch.

*Checked on the local test database on 2 December 2026: a fresh sign-up was inactive with no role,
this line made it an active owner (the dashboard's `whoami` returned `role: owner, status: active`),
and the test account was then deleted.*
