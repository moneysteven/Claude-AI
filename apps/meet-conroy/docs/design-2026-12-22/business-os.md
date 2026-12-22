# Run My Business: how Conroy manages a whole business

Design for item 5 of the owner's message of 22 December 2026 (preview `docs/CHANGES-2026-12-22.md`): the owner wants
Meet Conroy to be as smart at running a business as the coach's playbook he sent. This file sets out Meet Conroy's own
version: the weekly, monthly and quarterly rhythm, every feature with its plan and usage, where it lives in the app, how
Conroy asks before he acts, what the preview can show now, and rows for the real app's coverage checklist.

Status: design only. Nothing in the preview (`/home/user/Claude-AI/apps/meet-conroy`), the real app
(`/home/user/meet-conroy`) or the CRM (`/home/user/Claude-AI/apps/conroy-crm`) was changed.

**Revised 22 December 2026 after review.** Findings OS-1 to OS-17, DOC-1 and CH-1 are applied; section 9 lists what
changed for each. DOC-1 and CH-1 ask for edits to repository files this design may not touch; they are written as
instructions for the builder in section 9.2.

Read for this design: `os-feature-map.md` (every idea in the PDF, P1 to P108, and what Meet Conroy has today); plan v2
(`docs/spec/claude-build-prompt-v2.md`) sections 5, 6, 8.6, 8.17, 8.18.1, 8.19, 8.20, 8.22, 8.27, 8.28, 8.31.3,
8.31.6; `docs/COVERAGE.md`, `docs/CONFLICTS.md` K-01, `docs/DATA-MODEL.md`; the preview's screens (`js/views/`), Conroy's
Brain (`js/brain.js`), the sample salon (`js/data.js`, `js/crm.js`); the CRM's `docs/OWNER-DECISIONS.md` (D6, D8, D21)
and `docs/AI-ASSISTANT.md`; and the three sister designs written today: `ask-first.md` (the question card),
`crm-seats.md` (the Department seat) and `thinking-brain.md` (the pulsing emblem for every wait).

**Ideas only.** Nothing here uses the coach's name, program, product names, his names for his methods, lists or
grids, or his prompt wording. Every name below is Meet Conroy's own. Where a PDF idea is used, the internal reference
is its number in `os-feature-map.md` (for example "PDF P13"), never its wording. Those references stay in design
files and are never shown to customers. Once the design files are copied into the repository (section 9.2, DOC-1), a
"P" number means that row of `/home/user/meet-conroy/docs/design/2026-12-22/os-feature-map.md`; nothing points at the
PDF's text copy or its line numbers.

---

## The short version

- **One place, "Run My Business"**, at the top of the My Business tab. It does not add a sixth tab or a second
  assistant. It is the owner's desk: this week, the hand-offs, the departments in order, and the results.
- **A weekly rhythm** built on what Meet Conroy already has: **Monday** Conroy checks where the owner's week went and
  plans the next one (next to the Monday Bottleneck report); **every day** Conroy does the work handed to him and the
  Daily Briefing says what is waiting; **Friday** the owner gets the week's results (hours given back, money in, what
  Conroy did) and one more thing to hand off. **Month end:** a month check. **Quarter:** a quarter report and the next
  quarter's main goal.
- **Every piece of work gets one of four labels:** Stop it · Give it to Conroy · Give it to a person · Keep it. Work
  given to Conroy runs on the engines the plan already has (auto-replies, Routines, My Employee, Auto Post, Find
  Customers). Work given to a person gets a step-by-step guide made by **"Show me once"** and a task in the CRM.
- **A business profile** (voice, offers, customers, goals, rules, the owner's hour), kept as a tab in Conroy's Brain,
  that every answer uses, and **Team answers** so staff ask Conroy how the business does things before they ask the
  owner.
- **The plan's nine departments, set up in a sensible order** (plan 8.19's names: Communications, Customer Service,
  Sales Team, Finance, Marketing, Content Creation, Operations, Human Resources, Business Creation), each with what
  Conroy handles, what he watches and **ready jobs** (one-tap requests that ask at most 3 tap questions, then deliver
  one finished result). Run My Business is the owner's desk, not a tenth department.
- **Results are measured honestly:** a starting point before each hand-off, the owner's own minutes and hour value,
  estimates always labelled, money counted only where it links to Conroy's work, never a promise.
- **Cost:** no new allowance and no new price. Everything that calls the model draws from the plan's existing
  messages, voice minutes or My Employee hours, so every plan keeps its worst-case margin (at least 32% after Whop's
  worst-case fee of 5.2% + US$0.30). Lists, numbers, boards and checklists use no usage. Nothing here draws from the
  CRM's department pot: in the CRM web app only record-only features are offered for now; anything where Conroy
  writes is "in Meet Conroy" (OS-7).
- **Judy Enterprise** gets every feature that needs no connected account or My Employee. Features that do are marked
  "per K-01" until CONFLICTS K-01 sets what a US$25 seat includes (OS-9).

---

## 1. The big picture

### 1.1 In plain words (for the owner)

Most owners are too busy doing the work to run the business. Conroy fixes that in five moves, and then repeats them:

1. **See where the time goes.** Conroy reads the owner's calendar for the last week or two (or listens while they tell
   him their week), sorts every block of time, and says plainly where the hours went, what that cost, and what never
   got done.
2. **Hand work off.** Each piece of work gets a label: stop doing it, give it to Conroy, give it to a person, or keep
   it. Conroy sets up his part himself (after a test run that sends nothing). For a person, the owner shows the task
   once and Conroy writes the guide.
3. **Keep each department running.** Conroy sets the departments up one at a time, in the order that frees the most
   time and brings money soonest, and watches each one: messages waiting, money owed, customers drifting away, stock
   running low.
4. **Count what changed.** Before each hand-off Conroy writes down the starting point. Every Friday he shows the hours
   given back and the money that came in, in plain numbers, marked as estimates where they are estimates.
5. **Do it again.** Every week one more thing is handed off. Every month the team looks at what worked. Every quarter
   Conroy writes up the gains, turns the things that worked into "our way" guides, and sets the next goal.

### 1.2 The rhythm

```
EVERY DAY        Daily Briefing (Home): what Conroy did, what waits for your OK, today's protected time,
                 money today, any clash in tomorrow's calendar.

EVERY WEEK       Monday   Check my week  ->  Hand-off list  ->  Plan my next week   (beside the Monday Bottleneck report)
                          The week's plan feeds Daily Target each day; the five actions stay the quarter's list
                 Mon-Fri  Conroy runs the hand-offs; people follow their guides; the board moves
                 Friday   This week's results (its first line is plan 8.31.6's Friday question)  ->  One more hand-off

EVERY MONTH      Month check: month-end money checklist, team wins, the ideas box, health check reminder

EVERY QUARTER    Quarter report: what changed since the starting point, what becomes "our way",
                 next quarter's main goal and the next three hand-offs
```

Each step is optional and can be moved to another day in Settings. What is on by default (OS-11): items that use no
usage and only show a card are **on**; anything that uses usage or reads a connected account is **off** until the
person turns it on, as with Routines (plan 8.22).

| Rhythm item | Default | Why |
|---|---|---|
| Daily Briefing lines (drafts waiting, money today from records) | On | No usage; records only |
| Monday "Check my week" card (the button only) | On | No usage until the person taps it |
| Monday check reminder (a notice to run the check) | Off | The check itself uses messages |
| Time guard (OS-04), every morning | Off | Reads a connected calendar |
| Friday results card, numbers | On | No usage |
| Friday results words (2 or 3 lines written by Conroy) | Off | 1 routine message a week; template words show instead |
| One more hand-off (OS-25) | On | No usage |
| Month check: checklist, team wins, ideas box | On | No usage |
| Quarter report card, numbers | On | No usage; the written report uses messages only when tapped |
| "What's working in your field" monthly research | Off | Heavy usage |
| Team check-in (OS-30) | Off | Waits on the owner and the attorney |

### 1.3 One week for the sample salon (sample, made up for this design)

Tasha runs the preview's sample salon (Tasha's Beauty Salon, Jamaica). Her main goal this quarter: more weekday
bookings. Conroy works out her hour at about **J$1,500** (money in minus money out over the last three months, from her
Sales and Expense records, divided by the hours she worked; labelled as an estimate she can change, with the working
behind the "?").

- **Where her week went (14 to 20 December):** 52 hours. Doing the hair 31 hours · answering booking messages one by
  one 7 hours · putting out fires 5 hours · admin (invoices, stock) 4 hours · supplier runs 3 hours · posts 2 hours ·
  selling and planning 0 hours (4 planned, all pushed aside).
- **Where the most hours went:** booking messages 7 hours (about J$10,500) · fires 5 hours (about J$7,500) · supplier
  runs 3 hours (about J$4,500).
- **Hand-off list:**
  - Stop it: the Tuesday supplier call that repeats Monday's email.
  - Give it to Conroy: booking replies with her open times and booking link; reminders for unpaid invoices; the Friday
    price post in Auto Post; the supplier order email (drafted for her OK).
  - Give it to a person: washing and prep before braids, and the Monday stock count, to Jhanelle (front desk), each
    with a guide Tasha records once.
  - Keep it: silk presses and braids, new-client consultations, a protected Sunday planning hour, and two weekday
    selling hours for the quarter's goal.
- **Friday, four weeks later (sample):** about 6 hours a week given back (estimate, from her own minutes, after the
  time she spends checking Conroy's drafts), 2 unpaid invoices paid after reminders, booking replies now in about 10
  minutes instead of about 5 hours, 31 of 35 drafts sent as written.

### 1.4 Rules that hold everywhere

- **One Conroy.** Departments are parts of one assistant (plan 8.19, 8.28), not separate bots with their own names.
  My Employee stays the owner's renamable bot for computer work (plan 8.6).
- **Ask first, then a finished result** (section 4 and `ask-first.md`): at most 3 short tap questions on one card,
  only for facts that are missing and would change the result; then one result and one "Next, I'll" step, never a
  menu of ideas.
- **Confirm before anything goes out.** Sending, posting, booking with other people, paying, refunding, removing and
  contacting customers still need the person's Confirm (plan 8.1, 8.28 rules 2 to 4); money steps still need the PIN
  or password. A hand-off can send on its own only where the plan already allows a rule (auto-replies to people who
  wrote first, plan 8.6), with a log and Undo.
- **Own records only, real facts apart from guesses.** Numbers come from the business's own records; estimates are
  labelled "estimate" with a "?" that explains how; Conroy never invents a number, a story or a result (plan 8.28
  rule 6, PLAN line 87 for marketing).
- **Nobody is watched in secret.** The time check reads only the signed-in person's own calendar. An owner cannot run
  it on a staff member's calendar. Staff see what is tracked about their tasks (plan 8.18.1 guardrails).
- **Each person signs in as themselves.** Hand-offs, guides, approvals and answers are recorded under the person who
  did them, in the security log. Every rule is enforced on the server.
- **Customer words:** Smart, never "AI"; never the banned words for price (D-001); no emoji; "Remove", never the other
  word; the exact line "I'm here for you" where Conroy waits for the person; plain words for people who are not
  comfortable with computers. No customer string may use the coach's phrases: tools/qa.js fails on "leak", "buyback",
  "perfect week", "calendar full of green", "no reply needed", "camcorder", "gatekeeper", "replacement ladder",
  "energy audit", "open loops", "proof stack", "cold open", "risk radar", "speed-to-lead", "hook bank" and "master
  prompt" (case-insensitive), and on "Want me to" or "Would you like me to" in Conroy's own lines (OS-1, OS-3).
- **Results, not offers.** When a request matches a job, Conroy does the job. A job that is only a suggestion shows as
  a one-tap result card named for the result ("Call plan for {lead}" [Make it]), never as a yes-or-no offer.

### 1.5 What it costs to run (and why the 32% floor holds)

- **No new allowance, no new price.** The plan allowances in plan v2 section 5 and the CRM's department pot in
  `crm-seats.md` are unchanged. Every feature here either uses no usage (database reads, lists, counts, templates,
  checklists, the board) or draws from an existing meter: messages (routine or standard), build messages, voice
  minutes or My Employee hours. None draws from the CRM department's questions: in the CRM web app only record-only
  features (code R) are offered for now (OS-7).
- **Each meter unit is already priced at or above its worst-case cost** (plan 6.1), and the cost ceiling
  `(0.68 × amount paid) − fees` stops any step that would cross it (plan 6.2). The worst case per plan (every
  allowance used, Whop's worst-case fee) is therefore the same as today: Teeny monthly about 33.5% (45.5% after item
  100), Javell, Sanja and Steven yearly about 34.6% to 34.9% (plan 6.2, Whop figures). The CRM's price by department
  stays at 32.8% or more in the worst case with a share of hosting counted (35.8% on one bill), from about 85 paying
  people (`crm-seats.md`, revised).
- **Judy Enterprise (OS-9).** Features that use My Employee minutes or live connected-account work are "per K-01"
  until K-01 sets what a US$25 seat includes. If they are offered before then, that use is billed at plan v2 6.4's
  double-cost rates (US$0.80 per My Employee hour) with spend limits, so the seat cannot fall below 32%.
- **A Teeny owner running the whole weekly rhythm** uses about 45 of 400 messages a month (design targets; the meter
  decides): the time check about 4 a week (16), the Friday results words 1 routine message a week (4), the Monday
  report 1 routine message a week (4, already in plan 8.18.1), "This week's move" about 3 a week (12, already in plan
  8.31.6), two guides a month (about 6), a share of the quarter report (about 1). If the owner confirms plan 8.23's
  proposal that an everyday message counts as ½, the routine lines halve.
- **Automatic runs only when switched on.** When the allowance runs out, the Friday results and the month check still
  appear with their numbers and template words (no usage), as "This week's move" does today (plan 8.31.6).
- **Outside costs this design may add (none per customer):** a web search cost for research (`ask-first.md` 4.4: the
  provisional rule charges measured cost ÷ US$0.007 in messages, with caps of 5 searches and 5 pages for a quick look
  and 20 and 20 for full research), and Google's verification of the calendar and mail permissions (section 8,
  question 5). No new vendor is signed up for.

---

## 2. Every feature

### 2.0 How to read this section

Each feature has an id (`OS-01` ...) that is also its coverage row (section 6). For each: **Sees** (what the person
sees), **Conroy** (what he does), **Department**, **Needs** (calendar or inbox connection, CRM, Storefront, nothing),
**Plans**, **Why** (the reason for the plan line) and **Usage** (no usage / light / heavy).

Plan codes in the tables and the matrix (2.8):

| Code | Meaning |
|---|---|
| **Y** | Included. |
| **D** | Draft: Conroy prepares it; the person does the last step themselves (the Teeny rule for My Employee, plan 8.6). |
| **P** | Needs people with their own sign-in: shown on an individual plan as "with Judy Team, Judy Enterprise or the CRM". |
| **R** | CRM records only: lists, numbers, reminders, boards and checklists from CRM data, no model call. Each R feature is to be added to the CRM's PHASES.md with its own tables in its schema.sql (OS-7). |
| **MC** | Shown to CRM-only accounts as "in Meet Conroy" and not promised inside the CRM (CRM decision D21). Every feature where Conroy writes text is MC for now (OS-7). |
| **K-01** | Judy Enterprise only: the parts that use My Employee or a connected account wait for CONFLICTS K-01 to set what a US$25 seat includes (OS-9). The rest of the feature is Y. |
| **—** | Not offered. |

