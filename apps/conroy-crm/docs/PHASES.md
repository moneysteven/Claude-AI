# Conroy CRM: phases, acceptance tests and owner demos

Design, 12 December 2026. The owner's order, exactly: "BUILD IT IN THIS ORDER, and make sure each part works before
starting the next." Each phase below has its scope, the tests that must pass before the next phase starts, the guide
pages it adds, and a short demo script for the owner on the staging site ([PREVIEW.md](PREVIEW.md)). Phase 1 has its
own exact build brief: [PHASE-1-BRIEF.md](PHASE-1-BRIEF.md). Revised the same day after the design review
(ARCHITECTURE.md §16): new tests for the sealed database context, step-up codes and grants, the email code at sign-up,
idle sign-out, wording, open-another-account, lead statuses, seat counting and the won-deal-plus-sale case.

1. Sign-up, branding and keeping each business's data separate
2. Customers, leads, pipeline, communication history, follow-ups, dashboard
3. Team, access levels and security
4. Reports and customer retention
5. QuickBooks Online connection
6. AI assistant

---

## The gate between phases (applies to every phase)

A phase is finished only when all of these are true:

1. **All tests pass in CI** on Node 22 and Node 24: unit, API, row-level security, and Playwright end-to-end at
   **phone 390 × 844** and **desktop 1440 × 900**. Every earlier phase's tests still pass. No test is skipped.
