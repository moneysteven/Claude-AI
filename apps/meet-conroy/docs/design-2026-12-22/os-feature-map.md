# Meet Conroy and the owner's business playbook PDF: feature map

Written 22 December 2026. Internal design note, not customer copy.

**What this is.** The owner sent a business coach's 20-page playbook (text copy:
`/tmp/claude-0/-home-user-Claude-AI/3afce3c9-23e8-5837-96dd-a422a77520cb/scratchpad/dec22/ai-operating-system.txt`, 909
lines, read in full; the PDF's small pictures are only coloured dots and a logo). He wants Meet Conroy to be that smart
at running a business. Below, every idea, step, department, task type, measure and prompt topic in it is numbered
P1 to P108 and restated in plain words. Numbers in brackets after each item are line numbers in the text copy.

**Ideas only.** The coach's name, program, product names, his names for his methods and his prompt wording are not
repeated here and must never appear in the app. Each prompt is described by what it does, not by its text.

**Where to look.**
- `PV` = the preview, `/home/user/Claude-AI/apps/meet-conroy/` (for example `PV js/views/conroy.js:1041`).
- `PLAN` = the real-app build plan, `/home/user/meet-conroy/docs/spec/claude-build-prompt-v2.md` (section and line).
- `COV` = `/home/user/meet-conroy/docs/COVERAGE.md`; `DM` = `/home/user/meet-conroy/docs/DATA-MODEL.md`.
- `CRM` = the CRM web app docs, `/home/user/Claude-AI/apps/conroy-crm/docs/`.

**Marks.**
- **HAVE**: built in the preview, or written into the plan so the real app builds it (the real app is at backend
  step 4, so "in the plan" means designed, not yet live).
- **PARTLY**: part of the idea is built or planned; or Conroy could only do it as an ordinary chat answer, with no
  guided steps, template or data behind it.
- **MISSING**: nothing built or planned; Conroy would have to guess because the data, the steps or the connection
  are not there.
- **NOT-FOR-US**: should not be built as the PDF describes it (the reason is given).

---

## 1. The big idea (lines 1-34)

| ID | The idea, in plain words | What Meet Conroy has today | Mark |
|---|---|---|---|
| P1 | Bring smart help into every part of the business without hiring more staff, learning technical skills or building complex systems. The help works beside the team and the way they already work. (3-11, 23, 298) | This is Meet Conroy's core idea: one assistant across departments (PLAN §8.19 lines 1311-1370; §8.28 line 1463 "one assistant"). The preview's Conroy is reachable from every screen and knows the app's sections (PV js/views/conroy.js:1054). | HAVE |

## 2. Getting the owner's time back (lines 37-161)

