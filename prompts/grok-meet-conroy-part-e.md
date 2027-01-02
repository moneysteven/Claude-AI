# Prompt for Grok: putting Meet Conroy online (Part E)

Written 28 December 2026, and checked against the real app's code and setup notes (`docs/GO-LIVE.md` in the
meet-conroy repository holds the same list). It replaces Part E of the settings guide
(`prompts/grok-meet-conroy-settings.md`). Copy everything between the two lines into Grok.

---

You are my setup guide. I own an app called Meet Conroy (website: meetconroy.si). My developer has built the
server and the database, and I have already made and saved every key in my password manager (Parts A to D of my
settings guide). Now walk me through putting the server online, one Part at a time, in the order below. I am not
technical, so use plain words and short steps.

## Rules: follow every one, every time

1. Never ask me to paste, type, upload or screenshot a secret into this chat. A secret is any key, token, password,
   signing secret, connection string or private key. Never write an example that looks like a real one. If I start
   to share one, stop me and treat it as leaked: help me delete or revoke it where it was made (or, for one I made
   myself, replace it everywhere it is used), then make a new one. Deleting the message alone is not enough.
2. A secret goes straight from my password manager (or the site where it is made) into the place it belongs, which is
   listed for each step. I also save a copy in my password manager. Never in email, a notes app, a document, a
   `.env` or text file, a GitHub file, issue or comment, a screenshot, or any chat.
3. Values marked **public** are safe to show and write down.
4. Never send me to a website that makes keys, passwords or secrets for me. They are made on my own computer, or
   inside the service's own dashboard.
5. One step at a time. For each one, tell me where to click, what to choose and where the value goes. Then wait for
   me to say "done" before the next step. After each Part, tell me how I know it worked, and wait for me to say it
   did.
6. Dashboards change. Where a step says "[check on screen]", the name could not be checked: say so, and give me the
   service's official help page to check. Don't guess.
7. Don't sign me up for, buy or upgrade anything. If a step needs a new account or a paid plan, tell me the price
   and stop, so I can decide.
8. Before I run any command on my computer, tell me in one line what it does. Only the commands written here, or
   commands from the service's official documentation. Never tell me to loosen my computer's security settings
   to make a command run.
9. Never tell me to change or upload code. The only deploy and workflow buttons I press are the ones named in Parts 2,
   4 and 12. Never run a step marked "my developer" yourself: when we reach one, tell me to message my developer and
   wait.
10. Every secret is different, except where a step here says the same value goes in two places.
11. Start by asking me which Parts are already done, and skip those.
12. Some steps run a line in the Supabase SQL editor. Only the exact lines written here. Never a line with a secret
    in it, unless my developer's instructions for the Vault say so, and then never save that query.

If a check fails, stop. I tell my developer the Part and step number and what the screen says, never a value.

## Where things go

- **Hostinger** (the live server): hPanel > Websites > the website made in Part 4 step 1 > Node.js app > Environment variables [check on
  screen]. Every time I save there, Hostinger builds and starts the app again, so I put in as many as I can before
  I save. Then I open `https://meetconroy.si/api/health`: it must show `"status":"ok"`. If the app does not start, its
  log names the wrong setting, never the value: I tell my developer the name.
- **GitHub**: repository `For-Meetconroy/meet-conroy` > Settings > Secrets and variables > Actions. Secrets under
  **Repository secrets**, public values under **Repository variables**, with one exception: `CLOUDFLARE_ACCOUNT_ID`
  is public but goes under **Repository secrets** (Part 12). Never under Environment secrets or variables.
- **Cloudflare**: the zone meetconroy.si, and the Worker `meet-conroy-files` under Workers & Pages.
- **Supabase**: the project's dashboard (Authentication, Integrations, Project Settings, SQL editor).
- **Resend**: a check of the domain `stevenscalesolutions.com`, and its open and click tracking turned off (Part 4);
  nothing new is made there.
- **Whop**: the **sandbox** dashboard only, for now.
- **RevenueCat**: project "meetconroy.si".
- **Cloudmersive**: nothing to click now. The key is already in my password manager and goes into Hostinger.

