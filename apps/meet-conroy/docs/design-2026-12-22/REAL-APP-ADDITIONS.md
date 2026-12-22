# Real app additions (22 December 2026 requests)

For the builder of the real app at `/home/user/meet-conroy` (Expo, Supabase, Next.js, Grok). Nothing there was
changed: this file holds the rows, schema notes, prompt text, component notes and conflict entries to paste in.
Designs behind it: `crm-seats.md`, `ask-first.md`, `thinking-brain.md`, `business-os.md`, `os-feature-map.md`, to be
copied to `/home/user/meet-conroy/docs/design/2026-12-22/` (business-os.md 9.2), and cited from there.

Contents: 1. COVERAGE rows · 2. Schema for prices by department (shared allowance, limits, sign-in, audit) · 3. The
ask-first system prompt · 4. The thinking brain for Expo and Next.js · 5. CONFLICTS entries.

Customer words in everything below follow the house rules: never "free" or "no cost", no emoji, "Smart" not "AI",
"Remove", never the other word, the exact line "I'm here for you", plain words. Every rule is enforced on the server;
nothing secret is in the app; each person signs in as themselves.

---

## 1. Rows for docs/COVERAGE.md

### 1.1 Four decision rows (add to section "D: the owner's December decisions")

| ID | Decision | Source | Where | Decided by | Status |
|---|---|---|---|---|---|
| D-042 | Whenever something loads, Conroy's emblem pulses so people see he is thinking; a calm fade for people who asked for less motion | 22 Dec item 2 | [ui] `<ThinkingBrain />` (Expo and site), `packages/shared/src/brand/thinking-brain.ts`; rows BRN-01 to BRN-08 | none (two exceptions asked, thinking-brain.md 11) | app (Expo), website |
| D-043 | The CRM is priced by department: US$25 a month a department (its first person), US$10 a month each extra person; people in a department share its Smart assistant questions and storage; each signs in as themselves | 22 Dec item 3 | [billing] rows SEAT-01 to SEAT-16 | K-01 (replaced), K-11, K-70 | owner (crm-seats.md questions 1 to 8), then step 4 |
| D-044 | Conroy asks the questions he needs before he guesses, for every job: sales, research, posts, money, the five things | 22 Dec item 4 | [prompt] rows ASK-01 to ASK-14 | K-68, P4-222 wording | step 5 |
| D-045 | A business operating system that runs the business with the owner, in Meet Conroy's own words | 22 Dec item 5 | [os] rows OS-01 to OS-31 | K-64 to K-67, K-69 | step 5, step 7, app (Expo) |

### 1.2 New section "N: the owner's requests of 22 December 2026"

Columns: ID | Requirement | Source | Where | Plans | Decided by | Status. "Design" = `docs/design/2026-12-22/<file>`.
Steps as in BACKEND-STEPS.md: 3 sign-in; 4 entitlements, Whop and RevenueCat; 5 Grok and other model routes with
metering; 6 files; 7 queues and cron.

**The thinking brain (BRN)**

| ID | Requirement | Source | Where | Plans | Decided by | Status |
|---|---|---|---|---|---|---|
| BRN-01 | One shared set of numbers for every brain (beat 1.6 s, reduced 3.2 s, show after 300 ms, keep 600 ms, slow after 20 s, sizes, colours, the 45-node network from the preview) with a test on node count, line count and checksum | design thinking-brain.md 6.1 | [ui] `packages/shared/src/brand/thinking-brain.ts` | All | none | app (Expo) |
| BRN-02 | Expo `<ThinkingBrain />`: Reanimated on the UI thread, one linear clock with per-layer easing, react-native-svg rings, expo-image emblem, no canvas | thinking-brain.md 6.2 | [ui] `apps/mobile/src/components/ThinkingBrain.tsx`, `useThinkingClock()` | All | none | app (Expo) |
| BRN-03 | Site `<ThinkingBrain />` under the site's style policy (no inline styles; `--tb-sync` set from client code) | thinking-brain.md 6.3 | [website] `apps/server/app/(site)/_components/ThinkingBrain.tsx`, `.module.css`, `useThinking.ts` | All | none | website |
| BRN-04 | Reduced motion: a slow fade only, words always shown; Reanimated `ReduceMotion.Never` on the fade | thinking-brain.md 2, 6.2 | [ui] both components | All | none | app (Expo), website |
| BRN-05 | Every waiting spot gets the size and words in thinking-brain.md 5.1; the person's own waits (Face ID, fingerprint, recording) show the calm emblem, not a pulse | thinking-brain.md 5.1 (TB-4) | [ui] screens | All | none | app (Expo) |
| BRN-06 | Slow and failed waits: "This is taking longer than usual." with Try again; money waits re-check status on the server and never pay, refund or pay out twice (idempotency keys) | thinking-brain.md 3.4 | [ui] + existing idempotent money routes | All | none | app (Expo), step 4 |
| BRN-07 | Screen readers hear the words once; no focus trap; text scales to 200% | thinking-brain.md 3 | [ui] | All | none | app (Expo), website |
| BRN-08 | The CRM web app keeps grey blocks except where Conroy works; waits under 300 ms show nothing | thinking-brain.md 6.4, 11 | [ui] conroy-crm | CRM | owner question (thinking-brain.md 11) | owner |

