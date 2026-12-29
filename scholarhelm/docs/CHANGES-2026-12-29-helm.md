# @Helm, the school assistant (Tuesday 29 December 2026)

Its own checkpoint. The owner's request is in `SPEC.md` ("@Helm, the school assistant"). Decisions 303 to 316 in `OWNER-DECISIONS.md`. Setting up a real AI service later: `HELM-SETUP.md`. Pictures: `design/helm/`.

Nothing else was changed: no existing screen, sign-in, QR linking, map, design token or test. @Helm was added beside them.

## What you get

- **A small floating glass "@Helm" button** on every main screen (the screens in the tab bar), on the right, just above the tab bar, clear of the home indicator. It is not shown on inner screens such as Settings, so it never covers a form.
- **Typing "@Helm"** in any notes or message box (for example a new message, a reply, a report card comment) opens @Helm too. The word "@Helm" is taken back out of the box.
- **An iPhone-style glass sheet** with a chat, suggested questions for the person's role, a box to ask anything, and a **Stop** button while it answers. It shows how many questions are left today.
- **Every answer** is short and plain, with the key number first (for example "80%"), coloured by the same shared Green / Orange / Red function as every ring and bar, with the word Good, Watch or Support beside it so colour is never the only signal. Each answer says where it came from, such as "From: Attendance, Christmas term"; tapping it opens that screen.
- **Drafts, never sending.** When asked to write a message to a teacher, a parent note or a report card comment, @Helm shows a draft in a box you can change, with "Use this draft" and "Copy". "Use this draft" opens the right screen and puts the words into its box (or back into the box where you typed "@Helm"). Nothing is saved or sent until you tap that screen's own Save or Send.
- **School settings, @Helm assistant** (school admins): switch @Helm on or off for the whole school or for parents, students, teachers or school admins; set how many questions each person may ask a day (30 to start, 1 to 200); and read the questions people asked, newest first, with who asked, their role, the time and whether it was answered or refused.

## What each role can ask

| Role | Examples |
|---|---|
| Parents | How is my child doing (attendance, marks, weak subjects), what homework is due, the timetable, when the bus is coming and the My Bus Zone setting, a simple explanation of a topic, a draft message to the teacher |
| Students, 13 and over | What is due, the timetable, step-by-step tutor mode (it guides with questions and does not give the final answer), "quiz me" on their weakest subject |
| Teachers | Who missed 3 or more days, who is below 55% in Maths (their own classes only), a draft report card comment, a quick quiz, a parent note |
| School admins | Attendance today across the school, the early warning list, bus status, the attendance trend by week (their own school only) |

Students under 13 do not see @Helm at all. A student with no date of birth on record is treated as under 13 until one is added (it fails safe).

## How it keeps data safe

- **It reads only with your own sign-in.** The @Helm server function uses the signed-in person's own session and the database's row rules, exactly as the app does. It never has the service key, so it cannot see another family's, class's or school's records.
- **It refuses** questions about other students (for example a child who is not yours, or a pupil outside a teacher's classes), anything unsafe, and anything that is not about school. A question that sounds like someone is in danger gets a kind answer pointing to a trusted adult and 119.
- **It never invents.** Answers are built only from the records read. If something is not there, it says so. When a real AI service is switched on later, its answer is used only if every percentage in it is in the records read; otherwise the built-in answer is shown.
- **It writes nothing** except a log of the question for the school admin, and never saves or sends anything for you.
- **Daily limit** per person (30 a day to start, set by the school admin), counted by the Jamaica date.
- **Off switches** for the whole school or one role, in School settings.
- **Off for real data** until you confirm the attorney has approved it: for a real (not demo) school @Helm stays hidden and the server refuses with "Coming soon". Demo schools work.

## The AI service (kept secret, swappable)

- @Helm only calls an AI service from a Supabase Edge Function on the server; the key lives in Supabase secrets and never in the app.
- One setting (`HELM_PROVIDER`) picks the service: `demo` (the default), `anthropic` (Claude) or `xai` (Grok). The model is a second setting (`HELM_MODEL`) that you fill in from your provider's paid plan.
- **Demo mode needs no key and costs nothing.** It gives realistic answers built from the demo school's own records, so the whole feature can be tried now. It is what runs today.
- Use only a paid plan that does not train on your data. See `HELM-SETUP.md`.

## Preview

The preview file has the same button, "@Helm" in boxes, and sheet (layer V37), with answers built from the preview's own demo data (no AI service). In the preview, a student's age comes from their date of birth, or from Grade 8 and up when the preview has none.

## Checked

- Database tests: `supabase/tests/database/37_helm.test.sql`, 79 checks (who can read the settings and the log, the daily limit including a limit the admin changed, each off switch, under 13 including the day before and on the 13th birthday, the real-data lock, the log hiding question words from the audit trail, teachers' and admins' facts limited to their own classes and school).
- Server function tests: `supabase/functions/tests/helm.test.ts`, 17 tests (it reads only with the person's own token and never a service key, a parent cannot get another child's data, numbers come only from the records read, drafts write nothing, the daily limit, off switches, under 13, the real-data lock, the provider setting and the check of a provider's numbers).
- API tests with the demo logins: `scripts/api-helm-test.mjs`, 35 checks (in `scripts/test-api.sh`).
- Unit tests: `app/src/helm/helm.test.ts`, 13 tests.
- Browser tests: `app/e2e/helm.spec.ts` (8: the button on every main screen and not on inner ones, the source opens its screen, Stop, draft before send, "@Helm" in a message box, under 13 has no button, the admin off switch, the daily limit message), `app/e2e/helm-preview.spec.ts` (9: the preview at iPhone size, Day and Night, every role and tab).
- Pictures (iPhone 390 x 844 at 2x, Day and Night): `design/helm/helm-sheet-parent-*.png`, `helm-sheet-student-*.png`, `helm-sheet-teacher-*.png`, `helm-sheet-admin-*.png`, `helm-draft-before-send-*.png`, `helm-draft-in-message-box-*.png`, `helm-under13-student-no-button-*.png`, `helm-admin-settings-*.png`, `helm-button-parent-home-*.png`, and the preview's `preview-*.png`.

## Waiting for you

- **Attorney:** whether @Helm may be used with real school data (it stays off until you confirm), how long the question log is kept, and whether the asker's name belongs in the admin's log.
- **A paid AI plan** that does not train on your data, only if and when you want answers from a real AI service. Demo answers work without one.

## Fix after the first GitHub run (29 December 2026)

GitHub's run found a real gap: a parent with children at two schools (the demo parent is linked to a Demo Primary child by an earlier test) asked @Helm at Demo Primary and got their Demo High child's attendance. @Helm now uses only the parent's children at the school being asked about (checked through the parent's own session). New checks: a Deno test (two schools, only the children at the school asked about) and an API test (a Demo High child is never answered at Demo Primary). The "another school is refused" API test now picks a school where the parent holds no role at all.

## Second fix: "Too many requests" when opening screens quickly (29 December 2026)

GitHub's browser test that opens every screen in turn was told "Too many requests". The question "does the @Helm button show here?" was counted as a change (limit 120 a minute) on every screen. It is now a read (migration `20261229000200_helm_status_read_only.sql`), and the app keeps the answer for 5 minutes in that tab (forgotten at once when an admin changes the @Helm settings). The server still checks every rule on every question.