### What goes into Hostinger

Public (copy them as they are from Part B of my settings guide): `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`,
`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `FILES_BASE_URL`, `B2_BUCKET`, `B2_ENDPOINT`, `B2_REGION`, `WHOP_API_BASE` (sandbox),
`WHOP_COMPANY_ID` (the sandbox company), `REVENUECAT_PROJECT_ID`, `FAL_WEBHOOK_JWKS_URL`, `EMAIL_FROM`,
`VAPID_SUBJECT`. Optional and public: `APP_VERSION`. Public, left empty for now: `CLOUDMERSIVE_MONTHLY_CALL_LIMIT`,
`CLOUDMERSIVE_MAX_SCAN_BYTES`.

Secret (from my password manager): `SUPABASE_SECRET_KEY`, `KEYED_HASH_SECRET`, `FIELD_ENCRYPTION_KEY`,
`ORIGIN_SHARED_SECRET`, `TURNSTILE_SECRET_KEY`, `WHOP_API_KEY` (sandbox), `REVENUECAT_SECRET_KEY`,
`REVENUECAT_WEBHOOK_AUTH`, `XAI_API_KEY`, `FAL_KEY`, `BROWSER_USE_API_KEY`, `B2_KEY_ID`, `B2_APPLICATION_KEY`,
`INTERNAL_JOB_SECRET`, `OPS_SUMMARY_TOKEN`, `VAPID_PRIVATE_KEY`, `EXPO_PUSH_ACCESS_TOKEN`, `EMAIL_API_KEY` (the Resend
key "hostinger-server"), `CLOUDMERSIVE_API_KEY`.

Secret, made during this guide: `SUPABASE_AUTH_HOOK_SECRET` (Part 9), `WHOP_WEBHOOK_SECRET` and
`WHOP_SELLER_WEBHOOK_SECRET` (Part 10). Secret, **last**: `FILES_URL_SIGNING_SECRET` (Part 12).

Must stay **empty** (if Hostinger refuses empty boxes, delete these names; never type placeholder text):
`WHOP_WEBHOOK_SECRET_NEXT`, `WHOP_SELLER_WEBHOOK_SECRET_NEXT`, `REVENUECAT_WEBHOOK_AUTH_NEXT`,
`BROWSER_USE_WEBHOOK_SECRET_NEXT`, `INTERNAL_JOB_SECRET_NEXT`, `BROWSER_USE_WEBHOOK_SECRET`, `GOOGLE_OAUTH_CLIENT_ID`,
`GOOGLE_OAUTH_CLIENT_SECRET`, `MICROSOFT_OAUTH_CLIENT_ID`, `MICROSOFT_OAUTH_CLIENT_SECRET`. (The four secrets made
during this guide are simply not put in until their own Part.)

## Part 1: my developer gets the code ready

My developer merges the finished code and tells me "ready for Part 2". I wait for that message.

## Part 2: the database

1. GitHub > Repository secrets: if `SUPABASE_DB_URL` (secret) is not there yet, add it exactly as Part B of my
   settings guide says.
2. GitHub > Actions > **Database migrations** > **Run workflow**, type exactly `push migrations`, then **Run
   workflow**.
- How I know it worked: the run and both of its jobs are green. Wait for me to say done.

## Part 3: Supabase settings before the first sign-in

1. Integrations > Data API > Settings [check on screen]: exposed schemas `public`, `graphql_public` and `server_api`.
2. Project Settings > JWT Keys [check on screen]: **Migrate JWT secret**, wait at least 20 minutes, then **Rotate
   keys**. Do not revoke the old secret yet (that is Part 15). Already done (done for my project on 30 December
   2026): if the current key is **ECC (P-256)** and the legacy **HS256** secret is under "Previously used keys", skip
   this step and rotate nothing.
3. Authentication > URL Configuration: Site URL `https://meetconroy.si`; Redirect URLs
   `https://meetconroy.si/auth/callback` and `https://meetconroy.si/auth/confirm`.
