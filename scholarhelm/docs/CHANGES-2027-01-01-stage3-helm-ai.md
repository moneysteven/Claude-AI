# Stage 3: Helm AI (Friday 1 January 2027)

This note covers the owner's all-in-one prompt, Stage 3 of 4 ("Helm AI"), Parts 1 to 9 and the verify step. It is done in the real app (`scholarhelm/app`, the `helm` Edge Function and the database) and in the preview. The preview is layer V51: `scripts/demo-v51-patches.py` with `scripts/demo-parts/v51.js` and `v51.css`, registered after V50 in `scripts/build-polished-demo.py`.

Not built here, on purpose: Stage 4 (the avatar and immersive mode) and the Stage 5 super agent. The tool registry, the confirm card, the trace log and the eval harness are shaped so Stage 5 can add to them (see "Ready for Stage 5" below).

The hard rules still apply:
- Helm AI is demo data only. It stays hidden for under-13 students, and it stays OFF for real (not demo) schools until the owner records the attorney's approval (`private.helm_launch`, see `docs/HELM-SETUP.md` section 5).
- Demo mode needs no API key. Every answer, test and eval here works without one, for free.
- No key is in the app, the code, the logs or this note. The provider and model names are settings read from Supabase secrets.
- Helm AI reads and writes only with the signed-in person's own session, through the row rules. It never uses the service key.

## What was added, part by part