**Asking before guessing (ASK)**

| ID | Requirement | Source | Where | Plans | Decided by | Status |
|---|---|---|---|---|---|---|
| ASK-01 | System rule `ask_first` (exact text in section 3) loaded for every Conroy chat except Help | design ask-first.md 5.1 | [prompt] `private.conroy_prompt_content` (`kind system_rule`, `status draft` until the owner approves); `apps/server/lib/ai/prompt.ts` (to be built, COVERAGE P6-130) | All | none | step 5 |
| ASK-02 | System rule `research_result` (exact text in section 3) | ask-first.md 5.1, 4.3 | [prompt] as ASK-01 | All | none | step 5 |
| ASK-03 | Tool `ask_before_acting`: job key checked against `public.ready_jobs`, keys not on the job's list or already saved dropped, at most 3, unknown job refused | ask-first.md 5.1 | [prompt] `apps/server/lib/ai/ask-first.ts` | All | none | step 5 |
| ASK-04 | One job catalogue `public.ready_jobs` (ask-first's 28 jobs and business-os.md 2.5's ready jobs) | ask-first.md 5.1; business-os.md 7.1 | [prompt] `public.ready_jobs` (readable by signed-in people, written by the server) | All | none | step 5 |
| ASK-05 | The question card: at most 3 questions, up to 6 taps (pick one) or 8 (pick all), "Type my own", "Skip, use your best judgement", a main button that always works | ask-first.md 2.1 | [ui] app; tap lists built on the server under the person's own access (`private.can_access`) | All | none | app (Expo), step 5 |
| ASK-06 | `POST /api/conroy/answers`: loads the job by id with `business_id` and `user_id` from the session; someone else's job returns 404 | ask-first.md 5.1, 2.8 | [ai] route | All | none | step 5 |
| ASK-07 | Business facts saved once for the business, read by everyone by visibility, written only with team-settings rights | ask-first.md 2.6 | [os] `public.business_facts` (new) | All | none | step 5 |
| ASK-08 | Card answers also saved as readable Memory lines | ask-first.md 7.4 | `memory_items.source` gains `question` | All | none | step 5 (migration) |
| ASK-09 | "Based on:" line under every result, each fact marked (you said), (your usual) or (my choice), and tappable | ask-first.md 2.5 | [ui] app; model output checked by the server | All | none | step 5, app (Expo) |
| ASK-10 | Money and legal jobs never skip their questions silently: after "just do it" the Confirm card shows "I used: …" | ask-first.md 1.3 | [ai] `ready_jobs.money_or_legal` | All | none | step 5 |
| ASK-11 | Inviting a person or changing access: Confirm with the new monthly total and a fresh two-step code | ask-first.md 1.6 | [team] existing invitation routes + step-up | With people | K-11 | step 3 / step 5 |
| ASK-12 | A question Conroy writes himself: at most one, under 15 words, checked against a private-details word list in each language and the 8.23 privacy check | ask-first.md 2.4 | [ai] `ask-first.ts` | All | none | step 5 |
| ASK-13 | Research: card first, public information only, never signs in or buys; caps 5 searches and 5 pages (quick), 20 and 20 (full); charged at measured cost ÷ US$0.007 in messages; plan v2 6.2 ceiling stops a run | ask-first.md 4 | [ai] research route; `private.usage_ledger` | All | owner (research caps) | step 5 |
| ASK-14 | Saved prices, offers and hours older than 90 days are confirmed with one tap, not asked again | ask-first.md 1.4 | [ai] `business_facts.set_at` | All | owner (90 days) | step 5 |

**Prices by department in the CRM (SEAT)**