| ID | The idea, in plain words | What Meet Conroy has today | Mark |
|---|---|---|---|
| P2 | Getting time back is a repeating cycle: see where the owner's time goes, hand off the low-value work, fill the freed time with higher-value work, then run it again. (37-41, 161) | Nothing looks at the owner's own time. The nearest repeating review is the weekly Bottleneck report, which looks at the business's work, not the owner's week (PLAN §8.18.1 line 1284; PV js/views/home.js:30-46). | MISSING |
| P3 | A time check: take the last 7 to 14 days of the calendar, mark each block by how it feels (gives energy, neutral, drains), and ask whether the owner should be the one doing it. The draining and low-value tasks become the hand-off list. (46-54) | No time check. The plan reads the phone calendar only to show today's appointments on Daily Target (PLAN §8.14 line 965). | MISSING |
| P4 | Let the assistant read the calendar (connected, or events pasted in) instead of doing it by hand: about 15 minutes, giving a ranked list of what to stop, hand off and protect. (56-58) | Calendar access is planned: the phone calendar on the device (PLAN line 965) and Google Calendar or Outlook sign-in for My Employee (PLAN §8.6 line 795). Nothing reviews it. | PARTLY |
| P5 | Before the review, ask once for anything missing and confirm three things: the owner's main goal this quarter, what an hour of the owner's time is worth (a rough figure worked out from yearly income; work worth less should be paid for), and the work they are best at and want more of. (70-74) | Discovery asks for the goals for the next 3 to 6 months (PLAN §8.17 line 1204) and the Brain has a "Goals and plans" topic (PV js/brain.js:37). No "hour of your time" figure, no "what you are best at". | PARTLY |
| P6 | Rebuild the week: put every block in a group (meetings, admin, focused work, sales, content, family, rest, travel, reacting to others); show booked hours against available hours, time lost to reacting, and promises that got pushed aside. (76-79) | Nothing. | MISSING |
| P7 | The energy split: the share of tasks that give energy, are neutral, or drain. A task one person dreads can be another person's favourite job, which points to who to hire. (81-83) | Nothing. | MISSING |
| P8 | Sort every task by money value and energy into four moves: hand it off (low value, draining), replace yourself (high value, draining), grow into it (energising, low value today), keep doing it (high value, energising). Flag anything worth less than the owner's hourly figure. Aim for almost all time in "keep doing it". (85-88) | Nothing. | MISSING |
| P9 | A second check on each block: does it move the main goal, and should the owner be the one doing it? Off-goal work the owner does: stop. On-goal work someone else should do: hand off. Neither: drop it. Show which group eats the most hours. (93-96) | Nothing. | MISSING |
| P10 | The findings: where time really goes against where the owner says it should; what the energy split means for the next 90 days; the three biggest leaks with their money cost; whether the problem is too little time or not sticking to the plan; and the good work that never made it onto the calendar. (98-101) | Nothing. | MISSING |
| P11 | End with decisions, in order: stop; hand off or replace (lowest value first, naming the first hire if a pattern shows); automate; protect the important blocks first; then plan next week in full (focused work, sales, content, exercise, family, rest, even meals). (103-107) | The Manager knowledge sets the top 3 priorities for the week (PLAN §8.18.1 line 1270) and Daily Target shows today (PLAN §8.14 lines 963-967; PV js/views/tools.js:121). No stop list, no hand-off order, no next-week plan. | PARTLY |
| P12 | How the review reads: a summary on top, sections with the most urgent first, a priority list at the bottom, easy to scan in seconds; firm wording ("do this"), not "try" or "maybe". (109-115) | The Monday Bottleneck report already has this shape: three items, the evidence, one fix each (PV js/views/home.js:30-46, js/data.js:82-99; PLAN line 1284). Conroy is "direct without being disrespectful" (PLAN §8.18 line 1233). | PARTLY |
| P13 | Hand a task to a person: the next time the owner does it, record it while explaining out loud; the assistant turns the recording into a step-by-step guide with checklists and tricky cases that a team member can follow. (123-127) | Smart Notes records, writes the transcript on the phone and sums it up with next actions (PV js/views/notes.js:430-450; PLAN addendum lines 2149-2151). It does not write a step-by-step guide or give it to a team member. | PARTLY |
| P14 | Hand a task to the assistant: describe the result wanted and let it do the whole job, with no guide and no hire. (129-133) | My Employee does computer-based jobs on its cloud computer (PLAN §8.6 lines 769-771); Conroy's "EXECUTE" capability (PLAN §8.18 line 1234); Routines run jobs on a schedule after a dry run (PLAN §8.22 line 1414). Not live in the preview. | HAVE |
| P15 | Use freed time to learn: follow people online who build real smart workflows, copy what works, adapt it. (143-148) | Nothing. | NOT-FOR-US: it sends customers off to outside creators and tool talk, while Meet Conroy's promise is help without getting technical. The in-app version is P16. |
| P16 | Make it a habit: set up one new automation every day, or at least every week. (150-153) | Routines can be added (PLAN §8.22 line 1414) and streaks reward a daily action (PLAN line 2154), but nothing suggests "one more job to hand to Conroy" each week. | PARTLY |
| P17 | Raise what you believe one person can do, then aim the freed time at it. (155-159) | Encouragement exists: morning texts for new users (PLAN §8.20 line 1399), win celebrations (PLAN §8.32 line 1791), streak badges (PLAN line 2154), the first-money tracker (COV D-038). | PARTLY |

## 3. What to hand off first, and the departments it covers (lines 166-292)

