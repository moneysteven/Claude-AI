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

## 2. Password reset emails (Supabase Auth with Resend)

The reset is now Supabase Auth's own email with a link. Resend sends it on its free plan (about 3,000 emails a month and 100 a day when last known; check resend.com/pricing, it was not checked today). Supabase's built-in sender only allows a couple of emails an hour and is not for real use.

Sources (15 December 2026, search results; resend.com and supabase.com could not be opened from the build computer, so check the names on screen): [Resend: send with Supabase SMTP](https://www.resend.com/docs/send-with-supabase-smtp), [Resend: send with SMTP](https://resend.com/docs/send-with-smtp), [Resend: add a domain](https://resend.com/docs/add-a-domain), [Resend: domain not verifying](https://www.resend.com/docs/knowledge-base/what-if-my-domain-is-not-verifying), [Resend: Cloudflare DNS](https://resend.com/docs/guides/dns/cloudflare), [Supabase: custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [Supabase: rate limits](https://supabase.com/docs/guides/platform/rate-limits), [Resend blog: Supabase emails from your domain](https://resend.com/blog/how-to-configure-supabase-to-send-emails-from-your-domain).

### 2a. Resend account and domain

1. Go to resend.com and sign up (email or GitHub). Free plan.
2. **Domains**, then **Add domain**. Use a subdomain of the school site, for example `mail.scholarhelm.example` (Resend recommends a subdomain, so its mail records cannot clash with your normal email). Choose the region nearest Jamaica (US East).
3. Resend shows the DNS records on the domain's **Records** tab. Copy each one, exactly, into your DNS provider (for example Cloudflare, **DNS**, **Records**, **Add record**):
   - **DKIM**: a TXT record named `resend._domainkey` (under your subdomain) with the long value Resend shows;
   - **SPF**: an MX record named `send` (priority 10, value like `feedback-smtp.us-east-1.amazonses.com`) and a TXT record named `send` with a value like `v=spf1 include:amazonses.com ~all`;
   - optional but recommended, **DMARC**: a TXT record named `_dmarc` with `v=DMARC1; p=none;`.
   Newer Resend domains may show CNAME records instead: copy whatever the Records tab shows. Some DNS providers want only the first part of the name (`send`, not `send.mail.scholarhelm.example`). In Cloudflare, leave these records "DNS only" (grey cloud).
4. Click **Verify DNS records**. It usually takes under 15 minutes (up to 72 hours). If it fails, check for extra quotes or spaces and that the long DKIM value is complete.

### 2b. Resend API key (the SMTP password)

1. **API Keys**, then **Create API key**. Name it `Supabase Auth`, permission **Sending access**, domain: the one you just verified.
2. Copy the key (it starts `re_`). It is shown once. Do not save it anywhere else, do not paste it into chat, a file or the repository: it goes straight into Supabase in the next step.

### 2c. Supabase: SMTP

Supabase dashboard, your project, **Authentication**, then **Emails**, then the **SMTP Settings** tab. Switch on **Enable custom SMTP**, then:

| Field | Value |
|---|---|
| Sender email | `no-reply@mail.scholarhelm.example` (any address on the verified domain) |
| Sender name | `ScholarHelm JA` |
| Host | `smtp.resend.com` |
| Port number | `465` (SSL). If 465 is blocked, `587` (STARTTLS) |
| Minimum interval between emails | `60` seconds (the default) |
| Username | `resend` |
| Password | the Resend API key from 2b |

**Save changes.** Then **Authentication**, **Rate Limits**: "Rate limit for sending emails" starts at 30 an hour with custom SMTP; 30 is enough for one school, raise it when more schools join.

(Supabase also offers a Resend integration that fills these in for you; the manual way above is clearer and gives the same result.)

### 2d. Supabase: the reset email

**Authentication**, **Emails**, **Templates** tab, **Reset Password**:

- Subject: `Reset your ScholarHelm JA password`
- Message body: paste the whole of `supabase/templates/recovery.html` from the repository (the source view). It links to `{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery` and shows the logo from `{{ .SiteURL }}/brand/logo-192.png`. No tracking pixels or tracked links.

**Magic Link** template (the "sign-in link" email, which the app never uses):

- Subject: `ScholarHelm JA: no sign-in link`
- Message body: paste `supabase/templates/magic_link.html` (it shows neither a link nor a code, so a sign-in link email asked for by someone else is useless to them).

In Resend, **Settings** (or the domain's settings), make sure open and click tracking are **off** for this domain (they are off by default).

### 2e. Supabase: the hidden email code and link lifetime

**Authentication**, **Sign In / Providers**, **Email**:

- **Email OTP Length**: `10` (it is 6 by default). This matters: every Supabase email also carries a hidden code that Supabase accepts at its `/verify` address; at 6 digits it could be guessed by a determined attacker, at 10 it cannot.
- **Email OTP Expiration**: `900` seconds (15 minutes; the email says 15 minutes).
- **Confirm email**: on. **Allow new users to sign up**: off (accounts are made by the school).
- **Save**.

### 2f. Supabase: Site URL and Redirect URLs

**Authentication**, **URL Configuration**:

- **Site URL**: the app's real address, for example `https://app.scholarhelm.example` (no slash at the end). The reset link is built from it.
- **Redirect URLs**: add `https://app.scholarhelm.example/reset-password` (and the same for any preview address you use).

### 2g. Check it

1. On the app, **Sign in**, **Forgot your password?**, enter your own address. The screen says "If that email is registered, we've sent a reset link." (the same for any address).
2. The email arrives from "ScholarHelm JA" with the logo. Tap **Choose a new password**: the app opens **Set a new password**. If you have an authenticator app, it asks for the code first.
3. After saving, every other phone or computer signed in to that account is signed out.
4. If nothing arrives: Resend, **Logs** (or **Emails**) shows whether Supabase handed it over; Supabase, **Logs**, **Auth** shows SMTP errors. A 535 error means the API key is wrong; a domain error means the sender address is not on the verified domain.

## 3. Robot check (Cloudflare Turnstile)

Free on Cloudflare and on every Supabase plan. Do all three parts on the same day, in this order: if Supabase asks for a robot check before the app sends one, nobody can sign in.

Sources (15 December 2026, search results; developers.cloudflare.com and supabase.com could not be opened from the build computer): [Turnstile: get started](https://developers.cloudflare.com/turnstile/get-started), [Turnstile: dashboard widget management](https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/), [Turnstile: widget types](https://developers.cloudflare.com/turnstile/reference/widget-types), [Supabase: enable CAPTCHA protection](https://supabase.com/docs/guides/auth/auth-captcha), [freeCodeCamp: Supabase with Turnstile](https://www.freecodecamp.org/news/build-secure-ssr-authentication-with-supabase-astro-and-cloudflare-turnstile/).

### 3a. Cloudflare: make the widget

1. Sign in at dash.cloudflare.com (a free account; your domain does not need to be on Cloudflare).
2. In the left menu, **Turnstile** (sometimes under **Application security**), then **Add widget**.
3. **Widget name**: `ScholarHelm JA`.
4. **Hostname management**, **Add hostnames**: the app's address without `https://`, for example `app.scholarhelm.example`, and any preview address. (Subdomains of a listed name are included. `localhost` works without adding it.)
5. **Widget mode**: **Managed** (most people see only a tick; a few get one click).
6. Pre-clearance: **No**.
7. **Create**. Cloudflare shows the **Site key** and the **Secret key**. Keep this page open for the next two parts. Do not paste either into chat or into the repository.

### 3b. Supabase: switch on CAPTCHA with the secret key

Supabase dashboard, your project, **Authentication**, then **Attack Protection** (some screens call it **Bot and Abuse Protection**, under Configuration or Settings):

1. Switch on **Enable CAPTCHA protection**.
2. **Choose CAPTCHA provider**: **Turnstile by Cloudflare**.
3. **CAPTCHA secret**: paste the **Secret key** from 3a.
4. **Save**.

From then on Supabase Auth refuses a password sign-in, a reset email or a sign-in link request that does not carry a fresh Turnstile answer.

### 3c. The site key in the app's build settings

The site key is public; it goes in the hosting's build settings, not in the code:

- Cloudflare Pages: your Pages project, **Settings**, **Variables and Secrets** (or **Environment variables**), **Production**: add `VITE_TURNSTILE_SITE_KEY` = the **Site key** from 3a. Then **Deployments**, **Retry deployment** (or push a change) so the app is rebuilt.
- Netlify: **Site configuration**, **Environment variables**, add the same, then **Trigger deploy**.

The build then shows the robot check on the sign-in, forgot-password and confirm-password forms, and its security policy allows `https://challenges.cloudflare.com` for the script and frame only (with no site key, it allows nothing from Cloudflare).

### 3d. Check it

1. Open the app's sign-in page in a private window: under the password there is a small Cloudflare box that ticks itself. Sign in: it works.
2. Forgot password: the same box shows, and the reset email still arrives.
3. Open the browser's console (computer): there must be no red "Content Security Policy" or "Trusted Types" errors. If there are, switch CAPTCHA off again in 3b at once (so people can sign in) and tell Steven Scale Solutions: the robot check's own script could not be tested against the app's Trusted Types rules on the build computer, because Cloudflare could not be reached from it.
4. To turn it off: switch off CAPTCHA in Supabase first, then remove the site key from the build settings.

## 4. Account lockout (5 wrong passwords, 15 minutes)

Built into the app; free. Sources (15 December 2026, search results): [Supabase: Auth Hooks](https://supabase.com/docs/guides/auth/auth-hooks) (the custom access token hook is on the Free and Pro plans; the password verification hook only on Teams and Enterprise), [Supabase: Custom Access Token Hook](https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook).

1. Push the database changes (`supabase db push`) and deploy the new function without the gateway token check (it is called before anyone is signed in):

   ```
   supabase functions deploy sign-in --no-verify-jwt
   ```

   If you set `APP_ORIGINS` for the other functions (Edge Functions, **Secrets**), it applies here too.
2. Switch on the hook: Supabase dashboard, **Authentication**, **Hooks** (sometimes **Auth Hooks**), **Add hook**, **Customize Access Token (JWT) Claims**. Type: **Postgres**. Schema: `private`. Function: `hook_custom_access_token`. **Create** (or **Save**). It refuses a password sign-in while the account is locked, even one that skips the app. All other sign-ins are unchanged.
3. Check it: sign in to the app as yourself (it works). In a private window, type a wrong password five times for a demo or test account: the fifth says "Account locked for 15 minutes ... Try again after (time)". As a school admin, **People** shows a **Locked accounts** card with **Unlock**.
4. Check Supabase's own limit after the first busy morning: **Authentication**, **Rate Limits**, "sign-ups and sign-ins" (30 per 5 minutes per address by default). The app's sign-ins now reach Supabase Auth through the function, which passes on each person's own address. If people at different homes see "Too many sign-in tries from this network" at the same time, Supabase is counting the function's address instead: raise that limit and tell Steven Scale Solutions.
5. What it does not stop (be aware): someone with the public key can still send passwords straight to Supabase Auth; those tries are not counted (only the paid Teams plan's password hook can count them). The robot check (section 3) and Supabase's per-address limit slow them. A password guessed that way still cannot be used while the account is locked.
6. Tell school offices: a locked person can wait 15 minutes, reset their password by email, or ask the office to unlock them (People, Locked accounts, Unlock). Unlock only when you know it is really them asking. Every unlock is in the audit log.
