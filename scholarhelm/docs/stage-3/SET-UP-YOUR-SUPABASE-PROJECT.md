# Set up your free Supabase project (when you are ready)

You do not need to do this before saying "go" for Stage 4. I can keep building and testing on the local copy. You will need it before anyone outside this computer can try the app. It is free, and it holds **demo data only** until the "Before real data" gate is passed.

**Never paste a password, the `service_role` key or a "secret" key into this chat.** The only values the app will ever use are the Project URL and the publishable (anon) key. Those two are safe to be public.

Button names are as I understand Supabase's dashboard today. If one has moved, look for the nearest match. Steps marked GUESS are ones I could not confirm.

## 1. Create the account and project

1. Go to https://supabase.com and click **Start your project**.
2. Sign in with **Continue with GitHub**. Use the same GitHub account that holds this repository.
3. Click **New project**. If asked for an organisation, create one named `Steven Scale Solutions` on the **Free** plan.
4. Fill in:
   - **Project name:** `scholarhelm-demo`
   - **Database password:** click **Generate a password**. Save it in a password manager. Do not send it to anyone, including me.
   - **Region:** pick the one closest to Jamaica. GUESS: **East US (North Virginia)**. Where the data lives is a decision still waiting from Stage 2 ("data location"). The attorney should confirm it before real data.
5. Click **Create new project** and wait a minute or two.

## 2. Put the database in place (on your own computer)

This uses the Supabase command-line tool. You need Node.js installed; get the "LTS" version from https://nodejs.org.

1. Open a terminal in the `scholarhelm` folder of this repository.
2. Run these one at a time:

```bash
npx supabase login
```

(A browser opens. Click **Authorize**.)

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
```

`YOUR_PROJECT_REF` is the short code in your project's web address: `https://supabase.com/dashboard/project/THIS_PART`. The tool asks for the database password; type it there, not in this chat.

```bash
npx supabase db push
```

This applies all the migration files in order. It does **not** load any test data. The test files only run on the local copy, and refuse to run anywhere else.

## 3. Check it worked

In the dashboard, open **SQL Editor**, click **New query**, paste this and click **Run**:

```sql
select count(*) as tables_without_rls
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
```

The answer must be **0**. If it is not, stop and tell me.

## 4. Switch on the sign-in safety settings (by hand: these are not in the migrations)

In the dashboard, under **Authentication**:

1. **Sign In / Providers** (GUESS on the exact page name):
   - turn **off** "Allow new users to sign up";
   - under **Email**, set minimum password length to **10**, and password requirements to **letters and digits**;
   - click **Save**.
2. **Multi-Factor** (sometimes under **Sign In / Providers → Multi-Factor**): make sure **Authenticator app (TOTP)** is **enabled**. It is free. Leave **Phone** MFA off: it is a paid add-on.
3. **Sessions**, or **Project Settings → JWT** (GUESS): set the access token expiry to **900** seconds (15 minutes).
4. **Rate limits:** leave Supabase's defaults.

After any change here, tell me and I will check it from the app side in Stage 4.

## 5. The two values the app will use

Open **Project Settings → API**, or the **Connect** button at the top. Copy:
- **Project URL**, which looks like `https://abcd1234.supabase.co`;
- **Publishable key** (or **anon public** key).

You can paste these two into the chat; they are meant to be public. **Do not copy** the `service_role` or **secret** key anywhere.

## 6. Things to know about the free plan

- The project **pauses after 1 week with no activity**. Click **Restore project** in the dashboard to wake it.
- There are **no automatic backups** on the free plan. Backups are a Stage 2 decision still open.
- The built-in email sender only reaches your own team, about 2 emails an hour. A real email service is needed before invitations work for parents. [Owner to fill in: email sending service.]