| ID | Requirement | Source | Where | Plans | Decided by | Status |
|---|---|---|---|---|---|---|
| SEAT-01 | Two plan rows: CRM department US$25 a month (first person, 250 questions, 5 GB) and CRM extra person US$10 a month (80 questions, 1 GB); seeded inactive until the owner answers | design crm-seats.md 3 (Structure 3) | [billing] `public.plans`, `public.plan_allowances` | CRM-only | K-01 | step 4 |
| SEAT-02 | The bill for a period, worked out only on the server: US$25 per department with an active person at any time, US$10 per extra person (highest number active at the same time, minus one per department billed), one more per extra change to a place | crm-seats.md 3 | [billing] `server_api.crm_period_bill()`; `private.crm_billing_periods` | CRM-only | K-70 | step 4 |
| SEAT-03 | One shared allowance per department per period, reset only when Whop confirms the renewal payment | crm-seats.md 3 | [billing] `private.usage_periods` with `department_id` (section 2) | CRM-only | none | step 4 |
| SEAT-04 | Questions counted by cost: 1 unit = US$0.04 of real vendor cost, rounded up; at most 3 units a question and 4 a photo; reserve the ceiling atomically, then settle | crm-seats.md 3 (CS-1) | [ai] `server_api.crm_reserve_units()`, `crm_settle_units()`; `private.usage_ledger` | CRM-only | none | step 5 |
| SEAT-05 | Money cap backstop per business per period: paid units × US$0.04 (× 1.1 with US-only processing) | crm-seats.md 3 (CS-2) | [billing] `usage_periods.cost_ceiling_cents` for the pot | CRM-only | none | step 5 |
| SEAT-06 | Fair sharing: 15 questions and 5 photos a person a day by default (owner can change, up to 100); in a department of 2 or more, one person uses at most half the pot unless the owner changes it | crm-seats.md 3 (CS-3) | [ai] `private.usage_windows` (a daily window), check in `crm_reserve_units()` | CRM-only | none | step 5 |
| SEAT-07 | Downloads up to twice the department's storage each period; past it, small previews only | crm-seats.md 3 (CS-10) | [files] counted on the file routes | CRM-only | none | step 6 |
| SEAT-08 | Alerts at 75%, 90%, 95% and 100% of a pot; at 100%, people who may pay bills see [Add 200 more for US$16], everyone else [Ask {owner} to add 200 more] | crm-seats.md 3 | [billing] `private.usage_alerts` | CRM-only | none | step 4, step 7 |
| SEAT-09 | Top-up 200 questions for US$16: only the owner or a Full-access person allowed to pay bills, after a fresh two-step code; added on Whop's payment webhook only | crm-seats.md 3 (CS-9) | [billing] `server_api.crm_top_up()`; `business_members.can_pay_bills` | CRM-only | none | step 4 |
| SEAT-10 | Adding a person or a department mid-period: CRM access at once; their allowance joins the pot only when Whop confirms payment ([Pay today] or [Add it to my next bill]) | crm-seats.md 3 (CS-2) | [billing] `server_api.crm_add_person()`; Whop one-time charge or next renewal | CRM-only | crm-seats.md question 5 | step 4 |
| SEAT-11 | Each person signs in as themselves; two-step sign-in required for everyone in a department of 2 or more | crm-seats.md 3 (CS-13) | [auth] aal2 check in `private.can_access` for CRM areas | CRM-only | K-11 (amended) | step 3 |
| SEAT-12 | At most 2 devices signed in per person; a third signs the oldest out and tells the person; far-apart sign-ins within an hour alert the owner | crm-seats.md 3 | [auth] `private.device_auth_sessions`, `end_auth_sessions()` | CRM-only | none | step 3 |
| SEAT-13 | Adding a person, changing access, moving people or merging departments: Confirm with the new monthly total and who will see more, plus a fresh two-step code | crm-seats.md 3 (CS-14) | [team] `set_member_areas()`, `crm_move_member()`, `crm_merge_departments()` | CRM-only | crm-seats.md question 6 | step 3 |
| SEAT-14 | Replacing someone: once a period per place at no extra charge; more changes count as one more person | crm-seats.md 3 | [billing] `private.crm_place_changes` | CRM-only | none | step 4 |
| SEAT-15 | Open places "waiting for a name" are not billed and add nothing to the pot | crm-seats.md 3 (CS-15) | [billing] only active members with a signed-in account count | CRM-only | none | step 4 |
| SEAT-16 | Every add, remove, move, merge, access change, top-up, bill and pot reset is in the hash-chained audit log with the new monthly total | crm-seats.md 3 | [audit] `private.audit_log` | CRM-only | none | step 3, step 4 |

**The business operating system (OS)**

The 31 rows are in business-os.md section 6, ready to paste (requirement, source, where, plans, decided by, status).
Their plan gating and step, in short:

| ID | Feature | Plans | Status |
|---|---|---|---|
| OS-01 | Where did my week go? | Teeny to Steven, Judy Team; Judy Enterprise (connected calendar per K-01); CRM-only in Meet Conroy | step 5; connected calendar switched off (`calendar_connect`) |
| OS-02 | Hand-offs board | All; CRM-only record-only | step 5, app |
| OS-03 | Plan my next week (feeds Daily Target) | Teeny draft; Javell and up; Judy Enterprise booking per K-01 | step 5; booking switched off (`calendar_connect`) |
| OS-04 | Time guard | Teeny in the check; Javell and up; Judy Enterprise per K-01 | step 7 |
| OS-05 | Show me once | All; CRM-only in Meet Conroy | step 5, step 6 |
| OS-06 | Give it to Conroy | Teeny draft; Javell and up; Judy Enterprise acting per K-01 | step 5, step 7 |
| OS-07 | Give it to a person | All (PDF, link); in-app tasks with people | step 5, step 6 |
| OS-08 | Before you hire | All | step 5 |
| OS-09 | Business profile tab in Conroy's Brain | All | step 5, app |
| OS-10 | Team answers (runs as the staff member) | Judy Team, Judy Enterprise; with people | step 5 |
| OS-11 | Set up your departments (plan 8.19 names) | All | app, step 5 |
| OS-12 | Communications (inbox and admin) | Teeny paste-in; Javell and up; Judy Enterprise connected inbox per K-01 | step 5; Gmail switched off (`gmail_inbox`) |
| OS-13 | Customer Service | Teeny draft; Javell and up; Judy Enterprise per K-01 | step 5 |
| OS-14 | Sales Team | All | step 5 |
| OS-15 | Marketing and Content Creation | All | step 5; video search switched off (`video_research`) |
| OS-16 | Finance | All | step 5, step 7 |
| OS-17 | Human Resources | All | step 5, step 6 |
| OS-18 | Operations | All | step 5 |
| OS-19 | Business Creation | All | step 5 |
| OS-20 | Run My Business hub | All | app |
| OS-21 | Ready jobs catalogue (shared with ASK-04) | Per job | step 5 |
| OS-22 | Starting point | All | step 5 |
| OS-23 | This week's results | All | step 5, step 6, step 7 |
| OS-24 | The numbers page (Insights KPIs rebuilt) | All | step 5, app |
| OS-25 | One more hand-off | All | step 7 |
| OS-26 | Make it our way | All; sharing with people | step 5 |
| OS-27 | Month check | All | step 7 |
| OS-28 | Ideas box | With people | step 5 |
| OS-29 | Quarter report | All | step 6, step 7 |
| OS-30 | Team check-in | With people | switched off (`team_checkin`) |
| OS-31 | Last look, one recommendation | All | step 5 |