2. **The security tests pass** (tag `security`, THREAT-MODEL.md §4) for everything the phase adds, including
   `routes.inventory_complete`, `api.matrix_every_route_every_level`, `rls.coverage`, `secrets.leak_crawl` and the
   wording tests (`wording.no_free_word`, `wording.product_name_only_signup_and_email_footer`,
   `wording.quickbooks_only_names_qbo`), which scan every screen string, email template, guide page and translation,
   and `lint.no_string_built_sql` (every query is a constant string with bind parameters; critic #8).
3. **Coverage:** at least 90% of lines in `server/auth`, `server/db`, `server/audit` and the phase's services
   (`node --test --experimental-test-coverage`).
4. **Screens checked** by the Playwright layout checks at both sizes: no sideways scrolling, tap targets ≥ 44 px, box
   text ≥ 16 px, accent contrast ≥ 4.5 : 1, every action reachable by keyboard. Screenshots saved for review.
5. **Performance:** with 10,000 customers and 50,000 activities seeded in one business (and 20 other businesses),
   list and dashboard calls answer in under 300 ms (p95) on the staging server.
6. **The guide** has a page for every feature the phase adds, with screenshots from the tests.
7. **Deployed to staging**, and the owner has seen the demo and said to go on. The owner's comments are either fixed or
   written down as later changes.

Tests run against a real PostgreSQL of the host's major version (16 or later) started for the test run as a dedicated
OS user (postgres refuses to run as root), loaded from the migrations by the admin role (the assert key loaded by
`crm_migrator`), and used as `crm_app` and `crm_jobs` with statements signed by `server/db/assert.js`, exactly as in
production.
Fake servers stand in for the mail provider, Intuit, Anthropic and Have I Been Pwned. The dev mail outbox lets tests
read every email.

---

## Phase 0: the base (first days of phase 1, nothing for the owner to see yet)

- Repository skeleton (ARCHITECTURE.md §1), `package.json` with exact pins, lockfile, `npm ci --ignore-scripts`.
- `tools/pg-test-cluster.js`: starts a throwaway PostgreSQL of the host's major version (16 or later) in a temporary
  directory owned by a dedicated OS user, on a private socket and port, and removes it afterwards.
- Migration runner; `schema.sql` cut into `0001_phase1.sql` … `0006_phase6.sql` by `tools/cut-migrations.mjs` (the PART
  phases and markers of PHASE-1-BRIEF.md §4; each phase adds its tables, policies and grants; `rls.coverage` and
  `migrations.phase1_matches_schema`, which compares the catalogue with schema.sql's, run after each).
- `node:http` server with the request steps (ARCHITECTURE.md §2), route table, headers, CSRF gate, body caps, schemas,
  error shape, rate counters, request logging with redaction.
- Config loader that refuses weak or missing secrets; boot role check.
- Fakes and the Playwright harness (both viewports, request interception that fails on outside hosts).
- CI: Node 22 and 24, PostgreSQL of the host's major version (16 or later), unit + API + RLS + e2e, coverage,
  `npm audit signatures`.

**Passes when:** `boot.refuses_unsafe_role`, `boot.refuses_outbox_in_production`, `boot.assert_key_matches_database`,
`headers.present_on_every_response`, `csrf.*`, `limits.body_caps`, `logs.redaction`, `routes.inventory_complete`,
`api.errors_have_no_detail`, `deps.pinned_exact` and the wording tests pass.

---

## Phase 1: sign-up, branding and keeping each business's data separate

### Scope

- Sign-up in four steps (UI.md §2): business name, owner's name, email, password, country, currency, time zone → the
  6-digit code emailed to confirm the email → "Add your logo" (PNG, JPG or SVG up to 2 MB, fitted automatically, or
  initials in a chosen colour) → accent colour picked from the logo, changeable → "You're all set".
- Branding everywhere: menu header, branded sign-in page (`/s/<link>`), tab title, favicon and home-screen icons from the
  logo, emails (password reset, codes once the logo exists, security notices) with logo, name and colour. CSV and PDF
  downloads arrive in phase 2 and use the same brand code (the CSV carries the business name in its file name; the
  print layout carries logo, name and colour).
- Settings › Business and branding: change name, logo, colour, sign-in link, country, currency (locked once amounts
  exist), time zone. **Changes show straight away for everyone in the business** (live events, no reload).
- Keeping data separate: all three locks, composite keys, the same 404, file store prefixes, live events per business.
- Security foundation: the database-made, sealed request context (`crm.begin_request` and the other entry points,
  signed statements from `server/db/assert.js`), guard triggers and row-level security; scrypt passwords with the full
  rules and breach check; sessions signed out after the owner's idle time (default 30 minutes) and after 12 hours;
  step-up by an emailed 6-digit code (never the password; sign-in never counts); CSRF, headers, rate limits and
  lockout; email confirmation by code at sign-up; forgot password. The security log is **written** from day one
  (sign-ups, sign-ins, failures, codes, settings changes) in `crm_log`, chained and anchored outside every minute,
  with the tripwire `crm_log.integrity_check()` run by the same job and at boot, and the monthly retention through its
  own `crm_maint` login, so the history is complete and provable when the log screen arrives in phase 3.
- **Open another account** (account menu → sign-up with another email) and "Your accounts on this device" on the
  neutral sign-in page (part B).
- Mailer (dev outbox + provider adapter) and file store (disk + S3-compatible).
- My account: name, password, signed-in devices.
- Help page with the guide's phase-1 sections (no assistant yet).
- Staging deployed.

### Acceptance tests

The complete, authoritative list (with what each test does) is in [PHASE-1-BRIEF.md](PHASE-1-BRIEF.md) §9. In short:

| Kind | Tests |
|---|---|
| Unit | `accent.picks_dominant_hue`, `accent.contrast_4_5`, `accent.greyscale_logo_dark_neutral`, `png.validate_and_reencode`, `upload.*` (THREAT-MODEL T28), `money.minor_units_and_format` (JMD, USD, JPY, KWD), `dates.business_today_across_dst`, `auth.password_rules`, `auth.breach_check_fake_server`, `crypto.*`, `assert.format_matches_database`, `mail.header_injection`, `mail.html_escaped`, `slug.signin_link_format`, `wording.*` |
| API | `signup.creates_business_owner_session`, `signup.restricted_until_code`, `signup.verify_email_code`, `signup.code_limits`, `signup.rate_limit`, `signup.duplicate_email_generic` (same status, body, cookie shape and timing; nothing created; the address emailed), `brand.logo_upload_sizes`, `brand.logo_2mb_original_6mb_png`, `brand.put_bumps_version_and_logs`, `brand.signin_link_rotate_old_404`, `settings.currency_locked_after_amounts`, `auth.*` (sign-in, lockout, hard cap, reset), `session.idle_signs_out`, `session.absolute_12h`, `session.rotation`, `session.passive_does_not_extend`, `stepup.required_routes`, `stepup.signin_not_fresh`, `stepup.settings_window_from_code_only`, `stepup.never_password`, `email_code.limits_and_session_bound`, `api.no_route_accepts_tenant_id`, `api.other_business_id_is_404`, `api.matrix_every_route_every_level`, `public.unknown_link_same_404`, `store.refuses_other_prefix`, `events.never_cross_business`, `events.stream_closes_on_signed_out`, `secrets.leak_crawl`, `log.writes_signup_signin_and_settings` |
| Row-level security (database, as the real logins) | `rls.coverage`, `rls.no_context_zero_rows`, `rls.cross_tenant_matrix` (two businesses, every table, select/insert/update/delete), `rls.composite_fk`, `rls.set_config_ignored`, `rls.forged_or_copied_context_zero_rows`, `rls.reseal_refused`, `rls.context_gone_after_commit`, `rls.keys_unreadable`, `rls.no_temp`, `rls.restricted_session_own_rows_only`, `rls.preauth_context_log_only`, `rls.vertical_phase1` (branding and settings need the permission and a fresh code; sessions only your own; users only through the checked functions), `assert.wrong_pid_refused`, `assert.old_minute_refused`, `log.app_cannot_update_delete_truncate`, `log.migrator_cannot_alter_or_rechain`, `log.chain_verify`, `log.tamper_detected`, `log.superuser_rechain_caught_by_anchor`, `log.anchor_job`, `log.purge_only_by_maint`, `log.tripwire_reports_disabled_protections`, `log.ip_prefix_in_chain`, `db.connect_only_crm_logins`, `auth.temp_password_session_restricted`, `auth.two_step_person_no_session_without_code` (database part; the routes come in phase 3), `session.sign_out_everywhere_clears_pending_and_devices` |
| End-to-end, phone and desktop | `e2e.signup_with_png_logo`, `e2e.signup_with_jpg_logo`, `e2e.signup_with_svg_logo`, `e2e.signup_skip_initials_logo` (each goes through the email code and checks header, tab title, favicon, manifest and sign-in page), `e2e.accent_change_shows_live_in_second_browser` (two browser contexts, same business: the second updates without reload), `e2e.other_business_never_sees_brand` (third context, other business), `e2e.branded_signin_page`, `e2e.branding_in_emails` (reset email in the outbox has the logo, name and colour; the footer has the product name), `e2e.forgot_password_via_outbox`, `e2e.idle_sign_out`, `e2e.settings_change_asks_code_once`, `e2e.open_another_account_and_switch`, `e2e.xss_payloads_render_as_text` (business name `<img src=x onerror=alert(1)>`), `e2e.layout_checks` |

### Guide pages

Getting started (signing up, adding your logo, choosing your colour), Signing in, Your sign-in link, Changing your
name, logo and colour, Your account and password.

### Demo script for the owner (10 minutes, on staging)

1. Open the staging address on your phone. Tap **Create an account**.
2. Type a business name (for example "Ocean Grill"), your name, an email you can read, and a password of 15 or more
   characters. Pick Jamaica: see the currency and time zone fill in.
3. Add your logo from your photos. See it fitted, and see the three previews.
4. See the colour picked from your logo. Try another colour, then go back.
5. Choose **Start with an empty CRM** (sample data arrives in phase 2). Your logo and name are at the top; the browser
   tab shows your name and logo.
6. On the branded sign-in page, press **Forgot your password?** and open the email: it carries your logo, name and
   colour.
7. On your computer, sign in with the branded link from step 4 of sign-up. Keep both open.
8. On the computer, go to Settings › Business and branding and change the colour (it asks for a code we email you).
   Watch the phone change at once.
9. In a private window, use **Open another account** with a different email to create a second business. Show that
   neither can see the other's name, logo or settings, and that the sign-in page lists both under "Your accounts on
   this device".
10. Leave the phone alone for the idle time: see the warning, then the sign-in page with "You were signed out after
    30 minutes without activity".

---

## Phase 2: customers, leads, pipeline, communication history, follow-ups, dashboard

### Scope

- Customers with every field in the spec (business name, contact person, phone, WhatsApp, email, address, customer
  type, products they buy, tags, notes, who looks after them); contacts; search by name, phone or email; CSV import
  with column matching and CSV download (a new emailed code for each download, a single-use grant, and the log).
- Products.
- Leads with source and estimated value, statuses New, Contacted, Qualified, Lost; **turn a lead into a customer and a
  deal in one step**.
- Pipeline board with drag and drop (and the phone "Move" sheet), stages the owner can rename, add, reorder and remove;
  deal value and expected close date; won or lost with a reason.
- Communication history on customers, leads and deals; **one-tap Call and WhatsApp** with the "How did it go?" prompt.
- Follow-ups with due dates, priority and weekly or monthly repeats; overdue and due today on the dashboard; **daily
  reminder email** for each person at the business's local hour, with one-click unsubscribe.
- Sales (orders with product lines), needed for "due to reorder" and for QuickBooks later.
- Dashboard: today's follow-ups, sales against target (business target and the owner's own; per-person targets in
  phase 3), pipeline by stage, customers due to reorder (simple rule now, full retention in phase 4), new leads, recent
  activity.
- Recently deleted (30 days) and Restore; print-to-PDF layouts with branding.
- **Try with sample data** and one-click **Remove sample data**.
- In this phase every person is Full access (only the owner exists). Scope code and policies are already in place and
  tested; phase 3 adds the people who use them.

### Acceptance tests

| Kind | Tests |
|---|---|
| Unit | `phone.normalise_and_whatsapp_digits` (local numbers get the business country code), `csv.parse_strict`, `csv.formula_prefix`, `csv.bom_crlf_quoted`, `tasks.next_repeat_dates` (month ends, 31st → 30th/28th/29th), `money.line_totals_round_half_up`, `reorder.simple_rule`, `rank.board_positions` |
| API | `customers.crud_and_version_conflict`, `customers.search_name_phone_email`, `customers.duplicate_check`, `leads.status_new_contacted_qualified_lost` (lost needs a reason; converted is set only by convert), `leads.convert_one_step_atomic`, `deals.move_won_lost_reason_required`, `stages.rename_reorder_delete_moves_deals`, `activities.log_on_customer_lead_deal`, `tasks.done_creates_next_once` (double tap), `sales.totals_server_side`, `imports.mapping_preview_run`, `downloads.need_permission_stepup_and_log`, `stepup.download_needs_new_code_each_time`, `stepup.grant_single_use_bound_to_route`, `stepup.grant_used_up_with_log_row`, `downloads.csv_filename_has_business_slug`, `deleted.restore_within_30_days`, `sample.add_and_remove_leaves_real_records`, `sample.remove_one_tap_no_code`, `leads.reassign_via_function`, `deals.reassign_via_function` (critic #10), `reminders.local_hour_once_per_day`, `reminders.unsubscribe_get_shows_page_post_acts`, `dashboard.cards_numbers_match_seed`, `api.matrix_every_route_every_level` (new routes), `secrets.leak_crawl` |
| Row-level security | `rls.coverage` (new tables), `rls.cross_tenant_matrix` (new tables), `rls.composite_fk` (deal → other business's customer refused), `rls.scope_rep_sees_own`, `rls.scope_rep_cannot_update_other`, `rls.scope_rep_cannot_insert_for_other`, `rls.scope_manager_dept_and_unassigned` (run now with test people, even though the team screens come in phase 3), `rls.owner_change_only_inside_own_scope` (a deal on one's own customer cannot be handed outside one's scope with a direct UPDATE; proof sections 9–10) |
| End-to-end, phone and desktop | `e2e.add_customer_and_search`, `e2e.one_tap_call_and_whatsapp_links` (checks the `tel:` and `wa.me` addresses and the "How did it go?" sheet), `e2e.lead_statuses`, `e2e.lead_to_customer_and_deal`, `e2e.board_drag_desktop`, `e2e.board_move_sheet_phone`, `e2e.board_keyboard_move`, `e2e.won_lost_with_reason`, `e2e.follow_up_repeat_weekly`, `e2e.daily_reminder_email_in_outbox`, `e2e.record_sale_with_lines`, `e2e.csv_import_and_download` (asks a new code for a second download), `e2e.print_layout_has_logo_name_accent`, `e2e.sample_data_try_and_remove` (one tap), `e2e.sample_data_remove_one_tap_with_undo` (Undo within 10 seconds keeps everything; leaving the page still removes), `e2e.recently_deleted_restore`, `e2e.dashboard_cards`, `e2e.layout_checks` |

### Guide pages

Customers, Contacts, Searching, Bringing in and downloading spreadsheets, Products, Leads, Turning a lead into a
customer, Deals and stages, Won and lost, Logging calls and visits, Call and WhatsApp buttons, Follow-ups and repeats,
The daily reminder email, Sales, Your dashboard, Recently deleted, Sample data.

### Demo script for the owner (15 minutes)

1. On a new account, tap **Try with sample data**. Look around the dashboard.
2. Search for a customer by part of a phone number.
3. Open a customer. Tap **WhatsApp** (it opens WhatsApp with their number). Come back and log "Spoke to them" with a
   follow-up for next week.
4. Add a lead from Instagram worth J$50,000. Turn it into a customer and a deal in one step.
5. On the computer, drag the deal from New to Quote sent. On the phone, use **Move** to mark it Won with a reason.
6. Rename the stage "Talking" to "Visited" in Settings. See the board change.
7. Add a weekly follow-up and mark it done: see the next one appear.
8. Record a sale with two product lines.
9. Download customers as a spreadsheet (asks for a code we email you) and open it.
10. Check tomorrow morning's reminder email (staging sends to your address).
11. Tap **Remove sample data** once: your own lead and sale stay.

---

## Phase 3: team, access levels and security

### Scope

- Team: add staff with job title, monthly sales target and access level; a **temporary password** shown once; first
  sign-in forces a new password (and two-step if required). Departments as teams with managers; the org chart (company
  → owner → departments → manager → staff). Deactivate and hand over customers, leads, deals and follow-ups.
- Access levels Full access, Operations, Sales manager, Sales rep with scope (PERMISSIONS.md); Settings › Access rules
  with the adjustable switches, and **one person's access** (PERMISSIONS.md §4.5); **hide the limited-user options when
  everyone has Full access**.
- Two-step sign-in with an authenticator app: QR code, typed key, **10 recovery codes**, device list (new-device emails;
  it never skips the code); the owner can **require it for everyone**. Step-up asks for the authenticator code from
  people with two-step on (the emailed code otherwise). 100 wrong codes lock the authenticator until a recovery code
  or a reset (the password alone never signs in), and pause everyone but the owner and the last Full-access person
  (never switch two-step off; critic #3).
- Security log screen (filters, plain words, download, "Check the log" against the outside anchors written since
  phase 1).
- Unusual-activity alert (records opened in an hour) with optional **auto-pause**.
- Owner controls: pause an account, sign someone out everywhere, reset their two-step sign-in (always with a new
  temporary password, handed over in person), new temporary password (the person is emailed), **sign everyone out at
  once**, inactivity time (5, 15, 30 or 60 minutes).
- Settings › Plan: Enterprise, US$25 per person a month, seat count (active people only) and monthly total (payment
  collection is an owner decision; OWNER-DECISIONS.md).
- Sample data gains three sample people (who can't sign in) so the levels can be explored.

### Acceptance tests

| Kind | Tests |
|---|---|
| Unit | `totp.rfc6238_vectors`, `totp.window_plus_minus_one`, `totp.replay_rejected`, `recovery.format_and_hash`, `otpauth.uri_format`, `permissions.defaults_match_doc` (PERMISSIONS.md §4 and §5 tables parsed and compared), `scope.compute_per_level`, `anomaly.threshold_formula` |
| API | `team.add_person_temp_password_once`, `auth.temp_password_forced_change`, `team.change_level_live_event`, `team.deactivate_hands_over_atomic`, `team.deactivate_ends_everything`, `departments.manager_level_rule`, `api.owner_untouchable`, `api.transfer_ownership_owner_only`, `rules.change_applies_live_and_logs`, `ui.limited_users_present_flag`, `totp.parallel_same_code_one_wins`, `totp.limits`, `recovery.single_use`, `recovery.renew_invalidates_old`, `security.require_two_step_restricts_sessions`, `session.sign_out_everywhere`, `session.sign_everyone_out`, `session.pause_immediate`, `anomaly.floor_59_60_61`, `anomaly.baseline_after_20_hours`, `anomaly.ceiling_caps_poisoned_baseline`, `anomaly.auto_pause_in_crossing_request`, `anomaly.owner_never_paused`, `anomaly.last_full_never_paused`, `log.list_filters_and_verify`, `api.field_allowlist_per_level`, `api.matrix_every_route_every_level` (all four levels and another business on every route), `auth.reset_two_step_issues_temp_password`, `auth.old_password_fails_after_reset_two_step`, `auth.setup_two_step_needs_email_code`, `auth.person_emailed_on_reset_by_other`, `totp.hundred_failures_locks_never_password_only` (staff paused and locked; owner locked with no end date, recovery code opens it; a password-only session refused in the database), `auth.two_step_person_no_session_without_code`, `session.end_access_clears_pending_devices_grants`, `rules.person_override_applies_live_and_logs`, `customers.rep_reassign_own_via_function`, `anomaly.lists_and_search_counted`, `anomaly.list_page_cap_and_listed_bulk_logged` (critic #9), `team.add_refusals_limited_and_logged` (critic #20), `business.closure_job_after_30_days` (critic #19: records, people and files gone, the log kept 13 months and unreadable, then purged), `plan.seats_count_active_only`, `plan.monthly_total_25_per_seat`, `secrets.leak_crawl` |
| Row-level security | `rls.scope_*` across every child table (contacts, activities, follow-ups, sales, lines, deal lines, stage history, files), `rls.manager_sees_department_after_move`, `rls.rep_loses_customer_on_reassign`, `rls.vertical_*` (rep cannot set own level, delete others' sessions, turn off required two-step, grant themselves rules or overrides, rename the business, read the log; a second Full-access person cannot act on the owner), `log.purge_only_old_rows` |
| End-to-end, phone and desktop | `e2e.add_staff_and_first_sign_in` (temporary password → own password → two-step when required), `e2e.two_step_enrol_qr_and_codes` (the test computes codes from the secret), `e2e.sign_in_with_recovery_code`, `e2e.require_two_step_for_everyone`, `e2e.rep_sees_only_own_customers`, `e2e.manager_sees_department`, `e2e.operations_no_downloads_or_settings`, `e2e.access_rule_turned_on_shows_button_live`, `e2e.person_access_switch`, `e2e.reset_two_step_hands_new_temp_password`, `e2e.plan_seats_and_total`, `e2e.hide_limited_options_when_all_full`, `e2e.pause_signs_out_open_tab`, `e2e.sign_everyone_out`, `e2e.unusual_activity_alert_and_auto_pause`, `e2e.security_log_plain_words_and_check`, `e2e.deactivate_and_hand_over`, `e2e.org_chart`, `e2e.layout_checks` |

### Guide pages

Your team, Adding staff, Departments and managers, Access levels, Access rules, Two-step sign-in, Recovery codes,
Requiring two-step sign-in, The security log, Unusual-activity alerts, Pausing and signing people out, Deactivating and
handing over, Plan and seats.

### Demo script for the owner (15 minutes)

1. Turn on two-step sign-in for yourself: scan the QR code with Google or Microsoft Authenticator; save the recovery
   codes.
2. Create departments Sales and Accounting. Add "Sam" as a Sales rep in Sales and "Pat" as Sales manager of Sales.
   Note Sam's temporary password.
3. In a private window (or another phone), sign in as Sam: choose a new password. Sam sees only the customers they
   look after.
4. Back as owner: hand three customers to Sam. Sam's screen shows them without a reload.
5. As Sam, try to download customers: the button isn't there. Turn on "Download data" for Sam only (Team › Sam ›
   Access for Sam); it appears for Sam at once. Turn it off again.
6. Turn on **Require two-step sign-in for everyone**: Sam must set it up before carrying on.
7. Set "Tell me above 20 records an hour" and turn on auto-pause. As Sam, open many customers: Sam is paused and you
   get the alert.
8. Open the security log: see Sam's sign-ins, the records opened, the pause, and your settings changes in plain words.
   Press **Check the log has not been changed**.
9. Deactivate Sam and hand everything to Pat.
10. Press **Sign everyone out** and see the other windows go to the sign-in page.

---

## Phase 4: reports and customer retention

### Scope

- Sales performance by period (week, month, quarter, year, chosen dates) and by person: won deals against target,
  win rate, average deal size, days to close, invoiced sales (recorded sales now; QuickBooks invoices after phase 5),
  conversations, where leads come from, **with charts** (own SVG, with table views).
- Customer retention: Active, At risk, Lapsed from each customer's usual time between orders (median of the gaps once
  there are 3 orders; the default of 30 days before that; thresholds 1.5× and 3×, adjustable); retention rate and trend;
  the full **due to reorder** list; per-customer override.
- Report downloads as CSV and printable PDF with branding.

### Acceptance tests

| Kind | Tests |
|---|---|
| Unit | `retention.usual_gap_median`, `retention.status_thresholds`, `retention.new_customer_default`, `retention.rate_definition`, `reports.win_rate`, `reports.days_to_close`, `reports.target_counting_once` (a sale from a won deal counts once), `charts.svg_has_table_and_labels` |
| API | `reports.sales_numbers_match_fixture` (a fixed data set with hand-computed answers), `reports.scope_per_level`, `reports.invoiced_needs_accounting_view`, `retention.recompute_after_sale`, `retention.nightly_job_business_time`, `retention.settings_change_logs_and_recomputes`, `downloads.report_csv_and_print`, `api.matrix_every_route_every_level`, `perf.reports_10k_customers` |
| Row-level security | `rls.coverage` (snapshots), `rls.cross_tenant_matrix` (snapshots), `rls.scope_reports_rep_own_only` |
| End-to-end, phone and desktop | `e2e.sales_report_periods_and_charts`, `e2e.by_person_table_and_cards`, `e2e.lead_sources_chart`, `e2e.retention_statuses_and_rate`, `e2e.due_to_reorder_call_buttons`, `e2e.retention_override`, `e2e.report_download_and_print`, `e2e.layout_checks` |

### Guide pages

Sales reports, Reports by person, Where leads come from, Customer retention, Due to reorder, Changing retention
settings, Downloading and printing reports.

### Demo script for the owner (10 minutes)

1. With sample data on, open Reports. Switch between This month, This quarter and This year.
2. Open "By person": see won against target, win rate, average deal size and days to close.
3. See "Where leads come from".
4. Open Customer retention: the rate, the trend, and Active / At risk / Lapsed counts.
5. Open "Due to reorder": tap **Call** on the top customer.
6. Change "At risk after" from 1½ times to 2 times: the counts change.
7. Print a report: your logo and colour are on it.

---

## Phase 5: QuickBooks Online connection

### Scope

- Connect with Intuit's official sign-in (OAuth) per business; tokens sealed; disconnect revokes.
- First-connect matching of existing QuickBooks customers.
- Customers added or changed in the CRM go to QuickBooks automatically; sales become invoices with product lines; won
  deals become estimates or invoices or nothing, as the owner chooses (or "ask each time").
- **No duplicates:** outbox with stable request ids, link table, lookup before create.
- **Approval switch** before documents go; **"Didn't go through" list with Retry**.
- Invoices, payments and balances come back **every 15 minutes** (Change Data Capture), plus webhooks as a nudge and a
  nightly check. What each customer bought and owes shows on the customer (with "See accounting").
- **Never emails invoices to customers** (no code path; alert if QuickBooks reports one).
- For businesses without QuickBooks Online: CSV import of customers and sales; CSV downloads ready to bring into
  QuickBooks Online (its import layout: customers, products, invoices).
- Intuit production review material (launch URL, disconnect URL, privacy policy, terms, security questionnaire).

### Acceptance tests (against a fake QuickBooks server that follows Intuit's documented behaviour; plus a sandbox run)

| Kind | Tests |
|---|---|
| Unit | `qbo.query_escape`, `qbo.mappers_customer_invoice_estimate` (field limits: DocNumber 21, DisplayName unique, line ItemRef required), `qbo.no_global_tax_for_us`, `qbo.cloudevents_and_legacy_parse`, `qbo.webhook_hmac_constant_time`, `qbo.error_classification` (401, 429 003001, 400 6240, 5010, invalid_grant), `qbo.no_send_code_path` |
| API | `qbo.state_bound_to_session`, `qbo.state_single_use_and_expiry`, `qbo.callback_requires_same_session`, `qbo.tokens_sealed`, `qbo.refresh_under_lock_saves_new_pair`, `qbo.invalid_grant_needs_reconnect`, `qbo.match_proposals`, `qbo.customer_create_and_update_synctoken`, `qbo.duplicate_name_6240_shows_plain_error`, `qbo.retry_reuses_requestid`, `qbo.unknown_outcome_looks_up_first`, `qbo.sale_becomes_invoice_once` (timeouts and double submits), `qbo.won_deal_estimate_or_invoice_setting`, `qbo.won_deal_with_sale_makes_one_invoice`, `qbo.won_deal_with_sale_one_document` (the database refuses a second invoice or estimate for a deal; critic #11), `qbo.approval_switch`, `qbo.cdc_every_15_min_with_overlap`, `qbo.cdc_window_halves_at_1000`, `qbo.cdc_older_than_29_days_full_resync`, `qbo.webhook_bad_signature_401`, `qbo.webhook_replay_ignored`, `qbo.webhook_never_trusted_as_data`, `qbo.email_status_not_set`, `qbo.emailed_event_alerts`, `qbo.disconnect_revokes_and_deletes`, `qbo.outage_queues`, `qbo.call_meter`, `csv.qbo_layout_exports`, `imports.sales_csv`, `api.matrix_every_route_every_level`, `secrets.leak_crawl` |
| Row-level security | `qbo.realm_one_business`, `rls.coverage` (QuickBooks tables), `rls.cross_tenant_matrix` (QuickBooks tables), `rls.scope_qbo_documents_follow_customer` |
| End-to-end, phone and desktop | `e2e.qbo_connect_and_match` (fake Intuit sign-in page), `e2e.qbo_sale_to_invoice_and_back`, `e2e.qbo_approval_queue`, `e2e.qbo_failed_and_retry`, `e2e.qbo_customer_owes_on_page`, `e2e.qbo_reconnect_banner`, `e2e.csv_qbo_layout_download`, `e2e.layout_checks` |
| Sandbox (manual run with development keys, recorded) | Connect a QuickBooks sandbox company; push 20 customers and 20 sales; edit an invoice in QuickBooks and see it in 15 minutes; record a payment and see the balance; force a timeout and check there's no duplicate; confirm no invoice email was sent (EmailStatus NotSet). |

### Guide pages

Connecting QuickBooks Online, Matching customers, What goes to QuickBooks, Won deals: estimates or invoices, Checking
documents before they go, When something didn't go through, What customers owe, Disconnecting, Without a QuickBooks
Online connection: spreadsheets to bring into QuickBooks Online.

### Demo script for the owner (15 minutes; needs a QuickBooks sandbox company or the owner's test company)

1. Settings › QuickBooks › **Connect to QuickBooks**. Sign in with Intuit and pick the company.
2. Match the existing customers. Link them.
3. Add a customer in the CRM: within a minute it is in QuickBooks.
4. Record a sale with two lines: an invoice appears in QuickBooks with the same lines. No email went to the customer.
5. Turn on "Check documents before they go". Record another sale: it waits in the list. Approve it.
6. Make a customer name clash on purpose: it shows in "Didn't go through" with a plain reason. Fix the name, press
   **Retry**.
7. In QuickBooks, record a payment. Within 15 minutes the customer page shows the new balance.
8. Win a deal with "estimate" chosen: an estimate appears in QuickBooks.
9. Download invoices as a spreadsheet ready to bring into QuickBooks Online.
10. Win a deal and record its sale in the same step: only one invoice appears in QuickBooks.

---

## Phase 6: AI assistant

### Scope

As [AI-ASSISTANT.md](AI-ASSISTANT.md) §14: "Help & assistant" page; how-to answers from the written guide; data
questions through read-only, permission-checked tools; photo of paperwork → editable card → **Confirm** saves (nothing
before); the owner can turn it off and set daily limits per person; usage screen; Claude API through the server only.
A final review of the written guide so it covers every feature of phases 1–6.

### Acceptance tests

| Kind | Tests |
|---|---|
| Unit and API | Every test in AI-ASSISTANT.md §13 (fake model client): cache layout, tool permissions per level and per business, escaping and labels, loop behaviour (no tools after a refusal or cut-off), limits (30 parallel reserves against 15 → exactly 15), cost, photo checks and metadata stripping, confirm (double submit saves once, permission re-checked, expired draft), safe renderer, secrets. Plus `ai.tools_read_only_role`, `ai.columns_never_secret`, `ai.budget_stop`, `ai.cache_prefix_identical_across_businesses`, `ai.list_results_counted` (critic #9), `ai.stream_stops_on_revoke`, `wording.guide_and_prompt_have_no_product_name` (critic #14), `api.matrix_every_route_every_level`, `secrets.leak_crawl`. |
| Row-level security | `ai.tool_permissions_matrix` run as `crm_ai_reader` with every level's scope; `rls.reader_no_accounting_without_permission`, `rls.reader_keeps_scope`, `rls.reader_privacy_conversations_drafts`, `rls.reader_transaction_read_only`; `rls.coverage` (assistant tables) |
| End-to-end, phone and desktop | The Playwright list in AI-ASSISTANT.md §13: help answer, data answer with results list, photo → card → edit → Confirm → saved, Cancel saves nothing, assistant off → guide only, daily limit reached, supplier-bill warning, layout checks, no request to outside hosts. |
| Live (opt-in, real key, before launch) | Cache hit on the second identical question; schema accepted; one generated invoice photo read correctly; the eval set (40 questions, 25 photos) graded and shown to the owner. |
| Guide review | `guide.every_feature_has_a_page` (route table and settings list compared with the guide's index), screenshots refreshed. |

### Guide pages

Help & assistant, Asking how to do something, Asking about your data, Photo of paperwork, Checking and confirming the
card, Assistant settings and daily limits; plus the full guide review.

### Demo script for the owner (10 minutes)

1. Open **Help & assistant**. Ask "How do I add a follow-up?" and follow the steps.
2. Ask "Who's due to reorder?" and tap a customer in the answer.
3. Ask "What were sales this month?" and compare with the Reports page.
4. Sign in as a Sales rep and ask the same: only their own figures.
5. Photograph an order form and say "record this order for Ocean Grill". Correct a quantity on the card, press
   **Confirm**. The sale is on Ocean Grill.
6. Photograph a business card: "add this as a lead". Press **Cancel**: nothing is saved.
7. In Settings › Assistant, set the daily limit to 2 questions for Sam. As Sam, see the limit message after two.
8. Turn the assistant off: the guide and its search still work.

---

## After phase 6 (not in this build)

- Payment collection for seats (provider chosen by the owner).
- Passkeys as an extra sign-in option.
- The cloud computer for the tax website (spec part B: a later add-on).
- Optional: running the Meet Conroy server in the same Render account.
