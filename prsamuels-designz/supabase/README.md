# The shop's database (Supabase)

## Update the live shop (project already set up)

Do this once. It adds rules and columns, and keeps every chart, order, request and setting.

1. In Supabase, open **SQL Editor > New query**.
2. Paste in **all** of `migrations/001_launch_fixes.sql` and press **Run**. It should say
   *Success*. If it shows an error, nothing was changed: copy the message and ask for help.
3. Open another **New query** and do the same with **all** of `migrations/002_payment_methods.sql`
   (bank transfer or pay in person). It must come after 001.
4. Do the same with **all** of `migrations/003_my_orders.sql` (My orders for returning
   customers). It must come after 002.
5. Do the same with **all** of `migrations/004_policy_versions.sql` (keeps track of which
   policy text a customer agreed to). It must come after 003.
6. Upload the new `site/` folder straight afterwards. The old website files can't place
   orders once the update is in, and the new ones can't before it.

**Never run `setup.sql` again on this project.** It would bring the old, weaker rules back.
If that ever happens, run 001, 002, 003 and 004 again, in that order. All four are safe to repeat.
Don't run 001, 002 or 003 again by itself: that would undo part of what the later files added.

## The dashboard as an app

The dashboard is only at `/owner/` on the shop's web address. The shop never links to it, and
search engines are told not to list it. That address is not a secret: the owner's login is
what protects it. To keep it on a phone, open it, sign in, then:

- **iPhone:** Safari > Share > *Add to Home Screen*.
- **Android:** Chrome > menu > *Add to Home screen* or *Install app*.

It appears as **PRS Owner** with its own icon.

## Order emails (free, optional, off until you do this)

The dashboard emails the owner about each new order and request, and emails customers their
reference. It uses [Brevo](https://www.brevo.com), whose free plan sends up to 300 emails a day.

1. **Brevo account.** Sign up, then under *Senders, Domains* add a sender. A sender on the
   shop's own domain is best (for example orders@ the shop's address), with the DNS records
   Brevo shows you. Emails sent from a Yahoo or Gmail address often land in spam.
2. Create an **API key** in Brevo (*SMTP & API > API keys*). Treat it like a password.
3. In Supabase, open **Edge Functions > Deploy a new function > Via editor**. Name it exactly
   `notify-owner`, paste in `functions/notify-owner/index.ts` and deploy.
   Then open the function's details and turn **Verify JWT off**. It checks its callers itself.
4. In **Edge Functions > Secrets**, add these five. They live only in Supabase:

   | Name | Value |
   |---|---|
   | `BREVO_API_KEY` | the key from step 2 |
   | `SENDER_EMAIL` | the sender from step 1 |
   | `OWNER_EMAIL` | where the owner wants the alerts |
   | `SITE_URL` | the shop's address, for example `https://www.example.com/` |
   | `WEBHOOK_SECRET` | any long random text you make up |

5. In **Database > Webhooks** (turn webhooks on if asked), create **two**: one for the table
   `orders`, one for `requests`. For each: event **Insert** only, type **HTTP Request**,
   method **POST**, URL `https://YOUR-PROJECT.supabase.co/functions/v1/notify-owner`, and one
   extra HTTP header named `x-webhook-secret` with the same text as `WEBHOOK_SECRET`.
6. In the dashboard, open **Settings** and press **Send a test email**. When it arrives,
   the emails are on, and the privacy policy mentions Brevo.

## "Forgot password" emails (off until you do this)

Supabase's built-in email reaches only members of the Supabase team, so it needs an email service.

1. In Brevo, open *SMTP & API > SMTP* and create an **SMTP key** (not the API key).
2. In Supabase, open **Authentication > Emails > SMTP Settings**, turn on custom SMTP and enter
   host `smtp-relay.brevo.com`, port `587`, your Brevo login, the SMTP key and the sender.
3. In **Authentication > URL Configuration**, set *Site URL* to the shop's address and add
   `https://THE-SHOP-ADDRESS/owner/` under *Redirect URLs*.
4. In `site/site.config.js`, set `help: { resetEmail: true, ...` and upload the file.
5. Test it: sign out, choose **Forgot password?** and follow the email.

Until then the dashboard says who to contact. You can also set a new password for the owner in
**Authentication > Users**.

## Extra spam check (optional)

The shop already has per-visitor limits and a hidden trap for spam programs. If spam still
gets through, add Cloudflare Turnstile (free).

1. In [Cloudflare](https://dash.cloudflare.com), open **Turnstile**, add the shop's address and
   copy the **site key** and the **secret key**.
2. Deploy `functions/human-check/index.ts` as an Edge Function named exactly `human-check`,
   and turn **Verify JWT off** for it.
3. In **Edge Functions > Secrets**, add `TURNSTILE_SECRET` with the secret key.
4. In the dashboard, open **Settings > Extra spam check**, paste the **site key** and save. The
   dashboard checks that the function works before switching it on.

## Setting up a brand new project

1. Create a project at https://supabase.com and keep the database password somewhere safe.
2. In **SQL Editor**, run all of `setup.sql`, then each file in `migrations/`, in
   number order: `001_launch_fixes.sql`, `002_payment_methods.sql`, `003_my_orders.sql`,
   `004_policy_versions.sql`.
   Optional: run `sample-charts.sql` for sample charts. Samples can be seen but never ordered.
3. In **Authentication > Sign In / Providers**, turn off *Allow new users to sign up*.
4. In **Authentication > Users**, create the owner's login and tick *Auto Confirm User*. Then run:

   ```sql
   insert into public.owners select id from auth.users where email = 'OWNER-EMAIL-HERE';
   ```

5. Copy the *Project URL* and the *publishable* key into `site/site.config.js`, run
   `node tools/build.mjs` (it writes the project's address into the security headers), and
   upload `site/`. Never use the *secret* or *service_role* key there.

## Good to know

- **Free projects pause** after about a week without visits. Press *Restore* in Supabase.
- **Backups:** the free plan has none. In the dashboard, open *Settings > Download backup*
  every week or so. Bank details are left out.
- **Pictures nobody uses** any more are deleted once a day when the dashboard opens.

## What protects the shop

- Visitors can read only what is on show, and can never list orders, requests or bank details.
- Orders go through one function that looks up every price, and refuses samples, sold-out and
  hidden charts. The same checkout sent twice makes one order.
- Paying in person is accepted only with a pickup method, and the database checks it.
- Bank details reach a customer only with their own bank-transfer order, after the owner has confirmed it,
  while it is unpaid and the total is known.
- Tracking needs the reference and the matching phone or email. Wrong guesses are limited.
- Limits are per visitor, so one person can't close the shop for everyone.
- A reference picture can be uploaded only for a request made in the last 15 minutes, once.