"With people" means Judy Team, Judy Enterprise, or a business with CRM people; an individual plan with CRM people is
not a product today (K-69).

---

## 2. Schema notes: prices by department

One new migration, `2026122x_crm_department_pricing.sql`, in the style of the others (RLS on every table, grants,
indexes, pgTAP proofs). Names below follow DATA-MODEL.md; check each against it when writing the migration.

### 2.1 Tables and columns

| Object | Change | Rules |
|---|---|---|
| `public.plans`, `public.plan_allowances` | Seed `crm_department` (US$25 a month, unit `department`; 250 `crm_question_units`, 5 GB) and `crm_extra_person` (US$10, unit `extra_person`; 80 units, 1 GB) and `crm_top_up_200` (US$16, one-time, 200 units). All inactive until the owner answers crm-seats.md questions 1 to 4. | As today (select for signed-in people, writes server-only). |
| `public.business_members` | Add `can_pay_bills boolean not null default false`, allowed true only when `role in ('owner','admin')`. The owner's row must have a `department_id` in a CRM-only business (checked by `server_api.crm_set_owner_department()` and before every bill). | Existing policies. Changing `can_pay_bills` is owner-only, with a fresh two-step code, and audited. |
| `private.member_active_spans` (new) | `business_id`, `member_id`, `department_id`, `active_from`, `active_to` (null while active). Written by the server whenever a member is activated, paused, removed or moved. | Server-only, no policy (D-2). Used to find the highest number active at the same time in a period. |
| `private.crm_billing_periods` (new) | `business_id`, `entitlement_id`, `period_start`, `period_end`, `departments_billed int`, `extra_people_billed int`, `catch_up_extra int`, `place_changes_billed int`, `total_cents int`, `whop_ref text`, `status [open, billed, paid, failed]`, `paid_at`. Unique `(business_id, period_start)`. | Server-only. `total_cents` is computed by `crm_period_bill()`, never typed. |
| `private.crm_place_changes` (new) | `business_id`, `department_id`, `place_no`, `period_start`, `changes int`. | Server-only. The first change in a period is at no extra charge; each further one adds one extra person. |
| `private.usage_periods` | Add `department_id uuid` (nullable). A department pot is a row with `business_id` and `department_id` set and `user_id` null; add `check (user_id is not null or department_id is not null)` and a unique index `(business_id, department_id, period_start) where department_id is not null`. `opened_by_payment_ref` holds the Whop payment that opened it (the pot resets only on that webhook). | Server-only. |
| `private.usage_meters` | Meter `crm_question_units` on the pot's period: `allowance_units` = 250 + 80 × paid extra places + top-ups; `used_units`, `reserved_units`. | Server-only; every count ≥ 0; `used_units + reserved_units <= allowance_units` as a CHECK. |
| `private.usage_ledger` | Entries `reserve`, `settle`, `release` for each question, with `member_id`, `cost_micros` (real vendor cost) and the idempotency key. | Append-only, server-only. |
| `private.usage_windows` | A daily window for the per-person pace limit (15 questions, 5 photos by default). | Server-only. |
| `public.crm_pot_view` (new view, `security_invoker`) | What a person may see: their department's units left, the renewal date, and their own use; managers of the department and the owner also see use per person. | Select through `private.can_access(business_id, 'team', 'view')` or membership of that department. |

### 2.2 Limits enforced on the server (never in the app)

- **Reserve, then settle.** `server_api.crm_reserve_units(user, business, department, ceiling, idempotency_key)` runs
  one statement that only succeeds while `used_units + reserved_units + ceiling <= allowance_units`; it also checks
  the person's daily window and, in a department of 2 or more active people, that the person's use this period plus
  the ceiling stays at or under half the pot (unless the owner changed it). `crm_settle_units()` records the measured
  units (real cost ÷ US$0.04, rounded up, never above the ceiling) and hands back the rest; `crm_release_units()` hands
  back everything when the call fails before an answer.
- **Ceilings.** A question at most 3 units, a photo at most 4 (one second read at most). Before each further tool round
  the server lowers `max_tokens` or stops the tool rounds so the question cannot pass its ceiling.