| ID | The idea, in plain words | What Meet Conroy has today | Mark |
|---|---|---|---|
| P18 | Hire in a set order: admin first, then delivering to customers, then marketing, then sales, then leadership. Doing it out of order keeps the owner stuck in low-value work. (167-169) | No advice on what to hand off or who to hire next. Plan suggestions are about Meet Conroy's own plans only (PLAN §8.27 lines 1445-1447). | MISSING |
| P19 | At each step, give as much as possible to the assistant before hiring; hire only once the assistant has taken what it can, and the new person then runs the assistant instead of doing busywork. (171-179, 292) | My Employee is the app's "automated bot" employee, and each team seat gets its own (PLAN §8.6 line 765); discovery recommends tools from the answers (PLAN §8.17 lines 1206-1215). No "before you hire" check. | PARTLY |
| P20 | Admin: an inbox and calendar manager that protects the owner's time and writes as the owner. (185-189) | My Employee manages the owner's inbox: sorts, sums up and drafts, with opt-in auto-reply rules (PLAN §8.6 lines 789-795). The preview has no inbox. Calendar protection is missing (P26). | PARTLY |
| P21 | Read every email, without filtering by tabs first, so nothing important hides. (198-200) | "Sorts the inbox" (PLAN line 790); which folders it reads is not stated. | PARTLY |
| P22 | Clear the noise first: spot automated mail, spam, receipts and tool alerts, and archive or label them (often more than half the mail). (201-203) | Not specified beyond sorting (PLAN line 790). | PARTLY |
| P23 | Sort the rest into five piles: needs the owner's reply (draft it), give to an assistant (with a one-line instruction), just for awareness (a one-line summary), becomes a meeting (suggest a time), no reply needed (archive). (204-212) | The plan sorts, sums up and drafts (PLAN line 790) and can book calendar slots (PLAN line 795). No "give to a team member" pile and no named piles. | PARTLY |
| P24 | Draft every reply in the owner's voice, from the thread and from how the owner answered similar mail before. Draft only, never send. (213-215) | Manual mode is the default: My Employee drafts and the owner approves each send (PLAN line 790). Conroy remembers how the owner likes things (PV js/brain.js:45) and writes in the house words style (PV content/house-style.md:125). | HAVE |
| P25 | Show the drafts as a review list (sender, subject, what they want, suggested action, draft), most urgent first; the owner approves, and only approved ones are sent. (216-218) | Approve-to-send is the plan's default; automatic replies are logged with Undo and pause (PLAN lines 790-791). The list layout itself is not specified. | HAVE |
| P26 | Calendar guard: flag meetings with no agenda, no gap between them, or that clash with protected time (focused work, family, exercise); book everything else around the protected time. (220-222) | Nothing checks the calendar. | MISSING |
| P27 | Rules: never send or book without approval; save useful facts (contacts, promises, decisions) to memory along the way; ask once when unsure, then carry on. (224-226) | The owner's operating rules (PLAN §8.28 lines 1449-1461); clarifying questions before any send, post or payment (PLAN §8.1 line 719); the Brain saves decisions and dates from chats (PV js/brain.js:42-44, 394). | HAVE |
| P28 | Delivery: customer help and onboarding by chat or voice, day and night. Sort incoming problems, answer questions, walk new customers through getting started, solve issues; the team only handles what the assistant passes up. (229-233) | Rule-based auto-replies on email, WhatsApp, Instagram and Messenger that stop and alert the owner when a person is needed (PLAN §8.6 line 791, §8.6.1 lines 799-802); a Customer Service department with complaint routing and hand-over (PLAN line 1367). Smart phone answering waits on telephony pricing (PLAN line 1390). Walking the business's own new customers through getting started is not planned (P40). | PARTLY |
| P29 | Marketing: the hard part is knowing what to make. Study what already works online, then remake it with the owner's own stories and views. Titles and cover pictures deserve as much care as the content. (236-242) | The Marketing department includes competitor research from public information (PLAN line 1364); Create suggests ideas for this business (PV js/views/create.js:607-622). Nothing researches what is working now. | PARTLY |
| P30 | Find about 10 recent standout videos in the owner's topic whose views far beat the channel's size (a sign the idea is hot). (249-251) | Nothing. Needs a video-platform search (YouTube's data service has a small daily search allowance, PLAN line 902) and the owner's go-ahead for that use. | MISSING |
| P31 | For each one, pull out the pattern: the opening angle, the shape of the title, the cover picture idea, and why it worked (curiosity, stakes, a contrary view, a before-and-after promise). (252-254) | Nothing. | MISSING |
| P32 | Turn those patterns into 10 new ideas built on the owner's own knowledge and stories, each with a working title, a one-line cover idea and the first 3 seconds of the video. (258-260) | Create suggests ideas and Conroy writes captions (PV js/views/create.js:607; js/views/conroy.js:1051), but not titles, covers and openings drawn from research. | PARTLY |
| P33 | Rank the ideas by how likely people are to click and how uniquely the owner can tell the story; never invent numbers or stories. (261-264) | The honesty rule is in place (PV js/advice.js:61; content/house-style.md:125; PLAN §8.28 line 1457). No ranking. | PARTLY |
| P34 | Sales: support every sales step, especially selling by chat. Sum up each conversation so the owner picks up where they left off; pull out objections, budget, timing and next steps; learn from every deal. (267-276) | Conroy sells like a real salesperson and handles objections (PV js/advice.js:60); the Sales Team includes "conversation tracking" and alerts when a person should step in (PLAN line 1313); the CRM keeps a history per customer and deal (CRM PHASES.md line 160). No summary card with budget, timing and next step; no learning from won and lost deals. | PARTLY |
| P35 | Leadership: a company memory holding the owner's knowledge, views, decisions and ways of working, open to the whole team, so staff ask it before they ask the owner. It lifts every other step, and the owner stops being the bottleneck. (279-290) | Conroy's Brain remembers each business (PV js/brain.js, js/views/brain.js; PLAN §8.22 lines 1410-1415; COV D-018), but it belongs to one person (DM line 942: "a person's own rows") and in the preview it stays on one device. Staff cannot ask the owner's memory. | PARTLY |

## 4. The four-step rollout (lines 297-544)

### Step 1: audit the business (lines 311-391)

| ID | The idea, in plain words | What Meet Conroy has today | Mark |
|---|---|---|---|
| P36 | Audit before buying any tool: list every repeating task in each department and rank them by time and money spent. Look for work that repeats, follows rules, or uses data the business already has. (311-328) | Discovery asks about operations and "repetitive time-consuming tasks" (PLAN §8.17 line 1203); the health check covers money, customers, marketing and time (PV js/views/health.js:25-31), and in the plan legal, management, IT and bottlenecks (PLAN line 1286). No task-by-task list with time and money. | PARTLY |
| P37 | Sales: qualify leads automatically, including in social media messages. (334) | Named in the Sales Team (PLAN line 1313); Find Customers checks each lead (PLAN line 1323); CRM lead stages New, Contacted, Qualified, Lost (CRM PHASES.md line 156). The rules for "qualified" are not written down. | PARTLY |
| P38 | Sales: predict which prospects will buy. (336) | Named only: "detection of customers likely to buy" (PLAN line 1313). | PARTLY |
| P39 | Sales: turn calls into notes ready for the customer record. (338) | Calls are logged with a transcript when recording is allowed (PLAN line 1386); Smart Notes sums up a recorded meeting (PV js/views/notes.js:434). Not filed to the customer's record. | PARTLY |
| P40 | Customer care: get new customers started automatically. (342) | Nothing for the business's own customers. | MISSING |
| P41 | Customer care: follow-up sequences. (344) | Follow-up reminders from the Client List (PLAN line 945); repeating CRM follow-ups (CRM PHASES.md line 161); Routines (PLAN line 1414). No planned series of messages. | PARTLY |
| P42 | Customer care: send each request to the right person automatically. (346) | "Complaint routing, human escalation" named (PLAN line 1367); auto-replies stop and alert (PLAN line 791). Not routed to a named team member. | PARTLY |
| P43 | Operations: make schedules, assign tasks, warn of busy periods ahead. (353) | The Manager assigns tasks to staff with due dates and late check-ins (PLAN line 1271); CRM tasks have a person and a due date (PV js/views/crm.js:537-539; js/crm.js:27); the Bottleneck finder spots tasks piling up on one person (PLAN line 1282). No staff schedule and no busy-period warning. | PARTLY |
| P44 | Operations: stock on autopilot and demand forecasts. (355) | Operations covers stock (PLAN line 1368); low-stock alerts (PLAN line 1396); "which products need reordering" (PLAN line 1235). No forecast. | PARTLY |
| P45 | Operations: an inside help desk that answers the team's questions straight away. (357) | The Help assistant answers questions about Meet Conroy (PLAN line 2191); the CRM assistant answers "how do I" from its written guide (CRM AI-ASSISTANT.md §5). Nothing answers questions about the business's own way of working (see P35). | PARTLY |
| P46 | Finance: read invoices, sort spending into categories, chase missing receipts. (362) | Receipt photos are read on the phone (PLAN line 960); spending categories (PV js/crm.js:72); photo-to-record in the CRM (CRM AI-ASSISTANT.md §7). No chasing of missing receipts. | PARTLY |
| P47 | Finance: spot unusual payments or signs of fraud. (364) | Nothing for the business's own money. (Whop checks payments it processes; that is Whop's work, not Meet Conroy's.) | MISSING |
| P48 | Finance: warn of a cash shortfall before it happens. (366) | "Cash-flow analysis" is named under Finance (PLAN line 1366); nothing is specified. | PARTLY |
| P49 | People: filter CVs and score candidates. (371) | "Recruitment help, job descriptions" named (PLAN line 1369). No CV screening. Any scoring must leave the decision to a person and respect fair-hiring and data-protection law. | PARTLY |
| P50 | People: an assistant books interviews. (373) | Appointment scheduling (PLAN line 1313) and calendar booking by My Employee (PLAN line 795). Not tied to hiring. | PARTLY |
| P51 | People: read the mood in staff feedback. (375) | Nothing. It would have to be open and opt-in: the plan forbids secret monitoring of staff (PLAN line 1295). | MISSING |
| P52 | Marketing: write ads, posts, emails, blog posts and video scripts. (380) | Conroy writes captions and promos (PV js/views/conroy.js:1051); Create makes images, video and 3D (PV js/views/create.js:2-4); the Marketing department and Conroy's "CREATE" capability (PLAN lines 1364, 1234). | HAVE |
| P53 | Marketing: predict the audiences most likely to buy. (382) | Nothing. | NOT-FOR-US for now: it needs ad-platform data and an ad-account connection the owner has not approved. A smaller version (who buys most, from the business's own sales) belongs in P104. |
| P54 | Marketing: reuse content in other formats and schedule it. (384) | Auto Post schedules and publishes, with "Send to Auto Post" from every maker (PLAN §8.10 lines 893-908; PV js/views/autopost.js:2-8); crops for each shape and saved edit packages (PLAN line 860). | HAVE |
| P55 | The result of step 1: 3 to 5 opportunities with the best return, where the assistant saves time or money straight away. (391) | The improvement plan after discovery (PLAN line 1225) and the five actions on Welcome and Home (PV js/views/welcome.js:18; js/advice.js:420-471; COV D-021). | HAVE |

### Step 2: choose the tools and build the workflow (lines 397-449)

| ID | The idea, in plain words | What Meet Conroy has today | Mark |
|---|---|---|---|
| P56 | Fit the assistant into the systems already in use so it feels smooth, not chaotic. Workflows, not tools, create the gains. (397-402) | One connected app with "Send to" and "Pull from" (PLAN §8.15 lines 974-989); connected cloud apps (PLAN line 795); QuickBooks in the CRM (CRM PHASES.md Phase 5). | PARTLY |
| P57 | A list of outside tools by job: writing content, no-code automation, CRM and sales, support bots, analytics, voice and video, hiring. (406-425) | Nothing. | NOT-FOR-US: they are other companies' products the owner has not approved (COV O-027; /home/user/meet-conroy/docs/CONFLICTS.md K-58), and Meet Conroy builds these jobs in as one assistant (PLAN line 1463). |
| P58 | The shape of every workflow: something happens (a lead signs up, a customer asks), the assistant labels it, judges it, drafts or routes it, the data moves into the CRM, chat or task list by itself, and people look only at the exceptions. The aim is to take most repetitive work off the team. (431-445) | Pieces exist: auto-reply rules with a log and Undo (PLAN line 791), Routines with a dry run (PLAN line 1414), connected sections (PLAN §8.15), approve-to-send. There is no "when this happens, do that" builder. | PARTLY |
| P59 | The result: a clear picture of each workflow, showing where the assistant steps in and where people take over. (449) | Nothing. | MISSING |

### Step 3: test, automate and measure (lines 453-512)

| ID | The idea, in plain words | What Meet Conroy has today | Mark |
|---|---|---|---|
| P60 | Start small with one valuable process (qualifying leads, booking appointments, reusing content) and write down the "before" numbers: hours spent, monthly cost, quality. (456-468) | Nothing. | MISSING |
| P61 | Automate the repeating steps. Example: an enquiry form comes in, the assistant drafts a personal email, the customer record updates, and the right team member gets a ping. (470-475) | The Inbound sales tab, enquiry forms and the Find Customers hand-off are planned (PLAN lines 1313, 1336, 1223), and push notifications exist. No rule pings a named team member. | PARTLY |
| P62 | Weekly feedback: look at what the assistant made, fix the tone, improve its instructions, tighten its logic. (477-489) | The Brain learns preferences from chats (PV js/brain.js:394); Routines dry-run first (PLAN line 1414). No weekly "how did Conroy do" review. | PARTLY |
| P63 | Measure time saved per task. (496) | A "Time saved" estimate on the Money made with Conroy card, values not set yet (PLAN §8.31.3 line 1608). Marketing must not claim hours saved (PLAN line 87). | PARTLY |
| P64 | Measure cost: paying people against paying for automation. (498) | Nothing. | MISSING |
| P65 | Measure consistency: the share of work approved without edits. (500-501) | Nothing, although drafts are already approved one by one, so the count could be kept. | MISSING |
| P66 | Measure the return: savings plus extra sales, minus the assistant's cost, divided by the assistant's cost. (503) | "Money made with Conroy" and "Your plan is X% paid for" (PLAN §8.31.3 lines 1601-1613; COV D-038). No savings side. | PARTLY |
| P67 | Once a workflow proves itself, copy it to other departments. (506-508) | Nothing. | MISSING |

### Step 4: make it company-wide (lines 516-543)

| ID | The idea, in plain words | What Meet Conroy has today | Mark |
|---|---|---|---|
| P68 | Turn the workflows that work into written procedures kept in one shared place. (521-525) | Smart Notes and CRM files could hold them; nothing writes or shares procedures. | MISSING |
| P69 | A monthly team session where people show what they automated. (529) | Nothing. | MISSING |
| P70 | One person in each department leads the smart way of working. (531) | Each CRM department has a Manager (PV js/crm.js:11-12; PLAN line 1271). There is no such lead role. | PARTLY |
| P71 | Encourage staff to suggest what to automate. (536) | Nothing. | MISSING |
| P72 | Track gains every quarter (savings, output, speed) and put them back into more automation, so it keeps building on itself. (538-543) | Insights shows KPIs, the bottleneck trend and health-check history (PLAN line 1306). No savings tracking. | PARTLY |

## 5. Setting up the assistant (lines 547-615)

| ID | The idea, in plain words | What Meet Conroy has today | Mark |
|---|---|---|---|
| P73 | A standing profile set once: the owner's name, company, what it sells and to whom, voice and style, favourite comparisons, formatting, priorities. (550-552, 568-593) | Conroy already knows the business profile and what it remembers, with nothing to paste (PV js/brain.js:258 contextFor; js/views/conroy.js:1036-1067; PLAN line 1225 and §8.22). | HAVE |
| P74 | Style rules: short lines, simple words a young reader follows, lists and numbered steps, tables to compare, no buzzwords or vague claims; back a claim with a number or a test. (577-600) | Conroy's voice rule: plain words a 12-year-old can follow, no hype, no emoji, short lists (PV js/views/conroy.js:1041); the honesty rule (PV js/advice.js:61). Chat uses no tables. | HAVE |
| P75 | Give 3 options when the owner is choosing; push back if the request is weak, and offer a better path with the reason. (596-597) | Unclear requests get 2 to 4 suggested readings as buttons (PLAN line 719); Welcome offers three business matches (PV js/views/welcome.js:17). No rule to push back. | PARTLY |
| P76 | A quick self-check before finishing: is it simple, is it useful today, is the next step clear? (602-603) | Not a rule today. | MISSING |
| P77 | If information is missing, ask up to 3 short questions; if there is enough, act and do not stall. (605) | Clarifying questions with buttons (PLAN line 719); Find Customers asks 5 short questions first (PLAN lines 1314-1321); the preview asks for cost and time before pricing (PV js/views/conroy.js:1488), and money cards list what is missing (PV js/conroy-money.js:6). The owner's 22 December "ask before guessing" request is being designed (PV docs/CHANGES-2026-12-22.md item 4). | PARTLY |
| P78 | Remember the style for later chats; ask when unsure. (607) | The Brain keeps "How you like things" and learns from each chat (PV js/brain.js:45, 394; PLAN §8.22). | HAVE |
| P79 | A fixed shape for every request: the role to play, the context (goal, audience, inputs, limits), the job (with options and a better path), and the output format (ending with a call to action and the self-check). (610-615) | Hidden, versioned playbooks on the server exist for the website and app builder only (/home/user/meet-conroy/docs/BUILDER-PROMPTS.md §0). Departments have no playbooks; customers never write requests in this shape. | PARTLY |
| P80 | One shared space per department, holding the profile and that department's request kit. (620-624 and each department's set-up) | CRM departments and access areas (PV js/crm.js:41, 74-82; PLAN lines 1311-1370; COV D-027); the Judy Team shared workspace (PLAN §5.2); Conroy knows which section the person is in (PLAN line 1235). No department kits. | PARTLY |

## 6. The department request kits (lines 618-867)

Each of these is a ready-made request in the PDF. Where Conroy could only write the answer as an ordinary chat reply
(Conroy's "CREATE" capability, PLAN §8.18 line 1234; Build mode for longer work, PV js/views/conroy.js:1043), with no
guided steps or data behind it, the mark is PARTLY.

### Marketing

| ID | What the request does | What Meet Conroy has today | Mark |
|---|---|---|---|
| P81 | Short video scripts in three parts: open on a sharp pain, tell a true story, give one lesson in 3 steps, end with a call to action; three versions. (628-638) | Chat only; Content Creation makes the video itself (PLAN §8.9). No script format. | PARTLY |
| P82 | A 10 to 12 minute video outline: a strong cold open, the big promise, three questions raised early and answered later, proof, a soft call to action, an end screen, and extra footage ideas. (639-645) | Chat only. | PARTLY |
| P83 | A bank of 25 opening lines in customers' own words, pulled from call notes, reviews and comments, each tagged to a pain or a wish, with the source and where to use it (short video, email, ad). (646-651) | The source text will exist (Smart Notes transcripts, the Communications inbox, PLAN §8.6.1), but nothing collects or reads it. | MISSING |
| P84 | Ad angles: 10 angles for a chosen platform, audience and budget, each with 3 lines, a picture idea and the proof behind it. (652-658) | Chat and Create only; claims must be backed (PV js/advice.js:61). | PARTLY |
| P85 | A short newsletter: subject, preview line, a personal story, one lesson, one call to action. (659-663) | Chat only; no email list and no sending. | PARTLY |

### Sales

| ID | What the request does | What Meet Conroy has today | Mark |
|---|---|---|---|
| P86 | A fast call-back script for a new lead: confirm the need, three quick qualifying points, set the next step and time, and the record fields to fill. (676-687) | The sales rule (PV js/advice.js:60); Inbound sales (PLAN line 1313); Smart calls wait on telephony pricing (PLAN line 1390). | PARTLY |
| P87 | 10 friendly social media openers with personal touches, a follow-up nudge and a line for when there is no reply. (688-696) | Conroy can draft them for the owner to send; automatic cold messages are not allowed (PLAN line 802). | PARTLY |
| P88 | Sales call preparation: a 2-minute opening, 5 questions on goals, budget fit and who decides, what success looks like, and warning signs. (697-703) | Chat only; deals in the CRM carry no preparation (PV js/views/crm.js:10). | PARTLY |
| P89 | Answers to an objection: 3 kind, honest ways to answer it (facts, a story, picturing the result), each with when to use it and the proof. (704-710) | Built: objection handling for price, trust and timing (PV js/advice.js:60; js/views/conroy.js:313-331, 1429). | HAVE |

### Customer care

| ID | What the request does | What Meet Conroy has today | Mark |
|---|---|---|---|
| P90 | A day-one start plan for a new customer that gets one real win in week one: checklist, who does what, what "done" means, a welcome note. (723-731) | Nothing for the business's own customers. (Meet Conroy does this for its own customers: Teeny's weekly win, PLAN §8.31.6 line 1684.) | MISSING |
| P91 | A risk check: score each customer's risk of leaving from how they use the service, complaints and notes; plan specific, dated save actions with a person responsible. (732-737) | The CRM web app sorts customers into Active, At risk and Lapsed (CRM PHASES.md line 404); the Client List filters "not contacted in 30 days" (PLAN line 946). Not in Meet Conroy's Conroy, and no save actions. | PARTLY |
| P92 | A quarterly review with a client: wins, insights, the next 90 days, asks, next steps. (738-743) | Chat only; CRM reports give the numbers (CRM PHASES.md Phase 4). | PARTLY |
| P93 | A short message offering more when a customer reaches a milestone, built on the results they got, with a booking link. (744-749) | Chat and the sales rule only; no milestone trigger. | PARTLY |

### Product

| ID | What the request does | What Meet Conroy has today | Mark |
|---|---|---|---|
| P94 | Rank ideas by impact, confidence and effort, with a one-line reason each. (762-768) | Chat only; the five actions are ordered, not scored (PV js/advice.js:420). | PARTLY |
| P95 | A one-page plan for a new product: problem, users, scope, user stories, what "done" means, risks, success measure. (769-778) | Business Creation covers business plans and developing the concept (PLAN lines 1222, 1370). | PARTLY |
| P96 | A simple test: the idea to test, what to measure, the pass mark, steps, the decision rule, the next action. (779-784) | Test-before-spending actions for people choosing between ideas (PV js/views/welcome.js:260-263). No general test planner. | PARTLY |
| P97 | A digest of customer feedback: the top 5 themes with quotes, sources and ideas for action. (785-789) | Nothing collects feedback (see P83). | MISSING |
| P98 | Plain-English release notes: what is new, why it matters, how to use it, links. (790-795) | Chat only. | PARTLY |

### Engineering

| ID | What the request does | What Meet Conroy has today | Mark |
|---|---|---|---|
| P99 | Review a code change: risks, tests to add, ready to merge or not. (808-813) | The security and legal check reviews what a customer built (PLAN §8.21 lines 1403-1408); Build mode (PLAN §8.23 line 1422). | PARTLY |
| P100 | Sort out a bug: steps to make it happen again, likely causes, the smallest fix, a test that proves it. (814-819) | The IT knowledge helps with "my site is down" (PLAN line 1278). | PARTLY |
| P101 | Update a guide: set-up, use, examples. (820-828) | Chat and Build mode only. | PARTLY |
| P102 | A test plan: small tests, joined-up tests, edge cases, test data. (829-834) | Chat and Build mode only. | PARTLY |
| P103 | A release checklist: checks before, steps, how to undo it, who owns it. (835-839) | Chat and Build mode only. | PARTLY |

### Operations and finance

| ID | What the request does | What Meet Conroy has today | Mark |
|---|---|---|---|
| P104 | A weekly one-page scorecard from sales, ads and billing: each measure with its current figure, trend, target, a note and an action, with warning signs. (852-856) | The Manager turns goals into measures (PLAN line 1269); Insights (PLAN line 1306); the CRM dashboard and reports (CRM PHASES.md line 170 and Phase 4); Daily Target and the Monday report (PV js/views/home.js:6). No one-page scorecard with trends. | PARTLY |
| P105 | A month-end close checklist: steps, person responsible, due date, the check, the proof. (857-862) | Monthly totals in the Expense and Sales Log (PLAN line 959); a tax filing checklist in the CRM's cloud computer (PV js/views/crm.js:12-13). No month-end checklist. | PARTLY |
| P106 | A daily cash note: cash by account, money in and out, anything unusual, one action. (863-867) | Whop balance and payouts in Money (PV js/views/money.js:11-12, 54); the Expense and Sales Log (PV js/views/tools.js:22-41). No bank accounts, no unusual-activity check. | PARTLY |

## 7. The close (lines 873-904)

| ID | The idea, in plain words | What Meet Conroy has today | Mark |
|---|---|---|---|
| P107 | Pick one department, start today, and finish one real thing today. (873-882) | The five actions start on day one (PV js/views/welcome.js:18); Teeny's guaranteed weekly win (PLAN §8.31.6); the "Let's make some money today!!!" morning message (PLAN §8.4 lines 748-755). | HAVE |
| P108 | The coach's paid program, his "message me" offer, and the products he recommends (a chat-selling CRM, a host for a company memory, a smart finance tool, a social media search tool). (1-17, 274-281, 884-904) | Nothing. | NOT-FOR-US: another company's brand and products, none of them approved vendors. Meet Conroy builds its own versions (P29-P35, P46-P48). |

---

## Count

| Mark | Items |
|---|---|
| HAVE | 13 |
| PARTLY | 65 |
| MISSING | 26 |
| NOT-FOR-US | 4 |
| Total | 108 |

By department: admin and inbox P20-P27; delivery P28; marketing P29-P33, P52-P54, P81-P85; sales P34, P37-P39,
P86-P89; customer care P40-P42, P90-P93; product P94-P98; engineering P99-P103; operations P43-P45, P104; finance
P46-P48, P105-P106; people (HR and hiring) P49-P51; leadership P35.

## The biggest gaps

What would most move Meet Conroy towards running a business the way the PDF describes. Names in quotes are
suggestions in Meet Conroy's own words.

1. **The owner's own time (P2-P12, P18).** Nothing looks at where the owner's week goes. A weekly "Where did my week
   go?" check would read the calendar (with permission; access is already planned, PLAN lines 795, 965), ask the three
   set-up questions once (main goal, what an hour of your time is worth, what you are best at), sort each block, and
   end with stop, hand off and protect, plus next week's plan. It is the PDF's starting point and Meet Conroy has none
   of it.
2. **Handing work off (P13, P19, P23, P68).** "Show Conroy once": record a task, get a step-by-step guide a team
   member can follow, saved and shared. Add a "give this to a team member" choice in the inbox and in chat. Smart
   Notes already records and transcribes, so the missing piece is the guide and the hand-over.
3. **A company memory for the team (P35, P45).** Let the owner choose which parts of Conroy's Brain staff may ask,
   by department, so staff ask Conroy before the owner. Today memory belongs to one person (DM line 942) and, in the
   preview, to one device.
4. **Department playbooks that ask first (P75-P80, P81-P106).** Kits in Meet Conroy's own words for marketing,
   sales, customer care, product, finance, people and building, kept hidden and versioned on the server like the
   builder playbooks (BUILDER-PROMPTS.md). Each starts with up to 3 tap questions instead of guessing (the owner's 22
   December request, sales and research included) and ends with the "simple, useful today, next step clear"
   self-check. Today most of these are only ordinary chat answers.
5. **Measuring what Conroy saves (P60-P67, P72).** "Before" numbers, time saved per kind of task (the plan's
   placeholder at line 1608 needs values), the share of drafts sent without edits, return against the plan price, and
   a quarterly recap. No honest "Conroy saved you X" exists yet, and marketing must never overclaim it (PLAN line 87).
6. **Sales and customer care loops (P34, P38-P42, P90-P91).** A summary card after each sales chat or call (budget,
   timing, objections, next step) filed to the customer; a "likely to buy" signal that shows its evidence; follow-up
   series; a day-one plan for the business's own new customers; and the CRM's Active / At risk / Lapsed sorting
   brought into Conroy with dated save actions.
7. **Research with sources (P29-P33, P83, P97).** "What's working in your field" from public posts and videos (needs
   the owner's approval of a video-platform search), customer-language lines and feedback themes from the business's
   own messages and notes. Every result cites where it came from; nothing is invented.
8. **Money watch and people basics (P46-P51, P105-P106).** Cash shortfall warning, unusual-activity check,
   missing-receipt reminders and a month-end checklist, starting from the Expense and Sales Log and Whop (bank feeds
   only if the owner approves a provider); and simple hiring help (job posts, interview booking, CV notes where a
   person always decides), with staff feedback only open and opt-in.

When any of this becomes customer-facing: say "Smart", never "AI"; never "free" or "no cost"; no emoji; "I'm here
for you" where the house rules call for it; plain words; nothing from the PDF's own names or wording.