| Part | What was built | Where |
|---|---|---|
| 1 Identity | "@Helm" is now **Helm AI**. The header reads "Helm AI · [School name]" with "Assistant" under it (or "Agent" while it is doing something for you). Typing "@Helm" in a notes or message box still calls it. The instructions for the AI service live only on the server: role, school, the person's children or classes, today's date and whether today is a school day or a holiday. | Function `helm/identity.ts`, `handler.ts`. App `helm/HelmSheet.tsx`, `HelmLauncher.tsx`, strings. Preview V51 |
| 2 Knowledge | **School knowledge**: the admin adds the handbook, term calendar, fee list, uniform and booklist, bus rules, exams and policies (paste or a text file). Each is cut into chunks by page and heading. Answers from them carry a source chip such as "From: Student Handbook (DEMO) p.5", which opens that page. When the answer is not there: "I don't have that yet - ask the school office." with a ready draft to the office that is not sent. Demo documents are marked (DEMO). | DB `20270101000700_s3_helm_knowledge.sql` (`helm_docs`, `helm_chunks`, `helm_search`, `helm_doc_save`, `helm_doc_remove`, `helm_docs_list`). Function `helm/knowledge.ts`. App `/school-knowledge`, `/school-info?doc=` page view. Preview V51 |
| 3 Actions | A tool registry (`helm/tools.ts`). Every write goes through a **glass confirm card** ("Check before you confirm", nothing saved until you tap the button), then a **receipt** with the time, for example "Absence note sent to Democampbell (form teacher) · 9:41 am". Cancel saves nothing. Tools: absence note, permission slip, reminder, meeting booking, bus alerts, fee balance, register, merit, class announcement, school notice, follow-up list, lesson plan, pathway watchlist, principal's report and revision plan (Part 8 adds morning brief, remember, memory list and the two explain tools). Each re-checks ownership on the server. Messages are drafts that open in the message box; nothing is sent by Helm AI. | DB `20270101000800_s3_helm_actions.sql` (`helm_actions`, `helm_action_propose`, `helm_action_confirm`, `helm_action_cancel`, `helm_reminders`). Function `helm/tools.ts`, `handler.ts`. App `HelmSheet.tsx`. Preview V51 |
| 4 Access | Locked cards: "Not your child" for a parent, "Not your class" for a teacher, "Not your school". Ids passed by the app are checked again on the server and never trusted. A parent can switch Helm AI off for each child in Settings > Helm AI. | DB `20270101000900_s3_helm_access.sql` (`helm_child_settings`, `helm_child_set`, checks in `helm_begin`). Function `tools.ts` (`childFor`, locks). App `helm/HelmMySettings.tsx`. Preview V51 |
| 5 Guardrails | Instructions hidden in a question or a document are refused ("I can't do that. I only help with your own school information ..."). Words about self-harm, abuse or danger show the school's safeguarding steps and contacts and alert the safeguarding lead (or every admin). Graded work (essays, SBA, assignments) is never written; Tutor mode explains instead. An AI answer that fails the safety check is replaced by the built-in answer. | DB `20270101001000_s3_helm_guard.sql` (`helm_alerts`, `helm_safeguarding_alert`, `helm_alert_handle`, `helm_set_safeguarding_lead`). Function `helm/guard.ts`. Preview V51 |
| 6 Cost | A **model router**: simple questions go to the small model, tutoring and long drafts to the big one, with short replies. **Saved answers** for similar questions about the school's documents only (never anyone's records), signed with a server secret, cleared when the documents change. A **monthly spend cap** per school in J$, with alerts at 80% and 100%; at 100% Helm AI uses saved answers and the small model only. | DB `20270101001100_s3_helm_cost.sql` (`helm_cache`, `helm_cache_get`, `helm_cache_put`, `helm_budget`, `helm_save_budget`, `helm_traces`, `helm_trace_write`). Function `helm/router.ts`, `provider.ts`. App `/helm-ai`. Preview V51 |
| 7 Observability | A **trace** for every question (route, model size, tokens, cost, time; names and ids masked). **Thumbs up and down** with an optional reason. The admin's **Helm AI screen** (`/helm-ai`): questions today and this month, cost against the cap, top questions, answers marked not helpful to review, safeguarding alerts. An **eval suite** of 56 cases runs in GitHub checks with no key. | DB `20270101001200_s3_helm_observe.sql` (`helm_rate`, `helm_trace_review`, `helm_admin_overview`). App `helm/HelmAdmin.tsx`. Tests `supabase/functions/tests/helm-evals.test.ts`. Workflow job `functions`. Preview V51 |
| 8 Extras | **Morning brief** (opt-in, with a time; never in quiet hours). **Voice**: hold to talk and read aloud, where the phone supports it. **Explain simply**: "What does Watch mean?", "Why is Maths on Watch?". **Smart reminders** offered after a booked meeting or a fee balance. **What Helm AI remembers** in Settings, with Delete and Delete all. **Suggested questions** for the screen you are on (Progress: "Why is Maths on Watch?", "Make a study plan"). Questions asked offline say "Waiting for signal" and are sent when the signal is back. | DB `20270101001300_s3_helm_extras.sql` (`helm_prefs`, `helm_prefs_set`, `helm_memory`, `helm_memory_add`, `helm_memory_forget`, `private.helm_send_briefs` on a 10-minute schedule). Function `tools.ts`. App `HelmSheet.tsx`, `HelmMySettings.tsx`, `helm.ts`. Preview V51 |
| 9 Demo and launch gate | Every Stage 3 entry point is refused for a real school before the attorney approval, and for under-13 students (or a student with no date of birth). Demo mode answers from the demo data without a key. | pgTAP 52. `docs/HELM-SETUP.md` (Stage 3 settings) |
| Verify fixes | The full database run found two things, both fixed in a new migration: five new row rules asked "is this person admin / a parent" for every row (now worked out once per query), and three foreign keys had only partial indexes. | DB `20270101001400_s3_helm_fast_rules.sql` |

## Decisions (398 to 409 in OWNER-DECISIONS.md)

