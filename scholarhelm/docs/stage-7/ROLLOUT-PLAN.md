# Rollout plan

One school at a time. No phase starts until the previous one has met its "move on when" measures. Dates, names and numbers marked [Owner to fill in] are yours to set; the GUESS figures are starting suggestions only.

## Phase 0: demo online (fake data)

**Who:** you, plus 2 or 3 people you trust.

**What:**
- Put the demo online (`DEPLOY.md`).
- Each person tries every role on their own phone.
- Write down anything confusing or broken.

**Move on when:**
- `check-deployment.mjs` shows 0 failed;
- the GitHub checks are green;
- nothing found is "it does the wrong thing" (layout and wording notes can wait).

**Length:** GUESS 1 to 2 weeks.

## Phase 1: demo at the pilot school (still fake data)

**Who:**
- the pilot school's principal or admin;
- 2 to 3 teachers;
- 1 driver;
- 3 to 5 parents (GUESS).

[Owner to fill in: pilot school and contact]

**What:**
- Everyone uses the fake "Demo High School" on their own phones for normal school-day tasks:
  - teachers take the register and enter marks;
  - the driver runs the route;
  - parents read attendance and the bus.
- Staff set up their authenticator app. This is the moment to find out who needs help with it.
- The school admin enters the school's real grading scale and incident list. Those are settings, not personal data.
- Meanwhile, the attorney works through the "Attorney to confirm" list.

**Measure** [Owner to fill in: targets]:
- can a teacher take a register in under 2 minutes (GUESS)?
- does the driver's roster work with no signal along the route?
- how many people needed help signing in?

**Move on when:**
- the school says the app is usable for daily work;
- every box in `BEFORE-REAL-DATA.md` is ticked with evidence;
- the hosted backup and restore has been tried once.

## Phase 2: real data at one school, a few classes

**Who:**
- the pilot school only;
- start with [Owner to fill in: e.g. one year group] and their parents, teachers and the bus route.

**What:**
1. The owner switches live mode on (`LAUNCH-CHECKLIST.md`, section C).
2. The school admin invites staff, then parents. Each parent gives consent in the app before their child's details are shown.
3. Backups run on the agreed schedule.
4. Run a short check-in with the school every week.

**Watch for:**
- sign-in problems;
- anything a person should not have been able to see (stop and investigate at once);
- slow screens on low-cost phones;
- data use on prepaid plans.

**Move on when:** [Owner to fill in]. GUESS:
- 4 school weeks with no access problem;
- no lost registers;
- the school wants to add more classes.

## Phase 3: the whole pilot school, then the other pilot schools

**What:**
- Add the rest of the school.
- Then add each other pilot school one at a time, each repeating Phase 1 (demo) and Phase 2 (a few classes) quickly.
- Each school gets its own settings: grading scale, incident list, sign-out times. Absence-note photos stay off unless the attorney has signed off and that school's admin switches them on.

**Before more than the pilot schools:**
- a paid Supabase plan;
- a map tile provider;
- rate limits reviewed against real use;
- a second security review if anything big has changed.

See `LAUNCH-CHECKLIST.md`, section E.

## Phase 4: beyond the pilot

Only after Phase 3 is stable and section E is done. The Ministry view stays at totals only, and small groups stay hidden. [Owner to fill in: whether and when the Ministry is invited]

## Support during every phase

- **One contact for problems.** [Owner to fill in: phone, WhatsApp or email, and hours]
- **Lost authenticator phone.** The school admin confirms who the person is, in person. [Owner to fill in: how identity is checked] The owner then, in Supabase **SQL Editor**, removes the old code, forgets any remembered driver phones and signs the person out on every device, including the lost phone. Put the person's email address in the first line; the rest stays as it is:
  ```sql
  create temp table who as select id from auth.users where email = 'teacher@example.com';
  delete from auth.mfa_factors where user_id in (select id from who);
  update private.trusted_phones set revoked_at = now() where user_id in (select id from who) and revoked_at is null;
  delete from auth.sessions where user_id in (select id from who);
  insert into public.audit_log (action, table_name, row_id, note)
  select 'delete', 'auth.mfa_factors', id::text,
         'Lost phone: authenticator removed, remembered phones forgotten, signed out everywhere (by the owner, after an identity check)'
    from who;
  select count(*) as people_reset from who;
  ```
  The last line must say `1`. If it says `0`, the email address was not found; check it. At their next sign-in, the person sets up the authenticator app again. Tested on the local copy (inside a rollback), not yet on a hosted project.
- **Forgotten password.**
  - Staff and parents use "Forgot password" on the sign-in screen (once an email service is set up).
  - Students ask their form teacher or the school office.
- **Something looks wrong with who can see what.**
  1. Stop.
  2. Write down what was seen, by whom, and when.
  3. Contact the owner at once.
  4. Follow the breach plan agreed with the attorney.

  Attorney to confirm the steps and time limits.

## What is not in this plan

- Online payments and SMS. Both stay off. [Owner to fill in: provider and budget, if ever wanted]
- Lock-screen alerts. These are built and off until you set up the keys.