Usage classes:

| Class | Meaning | Meter |
|---|---|---|
| **No usage** | App screens, database rows, counts and fixed rules. No model call. | none |
| **Light** | Up to about 6 messages a run (most 1 to 3). The estimate shows before anything that uses more than 1. | messages (routine or standard) |
| **Heavy** | Research with web search, My Employee's cloud computer, Build mode, media, or long inputs. Always shows the usage line and waits for the tap (plan 8.1, `ask-first.md` 2.7). | messages, build messages, My Employee hours, video seconds |

Judy Team seats follow the plan they match (Standard = Javell, Premium = Sanja, plan 5.2). Judy Enterprise is the
owner's December price of US$25 a person a month; what one person's allowance holds is still open (CONFLICTS K-01), so
the "Judy Enterprise" column says "per K-01" for every part that needs My Employee or a connected account, and its
usage comes from whatever K-01 settles. For the CRM, `crm-seats.md` proposes the price by department (US$25 a
department, US$10 each extra person, one shared question pot counted by cost). Nothing here uses that pot: CRM-only
features are either record-only (R, no usage) or in Meet Conroy (MC). If guides or Team answers come to the CRM later,
they get their own design under the CRM's AI-ASSISTANT.md, metered by cost (crm-seats.md, CS-1).

An individual plan (Teeny, Javell, Sanja, Steven) with CRM people added at the CRM's price is not a product today
(OS-8); it is owner question 9.

Message counts in this section are design targets. What the person sees before a run is the meter's own estimate.

### 2.1 The owner's time

#### OS-01 Where did my week go? (the time check)

- **Sees:** a "Check my week" button on the Run My Business hub, on Home on Monday when a check is due, and in chat
  ("Where did my week go?"). The first time, the question card (section 4). While Conroy works, the Thinking Brain
  (medium) with "Checking your week…" and the steps "Reading your week", "Sorting each block", "Finding where your
  time slipped away", "Writing your hand-off list". The result, on one scrolling page:
  1. One firm top line: "Last week you worked 52 hours. 11 went to this quarter's goal. 7 went to answering booking
     messages one by one. Hand those to me first."
  2. **Where your week went:** hours by kind, as labelled bars (colour is never the only signal). The kinds, in our
     words: Doing the work, Meetings, Messages and admin, Selling, Posts and videos, Planning, Putting out fires,
     Travel, Family and personal, Rest.
  3. **On your goal:** hours that moved this quarter's main goal, and hours that did not.
  4. **Was it the plan or the week?** One line: too little time was planned for the goal, or time was planned and got
     pushed aside (with the blocks that were moved or cancelled).
  5. **Where the most hours went:** the three kinds of work that took the most hours away from the goal, each with
     hours and a money cost (hours × your hour, labelled estimate).
  6. **Got no time this week:** goal work with no time at all ("No time went to selling this week, and that is your
     main goal").
  7. **The hand-off list** (OS-02).
  8. The "Based on" line (`ask-first.md` 2.5): "Based on: your calendar 14-20 Dec · your hour about J$1,500 (my
     estimate, after costs) · main goal: more weekday bookings (you said)".
  9. "Next, I'll set up your first hand-off: booking replies. [Go]" and [Plan my next week].
  An optional row under the result, "How did these feel?", lets the owner mark any kind as "gives me energy", "okay"
  or "wears me out". Kept work that wears them out is tagged "Yours for now", the first thing to train someone for.
- **Conroy:** reads each block's title, day, start, end and whether other people were invited (a count only, never
  their emails or the event notes). He sorts each block by kind, asks two things of it (does it move the main goal?
  must it be the owner?) using the business profile (OS-09) and Memory, and works out where the hours went and what
  they cost. He never counts family or rest time as lost. Firm wording, no "maybe" or "try".
- **Department:** Run My Business (the owner's desk). On a team, each person can check only their own week.
- **Needs:** one of: the phone's calendar (read on the device with the phone's permission, section 8 question 2); a
  connected Google Calendar or Outlook calendar (`cloud_app_connections` providers `google_calendar`, `outlook`);
  or nothing: the person types or says their week ("Tell me your week"). With none of these, Conroy uses the app's own
  records (bookings, tasks done, messages answered) and says the result is partial. Most people's Google or Outlook
  calendar already shows in the phone's calendar, so Teeny owners still see it.
- **Plans:** Teeny Y (phone calendar or typed) · Javell, Sanja, Steven Y (also a connected calendar) · Judy Team Y ·
  Judy Enterprise Y with the phone's calendar or typed; a connected calendar per K-01 · CRM-only MC.
- **Why:** reading and sorting a week is a messages job that every plan has (8.18.1 Manager knowledge is on every
  plan); a connected cloud account is My Employee live work, which unlocks on Javell (plan 8.6); the CRM has no
  calendar and no chat (CRM D21).
- **Usage:** light. About 3 to 6 messages a check; the estimate shows first. The input is capped (300 blocks, titles
  cut to 60 characters) so a check cannot grow. Kept afterwards: hours per kind, the findings and the hand-off list;
  event titles are removed after 30 days.

#### OS-02 Hand-off list and the Hand-offs board

- **Sees:** the four labels, each with its items (what it is, hours a week, cost estimate, department) and one button:
  - **Stop it** → "Help me stop it": Conroy drafts a short message to cancel or shorten a repeating meeting, or turns
    off a repeat he runs. Confirm to send.
  - **Give it to Conroy** → OS-06.
  - **Give it to a person** → OS-07, with a guide from OS-05.
  - **Keep it** → becomes protected time in OS-03.
  The **Hand-offs board** (Run My Business → Hand-offs) holds every hand-off with its stage: To start · Trying ·
  Running · Working well · Our way · Stopped. Items arrive from the time check, the Monday Bottleneck report, the
  Business health check, the ideas box (OS-28) or "Add a hand-off". "Remove from the board" (with Undo) takes one off.
- **Conroy:** keeps each stage true to what actually runs (routine runs, auto-replies sent, CRM tasks done). Moves
  Trying to Running after its first week; offers Working well after four good weeks (OS-26).
- **Department:** every department (each hand-off belongs to one).
- **Needs:** nothing.
- **Plans:** Y on every plan; CRM-only R (the board, with hand-offs added by hand; no time check).
- **Why:** the board is the backbone of the whole rhythm and costs nothing to run.
- **Usage:** no usage.

#### OS-03 Plan my next week

- **Sees:** next week, day by day. Protected blocks go in first: the Keep it work, selling time for the main goal,
  family, rest and meals. Meetings and everything else fit around them. Flags from OS-04 show on meetings. Teeny:
  "Add to my phone calendar" beside each block (the phone asks permission; the person taps Add each time). Javell and
  up: "Book my week" (one Confirm adds every protected block to the connected calendar; "Undo" removes the blocks
  Conroy added). Download as PDF (plan item 140).
- **Conroy:** builds the week from the hand-off list, the main goal, the saved open days (`biz.open_days`) and the
  owner's usual hours. He never moves a meeting with other people and never sends an invitation by himself: he drafts
  the message asking to move it.
- **No fourth list (OS-10).** The week's plan is not a new to-do list: each day's protected blocks and hand-offs feed
  that day's **Daily Target**. The five actions from Welcome stay the quarter's list, and the Manager's top 3 stay as
  they are; the Monday plan only picks which of them get time this week.
- **Department:** Run My Business.
- **Needs:** nothing for the plan; a connected calendar to book it.
- **Plans:** Teeny D · Javell, Sanja, Steven Y · Judy Team Y · Judy Enterprise Y for the plan; booking it per K-01 ·
  CRM-only MC.
- **Why:** writing on a connected account is live work (plan 8.6).
- **Usage:** light (about 2 messages). Booking the blocks uses no usage.

#### OS-04 Time guard

- **Sees:** a line in the Daily Briefing: "Tomorrow: the 10:00 supplier meeting has no agenda, and 2:00 to 4:00 runs
  into your selling time." Buttons: [Ask for an agenda] [Move it] [Leave it]. A new invitation that clashes with
  protected time gets a suggested reply.
- **Conroy:** checks the connected calendar each morning by fixed rules, with no model call: no agenda (empty notes),
  no gap (less than 10 minutes between meetings; the person can change it), clash with a protected block. Drafts the
  reply or the agenda request; Confirm to send.
- **Department:** Communications.
- **Needs:** a connected calendar. Off until the person turns it on (1.2).
- **Plans:** Teeny D (the same flags inside the weekly check only, from the phone calendar) · Javell, Sanja, Steven Y
  (every morning) · Judy Team Y · Judy Enterprise per K-01 · CRM-only MC.
- **Why:** watching a calendar every day needs a connection (plan 8.6).
- **Usage:** no usage for the flags; light for each drafted reply.

### 2.2 Handing work off

#### OS-05 Show me once (the guide maker)

- **Sees:** a "Show me once" button on the hub, in each department's Guides tab, on the Smart Notes record screen and
  in chat ("Make a guide for the Monday stock count"). Three ways in:
  - **Record it:** talk while you do the task, like showing someone (a Smart Notes recording, up to 20 minutes; the
    sound of a phone screen recording works too).
  - **Tell me the steps:** type or say them.
  - **Photos:** snap each step (up to 12 photos).
  The result is a **guide**: the title, what it is for, "done means", numbered steps (one action each), a checklist
  to tick, tricky cases ("If the customer already paid, skip step 4"), what never to do, and who to ask. It can be
  edited, read aloud, downloaded as a PDF, and given to a person ([Give it to a person]).
- **Conroy:** writes only from what the person said or showed. Where a step is unclear he writes
  "[Ask Tasha: which shelf?]" instead of guessing. The phone's privacy check (plan 8.23) runs on the transcript and
  photos; card numbers and passwords are masked and the person is told.
