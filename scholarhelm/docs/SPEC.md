# ScholarHelm JA: what the owner asked for

Every request the owner has made, word for word, oldest first. Under each one: how I read it, in plain words, and its status.

- **Dates and times** are Jamaica time (UTC-5). Git commits are in UTC, so a commit can show the next day.
- **Status words:** done, partly, not done, not sure, or superseded (replaced by a later request, with its date).
- **Long prompt files** the owner uploaded are copied word for word into [`docs/owner-prompts/`](owner-prompts/). They are linked here with a short summary, not pasted in.
- **Earlier write-ups of owner prompts:** [`design/V11-OWNER-PROMPT.md`](design/V11-OWNER-PROMPT.md) (14 December brief) and [`design/V12-MAKEOVER.md`](design/V12-MAKEOVER.md) (14 December makeover).
- **Decisions** made by or for the owner are in [`OWNER-DECISIONS.md`](OWNER-DECISIONS.md).
- Source of the chat messages: the owner's messages in this project's chat (56 messages, 1 November to 14 December 2026).

## The big change of 14 December

On 14 December the owner reset the app's direction. Only four roles: parents, students, teachers and school admins. Gate security and the bus driver were removed. The bus is a map only until buses have GPS trackers. The look became neutral and calm instead of the pastel blue and lilac glass. Earlier requests that clash with this are marked "superseded by 14 December".

## Requests

### 1. Sunday 1 November 2026, 1:43 pm: New logo and name, and a walk-through video

> This is the logo and the new name of the app. so everywhere on the app that needs to be updated with these update as well as rename the name of this chat environment with the updated name. then create a video for me showing me from top to bottom of everything we have added to this app with a voice over explaining how it works

**How I read it:** The owner sent a new logo and the new name, ScholarHelm JA. Put both everywhere in the app. Rename the chat to the new name. Then make a video that goes through every feature, top to bottom, with a voice explaining how it works.

**Status:** Done for the name and logo: the app is called ScholarHelm JA everywhere, and the logo files are in `../scholarhelm-handover/brand/`. The video was made (see the next requests). Renaming the chat itself: not sure, there is no record of it in the repository.

### 2. Sunday 1 November 2026, 3:39 pm: Video will not go full screen

> it is not letting me see the video on full screen

**How I read it:** The video could not be watched full screen. Fix it.

**Status:** Not sure. There is no written record of the fix. The final videos are in `../school-connect/videos/` (commit d7c0f7b, 2 November).

### 3. Sunday 1 November 2026, 3:47 pm: Video on a Mac

> @"/root/.claude/uploads/9faba9c7-53ab-50a7-85ee-40ea80cbfa3c/77cd0741-video.MOV" This is how it is showing on my Mac. Fix it please

**How I read it:** The owner attached a screen recording showing how the video looks on a Mac, and asked for it to be fixed.

**Status:** Not sure, for the same reason as above.

### 4. Sunday 1 November 2026, 5:30 pm: Remake the video; gate security; AI support; offline; bus

> I am going to tell you a few things to change on the app and video, then you remake the videos for me.
> First start the video with Hello Mr Garfield James. when remaking the video, take your time, you’re moving too fast. This is the video I will be presenting to the principal, moving too fast can cause misunderstanding, so instead of rushing the screen to catchup with the voice, let the voice takes it time and do everything that is going on on the screen. Keep the video align with the screen and show all the features that each person that access the app has
>
> On the app Remove QR code scanning gate sign in poster from early pickup. That would eliminate visitor’s manipulation the system. Instead, I’m thinking to have the front gate security have their own 
> Section on the app and they would have a section where they would chose what identification the visitor is using whether it is their ID of drivers license to get verified and base on what verification they have the security would write down person name from the ID or Drivers license as well as their TRN# or ID number that is showing then the time and whatever else the security does they’ll put it in the system then press log on the phone then the admin would have a section for that where they access front gate security section to see what is going on if needed.
>
> For the support, let it be fully AI, if they have a question that the AI cannot answer, direct them to put in their email and send an email to info@stevenscalesolutions.com
>
> I am not seeing how this works offline then sync when connection comes on the phone. And not seeing the bus options. Com on let’s goo. I want everything

**How I read it:**

