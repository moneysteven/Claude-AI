# Connect the shop to Supabase

About 15 minutes, once. Supabase's free plan is enough to start.

1. **Create a project.** Sign up at https://supabase.com, choose *New project*, and keep
   the database password somewhere safe. The website never needs it. Leave the *Data API*
   on. *Automatically expose new tables* can stay off: `setup.sql` opens only what is needed.
2. **Set up the database.** Open *SQL Editor*, start a new query, paste in all of
   `setup.sql` and press *Run*. It is safe to run again.
   Optional: do the same with `sample-charts.sql` to start with the sample charts.
3. **Close public sign-up.** In *Authentication > Sign In / Providers*, turn off *Allow new
   users to sign up* and save. (Even if this is left on, other accounts see nothing.)
4. **Create the owner's login.** In *Authentication > Users*, choose *Add user*, then
   *Create new user*. Enter the owner's email and a strong password, and tick *Auto Confirm User*.
5. **Make that login the owner.** Back in *SQL Editor*, run this with the owner's email:

   ```sql
   insert into public.owners select id from auth.users where email = 'OWNER-EMAIL-HERE';
   ```

6. **Copy two values.** In *Project Settings > API Keys* (or the *Connect* button), copy the *Project URL* and the
   *publishable* key (older projects call it *anon*). Put them in `site/site.config.js`:

   ```js
   supabase: { url: 'https://YOUR-PROJECT.supabase.co', anonKey: 'YOUR-PUBLIC-KEY' },
   ```

   Never use the *secret* or *service_role* key here. That one opens everything.
7. **Upload `site/`** to your hosting, open `/owner/` and sign in.
8. **Place a test order** from another phone and check that it arrives. Then cancel it.

Things set up in demo mode do not move across. Add your bank number, delivery fees and
charts in the dashboard after connecting.

## Good to know

- **Change your password:** in the dashboard, open *Settings*. This also signs out your
  other devices.
- **Forgotten password:** in *Authentication > Users*, delete the login and repeat steps 4
  and 5, or set a new password there if the option is shown.
- **Free projects pause** after a quiet spell with no visits. Open the Supabase dashboard
  and press *Restore* if that happens. Check their current limits before a busy season.
- **Backups:** export orders to CSV from the dashboard now and then.

## What protects the shop

- Visitors can read only what is on show, and can never list orders or requests.
- Orders go through one function that looks up every price itself.
- Tracking needs the reference and the matching phone or email. It never returns the
  private note.
- Bank details are stored apart from the public settings. A customer gets them only with
  their own order, once its full total is known.
