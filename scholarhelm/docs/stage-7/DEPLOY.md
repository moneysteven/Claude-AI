# Put the app online for free (demo data only)

This puts a **demo** copy online so people at the pilot school can try it on their own phones. It must hold **demo data only** until every box in `BEFORE-REAL-DATA.md` is ticked. The app enforces this: live mode cannot be switched on until then, and only you can switch it on, by hand.

Everything here is free:
- Supabase, Free plan: the database and sign-in.
- Cloudflare Pages, Free plan: the website.
- GitHub: the code and the automatic checks.

No credit card is needed for any of them. GUESS: plans change; check each site's pricing page before you start.

**Never paste a password, the `service_role` key, a "secret" key or a database connection string into a chat, an email or the code.** The app only ever needs two values, the Project URL and the publishable key, and both are meant to be public.

Button names are as I understand each dashboard today. If one has moved, look for the nearest match. Names I could not confirm are marked GUESS.

## Step 1. The database (Supabase)

Follow `docs/stage-3/SET-UP-YOUR-SUPABASE-PROJECT.md` sections 1 to 5. They cover:
- creating the free project;
- `npx supabase db push`, which applies all 25 migration files;
- the sign-in safety settings;
- copying the two public values.

Then also:

1. **Required codes for staff.** Under **Authentication > Multi-Factor**, make sure **Authenticator app (TOTP)** is **Enabled**. The app requires the code for admins, the Ministry and teachers, and once per phone for drivers.
2. **Our own rate limits.** These are part of the migrations, so `db push` already switched them on. To check:
   1. Open **SQL Editor > New query**.
   2. Run `select setting from pg_db_role_setting s, unnest(s.setconfig) setting where setting like 'pgrst.db_pre_request%';`
   3. The answer must be `pgrst.db_pre_request=api_guard.pre_request`.
3. **Load the demo school** (fake people only) so testers can sign in. In **SQL Editor > New query**:
   1. Paste the whole of `supabase/seed/demo.sql` from this repository.
   2. Click **Run**.

   It refuses to run if live mode is on. To remove it later, run `supabase/seed/remove-demo.sql` the same way.

## Step 2. The website (Cloudflare Pages)

1. Go to https://dash.cloudflare.com and click **Sign up**. Use an email you control and the **Free** plan.
2. In the left menu click **Workers & Pages**, then **Create** (GUESS: may say **Create application**). Choose the **Pages** tab, then **Connect to Git** (GUESS: may say **Import an existing Git repository**).
3. Click **Connect GitHub**, and allow access to **only** the `Claude-AI` repository (choose **Only select repositories**). Click **Install & Authorize**.
4. Pick the `Claude-AI` repository and click **Begin setup**.
5. Fill in:
   - **Project name:** `scholarhelm-demo`. Your address becomes `https://scholarhelm-demo.pages.dev`; if the name is taken, pick another.
   - **Production branch:** the branch you want online. Until you merge the work, choose `claude/kind-pasteur-r8y0c3`.
   - **Framework preset:** `None`.
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory (advanced):** `scholarhelm/app`
6. Under **Environment variables (advanced)**, click **Add variable** three times:

   | Variable name | Value |
   |---|---|
   | `NODE_VERSION` | `22` |
   | `VITE_SUPABASE_URL` | your Project URL, like `https://abcd1234.supabase.co` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | your **publishable** (anon) key |

   Leave `VITE_VAPID_PUBLIC_KEY` out for now; lock-screen alerts stay off.
7. Click **Save and Deploy**. Wait for "Success" (2 to 4 minutes), then click the `*.pages.dev` link.

The build writes the security headers file (`_headers`) by itself. It allows only your own Supabase project and the map pictures.

## Step 3. Tell Supabase the website's address

Password-reset emails link back to the website, so Supabase must know its address.

1. In Supabase, open **Authentication > URL Configuration**.
2. **Site URL:** `https://scholarhelm-demo.pages.dev` (your address from step 2).
3. Under **Redirect URLs**, click **Add URL** and enter `https://scholarhelm-demo.pages.dev/reset-password`. Click **Save**.

Leave out wildcards such as `/**`. The app only ever sends people back to `/reset-password`.

## Step 4. Check it from the outside

On your computer, in the `scholarhelm` folder, run:

```bash
node scripts/check-deployment.mjs https://scholarhelm-demo.pages.dev
```

It must end with **0 failed**. It checks 25 things, including:
- the security headers;
- that `http://` is sent to `https://`;
- that links to screens work;
- that no secret key is in the app's code;
- that a stranger reads nothing from 11 tables of pupil and staff information and can call no server function;
- that public sign-up is off.

It needs no keys: it finds the public ones the same way any visitor's browser does.

If "public sign-up is switched off" fails:
1. Switch off **Allow new users to sign up** (Authentication > Sign In / Providers).
2. Delete the test account it names, under Authentication > Users.

Tested here against Cloudflare's own local runner with the local Supabase copy:
- 23 of 23 checks passed (the https redirect check only runs online);
- a deliberately broken copy, with no headers and a fake secret planted, failed as it should.

## Step 5. Sign in once as each role

Use the demo logins from the README. On a real phone, check that:
- the admin and the teacher are asked for the code;
- the driver is asked once, then not again on that phone;
- the parent sees Kemar's attendance and bus.

## Updating the website later

Each push to the production branch rebuilds the site by itself. The GitHub checks (`.github/workflows/scholarhelm.yml`) run on every push. Don't merge anything whose checks are red.

## Keeping the free project awake

A free Supabase project pauses after about a week with no use (GUESS: check the current rule). To wake it, open the dashboard and click **Restore project**. During the pilot, daily use keeps it awake.

## Lock-screen alerts (optional, later)

These are switched off. To switch them on, follow the steps in `docs/stage-6/OWNER-ANSWERS.md`, section 13. Not tested end to end.