Several things in one message.
1. Remake the video for the principal, Mr Garfield James. Start with "Hello Mr Garfield James". Go slowly, keep the voice in step with the screen, and show every feature for every kind of user.
2. Take the QR "gate sign-in poster" out of early pickup, so visitors cannot misuse it.
3. Give front gate security their own section. The guard picks the ID type (ID card or driver's licence), writes the name, the TRN or ID number and the time, and taps "Log". The admin can look at the gate log.
4. Support should be fully AI. If the AI cannot answer, the person types their email and the question goes to info@stevenscalesolutions.com.
5. Show how the app works offline and syncs when the signal comes back.
6. Show the bus options. "I want everything."

**Status:**

Partly, and parts are superseded.
- Video: a new presentation video was committed on 2 November (d7c0f7b, `../school-connect/videos/`). The old demo has a "Prepared for Mr. Garfield James" tour page. I cannot watch the video, so I cannot confirm the pacing.
- QR poster: not sure. A note of 10 December says "the QR code in the app is the front-gate poster", so it may still have been in the demo then.
- Gate security: built in the old demo (visitor log with ID type, name, TRN or ID number). **Superseded by 14 December**: gate security was removed.
- AI support: the old demo has an AI help chat that saves the question and offers an email link to info@stevenscalesolutions.com (no email is sent by itself). The real app has no AI yet: it stays off until an AI provider and budget are chosen and the attorney agrees (`docs/design/POLISH-V3-STAGE-4-5.md`).
- Offline and sync: simulated in the old demo; real in the real app (Stage 6: saved copies and offline opening).
- Bus: built in the old demo and the real app. **Changed on 14 December**: the bus is a map only until buses have GPS trackers.

### 5. Sunday 1 November 2026, 7:53 pm: Video will not download

> It is not letting me download the video

**How I read it:** The video could not be downloaded. Make it downloadable.

**Status:** Not sure. Two copies (HD and small) are in `../school-connect/videos/`. I found no note on whether the download problem was fixed.

### 6. Monday 2 November 2026, 7:54 pm: Offline games for students

> For the students, add a section that they could get on without internet and play a educational game like a puzzle or word matching, or anything of the sort. This will allow them if they have no internet and they are board they could just turn to it for entertainment

**How I read it:** Give students a section that works with no internet: an educational game such as a puzzle or word matching, for when they are bored and offline.

**Status:** Done in the demo file only: "Brain Break" with Word Match, Sliding Puzzle, Quick Maths and Word Scramble. Not built in the real app (`app/`).

### 7. Saturday 5 December 2026, 7:43 pm: Full handover for another developer

> Give me a complete handover of the ScholarHelm JA app so another developer can review and rebuild it. Do not shorten anything.
>
> 1. The FULL source code of the artifact, every file, with nothing left out or summarised. If it is too long, split it into numbered parts and keep going until it is all sent.
> 2. A list of every user role (student, parent, teacher/staff, bus driver, admin, any others) and how each one logs in, including any demo usernames or passwords.
> 3. For each role, every screen, tab, button and form, and what each one does.
> 4. Every feature: attendance, grades, timetable, messages, bus tracking, fees/payments, notices, and anything else.
> 5. Where data is stored (local storage, memory, a database or an API), and which data is real and which is sample data.
> 6. Colours (hex codes), fonts, logo and app name.
> 7. Every known bug, unfinished part and placeholder.

**How I read it:** Write a complete handover so another developer can check and rebuild the app: all the source code, every role and how it signs in, every screen and button, every feature, where data is kept, colours and fonts, and every known bug. Nothing shortened.

**Status:** Done: `../scholarhelm-handover/` (commit 92c5138).

### 8. Saturday 5 December 2026, 7:44 pm: Launch-ready prompt (audit, secure and rebuild for 2027)

*Uploaded file; no chat message found for it.*

**How I read it:** The owner's long prompt: audit the old demo honestly, then rebuild it as a real, secure product on free tools (Supabase free tier, a web app you can install, free hosting), in 7 stages, waiting for "go" after each. Fake data only. No secrets in the browser. Sole trader: never "Limited" or "Ltd". Full text: [`owner-prompts/claude-launch-ready-prompt.txt`](owner-prompts/claude-launch-ready-prompt.txt). The file was uploaded on 5 December (Jamaica time) and sent again as `claude-launch-ready-prompt1.txt` on 7 December; the two are exactly the same.

**Status:** Done: all 7 stages (`README.md`, `docs/stage-2/` to `docs/stage-7/`). Some roles in it (bus driver, Ministry view) were removed on 14 December.

### 9. Monday 7 December 2026, 7:42 am: The launch-ready prompt, sent in chat

> @"/root/.claude/uploads/9faba9c7-53ab-50a7-85ee-40ea80cbfa3c/4d0b529b-claude-launch-ready-prompt1.txt"

**How I read it:** Start the work in the launch-ready prompt above.

**Status:** Done. See the section above.

### 10. Monday 7 December 2026, 10:00 am: My decisions (round 1)

> My decisions:
> 1. Keep the phone's own font. Low data on cheap phones matters more than Inter.
> 2. Keep saved copies for every role, but encrypt them, wipe them on sign-out, and auto-clear staff copies after 7 days. Add a "Shared computer, don't save" option on the staff login. Mark this "attorney to confirm".
> 3. Yes, marks wait until the teacher taps "Release marks". Students and parents only see released marks, and the release is recorded in the audit log.
> 4. Yes, give parents a live bus map, but only for their own child's bus, only while it's on route, and showing no other students' details. Keep it on the free tier and update every 15-30 seconds.
> 5. No photos for now. Absence notes are a typed reason only, with no health files, until the attorney reviews it. Build it switched off so I can turn it on later.
> 6. Show the percentage plus a letter grade, and let each school's admin set its own grading scale in Settings. [Owner to fill in: grading scale per school]
> 7. Make incident types an editable list that the school admin controls. Show me your current list and I'll confirm it with the pilot school.
> 8. Yes, voiding payments stays admin-only. It needs a written reason, gets logged in the audit log, and the principal is notified.
> 9. List every open Stage 4 decision here in one numbered list so I can answer them all at once.

**How I read it:** Nine answers to Claude's open questions: keep the phone's font; encrypt saved copies and wipe them on sign-out; marks wait for "Release marks"; a live bus map for parents (own child's bus only); typed absence notes only, photos off; percentage plus letter grade with each school's scale; an editable incident list; voiding payments admin only; list every open decision.

**Status:** Done: `docs/stage-6/OWNER-DECISIONS.md` (commit 394e398). The live bus map is **superseded by 14 December** (map only until GPS trackers).

### 11. Monday 7 December 2026, 10:57 am: Answers to the open list (round 2)

> Answers to the open list:
> 1. Make the authenticator code required for admins and teachers. For drivers, require it once per phone and remember that phone for 30 days, so it never slows them down at the bus.
> 2. Keep admin 15 minutes, teachers 30 minutes and families 7 days. Students get 24 hours. Drivers get 30 minutes, but never sign them out while a route is active.
> 3. Keep your consent wording for now and mark it "Attorney to confirm".
> 4. Accept the free plan's protection for the pilot and add our own rate limits in the server functions. Mark a paid Supabase plan as "needed before rollout beyond the pilot schools".
> 5. Yes, switch on Dependabot alerts.
> 6. Leave the data-request deadline marked "Attorney to confirm. [Owner to fill in]". Don't guess a number.
> 7. Yes, keep families at 7 days. Put the "Shared computer, don't save" box on the student login too, because students use school lab computers.
> 8. Use free OpenStreetMap tiles for the pilot, staying within their usage policy. [Owner to fill in: provider and budget before scale-up]
> 9. Yes, school by school. It's off by default, and only the school admin can switch it on after the attorney signs off.
> 10. Use a default percentage plus letter scale until each pilot school sends its own. [Owner to fill in]
> 11. Keep the incident list editable by the school admin. I'll confirm the final list with the pilot school.
> 12. Yes, keep the smaller Preact build, as long as every test still passes and nothing looks or works differently.
> 13. SMS stays switched off for now. Use in-app alerts, web push and WhatsApp links. [Owner to fill in]
> 14. Online payments stay switched off for now. Record payments only. [Owner to fill in]
>
> Apply all of these, re-run every test, then show me what changed and anything still open.

**How I read it:** Fourteen answers: authenticator codes required for admins and teachers (drivers once per phone); sign-out times; consent wording kept for the attorney; our own rate limits and a paid Supabase plan before wider rollout; Dependabot on; data-request deadline left blank; families 7 days and "Shared computer" on the student sign-in; free OpenStreetMap maps for the pilot; absence photos school by school after the attorney; a default grading scale; incident list editable; keep Preact; SMS off; online payments off. Then re-run every test.

**Status:** Done: `docs/stage-6/OWNER-ANSWERS.md` (commits dbed5f6, 536c878). The driver items are **superseded by 14 December** (no driver role).

### 12. Tuesday 8 December 2026, 10:20 am: Design polish prompt v2

> @"/root/.claude/uploads/9faba9c7-53ab-50a7-85ee-40ea80cbfa3c/6d973c15-claude-design-polish-prompt-v2.txt" go

**How I read it:** Make the app look calm, elegant and professional, not AI-made. No web fonts, no heavy headlines or bright tiles. Design and wording only; no function, security or test may break. Full text: [`owner-prompts/claude-design-polish-prompt-v2.txt`](owner-prompts/claude-design-polish-prompt-v2.txt).

**Status:** Done for Stages 1 to 3 on 8 December (`docs/design/DESIGN-AUDIT-STAGE-1.md`, `DESIGN-STAGE-2.md`, `DESIGN-STAGE-3.md`). **Superseded by 8 December** (the owner stopped it and asked for the original look back).

### 13. Tuesday 8 December 2026, 11:43 am: Approve six design decisions and Stage 3

> "Approved. Keep all six decisions: #8C8675 field borders, no dark mode, the crest placeholder, the quiet blue demo strip, 72px driver buttons, and removing the slogan. Go ahead with Stage 3, one role at a time, starting with the driver. Include both date fixes, and make every date show in Jamaica time in DD Month YYYY format. Don't change any security, permissions or test logic. At the end of Stage 3, give me one self-contained HTML demo file with invented data only, showing the sign-in and every role's home screen."

**How I read it:** Approve six design choices (#8C8675 field borders, no dark mode, the crest placeholder, the quiet blue demo strip, 72 px driver buttons, remove the slogan). Do Stage 3 one role at a time, driver first. Fix both date problems and show every date in Jamaica time as "DD Month YYYY". Do not touch security. At the end, one HTML demo file.

**Status:** Stage 3 was done, then **superseded by 8 December** (the restore below). The date fixes were kept. "No dark mode" was reversed on 14 December.

### 14. Tuesday 8 December 2026, 12:29 pm: Stop the redesign and restore the original look

> Stop the redesign. Restore the app's look exactly as it was at commit 9b19caf, before the design v2 work: same layout, colours, screens and navigation. Keep only the two date fixes and any security or bug fixes, and don't change any other code. Then give me one self-contained HTML demo with invented data showing the sign-in and every role's home screen, so I can confirm it's my original app back.

**How I read it:** Undo design v2. Put the app back exactly as it was at commit 9b19caf. Keep only the two date fixes and any security or bug fixes. Then send one HTML demo with invented data so the owner can confirm it is his app.

**Status:** Done: commit 5f4e917, `docs/design/RESTORED-ORIGINAL-DESIGN.md`, demo `docs/design/ScholarHelm-app-restored.html`. The look was later changed again at the owner's request on 14 December.

### 15. Tuesday 8 December 2026, 12:36 pm: "i want back this"

> i want back this

**How I read it:** The owner wants back the look he is pointing at, most likely his original single-file demo (soft blue and lilac background). I cannot see what he attached, so this is my best reading.

**Status:** Done: commit 56f72c7 brought the original demo's look into the real app. Later replaced by the 14 December look.

### 16. Tuesday 8 December 2026, 1:34 pm: Polish my design, do not redesign (v3)

> @"/root/.claude/uploads/9faba9c7-53ab-50a7-85ee-40ea80cbfa3c/924a6a52-claude-polish-keep-design-prompt-v3.txt"

(The message was only the attached file.)

**How I read it:** Keep the original look (pastel blue and lilac, the logo, iOS-style cards, the floating tab bar, the sign-in screen) and only refine it: spacing, sizes, shades, wording. Make every button work. Full text: [`owner-prompts/claude-polish-keep-design-prompt-v3.txt`](owner-prompts/claude-polish-keep-design-prompt-v3.txt).

**Status:** Done: Stages 1 to 5 on 8 December (`docs/design/POLISH-V3-*.md`, polished demo file 0b6566c). The look is **superseded by 14 December** (neutral, calm look).

### 17. Tuesday 8 December 2026, 3:44 pm: Apple-grade finish (v4)

*Uploaded file; no chat message found for it.*

**How I read it:** Same app, same layout, but make it feel as if Apple made it: real depth, see-through glass, charts you can touch, smooth motion. Nothing may move. Full text: [`owner-prompts/claude-apple-finish-prompt-v4.txt`](owner-prompts/claude-apple-finish-prompt-v4.txt). I found no chat message for this file; the date is when it was uploaded.

**Status:** Stage 0 done (`docs/design/V4-STAGE-0-BEFORE-RECORD.md`). Glass, motion and the week timetable were built on 9 December (commits 33c7196, a4c979d; `docs/design/OWNER-REQUESTS-9-DEC.md`). **Superseded** by the v10 prompt ("replaces v4 to v9") and by the 14 December calm look.

### 18. Wednesday 9 December 2026, 6:36 pm: Emoji should match the phone

> i need you to replace every emoji on this app with the device the user is using so if its a iphone they see and have ios emoji and if its samsung they have the samsung emojis

**How I read it:** Show emoji in the style of the person's own phone: iPhone users see Apple emoji, Samsung users see Samsung emoji.

**Status:** Done in the demo file (commit 605f408: emoji as plain text, drawn by each phone). **Superseded by 14 December**: the owner called the emoji old-fashioned, and V12 removed emoji from the screens in favour of line icons.

### 19. Wednesday 9 December 2026, 7:21 pm: Premium look; remove the round photo

> The whole UI of this needs to change and be upgraded to a premium look, because when I click the find my purse, it just shows up as a 1990 format with just blank white background and the names and all of that. I need it to be smooth as the iOS 27. So change the UI and everything, make it smooth. And where there's this in the top left corner where it says demo high school, like remove that the circular photo. We don't need that.

**How I read it:** The whole look should be upgraded to premium and be as smooth as iOS. When he opens a list (he wrote "find my purse", which I think is voice typing, possibly "find my bus" or a school finder; not sure), it looks plain and old. Also remove the round photo beside "Demo High School" in the top left corner.

**Status:** Done in the demo file: smooth glass picker sheets and no photo beside the school name (commit 0337638), plus glass and motion (33c7196, a4c979d). The glass look is **superseded by 14 December**.

### 20. Wednesday 9 December 2026, 7:29 pm: School types, sign-in and parent progress (v5)

*Uploaded file; no chat message found for it.*

**How I read it:** Primary schools: no student logins, parents and teachers talk and parents see progress. High schools: students sign in. Add school types, link codes, messaging and events. Full text: [`owner-prompts/claude-school-types-prompt-v5.txt`](owner-prompts/claude-school-types-prompt-v5.txt). No chat message found; the date is the upload time.

**Status:** Partly. Stage 0 plan written (`docs/design/V5-STAGE-0-PLAN.md`). Primary-school mode built in the demo and the real app (8f9690d, 288bf2a). School types and grade ranges are in the database (817fcaf). The gate and driver parts are **superseded by 14 December**. Stages 2 to 6 of v5 were not done as written.

### 21. Wednesday 9 December 2026, 7:35 pm: Glass tab bar and glass controls (v6)

*Uploaded file; no chat message found for it.*

**How I read it:** A floating glass tab bar with a droplet that follows the finger, and the same glass on bars, buttons and sheets. Be honest about what each browser can really do. Full text: [`owner-prompts/claude-liquid-glass-prompt-v6.txt`](owner-prompts/claude-liquid-glass-prompt-v6.txt). No chat message found; the date is the upload time.

**Status:** Stage 0 plan written (`docs/design/V6-STAGE-0-GLASS-PLAN.md`); glass and the drag-able tab bar were built (33c7196, a4c979d). **Superseded by 14 December** (calm look, no glass rule in V12; not sure how much glass code is still in the files).

### 22. Wednesday 9 December 2026, 7:55 pm: First screen: only "Who are you?"

> Okay. When you just go into the app for the first time, the only part that should be there is who are you. There shouldn't be a sign in or continue with app with Google or whatever. After you select who you are, then it should take you to the continue with Google, Apple, or with email and all of that.

**How I read it:** The first time someone opens the app they should only see "Who are you?". The Google, Apple and email sign-in choices come after they pick who they are.

**Status:** Done in the demo file and the real app (commit 56ec1c2).

### 23. Wednesday 9 December 2026, 8:01 pm: Digital gate security (v7)

*Uploaded file; no chat message found for it.*

**How I read it:** A digital gate log for guards: booked visitors with QR passes, walk-ins, early pickup, the on-campus list, emergency mode, offline sync. Photos off until the attorney agrees. Full text: [`owner-prompts/claude-gate-security-prompt-v7.txt`](owner-prompts/claude-gate-security-prompt-v7.txt). No chat message found; the date is the upload time.

**Status:** Stage 0 plan only (`docs/design/V7-STAGE-0-GATE-PLAN.md`, commit 56ec1c2). **Superseded by 14 December**: gate security removed.

### 24. Wednesday 9 December 2026, 8:20 pm: Private gate devices (v8)

> @"/root/.claude/uploads/9faba9c7-53ab-50a7-85ee-40ea80cbfa3c/4857ea9d-claude-gate-device-privacy-prompt-v8.txt"

**How I read it:** Guards must not use their own phones. Use school-owned, locked-down devices with a device key, screen privacy, a watermark, an encrypted cache and remote wipe. Be honest about what is a real block and what is only a deterrent. Full text: [`owner-prompts/claude-gate-device-privacy-prompt-v8.txt`](owner-prompts/claude-gate-device-privacy-prompt-v8.txt).

**Status:** Stage 0 plan only (`docs/design/V8-STAGE-0-GATE-DEVICES-PLAN.md`, commit bb2b6ee). **Superseded by 14 December**: gate security removed.

### 25. Wednesday 9 December 2026, 8:40 pm: Parish step turns into the school step

> instead of after you find your parish, when you are about to find your school, don't let it be a separate one. Just let it convert over to it, right? There should be a section that says primary, and there should be a section that says high school. Okay, you're going to click um you're going to click the high school one, because, well, students, yes, you're gonna have a section, one says primary and one says high school. So high school, as we click high school, find their school, and primary school as well, click and find their school.

**How I read it:** After picking a parish, the school finder should not open as a separate screen; the same screen should turn into it. It should have two sections, "Primary" and "High school". Tap one, then find the school.

**Status:** Done in the demo file (commit a97a8fb). Not built in the real app as far as I can see: the real app has no parish and school picker on first run.

### 26. Wednesday 9 December 2026, 9:07 pm: The app follows the parish and school picked

> allowed. So once they select the parish and the school that they go to, the app just adjusts to that which they have selected, meaning everything that shows is pertaining to the school, even the bus. So when you click on the bus, it shows the parish that they're in and the school where it is and the bus.

**How I read it:** Once someone picks their parish and school, everything in the app is about that school, including the bus: the Bus screen shows their parish, their school and the bus.

**Status:** Done in the demo file (commits 091696a, 00f7c7b). In the real app, the Bus tab opens on the user's own school's parish (V12, commit e957b4a). Partly in the real app.

### 27. Thursday 10 December 2026, 2:41 pm: The master prompt (v10)

> @"/root/.claude/uploads/9faba9c7-53ab-50a7-85ee-40ea80cbfa3c/9ca5eca1-claude-master-prompt-v10.txt"

**How I read it:** One prompt that replaces v4 to v9. Keep the owner's design but make it premium; fix every functional, security and data problem; build what government officials need to see; work in 6 stages. Key rules: never invent facts or endorsements; real school names only in the directory; dates, times and money in set formats; "designed to support the Data Protection Act 2020, pending attorney review". Full text: [`owner-prompts/claude-master-prompt-v10.txt`](owner-prompts/claude-master-prompt-v10.txt).

**Status:** Stage 1 (critical fixes) done on 10 December (`docs/design/V10-STAGE-1-REPORT.md`). Stages 2 to 6 were not started. Its "keep my design" rule and its role list are **superseded by 14 December**. Its other rules (facts, real schools, formats, wording) still stand.

### 28. Thursday 10 December 2026, 9:01 pm: Comment on the teacher home: the "Today" section

A comment the owner left on the published demo (teacher home, the "Today" section, `#today-strip`):

> this entire section on needs to be upgraded and more modern and easy to use

**How I read it:** A comment left on the demo, on the teacher's "Today" strip ("Good evening, Mr. Campbell", "Act now", "11B register not taken"). The owner wants that section modern and easy to use.

**Status:** Done on 11 December (commit 4d39341, `docs/design/DEMO-FILE-NOTES.md`, "owner comments on the teacher home"). The home was redone again in V12 on 14 December.

### 29. Saturday 12 December 2026, 6:12 pm: Breakdown of the app, and ideas wanted

> Okay, so let me give you a breakdown of the app that I'm building as far as schools, right? So basically you would have for the teachers where they can mark the register digitally. You know, they can put out what is due like SBAs, homework, all of that. So for the students, now students can track like their timetables digitally. They can see where the bus is. So if they are taking the bus, they can see where it is so they can get it so they can get to school on time. But that's optional. Parents, they can see everything that goes on. They can see if their child is late for a class, absent, what. They can see what they have to do like any homework, SBAs, anything like that. And they can see their report digitally. They can see what they have improved in and what they are falling behind in so they can prepare on it or, you know, catch it before it gets too late. And all of that. Admin, you know, admin will do what admin will do. So I don't know. Based on what you hear, you can, I don't know, draft what I'm talking about and maybe maybe you can give me some more features or anything else that I can do to help improve because I really want to, want to make this app launch next year

**How I read it:** What the app is for: teachers mark the register on a phone and post homework and SBAs; students see their timetable and, if they take it, where the bus is; parents see everything (late, absent, homework, SBAs, the report) and what their child is improving in or falling behind in; admin runs the school. Claude should write this up and suggest more features. The goal is to launch next year (2027).

**Status:** Done as a write-up in chat (not in the repository, so I cannot check the exact suggestions). Merit points, early warning and SBA stages followed (commit 036961a).

### 30. Saturday 12 December 2026, 6:18 pm: Add all the features

> i want you to add all the featurs i want to the app

**How I read it:** Build every feature the owner wants (from the breakdown above and Claude's suggestions).

**Status:** Partly. The four academic features (SBA stages, What to study, merit points, early warning) are built in the demo and the real app (`docs/design/V11-REAL-APP-ACADEMICS.md`). I cannot see the full list Claude suggested in chat, so I am not sure every suggestion was built.

### 31. Monday 14 December 2026, 11:11 am: The V11 brief: four roles, academics first, neutral look

> Okay, listen, I want you to give yourself a prompt based on what I am saying and make sure you do it exactly how I want. Now, what I need. So, what this app basically is, it's an app that helps to track academic records and help to make work easier. For example, we can eliminate the traditional bookmarking register where we can simply do it via a mobile device. Everything that happens for a student, it goes to the respectable parent, right? So if the parent has two kids and the kids go to two different school, it should still work. They should still be able to connect, right? um the teachers, they can send let's say homework within the app. They can let them know what they should study upon. They can track who where they have been in their SB and all of that. I want this app so it can be easy. I want this app to be easily used by both parents, teachers, school admins. um you can eliminate the gate security. um Wait, no. Yes, you can eliminate the gate security for now. Okay? And you should only have parents, student, teachers, school admin, because you can eliminate the bus driver. What I need for the bus feature is that I already implemented a map of Jamaica and the roads and every school that is in Jamaica. So once a student selects the parish that they live in and the school that they attend to, once their account is set up, once they go on the bus, where the bus is on the tab at the bottom, it should automatically go to the parish that they are so that they can see which bus is en route where they are. That is for the students who are taking bus. Most won't take bus, but it's a good feature. But most of all, I need the academics part of this whole app to be immaculate. Okay. Another thing, the color gradient. I need the color gradient to be more more neutral. Like, let it not look AI, because right now this looks AI. Like, too much color is going on. I need you to take inspiration like from X, from those good looking apps that are already out there and is making millions. I want you to take inspiration from them so that this can have a more natural human like feel to it. I need you to center everything, make everything more generic, make it just feel alive, make the site feel make the app, sorry, make the app feel alive and everything. So I need you to do all of that. Make sure everything is functional, make sure you add everything that a app needs. And it is supposed to say a smarter school journey for Jamaica, powered by Steven Scale Solutions. That's it. No Sinfertech, none of that. So let's just just do over what I said. Make everything clean, precise, and make it the best app ever created.

**How I read it:** The app tracks academic records and replaces the paper register. Everything about a student reaches the parent, even a parent with children at two schools. Teachers send homework and what to study, and track SBAs. Only four roles: parents, students, teachers, school admin; no gate security and no bus driver. Bus: the map of Jamaica with its roads and schools is already in the app; the Bus tab opens on the student's parish so they can see buses near them. Academics must be immaculate. Colours more neutral, not AI-looking, like X and other big apps. Centre things, make it feel alive. Tagline: "A smarter school journey for Jamaica", "Powered by Steven Scale Solutions". No "SynFurnTech".

**Status:** Done: written up as `docs/design/V11-OWNER-PROMPT.md`; demo (1343513) and real app (2b8b5ab, 0f2449a). The look was taken further in V12 (next request).

### 32. Monday 14 December 2026, 12:52 pm: Dark mode, bus map only, and a complete makeover

> Okay, so yes, I would like you to add dark mode as well. Um, for the bus driver thingy, it would have to be a GPS on the bus. Okay, but for now, we don't have that. So just have the map, then I guess, with all the roads and all the schools in Jamaica. I have listed it, it's in your database. You can use the 6 reasons teachers can pick from. Um, yes, I want school admin to see early warnings and all of that. And for number 3, you can put what is best, with the school system. And another thing, the app, it just, to be honest, I'm not impressed. Like the app itself, like I don't know how much more I'm supposed to say, but like the app is just not it. Like it's not it's not how I imagined it to be. Like it's still it's still AI looking, like it's just not it. Like I wish that the app could have been more, you know, I don't even know what to say. Like it's just not it. Like everything about it just seems so unrealistic. Like the even the way that the timetable is set up, everything on it is just not it. Like I am completely disappointed, and I have remodeled this app around 16 times, and it's still the same thing I'm getting. But like, why can't you just look on the web? Look around, look on every popular apps, and just use their examples. Like the design on this is very AI, it is very wacky. Like it's just too much. Everything is clustered. Everything is just clumped up together. Like it is just not it. Like this needs a whole makeover. This app is absolute trash. Like all of this, it needs a complete makeover. The emojis on it are some old fashioned emoji. Like this app needs to be modernized. Like why can't you just modernize it to its full potential? Like use your brain cells, use the internet, use everything that you know about apps. Like just modernize this entire app and make it feel free and calm. Like this is not it. This needs a complete makeover. I don't know what more to tell you, but I need this done today. I need all of this. I just need all of this to be done. Makeover, everything. Like this app is a complete disappointment.

**How I read it:** Add dark mode. The bus needs a GPS tracker on the bus, which they do not have yet, so for now show only the map with all roads and schools. Use the 6 merit reasons Claude drafted. The school admin should see early warnings. For "number 3" (how big a drop counts as "marks down"), pick what suits the school system. Then the main point: the owner is very disappointed. The app still looks AI-made, cluttered and unrealistic, the timetable is wrong, the emoji are old-fashioned. Look at popular apps and use their examples. Make it modern, free and calm. Today.

**Status:** Done as V12 (`docs/design/V12-MAKEOVER.md`; demo 600770e and ae55e40, real app e957b4a): dark mode, map-only bus, the six merit reasons, whole-school early warning for the admin, "marks down" = 5 percentage points or more. The makeover is **partly** done: on the same evening the owner said it "still looks like shit" (request of 14 December, 3:18 pm).

### 33. Monday 14 December 2026, 2:59 pm: Use the "10K websites" guide to modernise the app

> @"/root/.claude/uploads/9faba9c7-53ab-50a7-85ee-40ea80cbfa3c/7a73015f-10k-websites-skill.zip" add these features to the app but intigrate it not exactly what is on the file my goal is to modernize the app

**How I read it:** The owner attached a zip file, `10k-websites-skill.zip`. It is a guide for building cinematic, scroll-driven websites: one AI-made hero video that plays as you scroll, captions, then normal sections, using Higgsfield for images and video and Hostinger for hosting. The owner does not want it copied; he wants its ideas worked into the app to modernise it. The zip was not copied into the repository.

**Status:** Not sure. Demo V12.1 (commit ae55e40, 9 minutes after this message) added one green accent, rounded display titles, monospaced times and sections that rise in; I cannot tell how much came from the guide. The video, Higgsfield and Hostinger parts were not used.

### 34. Monday 14 December 2026, 3:16 pm: What did you understand?

> What did you understand that I wanted from the prompt that I just gave to you?

**How I read it:** A question: tell the owner what Claude understood from his last prompt.

**Status:** Answered in chat only. Nothing to build.

### 35. Monday 14 December 2026, 3:18 pm: Higgsfield cost; leave out Hostinger

> Okay. It still looks like shit. So tell how much it would cost from higgsfield to give me something more eye catching instead of that simple looking website. And leave out the hostinger for now it's not time for that as yet

**How I read it:** The app still looks bad. Tell the owner how much Higgsfield would cost to make something more eye-catching than a simple-looking site. Do not set up Hostinger hosting yet.

**Status:** Not sure what was answered in chat. No Higgsfield credits have been spent: the owner is on the Plus plan with 981 credits. Hostinger: not used.

### 36. Monday 14 December 2026, 3:26 pm: Modernise the app with a prompt from a previous app (pasted template)

> I got a prompt from a. Previous app for you to modernize this app without spending soo much higgsfield credit

Pasted straight after (Monday 14 December 2026, 3:26 pm), word for word:

````text
<pasted_content id="3dd3">
document:
You are modernizing **[APP NAME]**: [one line on what it does]. Its users are [who: for example small business
owners on phones, or office staff on computers]. The code is in [repository and folder]. Work on the branch
[branch name], and commit and push after every finished step. I am the owner and I'm not a programmer, so talk to
me in plain words.

Use multi-agent workflows for the big pieces of work. Token cost is not a concern: I want the most complete,
correct and secure result.

## 1. Understand first, and write it down

- Read the whole app before changing anything:
  - what screens it has;
  - what really works and what is only a demo;
  - what data it keeps;
  - where any keys or passwords are.
- Save every request I make word for word in `docs/SPEC.md`, one dated section per request. Under each one, write
  how you read it.
- Keep `docs/OWNER-DECISIONS.md`: every decision you make for me, the default you chose, and how to change it.
  Don't stop to ask about things that have a sensible default. Ask only what only I can answer, at the end of your
  message.
- Write the plan before building:
  - **ARCHITECTURE.md:** how the app is put together.
  - **UI.md:** every screen, on phone and on computer.
  - **PERMISSIONS.md:** who can see and do what.
  - **THREAT-MODEL.md:** how someone could attack it, and how each attack is stopped.
  - **API.md:** if there is a server.
  - **PHASES.md:** the build in numbered steps. For each step:
    - what it covers;
    - acceptance tests with exact names;
    - the help pages it needs;
    - a short demo script for me.
- Have a separate reviewer check the plan against my requests and the security rules below. Fix what it finds
  before building anything.

## 2. How to work

- For each step, run a workflow in this order:
  1. **Builders, one after another.** Each part must pass every test before the next part starts.
  2. **Two or three independent attackers, at the same time.** Each tries to break it from a different side:
     - security;
     - reaching another person's or another business's data;
     - "does it do what the owner asked, and is it easy to use".
  3. **One fixer** that gets every finding in full, never cut short. For each finding it:
     - reproduces it first;
     - fixes it at the root;
     - adds a test that fails before the fix and passes after it.
  4. **An independent release check:** all tests, a completeness table against my requests, a secret scan,
     screenshots.
- Before designing anything that touches an outside service, research it on the web and follow its official
  documentation. That includes payments, email, accounting, AI, maps and app stores. Say clearly what you could not
  verify.
- When a workflow finishes, check its work yourself before telling me it's done:
  - run the tests;
  - make sure nothing is left running;
  - syntax-check the changed files;
  - scan for secrets;
  - look at the screenshots.

  Then commit and push.
- If a usage limit stops the work, save and push everything first. Later, resume from where it stopped instead of
  starting over.
- Keep what already works. Modernize the app; don't rewrite it for the sake of it.

## 3. Design standard

- **Phone first, then computer.**
  - Sizes: 375 to 390 px wide for phones, 1440 px for computers.
  - No sideways scrolling.
  - Every button at least 44 px; text in boxes at least 16 px.
  - Text contrast at least 4.5:1, checked automatically.
  - Visible keyboard focus. Everything works with only a keyboard.
  - Screen-reader labels everywhere.
  - Respect "reduce motion".
- **One design system:**
  - colours, type, spacing and corner rounding defined as tokens;
  - a Day theme and a Night theme;
  - the brand colours: [brand colours and fonts].
  - If people can pick their own colours, text must stay readable on any colour they pick, automatically.
- **Plain words everywhere, with no jargon.** [Wording rules: words never to use, phrases that must stay exactly as
  written.]
- **Fast:**
  - measure how long each screen takes to open, and keep it quick;
  - load screens only when needed;
  - work offline where that makes sense (an installable web app with a service worker).
- **Languages: [list of languages].**
  - Every visible word goes through one translate function.
  - A tool collects all the text, and a check fails if any language is missing a line.
  - Right-to-left languages like Arabic must lay out correctly.
- **Personal:**
  - [country, currency and time zone handling];
  - where several businesses share the app, each business sees its own name, logo and accent colour. The accent
    colour is picked from the logo and adjusted so text stays readable.
- **Sign-in that suits the device:** a 6-digit PIN plus Face ID or fingerprint for phone users, and a typed
  password for people who mainly use a computer.

## 4. Security standard: make it as hard as possible to break in

- **No secret ever** in the app, the code repository, logs or chat. Keys live only on the server, in environment
  variables. If you need a key from me, use the secure credential form. Never ask me to paste one into chat.
- **The server decides everything:** who is signed in, what they may see, and every price and fee. Never trust the
  browser.
- **Several businesses or teams:** keep each one's data separate in the database itself, with row-level security.
  Test that one can never read or change another's data.
- **Passwords:**
  - at least 15 characters;
  - not a common password, and not the person's or business's name;
  - a Show/Hide button and a Caps Lock warning.
- **PINs:** 6 digits, and refuse easy ones like 123456.
- **Storing them:** keep only a slow hash, never the secret itself: Argon2id or scrypt on a server, or
  PBKDF2-SHA-256 with 600,000 rounds in a browser.
- **Wrong tries and resets:** slow down repeated wrong tries. Reset with a code sent by email. Offer two-step
  sign-in with an authenticator app.
- **Web protections:**
  - a strict Content Security Policy with nonces, and Trusted Types;
  - CSRF checks, secure cookies, rate limits and size limits;
  - uploads checked: images re-encoded, PDFs with active content refused;
  - spreadsheet formula injection blocked;
  - a fresh code before downloads and settings changes;
  - a security log nobody can edit;
  - an alert when someone opens an unusual number of records.
- **Payments:** prices and fees are worked out on the server. Nothing unlocks until the payment provider's signed
  message confirms the payment. Each payment is processed only once.
- **Code packages:** as few outside packages as possible, with exact versions pinned.
- **Before anything is called done:** independent attackers try to break it, what they find gets fixed, and it is
  tested again.

## 5. Honesty

- Never show a feature as working before it works. Label previews and demos, and say which step brings each planned
  feature.
- Report results exactly: test counts, what failed, what was skipped, and what you couldn't check and why. Never
  skip, weaken or delete a test to make the results pass.
- Keep a short checklist of what needs my own accounts before going live, such as hosting, a web address, an email
  service, a payment provider, an AI key and app store accounts.

## 6. Testing and checks

- **An automated check script (Playwright)** that opens every screen at phone and computer size, in Day and Night,
  and right to left. It checks:
  - no console errors and no sideways scrolling;
  - button sizes, text size and contrast;
  - how long screens take to open;
  - the main user journeys, start to finish.
- **Unit, API and database tests** with the exact names in PHASES.md, run on [runtime versions]. At least 90% of
  the core server code must be covered by tests.
- **Every round:** translation completeness, a secret scan, and a syntax check on every changed file.

## 7. How to report to me

- Keep messages short and in plain words:
  - what's done;
  - what I can look at;
  - what's next;
  - questions, each with your suggested default, at the end.
- Send screenshots of every new screen on phone and computer, and update the preview link after each finished
  round. [End every message with: Preview: <link>]
- Keep a dated `docs/CHANGES-<date>.md` for each round.

## The app to modernize

- **What it is and who uses it:** [describe]
- **What's wrong or old about it today:** [describe]
- **What I want it to become:** [describe]
- **Features that must stay:** [list]
- **Countries, currencies and languages:** [list]
- **Money rules, such as fees, commissions or minimum prices, that must never change:** [list]
- **Brand (name, colours, logo, tone of voice):** [describe]
- **Anything you must never do:** [list]

Start by reading the app and writing the plan (section 1). Then show me the plan in plain words, with your
questions, before you build anything.
</pasted_content id="3dd3">
````

**How I read it:**

The owner pasted a general "modernise an app" prompt from an earlier app, and wants it used here without spending much Higgsfield credit. It asks for: read the whole app first; keep this `SPEC.md` and `OWNER-DECISIONS.md`; write plan files (architecture, every screen, permissions, threat model, server, build steps with named tests); work with builders, attackers, a fixer and a release check; phone-first design with tokens and Day and Night themes; strict security; honesty; automated screen checks; short plain reports.

Its blanks, filled from what we know:
- **[APP NAME]:** ScholarHelm JA.
- **[one line on what it does]:** a school app for Jamaica that replaces the paper register and keeps every student's academic record in one place, so parents always know how their child is doing.
- **[who uses it]:** Jamaican parents, high-school students, teachers and school admins, mostly on phones (often cheap Android phones on low data).
- **[repository and folder]:** github.com/moneysteven/Claude-AI, folder `scholarhelm` (real app in `app/`, database in `supabase/`, demo file `docs/design/ScholarHelm-JA-demo.html`).
- **[branch name]:** `claude/kind-pasteur-r8y0c3`.
- **[brand colours and fonts]:** neutral (white or true black, greys, hairline lines), one green accent for main actions, status colours only (green, orange, red); the phone's own font, no web fonts.
- **[wording rules]:** "A smarter school journey for Jamaica" and "Powered by Steven Scale Solutions" exactly; never "Limited" or "Ltd"; never "compliant"; never "Auxiliary"; plain British spelling. See `OWNER-DECISIONS.md`.
- **[list of languages]:** English. Not sure if Jamaican Patois or any other language is wanted (open question).
- **[country, currency and time zone]:** Jamaica; J$ (for example "J$1,500"); Jamaica time (UTC-5), dates like "Monday 14 December 2026", times like "7:44 am".
- **[Preview link line]:** the published demo link, once there is one.
- **[runtime versions]:** whatever the repository already uses (not checked for this file).
- **What it is and who uses it:** as above.
- **What is wrong today:** the owner says it "still looks like shit": AI-looking, cluttered, not realistic, plain.
- **What it should become:** eye-catching, modern and calm, not AI-looking, like popular apps; academics immaculate.
- **Features that must stay:** register, homework, what to study, SBA stages, marks and report card (released marks only), merit points, early warning, timetable, messages, notices, fees recorded at the office, the map of Jamaica with every road and school, dark mode, offline use.
- **Money rules:** no online payments yet; payments are recorded only; receipts numbered in order per school.
- **Brand:** ScholarHelm JA, the existing logo, by Steven Scale Solutions.
- **Never do:** spend money without the owner's approval (Higgsfield included); use real people's data; put a secret in the browser; claim Ministry endorsement; invent facts; bring back gate security or the bus driver.

The template says "Token cost is not a concern", but the owner's own words are to modernise "without spending soo much higgsfield credit". I read that as: work hard on the code, but spend little or no Higgsfield credit.

**Status:** In progress. This `docs/SPEC.md` and `docs/OWNER-DECISIONS.md` are the first things the template asks for (15 December). The plan files it asks for (UI.md, PERMISSIONS.md, THREAT-MODEL.md, API.md, PHASES.md) are not written yet as far as I know. `docs/stage-2/ARCHITECTURE.md` and `docs/stage-2/ROLES-AND-PERMISSIONS.md` exist from Stage 2 but describe six roles, so they are out of date.

## Short messages (approvals and nudges)

These ask for nothing new. Listed so nothing is lost.

- 1 Nov: "send the app link when done" (the old demo: send the app link when finished)
- 7 Dec: "go" (start Stage 1 of the launch-ready prompt)
- 7 Dec: "go" (next stage)
- 7 Dec: "go" (next stage)
- 7 Dec: "continue" (keep going)
- 7 Dec: "ok continue" (carry on after the round 2 answers)
- 8 Dec: "Try again" (retry after an error)
- 8 Dec: "send html" (send the demo as an HTML file)
- 8 Dec: "file" (send it as a file)
- 8 Dec: "go" (start design v2 Stage 2)
- 8 Dec: "let me see the app now" (show the app)
- 8 Dec: "go" (start polish v3 work)
- 8 Dec: "go" (next stage)
- 8 Dec: "continue" (keep going)
- 8 Dec: "go" (next stage)
- 8 Dec: "go" (next stage)
- 8 Dec: "go" (next stage)
- 8 Dec: "just complete everything" (finish every remaining v3 stage)
- 9 Dec: "send link when done" (send the link when done)
- 10 Dec: "send html" (send the demo as an HTML file)
- 14 Dec: "let me see the app now" (show the app)
- 14 Dec: "go" (approve V11 (build the four-role app))
- 14 Dec: "Something went wrong while you were working. Please continue from where you left off." (resume after an error)
- 14 Dec: "I hit my usage limit while you were working, but it has reset now. Please continue from where you left off." (resume after the usage limit)

## Owner requests I found in the docs but not in the chat

These are written up in the repository as the owner's requests, but I could not find his exact words in the chat messages. They may have come by voice, in an artifact comment, or in a part of the chat I do not have. So they are not word for word.

- **9 December, recorded in [`design/OWNER-REQUESTS-9-DEC.md`](design/OWNER-REQUESTS-9-DEC.md):** animation everywhere; glass; a tab bar you can drag; a week timetable; simpler marks; the bus "is simple, to see where the bus is so you know when to walk out of your house" (quoted there); remove the auxiliary fee; Face ID and fingerprint sign-in. Done on 9 to 10 December; the look parts are superseded by 14 December.
- **Remove the "Auxiliary" fee wording:** the V10 report says the fee was renamed "as you asked earlier". Done (0002a55). Still a rule.
- **Remove Lunch everywhere** (11 December, in [`design/DEMO-FILE-NOTES.md`](design/DEMO-FILE-NOTES.md)): done in the demo (4d39341). The lunch break on the timetable stays.

## Owner prompt files

| File | Uploaded (Jamaica time) | What it is |
|---|---|---|
| [`claude-launch-ready-prompt.txt`](owner-prompts/claude-launch-ready-prompt.txt) | 5 Dec | Audit, secure and rebuild for a 2027 launch, in 7 stages. Free tools only, fake data only, no secrets in the browser. `claude-launch-ready-prompt1.txt` (7 Dec) is exactly the same file. |
| [`claude-design-polish-prompt-v2.txt`](owner-prompts/claude-design-polish-prompt-v2.txt) | 8 Dec | Design polish v2: calm and professional, not AI-looking. Stopped the same day. |
| [`claude-polish-keep-design-prompt-v3.txt`](owner-prompts/claude-polish-keep-design-prompt-v3.txt) | 8 Dec | Restore the original look and only refine it. |
| [`claude-apple-finish-prompt-v4.txt`](owner-prompts/claude-apple-finish-prompt-v4.txt) | 8 Dec | Apple-grade finish: depth, glass, touch charts, motion, no layout changes. |
| [`claude-school-types-prompt-v5.txt`](owner-prompts/claude-school-types-prompt-v5.txt) | 9 Dec | School types: primary (no student logins, parent progress) and high school (student logins); link codes, messaging, events. |
| [`claude-liquid-glass-prompt-v6.txt`](owner-prompts/claude-liquid-glass-prompt-v6.txt) | 9 Dec | Glass tab bar with a droplet under the finger, and glass controls. |
| [`claude-gate-security-prompt-v7.txt`](owner-prompts/claude-gate-security-prompt-v7.txt) | 9 Dec | Digital gate security: QR passes, walk-ins, early pickup, emergency mode. Superseded. |
| [`claude-gate-device-privacy-prompt-v8.txt`](owner-prompts/claude-gate-device-privacy-prompt-v8.txt) | 9 Dec | School-owned, locked-down gate devices. Superseded. |
| [`claude-master-prompt-v10.txt`](owner-prompts/claude-master-prompt-v10.txt) | 10 Dec | Master prompt replacing v4 to v9: premium polish, every fix, features for officials, 6 stages. About 80 KB. |
| `10k-websites-skill.zip` (not copied) | 14 Dec | A guide for building cinematic scroll-driven websites with an AI hero video (Higgsfield) and Hostinger hosting. Used only as ideas. |

I found no "v1" or "v9" prompt file.

## Tuesday 15 December 2026: "add every nessesary feature"
How I read it: build every feature a school app needs that is still missing in the real app. That is step 4 of the plan (accounts and invites, import, undo, picker, hidden roles, translation) plus a new step 4b: school calendar, permission slips, parent and teacher meetings, weekly summary and "send progress", term report card, homework hand-in, staff search, all checked for primary schools.

## Tuesday 15 December 2026: five security features
Owner's words (summary of the full request, kept in the session): add (1) authenticator app 2-step codes with QR, 10 backup codes, required for staff, teachers and admins, optional for parents, and "Remove authenticator" needing password and a current code; (2) "Forgot password?" with Supabase Auth reset emails through custom SMTP with Resend, a branded email and a set-new-password page, never saying whether an email exists; (3) Cloudflare Turnstile on sign-in, sign-up and forgot-password with Supabase CAPTCHA protection; (4) our own lockout: 5 wrong passwords in 15 minutes locks the account for 15 minutes, stored in an RLS-protected table checked by a server function, with admins able to see and unlock; (5) sign out after 30 minutes with no activity with a 1-minute warning, short session tokens, and written Supabase Pro settings for later. Free tools only, keep the design exactly, one feature at a time with tests and owner steps, no real student data.
How I read it: build these in order 1 to 5 on top of what step 3 already built, reusing the existing authenticator screens and CAPTCHA settings. The 30-minute idle sign-out replaces the earlier 7-day family session (decision 22 and Q31) for everyone.

## Tuesday 15 December 2026: stay signed in, Face ID or fingerprint, lost phone
Owner's request (summary): (1) stay signed in on a device until the person taps "Sign out"; remove the 30-minute sign-out for everyone; no Supabase time-boxed or inactivity sessions; the authenticator code only on the first sign-in on a new device. (2) Unlock the app when it opens with the phone's own Face ID, Touch ID, fingerprint or face unlock, falling back to the phone's passcode, and just open if there is none; ask once after first sign-in ("Use Face ID to open ScholarHelm?" or "Use fingerprint…", "Turn on" / "Not now"); a Settings switch; after 3 failures offer "Use passcode" or "Sign in with password"; never store or send biometric data; free tools only. (3) "Devices signed in" in Settings with each device's name, last used date and a "Sign out" button, plus "Sign out of all devices"; admins can sign a staff member out of all devices. Keep the design exactly; build one step at a time; test on iPhone and Android; no real student data.
How I read it: this replaces item 5 of the previous request (30-minute sign-out) and the phone PIN from step 3. Face ID and fingerprint use WebAuthn's built-in phone check (a passkey kept on the device), so no face or fingerprint data ever leaves the phone. The previous request's items 1 to 4 still stand, except that the authenticator code is asked only on a new device.

## Wednesday 16 December 2026: signing permission slips, and what is not done yet
Owner's words, exactly: "okay for the permission slips after they click yes or no there needs to be a section for them to sign digitally and whats not done yet do them"

How I read it: (1) after a parent taps Yes or No on a permission slip, a "Sign" section opens: they draw a signature with a finger or mouse (with a Clear button), type their full name and tick "I am the parent or guardian of <child>". The answer is not sent, and does not count, until it is signed. With a keyboard or screen reader only, the typed name alone is the signature, and the screen says so. The server keeps the answer, the typed name, the drawing, the time and the signer's account; only that family and the class's teachers and the school admin can see it, and the teacher's list shows each signature. A parent can change the answer before the answer-by date only by signing again. (2) "whats not done yet" means the "Not done" list of the last round (`CHANGES-2026-12-16.md`) and the other loose ends written down there: the calendar dots the owner first asked for as "a little green dot", reading Excel (.xlsx) files in the people import, parents and their children in one import file, a downloadable term report (PDF), ways to send set-up codes (a WhatsApp button now, and email that stays off until the owner adds a Resend key), Jamaica's 658 area code, tests for the two functions no test ran (`pin_remove`, `unlock_remove`), and the same signature step in the demo file. Decisions made for the owner are in `OWNER-DECISIONS.md`, section J.

## Wednesday 16 December 2026: some calm colour, neutral and not all over the place
Owner's words, exactly: "okay the file i sent so you can use things from it as example use it to add some colors to this app make sure its neutral and not over the place"

How I read it: "the file i sent" is the design skill in `10k-websites-skill.zip` (14 December, listed above). It is about scroll-video marketing sites, so I take only its colour principles as an example: a palette taken from the subject's own world, named colour roles (canvas, panel, accent, accent hover, accent muted, primary and secondary text), the accent in rare doses, never a pure black or pure white page, one committed direction, and none of the looks that read as "made by AI". "Add some colors" means a little colour on top of the look the owner approved (the "B and C mix" with the V14 luxury and iOS finish), not a new design: layout, logo and spacing stay exactly as they are. "Neutral and not over the place" means muted, dusty hues at low saturation, one hue per part of the app used the same way everywhere, only on small things (icon chips and small labels), at most about four hues on a screen, no colour blocks and no gradients behind text, and status colours kept for status only. The Night page moves off pure black to a deep tinted off-black. The same change goes into the demo file. Details and the palette: `docs/design/COLOUR-V16.md`; decisions 88 to 95.

## Wednesday 16 December 2026: the app is still white and blank
Owner's words, exactly: "and the app is still white and blank"

How I read it: the V16 colour went in at whisper level, so on a phone the app still reads as white and grey. The owner still wants it neutral and "not over the place", so the answer is not more hues but the same hues made clearly visible where confident colour belongs, as in Apple Health, Apple Fitness, Revolut and Airbnb: solid colour on the round actions and the role chips on "Who are you?", a soft coloured wash behind the logo on the sign-in screens, icon chips you can see, a light tint on the summary cards on Home, and the selected tab on a solid pill. Layout, spacing, the logo, the black hero with its gold rim, the demo label and the status colours stay as they are; every word stays at 4.5:1 or better and no text sits on a gradient. The same change goes into the demo file. Details and the palette: `docs/design/COLOUR-V17.md`; decisions 96 to 102.

## Wednesday 16 December 2026: the map like Apple Maps and Google Maps
Owner's words, exactly: "the map, it's a bit okay, but I want it to look more like how you have Apple Maps and Google Maps. I already have the full scale of the Jamaica map and all of that, but I just want it to look like how it would look like on the Apple Map with or the Google Maps, with everything still in place, and you can see routes and all of that with the buses."

How I read it: keep our own map of Jamaica (the demo's drawing from the bundled data, and the real app's free OpenStreetMap tiles), free and working without new services, and restyle it so it reads like a modern phone map: calm land and sea colours with a Night version, a clear road order (highways in orange and yellow, other roads white), fine dashed parish lines, labels with a halo that do not overlap, the bus route as a thick blue navigation line with arrows, stops as white dots with blue rings, your school as a round pin, your zone in translucent blue, and round glass buttons with a scale bar. Not their logos or branding. Everything that works stays: parish rules, zones, alerts, the sheet, follow mode and Reduce Motion. "With the buses" I read as the bus routes and stops; a live bus position stays off until the buses have GPS trackers (decision 48), with the marker styled ready for then. Details: `docs/CHANGES-2026-12-16.md` (V18) and the pictures in `docs/design/map-v18/`.

## December 2026: screens that open out of what you tapped, and a back button everywhere (V20)
Owner's words, exactly: "Okay, so for the animation part, you can use the file that I sent as a reference. But I want one, for example, when you click the parent and you click back, it doesn't just go back automatically. When it goes back, it shows where I was coming from. For example, it would just zoom back out, and the parent would just like it will just look good for all of them. So, like for example, if I click student, it will show the student expand and just cover the whole screen. And when I click back, oh no, I need a back button for all rows. So do all of that for me." Then, after seeing it in the demo: "Add to real app", and "EVERYTHING IM DOING YOU ADD TO THE APP".

How I read it: a card you tap grows into its screen, and going back by any route shrinks the screen back into that card on the screen you came from, scrolled where you were; "a back button for all rows" means a back button on every inner screen (I heard "rows" as "screens"). Reduce Motion skips the movement and keeps the button. "Everything I'm doing" means every change made in the demo also goes into the real app: here V20, and the V19 light that was paused half-way. Details: `docs/CHANGES-2026-12-23.md`; decisions 103 to 109.

## Friday 25 December 2026: "function as if the app is live", at the school you pick
Owner's words, exactly: "I need everything to function as if the app is live. So I don't need to see no demo high school or anything. I need to see the school that the student has selected that they attend, and the the parent sees let's say bus road. So like if the students like they're from Westmoreland, the bus route automatically should just uh, map out to Westmoreland. Simple, like use your brain, use the file that I send for everything that an app will need, every function, everything that this app will need. Just do it and stop fucking around."

Earlier the same day: "How am I supposed to know that it's the way that it should be if I can't see everything I needed on the demo app now, so I can change it before the app goes live".

How I read it:
- The preview shows no made-up school. Every role uses the real school picked in "Find your school".
- The bus routes are built on real roads in that school's parish.
- Every function in the owner's spec files and the real app should work in the preview the way it will in the live app.

Done and not done, function by function: `DEMO-COVERAGE.md`. Changes: `CHANGES-2026-12-25.md`.

## Friday 25 December 2026: the master prompt for the App Store and Google Play, Stage 1 answers and Stage 2
The owner sent a new master prompt, `scholarhelm-master-prompt-dec25.txt`, with the words "MAKE NO MISTAKE". It works in stages (0 to 9) and asks for a stop after each one. The full text, word for word, is at the end of this section.

Owner's answers to the two Stage 1 questions, exactly:

"1. Keep Bus Driver and Gate Security hidden on "Who are you?" for launch.
2. Keep "Ideas not in the app yet" hidden for launch.
3. Keep my real logo on the welcome screen, and make sure the other helper finishes cleanly before you edit so nothing clashes. Go ahead with Stage 2."

How I read it:
- Bus Driver and Gate Security stay hidden on "Who are you?" in the preview and in the real app (decision 123).
- The preview-only tools stay behind the one Settings row "Ideas not in the app yet"; none of them is in the real app (decision 124).
- The welcome screen keeps the real ScholarHelm JA logo picture as it is, with nothing painted behind it (decision 125).
- "The other helper finishes cleanly": before any edit I checked that no other session was still changing the repository (no uncommitted changes, no running test or build) and started from the last pushed commit.
- Stage 2 only ("Clean, professional design"). Stage 3 and later wait for the owner to say "next".
- Stage 2 replaces the V19 moving colour light the owner asked for on 16 December (decisions 103 to 107 and the demo's V19 layer): the page is now one flat colour. The frosted cards, the glass tab bar and the V20 open-and-close motion stay.
- As always, every change goes into the real app as well as the preview (decision 109).

Done: `CHANGES-2026-12-25-stage2.md`; decisions 123 to 133 in `OWNER-DECISIONS.md`; pictures in `design/v23/`.

The master prompt, word for word:

```text
SCHOLARHELM JA - MASTER PROMPT (25 DECEMBER 2026)
Make the attached ScholarHelm JA app launch-ready for the Apple App Store and Google Play.

HOW TO USE THIS PROMPT
- Attach the ScholarHelm JA file (the single 11 MB .html file titled "ScholarHelm JA") together with this prompt.
- Work through the stages in order. At the end of each stage, stop, list what you changed and what you tested, and wait for me to say "next" before starting the next stage. Do not skip stages and do not half-build a stage.
- If you cannot finish a stage in one reply, stop at a clean point, say exactly where you stopped, and continue from there in the next reply.

======================================================================
STAGE 0 - READ THIS FIRST: WHAT THE FILE IS, AND THE RULES
======================================================================

WHAT THE FILE IS
The attached file is a single-file web app (plain HTML, CSS and vanilla JavaScript, no framework, no build step). It is the ScholarHelm JA preview, latest version (its code has sections marked V20, V21 dated 25 December 2026 and V22). It is NOT an Expo, React Native or Capacitor project yet. Everything lives in one file:
- one main <style> block (about 405 KB of CSS) holding the design tokens;
- one early <script> (the bundled QR-code library "qrcode-generator 1.4.4");
- six embedded JSON data blocks:
  - <script type="application/json" id="d-SCHOOL_DIRECTORY">  - 346 schools from OpenStreetMap (name, parish, type, lat, lng);
  - <script type="application/json" id="d-JM_GEO">            - Jamaica coastline and the 14 parish borders (geoBoundaries, CC BY 4.0);
  - <script type="application/json" id="d-NE_HIGHWAYS">       - main highways (Natural Earth, public domain);
  - <script type="application/json" id="d-OSM_ROADS">         - every road in all 14 parishes from OpenStreetMap;
  - <script type="application/json" id="d-STREET_LABELS">     - street names with positions;
  - <script type="application/json" id="d-ROAD_ROUTES">       - bus route shapes along real roads;
- one main <script> (about 14,400 lines) holding all app logic and demo data.
The page body is only: <header>, <div class="aurora">, <main id="view" class="view">, <nav class="tabbar" id="tabbar">, <div class="banners" id="banners">. Every screen is drawn by JavaScript into #view.

Key names in the code you will work with (use these exact names, do not invent new files or paths):
PARISHES, PARISH_ISO, SCHOOLS, SCHOOL_DIRECTORY, EXTRA_SCHOOLS, MOE_WML, WML_CONFIRMED, CONFIRMED, HOME ("dhs"), PRIM_SCHOOL ("dps"), "DWH", schoolById(), lvApply(), lvLL(), lvBuildRoutes(), lvRoutesFor(), lvSetMain(), buses, ROAD_ROUTES, makeMap(), map18Prep(), JM_GEO, OSM_ROADS, ROLES, tabsFor(), views, securityHtml(), devicesHtml(), reverify(), idleLimit(), AU_PW, auHash(), auPwOk(), auSession(), auTotp(), auTotpOk(), auAfterPassword(), bioName(), navigator.credentials (passkeys), V22_IDEAS, myDataExport().

RULES YOU MUST FOLLOW (these are my decisions; do not change them)
1. Free tools only. No Higgsfield, no paid map services, no paid APIs, no paid Supabase plan. Do not sign up for, buy or register anything.
2. No real student data until a Jamaican attorney has reviewed the app. Use only the invented demo data already in the file, and keep the visible "Demo data - not real" label.
3. Keep my app's identity: the ScholarHelm JA name, the logo, the screen layout, the navigation and the sign-in flow stay. Improve the finish and fix functions; do not replace the app with a different design.
4. Design must be simple, professional, clean and excellent. No "AI slop": no multi-colour gradient backgrounds, no rainbow badges, no glowing blobs.
5. Map privacy (my decision of 10 December): a parent sees only their own child's school or schools on the map; a student sees only their own school; staff, drivers and gate officers see only their own school. Never show all schools at once.
6. Everything must correspond: parish -> school -> the school's real position on the Jamaica map -> that school's bus routes -> attendance -> teacher reports -> what the parent sees.
7. Sign-in and security (my decisions of 15 December):
   - People stay signed in on a device until they tap Sign Out. No inactivity sign-out, no time-boxed sessions.
   - The authenticator code is asked only on the first sign-in on a new device.
   - Face ID or fingerprint unlock uses the phone's passkeys, falling back to the phone's passcode.
   - Settings has "Devices signed in" and "Sign out of all devices".
   - Authenticator app (TOTP, e.g. Google Authenticator) is required for staff and admins, optional for parents.
   - Password reset by email through Supabase Auth with Resend SMTP (free).
   - Cloudflare Turnstile robot check (free) on sign-in, sign-up and password reset.
   - Lockout after 5 wrong passwords in 15 minutes, built in the app; an admin can unlock the account.
8. Never invent facts, school coordinates, registration numbers or legal claims. Anything unknown is written as [Owner to fill in: ...].
9. ScholarHelm is meant to be a real native app on phones, not only a web page. Keep the web app as the single source, and prepare a native wrapper (Stage 8).

======================================================================
STAGE 1 - AUDIT AND CONFIRM (change nothing yet)
======================================================================
Open the attached file and confirm or correct each finding below. Reply with a numbered list: "confirmed", "not found", or "different: ...". Do not edit the file in this stage.

Already found by inspection (25 December 2026):
A. Stack: single-file HTML/CSS/JS preview. No package.json, no native project, no app icons for stores, no splash screen, no bundle ID.
B. Roles: Parent, Student, Teacher, Bus Driver, School Admin, Gate Security, plus primary-school versions (pparent, pteacher, padmin). The "Who are you?" screen hides Bus Driver and Gate Security with this CSS rule: .role-card[data-role="driver"], .role-card[data-role="security"] { display: none !important; }. The Test Accounts sheet only offers parent, student, teacher and admin.
C. Schools: after the lists are merged, 1,328 schools are visible across all 14 parishes (St. Andrew 216, St. Catherine 171, Clarendon 126, St. James 110, St. Elizabeth 103, St. Ann 101, Manchester 92, Westmoreland 81, St. Mary 70, St. Thomas 62, Portland 56, Kingston 51, Hanover 46, Trelawny 43). Sources: OpenStreetMap directory (346), Ministry of Education Westmoreland list (MOE_WML), EXTRA_SCHOOLS (52), WML_CONFIRMED and CONFIRMED.
D. Coordinates: 1,325 of the visible schools have lat/lng. Two Westmoreland primaries have no pin: "Cairn Curran Primary" and "Chantilly Primary". 136 schools are marked approximate (approx: true). Some names are messy, e.g. "port Antonio infant", "Pre-School", "time and patience basic school". 24 entries have type "unknown" (institutes, special schools, a school of architecture).
E. Map: a real map of Jamaica drawn on a <canvas> from the bundled coastline, parish borders and OpenStreetMap roads (makeMap(), map18Prep()). It is not Google Maps, Leaflet or map tiles, it works offline, and it costs nothing. Tested: choosing Westmoreland -> High school -> Little London High shows Little London High at its real position (18.25863, -78.21751) with its streets and route. Only the child's own school is drawn (the code that would draw other schools is disabled).
F. School slots: the demo people belong to three slot schools, HOME "dhs", PRIM_SCHOOL "dps" and "DWH". lvApply() copies the picked real school's name, parish and position into the slot, and lvBuildRoutes() builds bus routes along real roads into that school. Tested: both Little London High routes end at the school's coordinates.
G. Bus stop names are generated and can read badly, e.g. "Little London square", "Little London (3)", "No.51b, 2C, St. Pauls, Little London".
H. Student ID numbers do not follow the picked school: with Little London High (Westmoreland) picked, the demo students still have IDs starting "STA-001-26-..." (St. Andrew). The school code shown at sign-in is correct ("LLH-WML").
I. Parent home lists a child "Tia, Grade 9, Not on the app yet", but the Bus tab shows "Bus 9 - Tia", and the Attendance tab shows Tia Williams 9A with attendance. These disagree.
J. Sign-in is simulated on the phone only (localStorage). There is no server. Passwords are kept with a weak non-cryptographic hash: auHash() is a djb2-style hash. Every test account uses one password written in the code: AU_PW = "ScholarHelm-2027-JA".
K. Already working in the preview: email + password sign-in, Show/Hide, Caps Lock warning, "Shared computer, don't save", lock after 5 wrong tries for 15 minutes, admin "Locked accounts" with "Remove the Lock", forgot password by emailed link (a "Test Inbox" stands in for real email; link works once for 15 minutes), set-up codes, real TOTP authenticator with QR code and 10 backup codes, stay signed in until Sign Out, "Devices signed in", Face ID / fingerprint via passkeys (simulated in the preview), re-check before counselling and child-protection records.
L. Missing for launch: Cloudflare Turnstile (not in the code), real reset emails (Resend), a real backend (Supabase), push notifications, in-app account deletion (there is "Ask to delete my information" and myDataExport(), but no delete-account action), a hosted privacy policy page.
M. Design: the page background is a multi-colour wash. html::before paints four radial glows: --v19-glow-green rgba(38,140,92,.49), --v19-glow-gold rgba(232,172,60,.58), --v19-glow-teal rgba(40,136,150,.40), --v19-glow-clay rgba(204,112,72,.34) over --v19-canvas #ece6db, slowly drifting (v19-drift, 70s). .aurora adds three more drifting colour blobs on sign-in screens (blue tint, purple #af52de, orange #ff9f0a). Parish badges each have a different colour (PARISH_COLORS, 14 colours). Role icons and home shortcut circles use different colours (orange, teal, dark, gold).
N. V22 moved many tools into Settings > "Ideas not in the app yet" (Assistant, Brain Break games, Past papers, Front gate for admins, Billing, Transport and others), labelled "the real app does not have them".

Then ask me nothing except these two questions at the end of Stage 1:
1. Should Bus Driver and Gate Security be shown again on "Who are you?" (I asked for a digital gate system before), or stay hidden?
2. Should the tools under "Ideas not in the app yet" stay hidden for launch?

======================================================================
STAGE 2 - CLEAN, PROFESSIONAL DESIGN (keep layout, logo and flow)
======================================================================
Goal: the same screens, logo, layout and sign-in flow, with a calm, premium finish. Remove the multi-colour backgrounds.

Keep these existing tokens and patterns (they already look like a well-made phone app):
- Type: --font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", system-ui, sans-serif; rounded numerals with --font-round; --mono for codes. Large titles 34px bold, section titles 22px, body 17px, footnotes 13px. Letter-spacing -0.01em.
- Neutrals now used by the later design layers: ink #0f1419, secondary text #536471, tertiary #8b98a5, lines #eff3f4, grouped background #f7f9f9; dark mode ink #e7e9ea.
- Brand green already in the file: --v13-accent #0b6b4f (dark mode #3ccf8e). Use this ONE accent for primary buttons, selected tabs, links and focus rings. Status colours only for meaning: green = present/good, orange = late/warning, red = absent/urgent.
- Cards: inset grouped lists, .card radius 12px (later layers use --r-card 20px on large cards), rows min-height 48px, 0.5px separators var(--sep), pressed rows turn grey (var(--press) #d1d1d6, dark #3a3a3c) with no shrinking.
- Glass only where it helps: the floating tab bar (.tabbar, backdrop-filter saturate(180%) blur(24px), radius 999px) and the scrolled top bar. Keep it subtle.
- Motion tokens already in the file: --ease: cubic-bezier(0.32, 0.72, 0, 1); --spring: cubic-bezier(0.34, 1.36, 0.64, 1). Durations mostly 0.15s to 0.5s. Tab thumb slides with 0.5s var(--spring). Entrances: fadeUp, rise, rowIn, pop.

Changes:
1. Replace the multi-colour page background (html::before glows) with one flat, slightly warm neutral: light #f5f5f3, dark #0f1412. Remove the v19-drift animation.
2. Remove the .aurora drifting colour blobs on the sign-in and welcome screens. Use the same flat background.
3. Parish badges: one neutral style for all 14 parishes (soft grey fill, ink text), not 14 colours.
4. Role icons and home shortcut circles: one accent (the brand green) or neutral, not a different colour per item. Keep each icon's meaning.
5. The app icon on the welcome screen: no blue-to-purple gradient behind it; show the real ScholarHelm JA logo as it is.
6. Keep Day and Night modes and Automatic. Check contrast: body text at least 4.5:1, large text and control borders at least 3:1.
7. Do not add decorative gradients, glows, particles or 3D effects.

======================================================================
STAGE 3 - MOTION AND MICRO-INTERACTIONS
======================================================================
Make motion feel smooth and expensive, never busy. Use the motion rules below on every screen:
1. Nothing snaps. Every appearance, hover, press and state change eases. Use only the two curves: --ease cubic-bezier(0.32, 0.72, 0, 1) for movement and fades, --spring cubic-bezier(0.34, 1.36, 0.64, 1) for small pops (tab thumb, checkmarks, badges).
2. Screen changes: the new screen fades and rises 8-10px over about 0.3s with --ease; going back reverses it. Keep the current "screens open from what you tapped, and close back into it" behaviour (V20).
3. Lists and cards on first open: children arrive in order with 40-60ms stagger, max 6 items staggered. After the entrance finishes, remove the stagger delays so later taps are not delayed.
4. Press feedback: rows highlight grey while pressed; buttons scale to 0.97 over 0.12s and return with --spring.
5. Numbers (attendance %, marks): count up once over about 0.6s when first shown. Rings and progress bars draw once.
6. Sheets slide up from the bottom with --ease and the dim fades in; swipe down to close.
7. Animate only transform and opacity.
8. Bottom sheets, banners and the tab bar must respect the phone's safe areas.
9. Reduced motion: when the phone asks for reduced motion, or Settings > Reduce Motion is on, show final states at once, stop looping animations, and keep layout positions correct. React live if the setting changes.
10. Pause looping animations when the app is in the background.

======================================================================
STAGE 4 - PARISH, SCHOOL AND THE REAL JAMAICA MAP
======================================================================
1. Keep the bundled real Jamaica map (canvas drawn from d-JM_GEO coastline and parish borders, d-OSM_ROADS roads, d-STREET_LABELS names). It is free, works offline and needs no Google Maps billing. Do not add Google Maps.
2. If you add a tile map instead, use only free options: MapLibre GL JS (open source) with OpenFreeMap tiles, or Leaflet with OpenStreetMap tiles, always showing "© OpenStreetMap contributors". Keep the offline drawn map as the fallback when there is no signal. Ask me before switching.
3. Flow: "Find your school" -> parish -> Primary or High school -> school. The chosen school becomes the school everywhere: header, home, attendance, reports, messages, bus.
4. Map: when a parent, student or staff member opens the map, it opens centred on their own school's real coordinates, at street zoom, with that school's name. Pinch to zoom out shows the parish and then the island. Only that school is shown (rule 5 in Stage 0). A parent with children at two schools can switch between those two schools only.
5. Parish selection must match: the school list for a parish shows only schools whose parish is that parish (Kingston and St. Andrew together only where the data already treats them as the Corporate Area). Choosing a parish never shows a school from another parish.
6. Coordinates clean-up, without inventing positions:
   - List the schools with no pin (Cairn Curran Primary, Chantilly Primary) and show them in the list without a map pin, marked "Location not confirmed". Do not guess a position.
   - Mark approximate pins (approx: true) as "Approximate location" on the map.
   - Fix capitalisation and spelling of messy names only when the correct name is clear; otherwise list them for me.
   - Hide entries with type "unknown" that are not schools (for example "Caribbean School Of Architecture", "Institute of Management Science") from parent and student school pickers, and list them for me.
7. Keep the map credits: "Roads © OpenStreetMap", "Borders: geoBoundaries (CC BY 4.0)", "School list and locations © OpenStreetMap contributors and the Ministry of Education school list."

======================================================================
STAGE 5 - BUS ROUTES
======================================================================
1. Bus routes belong to one school. Every route shown to a parent, student or driver must be a route of that person's school, in that school's parish, ending at that school's coordinates.
2. Keep lvBuildRoutes(), which routes along real roads into the school. Make sure routes never jump across water or cut through blocks; if a generated route does, rebuild it from the road graph.
3. Stop names must be readable: use the road or place name and the district, e.g. "Little London Main Road, Little London". Remove generated names like "Little London square", "Little London (3)" and address fragments like "No.51b, 2C, St. Pauls, Little London". If no good name exists, use "Stop 1", "Stop 2" and so on.
4. Driver: Start run, tick students on and off, report delay, end run. Parents of children on that bus see the bus move along the route and get the on-board, off-board and arrived alerts. In the preview the bus may still move by itself, clearly labelled as demo.
5. A child with no bus sees no Bus tab and no bus information.

======================================================================
STAGE 6 - ATTENDANCE, REPORTS, MESSAGES AND NOTIFICATIONS MUST AGREE
======================================================================
1. One source of truth: a teacher's register (present, late, absent) updates the student's attendance, the parent's Attendance tab and home card, the admin's attendance figures and early warnings. Check the numbers match on every screen for the same child and day.
2. Teacher marks, SBAs and term reports: when a teacher releases a report, the parent and (high school) student see the same marks. Unreleased reports stay hidden.
3. Absence notes: a parent sends a note, the form teacher approves or declines, and the attendance record and the parent's view update.
4. Fix finding I: a child marked "Not on the app yet" must not show a bus or attendance. Either link Tia properly to her school record or remove her bus and attendance entries. Make the rule general for any child.
5. Fix finding H: student ID numbers must start with the picked school's parish code and school number (for Little London High, WML), keeping the Luhn check digit valid. Update every place an ID is shown or used to sign in.
6. Messages: a parent message reaches the right teacher; teacher messages reach the right parents; admin notices reach the chosen audience. Unread counts match the lists.
7. Notifications: in-app banners and the Notifications list show the same events. Real push notifications come in Stage 7 with the backend; until then label them as demo.
8. Primary schools: no student sign-in; parents and class teachers use the app. High schools: students sign in. Keep this rule.
9. Go through every button, tab, link and form in every role. Each must do what it says, show a clear empty state, or be removed. No dead buttons, no "Coming later" on main screens, no crashes.

======================================================================
STAGE 7 - SIGN-IN, SECURITY AND BACKEND
======================================================================
Keep the current sign-in screens and flow. Make them real and safe:
1. Backend: Supabase free plan for accounts and data. Each school's data is separated (row-level security so a user only reads their own school's records, and parents only their own children). Put the Supabase URL and public anon key in config; never put secret keys in the app.
2. Passwords: handled only by Supabase Auth. Remove the weak auHash() password storage and the shared AU_PW from any build meant for the stores. Test accounts for store review are created in Supabase and given to the reviewer in the review notes, not shown inside the app.
3. Stay signed in: keep the session on the device until the person taps Sign Out. No inactivity sign-out.
4. New device: ask for the authenticator code (staff/admin always; parents only if they turned it on) only the first time on a new device. Then the device is remembered.
5. Face ID / fingerprint: after first sign-in, offer to lock the app with the phone's Face ID or fingerprint (passkeys / device biometrics), falling back to the phone's passcode. Label it correctly per phone (bioName()).
6. Settings > Security: "Devices signed in" list and "Sign out of all devices". Password reset signs out other devices.
7. Authenticator app: TOTP set-up with QR code, set-up key and backup codes. Required for staff and admins, optional for parents.
8. Password reset: Supabase Auth reset email sent through Resend SMTP (free). Replace the "Test Inbox" in store builds.
9. Cloudflare Turnstile on sign-in, account set-up and password reset.
10. Lockout: 5 wrong passwords within 15 minutes locks the account; admin sees it under People and accounts > Locked accounts and taps "Remove the Lock".
11. Gate Security: school business must not live on guards' personal phones; gate officers use the school's gate device and see only gate information for their own school.
12. Privacy: keep the privacy notice and consent screens. Add "Delete my account" in Settings (needed by the stores), which sends a deletion request and signs the person out. Data export stays.
13. Until the attorney review is done, the backend holds invented demo data only.

======================================================================
STAGE 8 - APP STORE AND GOOGLE PLAY READINESS
======================================================================
1. Wrap the finished web app as a native app with Capacitor (free, open source). Create the native projects, set the app name "ScholarHelm JA" and bundle ID [Owner to fill in: e.g. com.stevenscalesolutions.scholarhelmja].
2. Icons: iOS 1024x1024 app icon and Android adaptive icon, made from the ScholarHelm JA logo. Splash screen: logo on the flat background (#f5f5f3 light, #0f1412 dark).
3. Permissions: ask only for what is used, each with a clear reason text: location (bus driver sharing the bus position during a run; optional "find my parish"), camera (only if a feature uses it), notifications, Face ID. No permission prompts on first launch without explanation.
4. iOS builds need a Mac with Xcode, or a cloud build service. Android builds an .aab for Google Play. Give exact commands.
5. Store listings: app description, keywords, screenshots for required phone sizes, support URL, privacy policy URL (a public web page, e.g. on stevenscalesolutions.com) [Owner to fill in: URL].
6. Apple privacy details and Google Play Data safety form: list what the app collects (account email, student records, attendance, bus location) truthfully.
7. Review notes: demo sign-in details for each role, and a note that all data is invented.
8. Test on a real iPhone and a real Android phone: first launch, parish -> school, every role, map, bus, attendance, sign-out, Face ID, offline.
9. No crashes, no placeholder text, no broken images, no dead buttons.

======================================================================
STAGE 9 - FINAL REPORT
======================================================================
Give me:
1. A list of every change, by stage.
2. A test table: each role, each main screen, pass or fail.
3. The parish -> school -> map -> bus -> attendance -> parent view check for at least three schools in three different parishes (for example Little London High in Westmoreland, a Kingston school and a St. Ann school).
4. What is still needed from me: Apple Developer and Google Play accounts, Supabase, Resend, Cloudflare Turnstile keys, privacy policy URL, attorney review.
```

## Friday 25 December 2026: Stage 3 go-ahead ("start")
The owner's words, exactly: "start".

How I read it: start Stage 3 of the master prompt above, "MOTION AND MICRO-INTERACTIONS", and only Stage 3. Stage 4 and later wait for the owner to say "next". The look of Stage 2 (flat page, one green accent, neutral badges, the real logo), the layout, navigation and sign-in flow stay as they are. As always, every change goes into the real app as well as the preview (decision 109).

Done: `CHANGES-2026-12-25-stage3.md`; decisions 134 to 144 in `OWNER-DECISIONS.md`; frame pictures in `design/v24/`.

## Saturday 26 December 2026: Stage 4 go-ahead ("next")
The owner's words, exactly: "next".

How I read it: start Stage 4 of the master prompt above, "PARISH, SCHOOL AND THE REAL JAMAICA MAP", and only Stage 4. Stage 5 (bus routes and stop names) waits for the owner to say "next". The bundled offline map stays (no Google Maps, no switch to tiles). The Stage 2 look and Stage 3 motion, the layout, navigation and sign-in flow stay as they are. As always, every change goes into the real app as well as the preview (decision 109).

Done: `CHANGES-2026-12-26-stage4.md`; decisions 145 to 156 in `OWNER-DECISIONS.md`; pictures in `design/v25/`.

## Saturday 26 December 2026: the final locked design prompt (replaces the master prompt from Stage 4 on)

The owner sent this prompt with the words "follow this to the end". It is kept here word for word. The four reference images it names (screen-1-home.png, screen-2-map.png, screen-3-progress.png, scholarhelm-final-design.png) were not attached yet.

```text
SCHOLARHELM JA — FINAL LOCKED DESIGN + BUILD PROMPT (updated 25 Dec 2026)

You are finishing ScholarHelm JA, the Jamaican school app in my GitHub project. I have approved the final visual direction. Build exactly this design. Do not invent a new look, do not bring back old styles, and do not redesign anything that is not listed here. I do not want to redo this, so follow every rule below exactly.

Reference images (I will attach them): screen-1-home.png, screen-2-map.png, screen-3-progress.png, and scholarhelm-final-design.png. These images and this text match. If you ever think they disagree, stop and ask me before changing anything.

======================================================================
HOW TO WORK
======================================================================
- Work in checkpoints. Do ONE checkpoint, run the existing tests and GitHub checks, show me screenshots of what changed, then STOP and wait for me to say "next".
- Never break existing features or tests. If a change would break a test, fix the code, not the test, unless the test checks an old design or role I replaced here.
- Before Checkpoint 1, make sure any helper work already in progress is finished or merged so nothing clashes.
- Use free tools only. No Higgsfield. No paid services.
- Use demo data only. No real student data until an attorney has reviewed the app.
- Never invent facts, school data, or numbers. If something is unknown, leave a clear TODO and tell me.

======================================================================
CHECKPOINT 1 — AUDIT (check only, change nothing)
======================================================================
List what the real app already has and what is missing against this prompt: Apple fonts, design tokens, the three parent screens, solid grading colours, registration status, grade tracking, the Apple Maps-style flight-tracker bus map, My Bus Zone adjustable radius alert, Settings bus toggle, and bus_positions, map privacy, missing pins, bus stop names, student IDs, Tia status, Delete my account, privacy policy page, Capacitor iOS/Android setup. Then stop.

======================================================================
APPLE FIRST: FONTS, MOTION, FEEL
======================================================================
- Platform: Apple / iPhone first, for Apple users and Apple distribution. Android must match.
- Fonts: use ONLY the Apple system font stack everywhere:
  -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif
  NO serif fonts anywhere (no Fraunces, no Newsreader, no Georgia).
- Headlines ("Safe in class", "3:15 PM", "82%"): SF Pro Display, font-weight 700, tight tracking (-1.2px to -2.6px).
- Body and labels: SF Pro Text, weights 400–600.
- Numbers, times and percentages: tabular figures (font-variant-numeric: tabular-nums).
- Motion: Apple-style spring physics and smooth iOS transitions, easing cubic-bezier(0.32, 0.72, 0, 1). Sheets slide up like iOS sheets. Arcs and rings fill once on open with a spring. Respect Reduce Motion.
- Haptics: use Capacitor Haptics for light feedback on key taps (tab changes, selecting a bus, "Notify me", sign in success).
- Safe areas: respect env(safe-area-inset-top/bottom), the Dynamic Island and the home indicator on every screen. 44pt minimum touch targets. iOS-style sheets and switches.

======================================================================
DESIGN TOKENS (locked)
======================================================================
Light mode colours
- Warm ivory canvas: #FAF8F3 (Progress uses #F8F5EE)
- Morning sunlight at top of Home: #F6DFB0, fading through #FBF4E4 into #FAF8F3
- Ink (main text): #131614
- Secondary text: #6B665B to #8A8272
- Brand emerald (buttons, pins, selected route, active tab): #0D5C43
- Status green (Apple green): #168A5F
- Warm gold accent: #C9973A / #D9B25A (rings around avatars, note accent bar, arc ticks, sun orb). Gold is decoration only, never a grade colour.
- Soft sage: #E7F0EC
- Hairlines: rgba(60,48,20,0.07)

Dark mode colours (keep the same layout)
- Canvas #0B0D0F, surfaces #14171B, ink #F3F5F7, secondary #8B949E, brand emerald #34D399, gold stays #D9B25A.

Shape and depth
- Cards: radius 24–26px. Sheets: radius 32–34px. Pills: fully rounded.
- Card shadow: inset 0 1px 0 rgba(255,255,255,0.95), 0 22px 46px rgba(90,66,20,0.14), 0 4px 10px rgba(70,56,24,0.06)
- Liquid Glass (dock, top pills, map sheet):
  background: linear-gradient(180deg, rgba(255,255,255,0.62), rgba(255,252,244,0.40));
  backdrop-filter: blur(26px) saturate(1.7);
  border: 1px solid rgba(255,255,255,0.75);
  box-shadow: inset 0 1.5px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(255,255,255,0.45), inset 0 0 18px rgba(255,255,255,0.35), 0 18px 40px rgba(60,44,14,0.18), 0 3px 8px rgba(60,44,14,0.08);

Never use: multicolour or neon purple/blue gradients, glowing background blobs, rainbow parish badges, stacked 5-box dashboards, badges and pills everywhere, gradients on any progress ring, arc or grade bar.

======================================================================
SOLID COLOUR GRADING RULE (Green → Orange → Red, NO gradients)
======================================================================
Whatever percentage a ring, arc or bar is at decides its ONE solid colour. No green-to-yellow or any other gradient on rings, arcs or bars.

Default bands (school admins can change the percentage cutoffs in school settings):
- 75%–100% = Good: solid Apple Green, #168A5F light / #30D158 dark
- 55%–74% = Watch: solid Apple Orange, #E07A16 light / #FF9F0A dark
- Under 55% = Support: solid Apple Red, #D6362B light / #FF453A dark

Use one shared function for every grade, average, ring, bar and status colour. Never hardcode colours per screen.

Apply consistently to:
- The Progress ring (its colour = the colour of the percentage shown inside it) and subject bars, for parents and students
- Teacher gradebook and mark entry
- Weak-area flags and "needs support" lists
- Report cards
- Attendance health: same three bands on attendance percentage (admins can set separate attendance cutoffs)

Registration status colours:
- Present / On time = Green
- Late = Orange
- Absent = Red

Always show the number and, where helpful, a word (Good / Watch / Support, or Present / Late / Absent) next to the colour, so colour-blind users can still read it.

======================================================================
ONE LIVING CENTREPIECE PER SCREEN
======================================================================
Every screen has ONE main visual, lots of open space, and hides secondary detail until tapped.

SCREEN 1 — PARENT HOME: "The Living School Day" + live registration
- Background: warm Jamaican morning sunlight at the top (#F6DFB0) melting into ivory, with very faint leaf silhouettes behind the arc.
- Header: small glass pill "Little London High" on the left; glass pill with avatar "JR" (gold ring around the avatar) and "Jayden · Gr 10" on the right.
- Centrepiece: the School Day Arc, a semicircle from 7:48 AM (left) to 3:15 PM (right), with small gold/ivory ticks and a recessed groove track. The progress part of the arc is ONE solid Apple green #168A5F up to the current time. A tactile golden sun orb with a soft halo sits at the current time, labelled with the time (e.g. 10:15 AM).
- Inside the arc: a small pill "● PRESENT · ON TIME · 7:48 AM" in green, then "Safe in class" in large bold SF Pro, then "Mathematics · Room 12", then "All clear today". The headline must never touch the arc.
- Live registration status on Home, always clear:
  - Present / On time: green pill, with check-in time
  - Late: orange pill, with arrival time
  - Absent: red pill
  - Before arrival, checked out, and no school today: calm neutral states
  Each state changes the pill, the headline and the arc calmly.
- One floating glass card near the bottom: gold left bar, "Ms. Brown · English", time, the note text; footer row "Bus 9 · Departs 3:15 PM · On time ›" on a pale emerald strip.
- Bottom dock: floating Liquid Glass pill with 4 tabs: Home, Map, Progress, Notes. Active tab in a soft translucent emerald capsule.

SCREEN 2 — LIVE MAP: flight-tracker style school buses (NO separate Bus Driver app)
- There is no Bus Driver app and no Bus Driver role. Buses will carry hardware GPS trackers (supplied by government/schools) that send live coordinates to the app.
- Store live positions in a Supabase table bus_positions (bus id, route, latitude, longitude, heading, speed, updated_at) and stream updates with Supabase Realtime. In demo mode, show realistic moving Jamaican school buses travelling along the real OSM roads.
- The Map tab looks and feels like Apple Maps (clean daylight and dark cartography: warm cream land, crisp white roads with soft casings, gentle terrain, zero clutter) and works like a flight tracker (e.g. Flightradar24): it shows all active school buses across Jamaica on the real bundled OpenStreetMap roads.
- MY BUS ZONE (adjustable pickup radius alert — built for Jamaica's lanes, schemes and districts, instead of fixed bus stops):
  - Parents can drop a private pin where they live or where their child catches the bus (their lane, scheme or main road) and adjust a pickup radius circle with a smooth iOS slider (e.g. 500 m, 1 km, 2 km, 3 km), shown as a soft translucent emerald circle on the map.
  - The moment their selected school bus touches or enters that radius zone, the app triggers an alert ("Bus 9 just entered your zone — time to head out") so parents and students can walk out on time without waiting in the sun or rain.
  - Zone privacy: each family's home/pickup pin and radius belong strictly to their own account (protected by Supabase RLS — never shown to any other parent, student or staff member).
- EASY OFF SWITCH IN SETTINGS:
  - Add a clean iOS toggle in Settings: "School Bus Tracking & Zone Alerts". Families who do not use the school bus can switch it off in one tap, which turns off bus alerts and hides the bus footer row on Home.
- Other active buses appear as smaller, subtle grey bus markers with a small label (e.g. "Bus 4", "Bus 12", "Bus 7").
- Tapping any bus selects it: its marker turns emerald with soft ripple rings, its route is highlighted as an emerald ribbon with a white edge and soft ground shadow, and the bottom sheet shows its live location, stops and ETA.
- Default selected bus in the reference image: Bus 9, route from Little London High to Little London Square.
- School pins follow the Dec 10 map privacy rule: parents see only their child's own school or schools, staff see only their own school. The selected child's school is the deep emerald crest pin with soft halo (Little London High). The destination stop is a small ring (Little London Square).
- Student privacy: never show student names or which child is on which bus to anyone else. Bus markers show only the bus number/route.
- Top: floating Liquid Glass pill "● Bus 9 · Live" with a "Westmoreland" tag.
- One Liquid Glass bottom sheet: large "3:15 PM", "School dismissal · 12 min ride home", route timeline "Little London High" (emerald dot) → "Little London Square" (gold dot), and one solid deep emerald button "Notify me when Bus 9 leaves".
- The dock floats above, Map active.

SCREEN 3 — PROGRESS: grades live, so no surprises on report day
- Purpose: parents and students can track every subject and coursework grade continuously, so they are never surprised on report day, and can see weak subjects and topics (orange/red) and target that material before it is too late.
- Header: "Term 2 · Jayden Reid" left, "Little London High" right.
- Centrepiece: sculpted Term Momentum Ring with recessed track, warm halo behind. Large bold "82%" with "Term average · 6 subjects" underneath. The ring is ONE solid colour based on its percentage: 82% = solid Apple Green #168A5F. No gradient.
- Under the ring: one small legend pill: "● Good · 75%+" (green), "● Watch · 55–74%" (orange), "● Support · under 55%" (red).
- Line: "Up 4% this term · 96% attendance".
- Subject list, no boxes, one rounded bar each, bar and percentage in ONE solid grading colour:
  Mathematics 89% green, English 68% orange, Chemistry 48% red. Tapping a subject opens its coursework, topics and grades, with weak topics flagged in orange/red. Show all 6 subjects on scroll, same style.
- Teacher Spotlight card: cream glass-paper card, round "MB" avatar with gold ring and small gold quote badge, "Jayden led today's class discussion with real confidence." — "Ms. Brown, English".
- Dock, Progress active.

======================================================================
KEEP EVERYTHING ALREADY BUILT AND ALREADY DECIDED
======================================================================
- Keep the real Supabase backend, with each school's records separate and parents seeing only their own children.
- Keep the lock after 5 wrong passwords in 15 minutes, with admin unlock.
- Keep the TOTP authenticator app (required for staff and admins, optional for parents). The code is asked only on the first sign-in on a new device.
- Keep password reset emails through Supabase + Resend.
- Keep the Cloudflare Turnstile robot check.
- Stay signed in: users stay signed in on a device until they tap Sign out. No inactivity sign-out and no time-boxed sessions.
- Face ID / fingerprint unlock through the phone's passkeys, falling back to the phone's passcode.
- Settings keeps "Devices signed in" and "Sign out of all devices".
- Keep my real ScholarHelm logo on the Welcome screen.
- Keep Gate Security hidden on "Who are you?" for launch. Bus Driver is removed completely, because hardware GPS trackers replace it.
- Keep "Ideas not in the app yet" hidden for launch.
- Map privacy rule (Dec 10): maps show only the child's own school or schools, and staff see only their own school.

======================================================================
FIX THESE KNOWN BUGS
======================================================================
- Add the 2 missing Westmoreland school pins: Cairn Curran Primary and Chantilly Primary. Tighten the approximate pins where real coordinates exist.
- Bus stop names: replace messy generated names such as "Little London square", "Little London (3)" and "No.51b, 2C, St. Pauls, Little London" with clean, readable stop names.
- Student ID bug: with Little London High picked, students still show St. Andrew IDs like STA-001-26-0001-1. IDs must use the picked school's code.
- Tia status mismatch: Home says "Not on the app yet" while Bus and Attendance show her as active. Make her status the same everywhere.

======================================================================
APP STORE (iPhone first) AND GOOGLE PLAY
======================================================================
- Wrap the app with Capacitor (free), iOS first, then Android.
- Respect iPhone safe areas, Dynamic Island and home indicator on every screen.
- Add a "Delete my account" flow in Settings (Apple requires it).
- Add a hosted Privacy Policy page/route and link it in the app and store listing.
- App icons and launch screen from my real logo.
- Demo accounts for store review. Demo data only until attorney review.

======================================================================
CHECKPOINTS
======================================================================
1. Audit only (above). Stop.
2. Apple fonts, design tokens, solid grading colours, Liquid Glass dock, light + dark mode, Apple motion and haptics. Stop.
3. Parent Home with the School Day Arc and live registration states (Present / On time, Late, Absent). Stop.
4. Flight-tracker Live Map: all active buses, tap to select, bus_positions + Supabase Realtime, demo moving buses, map privacy rule, no student names; remove the Bus Driver role. Stop.
5. Progress with the solid-colour ring, legend, and Green/Orange/Red subject bars; subject detail with weak topics; apply the grading system to gradebook, reports, weak areas and attendance. Stop.
6. Known bug fixes (pins, stop names, student IDs, Tia). Stop.
7. Delete my account, privacy policy route, safe areas. Stop.
8. Capacitor iOS + Android setup, icons, launch screen, store checklist. Stop.

After each checkpoint: run tests, show iPhone screenshots, list anything you could not do, and wait for "next".
```

## Saturday 26 December 2026: Checkpoint 2 go-ahead ("start", then "Go ahead with Checkpoint 2")
The owner's words, exactly: "start". Then, with the four reference images (screen-1-home.png, screen-2-map.png, screen-3-progress.png, scholarhelm-final-design.png, kept in `design/reference/`): "Go ahead with Checkpoint 2." The owner also sent two Westmoreland pins (Cairn Curran Primary 18.22804, -78.01220; Chantilly Primary and Infant, Lennox Bigwoods 18.21392, -77.97214, both approximate community coordinates until a school admin sets the exact gate pin); they are kept for Checkpoint 6 and not applied yet.

How I read it: do Checkpoint 2 of the final locked design prompt above (Apple fonts, design tokens, solid grading colours, Liquid Glass dock, light and dark mode, Apple motion and haptics), in the real app and the preview, then stop. Checkpoint 3 waits for "next".

Done: `CHANGES-2026-12-26-checkpoint2.md`; decisions 157 to 168 in `OWNER-DECISIONS.md`; iPhone pictures in `design/ck2/`.

## Sunday 27 December 2026: Checkpoint 3 go-ahead ("next")
The owner's words, exactly: "next".

How I read it: do Checkpoint 3 of the final locked design prompt above (Parent Home with the School Day Arc and live registration states: Present / On time, Late, Absent), in the real app and the preview, then stop. Checkpoint 4 (the flight-tracker map) waits for the owner.

Done: `CHANGES-2026-12-27-checkpoint3.md`; decisions 169 to 181 in `OWNER-DECISIONS.md`; iPhone pictures in `design/ck3/`.

## Sunday 27 December 2026: Checkpoint 4 go-ahead ("next") and the owner's choice of buses
The owner's words, exactly: "next".

How I read it: do Checkpoint 4 of the final locked design prompt above (Screen 2, the flight-tracker Live Map, with My Bus Zone, the Settings bus switch, hardware GPS trackers in place of drivers, and the Bus Driver role removed), in the real app and the preview, then stop. Checkpoint 5 (Progress) waits for the owner.

The owner was asked: "Your new prompt says the bus map shows every active school bus across Jamaica. Earlier you said a family should only see buses in their own parish, and your privacy rule shows only the family's own school. Showing every school's buses would let any signed-in parent watch where other schools' buses (with children on them) are, live. Which buses should a family see?" The owner's answer, exactly: "Own school's buses (Recommended)". This replaces "all active school buses across Jamaica" in Screen 2 (decision 182).

Done: `CHANGES-2026-12-27-checkpoint4.md`; decisions 182 to 199 in `OWNER-DECISIONS.md`; iPhone pictures in `design/ck4/`.

## Sunday 27 December 2026: Checkpoint 5 go-ahead ("next")
The owner's words, exactly: "next".

How I read it: do Checkpoint 5 of the final locked design prompt above (Progress with the solid-colour ring, legend and Green / Orange / Red subject bars; subject detail with weak topics; the grading system on the gradebook, reports, weak areas and attendance), with the addendum's Progress parts, in the real app and the preview, then stop. Checkpoint 6 waits for the owner.

Done: `CHANGES-2026-12-27-checkpoint5.md`; decisions 200 to 212 in `OWNER-DECISIONS.md`; iPhone pictures in `design/ck5/`.

## Sunday 27 December 2026: sign in with Google, Apple or email for everyone; no student ID sign-in
The owner's words, exactly: "Up, everyone should have an option that says sign in with Gmail or email, as how every app would have different sign-in options. And please remove to sign up with student ID and all of that."

How I read it: after "Who are you?", every role (Parent, Student, Teacher, School admin) gets the same choices: Continue with Google, Continue with email (email and password, with "Forgot your password?"), and Continue with Apple (the App Store asks for Apple wherever Google is offered). Face ID / fingerprint quick sign-in stays. Sign-in by school code and student number, and the student PIN sign-in, are removed everywhere. Student numbers stay on school records (report cards, fees, SBAs, exports). Accounts are still made by the school only, and Google or Apple only sign in an email the school has put on an account. A student's email is optional for now.

Done: `CHANGES-2026-12-27-sign-in.md`; decisions 213 to 221 in `OWNER-DECISIONS.md`; pictures in `design/signin-dec27/`.

## Sunday 27 December 2026: physical craft, depth and motion addendum
The owner's text, word for word. During Checkpoint 4 only the Live Map parts were applied (decision 186); the app-wide parts wait for a later checkpoint.

SCHOLARHELM JA — PHYSICAL CRAFT, DEPTH & MOTION ADDENDUM (27 Dec 2026)

Apply these visual, depth, and motion upgrades across the app while keeping ALL locked rules from the 25 Dec prompt intact (Apple SF Pro only, solid Apple Green/Orange/Red rings and bars with NO gradients, Apple Maps-style flight-tracker Live Bus Map, My Bus Zone adjustable radius alert, Settings bus toggle, free tools only, demo data only).

Do NOT treat this as "make it modern" or "make it realistic." Implement these exact engineering rules:

======================================================================
1. STRICT 4-SIZE TYPE SCALE & 8-POINT SPACING GRID
======================================================================
- 8-point grid everywhere: all page padding, card insets, section gaps, and vertical rhythm must use multiples of 8pt (8, 16, 24, 32, 40px), with 4px allowed only for hairline icon-to-label alignment. Nothing cramped, nothing arbitrary.
- Strict 4-size SF Pro type scale across the entire app (cut scattered font sizes down to exactly 4 roles):
  1. Hero (36–44px, SF Pro Display Bold 700, tight tracking -1.5px to -2.2px, tabular-nums): the ONE number or status that matters most on each screen ("Safe in class", "82%", live Bus ETA like "12 min").
  2. Title (20–22px, SF Pro Display Semibold 600, tracking -0.4px): screen headers, sheet titles, section headings.
  3. Body (15–16px, SF Pro Text Regular/Medium 400–500): teacher notes, subject names, bus stop names, settings rows.
  4. Caption (12–13px, SF Pro Text Medium/Semibold 500–600): status pills ("PRESENT · ON TIME"), timestamps, map labels, dock labels.
- Visual hierarchy rule: on every screen, the Hero number or status dominates the upper half with generous open space around it. Secondary stats never compete with the Hero.

======================================================================
2. FULL-BLEED LIVING HERO + Z-AXIS LAYERED GLASS + AMBIENT LIGHT
======================================================================
- Full-bleed edge-to-edge hero on every main screen (zero boxy top headers or stacked white rectangles):
  - Home: full-bleed Jamaican sky canvas behind the School Day Arc that shifts calmly by time of day (warm morning sunlight, crisp midday sky, soft afternoon amber, deep dusk/night in Dark Mode) with subtle slow-drifting atmospheric light.
  - Live Bus Map: 100% edge-to-edge full-screen Apple Maps-style vector map from top status bar to bottom edge, with no boxed map container.
  - Progress: full-bleed calm atmospheric backdrop behind the large solid-colour Progress ring so the ring feels suspended in space, not trapped inside a card.
- Z-axis Layered Glass (floating physical window panes):
  - Float top navigation controls (back, filter, school pill, child switcher) inside compact circular or pill frosted glass buttons over the full-bleed hero.
  - Float the bottom details (Home teacher note + bus strip, Map live bus sheet, Progress subject breakdown sheet) on translucent frosted glass surfaces (backdrop-filter: blur(26px) saturate(1.75)) with a crisp 1px semi-transparent specular edge highlight (rgba(255,255,255,0.75) light / rgba(255,255,255,0.14) dark) and multi-layered soft elevation shadow so every card feels like real physical glass floating above the hero.
- Ambient Light bleed:
  - Let each floating glass surface subtly pick up the warm sunlight, map tint, or calm status glow behind it (soft, low-opacity radial ambient tint behind the frosted layer). Keep the Progress ring, School Day Arc fill, and grade bars 100% SOLID Green / Orange / Red — never put a gradient on the ring or bars themselves.

======================================================================
3. LIVE BUS MAP — PHYSICAL DEPTH, 3D PITCH, SMOOTH MOTION & SUBTLE BLOOM
======================================================================
- Use GPU-accelerated vector map rendering (e.g., MapLibre GL JS with free OpenStreetMap/OpenFreeMap vector tiles, offline-friendly fallback) so all Jamaican schools and live buses render smoothly at 60fps without heavy game engines.
- Subtle 3D camera pitch & atmospheric depth:
  - Support a smooth 3D perspective tilt (around 35°–45° pitch) when following a live bus, with soft horizon haze/vignette at the top edge and subtle extruded building/terrain depth where tile data supports it.
  - Smoothly glide the camera (easeTo / flyTo) when tapping a bus or opening My Bus Zone — never snap/jump.
- Smooth 60fps bus motion:
  - Interpolate each bus marker's latitude, longitude, and heading smoothly between GPS updates from bus_positions so buses glide along real Jamaican roads instead of teleporting.
- Tasteful Emissive Glow / Bloom (physical light, never neon clutter):
  - Active selected bus marker: crisp emerald core with a soft luminous halo and gentle expanding radar pulse ring.
  - Active bus route ribbon: clean emerald path with a crisp white casing and subtle soft glow underneath (extra crisp in Dark Mode).
  - My Bus Zone circle: translucent emerald pickup zone with a soft breathing outer edge when the selected bus approaches, and a crisp pulse + haptic tap when the bus enters the zone.
  - Live status dots ("PRESENT · ON TIME", live bus indicator): subtle breathing glow.

======================================================================
4. TACTILE MICRO-INTERACTIONS & APPLE MOTION "SAUCE"
======================================================================
- Physical press response on every interactive card, pill, and button: subtle scale-down on press (scale(0.975) with spring release cubic-bezier(0.32, 0.72, 0, 1)) paired with light Capacitor Haptics.
- Draggable iOS bottom sheets with detent snap points (collapsed / half / expanded) and rubber-band momentum on Map and Progress, plus a crisp grabber bar.
- Hero entrance animations (play once cleanly on open, respect Reduce Motion):
  - Home: School Day Arc sweeps smoothly to current time, golden sun orb settles with a soft spring, and the Hero status fades up cleanly.
  - Progress: solid-colour Progress ring draws smoothly with a spring while the percentage counts up cleanly in tabular-nums, followed by staggered 40ms entrance of subject rows.
  - Map: bus sheet glides up with spring physics when any bus is tapped; tapping the map dismisses back to collapsed detent.
- Cohesive Apple-grade colour grading:
  - Light mode: warm daylight ivory/alabaster + crisp specular white glass + deep emerald brand accents.
  - Dark mode: deep obsidian canvas + smoked frosted glass with thin specular rims + luminous solid Apple Green (#30D158), Orange (#FF9F0A), and Red (#FF453A) highlights that read like an Apple Watch / Flight HUD at night.

## Owner, 30 December 2026: "Start design pass"

The owner's words, exactly: "Start design pass". This applies the addendum above to every remaining screen and role (the checklist's "App-wide design pass (27 December notes)").

Done: `DESIGN-PASS-2026-12-30.md`; decisions 339 and 340 in `OWNER-DECISIONS.md`; pictures in `design/design-pass/`; the preview's layer v41.

## Monday 28 December 2026: Student Unique QR Code & Instant Parent Linking
The owner's request, in substance (the key points as the owner gave them):

1. **Student:** one permanent, globally unique code made at sign-up (cryptographically random, 10 to 12 letters and numbers, formatted like `SH-8K4M-92QX-7P`, a unique index, scaling to 1,000,000+ students, never expiring). **No camera and no scanner anywhere on the student side.** A "My Parent Code" card in the student's profile: a QR drawn on the phone with a free library, the code text under it, one-tap "Copy code", and a read-only "Linked Parents / Guardians" list.
2. **Parent only:** a built-in QR scanner under "My Children" and from the top-right child switcher "+ Add child" (the camera through the browser or Capacitor, decoded on the phone with free tools; an iOS-style viewfinder, torch and close). "Type code instead" below it. After the code, the parent confirms the child's date of birth. 5 wrong attempts lock for 15 minutes. No school approval. On a match the child is linked at once, appears in My Children and the switcher, and all their data shows through the row rules (registration and attendance, timetable, grades and progress, weak areas, teacher notes, bus). Several children, across schools, with one-tap switching.
3. **Only the parent can remove a child** ("Remove child" with a confirmation sheet). A student can only "Request to unlink": a pending request; the parent gets an in-app notification and a banner "[Student Name] requested to unlink your account." Accept removes the link; Decline keeps it and tells the student. The School Admin gets an emergency "Unlink guardian" (legal or custody).
4. **Tables and row rules:** student link codes (a table or a unique column), `parent_student_links` (parent_id, student_id, linked_at, status), `parent_unlink_requests` (id, link_id, student_id, parent_id, status pending/accepted/declined, created_at, resolved_at). Full Demo Mode testing (a demo code and date of birth, a second demo child, an unlink request to accept or decline). Tests: unique code generation, date of birth check, linking, row-rule isolation, unlink approval. Pictures: the student's QR screen (no scanner), the parent's scanner, the unlink banner. Then stop and wait for "next".

Locked: SF Pro only, the 8-pt grid, layered glass, solid Green/Orange/Red, free tools, demo data only, safe areas.

Added by Claude and put to the owner (no objection): when a new parent links with the code, the student, every parent already linked and the school's admins get an in-app notice "A new parent account linked to [first name]." so a wrong link is spotted and the school's emergency unlink can fix it.

The owner's answers of the same day (duplicate preview link deleted; no class list or marks downloads until the attorney's review; brand-neutral GPS feed; Bus settings and a tracker and routes screen before Checkpoint 8; the 75% and 55% cut-offs approved; the owner tests the Map on iPhone and handles Turnstile and Xcode at Checkpoints 7 and 8) are decisions 235 to 240.

Done: `CHANGES-2026-12-28-qr-linking.md`; decisions 222 to 240 in `OWNER-DECISIONS.md`; pictures in `design/qr-linking/`.

## Monday 28 December 2026: "next" (Bus settings, buses, trackers and routes)
The owner said "next" after the QR linking work, with their answers of the same day: add the "Bus settings" page so nothing points to a missing screen, and a clean admin screen to add and remove bus trackers and manage routes, before Checkpoint 8; keep the GPS feed brand-neutral (standard HTTPS ingest of bus, lat, lng, heading and speed); keep staff exports off until the attorney's review.

Done: `CHANGES-2026-12-28-bus-admin.md`; the installer guide `BUS-TRACKER-SETUP.md`; decisions 241 to 249 in `OWNER-DECISIONS.md`; pictures in `design/bus-admin/`.

## Owner, 28 December 2026 (after the Map tab)

"Hide Home bus line" (answer to: hide Home's bus line too until real trackers are connected?)

## Owner, 28 December 2026: confirmations and "next" (Checkpoint 6)

The owner's message, word for word:

> Confirmed on the defaults:
> - Students under 13: keep as-is for now and I'll confirm with my attorney before real launch.
> - Young pupils without a login: YES, let School Admins print the student's permanent QR/link code slip so parents of primary/infant school kids can still scan and link immediately.
> - Spotlight comment (75%+) and Early warning list (under 90% attendance, orange below 75%): approved, keep both.
> - I'll test the Map on my iPhone and handle the Google/Turnstile keys when we reach Checkpoints 7 and 8.
>
> next

"next" started Checkpoint 6 of the final locked design prompt ("FIX THESE KNOWN BUGS": the two Westmoreland pins, clean stop names, student IDs from the picked school, Tia's status), with the parent link slip added.

Done: `CHANGES-2026-12-28-checkpoint6.md`; decisions 259 to 264 in `OWNER-DECISIONS.md`; pictures in `design/ck6/`.

## Owner, 28 December 2026: "next" (Checkpoint 7)

The owner's words, exactly: "next".

"next" started Checkpoint 7 of the final locked design prompt: "7. Delete my account, privacy policy route, safe areas. Stop." In the prompt's words: "Add a "Delete my account" flow in Settings (Apple requires it)."; "Add a hosted Privacy Policy page/route and link it in the app and store listing."; "Safe areas: respect env(safe-area-inset-top/bottom), the Dynamic Island and the home indicator on every screen. 44pt minimum touch targets. iOS-style sheets and switches."

Done: `CHANGES-2026-12-28-checkpoint7.md`; decisions 272 to 282 in `OWNER-DECISIONS.md`; `STORE-LISTING.md`; pictures in `design/ck7/`. Then stop and wait for "next".

## Owner, 28 December 2026: "next" (Checkpoint 8)

The owner's words, exactly: "next".

"next" started Checkpoint 8 of the final locked design prompt: "8. Capacitor iOS + Android setup, icons, launch screen, store checklist. Stop." In the prompt's words: "Wrap the app with Capacitor (free), iOS first, then Android."; "App icons and launch screens from my real logo."; "Demo accounts for store review. Demo data only until attorney review."

Done: `CHANGES-2026-12-28-checkpoint8.md`; `APP-STORES.md`; decisions 283 to 295 in `OWNER-DECISIONS.md`; store screenshots in `store/`; pictures in `design/ck8/`. Then stop and wait for "next".

## Owner, 29 December 2026: the Android and Google Play app icons

The owner's words, exactly (the icon part of a longer message): "Okay, so the app icons for Google and Android, I don't like it. I need it to be more um oh, I need it to look more as how the Apple one is look, the round corners. I don't like the square in the circle and all of that. It does not look good. I need you to make sure everything looks good. So change that, make it look more Apple and iOS like."

Done: only the Android and Google Play icons changed (the iPhone icon and launch screens are unchanged): the whole logo now fills the shape the phone cuts, like the iPhone icon. Addendum in `CHANGES-2026-12-28-checkpoint8.md`; decision 296 in `OWNER-DECISIONS.md`; before and after in `design/ck8/android-icon-before-after.png`; contact sheet `design/ck8/icons-and-splash.png` updated.

## Owner, 28 December 2026: homework room to breathe, more life, the school's own name

The owner's words, exactly (the rest of the same message; the icon part is the entry above): "Also in the photo, like where you have homework, that section, it looks a bit clustered and flat. I need it to be like it should have space so it can breathe and life to it, okay? Like the app itself, it just needs a little more life. I don't really like the whole just a blank. It's bald. It needs some more season to it. So, just do all of that non-negotiable. Don't change anything, nothing else. Just add some more sauce and spice to, the whole um app. at the top where it says demo high school. I don't want a D. I don't want the D in a shield. I rather you put maybe like a mini school icon there, and make sure that the demo high school, whatever school that they have selected, that's the school that shows. So even if it's primary school, it shouldn't show high school. So allow the system to be smart to know all of that."

Done in the real app and the preview (layer v36): `CHANGES-2026-12-28-life.md`; decisions 297 to 302 in `OWNER-DECISIONS.md`; pictures in `design/life-dec28/`; store screenshots in `store/` taken again.

## Owner, 29 December 2026: @Helm, the school assistant (its own checkpoint)

The owner's message, word for word:

> Add "@Helm", an AI assistant, to ScholarHelm JA as its own checkpoint. Do NOT change any existing screen, feature, sign-in flow, QR linking, map, design tokens, or tests. Only add what is listed here. Keep all locked design rules (Apple SF Pro, 8-point grid, layered glass, solid Green/Orange/Red, Safe Areas, Reduce Motion, demo data only).
>
> 1. HOW IT OPENS
> - A small floating glass "@Helm" button on every main screen, and typing "@Helm" in any notes or message box. Both open an iOS-style glass bottom sheet with a chat, suggested questions for that role, and a Stop button while answering.
> - Answers are short, plain English, with the key number first, coloured with the shared Green/Orange/Red function, and every answer shows where the data came from (e.g. "From: Attendance, Term 1"), with a tap to open that screen.
>
> 2. WHAT EACH ROLE CAN ASK (only their own permitted data)
> - Parents: child summary (attendance, grades, weak subjects), homework due, timetable, bus ETA / My Bus Zone status, simple explanation of a topic, draft a message to a teacher.
> - Students (13+ only for now; hidden for under-13 accounts): what's due, timetable, step-by-step tutor mode that guides instead of giving final answers, "quiz me" on weak subjects.
> - Teachers: absence and grade questions about their own classes only (e.g. "who missed 3+ days", "who is below 55% in Maths"), draft report card comments, quizzes, and parent notes.
> - Admins: school-wide attendance today, early warning list, bus status, trends for their own school only.
>
> 3. SAFETY RULES (must pass tests)
> - @Helm can only read data through the signed-in user's own Supabase session, so RLS decides what it sees. It never gets a service key and never sees another family's, class's or school's data.
> - Read-only by default. Anything that would save or send (a note, a message, a report comment) is shown as a draft the user must review and tap "Save" or "Send" themselves.
> - Never invent grades, attendance, names, or numbers. If the data isn't there, say so.
> - Refuse requests about other students, and anything unsafe or off-topic for a school app.
> - Rate limit per user (e.g. 30 questions per day, adjustable by school admin) and log questions per school for admin review, with an admin switch to turn @Helm off per role or per school.
>
> 4. AI PROVIDER (keep the key secret)
> - Call the AI model only from a Supabase Edge Function. The API key lives in Supabase secrets, never in the app.
> - Make the provider swappable (xAI Grok API or Anthropic Claude API) through one config value. Use a paid tier that does not train on our data. Do not use any free tier that trains on user data.
> - Demo mode: no API key needed. Use realistic sample answers built from the demo data so the whole feature can be tested for free.
> - Keep @Helm switched off for real data until I confirm attorney approval.
>
> 5. VERIFY
> - Add tests for RLS isolation (a parent can't get another child's data through @Helm), the under-13 hide, draft-before-send, the rate limit, and the admin off switch.
> - Run all tests and GitHub checks, show screenshots of the @Helm sheet for parent, student, teacher, and admin on iPhone size, then stop and wait for "next".

Done: `CHANGES-2026-12-29-helm.md`; `HELM-SETUP.md`; decisions 296 to 309 in `OWNER-DECISIONS.md`; pictures in `design/helm/`. Then stop and wait for "next".


======================================================================
OWNER, 29 DECEMBER 2026: THE WHOLE LOGO IN EVERY ICON SHAPE
======================================================================
"I don't like how it's cut off. Like you can't see the full images in any of the shapes."
Then: "I want the whole picture visible in every shape: squircle, rounded square, circle and iPhone. Keep the artwork exactly as it is. Don't redesign, recolour or crop any part of it. Remove the dark border and the rounded corners baked into the image. Start from the original square artwork at 1024x1024, with no frame, no transparency and no pre-rounded corners. Fill each shape edge to edge. Extend the background of the scene outward so it blends naturally to the edges, with no visible box or seam. Keep the graduate, cap, book, bus, "ScholarHelm JA" and "LEARN • TRACK • ACHIEVE" fully inside the safe area of every mask, as large as possible. For Android, make a proper adaptive icon: the extended background on the back layer and the main artwork on the front layer, inside the central safe zone. For iPhone, export a full-bleed square and let iOS round the corners. Show me all four shapes again at large and small sizes so I can check that nothing important is cut off."
Note: the logo file in the project (384 x 384) has no border or rounded corners baked in; no 1024 x 1024 original is in the project, so the icons are made from the 384 px file until the owner sends one.


======================================================================
OWNER, 29 DECEMBER 2026: FIND AND FIX EVERY N+1 QUERY
======================================================================
"Find every N+1 query in ScholarHelm JA and fix it. This is a performance-only pass. Don't change the design, screens, features, sign-in flow, QR linking rules or map privacy. Use demo data only and free tools only.
1. FIND THEM
Search the whole codebase, including screens, components, hooks, data helpers, Edge Functions and database functions, for:
- a database or Supabase call inside a loop, map, forEach or Promise.all over a list
- list items or cards that each fetch their own data
- one insert or update per row, such as saving attendance or grades student by student
- counts, averages and totals calculated with a separate query per class or student
- RLS policies that run an expensive lookup for every row
Check the busiest areas first: attendance, grades, class lists, the parent home screen, notifications, messages, the early warning list, admin dashboards and the school map.
2. FIX THEM
- Replace repeated reads with one query using Supabase embedded selects, a SQL join, or a single batched .in() query.
- Calculate counts and averages in the database with one grouped query.
- Save attendance and grades in one batched insert or upsert.
- Select only the columns each screen needs, and keep pagination on long lists.
- Add indexes on the foreign keys and filter columns these joins use, if they're missing.
- Keep row-level security fully in force. Views must use security_invoker, and database functions should run as the signed-in user. Never bypass RLS or use a service key to make a query faster.
3. PROVE IT
- Add tests that count database requests on the main screens and fail if the number grows with the number of rows.
- Rerun all existing tests, including the RLS and privacy tests, to confirm no one can see another child's or school's data.
- Give me a short table showing each problem found, the screen it affected, and the number of requests before and after. If you find none, say so and list what you checked.
Then stop and wait for "next"."

Done: `N-PLUS-ONE-2026-12-29.md`; decisions 318 to 321 in `OWNER-DECISIONS.md`. Then stop and wait for "next".

## Owner, 29 December 2026: "Fix those" (four small fixes)

The owner's words, exactly: "Fix those". They were the four things found after the life pass and the map:

1. In Day, the red "Support" word showed in black (a missing grade colour in the built app).
2. The Map's school pin was still a shield with a tick; it should be the mini school building from the top bar.
3. Primary-school families in the preview saw "No school bus" on the Map tab instead of the map. The owner wants the map for everyone: the real Jamaica map on their own school in their parish, with their school pin, and the honest note that bus tracking will appear once the school connects GPS trackers; never fake buses.
4. 138 school pins are approximate: no made-up coordinates; say "Approximate location" on the user's own school pin, and let the school admin set the exact gate pin.

Done in the real app and the preview (layer v38): decisions 330 to 334 in `OWNER-DECISIONS.md`; pictures in `design/fixes-dec29/`. The admin's gate pin screen does not exist yet (decision 334; built on 30 December 2026, decision 337).

## Owner, 30 December 2026: "Build gate pin screen"

The owner's words, exactly: "Build gate pin screen". This is the screen decision 334 was waiting for: a school admin sets the exact gate pin for their school, from School settings and from a "Set your school's exact gate pin" prompt on the Map when the pin is approximate or missing (that school's admins only). Saving uses the existing server function `set_school_pin` after "Confirm it's you"; afterwards the "Approximate location" note goes away. A point outside Jamaica is refused. Same screen in the preview (layer v39).

Done: decision 337 in `OWNER-DECISIONS.md`; `CHANGES-2026-12-30-gate-pin.md`; pictures in `design/gate-pin/`. "Use my location" was not added at first, because decision 287 (the app never reads the phone's location) still stood; the owner then asked for it (below).

## Owner, 30 December 2026: "Add location button"

The owner's words, exactly: "Add location button". The owner chose this after being told it means asking for location permission on iPhone and Android and changing the store privacy answers. On the school gate pin screen only (school admins only): a "Use my location" button under the map. The phone's location is read once, only when the admin taps it, never on opening or in the background, and is not kept; the map moves there, the admin can still drag it, and saves as before. Outside Jamaica the map does not move and the screen says the pin must be in Jamaica; a refused or unavailable location says so in plain words. This is the one exception to decision 287. Same button in the preview (layer v40).

Done: decision 338 in `OWNER-DECISIONS.md` (decision 287 now points to it); store answers in `APP-STORES.md`; the draft privacy policy; `CHANGES-2026-12-30-gate-pin.md`; pictures in `design/gate-pin/` (`app-location-button.png`, `app-location-refused.png`, `preview-location-button.png`).


## Owner, 30 December 2026: "ScholarHelm JA — Immersive Design & Readability Polish" (checkpoints)

The owner's prompt, exactly as sent (work one checkpoint at a time; pictures in Day, Night and Reduce Motion at iPhone and desktop size; stop after each checkpoint and wait for "next"):

> ScholarHelm JA — Immersive Design & Readability Polish
> Work in checkpoints. Complete ONE checkpoint at a time, test on iPhone (390×844) and desktop (1440×900) in Light mode, Dark mode, and Reduced Motion, show screenshots, and STOP and wait for "next".
>
> DESIGN RULE (CRITICAL):
> - POLISH, DO NOT REPLACE. Keep my existing layout, exact ScholarHelm JA logo, screens, navigation tabs, and sign-in flow. Raise the visual finish, warmth, depth, and readability only.
> - Take sentiment from my two websites — **Glow by Launthia** (warm ivory/champagne tinted neutrals, silky living ambient background, soft golden depth, smooth springy motion) and **PRSamuels Designz** (iOS Liquid Glass pills & cards, floating glass tab bar, grouped inset sections, crisp scannable headings, smooth accordions) — calibrated so it feels calm, prestigious, and unmistakably Jamaican school-first (never flashy or cluttered).
> - KEEP ALL LOCKED RULES: Apple/iPhone first, SF Pro fonts, 8-point grid, layered frosted glass, and SOLID Green/Orange/Red grading colours with NO gradients on the grade ring:
>   - Good 75%+: #168A5F (light) / #30D158 (dark)
>   - Watch 55–74%: #E07A16 (light) / #FF9F0A (dark)
>   - Support <55%: #D6362B (light) / #FF453A (dark)
>
> ---
>
> CHECKPOINT 1 — UNIFIED DESIGN TOKENS & WARM IMMERSIVE LAYER (CLEAN UP CSS)
> 1. Consolidate the 37 stacked CSS version blocks (`v13`–`v37`) into one clean, maintainable token layer with zero `!important` wars.
> 2. Replace flat white/grey/black surfaces with warm tinted neutrals:
>    - **Light mode:**
>      - `--canvas: #F7F3EA` (warm sunlit ivory), `--canvas-2: #F1E8D6`
>      - `--surface: rgba(255, 253, 248, 0.78)` with `backdrop-filter: saturate(180%) blur(24px)` and 1px top highlight `--rim: rgba(255, 255, 255, 0.88)`
>      - `--ink: #1B1916`, `--ink-2: #5C5549`, `--ink-3: #8A8172`, `--line: rgba(94, 78, 56, 0.11)`
>      - Brand accents (never clashing with Green/Orange/Red grades): Deep Jamaican Emerald `--emerald: #0F5C43` / `--emerald-deep: #0E3B2C` and Warm Champagne Gold `--champagne: #C8A45D`.
>    - **Dark mode (warm deep slate-obsidian, NOT flat #000000):**
>      - `--canvas: #0E1210`, `--surface: rgba(24, 30, 27, 0.78)`, `--rim: rgba(255, 248, 232, 0.10)`
>      - `--ink: #F6F3EC`, `--ink-2: rgba(240, 235, 224, 0.68)`, `--ink-3: rgba(240, 235, 224, 0.42)`
>      - Subtle warm emerald/champagne ambient glow so dark mode feels rich and calm.
> 3. **Living ambient background per role** (pure CSS radial gradients + gentle transform on scroll — GPU-safe, zero heavy WebGL canvas so cheap Android phones stay 60fps):
>    - Parent: warm sunlit ivory + champagne sunrise wash + soft botanical emerald hint (bleeding smoothly full-width on desktop — no sharp vertical cutoff).
>    - Student: warm ivory + subtle morning sky & emerald tint.
>    - Teacher: warm linen + deep-emerald/champagne academic glow.
>    - Admin: calm warm stone + subtle gold/emerald executive accent.
> 4. **Replace every harsh flat-black `#111318` hero card** (Student Home, Teacher Home, Admin Home) with a **warm deep-emerald frosted glass hero card** (`linear-gradient(145deg, #103D2D, #154E3A 55%, #0D3326)` + soft champagne radial sheen + `1px solid rgba(200, 164, 93, 0.35)` border + subtle inner top highlight).
> 5. **Tasteful signature animated elements:**
>    - Parent Home day arc: glass groove, solid emerald progress fill, gently pulsing champagne sun orb at current time.
>    - Child Progress grade ring: 3D-lifted frosted disc stage with smooth stroke-dashoffset draw-in (800ms `cubic-bezier(0.22, 1, 0.36, 1)`), keeping the ring stroke strictly SOLID `#168A5F` / `#E07A16` / `#D6362B`.
>    - School Finder / Welcome: subtle floating crest medallion displaying the exact ScholarHelm JA logo with a gentle 6s breathing sheen.
> 6. **Motion & Cheap-Android Safety:**
>    - Spring curve: `--spring: cubic-bezier(0.34, 1.36, 0.64, 1)`; ease curve: `--ease: cubic-bezier(0.22, 1, 0.36, 1)`; tap scale `0.98` (120ms).
>    - Respect `prefers-reduced-motion: reduce` AND the in-app Reduced Motion toggle: disable ambient drift, ring animations, and hover lifts, and reduce backdrop blur on low-power devices cleanly.
>
> STOP here, show Light + Dark screenshots of Parent Home and Teacher Home, and wait for "next".
>
> ---
>
> CHECKPOINT 2 — READABILITY & SECTION SYSTEM (NO MORE SINGLE-LINE WALLS OF TEXT)
> Apply this readability system across EVERY role and screen:
> 1. **Clear Type Scale (SF Pro, 8pt grid):**
>    - Screen title: 26–28px bold (`-0.025em`), 1 short subtitle line below (13.5px `--ink-2`).
>    - Section headers: 11.5px uppercase bold (`0.08em` tracking, `--ink-2`) paired with a right-aligned count or action link (e.g. `SUBJECTS` ... `Tap for SBA & tests`).
>    - Card titles: 15px semibold; secondary metadata: 12.5–13px `--ink-2`. Never cram >65 characters on a single scannable line.
> 2. **Grouped Frosted Cards & Icon Rows:**
>    - Every list (subjects, homework, students, notices, settings, admin tools) lives inside a rounded frosted-glass card (`border-radius: 22px`) with clean 0.5px inset hairlines and 34×34px rounded-square icon badges (crisp line SVGs — no raw emojis).
>    - Separate labels and values cleanly: title + short subtitle on the left, status pill / score / chevron on the right.
> 3. **Break Up Every Dense Text Block (from the diagnostic):**
>    - Parent Progress: wrap the subject list in a grouped glass card with a `SUBJECTS` header; split *"Down 3% this term · 100% attendance"* into two side-by-side stat pills (`Attendance: 100%` | `Term trend: −3%`).
>    - Parent Home: add a 2-column `TODAY AT A GLANCE` KPI pair (Attendance + Term Average), a framed `TEACHER SPOTLIGHT` quote card with champagne-emerald accent bar, and a `NEEDS YOUR ATTENTION` grouped card.
>    - Teacher Messages: replace 180-character run-on auto-messages with structured message preview cards (Parent name + Student badge on line 1, short 2-line preview with ellipsis on line 2, timestamp on the right).
>    - Settings, Admin People, and Teacher CSV Import: turn 130–200 character helper paragraphs into short 1-sentence summaries with an expandable iOS accordion (*"How this works"*) for progressive disclosure.
> 4. **Custom iOS Controls Everywhere:** Replace any remaining default checkboxes, selects, and date inputs with warm iOS switches, pill segmented controls, and soft-filled inputs with gentle emerald focus rings (44px+ touch targets, keyboard & screen-reader accessible).
>
> STOP here, show before/after screenshots of Parent Home, Child Progress, Teacher Classes, and Settings on phone + desktop, and wait for "next".
>
> ---
>
> CHECKPOINT 3 — SHOULD-HAVE STORE-LAUNCH FEATURES (OPTIONAL NEXT PASS)
> Once Checkpoints 1–2 are approved, add these Store-Launch upgrades in the same visual system:
> 1. Granular Push Notification preferences with Quiet Hours (Attendance, Grades, Homework, Urgent).
> 2. Parent–Teacher Conference slot picker (grouped date/time pill selector).
> 3. Grade-level Uniform & Booklist checklist for Jamaican schools.
> 4. Student Digital ID Card (school crest, student name, grade, ID, QR) + PEP / CSEC / CAPE revision checklist.
> 5. Teacher scheduled announcements, urgent notice read-receipt counts, and report-card comment bank.
>
> STOP here and summarize all tested screens.

Checkpoint 1 (unified design tokens and the warm immersive layer) done on 30 December 2026: decision 341 in `OWNER-DECISIONS.md`; `CHANGES-2026-12-30-immersive-cp1.md`; pictures in `design/immersive-cp1/`; the preview's layer v42 (`scripts/demo-parts/theme.css`). Page titles stay at 22 (decision 340, confirmed by the owner); the prompt's Checkpoint 2 asks for larger titles, which waits for the owner. Checkpoint 2 is not started.