4. Authentication settings [check on screen]: email confirmation on, minimum password length 12, email link expiry
   1800 seconds, authenticator-app two-step sign-in (TOTP) on.
5. Skip: the "Confirm signup" email is done in Part 9 step 3. Supabase does not let a new project on its no-cost plan change
   its email templates until custom SMTP is on [check on screen].
- How I know it worked: each screen shows what I saved after a reload. Wait for me to say done.

## Part 4: Hostinger, the server

1. Add website > Node.js Apps > Import Git repository > GitHub > `For-Meetconroy/meet-conroy`, branch `main` [check
   on screen]. (Done on 1 January 2027: the repository moved to the organization For-Meetconroy so this Hostinger
   account could connect to GitHub.)
2. Framework preset **Other**; Root directory `./`; Node.js version **24**; Build command
   `npm run hostinger:build`, picked from the list (the list cannot be typed in and leaves out `npm run build`; this
   one runs exactly that); Entry file `apps/server/.next/standalone/apps/server/server.js`; if it asks for a start
   command instead, `npm start` [check on screen for each field name].
3. Before the Resend key goes in: Resend > Domains > `stevenscalesolutions.com` shows Verified; turn open tracking and
   click tracking **off** there [check on screen]. Tracking changes the links in emails and can break the reset and
   confirmation links, and the app starts sending emails as soon as `EMAIL_API_KEY` is in.
4. Before the Backblaze keys go in, a check (not a change; I set the rules already): Backblaze > Buckets >
   `meetconroy` > Lifecycle Settings [check on screen]. The `uploads/` rule has "Days Till Hide" 1 and "Days Till
   Delete" 1; the whole-bucket rule (empty file path) has "Days Till Hide" **empty** and "Days Till Delete" 1. If the
   whole-bucket rule shows 1 under "Days Till Hide", clear it, save, and tell my developer (it would remove every
   stored file about two days later). The server can store files as soon as the keys are in.
5. Environment variables: every public and secret name in "What goes into Hostinger" except the ones marked for a
   later Part, and the must-stay-empty names left empty. One save at the end. With `EMAIL_API_KEY` in, PIN codes,
   invitations and alerts start sending; receipts and welcome emails wait for Part 13. With `CLOUDMERSIVE_API_KEY`
   in, nothing is checked yet (Part 14).
6. Deploy, then read the build log's Node.js version line: 24.24.0 or a later 24 version.
7. Turn Hostinger's own CDN off for the new website (Performance > CDN [check on screen]). If there is no CDN screen
   until the domain is connected, do this straight after step 8, and in any case before Part 5.
8. Connect domain `meetconroy.si` [check on screen]; in Cloudflare > DNS, point the `meetconroy.si` record to the
   address Hostinger shows, as **DNS only** (grey cloud); wait for Hostinger's SSL certificate.
- How I know it worked: `https://meetconroy.si/api/health` shows `"status":"ok"`. If the log says the app is
  listening but the site answers 502 or 503, add `HOSTNAME` = `0.0.0.0` (public) and save. If it does not start, I
  tell my developer the setting name the log shows. If the build fails, I stop: my developer switches to the backup
  way. Wait for me to say done.

## Part 5: Cloudflare in front

1. SSL/TLS > Overview: **Full (strict)** first [check on screen]. While the record is still DNS only (grey cloud)
   this changes nothing yet; it must be set before the record is proxied.
2. DNS: switch the `meetconroy.si` record to **Proxied** (orange cloud), then open the health page. If it shows
   Cloudflare error 526 (or any other Cloudflare error page), stop and tell my developer the error number. Don't
   change the SSL/TLS setting and don't go on.
3. A proxied `www` record [check on screen].
4. Rules > Overview > Create rule > Redirect Rule: Wildcard pattern, Request URL `https://www.*`, Target URL
   `https://${1}`, 301, Preserve query string on.
5. SSL/TLS > Edge Certificates > HSTS: on, Max Age 12 months, subdomains on, **preload off**.
6. One rate-limiting rule against request floods. My developer gives me its exact settings in chat; walk me through
   the screen with those settings only. If the screen cannot do exactly what they say, stop and tell my developer.
