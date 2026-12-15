# Conroy CRM: phases, acceptance tests and owner demos

Design, 12 December 2026. The owner's order, exactly: "BUILD IT IN THIS ORDER, and make sure each part works before
starting the next." Each phase below has its scope, the tests that must pass before the next phase starts, the guide
pages it adds, and a short demo script for the owner on the staging site ([PREVIEW.md](PREVIEW.md)). Phase 1 has its
own exact build brief: [PHASE-1-BRIEF.md](PHASE-1-BRIEF.md). Revised the same day after the design review
(ARCHITECTURE.md §16): new tests for the sealed database context, step-up codes and grants, the email code at sign-up,
idle sign-out, wording, open-another-account, lead statuses, seat counting and the won-deal-plus-sale case. Revised
14 December 2026 for the owner's industries request (SPEC.md part C): phase 2 gains the **industry pack**, and a new
**phase 7, Industry tools**, follows the assistant. What each industry gets is in [INDUSTRIES.md](INDUSTRIES.md); the
catalogue both apps read is [industries.json](industries.json); the defaults are OWNER-DECISIONS.md D17 to D21.
Revised again 14 December 2026 with phase 2's exact brief, [PHASE-2-BRIEF.md](PHASE-2-BRIEF.md), and the lead's
decisions D22 to D27: the industry pack in detail (D22), repeats every N weeks, every N months and every year (D23),
photos and PDF files on records (D24), the phase-1 leftovers (D25), the owner's read-only "View as" in phase 3 (D26)
and report groupings by tag, customer type and town in phase 4 (D27).

1. Sign-up, branding and keeping each business's data separate
2. Customers, leads, pipeline, communication history, follow-ups, dashboard
3. Team, access levels and security
4. Reports and customer retention
5. QuickBooks Online connection
6. AI assistant

Added after the owner's six, in the same build-and-check order:

7. Industry tools (the industry-specific tools that steps 1–6 do not build)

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
- Pipeline board with drag and drop (and the phone "Move" sheet, and keyboard moves), stages the owner can rename,
  add, reorder and remove; deal value and expected close date; won or lost with a reason.
- Communication history on customers, leads and deals; **one-tap Call and WhatsApp** with the "How did it go?" prompt.
- Follow-ups with due dates, priority and repeats **every N weeks (1–52), every N months (1–24) or every year**
  (OWNER-DECISIONS D23: birthdays, renewals, yearly service; the next date counts from the due date); overdue and due
  today on the dashboard; **daily reminder email** for each person at the business's local hour, with one-click
  unsubscribe.
- **Photos and PDF files** on customers, leads and deals (D24): photos made smaller and stripped of location details
  on the device and checked again on the server; PDFs up to 6 MB, refused if they contain parts that run by themselves,
  always downloaded, never shown inside the CRM; 50 per record; a per-business room of 2 GB; Recently deleted; no
  health records (D19).
- Sales (orders with product lines), needed for "due to reorder" and for QuickBooks later.
- Dashboard: today's follow-ups, sales against target (business target and the owner's own; per-person targets in
  phase 3), pipeline by stage, customers due to reorder (simple rule now, full retention in phase 4), new leads, recent
  activity.