- **Department:** the person picks it (Conroy suggests one from the task).
- **Needs:** nothing (the microphone or camera, with the phone's permission).
- **Plans:** Y on every plan · CRM-only MC (Conroy writes the guide, so it is in Meet Conroy for now; OS-7).
- **Why:** turning one recording into a guide is the cheapest way to hand work to a person, and every business has
  someone to hand work to, even a family member.
- **Usage:** light (about 2 to 4 messages for a 10-minute recording; the transcript is already made by Smart Notes).

#### OS-06 Give it to Conroy

- **Sees:** "Give it to Conroy" on any hand-off, any Bottleneck fix, and in chat ("Handle my booking replies"). A
  "When this happens" card shows how it will run, in four lines:
  - When: "a customer asks for open times"
  - I'll: "reply with your open times and your booking link"
  - I'll ask you first: "if they ask for a discount or complain"
  - You'll see: "every reply in your log, with Undo"
  Then **[Try it first]**: a test run on last week's real items that sends nothing and shows what Conroy would have
  done. Then **[Turn it on]**. The first week is "Trying": every outgoing step waits for the person's OK. After it,
  steps run on their own only where the plan already allows an automatic rule for that kind of work (plan 8.6).
  Under the card, a small picture of who does what ("How it runs"): Conroy's steps in gold, people's steps in grey,
  the points where a person steps in.
- **Conroy:** picks the engine the plan already has and never builds a new one: an auto-reply rule (8.6, 8.6.1), a
  Routine (8.22), a My Employee task on the cloud computer (8.6), an Auto Post schedule (8.10), a Find Customers
  campaign (8.19), or a follow-up reminder (8.14). He saves the starting point (OS-22).
- **Department:** any.
- **Needs:** depends on the work: the inbox or WhatsApp, Instagram and Messenger connection for replies; a calendar
  for bookings; My Employee for work on websites; nothing for reminders and drafts.
- **Plans:** Teeny D (drafts and reminders: Conroy prepares, the person sends) · Javell, Sanja, Steven Y · Judy Team Y
  (per seat) · Judy Enterprise D (drafts and reminders); acting in connected accounts or with My Employee per K-01
  · CRM-only R (repeat follow-ups and reminders only, CRM D23).
- **Why:** acting in connected accounts and on the cloud computer is live work (plan 8.6).
- **Usage:** that of the engine: Routines and replies use messages (light); My Employee uses hours (heavy); the test
  run uses the same as one real run.

#### OS-07 Give it to a person

- **Sees:** pick a team member, or "Someone outside the app". For a team member: a due date, the guide attached, and
  the task in their "My tasks" with the checklist. For someone outside: the guide as a PDF, or a private link to the
  guide that ends after 30 days and can be turned off at any time. The owner sees who has what and what is late.
- **Before a guide leaves the app (OS-16).** Guides are written from recordings and photos that may hold customers'
  names, phone numbers or addresses. Before a PDF or link for someone outside is made, the server marks every customer
  name (matched against the CRM), phone number and address it finds in the guide, and the screen shows them: "This
  guide mentions 2 customers and 1 phone number." [Hide these] [Keep them]. [Hide these] is the first button. The link
  page shows only the guide's steps and checklist: no business data, no other guides, no names of staff beyond "ask
  the owner".
- **Conroy:** creates the CRM task (`crm` tasks: person, due date), tells the person in the app, checks in when it is
  late (the Manager knowledge, plan 8.18.1), and counts it in the week's results.
- **Department:** any.
- **Needs:** people with their own sign-in for in-app tasks; nothing to share a PDF or link.
- **Plans:** Teeny, Javell, Sanja, Steven Y (share as PDF or link) and P (in-app tasks) · Judy Team Y · Judy
  Enterprise Y · CRM-only R (a CRM task with a checklist; a guide attaches once it exists in Meet Conroy).
- **Why:** in-app tasks need people who sign in as themselves.
- **Usage:** no usage.

#### OS-08 Before you hire

- **Sees:** when the owner says "I need to hire someone", or when one kind of work in the "Give it to a person" pile
  passes 10 hours a week, a one-page answer: what Conroy can take first (hours), what is left for a person (hours and
  days), the role in one line, the job post (ready job `ppl.job_post`), a first-week plan for the new person, and the
  guides they will need ("No guide yet: Monday stock count. Show me once.").
- **Conroy:** works from the hand-off list and the running hand-offs. The pay figure comes only from the owner. He
  recommends, and never says a hire is unnecessary as a promise.
- **Department:** Human Resources.
- **Needs:** nothing.
- **Plans:** Y on every plan · CRM-only MC.
- **Why:** it is advice from the owner's own records; every plan has the Manager knowledge (plan 8.18.1).
- **Usage:** light.

### 2.3 Knowing the business

#### OS-09 Business profile (the company profile Conroy keeps)

- **Sees:** a tab, **"Your business"**, inside Conroy's Brain (the Memory screen, CONFLICTS K-19), not a new page
  (OS-10). It is linked from My Business and Profile. Sections:
  - **How we sound:** tone, words to use, words to avoid.
  - **What we sell:** offers, prices, what is included, what is not.
  - **Who we serve:** best customers, where they find us, what they love.
  - **Where we're going:** this quarter's main goal, the 3 to 6 month goals.
  - **Our rules:** open days and hours, payment terms, refunds, what we never promise or say.
  - **You:** your hour (an estimate you can change), the work you most want to do yourself, your protected times.
  Each line shows where it came from ("you said", "discovery", "from a chat on 3 Dec") and when. Edit, pause or
  remove any line. On a team, a "Team can see" switch on each section, and a department choice.
- **Conroy:** fills it from discovery (plan 8.17), the question card's answers (`ask-first.md` 2.6) and chats; uses it
  in every answer and every ready job, and shows what he used in the "Based on" line. Prices, offers and hours older
  than 90 days get a one-tap confirm, not a new question (`ask-first.md` 1.4).
- **Department:** Run My Business.
- **Needs:** nothing.
- **Plans:** Y on every plan · CRM-only MC (it feeds guides and Team answers, which are in Meet Conroy for now).
- **Why:** every answer is better when it fits the business; it is the base of everything else.
- **Usage:** no usage to view or edit.
- **Not a second store:** it is a tab over `business_profiles`, `business_facts` (the shared business facts from
  `ask-first.md` 2.6) and the Memory items marked for the team, grouped by section. Conroy's Brain and Memory stay the
  full list.

#### OS-10 Team answers

- **Sees:** a staff member asks Conroy "How do we do refunds?" or "What do I say when someone asks for a discount?" in
  their own Conroy chat (a chip "Ask about how we do things"). The answer comes only from the profile sections and
  guides the owner shared with them, with the source ("From the guide: Refunds"). If Conroy does not know: "I don't
  have that yet. I've asked Kadian for you." The question goes to the department manager or the owner, and their
  answer is saved for next time once they agree.
- **Conroy:** never answers from the owner's private memory, money records or another department's records unless the
  owner shared them. Every Friday the owner and managers get "Questions your team asked", which shows what to write
  down next.
- **How the server keeps it safe (OS-2).** Team answers runs **as the staff member**, under the database's row rules,
  never with the service role (COVERAGE P6-135). `memory_items` and `team_guides` get a member-read policy: a staff
  member may read a row only where `visibility = 'team'`, or `visibility = 'department'` and the row's
  `department_id` is one of theirs, checked with `private.can_access`. Rows marked `owner` stay readable by their
  writer only. A pgTAP proof shows a staff member cannot read owner-only rows or another department's rows (7.1).
- **Department:** Run My Business and Operations.
- **Needs:** people with their own sign-in.
- **Plans:** Teeny, Javell, Sanja, Steven P · Judy Team Y · Judy Enterprise Y · CRM-only MC (in Meet Conroy for now;
  OS-7).
- **Why:** it only makes sense with a team; staff stop waiting on the owner for answers that are already written down.
- **Usage:** light (1 routine message per question).

### 2.4 Departments

#### OS-11 Set up your departments (the order)

- **Sees:** "Set up your departments", a list in order, each with a status (Not started · Setting up · Running), what
  Conroy will handle there, and a "Next" badge on the one to do now. Tapping one shows 1 to 3 suggested hand-offs, each
  with [Try it first].
- **Conroy:** uses the default order below, but moves a department to the front when the Monday Bottleneck report,
  the health check or the time check shows the most hours lost there. A business that is just starting (discovery
  Journey B, plan 8.17) starts with Business Creation, then Sales Team, then Marketing.
- **Plans:** Y on every plan · CRM-only R (a checklist over the CRM's own departments).
- **Usage:** no usage (the path); each hand-off uses its own.

| Order | Department (plan 8.19's name) | What it covers here | Why this place |
|---|---|---|---|
| 1 | Communications | The inbox and admin (My Employee's inbox) | Gives the owner hours back first. Everything after needs that time. |
| 2 | Customer Service | Replies, welcomes, customers who might leave | Customers left waiting cost sales and reviews. |
| 3 | Sales Team | Follow-ups, quotes, the Customer Acquisition Centre | Turns enquiries the business already has into money soon. |
| 4 | Finance | Money today and ahead, My Accountant | Get paid on time and see a money shortfall before it comes. |
| 5 | Marketing | Posts, ads, Auto Post | Bring more people in once the business can answer and convert them. |
| 6 | Content Creation | Videos, scripts, reusing posts | Comes with Marketing, once there is something to say. |
| 7 | Operations | Who does what, busy days, stock, team guides | Schedules, stock and guides as the work grows. |
| 8 | Human Resources | Before you hire, job posts, first week | Hire only after Conroy has taken what he can (OS-08). |
| 9 | Business Creation | What to sell next, websites and apps in Build mode | Tested small before money is spent. |

**Run My Business is the owner's desk, not a department** (OS-6): the hub, Team answers, the weekly numbers and the
quarter live there and in Insights. Names are plan 8.19's; they change only if the owner says so (question 8). No
department is a separate assistant.

**In the data (OS-6):** each hand-off, guide and ready job carries a `work_area` (an enum of these nine areas plus
`owner_desk` for Run My Business), which is separate from `department_id` (the business's own named team: CONFLICTS
K-46 and the CRM's departments in `crm-seats.md`). `department_id` is set as well when the business has teams. So
"Sales Team" the area and "Sales" the owner's team of five are never confused.

Each department screen has the same three parts above its own tools: **Conroy handles** (hand-offs running, with
results), **Ready jobs** (2.5) and **Guides** (that department's guides).

#### OS-12 Communications (inbox and admin)

- **Conroy handles:** sorts the inbox every morning, in Meet Conroy's own way. Receipts, tool alerts, newsletters and
  spam go to a "Receipts and alerts" pile, archived or labelled. Everything else goes into four piles: **Needs you**
  (a reply in the owner's voice is drafted), **Give to a person** (with a one-line note for that team member), **Just
  so you know** (a one-line summary) and **Nothing to answer** (archived). Any item can become a meeting with one tap
  ([Find a time]). Each item shows who it is from, what they want in one line, and Conroy's draft or next step; the
  most urgent are first. Nothing is sent until the owner approves (plan 8.6 manual mode), except auto-reply rules the
  owner turned on. Contacts, promises and decisions found along the way are offered to Memory (one tap to keep).
  Calendar duties are OS-04.
- **Ready jobs:** see 2.5.
- **Needs:** a connected mailbox (Gmail, Outlook or Microsoft 365, by official sign-in; never a password, plan 8.6).
- **Plans:** Teeny D (paste or forward one message: Conroy sorts it and drafts the reply) · Javell, Sanja, Steven Y ·
  Judy Team Y (each person's own inbox) · Judy Enterprise D (pasted messages) and the connected inbox per K-01 ·
  CRM-only MC.
- **Usage:** light per day (design target: about 1 routine message per 10 messages sorted, plus 1 per draft; the
  meter shows the real count).
- PDF ideas used: P20 to P27.

#### OS-13 Customer Service

- **Conroy handles:** answers customers day and night by the auto-reply rules (plan 8.6.1) and stops for a person when
  needed; sends each request to the right team member by the owner's routing rules ("bookings to Jhanelle, complaints
  to Kadian"); welcomes each new customer with a first-week plan; flags customers who might leave.
- **Watches (no usage):** customers whose gap since their last visit or order is twice their usual; unpaid customers;
  complaints with no reply in 24 hours.
- **Needs:** messaging connections for replies; the CRM or Client List for customer history.
- **Plans:** Teeny D (drafts; the owner sends) · Javell, Sanja, Steven Y · Judy Team Y · Judy Enterprise D (drafts)
  and replies through connected accounts per K-01 · CRM-only R (the at-risk list with Active, At risk and Lapsed, and
  reminders).
- **Usage:** light per reply; the watch lists use no usage.
- PDF ideas used: P28, P40 to P42, P90 to P93.

#### OS-14 Sales Team

- **Conroy handles:** after each sales chat or call, a **summary card** filed to the customer: what they need, budget,
  timing, worries, the next step and its date. A **"Ready to buy"** list that shows its evidence for each person
  ("asked the price twice, opened the quote 3 times"). The owner's **"good lead" rules**, set once in taps (budget,
  area, timing), used by Find Customers and Inbound sales. A monthly **"Why we won or lost"** read of closed deals.
  Follow-ups and quotes through the existing Sales Team (plan 8.19).
- **Never:** automatic cold messages (plan 8.6.1); every first message to a stranger is approve-to-send.
- **Needs:** the CRM (deals and customers); messaging connections for chat summaries; Smart Notes for call notes.
- **Plans:** Teeny Y (summaries from pasted chats and notes) · Javell, Sanja, Steven Y · Judy Team Y · Judy
  Enterprise Y from pasted chats and notes; from connected chats per K-01 · CRM-only R (deal lists, the "Ready to buy"
  list from CRM activity, reminders).
- **Usage:** light per summary and per job; lists use no usage.
- PDF ideas used: P34, P37 to P39, P86 to P89.

#### OS-15 Marketing and Content Creation

- **Conroy handles:** "What's working in your field" research once a month if switched on (heavy, asks first); one
  finished piece at a time (one script ready to film, one ad ready to run), each with [Make another] (OS-5); reusing
  one post or video in other shapes and scheduling them in Auto Post (plan 8.10); a "What customers say" list of up to
  12 points in customers' own words, grouped by what customers want, kept up to date from the business's own
  messages, notes and reviews.
- **Needs:** Auto Post for scheduling; the Communications inbox, Smart Notes and reviews for customer words; web
  research; a video platform search only after the owner approves it (section 8 question 4).
- **Plans:** Y on every plan (research heavy, with its usage line) · Judy Team Y · Judy Enterprise Y · CRM-only MC.
- **Usage:** light for writing jobs; heavy for research and media.
- PDF ideas used: P29 to P33, P52 to P54, P81 to P85 (P53 audience targeting left out, 2.9).

#### OS-16 Finance

- **Conroy handles (all from the business's own records, no usage for the numbers):**
  - **Money today** (one sentence in the Daily Briefing, not a table): "Yesterday J$18,400 came in and J$6,200 went
    out. You have about J$52,000 across Whop, cash and the bank (as you logged it)." If something looks unusual, one
    more line with [See why].
  - **Money ahead:** the next 30 and 60 days from invoices due in, bills due out and usual weekly sales; it names the
    first date money may run short, and what would fix it.
  - **Anything unusual?** the same expense twice, an amount far above the usual for that category, a new payee, many
    refunds in a week. It shows the evidence and never accuses anyone.
  - **Missing receipts:** expenses with no photo, as a reminder list.
  - **Month-end checklist** (OS-27) and the numbers on the Insights page (OS-24).
- **Needs:** the Expense and Sales Log, invoices, Whop (sales, balance, payouts). No bank feeds unless the owner later
  approves a provider.
- **Plans:** Y on every plan · Judy Team Y · Judy Enterprise Y · CRM-only R (from CRM accounting: invoices, money in,
  expenses and bills).
- **Usage:** no usage for numbers and lists; light for "Ask Conroy about this".
- PDF ideas used: P46 to P48, P104 to P106.

#### OS-17 Human Resources

- **Conroy handles:** Before you hire (OS-08); the job post; booking interviews into the calendar (drafted
  invitations, Confirm to send); notes on applications; a first-week plan for each new person with the guides they
  need; the team check-in (OS-30).
- **Notes on applications, with care:** Conroy reads the CVs the owner uploads against the job's must-haves and writes
  notes and questions to ask. He never ranks or rejects anyone, never uses age, sex, religion, race, family, health
  or a photo, and says "You decide" on every note. `[Attorney to confirm: Jamaica's Data Protection Act 2020 and
  fair-hiring rules for keeping CVs; how long to keep them]`.
- **Needs:** a calendar for interviews; nothing else.
- **Plans:** Teeny Y (interview booking D) · Javell, Sanja, Steven Y · Judy Team Y · Judy Enterprise Y (interview
  booking in a connected calendar per K-01) · CRM-only R (first-week checklist).
- **Usage:** light.
- PDF ideas used: P49 to P51 (P51 only as the open team check-in), P18, P19.

#### OS-18 Operations

- **Conroy handles:** **Who does what this week** (a simple week per person from tasks, bookings and guides, with a
  flag when one person carries too much); **Busy days ahead** (from past bookings and sales, public holidays and the
  seasons calendar the real app already has, `season_calendars`, `celebration_dates`): a warning with a suggestion for
  staff and stock; **What to reorder** (the low-stock alert, plan 8.20); the team guides library; Team answers (OS-10).
- **Needs:** the CRM tasks, bookings, stock records.
- **Plans:** Y on every plan · Judy Team Y · Judy Enterprise Y · CRM-only R.
- **Usage:** no usage for the lists; light for wording a plan.
- PDF ideas used: P43 to P45.

#### OS-19 Business Creation (products, websites and apps)

- **Conroy handles:** picking which idea to try first, a one-page plan for something new, a small test before money
  is spent, a monthly "What customers are saying" note, and a short note telling customers about something new. For websites and apps the person builds in Build mode
  (plan 8.23): checking a change (the security and legal check, plan 8.21), fixing a problem, updating the how-to, a
  test plan and a before-you-go-live checklist.
- **Needs:** nothing; Build mode for website and app jobs.
- **Plans:** Y on every plan (Build mode jobs use build messages) · Judy Team Y · Judy Enterprise Y · CRM-only MC.
- **Usage:** light for product jobs; heavy for Build mode jobs.
- PDF ideas used: P94 to P103.

#### OS-20 The Run My Business hub (the owner's desk)

- **Sees:** the owner's desk at the top of My Business. On a phone, from the top: **This week** (Monday check, Conroy
  working, Friday results, each with its state), the **Hand-offs** summary (Stop 2 · Conroy 5 · Person 2 · Keep 6),
  **Departments** in set-up order with the "Next" badge, **Results** (hours given back and money in this week, with
  the trend), and a bar "Ask about running my business". Month and quarter appear when they are due.
- **Conroy:** puts the one thing that matters now at the top ("Three drafts wait for your OK").
- **Department:** none: it is the owner's desk, above the departments.
- **Needs:** nothing.
- **Plans:** Y on every plan · CRM-only R (a numbers-only hub: the board, departments, the week's numbers).
- **Usage:** no usage.

#### OS-21 Ready jobs (the catalogue behind every department)

- **Sees:** each department's "Ready jobs" tab: a short list of named jobs, each with one line on the result it gives
  ("A call plan for your newest lead"). Found by asking "What can you do for sales?" too.
- **In chat (OS-1):** when a request matches a ready job, Conroy **runs that job**: he shows its question card only if
  facts are missing, then delivers the result. He never offers it as a yes-or-no question. Where a job is only a
  suggestion (the person did not ask for it, for example a new lead arrived while they asked about something else),
  it shows under the answer as a **one-tap result card named for the result**: "Call plan for Marcia" [Make it]. The
  phrases "Want me to" and "Would you like me to" are banned in Conroy's own lines, and tools/qa.js fails on them.
- **Conroy:** every ready job is one row of the single job catalogue, `public.ready_jobs` (`ask-first.md` 5.1): its
  dotted key, its `work_area`, its question keys (at most 3, from `ask-first.md`'s bank or new keys in section 4),
  its usage class, the expensive step that waits for the card, the shape of the result, and its "Next, I'll" step. The words of the questions ship with the app; the job's instruction text stays
  on the server, versioned (`private.conroy_prompt_content`), like the builder playbooks. Customers never have to
  write long requests.
- **Own words check (OS-4).** Before any job's instruction text is stored in `private.conroy_prompt_content`, a
  reviewer checks it against the PDF's text copy for repeated phrases, numbers and section lists, and rewrites any
  match in Meet Conroy's words, with shapes and counts that fit a small Caribbean business. The check and its date
  are recorded with the row's version.
- **Plans:** per job (2.5).
- **Usage:** per job (2.5).

### 2.5 Ready jobs by department (in our own words)

Every job: the question card first when facts are missing (section 4), then **one finished result**, the "Based on"
line, and one "Next, I'll" step. Where more than one could be made (a script, an ad, a video idea), Conroy makes the one
he recommends and puts **[Make another]** under it; he never hands over a list to choose from (OS-5, OS-31). "Asks"
lists the questions in priority order; `{...}` is filled from the person's own data, built on the server under the
person's own access (`ask-first.md` 2.8); every question also has [Type my own] and [Skip, use your best judgement].

Every job here and every job in `ask-first.md` is one row of the same catalogue, `public.ready_jobs`, with the same
dotted keys (AF-1). The "What you get" line is what customers see; the hidden instruction behind it is written from
Meet Conroy's own needs and passes the own-words check before it is stored (OS-21, OS-4).

In the Plans column, **Y** means Teeny, Javell, Sanja, Steven, Judy Team and Judy Enterprise. **K-01** after Judy
Enterprise marks the part that needs a connected account or My Employee (2.0). CRM-only is **MC** unless the row says
**R** (record-only, no model call).

**Communications (inbox and admin)**

| Job | What you get | Asks (at most 3) | Plans | Usage |
|---|---|---|---|---|
| `admin.sort` Sort my inbox | Your inbox in four piles, with replies drafted for the ones that need you (OS-12) | Who on your team can take messages? [{people}] [Nobody yet] (asked once) | Teeny D; Judy Enterprise D, connected inbox K-01; others Y; CRM-only MC | light |
| `admin.reply` Reply like me | One reply in your voice, ready to send | None usually; the message is the input | Y | light |
| `admin.agenda` Meeting agenda | A short agenda: why you are meeting, the points in order, and what must be decided before you leave | What is the meeting for? [Decide something] [Plan work] [Check progress] [Meet a customer] | Y | light |
| `admin.meeting_notes` Notes and to-dos | From a Smart Notes recording: what was decided, and who does what by when, filed as tasks | Who was there? [{people}] (only to assign tasks) | Y | light |
| `admin.next_week` Plan my next week | OS-03 | None after the first week check | Teeny D, others Y | light |

**Customer Service**

| Job | What you get | Asks | Plans | Usage |
|---|---|---|---|---|
| `care.welcome_plan` Welcome a new customer | A welcome message ready to send, and a short list for their first days (what you do, what they do) so they get what they paid for quickly | Who is the new customer? [{customers}] · What did they buy? [{products}] | Y | light |
| `care.might_leave` Customers who might leave | The list from your records, each customer with one dated step and who does it | What can you really offer to bring them back? [A reminder only] [Money off] [A bonus or extra] [Nothing extra] | Y, CRM-only R (the list only) | light (the list: no usage) |
| `care.thank_you` Thank a regular customer | A thank-you message for a customer who reached a milestone (their tenth visit, a year with you), with the next thing that fits them and how to book or buy it | Who? [{customers}] · What fits them next? [{products}] | Y | light |
| `care.check_in` Check in with a big customer | Talking points for a call with a regular customer: what they bought and how it went (from your records), one question to ask them, and one thing to offer next | Who? [{customers}] | Y | light |
| `care.complaint` Answer a complaint | A calm, honest reply that offers only what is real, and who should handle it | What did they say? [Late] [Not happy with it] [Wrong item] [Rude service] · What can you offer? [Redo it] [Refund] [Money off next time] [Sorry only] | Y | light |
| `care.questions` Answers to common questions | The answer list for auto-replies, built from the questions customers really ask you | Where should I look? [My messages] [My notes] [Paste them] | Y (Teeny pastes) | light |

**Sales Team** (also `ask-first.md` 3.1: `sales.message`, `sales.follow_up`, `sales.objection`, `sales.pricing`,
`sales.quote`; and 3.10: `sales.plan`)

| Job | What you get | Asks | Plans | Usage |
|---|---|---|---|---|
| `sales.callback` Call plan for a new lead | A call plan for your newest lead: what to say first (about 30 seconds: who you are and why you are calling about what they asked), the two or three things to find out for your kind of business, and the next step to agree. Your notes save to the customer afterwards | Which lead? [{leads}] · What makes a good lead for you? [Budget over {x}] [In my area] [Needs it this month] (saved once) · How will you reach them? [Call] [WhatsApp] | Y | light |
| `sales.openers` First messages to new followers | For each person who followed or messaged you and is in your customer list, a first message written for them by name, sent one at a time after you check it, with a follow-up if they do not reply | Where? [Instagram] [WhatsApp] [Facebook] · Any proof to share? [A review] [A photo of work] [None] | Y | light |
| `sales.call_prep` Before a sales call | One page for the call: what you know about them from your records, what they asked for, the questions that matter for your kind of business, the price you will quote, and the next step to ask for | Who? [{customers}] · What are you offering? [{products}] | Y | light |
| `sales.summary` Sum up this conversation | What they want, what is holding them back, and what happens next and when, filed to the customer | Which customer? [{customers}] (only if not linked) | Y | light |
| `sales.won_lost` Why we won or lost | Once a month, what your closed sales have in common, each point with the sales behind it | None | Y, CRM-only R (counts only) | light |
| `sales.ready_to_buy` Who's ready to buy | The list, with the reason for each person ("asked the price twice") | None | Y, CRM-only R | no usage (list); light (wording) |

**Marketing and Content Creation** (also `ask-first.md` 3.3: `mkt.post`)

| Job | What you get | Asks | Plans | Usage |
|---|---|---|---|---|
| `mkt.whats_working` Your next video idea | Looks at public posts and videos in your field that did well recently, and brings back **the one idea to film first**, fully drafted (a title, what to show first, what to say), built on your own stories, with a link to each post it learned from. Under it, at most two titles marked "Next week". Never a copy of someone else's post | What's your field, in a few words? (`biz.field`, saved) · Who watches? [{best customer}] · Where do you post? (`biz.post_where`) | Y | heavy (research; the video search waits on the owner's approval) |
| `mkt.short_script` Short video script | One script ready to film: it starts with a question customers really ask you, answers it with something true from your business, and ends with what to do next. [Make another] | Topic? [{products}] [Type my own] · A true story? [Use one from Memory] [Type my own] [Skip] (skipped: "[YOUR STORY]", never invented) · What should viewers do? (`biz.cta`) | Y | light |
| `mkt.long_outline` Longer video plan | A plan for a video of about 5 minutes: what to show first, the parts in order, where a customer's real words fit, what to ask viewers to do, and the extra shots to film | What's it about? [{products}] · Who for? [{best customer}] | Y | light |
| `mkt.customer_words` What customers say | Up to 12 points in your customers' own words, grouped by what they want, each with where it came from | Where should I look? [My messages] [My notes] [Reviews] [Paste them] | Y | light (heavy for long sources, shown first) |
| `mkt.ad_ideas` One ad, ready to run | One ad for one platform: the words, a picture idea and the real proof behind it (a review or a result from your records). [Make another] | Platform? [Facebook and Instagram] [TikTok] [YouTube] [Google] · Who? [{best customer}] · Budget? [Under US$50] [US$50 to 200] [More] | Y | light |
| `mkt.email` Email to your customers | One email ready to send from your own mailbox: a subject, a short note about something real this week, and one thing to do (book, buy or reply). Sent only after you approve, with an unsubscribe link and your address (plan 8.6) | What's it about? [{products}] [News] · What should they do? (`biz.cta`) | Y (sending from a connected mailbox: Javell and up; Judy Enterprise K-01) | light |
| `mkt.reuse` Use it again | One post or video turned into other shapes and scheduled in Auto Post | Which one? [{recent posts}] | Y | light, media heavy |

**Finance** (also `ask-first.md` 3.5: `fin.payment_link`, `fin.discount_code`, `fin.invoice`, `fin.receipt`,
`fin.refund`; and 3.10: `fin.capital`)

| Job | What you get | Asks | Plans | Usage |
|---|---|---|---|---|
| `fin.money_today` Money today | OS-16 | None | Y, CRM-only R | no usage |
| `fin.money_ahead` Money ahead | OS-16 | None (usual sales come from records) | Y, CRM-only R | no usage; light to explain |
| `fin.unusual` Anything unusual? | OS-16 | None | Y, CRM-only R | no usage |
| `fin.receipts` Missing receipts | OS-16 | None | Y, CRM-only R | no usage |
| `fin.month_end` Month-end checklist | A tick list for closing the month: what to check, who does it and by which day, with your country's tax name | Who helps with your books? (`fin.books_help`: [{people}] [Just me] [An accountant outside], saved) | Y, CRM-only R | no usage (template); light if reworded |

**Human Resources**

| Job | What you get | Asks | Plans | Usage |
|---|---|---|---|---|
| `ppl.before_hire` Before you hire | OS-08 | None after the week check | Y | light |
| `ppl.job_post` Job post | A plain, fair post: the work, the hours, the pay (your figure only, else "[PAY]"), how to apply | What's the role? [Type my own] · Hours? [Full time] [Part time] [A few days] · Pay? [Type it] [Skip] | Y | light |
| `ppl.interviews` Book interviews | Times offered from your calendar and the invitations drafted; you confirm each | How long is each interview? [15 min] [30 min] [1 hour] | Teeny D; Judy Enterprise K-01; others Y | light |
| `ppl.cv_notes` Notes on applications | OS-17 | Which job? [{open roles}] | Y | light |
| `ppl.first_week` First week for a new person | A checklist, the guides to read, who helps, and what "done" means by Friday | Who? [{people}] · Their role? [{departments}] | Y, CRM-only R (the checklist) | light |

**Operations**

| Job | What you get | Asks | Plans | Usage |
|---|---|---|---|---|
| `ops.week` Who does what this week | OS-18 | None | Y, CRM-only R | no usage; light to reword |
| `ops.busy_days` Busy days ahead | OS-18 | None | Y, CRM-only R | no usage |
| `ops.reorder` What to reorder | The low-stock list with suppliers from Memory, and a draft order (approve to send) | None | Y, CRM-only R (the list) | no usage; light for the draft |
| `ops.when_this_happens` Hand this to Conroy | OS-06 from a sentence ("When a deposit comes in, confirm the booking") | `ask-first.md` style: when, what, ask you first? | Teeny D; Judy Enterprise K-01 for connected accounts; others Y | per engine |

**Business Creation (products, websites and apps)** (also `ask-first.md` 3.4 and 3.6: `store.product`,
`store.ideas`, `build.website`)

| Job | What you get | Asks | Plans | Usage |
|---|---|---|---|---|
| `prd.which_first` Which idea first? | The one idea to try first from your list, for the time and money you have, with one line on why it beats the others | The ideas? [Use my ideas in Memory] [Type them] · What do you have for it? [Time only] [Some money] [Time and money] | Y | light |
| `prd.one_page` A plan on one page | For something new: what it is, who it is for, what it costs to start, the first steps, and how you will know it is working | What is it? [Type my own] · Who for? [{best customer}] | Y | light |
| `prd.small_test` Try it small first | One small way to try the idea this week for little or no money, and the number that tells you to go ahead or stop | What do you want to try? · How much can you spend on it? [Nothing extra] [Under US$50] [More] | Y | light |
| `prd.customers_say` What customers are saying | Once a month, a short note: what customers asked for most, what they liked and what they complained about, each with a real example and where it came from, and the one change Conroy recommends | Where should I look? [My messages] [Reviews] [My notes] | Y | light (heavy for long sources) |
| `prd.whats_new` Tell customers what's new | A short message telling customers what is new and how it helps them, ready to post or send | What's new? [Type my own] | Y | light |
| `build.check` Check my change | The security and legal check (plan 8.21) on the part of your website or app you just changed | Which project? [{builder projects}] | Y | heavy (build messages) |
| `build.fix` Fix a problem | Conroy finds what went wrong in your website or app, fixes the smallest part that solves it, and shows you it works | What went wrong? [Type my own] · Where? [{builder projects}] | Y | heavy |
| `build.howto` Update the how-to | Your project's how-to brought up to date with what changed | Which project? | Y | heavy |
| `build.tests` Check it still works | Conroy tries what customers do on your site or app (open it, order, pay, book) and tells you what broke | Which part? [Type my own] | Y | heavy |
| `build.go_live` Before you go live | A short tick list for putting your website or app live, and how to go back if something goes wrong | Which project? | Y | heavy |

**Run My Business (the owner's desk)** (keys start `owner.`; also `ask-first.md` 3.9: `plan.five_things`)

| Job | What you get | Asks | Plans | Usage |
|---|---|---|---|---|
| `owner.week` Check my week | OS-01 | Section 4 (first time only) | Y | light |
| `owner.decide` Help me decide | One recommendation, the other ways considered and why not, and what would change Conroy's mind (the owner's "results, not options" rule) | What are you deciding? [Type my own] · By when? [Today] [This week] [This month] | Y | light |
| `owner.team_meeting` Team meeting plan | An agenda from your tasks and results: what was promised last week and whether it happened, this week's priorities, who does what | None | P; Judy Team Y; Judy Enterprise Y; CRM-only R (from CRM tasks, template words) | light (template: no usage) |
| `owner.quarter` Quarter report | OS-29 | None | Y, CRM-only R (numbers and template words) | light |

### 2.6 Measuring and repeating

#### OS-22 Starting point

- **Sees:** on each hand-off: "Before: 7 hours a week. Now: about 1 hour checking." Tap for how it was worked out.
- **Conroy:** when a hand-off starts, saves how often the work happens, how long it takes each time (from the time
  check, or one tap question), what it costs now (hours × the owner's hour, or a staff cost the owner types), and one
  quality figure where the records show it (for example how long replies take, from Communications).
- **Department:** every department.
- **Needs:** nothing.
- **Plans:** Y on every plan, CRM-only R.
- **Usage:** no usage.
- This replaces the plan's open `[Owner to fill in: time-saved values per task type]` (plan 8.31.3) with each owner's
  own minutes, falling back to that table only when the owner skips (section 8 question 3).

#### OS-23 This week's results (Friday)

- **Sees:** a Friday card on Home (16:00 local time, or the day the person picks) and the full page in Insights. It is
  the only Friday card (OS-10): **its first line is plan 8.31.6's Friday progress check** ("Did you post it? How did it
  go?", with tap answers), so the plan's Friday check and these results never show as two cards.
  - **Hours given back** (estimate): for each running hand-off, times done × the minutes it used to take, minus the
    time the person spent checking Conroy's work (measured by the app on the review screens; see "Review time"
    below).
  - **Money in:** sales after fees (Whop), invoices paid, leads won, against the starting point. A separate line
    shows only the money **linked to Conroy's work**: a payment link Conroy sent that was paid, a reminder followed by
    payment within 7 days, a lead Conroy found that was won.
  - **Drafts sent as written:** the share of Conroy's drafts approved with no change.
  - **Reply speed:** typical time to first reply to customers.
  - **What Conroy did:** counts per hand-off.
  - **Worth it?** "Your plan cost about US$X this week. Conroy's work was worth about US$Y (estimate)." Never a
    promise; never used in marketing (PLAN line 87).
  - **What you changed most (OS-15):** the 3 drafts the person changed most this week, each showing Conroy's words
    and what was sent. One tap, [Remember this], saves the change as a "How you like things" fact in Memory ("Say
    'Good day' instead of 'Hi'"), so Conroy writes it that way next time. No usage, unless the person taps [Sum it up
    for me], which uses 1 routine message to put the change into one line.
  - Under it: one more hand-off (OS-25) and the PDF download.
  On a team, each person sees their own results.
- **Review time, handled with care (OS-14).** Each person's own review time is visible **only to them**. Managers and
  the owner see a department's total review time only when 3 or more people are counted in it, never one person's.
  The first time a review screen opens, it says once: "The app counts how long checking takes, to work out the time
  Conroy saves you." (plan 8.18.1: staff see what is tracked about them.)
- **Conroy:** computes the numbers from records; writes two or three plain lines about them (off by default, 1.2;
  template words otherwise).
- **Department:** Run My Business.
- **Needs:** nothing (each number shows only when its source exists).
- **Plans:** Y on every plan, CRM-only R (numbers and template words).
- **Usage:** no usage for the numbers; 1 routine message (US$0.0035, as the Monday report in plan 8.18.1) for the
  words, or template words when out of messages.

#### OS-24 The numbers page (the Insights KPI page, rebuilt)

- **Not a new page (OS-10).** This is the existing Insights KPI page, rebuilt; there is no second dashboard.
- **Sees:** in Insights, the KPI page as plain cards, one per number: this week's figure, how it moved over the last
  4 weeks (a small line), the goal where one is set in Goals, and a plain sentence ("Behind your goal by 3 bookings").
  Warning signs are in words as well as colour. Numbers: sales, new customers, leads and won leads, replies waiting,
  money owed, posts published, stock warnings. Download as PDF.
- **Conroy:** builds it from the business's own records; "Ask Conroy about this" explains a number.
- **Department:** Run My Business and Finance.
- **Needs:** whichever records exist (sales, CRM, Find Customers, Communications, Auto Post).
- **Plans:** Y on every plan, CRM-only R (from CRM numbers).
- **Usage:** no usage; light for "Ask Conroy about this".

#### OS-25 One more hand-off (the weekly habit)

- **Sees:** under the Friday results: "Next week, hand me one more thing: the supplier order email. [Set it up]
  [Not now]". A count on the hub: "Hand-offs running: 6".
- **Conroy:** picks the single best next one from the hand-off list or the Bottleneck report. Never more than one a
  week; "Not now" waits a week.
- **Plans:** Y on every plan, CRM-only R (from hand-offs added by hand).
- **Usage:** no usage.

#### OS-26 Make it our way (a proven win becomes the standard)

- **Sees:** after four weeks in "Working well" (fewer hours, at least 8 in 10 drafts sent as written, no new
  complaints), a card: "Booking replies are working. Make this our way?" [Make it our way]. The result is a guide
  saved in Team guides as "Our way, version 1": what Conroy does, what a person does, when a person steps in, who
  checks, and the "How it runs" picture. Then a one-tap result card, never a yes-or-no offer: "Booking replies for
  Sales Team: same set-up, starts as Trying" [Set it up] (OS-1).
- **Conroy:** writes the guide from the running set-up (the rule, the routine, the guide), not from scratch; copying
  creates a new hand-off in "Trying" with its own test run.
- **Department:** every department.
- **Plans:** Y on every plan (on an individual plan it is the owner's own guide) · copying to another department and
  sharing with the team P · Judy Team Y · Judy Enterprise Y · CRM-only MC (Conroy writes the guide).
- **Usage:** light.

#### OS-27 Month check

- **Sees:** on the last working day of the month: the **month-end checklist** (`fin.month_end`), **Team wins** (each
  department's hand-offs and results this month; anyone can add one line about what they handed to Conroy), the
  **ideas box** to review (OS-28) and the existing monthly reminder to run the Business health check (plan 8.18.1,
  opt-in).
- **Conroy:** fills the checklist and the wins from records.
- **Plans:** Y on every plan (Team wins P) · Judy Team Y · Judy Enterprise Y · CRM-only R.
- **Usage:** no usage; light for any wording.

#### OS-28 Ideas box

- **Sees:** staff tap "I have an idea for Conroy": "What job could Conroy take from you?" (type or speak). It goes to
  their department manager and the owner. [Add to hand-offs] puts it on the board as "To start", credited to the
  person who suggested it (shown in Team wins).
- **Plans:** P on individual plans · Judy Team Y · Judy Enterprise Y · CRM-only R.
- **Usage:** no usage.

#### OS-29 Quarter report

- **Sees:** in the first week of each quarter, a card and a downloadable PDF: what changed since the starting points
  (hours given back, money in and money linked to Conroy's work, reply speed, drafts sent as written), hand-offs running
  and those made "our way", what to stop, and the next step: "Next quarter's main goal?" [Keep: more weekday bookings]
  [Change]. Then the next three hand-offs, and where the hours given back will go (they become protected time in
  OS-03, so they are not eaten by fires).
- **Conroy:** computes and writes it; saves the main goal to the business profile.
- **Plans:** Y on every plan, CRM-only R (numbers and template words).
- **Usage:** light (about 3 messages), or no usage with template words.

### 2.7 Team care and rules

#### OS-30 Team check-in (open and opt-in)

- **Sees:** once a month, if the owner turns it on, staff get three tap questions they may answer or skip: "How was
  your workload this month?" [Too much] [About right] [Too little] · "What slowed you down?" [Waiting on answers]
  [Too many messages] [Not enough guides] [Tools] [Type my own] · "What job could Conroy take from you?" (type). The
  last answer goes into the **Ideas box** (OS-28) as an idea, not into the check-in's themes (OS-10), so there is one
  place for ideas. The owner sees themes and counts only, and only once at least 5 people have answered. No names.
- **Never:** reading staff chats or messages for mood, scoring a person, or anything secret (plan 8.18.1 guardrails,
  PLAN line 1295). Staff are told exactly what is collected and who sees it before they answer.
- **Plans:** P on individual plans · Judy Team Y · Judy Enterprise Y · CRM-only R. Switched off until the owner and
  the attorney agree (section 8 question 7).
- **Usage:** no usage.

#### OS-31 Conroy's last look, and one recommendation

- **Rule (server prompt, no screen):** before Conroy hands over any result he checks three things: plain words, usable
  today, the next step is one tap. If the owner's plan is weak (for example a discount below cost), he says so kindly,
  with the reason and a better way. When the owner must choose, he recommends one and says in one line why not the
  others; he never hands over a menu (the owner's 12 December rule).
- **Plans:** Y everywhere. **Usage:** no usage.

### 2.8 Plan matrix

"K-01" in the Judy Enterprise column: the part that needs My Employee or a connected account waits for K-01; the rest
is Y (2.0). CRM-only: R is record-only inside the CRM; MC is "in Meet Conroy".

| Id | Feature | Teeny | Javell | Sanja | Steven | Judy Team | Judy Enterprise | CRM-only | Usage |
|---|---|---|---|---|---|---|---|---|---|
| OS-01 | Where did my week go? | Y (phone or typed) | Y | Y | Y | Y (own) | Y (phone or typed); connected calendar K-01 | MC | light |
| OS-02 | Hand-off list and board | Y | Y | Y | Y | Y | Y | R (by hand) | none |
| OS-03 | Plan my next week | D | Y | Y | Y | Y | Y; booking K-01 | MC | light |
| OS-04 | Time guard | D (in the check) | Y | Y | Y | Y | K-01 | MC | none / light |
| OS-05 | Show me once | Y | Y | Y | Y | Y | Y | MC | light |
| OS-06 | Give it to Conroy | D | Y | Y | Y | Y | D; acting K-01 | R | per engine |
| OS-07 | Give it to a person | Y (PDF, link) / P | Y / P | Y / P | Y / P | Y | Y | R | none |
| OS-08 | Before you hire | Y | Y | Y | Y | Y | Y | MC | light |
| OS-09 | Business profile (tab in Conroy's Brain) | Y | Y | Y | Y | Y | Y | MC | none |
| OS-10 | Team answers | P | P | P | P | Y | Y | MC | light |
| OS-11 | Set up your departments | Y | Y | Y | Y | Y | Y | R | none |
| OS-12 | Communications (inbox and admin) | D | Y | Y | Y | Y | D; connected inbox K-01 | MC | light |
| OS-13 | Customer Service | D | Y | Y | Y | Y | D; connected replies K-01 | R | light |
| OS-14 | Sales Team | Y | Y | Y | Y | Y | Y; connected chats K-01 | R | light |
| OS-15 | Marketing and Content Creation | Y | Y | Y | Y | Y | Y | MC | light / heavy |
| OS-16 | Finance | Y | Y | Y | Y | Y | Y | R | none / light |
| OS-17 | Human Resources | Y (interviews D) | Y | Y | Y | Y | Y; interview booking K-01 | R | light |
| OS-18 | Operations | Y | Y | Y | Y | Y | Y | R | none / light |
| OS-19 | Business Creation | Y | Y | Y | Y | Y | Y | MC | light / heavy |
| OS-20 | Run My Business hub | Y | Y | Y | Y | Y | Y | R (numbers) | none |
| OS-21 | Ready jobs catalogue | Y | Y | Y | Y | Y | Y (K-01 where 2.5 says) | per job (2.5) | per job |
| OS-22 | Starting point | Y | Y | Y | Y | Y | Y | R | none |
| OS-23 | This week's results | Y | Y | Y | Y | Y | Y | R (template words) | none / 1 routine message |
| OS-24 | The numbers page (Insights KPIs) | Y | Y | Y | Y | Y | Y | R | none |
| OS-25 | One more hand-off | Y | Y | Y | Y | Y | Y | R | none |
| OS-26 | Make it our way | Y (own) / P | Y / P | Y / P | Y / P | Y | Y | MC | light |
| OS-27 | Month check | Y (wins P) | Y | Y | Y | Y | Y | R | none |
| OS-28 | Ideas box | P | P | P | P | Y | Y | R | none |
| OS-29 | Quarter report | Y | Y | Y | Y | Y | Y | R (numbers) | light |
| OS-30 | Team check-in | P | P | P | P | Y | Y | R | none (switched off) |
| OS-31 | Last look, one recommendation | Y | Y | Y | Y | Y | Y | MC | none |

P on an individual plan means "with Judy Team, Judy Enterprise or the CRM" (OS-8).

Why the lines fall where they do, in five rules:
1. **Reading, writing and advice from the business's own records:** every paid plan, from its messages.
2. **Acting inside connected accounts or on the cloud computer:** Javell and up, because that is My Employee live work
   (plan 8.6); Teeny gets the same result as a draft the person finishes.
3. **Anything that involves other people in the business:** plans with people who sign in as themselves.
4. **Judy Enterprise:** everything, except the parts that need My Employee or a connected account, which wait for
   K-01 (or are billed at plan v2 6.4's double-cost rates with spend limits if offered sooner).
5. **CRM-only:** inside the CRM, only what runs on CRM records with no model call (R). Anything where Conroy writes
   is "in Meet Conroy" (MC) until the CRM has its own design for it, metered by cost (OS-7, CRM D21).

No line is drawn by cost: every plan keeps its margin because usage comes out of its existing allowance (1.5).

### 2.9 Left out on purpose

- **Sending people off to follow outside creators and tool lists** (PDF P15, P57): Meet Conroy's promise is help
  without getting technical; the in-app habit is OS-25.
- **Targeting the audiences most likely to buy through ad platforms** (PDF P53): needs ad-account connections the
  owner has not approved. The small version (who buys most, from the business's own sales) is on the numbers page
  (OS-24).
- **The coach's program, offers and recommended products** (PDF P108): another company's brand.
- **Reading staff feelings from their messages** (PDF P51 as written): replaced by the open, opt-in check-in (OS-30).
- **"Give me three options" as a habit** (PDF P75): conflicts with the owner's results-not-options rule; replaced by
  one recommendation with the reasons (OS-31).

---

## 3. Where it lives in the app

### 3.1 Navigation (real app: Home, My Business, Communications, Insights, Profile; plan 8.19)

| Tab | What the operating system adds | What it does not add |
|---|---|---|
| **Home** | Up to two lines in the Daily Briefing ("3 drafts wait for your OK", "Selling time 10 to 12 today"), Money today, Time guard flags. One rhythm card at a time, by day: Monday "Check my week" (beside the Monday Bottleneck report), Friday "This week's results", month end "Month check", first week of a quarter "Your quarter". | No new Home section; Home stays uncrowded (plan 8.19). |
| **My Business** | **Run My Business** at the top (the hub, OS-20). Each department screen (plan 8.19's nine, with their names) gets three parts above its own tools: Conroy handles · Ready jobs · Guides. **Team guides** live here, with a link to the Business profile tab in Conroy's Brain (OS-09). | No new department; the plan's departments keep their names; Run My Business is the owner's desk, not a department. |
| **Communications** | The inbox piles (OS-12), the "Give to a person" pile, summary cards on customer conversations (OS-14). | No second inbox. |
| **Insights** | The KPI page rebuilt as the numbers page (OS-24), this week's results history, Quarter reports and week check history, beside the bottleneck trend and health check history. | No second dashboard: OS-24 is the KPI page. |
| **Profile** | Connected apps gets the calendar (read for the check; booking as a separate permission). Settings: rhythm days and times, the gap between meetings, Team check-in on or off. | |

Staff on a team see the same tabs, cut to their access areas (`private.can_access`): their own week, their tasks and
guides, Team answers, the ideas box and their department's ready jobs. They do not see the owner's results, money or
hour value unless the owner shared them.

### 3.2 Ties to what already exists (no duplicates)

| Existing piece | How the operating system uses it | Not duplicated |
|---|---|---|
| Home and the Daily Briefing (8.19, 8.20) | Adds lines and the rhythm cards; the briefing stays built from records with no usage. | No second morning summary. |
| Monday Bottleneck report (8.18.1) | Its top problems feed the hand-off list and the department order; its one-tap fixes can become hand-offs. | No second weekly problem report. |
| Daily Target, the five actions, the Manager's top 3 | The Monday plan (OS-03) feeds Daily Target each day; the five actions stay the quarter's list; the Manager's top 3 are unchanged. | No fourth planning list. |
| Insights KPIs | Rebuilt as the numbers page (OS-24). | No second numbers page. |
| Conroy's Brain (K-19) | The Business profile is a tab inside it (OS-09). | No new profile page. |
| Business health check (8.18.1) | Its findings feed the department order; its monthly reminder sits in the Month check. | |
| "This week's move" and the Friday check (8.31.6) | Becomes one item on the Monday plan; the Friday question is the first line of the Friday results card (OS-23). | One Friday card. |
| Departments (8.19) | Each gets Conroy handles, Ready jobs and Guides. | No new departments or bots. |
| CRM (D-027, CRM spec) | Departments, people, managers, tasks and access areas are the CRM's. "Give it to a person" makes a CRM task. | No second org chart or task list. |
| My Employee (8.6) | Runs every hand-off that needs the inbox, the calendar or the cloud computer, under its own name and hours. | No second worker. |
| Memory and Routines (8.22) | Memory holds the facts the business profile shows; each "Give it to Conroy" hand-off on a schedule is a Routine with its dry run. | The profile is a tab over Memory and `business_facts`; hand-offs reuse Routines. |
| The ideas box (OS-28) | The check-in's idea question (OS-30) and staff suggestions both land here. | One place for ideas. |
| Smart Notes (8.14, addendum 13 Nov) | "Show me once" recordings are Smart Notes recordings with their transcript. | No second recorder. |
| Goals, streaks (addendum 12 Nov) | The main goal is a goal; "Hand-offs running" uses the streak and win pieces (8.32). | |
| Money made with Conroy (8.31.3) | Friday results use its sales and leads; its "time saved" uses the starting points. | One money source. |
| Plan suggestions (8.27) | Unchanged; the rhythm never nudges an upgrade except at a real limit. | |

### 3.3 Phone, tablet and laptop

- **Phone (one column):** the hub as stacked cards: This week, Hand-offs (the four labels as chips with counts; tap a
  chip to filter), Departments (a sideways row in set-up order with the "Next" badge), Results. A department screen
  has tabs: Conroy handles · Ready jobs · Guides · then its own tools. The time check result is one scrolling page with
  the hand-off list last. Buttons at least 44 px. Bottom tabs unchanged.
- **Tablet (two columns):** left, This week and Departments; right, the Hand-offs board as a list with details.
  Department screens as list and detail. The time check shows the week as a 7-day grid above the findings.
- **Laptop (sidebar plus three columns):** left, the rhythm (week, month, quarter); centre, the Hand-offs board as
  four columns (Stop it · Give it to Conroy · Give it to a person · Keep it), cards can be dragged between columns,
  with "Move to…" on every card for keyboards and screen readers; right, the Conroy panel for the selected item.
  The numbers page as a grid of small charts with words for every warning.
- **Everywhere:** colour is never the only signal (labels on every bar and pile), right-to-left for Arabic, the 20
  languages and Patois mode for Conroy's words, Day and Night looks.

### 3.4 Waiting

Every wait uses the Thinking Brain from `thinking-brain.md`, and every string below is in its section 8 list (TB-5):

- the week check: **medium** brain, "Checking your week…", steps "Reading your week", "Sorting each block", "Finding
  where your time slipped away", "Writing your hand-off list";
- "Your next video idea" (`mkt.whats_working`): **medium** brain, "Researching your field…", with the one research
  step list ("Understanding your question", "Finding sources", "Checking the facts", "Writing your answer");
- "Show me once": **medium** brain, "Making your guide…", steps "Listening to your recording", "Writing the steps",
  "Making the checklist";
- the Friday results, the month check and the quarter report: **small** brain, "Getting this week's results…",
  "Making your month check…", "Making your quarter report…";
- ready jobs: **small** brain beside "Conroy is writing…".

While the question card waits for the person, the status line says "I'm here for you" and the emblem is calm.

---

## 4. How Conroy asks before he acts

### 4.1 The rule, applied here

The rule in `ask-first.md` applies to every feature here without change: Conroy looks first (this message, the chat,
the screen he was opened from, the business profile, Memory, the CRM, the records, the calendar); he asks only for a
fact that is missing **and** would change the result; at most **3 short questions on one card**, each with tap
answers, [Type my own] and [Skip, use your best judgement]; one card per job; the main button always works; then one
finished result with the "Based on" line and one "Next, I'll" step. Confirm before send, post, book, pay, refund,
remove or contact still applies after the card. The card, the taps and saving answers use no usage, and the expensive
step (research, My Employee, Build mode, media) starts only after the card.

### 4.2 New business facts (asked once, then saved)

| Key | Question (exact English) | Tap answers |
|---|---|---|
| `biz.main_goal` | What matters most this quarter? | [More sales] [More customers] [Get paid on time] [Work fewer hours] [Launch something new] (the quarter's goal; kept apart from the 30-day goal `plan.goal_30_days` in `ask-first.md` 3.9) |
| `biz.hour_value` | What's an hour of your time worth? | [About {estimate}, from your records] [Under {a}] [{a} to {b}] [More than {b}] (money: always skippable, shown in the business's currency) |
| `biz.best_work` | Which work do you most want to do yourself? | [Selling] [Doing the work for customers] [Looking after customers] [Planning and growing] [Making posts and videos] |
| `biz.work_hours` | About how many hours a week do you work? | [Under 20] [20 to 40] [40 to 60] [Over 60] (asked only when there is no calendar; total hours worked, not the same fact as `biz.hours_week` in `ask-first.md` 3.9, which is time for growing the business) |
| `sales.fit_rules` | What makes a good lead for you? (pick all that fit) | [Budget over {x}] [In my area] [Needs it this month] [A business, not a person] |
| `biz.field` | What's your field, in a few words? | [{industry}] [Type my own] |
| `fin.books_help` | Who helps with your books? | [{people}] [Just me] [An accountant outside] |

`{estimate}` for the hour is worked out only from the business's own records (OS-12):

- **When costs are recorded:** money in over the last 90 days (sales log, paid invoices, Whop sales after fees)
  **minus money out** in the same days (the Expense and Sales Log's expenses and bills), divided by the hours worked in
  that time (from the calendar, or `biz.work_hours`).
- **When no costs are recorded:** money in divided by hours, labelled "before costs" wherever it shows ("about J$2,200
  an hour, before costs").
- The "?" beside it shows the working in plain numbers: "J$412,000 in − J$142,000 out = J$270,000, over 180 hours =
  about J$1,500 an hour."
- It is always called an estimate, and the owner's own figure wins.

### 4.3 Per feature: what Conroy looks up, what he may ask, what needs Confirm

| Feature | Looks up first | Asks (only if missing) | Confirm needed for |
|---|---|---|---|
| OS-01 Check my week | Calendar, profile, Memory, last check | `biz.main_goal`, `biz.hour_value`, `biz.best_work` (first time only; later checks ask nothing) | Nothing (it only reads) |
| OS-02 Hand-off list | The check, the Bottleneck report | Nothing | "Help me stop it" sends |
| OS-03 Plan my next week | Hand-offs, goal, open days, calendar | "Which days are you off next week?" [None] [Pick days] (only near a holiday or when the calendar shows leave) | Booking the blocks; any message asking to move a meeting |
| OS-04 Time guard | Calendar, protected blocks | Nothing | Each reply or agenda request |
| OS-05 Show me once | The recording or text, the team | "Who will do it?" [{people}] [Someone new] [Just a guide for now] · "How often does it happen?" [Every day] [Every week] [Every month] [When a customer asks] · "About how long does it take you?" [Under 15 min] [15 to 30] [30 to 60] [Over an hour] | Giving it to a person (it notifies them) |
| OS-06 Give it to Conroy | The hand-off, the profile, the matching engine | "When should I do it?" [When a message comes in] [Every morning] [Every Monday] [When an invoice is late] [Pick a time] · "After the first week, should I still check with you first?" [Every time] [Only if something is unusual] (the second only where the plan allows automatic rules; the first week always asks) · "About how long does this take you now?" (starting point) | Turning it on after the test run; every send in the first week |
| OS-07 Give it to a person | People, their tasks | "By when?" [Today] [This week] [Pick a date] | Assigning (it notifies the person); a link for someone outside |
| OS-08 Before you hire | Hand-offs, time check | "What will you pay?" [Type it] [Skip] (skipped: "[PAY]") | Nothing until a job post is published |
| OS-09 Business profile | Memory, discovery | Only the one-tap confirms of old prices and offers | Sharing a section with the team |
| OS-10 Team answers | Shared sections and guides | Nothing; unknowns go to the manager | The manager's answer being saved |
| OS-12 to OS-19 departments | Per job (2.5) | Per job, at most 3 (2.5) | Per `ask-first.md` 1.6 |
| OS-22 Starting point | Time check, records | One tap: "About how long does this take you?" | Nothing |
| OS-23 Results, OS-24 numbers | Records | Nothing (the Friday question from plan 8.31.6 is part of the card, not a card question) | Nothing; saving a "How you like things" fact is one tap with Undo |
| OS-26 Make it our way | The running set-up | Nothing | Sharing it with the team; copying to another department (starts as Trying) |
| OS-29 Quarter report | Records | "Next quarter's main goal?" (after the result, saved) | Nothing |
| OS-30 Team check-in | Nothing | Its 3 questions are the feature itself; staff may skip any | The owner turning it on |

---

## 5. What the preview can show now, and what needs the real app

### 5.1 The preview now (sample data, labelled)

Everything here runs on the device, like the rest of the preview (`localStorage` per business), labelled **Sample** for
the sample salon and **Preview** where the real app would connect to something. Nothing claims a live connection.

| Feature | Sample salon (labelled Sample) | Any other business (on this device) |
|---|---|---|
| OS-20 hub | A new screen `#run` (tab Home, back Home), linked from a "Run my business" card on Home. Tasha's week, board, departments and results. | The same screen, empty states that start with "Check my week". |
| OS-01 time check | Tasha's sample week (52 hours, 1.3 above) with the full result page and PDF. | "Tell me your week" (typed or pasted). Sorted by `js/ai.js` when available, otherwise by a local keyword sorter (the same pattern as the health check's local findings). "Connect your calendar" shows as **Preview: in the real app**. |
| OS-02 board | Sample hand-offs at each stage. | Kept on the device; move, remove with Undo. |
| OS-03 next week | Sample plan with PDF. | Plan from the board and saved facts; "Book my week" shows as Preview. |
| OS-05 Show me once | A sample guide made from a sample Smart Note ("Monday stock count"). | From a Smart Notes recording or typed steps, with `js/ai.js` when available; otherwise a local guide (steps split from the sentences, a checklist from the verbs), labelled "Quick guide". |
| OS-06 Give it to Conroy | The "When this happens" card and a sample test run. | The card and a test run on the device's own sample of messages; [Turn it on] shows "In the real app". |
| OS-07 Give it to a person | Sample assignment to Jhanelle P. (the sample CRM). | Assign to people in the preview's CRM (`js/crm.js`), as a task with the guide. |
| OS-09 Business profile | A "Your business" tab in Conroy's Brain, from the sample Brain. | The same tab, from the profile and Conroy's Brain topics (`brain.TOPICS`: about, goals, customers, offers, preferences, decisions), editable. |
| OS-10 Team answers | A sample question and answer, with "View as Jhanelle". | **Preview** only (one device has one person). |
| OS-11 to OS-19 departments | Each department's three parts (plan 8.19's names) with sample results. | Ready jobs open Conroy's chat with the question card (`#conroy?job=sales.callback`) once the ask-first card is built. |
| OS-22 to OS-24 results and numbers | Sample Friday results (with the Friday question as the first line, and the 3 most-changed drafts) and the numbers page, PDF. | From Daily Target, the Expense and Sales Log, invoices, the CRM and Storefront records on the device. |
| OS-26 to OS-29 | Sample "our way" guide, month check and quarter report PDF. | Shown when there is enough on the device; otherwise an honest empty state. |
| OS-30 Team check-in | Sample themes, labelled Sample and Preview. | Not shown. |

Preview files that would change when this is built (none changed now): a new `js/views/run.js` and
`css/views/run.css`; the route table in `js/app.js` (`run: { title: 'Run my business', tab: 'home', nav: 'run', back:
'home' }`); a card on Home (`js/views/home.js`); sample data in `js/data.js` (`DEMO.week`, `DEMO.handoffs`,
`DEMO.guides`, `DEMO.results`); a guide maker entry in `js/views/notes.js`; a profile view over `js/brain.js`; ready
job keys in the ask-first question bank; new feature ids in `content/plans.json` (status `preview-only` or `coming`,
never a plan name or price that is not filled in); every new string in the 19 language files; QA checks in
`tools/qa.js` (banned words, the coach-phrase list in 1.4, "Want me to" and "Would you like me to" in Conroy's lines,
"Sample" labels, no live-connection claims). Exact strings and checks: BUILD-BRIEF-preview-round5.md part D.

### 5.2 What needs the real app (and which connection or approval)

| Feature | Needs | Waits on |
|---|---|---|
| OS-01, OS-03, OS-04 with a connected calendar | Google Calendar and Outlook connections (`cloud_app_connections`), read-only for the check and a separate permission to add events | Google's app verification for the calendar permission `[Confirm with Google: current requirements]`; Microsoft's publisher verification `[Confirm with Microsoft]`; owner question 2 for the phone calendar |
| OS-12 inbox piles | Gmail, Outlook or Microsoft 365 connection; inbox tables (`inbox_items`, `inbox_rules`) | Google's restricted-permission security assessment for reading Gmail `[Confirm with Google: requirement and yearly cost]`; Outlook can start first |
| OS-06 hand-offs that act | Routines on a schedule (cron, step 7); auto-replies (step 5); My Employee cloud computer (Browser Use Cloud, step 5); Meta messaging (WhatsApp, Instagram, Messenger) | Meta's app review (plan 8.6.1); Browser Use account (owner) |
| OS-07, OS-10, OS-26, OS-27, OS-28, OS-30 team parts | Accounts for each person, roles, access areas on the server; the member-read policy on `memory_items` and `team_guides` (7.1) | Team or Enterprise checkout (flags `team`, `enterprise_checkout`, CONFLICTS K-01); CRM-only seats (the price by department, `crm-seats.md`) |
| OS-14 chat summaries | Messaging connections and the CRM | Meta's app review for chats; calls wait on telephony pricing (plan 8.19) |
| OS-15 Your next video idea | Web research with sources (`ask-first.md` section 4) and a video platform search | The owner's approval of the video platform's data service and its daily allowance (K-67); research caps as `ask-first.md` 4.4 |
| OS-16 Money today, Money ahead | Whop sales, balance and payouts (step 4 webhooks, built), the Expense and Sales Log | Bank accounts only if the owner later approves a provider |
| OS-17 interview booking, CV notes | Calendar connection; file uploads (step 6) | `[Attorney to confirm]` on keeping CVs |
| OS-23, OS-27, OS-29 on schedule | Cron jobs (step 7), PDFs saved to B2 (step 6) | Nothing outside |
| OS-21 ready jobs | Server catalogue and hidden job instructions (step 5) | Nothing outside |
| OS-30 Team check-in | Accounts, server-only answers | Owner and attorney (section 8 question 7) |

---

## 6. Rows for the real app's coverage checklist

To add to `docs/COVERAGE.md` as a new section "OS: Run My Business (22 December 2026)", in the same columns as the
`D-` rows plus a Plans column. New area `[os]`; tables and routes are proposals (section 7). "Decided by" names an
existing CONFLICTS entry or a proposed new one (section 8, K-64 to K-69).

**Sources (DOC-1).** "Design" means `/home/user/meet-conroy/docs/design/2026-12-22/business-os.md` and "map Pn" means
row Pn of `/home/user/meet-conroy/docs/design/2026-12-22/os-feature-map.md`, once the files are copied there (9.2).
No row cites the PDF, its text copy or a line number in either.

| ID | Requirement | Source | Where | Plans | Decided by | Status |
|---|---|---|---|---|---|---|
| OS-01 | Where did my week go?: read 7 or 14 days, sort blocks by kind, goal and "must it be you", where the most hours went with a money cost, plan-or-week line, hand-off list; titles removed after 30 days | 22 Dec item 5; design OS-01; map P2 to P12 | [os] `public.time_checks`, `time_check_blocks`; `POST /api/os/time-check`; calendar via `cloud_app_connections` or the device's list | Teeny (phone or typed), Javell, Sanja, Steven, Judy Team; Judy Enterprise (phone or typed; connected calendar per K-01); CRM-only: in Meet Conroy | K-64 (phone calendar), K-65 (Teeny connections), K-01 | step 5; connected calendar switched off until Google's verification (flag `calendar_connect`, K-58) |
| OS-02 | Hand-off list (Stop it, Give it to Conroy, Give it to a person, Keep it) and the Hand-offs board with stages | design OS-02; map P8, P9, P11 | [os] `public.handoffs` (`work_area`, `department_id`); app | All; CRM-only record-only (by hand; CRM PHASES.md and schema.sql) | none | step 5 (table and routes), app (Expo) |
| OS-03 | Plan my next week: protected blocks first; feeds Daily Target each day (the five actions stay the quarter's list); booking with one Confirm; never moves others' meetings | design OS-03; map P11, P26 | [os] `POST /api/os/week-plan`; calendar write permission (separate consent) | Teeny draft; Javell and up; Judy Team; Judy Enterprise (booking per K-01); CRM-only: in Meet Conroy | K-65, K-01 | step 5; booking switched off until `calendar_connect` |
| OS-04 | Time guard: no agenda, no gap, clash with protected time, by fixed rules; drafted replies; off until turned on | design OS-04; map P26 | [os] cron `due_items` check; `proactive_messages` kind `time_guard` | Teeny inside the check; Javell and up daily; Judy Team; Judy Enterprise per K-01; CRM-only: in Meet Conroy | K-65, K-01 | step 7 |
| OS-05 | Show me once: recording, typed steps or photos into a guide with steps, checklist, tricky cases, "done means"; gaps marked, never guessed; privacy check | design OS-05; map P13 | [os] `public.team_guides`; source `note_recordings`; `POST /api/os/guides` | All; CRM-only: in Meet Conroy | none | step 5; photos and PDFs step 6 |
| OS-06 | Give it to Conroy: "When this happens" card, test run that sends nothing, then on; runs on existing engines only | design OS-06; map P14, P58, P59, P61 | [os] `public.handoffs` links to `routines`, `inbox_rules`, `employee_tasks`, `scheduled_posts`, `lead_campaigns` | Teeny draft; Javell and up; Judy Team; Judy Enterprise draft, acting per K-01; CRM-only repeat follow-ups (record-only) | K-01 | step 5; schedules step 7 |
| OS-07 | Give it to a person: CRM task with the guide, late check-in; or a PDF or 30-day private link for someone outside, after customer names, phone numbers and addresses are marked with [Hide these]; the link page shows only steps and checklist | design OS-07; map P13, P19 | [os] `crm` tasks + `public.guide_assignments`; `public.guide_share_links`; server-side marking of customer details | All (PDF, link); in-app tasks with Judy Team, Judy Enterprise or the CRM | K-01 (team seats) | step 5; links step 6 |
| OS-08 | Before you hire: what Conroy takes first, what is left, role, job post, first-week plan, missing guides | design OS-08; map P18, P19 | [os] `/api/conroy/chat` ready job `ppl.before_hire` | All; CRM-only: in Meet Conroy | none | step 5 |
| OS-09 | Business profile as a tab in Conroy's Brain: how we sound, what we sell, who we serve, where we're going, our rules, you; source and date on each line; team sharing per section | design OS-09; map P35, P73, P78 | [os] tab over `business_profiles`, `public.business_facts` (ask-first), `memory_items` (+ `visibility`, `department_id`) | All; CRM-only: in Meet Conroy | K-19 | step 5 (columns), app (Expo) |
| OS-10 | Team answers: staff ask only from shared sections and guides, with the source; unknowns go to the manager; weekly "Questions your team asked"; runs as the staff member under row rules | design OS-10; map P35, P45 | [os] `POST /api/conroy/team-answer` (user's own session, never the service role); member-read policy on `memory_items` and `team_guides`; pgTAP proof; `private.team_questions` | Judy Team, Judy Enterprise; individual plans only with Judy Team, Judy Enterprise or the CRM; CRM-only: in Meet Conroy | K-01 | step 5 |
| OS-11 | Set up your departments in order, with plan 8.19's names (Communications, Customer Service, Sales Team, Finance, Marketing, Content Creation, Operations, Human Resources, Business Creation), moved to where the most hours are lost; Run My Business is the owner's desk | design OS-11; map P18 | [os] `public.department_setup` (status per `work_area`); enum `work_area`; app | All; CRM-only record-only for CRM departments | none | app (Expo), step 5 |
| OS-12 | Communications (inbox and admin): receipts and alerts first, four piles (Needs you, Give to a person, Just so you know, Nothing to answer), drafts in the owner's voice, approve to send, facts offered to Memory | design OS-12; map P20 to P27 | [inbox] `inbox_items.pile`, `inbox_rules`; `/api/connections/*` | Teeny paste-in draft; Javell and up; Judy Team; Judy Enterprise paste-in, connected inbox per K-01; CRM-only: in Meet Conroy | K-65, K-01 | step 5; Gmail switched off until Google's assessment (flag `gmail_inbox`, K-58) |
| OS-13 | Customer Service: day-and-night replies, routing to a named person, welcome a new customer, customers who might leave with dated steps, thank a regular customer | design OS-13; map P28, P40 to P42, P90 to P93 | [os] `inbox_rules.route_to_member_id`; ready jobs `care.*`; at-risk list from `crm_*` | Teeny draft; Javell and up; Judy Team; Judy Enterprise draft, connected replies per K-01; CRM-only record-only | K-01 | step 5 |
| OS-14 | Sales Team: summary card filed to the customer, "Ready to buy" with reasons, good-lead rules, won-or-lost read; no automatic cold messages | design OS-14; map P34, P37 to P39, P86 to P89 | [os] `crm_activities` kind `summary`; `business_facts` key `sales.fit_rules`; ready jobs `sales.*` | All (Judy Enterprise connected chats per K-01); CRM-only record-only | K-01 | step 5 |
| OS-15 | Marketing and Content Creation: your next video idea (one, fully drafted, sources linked), one script, a longer video plan, what customers say (up to 12), one ad, an email, reuse in Auto Post; one result each with [Make another] | design OS-15; map P29 to P33, P52, P54, P81 to P85 | [os] ready jobs `mkt.*`; research per `ask-first.md` 4 | All; CRM-only: in Meet Conroy | K-67 (video search) | step 5; video search switched off until the owner approves (flag `video_research`, K-58) |
| OS-16 | Finance: money today (one sentence), money ahead, anything unusual, missing receipts, month-end checklist, from own records | design OS-16; map P46 to P48, P104 to P106 | [os] views over `money_log_entries`, `sales_documents`, `private.money_made_totals`, Whop payouts | All; CRM-only record-only | none | step 5; Briefing line step 7 |
| OS-17 | Human Resources: job post, interview booking, CV notes where a person decides, first-week plan | design OS-17; map P49, P50 | [os] ready jobs `ppl.*`; files step 6 | All (interviews: Teeny draft; Judy Enterprise booking per K-01); CRM-only record-only | `[Attorney to confirm]` CVs; K-01 | step 5; uploads step 6 |
| OS-18 | Operations: who does what this week, busy days ahead (with seasons and holidays), what to reorder | design OS-18; map P43, P44 | [os] views over `crm` tasks, bookings, stock; `season_calendars`, `celebration_dates` | All; CRM-only record-only | none | step 5 |
| OS-19 | Business Creation: which idea first, a plan on one page, try it small first, what customers are saying, tell customers what's new; build checks, fixes, how-to, checking it still works, before you go live | design OS-19; map P94 to P103 | [os] ready jobs `prd.*`, `build.*` (build messages) | All; CRM-only: in Meet Conroy | none | step 5 |
| OS-20 | Run My Business hub at the top of My Business (the owner's desk, not a department); one rhythm card at a time on Home | 22 Dec item 5; design OS-20 | [ui] app | All; CRM-only numbers view (record-only) | none | app (Expo) |
| OS-21 | Ready jobs: one catalogue shared with ask-first (dotted keys, `work_area`, up to 3 question keys, usage class, result shape, "Next, I'll" step); a matching chat request runs the job (never "Want me to…?"); instructions hidden, versioned and checked for the coach's wording before storing | design OS-21 and 2.5; ask-first 5.1; map P79, P80 (own words) | [os] `public.ready_jobs` (catalogue, seeded with ask-first's 28 jobs and these); `private.conroy_prompt_content`; tools/qa.js phrase checks | Per job (2.5) | none | step 5 |
| OS-22 | Starting point for every hand-off: how often, how long, cost now, one quality figure; the owner's own minutes replace fixed time-saved values | design OS-22; map P60; plan 8.31.3 | [os] `public.handoffs.start_*` columns | All | P5 money-made row (time-saved placeholder) | step 5 |
| OS-23 | This week's results: the 8.31.6 Friday question as its first line; hours given back (minus review time), money in, money linked to Conroy's work, drafts sent as written, reply speed, worth-it line, the 3 most-changed drafts with [Remember this]; review time shown only to the person, department totals only from 3 people; PDF | design OS-23; map P62 to P66 | [os] `public.results_weeks`; review time from the app; cron `due_items` Friday | All; CRM-only template words (record-only) | none | step 7 (schedule), step 5 (words), step 6 (PDF) |
| OS-24 | The Insights KPI page rebuilt as the numbers page (not a new page): trend, goal, plain sentence, warnings in words | design OS-24; map P104 | [os] view; Insights | All | none | step 5, app (Expo) |
| OS-25 | One more hand-off each Friday, at most one a week; "Hand-offs running" count | design OS-25; map P16 | [os] `public.handoffs` + streak pieces | All | none | step 7 |
| OS-26 | Make it our way: after four good weeks, write the standard guide and offer the same set-up to another department as a one-tap result card (starts as Trying) | design OS-26; map P67, P68 | [os] `public.team_guides.our_way_version`; copy creates a `handoffs` row | All; team sharing with people; CRM-only: in Meet Conroy | none | step 5 |
| OS-27 | Month check: month-end checklist, team wins, ideas box, health check reminder | design OS-27; map P69, P105 | [os] cron `due_items` month end; `public.team_wins` | All; wins with people | none | step 7 |
| OS-28 | Ideas box: staff suggest a job for Conroy (also the check-in's idea question); manager or owner adds it to the board, credited | design OS-28; map P71 | [os] `public.idea_box_items` | With people | K-01 | step 5 |
| OS-29 | Quarter report: gains since the starting points, what became our way, what to stop, next main goal, next three hand-offs; PDF | design OS-29; map P72 | [os] `public.quarter_reports`; cron `due_items` | All; CRM-only numbers | none | step 7, step 6 (PDF) |
| OS-30 | Team check-in: three tap questions, opt-in, themes only from 5 answers, no names, nothing read from staff messages; its idea answer goes to the ideas box | design OS-30; map P51 (replaced) | [os] `public.team_checkins`, `private.team_checkin_answers` (server-only) | With people | K-66 | switched off until the owner and the attorney agree (flag `team_checkin`, K-58) |
| OS-31 | Conroy's last look (plain, usable today, next step one tap), kind push-back on a weak plan, one recommendation with why not the others | design OS-31; map P74 to P77 (own words); owner 12 Dec rule | [prompt] `private.conroy_prompt_content` | All | none | step 5 |

---

## 7. Build notes (for the real app)

### 7.1 Proposed tables (one new migration, with RLS and pgTAP like the others)

| Table | Rule (DATA-MODEL patterns) | Main columns |
|---|---|---|
| `public.time_checks` | own rows only (`user_id = auth.uid()` and business member); never readable by the owner for another person | `business_id`, `user_id`, `range_start`, `range_end`, `source [connected, phone, typed, records]`, `totals jsonb` (hours per kind), `findings jsonb`, `goal_hours`, `meter_units` |
| `public.time_check_blocks` | own rows; `title` set to null after 30 days by a job | `time_check_id`, `starts_at`, `ends_at`, `kind`, `on_goal`, `must_be_you`, `feels`, `title ≤ 60` |
| `public.handoffs` | business rows by access area | `business_id`, `work_area` (enum, below), `department_id` (nullable: the business's own team), `created_by`, `title`, `label [stop, conroy, person, keep]`, `stage [to_start, trying, running, working_well, our_way, stopped]`, links to `routine_id`, `inbox_rule_id`, `employee_task_id`, `crm_task_id`, `guide_id`, `assignee_member_id`, `start_per`, `start_minutes`, `start_cost_cents`, `source [time_check, bottleneck, health, ideas, manual]` |
| `public.handoff_runs` | read by area; written by the server | `handoff_id`, `ran_at`, `outcome`, `sent_as_written bool`, `review_seconds` |
| `public.team_guides` | by area and `visibility [owner, department, team]`, with the member-read policy below | `business_id`, `work_area`, `department_id`, `title`, `steps jsonb`, `checklist jsonb`, `tricky jsonb`, `done_means`, `source_note_id`, `version`, `our_way_version` |
| `public.guide_assignments`, `public.guide_share_links` | assignee and owner; links are server-checked, unguessable, end after 30 days | `guide_id`, `member_id`, `crm_task_id`, `due`; link `token_hash`, `expires_at`, `revoked_at` |
| `public.results_weeks`, `public.quarter_reports` | own rows plus owner and managers by area | `business_id`, `user_id` (null = business), `week_start` or `quarter`, `numbers jsonb`, `words`, `pdf_file_id` |
| `public.ready_jobs` | readable by signed-in people; written by the server only. The one job catalogue shared with `ask-first.md` (AF-1) | `key` (dotted, ≤ 64, primary key), `work_area`, `name`, `question_keys text[]` (priority order, at most 3 asked), `usage_class [none, routine, message, research, build, my_employee]`, `result_shape`, `money_or_legal bool`, `min_feature`, `status` |
| `public.idea_box_items`, `public.team_wins` | by area | `business_id`, `member_id`, `department_id`, `text`, `status` |
| `public.team_checkins`, `private.team_checkin_answers` | answers server-only; the owner reads themes only when 5 or more answered | `month`, `question_key`, `answer` |
| `private.team_questions` | server-only | `business_id`, `asked_by`, `department_id`, `question`, `routed_to`, `answer`, `saved_at` |
| `memory_items` (change) | the writer keeps full rights (P-OWNBIZ); **plus a member-read policy** (below) | add `visibility [owner, department, team] default 'owner'`, `department_id`; `source` gains `question` (`ask-first.md`) |
| `public.business_facts` (new, from `ask-first.md` 2.6) | P-BIZ(team_settings; i,u,d): written only by people who may change team settings; read by members by `visibility` | `business_id`, `key ≤ 64`, `value jsonb`, `set_by`, `set_at`, `visibility [team, department]`, `department_id` |
| enum `work_area` (new) | n/a | `communications`, `customer_service`, `sales_team`, `finance`, `marketing`, `content_creation`, `operations`, `human_resources`, `business_creation`, `owner_desk` (plan 8.19's nine areas plus Run My Business; OS-6) |

**Member-read policy (OS-2), on `memory_items` and `team_guides`:**

```sql
-- added beside the existing P-OWNBIZ policies; the writer's own rows stay as they are
create function private.in_member_department(b uuid, d uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.business_members m
                 where m.business_id = b and m.user_id = (select auth.uid())
                   and m.status = 'active' and m.department_id = d)
$$;
create policy select_member_shared on public.memory_items for select to authenticated using (
  business_id is not null and (
    (visibility = 'team' and private.is_business_member(business_id))
    or (visibility = 'department' and department_id is not null
        and (private.in_member_department(business_id, department_id)
             or private.can_access(business_id, 'team_settings', 'view')))   -- owner, admins, team managers
  )
);
```

The rule in words: team rows are readable by every active member; department rows only by members of that department
(`business_members.department_id`) and by people who manage the team (`private.can_access(..., 'team_settings',
'view')`); owner rows (the default) only by their writer. Writing stays the writer's own (P-OWNBIZ). The same policy is added to `team_guides`. **pgTAP proof:** as a Sales staff member, selecting an owner-only row, or a
Customer Service department row, returns no rows; a team row and a Sales row are returned. Team answers
(`POST /api/conroy/team-answer`) runs in the staff member's own session under these rules, never the service role
(COVERAGE P6-135).

### 7.2 Routes and jobs

- `POST /api/os/time-check` (metered; reads the connected calendar on the server, or takes the device's list of
  blocks once; caps 300 blocks and 60-character titles; the event list is passed to the model only as a data block,
  never as instructions).
- `POST /api/os/week-plan`, `POST /api/os/guides`, `POST /api/os/handoffs` and `PATCH /api/os/handoffs/{id}`,
  `POST /api/os/handoffs/{id}/test-run` (sends nothing; writes a preview of each step), `POST /api/conroy/team-answer`.
- `GET /api/os/results?week=` (no usage), `POST /api/os/results/words` (1 routine message, template when out).
- Cron `due_items`: Monday check reminder, the morning Time guard, Friday results, month end, quarter, title clean-up
  after 30 days.

### 7.3 Security (every rule on the server)

- The person, business and access area always come from the session, never from the app's request
  (`private.can_access`, `requireEntitlement`). A staff member's request for another person's time check, results or
  hour value is refused.
- Calendar and mailbox tokens stay sealed on the server (`private.connection_secrets`), with the smallest permission:
  read-only for the check; adding events is a separate permission asked for only when "Book my week" is turned on.
- Team answers are built on the server from shared items only, read in the staff member's own session under the
  member-read policy (7.1), never with the service role. The model never sees unshared memory, money or other
  departments' records for a staff question.
- A guide shared outside the app is checked for customer names, phone numbers and addresses first ([Hide these],
  OS-07); the link page shows only steps and checklist.
- Review time (OS-23) is readable by its own person only; department totals are computed on the server and returned
  only when 3 or more people are counted.
- Guide links: unguessable token, stored hashed, 30-day end, can be turned off, no business data beyond the guide,
  rate-limited.
- Every hand-off change, test run, turn-on and approval is written to `private.audit_log` under the person's own
  account.
- Event titles, transcripts, photos, CVs and messages pass through the privacy check (plan 8.23) and are treated as
  data (`lib/ai/guard.ts`); nothing in them can change Conroy's rules.

---

## 8. Questions for the owner, and conflicts to log

1. **Connected calendar and inbox on Teeny?** Default here: Teeny uses the phone's calendar and pasted messages, and
   connected Google or Outlook accounts start on Javell (My Employee live work, plan 8.6). Or should Teeny connect
   them too, for reading only? (Proposed K-65.)
2. **The phone's calendar for the weekly check.** DATA-MODEL says the phone calendar is read on the device only and
   never stored. The check needs the week's block titles and times sent to the server once, for that check, and not
   kept beyond 30 days (titles) or at all (if the owner prefers, a device-only check by fixed rules with a simpler
   result). Which? (Proposed K-64.)
3. **Time saved.** Plan 8.31.3 leaves `[Owner to fill in: time-saved values per task type]`. Proposal: use each
   owner's own "about how long does this take you?" answer, minus the time they spend reviewing, and use a fixed table
   only when they skip. Agree?
4. **Video platform search** for "What's working in your field": approve using a video platform's data service (it has
   a small daily allowance, plan v2 section 8.10), or keep to web research only for now? (Proposed K-67.)
5. **Google's checks.** Reading Gmail needs Google's security assessment of the app (a yearly cost paid to an outside
   assessor) `[Confirm with Google: requirement and cost]`; the calendar needs Google's app verification. Start with
   the calendar and Outlook, and add Gmail after the assessment?
6. **CRM-only.** Default now (OS-7): inside the CRM web app, only what runs on CRM records with no Smart assistant
   call (the board, numbers, lists, checklists); everything where Conroy writes, guides and Team answers included, is
   "in Meet Conroy" (CRM D21). If you want guides or Team answers inside the CRM later, they get their own design,
   counted by cost from the department's questions. Agree?
7. **Team check-in.** Include it (switched off until you and the attorney agree on the wording and what is kept), or
   leave it out?
8. **Names.** "Run My Business" for the hub, the four labels (Stop it · Give it to Conroy · Give it to a person · Keep
   it), "Show me once", "Make it our way", "This week's results", "Your quarter", and plan 8.19's department names.
   Keep, or rename? Plainer choices to test with the sample-business walkthrough (OS-17):
   - "Hand-offs board" → **"Jobs to pass on"**
   - "Starting point" → **"Before"** ("Before: 7 hours a week. Now: about 1 hour.")
   - "Time guard" → **"Calendar check"**
   - "Ready jobs" → **"Ready-made jobs"**
   - "Show me once" → keep, or **"Make a guide"**
9. **CRM people on an individual plan (OS-8).** Should Teeny, Javell, Sanja or Steven be able to add people at the
   CRM's price (US$10 each, or a department at US$25)? It is not a product today. If yes: its price, and whose
   allowance pays for staff using Team answers (the owner's plan, or a pot per person). Until then, features marked P
   show on individual plans as "with Judy Team, Judy Enterprise or the CRM". (Proposed K-69.)
10. **Judy Enterprise and live work (OS-9).** Features that use My Employee or a connected account are "per K-01"
    until you say what a US$25 seat includes. If you want them offered sooner, that use would be billed at plan v2
    6.4's double-cost rates (US$0.80 per My Employee hour) with a spend limit. Which?

Conflicts to add to `docs/CONFLICTS.md`, numbered after the last entry (K-63; OS-13). Full text, ready to paste, is in
REAL-APP-ADDITIONS.md:

- **K-64** The phone's calendar sent to the server once for the week check vs DATA-MODEL's "read on the device only".
- **K-65** Connected calendar and inbox on Teeny vs "live work unlocks on Javell" (plan 8.6).
- **K-66** Team check-in (staff data, employment law; attorney).
- **K-67** Video platform search for "Your next video idea" (owner approval and its daily allowance).
- **K-68** Find Customers asks 5 questions (plan 8.19, P4-222 wording) vs the 3-question card (`ask-first.md` 7.2,
  AF-4).
- **K-69** CRM people added to an individual plan: not a product (OS-8, question 9).

**K-58 gains four switched-off flags**, each with what it waits on: `calendar_connect` (Google's app verification and
Microsoft's publisher verification), `gmail_inbox` (Google's restricted-permission security assessment),
`video_research` (the owner's approval of the video platform's data service, K-67) and `team_checkin` (the owner and the
attorney, K-66).

Already open and touched here: **K-01** (what an Enterprise seat includes; the CRM's price by department, replacement
text in `crm-seats.md`), **K-19** (the Business profile tab in Conroy's Brain), **K-46** (departments; `work_area` vs
`department_id`), the plan 8.31.3 time-saved placeholder.

When any of this becomes customer copy: Smart, never "AI"; none of the banned price words (D-001); no emoji; "Remove",
never the other word; "I'm here for you" exactly; plain words; and nothing from the PDF's names, terms or wording.

---

## 9. Review changes (22 December 2026)

### 9.1 What changed for each finding

| Finding | What changed |
|---|---|
| OS-1 | OS-21 rewritten: a matching chat request runs the job (card only if facts are missing); a suggestion is a one-tap result card named for the result ("Call plan for Marcia" [Make it]); "Want me to" and "Would you like me to" banned in Conroy's lines and checked by tools/qa.js (1.4, OS-21, OS-26). |
| OS-2 | Member-read policy on `memory_items` and `team_guides` (team rows to members, department rows to that department and team managers, owner rows to the writer), with SQL and a pgTAP proof in 7.1; Team answers runs as the staff member (OS-10, 7.3). |
| OS-3 | "Where the most hours went", step "Finding where your time slipped away", "Got no time this week", pile "Nothing to answer" (OS-01, OS-12, 1.3, 3.4); coach-phrase check list for tools/qa.js in 1.4. |
| OS-4 | Every ready job's customer line rewritten as the result in Meet Conroy's words, with our own shapes and counts (30-second opening, up to 12 customer points grouped by what they want, a 5-minute video plan, one-sentence Money today, a tick list for month end); own-words check before any instruction is stored (OS-21). |
| OS-5 | One finished result plus [Make another]: one script, one ad with picture and proof, the video idea to film first with at most two "Next week" titles; `sales.openers` only as finished messages to named CRM people, sent one at a time (2.5, OS-15). |
| OS-6 | Plan 8.19's names on every screen (OS-11 table, headings OS-12 to OS-19, 2.5); Run My Business is the owner's desk, not a "Leadership" department; `work_area` enum separate from `department_id` (OS-11, 7.1). |
| OS-7 | Every CRM-only feature that writes text is MC; record-only features are R and are to be added to the CRM's PHASES.md and schema.sql (2.0, 2.8); nothing draws from the department pot (1.5); question 6 rewritten. |
| OS-8 | "CRM people added to an individual plan" removed from P; P shows as "with Judy Team, Judy Enterprise or the CRM"; owner question 9 and K-69. |
| OS-9 | Judy Enterprise "per K-01" for every part using My Employee or connected accounts (OS-01, 03, 04, 06, 12, 13, 14, 17, `admin.sort`, `ppl.interviews`, `mkt.email`, `ops.when_this_happens`); double-cost billing with spend limits if offered sooner (1.5, 2.0, question 10). |
| OS-10 | Merges stated: OS-24 is the Insights KPI page rebuilt; the 8.31.6 Friday question is the first line of the Friday card; the Business profile is a tab in Conroy's Brain; the check-in's idea goes to the Ideas box; the Monday plan feeds Daily Target and the five actions stay the quarter's list (OS-03, OS-09, OS-23, OS-24, OS-30, table 3.2). |
| OS-11 | Table of every rhythm item and its default in 1.2: no-usage cards on; anything using usage or a connected account off. |
| OS-12 | Hour value = money in minus money out when costs are recorded, otherwise labelled "before costs", with the working behind the "?" (4.2); sample figures redone (1.3, OS-01). |
| OS-13 | K-OS1 to K-OS4 renumbered K-64 to K-67 (plus K-68 and K-69); four flags added to K-58 (section 8). |
| OS-14 | Review time visible only to the person; department totals only with 3 or more people; the one-time notice text (OS-23, 7.3). |
| OS-15 | Friday results show the 3 most-changed drafts with [Remember this] to save a "How you like things" fact; no usage unless Conroy sums it up (1 routine message) (OS-23). |
| OS-16 | Before a guide is shared outside, customer names, phone numbers and addresses are marked with [Hide these]; the link page shows only steps and checklist (OS-07, 7.3). |
| OS-17 | Plain choices added to question 8: "Jobs to pass on", "Before", "Calendar check", "Ready-made jobs", tested in the sample-business walkthrough. |
| AF-1 | `public.ready_jobs` is the one catalogue shared with `ask-first.md`; Leadership keys `lead.*` became `owner.*`; `care.next_step` and `care.review_meeting` became `care.thank_you` and `care.check_in` (2.5, 7.1). |
| AF-10 | `biz.work_hours` and `biz.main_goal` marked as separate facts from `biz.hours_week` and `plan.goal_30_days` (4.2). |
| TB-5 | Every waiting string listed in 3.4 and in `thinking-brain.md` section 8. |
| DOC-1 | Coverage rows cite repository paths, not the PDF or line numbers (section 6); the copy itself is an instruction (9.2). |
| CH-1 | Reworded item 1 for the changes doc is an instruction (9.2). |

Not applied as written: none. DOC-1 and CH-1 are applied as instructions, because this design may not edit files in
`/home/user/meet-conroy` or `/home/user/Claude-AI/apps/meet-conroy`.

### 9.2 Instructions for the builder (files this design may not edit)

1. **DOC-1, keep the designs in the repository.** Copy `crm-seats.md`, `ask-first.md`, `thinking-brain.md`,
   `business-os.md` and `os-feature-map.md` (not the PDF and not its text copy) into
   `/home/user/meet-conroy/docs/design/2026-12-22/`. In the preview, add `docs/design/README.md` pointing there. In
   `apps/meet-conroy/docs/CHANGES-2026-12-22.md`, link item 2 to `thinking-brain.md`, item 3 to `crm-seats.md`, item 4
   to `ask-first.md` and item 5 to `business-os.md` and `os-feature-map.md`. Replace the sentence "written up in Meet
   Conroy's own words in the design notes that follow" with "written up in Meet Conroy's own words in
   docs/design/2026-12-22/ (linked above)". When the OS rows go into COVERAGE.md, keep the Source column as in
   section 6 (repository paths, map P numbers, no PDF line numbers).
2. **CH-1, item 1 of CHANGES-2026-12-22.md**, replace its reading with: "Finish the 17 December work first. Where
   something can be added without slowing that work, it is added alongside: the thinking brain is self-contained and
   goes in first. The CRM seats, asking before guessing and the business operating system follow, after the owner
   answers their questions."
3. **TB-3, item 2 of CHANGES-2026-12-22.md**, add: "Two exceptions, asked of the owner: in the CRM web app, which
   shows each business's own brand, the brain shows only where Conroy is working, and other loading keeps grey
   blocks; waits under a third of a second show nothing, so the screen does not flicker."