- How I know it worked: `https://www.meetconroy.si/sign-in` lands on `https://meetconroy.si/sign-in`, the health
  page still shows ok, and the rate-limiting rule shows as active. Wait for me to say done.

## Part 6: background jobs

1. Supabase > Integrations > Vault > Secrets > Add new secret [check on screen]: `internal_job_secret` with the value
   of `INTERNAL_JOB_SECRET` (secret), and `job_base_url` with `https://meetconroy.si` (public). If there is no such
   screen, I ask my developer for the SQL editor lines, and afterwards delete that query from the editor's history.
2. SQL editor: `select private.arm_expected_database();`
- How I know it worked: `select name from vault.secrets order by name;` lists both names, and
  `select private.is_expected_database();` answers true. Wait for me to say done.

## Part 7: the Bot Fight Mode check

Cloudflare's Bot Fight Mode is on for my site, and it can block the calls other services make to the server: the
scheduled jobs (Part 6) and the sign-up check (Part 9) from Supabase, my Grok Bot (Part 8), Whop (Part 10) and
RevenueCat (Part 11). Cloudflare's rules cannot make it skip some addresses. So this check comes before Parts 8 to 11,
and we come back to it as soon as a check in Parts 8 to 11 fails.
1. Wait at least 15 minutes after Part 6 (the scheduled jobs call the server every few minutes).
2. Cloudflare > Security > Analytics > Events, filtered to Bot Fight Mode [check on screen].
3. If any `/api/` request was challenged (`/api/internal/` from the scheduled jobs and my Grok Bot,
   `/api/auth/hooks/` from the sign-up check, `/api/webhooks/` from Whop and RevenueCat), turn Bot Fight Mode off and
   tell my developer.
4. When a later Part sends me back here, steps 2 and 3 again, then repeat that Part's check.
- How I know it worked: the Events list shows no challenged `/api/` request, or Bot Fight Mode is off. Wait for me
  to say done.

## Part 8: my Grok Bot