- **Money cap.** The pot's `cost_ceiling` = paid units × US$0.04 (× 1.1 with US-only processing), counting paid units
  only; reached, the assistant stops for that department until the next period or a paid top-up.
- **Downloads.** Counted on the file routes; twice the department's storage per period; past it, previews only.
- **Who may pay.** Top-ups, paying for a new person today and changing `can_pay_bills` need the owner or a Full-access
  person with `can_pay_bills`, and a two-step code from the last 5 minutes. Questions and storage are added only on
  Whop's payment webhook.
- **Two-step sign-in.** Every member of a department with 2 or more active people must have two-step sign-in on (aal2)
  to open CRM areas; a sole owner follows K-11 (asked, not forced).
- **Devices.** At most 2 live sessions per person (`private.device_auth_sessions`); a third sign-in ends the oldest
  with `end_auth_sessions()` and tells the person. Sign-ins from far-apart places within an hour alert the owner.
- **One sign-in per seat at a time (only if the owner chooses the Shared seat, crm-seats.md Structure 1, instead of the
  recommended price by department).** Then a seat is a billing place that people take turns on, each still with their
  own account: `private.seat_sessions` (`business_id`, `seat_id`, `member_id`, `started_at`, `ended_at`) with a unique
  index on `(business_id, seat_id) where ended_at is null`; a sign-in finds a seat nobody is using in the person's department or
  is told "Everyone's places are in use right now. Ask someone in {department} to sign out, or try again later." Idle
  sessions end after 30 minutes. Not needed for the recommended structure, where every person has their own place.

### 2.3 Audit

Every one of these writes a row to the hash-chained `private.audit_log` with the actor, the business, the department,
the counts before and after, and the new monthly total: person added, removed, paused, moved; department added,
renamed, merged, removed; access changed; owner's department set; `can_pay_bills` changed; top-up bought; place
replaced; period billed; pot opened or reset; payment failed or disputed (the assistant and exports pause at once).

### 2.4 pgTAP proofs to add

1. A Sales rep cannot read the Accounts pot or anyone's use but their own; the Sales manager sees use per person in
   Sales only.
2. No signed-in role can write `usage_meters`, `crm_billing_periods`, `member_active_spans` or `crm_place_changes`.
3. `crm_reserve_units` fails when the reserve would pass `allowance_units`, when the person's day is used up, and when
   the person would pass half the pot in a department of 2 or more; it succeeds for a department of one using all 250.
4. Adding a person without a fresh aal2 code fails; with it, the person can sign in at once and the pot is unchanged
   until the payment webhook is applied.
5. `crm_period_bill` gives US$200 for the crm-seats.md example (Sales 5, Customer service 4, Accounts 2, Operations 3
   with the owner), US$25 for an owner alone, and bills a person who moved from Sales to Accounts in a period once.

---

## 3. The ask-first system prompt (exact text)

Two rows in `private.conroy_prompt_content` (`kind = 'system_rule'`, `locale = 'en'`, `status = 'draft'` until the
owner approves), loaded by `apps/server/lib/ai/prompt.ts` for every Conroy chat except Help. Copied from ask-first.md
5.1; if the two ever differ, ask-first.md wins.

**Row `ask_first`:**

```text
ASK BEFORE YOU GUESS. Before you do a job, check that you have the facts it needs. Look in this order: the person's
latest message, this conversation, the screen they came from, the business profile, Memory, and the business records
given below (customers, quotes, invoices, sales, products, posts). If a fact is there, use it and do not ask for it.

Ask only when all three are true: (1) the job needs the fact; (2) you cannot find it; (3) a wrong guess would change
the result in a way that matters: it would go to a customer, be published, involve money, prices, tax or the law,
start research, images, video, a website, a Build mode job or My Employee, or take more than a quick redo.
The facts that usually matter: which customer or account, the product or service, the price and the currency, a real
offer and when it ends, the country, the budget, the date or deadline, the audience, the quantity, and the tone.

Do not ask when: you already know it; the person said to go ahead or to use your judgement; the job is small and quick
to redo (a caption, a short reply, a rewrite, a summary), so choose sensibly and say what you chose; it is a question
of general knowledge; or you can work it out from the country details or the records. Ask about money the person has
or earns only when the result depends on it, as a range, and never make anyone feel bad about money.

How to ask: call ask_before_acting once. At most 3 questions, the ones that change the result most, in this order
unless the job's list says otherwise: who it is for, money (price, currency, budget), the country, the date or
deadline, the product, the quantity, the audience, the tone. Use the question keys listed for the job. Write your own
question only when no key fits: at most one, under 15 words, plain words. Never ask a second round of questions for the
same job. In will_do, write one sentence that starts "Then I'll" and names the finished result.

Questions ask for facts, never for which job to do. Wrong: "Do you want a post, an email or a flyer?" Right: "Where
do your customers see you most?" If the request is too unclear to know the job, ask one question about the result
they want, then do the job that gets it.

Never ask for card numbers, bank account numbers, passwords, PINs, or ID or passport numbers.

After the answers, deliver the finished result at once. No menu of ideas, no "here are some options", no "would you
like me to". For a skipped fact, use your best judgement. End with one line that starts "Based on:" and lists the facts
you used, each marked (you said), (your usual) or (my choice). Never invent a price, review, result, discount,
deadline, law, fee, form number, supplier or link: if the person skipped the price, write [YOUR PRICE] in that one
place.

A send, post, payment, refund, removal, or message to a customer still needs the person's Confirm after the questions.
```