- Helm AI's button stays in the top bar on the main tabs only, as before, so it never covers content. A student's Grades screen is not a main tab, so a student asks "Why is Maths on Watch?" from the sheet, not from a Grades screen chip. A parent's Progress tab shows the chips.
- The search uses pgvector (it works locally) with a free, local "hashed words" embedding, mixed with Postgres full-text ranking. It needs no provider and no key. It finds documents that share words with the question; it does not understand meaning like a provider's embedding model. A provider embedding can replace `private.helm_embed` later behind the same `helm_search`, with no change to the app.
- Saved answers are only for answers built from the school's documents. A question with a name or an id in it, or any answer about a person's own records, is never saved. Each saved answer is signed with `HELM_CACHE_KEY`; with no key set there are no saved answers (everything else still works).
- Traces are written as the signed-in person, not with a service key. The trace table has no user column. Names, emails, ids and numbers are masked, and any two capitalised words that are not at the start of a sentence are masked too. This over-masks some phrases (for example "Sports Day" shows as "[name]"); privacy comes first.
- A person can write only a trace for their own question from the last 10 minutes, once. The cost they report is clamped. Someone who edits the app could still report a made-up cost within the daily question limit; the provider's own monthly limit is the real ceiling.
- The morning brief schedule reads no records. It sends a nudge ("Your morning brief is ready"); the brief itself is made when it is opened, with the person's own sign-in. The brief shows today's register mark where there is one. There is no sign-in time (for example "arrived 7:48") because the app does not record arrival times.
- Replies are kept short with a token limit. True word-by-word streaming is not built.
- Voice uses the phone's own speech recognition and speech; the buttons show only where the phone supports them. No audio is sent to ScholarHelm.
- "What Helm AI remembers" is added only through a confirm card ("Remember this"), holds at most 50 short notes per person, and is shown to the AI service only for that person.
- Safeguarding alerts go to the safeguarding lead if the admin sets one, otherwise to every admin of the school. The helpline line reads "[Owner to fill in: confirm numbers with the school]"; 119 (police) is shown because it is already in the app.
- The rename from "@Helm" to "Helm AI" was a replaced design, so the tests that checked the old name were updated (list below). No other existing test was changed.
- The Deno test for "the function only reads" now also allows `helm_trace_write`, because the trace is Helm AI's own log of the question, like `helm_begin` and `helm_finish`.

## Ready for Stage 5

- Tools: each tool in `helm/tools.ts` has a name, a description, its inputs, the roles that may use it, a risk level, `match`, `prepare` and (for writes) `execute`. New tools are added to `TOOLS`; the confirm card and receipt work for any tool with risk other than "read".
- The confirm card flow is stored in `helm_actions` (proposed, confirmed, cancelled, with the payload), so a later agent can plan several steps and still confirm each write.
- The trace log (`helm_traces`) records route, model size, tokens, cost and time per question, ready for per-step traces.
- The eval harness (`helm-evals.test.ts`) is a table of cases; new cases are one line each.

## Test results

Run on Friday 1 January 2027 on the local database, with the demo loaded (except where a script resets it). All without an API key.

| Check | Result |
|---|---|
| TypeScript (`tsc -b`) | Clean |
| Unit tests (`vitest`) | 420 passed, 0 failed |
| Strings (`checks:strings --strict`) and tokens (`checks:tokens`) | 0 and 0 |
| Build (`npm run build`) | Passed |
| Edge Function tests and evals (`scripts/test-functions.sh`, no key) | 175 passed, 0 failed (of which 56 are the Helm AI evals); `deno check helm/index.ts` clean |
| Database (`scripts/test-db.sh`, full reset) | pgTAP 2,643 passed, 0 failed (new: 45 to 52, 197 checks); schema checks 26 passed, 0 failed |
| API (`scripts/test-api.sh`, demo loaded) | 380 passed, 0 failed (of which Stage 3: 29) |
| `e2e/s3-helm-ai.spec.ts` and `e2e/s3-helm-ai-preview.spec.ts` | 20 passed, 0 failed (14 app, 6 preview) |
| `helm.spec.ts`, `helm-preview.spec.ts`, `design.spec.ts`, `n1-requests.spec.ts`, `back-swipe.spec.ts`, `back-swipe-preview.spec.ts` | Final run of `helm.spec`, `helm-preview.spec`, `design.spec`, `n1-requests.spec`, `back-swipe.spec`: 41 passed, 0 failed. `back-swipe-preview.spec`: passed in the earlier full run (6 of 6). |
| `audit-all.spec.ts`, project "phone day" | First run: 10 passed, 0 failed. Two later runs on the final code: 9 of 10 and 8 of 10. The open-time check failed on the admin's Live Map (`/bus`): 1.62 s and 1.52 s against the 1.5 s limit (the first of 3 tries was under 1 s each time). In the last run the console check also failed: the map tiles (tiles.openfreemap.org) were blocked by this test machine's network, on the gate-pin and bus-route maps. Helm AI only checks whether it is switched on after the screen is ready, so it is not in the Live Map's open time. Not solved here; please re-run it on your machine. |