- Recently deleted (30 days) and Restore; print-to-PDF layouts with branding (a customer, lead or deal prints with
  the business's logo, name and colour, its details, history and photos).
- **Phase 1's leftovers** (D25): the production mail sender (Postmark-style HTTP), the S3 file store and the S3 Object
  Lock store for log anchors, written with no new dependency and tested against local fake servers; the staging site's
  `noindex` header and "Test site" ribbon (PREVIEW.md); the hourly clean-up of expired codes, step-up grants, pending
  sign-ins and links; and the `lint.no_string_built_sql` test.
- **Try with sample data** and one-click **Remove sample data**.
- In this phase every person is Full access (only the owner exists). Scope code and policies are already in place and
  tested; phase 3 adds the people who use them.
- **Industry pack** (SPEC.md part C; every industry's words, stages, fields and suggestions are in
  [INDUSTRIES.md](INDUSTRIES.md) §5, read from [industries.json](industries.json)):
  - **An industry question in sign-up**, after step 1 and its email code and before "Add your logo": "What kind of
    business is it?", with a search box, sector chips, industry cards and a "Where you fit" page (UI.md §21). It can be
    skipped with **Something else**, which keeps the plain defaults (customers, deals, and the stages New, Talking,
    Quote sent, Negotiating). Sign-up becomes five steps. The same choice is in **Settings › Your industry**.
  - **The choice sets** the words for customers and deals (menus, buttons, headings, empty states, emails, the guide);
    the default sales stages (all but the last two become the board's stages; the last two name the won and lost
    outcomes, which stay won and lost underneath, so reports, targets and QuickBooks work the same); the extra fields
    on customers (7 to 10 per industry; the owner can turn each one off); suggested follow-ups (offered with one tap,
    never added on their own); and the sample data (the industry's sample business, its fields filled in, deals across
    its stages).
  - **Changing industry later never removes data.** Words change at once. Stages change only if the owner says yes,
    through a matching screen for open deals; a stage that still holds deals stays until it is empty. Fields the new
    industry doesn't use are hidden, not dropped, and come back with their values when the owner switches back. The
    change is written to the security log.
  - **Each business keeps the catalogue version it chose from**, so a newer catalogue never changes its stages or
    fields unless the owner says so.
  - **Honest labels:** "Where you fit" shows every feature with when it arrives, worked out from the steps that are
    really live (UI.md §21.3). Nothing from phase 7 appears in the CRM's menus before it is built.
  - **How the catalogue reaches the page** (D22): a build step makes a small picker index (about 70 KB) and one file
    per industry (about 3.5 KB), loaded when tapped; the server reads the same files, so the page and the server never
    disagree (PHASE-2-BRIEF.md §2.2).
  - **Before this phase starts:** option lists for choice fields and stable field keys are added to the catalogue
    (INDUSTRIES.md §9.3), and API.md, schema.sql and THREAT-MODEL.md gain the industry settings, field definitions and
    field values (with row-level security, like every other table). Done in the brief for the schema, the proof and
    the documents; the catalogue's option lists are build step 1.

### Acceptance tests

| Kind | Tests |
|---|---|
| Unit | `phone.normalise_and_whatsapp_digits` (local numbers get the business country code), `csv.parse_strict`, `csv.formula_prefix`, `csv.bom_crlf_quoted`, `tasks.next_repeat_dates` (month ends, 31st → 30th/28th/29th), `money.line_totals_round_half_up`, `reorder.simple_rule`, `rank.board_positions` |
| API | `customers.crud_and_version_conflict`, `customers.search_name_phone_email`, `customers.duplicate_check`, `leads.status_new_contacted_qualified_lost` (lost needs a reason; converted is set only by convert), `leads.convert_one_step_atomic`, `deals.move_won_lost_reason_required`, `stages.rename_reorder_delete_moves_deals`, `activities.log_on_customer_lead_deal`, `tasks.done_creates_next_once` (double tap), `sales.totals_server_side`, `imports.mapping_preview_run`, `downloads.need_permission_stepup_and_log`, `stepup.download_needs_new_code_each_time`, `stepup.grant_single_use_bound_to_route`, `stepup.grant_used_up_with_log_row`, `downloads.csv_filename_has_business_slug`, `deleted.restore_within_30_days`, `sample.add_and_remove_leaves_real_records`, `sample.remove_one_tap_no_code`, `leads.reassign_via_function`, `deals.reassign_via_function` (critic #10), `reminders.local_hour_once_per_day`, `reminders.unsubscribe_get_shows_page_post_acts`, `dashboard.cards_numbers_match_seed`, `api.matrix_every_route_every_level` (new routes), `secrets.leak_crawl` |
| Row-level security | `rls.coverage` (new tables), `rls.cross_tenant_matrix` (new tables), `rls.composite_fk` (deal → other business's customer refused), `rls.scope_rep_sees_own`, `rls.scope_rep_cannot_update_other`, `rls.scope_rep_cannot_insert_for_other`, `rls.scope_manager_dept_and_unassigned` (run now with test people, even though the team screens come in phase 3), `rls.owner_change_only_inside_own_scope` (a deal on one's own customer cannot be handed outside one's scope with a direct UPDATE; proof sections 9–10) |
| End-to-end, phone and desktop | `e2e.add_customer_and_search`, `e2e.one_tap_call_and_whatsapp_links` (checks the `tel:` and `wa.me` addresses and the "How did it go?" sheet), `e2e.lead_statuses`, `e2e.lead_to_customer_and_deal`, `e2e.board_drag_desktop`, `e2e.board_move_sheet_phone`, `e2e.board_keyboard_move`, `e2e.won_lost_with_reason`, `e2e.follow_up_repeat_weekly`, `e2e.daily_reminder_email_in_outbox`, `e2e.record_sale_with_lines`, `e2e.csv_import_and_download` (asks a new code for a second download), `e2e.print_layout_has_logo_name_accent`, `e2e.sample_data_try_and_remove` (one tap), `e2e.sample_data_remove_one_tap_with_undo` (Undo within 10 seconds keeps everything; leaving the page still removes), `e2e.recently_deleted_restore`, `e2e.dashboard_cards`, `e2e.layout_checks` |
| Unit (industry pack) | `industry.catalogue_valid` (every rule in INDUSTRIES.md §9.2, run on `docs/industries.json`), `industry.words_one_and_many` (singular, plural and capitals in menus, buttons and messages), `industry.stage_rule_last_two_won_lost`, `industry.field_keys_name_and_kind`, `industry.welcome_map_covers_meet_conroy` (all 16 Welcome guesses point to real industries), `wording.*` (the catalogue's shown text is scanned like every screen string) |
| API (industry pack) | `industry.signup_choice_sets_words_and_stages`, `industry.something_else_keeps_defaults`, `industry.settings_change_needs_permission_and_code`, `industry.change_keeps_data`, `industry.fields_hidden_not_dropped` (switch away and back: every value is still there), `industry.field_turned_off_hidden_kept`, `industry.change_stages_matching_moves_open_deals` (no deal is lost; won and lost deals are untouched), `industry.catalogue_version_pinned_per_business`, `industry.suggested_follow_ups_never_added_alone`, `industry.change_logged`, `sample.matches_industry` (the sample business's name, fields filled in, deals across its stages), `reports.won_lost_unchanged_by_stage_names`, `api.matrix_every_route_every_level` (new routes), `secrets.leak_crawl` |
| Row-level security (industry pack) | `rls.coverage` and `rls.cross_tenant_matrix` (industry settings, field definitions and field values), `rls.scope_rep_sees_own` (field values follow their customer's scope), `rls.composite_fk` (a field value on another business's customer is refused) |
| Unit (added by PHASE-2-BRIEF.md) | `tasks.next_repeat_dates` (also every N weeks, every N months, yearly on 29 February, a late tick), `industry.packs_match_catalogue`, `jpeg.strips_metadata_and_trailing_data`, `pdf.refuses_active_content`, `files.content_disposition_safe`, `csv.column_matching`, `sigv4.aws_test_vectors`, `lint.no_string_built_sql`, `words.defaults_and_industry` |
| API (added by PHASE-2-BRIEF.md) | `industry.unknown_id_refused`, `industry.phase1_business_without_row_uses_defaults`, `setup_phase2.adds_defaults_once`, `files.upload_photo_and_pdf_on_customer_lead_deal`, `files.scope_404_for_other_rep`, `files.quota_storage_full_message`, `files.remove_restore_purge_returns_bytes`, `files.response_headers`, `files.health_note_for_regulated_industry`, `mail.postmark_adapter_fake_server`, `store.s3_adapter_fake_server`, `anchors.object_lock_adapter_fake_server`, `boot.refuses_dev_adapters_in_production`, `staging.noindex_and_ribbon`, `staging.not_in_production`, `cleanup.expired_signin_rows_removed_per_business`, `imports.column_matching_preview_and_extra_fields`, `print.record_payload_has_photos_and_extra_fields`, `migrations.phase2_matches_schema` |
| Row-level security (added by PHASE-2-BRIEF.md; proof sections 30–32) | `rls.extra_values_cross_business`, `rls.extra_value_kind_checked`, `rls.files_attach_cross_business`, `rls.files_kind_rules`, `rls.storage_counter_trigger_only`, `rls.industry_change_needs_fresh_code`, `rls.rep_industry_fields_storage`, `rls.rep_extra_values_scope`, `rls.rep_files_scope_and_delete`, `rls.tasks_repeat_shape`, `rls.cleanup_job_policies` |
| End-to-end (added by PHASE-2-BRIEF.md) | `e2e.attach_photo_and_pdf_phone_and_desktop` (a photo with GPS arrives without it; the PDF downloads, never opens inline), `e2e.repeat_every_two_weeks_and_yearly`, `e2e.how_did_it_go_after_call`, `e2e.unsubscribe_page`, `e2e.staging_ribbon_layout`, `e2e.industry_settings_turn_field_off_and_on`, `e2e.print_record_with_photos` |
| End-to-end, phone and desktop (industry pack) | `e2e.industry_picker_search_and_sectors` (searching "braids" finds the salon; a sector chip narrows the cards; no result offers **Something else**), `e2e.industry_where_you_fit_labels` (every feature shows when it arrives; nothing from phase 7 shows as ready), `e2e.signup_with_industry_then_logo`, `e2e.signup_skip_industry_something_else`, `e2e.sample_data_matches_industry`, `e2e.industry_fields_on_customer_form`, `e2e.industry_change_in_settings_keeps_data`, `e2e.industry_words_in_menus_and_email` (the daily reminder email says "clients" for a salon), `e2e.layout_checks` (the picker at both sizes) |

### Guide pages

Customers, Contacts, Searching, Bringing in and downloading spreadsheets, Products, Leads, Turning a lead into a
customer, Deals and stages, Won and lost, Logging calls and visits, Call and WhatsApp buttons, Follow-ups and repeats,
The daily reminder email (and turning it off), Sales, Your dashboard, Recently deleted, Sample data, Choosing your
industry, Your industry's fields, Photos and files, Printing a customer, lead or deal.

### Demo script for the owner (20 minutes)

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
12. Use **Open another account** to make a second business. At "What kind of business is it?", type "braids" and pick
    **Hair salons and barbershops**. Look at "Where you fit": every feature says when it arrives. Carry on to the logo.
    The menus say **Clients** and **Bookings**, and the board shows the salon's stages.
13. Tap **Try with sample data**: Crown and Glory Hair Studio Half Way Tree, with each client's stylist, hair type and
    colour formula.
14. In Settings › Your industry, change to **Nails, lashes and brows**. The clients and bookings stay; "Colour formula"
    is hidden. Change back: it is there again, with every value.
15. On the phone, open a client and **Take a photo**; add a PDF. Open the photo full screen; tap the PDF and see it
    open in the phone's own viewer. Print the client: logo, colour, details and the photo are on the page.
16. Add a follow-up "Birthday" that repeats **Every year**, and one that repeats **Every 2 weeks**.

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
- **View as** (OWNER-DECISIONS D26): on a person's page the owner, and only the owner, can see the CRM exactly as that
  person sees it, read-only, for up to 15 minutes, after a code; a fixed bar says "Viewing as Sam: read only · Stop";
  the database refuses every write, download and setting while it is on; start and stop are in the security log, and
  the person's Account page lists each time (PERMISSIONS.md §5.8, THREAT-MODEL T26a).

### Acceptance tests

| Kind | Tests |
|---|---|
| Unit | `totp.rfc6238_vectors`, `totp.window_plus_minus_one`, `totp.replay_rejected`, `recovery.format_and_hash`, `otpauth.uri_format`, `permissions.defaults_match_doc` (PERMISSIONS.md §4 and §5 tables parsed and compared), `scope.compute_per_level`, `anomaly.threshold_formula` |
| API | `team.add_person_temp_password_once`, `auth.temp_password_forced_change`, `team.change_level_live_event`, `team.deactivate_hands_over_atomic`, `team.deactivate_ends_everything`, `departments.manager_level_rule`, `api.owner_untouchable`, `api.transfer_ownership_owner_only`, `rules.change_applies_live_and_logs`, `ui.limited_users_present_flag`, `totp.parallel_same_code_one_wins`, `totp.limits`, `recovery.single_use`, `recovery.renew_invalidates_old`, `security.require_two_step_restricts_sessions`, `session.sign_out_everywhere`, `session.sign_everyone_out`, `session.pause_immediate`, `anomaly.floor_59_60_61`, `anomaly.baseline_after_20_hours`, `anomaly.ceiling_caps_poisoned_baseline`, `anomaly.auto_pause_in_crossing_request`, `anomaly.owner_never_paused`, `anomaly.last_full_never_paused`, `log.list_filters_and_verify`, `api.field_allowlist_per_level`, `api.matrix_every_route_every_level` (all four levels and another business on every route), `auth.reset_two_step_issues_temp_password`, `auth.old_password_fails_after_reset_two_step`, `auth.setup_two_step_needs_email_code`, `auth.person_emailed_on_reset_by_other`, `totp.hundred_failures_locks_never_password_only` (staff paused and locked; owner locked with no end date, recovery code opens it; a password-only session refused in the database), `auth.two_step_person_no_session_without_code`, `session.end_access_clears_pending_devices_grants`, `rules.person_override_applies_live_and_logs`, `customers.rep_reassign_own_via_function`, `anomaly.lists_and_search_counted`, `anomaly.list_page_cap_and_listed_bulk_logged` (critic #9), `team.add_refusals_limited_and_logged` (critic #20), `business.closure_job_after_30_days` (critic #19: records, people and files gone, the log kept 13 months and unreadable, then purged), `plan.seats_count_active_only`, `plan.monthly_total_25_per_seat`, `viewas.owner_only_read_only_logged` (another Full-access person gets `403`; viewing as the owner is refused; 15-minute limit; start and stop logged; listed on the person's Account page), `secrets.leak_crawl` |
| Row-level security | `rls.scope_*` across every child table (contacts, activities, follow-ups, sales, lines, deal lines, stage history, files), `rls.manager_sees_department_after_move`, `rls.rep_loses_customer_on_reassign`, `rls.vertical_*` (rep cannot set own level, delete others' sessions, turn off required two-step, grant themselves rules or overrides, rename the business, read the log; a second Full-access person cannot act on the owner), `log.purge_only_old_rows`, `rls.view_as_refuses_writes` (a View-as context sees exactly the person's rows and is refused every INSERT, UPDATE, DELETE, code and grant) |
| End-to-end, phone and desktop | `e2e.add_staff_and_first_sign_in` (temporary password → own password → two-step when required), `e2e.two_step_enrol_qr_and_codes` (the test computes codes from the secret), `e2e.sign_in_with_recovery_code`, `e2e.require_two_step_for_everyone`, `e2e.rep_sees_only_own_customers`, `e2e.manager_sees_department`, `e2e.operations_no_downloads_or_settings`, `e2e.access_rule_turned_on_shows_button_live`, `e2e.person_access_switch`, `e2e.reset_two_step_hands_new_temp_password`, `e2e.plan_seats_and_total`, `e2e.hide_limited_options_when_all_full`, `e2e.pause_signs_out_open_tab`, `e2e.sign_everyone_out`, `e2e.unusual_activity_alert_and_auto_pause`, `e2e.security_log_plain_words_and_check`, `e2e.deactivate_and_hand_over`, `e2e.org_chart`, `e2e.view_as_read_only_bar` (the bar shows, save buttons are gone, Stop returns to the owner's own view), `e2e.layout_checks` |

### Guide pages

Your team, Adding staff, Departments and managers, Access levels, Access rules, Two-step sign-in, Recovery codes,
Requiring two-step sign-in, The security log, Unusual-activity alerts, Pausing and signing people out, Deactivating and
handing over, Plan and seats, Seeing the CRM as someone else sees it.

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
9. Open Team › Pat › **View as Pat**: see exactly Pat's customers, with no save buttons; press **Stop**. The security
   log shows it.
10. Deactivate Sam and hand everything to Pat.
11. Press **Sign everyone out** and see the other windows go to the sign-in page.

---

## Phase 3, part B: end-to-end encryption (the Business Vault)

Added 15 December 2026 for the owner's round 4 request ("I want a end to end encryption"). The design:
[ENCRYPTION.md](ENCRYPTION.md) (the CRM side) and the shared design in
[apps/meet-conroy/docs/ENCRYPTION.md](../../meet-conroy/docs/ENCRYPTION.md). The defaults: OWNER-DECISIONS.md D28 to
D31. **Part B starts only after every phase 3 test above passes and the owner has seen phase 3's demo**, and it has
its own brief (as phase 2 does) before it starts. Phase 4 starts after part B's gate. If the owner chooses to move it
(D29), it becomes its own phase after phase 7 with the same scope and tests.

### Scope

- **The person's keys** (shared design §5 to §8): an Account Key made on the first device; a device key that needs
  the server's device share, released only to that person's signed-in session (after two-step where required); a
  compulsory recovery key (8 groups of 4 characters, two groups typed back); "Test your recovery key" every 90 days;
  a new device opens the Vault by approving from another device (matching 6-digit code) or with the recovery key;
  "Remove this device" and "Sign out everywhere" delete the device's share. Passkeys only as an **extra** Vault unlock
  where the browser supports the PRF extension (D31); signing in with a passkey stays a later add-on.
- **Business Vault:** the owner sets it up and prints the **Business recovery sheet**; papers (photos re-encoded to
  JPEG with metadata dropped and PDFs checked by T28a and T28b's rules **in the browser before locking**), shared
  logins and text items; names, search and expiry dates decrypted on the device only; locked PDFs always downloaded.
- **Who opens it:** the new adjustable permission `vault.open`, "Open the Business Vault (the business's papers and
  shared logins)", off for Operations, Sales manager and Sales rep by default, and in one person's access
  (ENCRYPTION.md §3). The owner's devices sign the member list; safety codes; "{name}'s security code changed".
- **Removing someone** (switch off, pause, deactivate): rows stop at once; key version N+1 for everyone who remains;
  the list of logins they could see, with "change their passwords to be safe".
- **Private notes** on customers, leads and deals: the writer, the people they pick and, by default, the business
  through its notes key (D30; staff told before their first note); never in search, reports, the assistant, View as or
  downloads.
- **Resets:** a password reset by email or support restoring sign-in deletes every device share for that person, so
  the Vault needs their passkey or recovery key (ENCRYPTION.md §5.3a). A new recovery key makes a new Account Key.
- **Locked downloads:** "Lock this file with a password" in the browser, with the honest label (ENCRYPTION.md §5.4).
- **Not in part B:** team messages (only if team chat is ever designed), the tax login in the Vault (D30), Argon2id,
  MLS.

### Acceptance tests

| Kind | Tests |
|---|---|
| Unit | `vault.aes_gcm_vectors`, `vault.iv_unique_10000`, `vault.envelope_roundtrip`, `vault.chunked_file_cut_short_fails`, `vault.recovery_key_format_and_check`, `vault.hkdf_info_per_purpose`, `vault.ecdh_wrap_roundtrip`, `vault.member_list_signature`, `vault.tamper_one_byte_fails`, `vault.aad_swap_fails`, `vault.new_recovery_key_new_account_key`, `vault.pdf_scan_compressed_streams` |
| API | `vault.items_only_with_vault_open`, `vault.keys_only_own_copy`, `vault.device_share_after_two_step`, `vault.device_removed_cannot_unlock`, `session.sign_out_everywhere_deletes_shares`, `vault.rotation_after_removal`, `vault.unsigned_key_refused`, `notes.private_only_writer_and_picked`, `notes.business_can_recover_by_default`, `vault.reset_by_email_needs_recovery_key`, `vault.support_restore_needs_recovery_key`, `downloads.exclude_vault`, `ai.no_vault_grants`, `log.vault_no_names`, `email.vault_no_names`, `settings.vault_open_rule_logged`, `api.matrix_every_route_every_level` (the Vault routes added), `secrets.leak_crawl` (no Vault name, content or unwrapped key anywhere) |
| Row-level security | `rls.vault_*` on every new table across all four levels and another business, `rls.reader_no_vault`, `rls.vault_member_removed_no_rows`, `rls.view_as_no_vault` |
| End-to-end, phone and desktop | `e2e.vault_setup_requires_recovery_key`, `e2e.vault_add_photo_pdf_login`, `e2e.vault_member_added_waits_then_opens`, `e2e.vault_member_removed_list_of_logins`, `e2e.vault_new_device_with_recovery_key`, `e2e.vault_new_device_approved_from_old`, `e2e.vault_safety_code_change_warns`, `e2e.private_note_on_customer`, `e2e.private_note_recovery_notice_before_first`, `e2e.vault_opens_only_after_own_lock`, `e2e.locked_download_honest_label`, `e2e.vault_test_recovery_key`, `e2e.wording_end_to_end_only_on_locked_features`, `e2e.layout_checks` |

### Guide pages

Your Business Vault, Setting up the Business Vault and its recovery sheet, Who can open the Vault, Adding and removing
people from the Vault, Safety codes, Private notes, Your recovery key, A new phone or computer, Locked downloads,
What's locked with your key (and what isn't, and why).

### Demo script for the owner (15 minutes)

1. Settings › Business Vault › **Set up the Business Vault**. Write down your recovery key and type two groups back.
   Print the Business recovery sheet.
2. Add a photo of the business registration and a shared login. Open the photo; download it.
3. Turn on **Open the Business Vault** for Pat. Sign in as Pat in another window: "Waiting for {your name} to open the
   Vault for you." Back as owner, open the CRM: Pat's window now shows the Vault.
4. Compare the safety code on both screens.
5. As Sam (no Vault access), look for the Vault: it isn't there. Try the Vault's address directly: "not found".
6. On a customer, write a private note as Pat (Pat first sees that the business can still open it). As owner, open
   that customer: the private note isn't shown. Open Settings › Business Vault › Recover notes: as owner you can open
   it with the business notes key.
7. Switch off Pat's Vault access. See the list of logins Pat could see, with "change their passwords to be safe".
8. In a private window, sign in as yourself: the Vault asks for another device or your recovery key. Use the recovery
   key. Then use "Forgot password?" as Sam: Sam is back in, and Sam's Vault asks for the recovery key again.
9. Download customers with **Lock this file with a password** and read its label.
10. Open the security log: the Vault actions are there, with no item names.

---

## Phase 4: reports and customer retention

### Scope

- Sales performance by period (week, month, quarter, year, chosen dates) and by person: won deals against target,
  win rate, average deal size, days to close, invoiced sales (recorded sales now; QuickBooks invoices after phase 5),
  conversations, where leads come from, **with charts** (own SVG, with table views).
- Customer retention: Active, At risk, Lapsed from each customer's usual time between orders (median of the gaps once
  there are 3 orders; the default of 30 days before that; thresholds 1.5× and 3×, adjustable); retention rate and trend;
  the full **due to reorder** list; per-customer override.
- **Group by tag, customer type or town** (OWNER-DECISIONS D27): sales performance, where leads come from and
  retention can each be shown per tag, per customer type and per town (from the customer's address, matched without
  capitals or extra spaces), with "No tag", "No type" and "No town" rows; a customer with two tags counts under each,
  and the table says so.
- Report downloads as CSV and printable PDF with branding.

### Acceptance tests

| Kind | Tests |
|---|---|
| Unit | `retention.usual_gap_median`, `retention.status_thresholds`, `retention.new_customer_default`, `retention.rate_definition`, `reports.win_rate`, `reports.days_to_close`, `reports.target_counting_once` (a sale from a won deal counts once), `charts.svg_has_table_and_labels`, `reports.town_key_normalised` |
| API | `reports.sales_numbers_match_fixture` (a fixed data set with hand-computed answers), `reports.scope_per_level`, `reports.invoiced_needs_accounting_view`, `retention.recompute_after_sale`, `retention.nightly_job_business_time`, `retention.settings_change_logs_and_recomputes`, `downloads.report_csv_and_print`, `reports.group_by_tag_type_town` (fixture answers per group; multi-tag customers under each tag; the "No …" rows; scope per level), `api.matrix_every_route_every_level`, `perf.reports_10k_customers` |
| Row-level security | `rls.coverage` (snapshots), `rls.cross_tenant_matrix` (snapshots), `rls.scope_reports_rep_own_only` |
| End-to-end, phone and desktop | `e2e.sales_report_periods_and_charts`, `e2e.by_person_table_and_cards`, `e2e.lead_sources_chart`, `e2e.retention_statuses_and_rate`, `e2e.due_to_reorder_call_buttons`, `e2e.retention_override`, `e2e.report_download_and_print`, `e2e.report_group_by_tag_type_town`, `e2e.layout_checks` |

### Guide pages

Sales reports, Reports by person, Where leads come from, Customer retention, Due to reorder, Changing retention
settings, Reports by tag, type and town, Downloading and printing reports.

### Demo script for the owner (10 minutes)

1. With sample data on, open Reports. Switch between This month, This quarter and This year.
2. Open "By person": see won against target, win rate, average deal size and days to close.
3. See "Where leads come from".
4. Open Customer retention: the rate, the trend, and Active / At risk / Lapsed counts.
5. Open "Due to reorder": tap **Call** on the top customer.
6. Change "At risk after" from 1½ times to 2 times: the counts change.
7. Group the sales report by **Town**, then by **Tag**.
8. Print a report: your logo and colour are on it.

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
The industry features marked step 6 in [INDUSTRIES.md](INDUSTRIES.md) (for example "Which parts sold most this
month?" for an auto parts shop) are questions to this assistant, answered by `sales_summary` grouped by product or by
customer; the phase 4 Reports page shows sales by period and by person, not by item or customer.

### Acceptance tests

| Kind | Tests |
|---|---|
| Unit and API | Every test in AI-ASSISTANT.md §13 (fake model client): cache layout, tool permissions per level and per business, escaping and labels, loop behaviour (no tools after a refusal or cut-off), limits (30 parallel reserves against 15 → exactly 15), cost, photo checks and metadata stripping, confirm (double submit saves once, permission re-checked, expired draft), safe renderer, secrets. Plus `ai.tools_read_only_role`, `ai.columns_never_secret`, `ai.budget_stop`, `ai.cache_prefix_identical_across_businesses`, `ai.list_results_counted` (critic #9), `ai.stream_stops_on_revoke`, `ai.sales_summary_by_product_and_customer` (the step 6 industry questions, within the person's scope), `wording.guide_and_prompt_have_no_product_name` (critic #14), `api.matrix_every_route_every_level`, `secrets.leak_crawl`. |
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

## Phase 7: Industry tools

Added 14 December 2026 for the owner's industries request (SPEC.md part C). These are the industry-specific tools that
phases 1–6 do not build: 25 tools covering 598 features across 145 industries ([INDUSTRIES.md](INDUSTRIES.md) §7).
They come in **five batches of five**. **The gate at the top of this file applies to each batch**: a batch is finished
only when every gate rule is met and the owner has seen its demo and said to go on, and the next batch starts only
then. Every earlier phase's tests keep passing.

### Scope

- **Settings › Industry tools:** each tool on or off for the business. When a batch goes live, the tools the business's
  industry uses are switched on and the owner is told what is new; turning a tool off hides it and keeps its records.
  "Where you fit" changes a feature from "Coming in step 7" to "Ready" only when its tool is live.
- **Shared building blocks**, each built with the first tool that needs it and reused after: a calendar of dated slots
  (bookings, rooms, classes, rentals, technicians), money owed against a record (deposits, payment plans, dues),
  dated renewals with reminders, picking a group of customers for a message, files and signed forms on a record, and
  public pages (online booking, tickets) on the business's own link, with rate limits.
- **The tools, in build order** (the most industries served first; INDUSTRIES.md §7.1):
  - **Batch 1:** Group messages and special dates (37 industries); Events and tickets (32); Deposits and payment plans
    (32); Quotes, prices and measurements (30); Policies, contracts and renewals (29).
  - **Batch 2:** Appointments and bookings (27); Memberships and packages (26); Deliveries and routes (25); Projects
    and progress (24); Paperwork checklists (24).
  - **Batch 3:** Partners and commissions (22); Jobs and site visits (21); Forms, consent and waivers (19); Stock,
    batches and special orders (18); Cases and files (17).
  - **Batch 4:** Your trade's own records (15); Rooms, tables and seats (15); Equipment and warranties (14); Staff,
    volunteers and shifts (14); Requests and repairs (12).
  - **Batch 5:** Loyalty and gift cards (12); Classes and enrolment (10); Rentals and vehicles (9); Listings and units
    (7); Donations and giving (5).
- **Every tool** speaks the business's own words, follows the access levels and scope (PERMISSIONS.md), shows its
  numbers in Reports where it has them (deposits owed, renewals due, attendance), and can be read by the assistant's
  read-only tools within the person's scope.
- **Messages and money:** emails go through the CRM's mail service; WhatsApp goes one tap at a time from the person's
  phone (a **Next person** button walks through a group); WhatsApp or text messages in bulk only if the owner chooses a
  paid messaging service (OWNER-DECISIONS.md D18). Money is recorded, not taken: card payments go through a payment
  provider or a Whop checkout link, and no card number is ever stored.
- **Not in this phase:** the "later" items, health records and card details (INDUSTRIES.md §8; OWNER-DECISIONS.md D19).
- **Before each batch starts:** its tables, routes and screens are added to schema.sql, API.md, PERMISSIONS.md,
  THREAT-MODEL.md and UI.md, and reviewed like phases 1–6.

### Acceptance tests (outline; each batch lists its own in full before it starts)

| Kind | Tests |
|---|---|
| Unit | `tools.modules_match_catalogue` (each tool's industries match `docs/industries.json`), and for each tool its date and money rules, for example `slots.no_overlap`, `renewals.reminder_dates` (90, 60 and 30 days; month ends), `payments.plan_schedule_and_balance` (minor units), `memberships.sessions_left`, `loyalty.points_rounding`; `wording.*` on every new screen |
| API | `tools.on_off_hides_and_keeps_data`, `tools.industry_defaults_on_at_go_live`, `slots.parallel_booking_one_wins` (two people take the same slot at once: exactly one succeeds), `renewals.reminder_once_per_date`, `payments.deposit_against_record`, `public_booking.shows_only_open_times`, `public_booking.rate_limited`, `public_booking.other_business_same_404`, `messages.group_respects_scope`, `forms.signed_copy_cannot_change`, `api.matrix_every_route_every_level`, `secrets.leak_crawl` |
| Row-level security | `rls.coverage` and `rls.cross_tenant_matrix` (every new table), `rls.scope_*` (each tool's records follow their customer's scope), `rls.composite_fk` |
| End-to-end, phone and desktop | The main path of every tool, for example `e2e.salon_booking_with_deposit`, `e2e.policy_renewal_reminder`, `e2e.ticket_check_in_at_gate`, `e2e.villa_calendar_no_double_booking`, `e2e.lesson_register`; plus `e2e.where_you_fit_follows_live_tools`, `e2e.tool_turned_off_hidden`, `e2e.layout_checks` |
| Assistant | `ai.reads_tool_records_within_scope` (for example "Who renews this month?" answers only from records the person may see) |

### Guide pages

Turning industry tools on and off; then one page for each tool as its batch arrives: Group messages and special dates,
Events and tickets, Deposits and payment plans, Quotes, prices and measurements, Policies, contracts and renewals,
Appointments and bookings, Memberships and packages, Deliveries and routes, Projects and progress, Paperwork
checklists, Partners and commissions, Jobs and site visits, Forms, consent and waivers, Stock, batches and special
orders, Cases and files, Your trade's own records, Rooms, tables and seats, Equipment and warranties, Staff,
volunteers and shifts, Requests and repairs, Loyalty and gift cards, Classes and enrolment, Rentals and vehicles,
Listings and units, Donations and giving.

### Demo script for the owner (about 10 minutes per batch, with sample data for each industry)

Batch 1:

1. As a boutique, pick everyone who buys size 10 and send "New stock in your size": the emails go at once; WhatsApp
   goes one person at a time with **Next person**.
2. As a party promoter, sell two early-bird tickets, then tick one off at the gate on your phone.
3. As a furniture store, take a deposit on an order and see each payment and the balance left.
4. As a caterer, build a quote from the menu and a guest count of 120.
5. As an insurance broker, add a policy that renews in 60 days and see its reminder on the right date.

Batch 2:

1. As a salon, book a client on the calendar with a deposit, and add a walk-in to the queue.
2. As a gym, check a member in at the door and pause another's membership for travel.
3. As a water delivery business, see today's stops in order for a driver, and record a drop with empties collected.
4. As a printer, send a proof and record the customer's yes; move the job along the production board.
5. As a mortgage broker, tick off a buyer's papers on the lender's checklist and see what is still missing.

Batch 3:

1. As a tour operator, see the bookings each hotel desk sent and the commission owed.
2. As an AC technician, fill in a job sheet with before and after photos and the customer's sign-off.
3. As a tattoo studio, have a client sign the consent form on the phone.
4. As a hardware store, follow a special order from deposit to "it has landed".
5. As a law firm, run a conflict check by name, then open a case with its court dates.

Batch 4:

1. As a mechanic, keep a taxi owner's three vehicles, each with its own history.
2. As a villa manager, see each villa's booked nights and try to book a taken night: it is refused.
3. As a solar installer, record a system's panels and battery with warranty end dates.
4. As a home care agency, match a caregiver to a family and see a missed visit flagged.
5. As an internet provider, log a fault, hand it to a technician and mark it fixed.

Batch 5:

1. As a restaurant, give a regular a stamp and see the reward when they pay.
2. As a tutor, take the register for a lesson and send a parent the monthly note.
3. As a car rental, see which car is out on which days, and record the return check.
4. As a real estate agent, add a listing and see the buyers who want that area and price.
5. As a church, record a member's giving by fund and print the yearly statement.

---

## After phase 7 (not in this build)

- Payment collection for seats (provider chosen by the owner).
- Passkeys as an extra sign-in option.
- End-to-end encryption, later parts ([ENCRYPTION.md](ENCRYPTION.md)): team messages, only if team chat is ever
  designed (one key per conversation first; MLS only through a reviewed library); "Keep it in my Vault" for a person's
  tax website login, if the owner chooses it (D30); Argon2id, only with a reason and the CSP change.
- The cloud computer for the tax website (spec part B: a later add-on).
- Optional: running the Meet Conroy server in the same Render account.
- The industry items marked "later": health records, card details, licensed systems' own records and connections to
  outside booking websites and catalogues ([INDUSTRIES.md](INDUSTRIES.md) §8).