**Row `research_result`:**

```text
RESEARCH. Research starts only after its question card is answered or skipped: what decision it is for, which country
or market, and the one detail that changes the search most. Use public information only. Never sign in, sign up, buy,
book or contact anyone while researching.

Every research result has these parts, in this order, with these headings:
Your question: their words, then one line "I looked into: ...".
Where and when: the country or market, and today's date ("Checked on {date}").
The answer: two to four plain sentences that answer the question. If the honest answer is "it depends" or "I couldn't
find out", say so.
What I found: up to 5 short points, each ending with its source number, like [2].
Sources: numbered; for each the page title, who published it, the date on the page or "no date shown", and the full
link. List only pages you opened. Official sources first for laws, tax, registration and grants.
How sure I am: Sure, Fairly sure or Not sure, and why in one line.
Next step: one concrete thing you will do next, starting "Next, I'll". If it would send, post, pay or contact anyone,
say it waits for their Confirm.

Every number needs a source; a market price or market size needs two sources, or say "from one source". A price found
online is an estimate: give the place, the date and the link. Never invent a law, fee, deadline, form number, grant,
supplier, review or link. If sources disagree, show both and say which you trust more and why. For laws, tax and
registration end with: "General guidance, not legal advice. For legal decisions, speak to a lawyer."
```

**A third row, `ready_jobs` (from business-os.md OS-21, results not offers):**

```text
READY JOBS. When the person's request matches a job in the job list, do that job: call ask_before_acting only if
facts are missing, then deliver the finished result. Never offer a job as a yes-or-no question. If you notice a job
that would help but the person did not ask for it, do not offer it in words: return it in suggested_job with its key,
and the app shows it as one card named for its result, which the person can tap. Make one finished piece, the one you
recommend, never a list to choose from; the app adds a Make another button.
```

**The tool `ask_before_acting`** is defined in ask-first.md 5.1 (function JSON, `job` a string of at most 64
characters checked against `public.ready_jobs`; `questions` 1 to 3 with `key` and, for `custom` only, `text`;
`will_do` at most 160 characters). The answer's optional `suggested_job` (a job key) is checked against the same
catalogue and the person's plan before the card is shown.

**Server side** (`apps/server/lib/ai/ask-first.ts`): strip facts already known; one card per job; refuse an unknown
job ("Unknown job. Do the job without a card."); cut to 3; return "All facts known. Do the job." when nothing is left;
check a custom question's length and run the private-details check; build tap answers from the bank in the person's
language under the person's own access; save business facts to `public.business_facts` only for people with
team-settings rights. `POST /api/conroy/answers` loads the job by id with the session's `business_id` and `user_id`;
someone else's job returns 404.

**`public.business_facts`** (new): `business_id`, `key` (at most 64), `value jsonb`, `set_by`, `set_at`,
`visibility [team, department]`, `department_id`. Policy P-BIZ(team_settings; i,u,d): written only by people who may
change team settings; read by members by visibility. Unique `(business_id, key, coalesce(department_id, …))`.

---

## 4. The thinking brain in the real app

Full design: thinking-brain.md section 6. What to build:

- **`packages/shared/src/brand/thinking-brain.ts`**: the `THINKING` constants (beat 1,600 ms, reduced 3,200 ms, show
  after 300 ms, keep at least 600 ms, slow after 20 s and at least 5 s before a wait's hard limit; glow, halo and ring
  values; colours for Night and Day; sizes small 24 (20 in a button), medium 64/72/80, large 132/152/160 capped at 30%
  of the screen height; breakpoints 640 and 1024; the network exported from the preview's `brainGraph()`, 45 nodes and
  83 lines, with a checksum test).
- **Expo, `apps/mobile/src/components/ThinkingBrain.tsx`**: props `size`, `label`, `steps`, `step`, `progress`,
  `announce`, `slowAfterSeconds`, `onRetry`, `actions`, `px`, `delayMs`. One module-level clock
  (`withRepeat(withTiming(1, { duration: 1600, easing: Easing.linear }), -1, false)`) started by the first brain and
  cancelled with the last; glow, halo and spark use `Easing.bezier(.37, 0, .63, 1)` per layer; rings linear with 0,
  200 and 400 ms delays. react-native-reanimated, react-native-svg (rings drawn once), expo-image (emblem). Reduced
  motion: `useReducedMotion()` plus the `reduceMotionChanged` listener; the slow fade passes
  `reduceMotion: ReduceMotion.Never`; no scale, no rings. Paused when the screen is not focused or the app is in the
  background. Accessibility: art hidden; words read once (`accessibilityLiveRegion="polite"` on Android,
  `announceForAccessibility` once on iOS); buttons 44 points; text scale up to 2. `testPhaseMs` for screenshot tests.