Found and fixed along the way (code, not tests): "sports day" matched "school day"; "wat" and "carry ... go school" were not understood; "What time does school finish on Friday" gave the timetable; "What does Watch mean?" was read as a person's name; the plural strings for "Waiting for signal" and "N times" showed "{count}"; the morning brief could be lost if a screen tidied its address first; the top-question rows had no gap before the count; five new row rules and three foreign key indexes (test 35).

The Playwright test file `s3-helm-ai.spec.ts` clears the demo people's per-minute request counters before each test (as `security-v3.spec.ts` does), because the tests sign the same people in faster than a person can. The limits themselves are checked by the database tests.

## Tests changed, and why

| Test | Change | Why |
|---|---|---|
| `app/e2e/helm.spec.ts`, `helm-preview.spec.ts`, `helm-shots.spec.ts`, `alignment.spec.ts`, `alignment-preview.spec.ts`, `s1-cp1-fixes.spec.ts`, `s1-cp1-fixes-preview.spec.ts`, `helm-route.ts` | "@Helm" to "Helm AI" in names and expected text | The rename is a replaced design |
| `supabase/functions/tests/helm.test.ts` | "Helm AI" in comments; `school_day` added to the allowed reads; `identity.ts` added to the "no secrets in the code" file list; `helm_trace_write` allowed next to `helm_begin` and `helm_finish` | New read for today's term status; a new file checked the same way; the trace is Helm AI's own log |

No test was skipped, weakened or deleted.

## Open questions for the owner

1. The official helpline numbers for children in Jamaica: "[Owner to fill in: confirm numbers with the school]".
2. Who is the safeguarding lead at each school? (Admins can set one on the Helm AI screen; until then every admin is alerted.)
3. The monthly spend cap per school in J$, and the provider prices in J$ per 1,000 tokens for the small and big model: "[Owner to fill in: prices]". Until then the Admin screen shows J$0 and says why.
4. Should the morning brief be offered to students as well as parents, teachers and admins? (It is offered to all four now, opt-in.)
5. Should "What Helm AI remembers" have a shorter limit than 50 notes, or expire after a term?

## What the owner must do themselves

- Nothing is needed for demo mode.
- Later, for a real AI service: add the provider key through the secure credential form or the Supabase dashboard (Edge Functions > Secrets). Never paste a key into a chat, an email or the code.
- Set `HELM_PROVIDER`, and the model settings (`HELM_MODEL`, optionally `HELM_MODEL_SMALL` and `HELM_MODEL_BIG`) from your provider's current list.
- Create the cache signing secret: `supabase secrets set HELM_CACHE_KEY=<output of openssl rand -hex 32>`.
- Fill in the prices: `HELM_COST_SMALL_IN`, `HELM_COST_SMALL_OUT`, `HELM_COST_BIG_IN`, `HELM_COST_BIG_OUT` (J$ per 1,000 tokens).
- Set the provider's own monthly spending limit.
- Confirm the helpline numbers and set the safeguarding lead.
- Only after the attorney's written approval: record it (`docs/HELM-SETUP.md` section 5). Until then Helm AI stays off for real schools.

## Pictures

iPhone size (390 x 844, 2x), in `docs/design/stage3-helm-ai/`:

- App, parent: `parent-source-chip.png`, `parent-source-opened.png`, `parent-dont-have-office-draft.png`, `parent-confirm-card.png`, `parent-receipt.png`, `parent-not-your-child.png`, `parent-injection-refusal.png`, `parent-safeguarding.png`, `parent-morning-brief.png`, `parent-settings-helm-ai.png`, `parent-waiting-for-signal.png`.
- App, student: `student-why-maths-on-watch.png`.
- App, teacher: `teacher-not-your-class.png`, `teacher-merit-confirm-card.png`.
- App, admin: `admin-helm-ai-screen.png`, `admin-helm-ai-review.png`.
- Preview: `preview-parent-source-chip.png`, `preview-parent-source-opened.png`, `preview-parent-dont-have-office-draft.png`, `preview-parent-confirm-card.png`, `preview-parent-receipt.png`, `preview-parent-not-your-child.png`, `preview-student-injection-refused.png`, `preview-admin-helm-ai-screen.png`, `preview-parent-waiting-for-signal.png`.

They are made by `S3_SHOTS=1` with `e2e/s3-helm-ai.spec.ts` and `e2e/s3-helm-ai-preview.spec.ts`.