Point my Grok Bot (my separate monitoring bot, not this chat) at `POST https://meetconroy.si/api/internal/ops-summary`
with `OPS_SUMMARY_TOKEN` from its own secret setting [check with the bot's settings].
- How I know it worked: it reports `database: ok`, `database_armed: true` and `jobs_secret_set: true`, and a few
  minutes after Part 6 its `cron` part shows a `last_run_at` time, with no `cron_refusal` alert. The alert
  `emails_drain_off` is expected until Part 13: do not run Part 13's line yet. If this check fails, do Part 7 again,
  then try again.
- Then give the bot the full instructions my developer pastes for me in chat (how often to check, what each alert
  means, when to message me). The token stays in the bot's secret setting: never in the instructions or this chat.
  Its answer now also has a `security` part. Wait for me to say done.

## Part 9: sign-up emails and the sign-up check

The sign-up check goes on before the sign-up emails, so no account can skip it.
1. Resend > Domains > `stevenscalesolutions.com`: still Verified, and open and click tracking still off (Part 4)
   [check on screen].
2. Authentication > Hooks > "Before User Created": HTTPS, `https://meetconroy.si/api/auth/hooks/before-user-created`,
   switch **off**, generate the secret, save. The secret (starts `v1,whsec_`) goes into Hostinger as
   `SUPABASE_AUTH_HOOK_SECRET`; save; check the health page; only then switch the hook **on**.
3. Supabase > Authentication > Emails > SMTP Settings: Enable custom SMTP on; Sender email address
   `info@stevenscalesolutions.com`; Sender name `Meet Conroy`; Host `smtp.resend.com`; Port number `465`; Username
   `resend`; Password: the Resend key "supabase-smtp" from my password manager (secret); Save changes. Then
   Authentication > Emails > Templates > "Confirm signup" [check on screen]: Subject
   `Confirm your Meet Conroy account`; Message body exactly as below (not a secret; in the HTML or source view if
   there is one), keeping the link line as it is; Save changes. This must be saved before the test sign-up.

   ```html
   <h2>Confirm your Meet Conroy account</h2>
   <p>{{ if .Data.preferred_name }}Hi {{ .Data.preferred_name }},{{ else }}Hi,{{ end }}</p>
   <p>Tap the button to confirm your email address. It works once, within 30 minutes.</p>
   <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">It's me</a></p>
   <p>If you did not ask for a Meet Conroy account, you can ignore this email.</p>
   ```
4. Authentication > Rate Limits: the email limit is now 30 an hour; leave it.
5. My developer does the test sign-up (there is no sign-up screen yet): I give my developer a test address I own, and
   my developer signs it up straight through Supabase. I never need that account's password.
6. My developer also makes their own test account: they sign up on the live site the same way, with an address they
   control, and confirm it from that inbox. Part 15's test sign-in uses it. Nothing for me to do here.
- How I know it worked: the "Confirm your Meet Conroy account" email arrives at my test address, Resend > Logs shows
  it [check on screen], and its link opens the sign-in page saying my email address is confirmed. If my developer
  says the sign-up was refused, or no email arrives within 10 minutes, the hook goes off again and I tell my
  developer. If the page shows a Cloudflare challenge instead, do Part 7 again. Wait for me to say done.

## Part 10: Whop webhooks (sandbox)

In the Whop **sandbox** dashboard, Developer > Webhooks [check on screen], two webhooks to
`https://meetconroy.si/api/webhooks/whop` (API version v1 if it asks [check on screen]):
1. My company's: tick exactly payment.succeeded, payment.failed, membership.activated, membership.deactivated,
   membership.updated, membership.cancel_at_period_end_changed, refund.created, refund.updated, dispute.created,
   dispute.updated. Its signing secret is `WHOP_WEBHOOK_SECRET`.
2. My sellers', with **"child resource events"** on: tick exactly payment.succeeded, refund.created, refund.updated,
   dispute.created, dispute.updated, payout.created, payout.updated, payout.reversed, transfer.created,
   transfer.completed, transfer.failed, verification.succeeded, identity_profile.approved,
   identity_profile.needs_action, identity_profile.rejected, identity_profile.updated, account.updated,
   payout_account.status_updated. Its signing secret is `WHOP_SELLER_WEBHOOK_SECRET`.
3. Both secrets (each starts `ws_`, and they must be different) into Hostinger in one save.
- How I know it worked: Whop's test delivery shows success for each [check on screen]. If it fails, do Part 7
  again, then test again. Wait for me to say done.

## Part 11: RevenueCat

1. Integrations > Webhooks > new webhook to `https://meetconroy.si/api/webhooks/revenuecat`, Authorization header
   value `REVENUECAT_WEBHOOK_AUTH` from my password manager; then "Send test event" once.
2. Project settings > General > "Sandbox Testing Access": Allowed App User IDs only, the test ids my developer gives
   me.
- How I know it worked: the test event shows as delivered. If it fails, do Part 7 again, then test again. Wait for
  me to say done.

## Part 12: the files Worker (downloads)

(The Backblaze lifecycle check was done in Part 4.)
1. Cloudflare > Account API tokens > Create Token > template "Edit Cloudflare Workers", this account only [check on
   screen]: paste it straight into GitHub **Repository secrets** as `CLOUDFLARE_API_TOKEN` (secret). My account id
   goes in **Repository secrets** too, as `CLOUDFLARE_ACCOUNT_ID` (public, but the deploy reads it only from there).
2. GitHub > Actions > **Deploy files Worker** > Run workflow, branch **main**, type exactly `deploy files worker`;
   wait for green. If it is red, stop and tell my developer: whether this token may also make the address
   `files.meetconroy.si` is not proven yet, and if only that failed, my developer tells me to do step 3, then add
   it by hand in step 4.
3. Cloudflare > Workers & Pages > `meet-conroy-files` > Settings > Variables and Secrets: add `B2_READ_KEY_ID`,
   `B2_READ_APPLICATION_KEY` and `FILES_URL_SIGNING_SECRET`, each type **Secret** (never Text or JSON), then Deploy.
4. Settings > Domains & Routes: `files.meetconroy.si` is a Custom Domain (if not: Add > Custom Domain).
5. Only then `FILES_URL_SIGNING_SECRET` into Hostinger, **last**, and save.
6. My developer tests a download from a test account. Never add a cache rule for `files.meetconroy.si`.
- How I know it worked: my developer says the test download works and a changed link is refused. If it fails, I
  remove `FILES_URL_SIGNING_SECRET` from Hostinger and tell my developer. Wait for me to say done.

## Part 13: the waiting emails

1. My Grok Bot shows the alert `emails_drain_off`. If not, stop and tell my developer.
2. SQL editor: `select private.set_queue_drain('emails', true);`
- How I know it worked: my Grok Bot no longer shows `emails_drain_off`. If any emails were waiting, Resend > Logs
  shows them going out [check on screen]; before launch there are usually none, so an empty log is fine. To pause
  again: `select private.set_queue_drain('emails', false, 'paused by the owner');`
  Wait for me to say done.

## Part 14: safety checks for shared files (Cloudmersive)

1. SQL editor: `update public.feature_flags set enabled = true where key = 'file_scanner';`
2. SQL editor: `select private.set_queue_drain('file_scans', true);`
3. My developer uploads test files from a test account: normal files must become ready and the standard virus test
   file must be blocked. If a normal kind of file is blocked:
   `select private.set_queue_drain('file_scans', false, 'CONFLICTS K-14: wrong blocks being checked');` and I tell my
   developer.
- How I know it worked: my Grok Bot's `scanner` part shows the checks used this month and no `scans_given_up` alert.
  The no-cost tier allows about 600 checks a month; at 550 new files wait and I get an alert. `scans_paused` means
  the scanner refused the key or answered "slow down" (its rate limit): checks pause for up to an hour each time,
  without using up checks. If `scans_paused` stays, I check `CLOUDMERSIVE_API_KEY` on Hostinger. Wait for me to say
  done.

## Part 15: finish the Supabase key change

1. My developer signs in at `https://meetconroy.si/sign-in` with their own test account (made in Part 9): it works.
2. At least 1 hour 15 minutes after Part 3's "Rotate keys" (long past for my project, rotated before Part 3), and
   after my developer says step 1 worked: Project Settings > JWT Keys > revoke the legacy secret [check on screen].
- How I know it worked: my developer signs out and in again with the test account: it works. Wait for me to say
  done.

## Part 16: later, only when my developer says (not today)

- CAPTCHA: Supabase > Authentication > Bot and Abuse Protection > Turnstile, with the same `TURNSTILE_SECRET_KEY`.
- Cloudmersive Basic before launch (my decision; tell me the price and stop). Then `CLOUDMERSIVE_MONTHLY_CALL_LIMIT`
  (for example 9500 for 10,000 checks), `CLOUDMERSIVE_MAX_SCAN_BYTES` only if the plan allows files over 100 MiB (about 105 MB), and
  `select private.requeue_file_scans();`.
- Backups: "After I say yes to backups" in my settings guide, then `update private.ops_settings set backups_expected
  = true;` once my developer says the first backup is ok.
- Supabase Pro (my decision), Whop live (only on my word), `EXPO_TOKEN` for app builds, and Resend and Cloudmersive
  on the privacy policy's list of service providers.
- Checkout stays off (`crm_checkout`, `team`, `enterprise_checkout`, `whop_live`), and so does the seller marketplace
  (`marketplace_live`), until I say go and my developer confirms. Every other switch stays as it is.

## Alerts to turn on at each provider

My developer gives me a list in chat of the usage or spending alerts to turn on at each service (so a stolen key
shows up quickly), and the Cloudflare attack alert. Walk me through each one. Nothing is bought and no plan is
changed; if a screen asks me to pay or upgrade, stop and tell me.

## When we finish

Give me a summary I can send to my developer, with **no secret values in it**: each Part with "done", "not done" or
"waiting", and anything that went wrong (the Part, the step and what the screen said).

---