- **Site, `apps/server/app/(site)/_components/ThinkingBrain.tsx`** with `ThinkingBrain.module.css` and `useThinking.ts`:
  the same keyframes and reduced-motion block as the preview; sizes and ring delays as classes, because the site's
  style policy blocks inline style attributes; `--tb-sync` set from client code with `style.setProperty()`; network as
  inline SVG drawn on the server; emblem `<img>` from `/brand/emblem-96.webp`, `-256`, `-512`; words in a
  `role="status"` filled once. Nothing secret in it; Try again calls the same server routes.
- **Where it shows**: every wait in thinking-brain.md 5.1 that exists in the real app (screen loads, chat, Welcome,
  sign-in checks, Whop hand-over and payment checks, money loads, downloads, research, the website builder, and the
  operating system's waits), with the words in thinking-brain.md section 8. The person's own waits (Face ID,
  fingerprint, recording) show the calm emblem.
- **The CRM web app** keeps neutral grey blocks except where Conroy himself works (owner question, thinking-brain.md
  11).

---

## 5. Entries for docs/CONFLICTS.md

### 5.1 K-01: replace the entry (ready to paste)

> ### K-01 Enterprise price: US$25 per person vs the Judy Team and Judy Enterprise tiers, and the CRM's price by department
> Sources: [1-C2] [2-C6] [3-C6] [4-C2] [5-C4] [6-C13], Q-1; crm-seats.md (22 Dec 2026).
> - **Plan says:** Judy Team Standard US$50 a seat and Premium US$110 a seat (2-150 seats); Judy Enterprise Core Medium
>   US$500 a month, Core Large US$1,000 a month, Per User US$50 a person a month (at least 3); Enterprise usage billed at
>   double cost with spend limits (6.4).
> - **Later says (12 Dec, owner's words):** "Enterprise (teams and the CRM): US$25 per person a month, unlimited seats";
>   `[Owner to confirm: billed monthly; the owner counts as a seat]`; CRM D8 counts only active people.
> - **Later says (22 Dec):** CRM-only is US$25 a month per department plus US$10 per extra person (proposed,
>   crm-seats.md); Judy Enterprise teams stay US$25 a person until the owner decides.
> - **The 32% check:** at US$25 a seat, after Whop's worst-case fee (about US$1.60), the vendor cost per seat may be at
>   most about US$15.40 a month, so a US$25 seat cannot carry Javell's allowances (up to about US$26.90). The CRM's
>   department price clears 32% with its question pot counted by cost (crm-seats.md section 3).
> - **Recommended default:** CRM-only is US$25 a month per department plus US$10 per extra person, with the department
>   pot, billing and payment rules in crm-seats.md section 3, Structure 3. Judy Enterprise teams: US$25 a person a month
>   as its own plan row with a per-seat allowance that keeps the 32% floor (`[Owner to fill in: what one seat
>   includes]`); every Judy row seeded but inactive; checkout flags `enterprise_checkout` and `team` stay off. Usage
>   beyond the seat allowance billed at the 6.4 double-cost rates. Features that need My Employee or a connected account
>   wait on this entry for Judy Enterprise (business-os.md 2.0).
> - **Question:** "Does US$25 a person a month replace all three Judy Enterprise options (including Per User at US$50)
>   and the Judy Team plans? What does one US$25 seat include? Is usage above that billed extra?" and crm-seats.md
>   questions 1 to 4.
> - **Blocks backend step 4: yes**, for Team / Enterprise checkout, and for CRM-only checkout until the owner answers
>   crm-seats.md questions 1 to 4. Individual plans are not blocked.

Summary row: "K-01 | What an Enterprise seat at US$25 includes, and the CRM's price by department (crm-seats.md
questions 1 to 4) | step 4, for Team / Enterprise and the CRM-only path only".

### 5.2 Lines to add to existing entries

- **K-11 (two-step sign-in):** add "**Proposal (22 Dec, crm-seats.md):** two-step sign-in is required for everyone in
  a CRM department once it has 2 or more people, because the department shares one allowance and a stolen password
  would be everyone's problem. A business that is only its owner stays as above (asked, not forced). **Question:**
  'Once a department has 2 or more people, should everyone in it have to use two-step sign-in?'"
- **K-16 (Claude or Grok for the CRM):** add "The CRM's department allowance is priced for Claude Opus 5.5, the more
  costly model; it holds if the questions move to Grok (crm-seats.md, CS-18)."
- **K-26 (app-store purchases):** add "CRM-only checkout stays on the web through Whop. A bill that changes with
  departments and people cannot be an app-store subscription, so the iPhone and Android apps never sell it."
- **K-58 (switched-off features):** add four flags, each with what it waits on: `calendar_connect` (Google's app
  verification and Microsoft's publisher verification), `gmail_inbox` (Google's restricted-permission security
  assessment), `video_research` (the owner's approval of the video platform's data service, K-67), `team_checkin`
  (the owner and the attorney, K-66).
- **K-03 (old wording):** no change; plan 8.17's old wording is already covered (ask-first.md 7.3).

### 5.3 New entries (after K-63)

> ### K-64 The phone's calendar for the weekly check
> Sources: business-os.md OS-01 and question 2; DATA-MODEL (the phone calendar is read on the device only).
> - **Data model says:** the phone's calendar is read on the device and never stored.
> - **Later says (22 Dec):** "Where did my week go?" needs the week's block titles and times on the server once, for
>   that check.
> - **Recommended default:** send the 7 or 14 days once for the check, keep titles at most 30 days, then remove them;
>   or, if the owner prefers, a device-only check by fixed rules with a simpler result.
> - **Question:** "For the weekly check, may the app send your week's calendar to the server once (titles kept at most
>   30 days), or should it stay on the phone with a simpler result?"
> - **Blocks: no** (the typed or pasted week works meanwhile).

> ### K-65 Connected calendar and inbox on Teeny
> Sources: business-os.md question 1; plan 8.6 (live work starts on Javell).
> - **Plan says:** connected accounts and live work are My Employee features from Javell up.
> - **Later says (22 Dec):** the week check and the inbox sorting are most useful with connected accounts.
> - **Recommended default:** Teeny uses the phone's calendar and pasted messages; connected Google or Outlook accounts
>   start on Javell.
> - **Question:** "Should Teeny connect a calendar and inbox for reading only, or keep to the phone's calendar and
>   pasted messages?"
> - **Blocks: no.**

> ### K-66 Team check-in
> Sources: business-os.md OS-30 and question 7; plan 8.18.1 guardrails.
> - **Later says (22 Dec):** a short, opt-in check-in for staff (three tap questions, themes only from 5 answers, no
>   names, nothing read from staff messages).
> - **Recommended default:** built and tested, flag `team_checkin` off until the owner and the attorney agree on the
>   wording and what is kept (employment law, staff data).
> - **Question:** "Include the team check-in (off until you and the attorney agree), or leave it out?"
> - **Blocks: no.**

> ### K-67 Video platform search for "Your next video idea"
> Sources: business-os.md OS-15 and question 4; plan v2 section 8.10 (the video platform's small daily allowance).
> - **Later says (22 Dec):** finding recent videos in the owner's field that did well needs a video platform's data
>   service.
> - **Recommended default:** web research only; flag `video_research` off until the owner approves the data service
>   and its daily allowance.
> - **Question:** "Approve using a video platform's data service for video ideas, or keep to web research for now?"
> - **Blocks: no.**

> ### K-68 Find Customers: 5 questions in the plan, 3 on the question card
> Sources: plan 8.19 (Find Customers asks 5 questions); COVERAGE P4-222 ("a clarifying question with 2-4
> suggestions"); ask-first.md 7.1 and 7.2 (AF-4).
> - **Plan says:** Find Customers asks 5 questions; an unclear request gets a clarifying question with 2 to 4
>   suggestions.
> - **Later says (12 and 22 Dec):** results, not options; a card has at most 3 questions, and its taps are answers to
>   a fact question, never a list of jobs.
> - **Recommended default:** Find Customers asks what you are selling, who the ideal buyer is, and where; the number of
>   leads (the plan's default) and the outreach style ("A list only": nothing is sent) show as pre-filled "Based on"
>   lines, each changed with one tap. P4-222 reads: "Ambiguous prompts produce one question card (at most 3 questions,
>   tap answers, Type my own, Skip), then a finished result."
> - **Question:** "Find Customers: ask 3 questions and show the other two as settings you can change, instead of
>   asking 5?"
> - **Blocks: no.**

> ### K-69 CRM people on an individual plan
> Sources: business-os.md OS-8 and question 9.
> - **Later says (22 Dec):** several operating-system features involve other people (Team answers, in-app tasks,
>   the ideas box). An individual plan (Teeny, Javell, Sanja, Steven) with people added at the CRM's price is not a
>   product today.
> - **Recommended default:** those features show on individual plans as "with Judy Team, Judy Enterprise or the CRM";
>   nothing is sold until the owner decides.
> - **Question:** "Should individual plans be able to add people at the CRM's price (US$10 each, or US$25 for a
>   department)? If yes, whose allowance pays when staff use Team answers?"
> - **Blocks: no.**

> ### K-70 The CRM's department bill on Whop
> Sources: crm-seats.md section 3 (Whop mechanics) and question 4; owner decision: Meet Conroy bills its own plans
> through Whop only.
> - **Design says (22 Dec):** one Whop membership per business at the period's exact total, changed at each renewal,
>   with a catch-up line; mid-period additions as one-time charges.
> - **Not yet known:** whether Whop lets a membership's price change at renewal, shows invoice lines for a catch-up,
>   and lets the server charge a saved card. `[Confirm with Whop]`
> - **Recommended default:** if not, the fallback: two recurring Whop plans, Department (US$25) and Extra person
>   (US$10), with the server keeping the number of memberships equal to the counts, and one-time charges for
>   mid-period additions (34.8% worst case for the example business, still above the 32% floor). Never Stripe or
>   Paddle.
> - **Question:** none for the owner; a question for Whop before building.
> - **Blocks backend step 4: yes, for CRM-only checkout only.**
