# Conroy asks before he guesses

Design for the owner's 22 December 2026 request, item 4: "Please let conroy ask necessary questions to get customers the
right results instead of guessing, including sales and giving them results for research."

Status: design only. Nothing in the preview (/home/user/Claude-AI/apps/meet-conroy), the real app
(/home/user/meet-conroy) or the CRM (/home/user/Claude-AI/apps/conroy-crm) has been changed.

Revised 22 December 2026 after review: findings AF-1 to AF-15 are applied, with OS-7 and TB-5 where they touch this
design. Section 8 lists what changed for each.

Read for this design: the owner's message and how it is read (preview docs/CHANGES-2026-12-22.md item 4); the survey
of where Conroy guesses today (scratchpad dec22/preview-survey.md part B, entries B1 to B50); Conroy's rules in the
preview (js/advice.js `RULE_PARTS`, js/views/conroy.js `instructions()`); the real-app plan
(docs/spec/claude-build-prompt-v2.md 8.1 clarifying questions, 8.17 business discovery, 8.19 Find Customers, 8.21,
8.22 Memory, 8.23 lowest usage by default, 8.28 owner operating rules); the owner's "five things I will do, for
results, never a menu of options" rule (preview docs/CHANGES-2026-12-12.md R3.2 step 3); the real-app tables
`business_profiles`, `onboarding_answers`, `memory_items` and `private.conroy_prompt_content` (docs/DATA-MODEL.md);
and the owner's PDF, for ideas only (its one useful idea here: if facts are missing, ask a few short questions; if
there is enough to act, act and do not stall). Nothing from the PDF's names, terms or prompt text is used.

---

## The short version

- Conroy asks **only** when a fact he needs is missing **and** a wrong guess would change the result.
- He looks first: this message, this chat, the screen he was opened from, the business profile, Memory, the CRM and
  the app's records. If the fact is there, he uses it and does not ask.
- He asks **once per task**, on **one card**, with **at most 3 short questions**. Every question has tap answers,
  "Type my own" and "Skip, use your best judgement". The card says what he will do when it is answered.
- Then he delivers **one finished result**. Never a menu of ideas. Skipped facts become his best judgement, named in
  one line at the end so the owner can see what was assumed.
- Facts about the business are saved, so he never asks them again. Facts about one job (this customer, this date)
  stay with that job.
- The card, the taps and saving answers use no usage. For a typed request, deciding whether to ask counts as one
  routine message (2.7). Questions always come **before** anything expensive (research, images, video, a website,
  Build mode, My Employee), so nothing is spent on a wrong guess.
- Confirm before send, post, pay, refund, remove, contact, or inviting a person or changing their access still
  applies after the questions.
- Money and legal jobs always show what Conroy assumed on the Confirm card, even when the person said "just do it".
- One list of jobs: every job here and every ready job in business-os.md lives in one catalogue on the server
  (`public.ready_jobs`, 5.1), with one dotted naming style (`sales.message`, `research.suppliers`).
- The card is in Meet Conroy only for now. The CRM web app gets it later, with its own design (2.7).

---

## 1. The rule

### 1.1 In one sentence (for the owner)

Before Conroy does a job, he checks he has the facts it needs; if one is missing and guessing it would give the wrong
result, he asks a few quick tap questions first, then does the whole job.

### 1.2 When Conroy must ask

He asks for a fact only when **all three** are true:

1. **The job needs it.** The fact is on that job's list in the question bank (section 3).
2. **He cannot find it.** It is not in the person's message, this chat, the screen he was opened from, the business
   profile, Memory, the CRM or the app's records (customers, quotes, invoices, sales, products, Storefront, Auto Post
   settings), and he cannot work it out from the country details the app keeps.
3. **A wrong guess would matter.** The result would go to a customer, be published, involve money, prices, tax or the
   law, start research, images, video, a website, Build mode or My Employee, or take more than a quick redo.

The facts that usually pass this test, and why each changes the result:

| Fact | Why a guess changes the result |
|---|---|
| Who the customer is | A follow-up, quote or invoice to the wrong person, or a message that does not fit them |
| Which account or record | The wrong sale refunded, the wrong quote chased, the wrong department changed |
| The product or service | A message or post about the wrong thing |
| The price and currency | A wrong price sent to a buyer is a promise; US$40 and J$40 are not the same |
| A real offer and its end date | Urgency must be real (honesty rule); an invented deadline is a lie to customers |
| The country | Registration, tax, grants and the law differ by country |
| The budget | A plan or supplier list nobody can afford is no result |
| The deadline or date | A quote, post, reminder or supplier search set for the wrong day |
| The audience | Words for a school, a salon owner and a teenager are different |
| The quantity | A quote for 5 and a quote for 500 are different jobs |
| The tone | Only when the owner has said they care (it is saved once; see 3.0) |

### 1.3 When Conroy must not ask

- **He already knows it.** It is in the profile, Memory, the CRM, the records or earlier in this chat. He uses it and
  shows it in the "Based on" line under the result (2.5), where one tap changes it.
- **The person told him to go ahead.** They tapped "Skip, use your best judgement", or said "just do it", "use your
  judgement", "you choose". For that job he asks nothing more. If they say it twice for the same kind of job, he saves
  "For {kind of job}, go ahead without asking" and stops asking for that kind of job (it can be turned back on in
  Memory).
  **Money and legal jobs are never switched off this way:** a refund, a payment link, a discount code, an invoice, a
  quote, a receipt, legal advice, and research on a country's rules or on grants (`fin.refund`, `fin.payment_link`,
  `fin.discount_code`, `fin.invoice`, `sales.quote`, `fin.receipt`, `legal.advice`, `research.rules`,
  `research.grants`; the catalogue marks them `money_or_legal`, 5.1). For those, a skip or "just do it" still shows
  the values Conroy assumed on the Confirm card, each one changeable, before anything is made or sent: "I used: US$40
  · one payment · for Rum cake. Change any of these before you confirm."
- **The job is small and quick to redo.** A caption, a short reply idea, a rewrite, a summary, a translation, a quick
  answer. He makes a sensible choice, says it in the "Based on" line, and one tap redoes it.
- **It is a knowledge question.** "What is a sole trader?" "What does GCT mean?" He answers.
- **He can work it out.** Today's date, the business's country (when the person chose it), its currency, its tax
  name, the sale on file, the customer who has an open quote.
- **The fact is about the person's money and the result does not depend on it.** Money questions are asked only when
  the result needs them, always as a range, always skippable (plan 8.17: never make anyone uncomfortable about money).

### 1.4 Facts that may have changed: confirm, do not ask again

Prices, offers, opening hours and stock change. When a saved fact of this kind is older than 90 days, or the person
said it was for a limited time, Conroy confirms it in one tap instead of asking from scratch: "Still US$40?" with
[Yes] [Change]. A confirm counts as one of the 3 questions. A fact the person saved or changed in the last 90 days is
used without a confirm.

### 1.5 How this fits "results, not options"

The owner's rule (12 December): Conroy gives results, not options, and commits to what he will do. Asking first
serves that rule; it never replaces it.

- **Questions ask for facts, never for which job to do.** Wrong: "Do you want a post, an email or a flyer?" (that is a
  menu of ideas dressed as a question). Right: "Where do your customers see you most?" Then Conroy picks the right
  job himself and does it.
- **One round, then a finished result.** After the card, the next thing the person sees is the result itself: the
  message ready to send, the quote as a PDF, the research answer with sources, the five things with dates. Never "Here
  are some ideas, which would you like?" and never "Would you like me to write it?" (he writes it).
- **Skipping still gets a result.** A skipped fact becomes Conroy's best judgement. The result ends with one line that
  keeps real facts apart from his assumptions (owner rule 6, plan 8.28): "Based on: US$40 (you said) · WhatsApp (your
  usual) · friendly tone (my choice)".
- **The five things stay five commitments.** The questions before the plan make the five things fit; they do not turn
  the five into a list to choose from. "Anything else you'd like me to do?" stays under them.
- **When the job itself is unclear** (the request matches nothing, preview survey B1), he asks one question about the
  result the person wants, not about his tools: "What do you want this to get you?" [More orders] [More bookings]
  [Get paid] [Save time] [Type my own]. Then he does the job that gets that result.

### 1.6 What never changes

- Anything that sends, posts, pays, refunds, removes or contacts a customer still needs the person's Confirm, and
  money steps still need the PIN or password, even after the questions (plan 8.1, 8.28 rules 2 to 4).
- **Inviting a person or changing their access** (adding someone to the team, changing what they can see or do, or
  their department) always needs a Confirm that shows the new monthly total, and the owner's or a Full-access
  person's fresh two-step code (CRM spec, CONFLICTS K-11). The card never adds anyone itself: it only fills in the
  Team page's own form (3.7).
- Conroy never asks for card numbers, bank account numbers, passwords, PINs, or ID or passport numbers. The phone's
  privacy check (plan 8.23) runs on typed answers too.
- Legal, tax and registration answers stay general guidance for the person's country, with the label "General
  guidance, not legal advice. For legal decisions, speak to a lawyer." (plan 8.21).
- He never invents a price, review, result, discount, deadline, law, fee, form number, supplier or link. A skipped
  price becomes [YOUR PRICE] in that one place, never a made-up number.

---

## 2. How he asks: the question card

### 2.1 What it looks like (one screen)

```
[gold C emblem, small, calm]   A few quick questions, so I get this right.

1  What's the price?
   [Use US$40, your usual]  [Type my own]  [Skip, use your best judgement]

2  Who are you sending it to?
   [People who bought before]  [People who asked but didn't buy]  [New people]  [A business]
   [Type my own]  [Skip, use your best judgement]

3  Is there a real offer right now?
   [No offer]  [Money off]  [A bonus or extra]  [Delivery included]
   [Type my own]  [Skip, use your best judgement]

Then I'll write your sales message for WhatsApp, ready to send, and a follow-up for Thursday.

                                                    [ Write it ]
I'll remember your answers about the business, so I don't ask again.
```

Rules for the card:

- **One card per job, one screen.** No second round. If a tap answer makes a new fact necessary (for example "Money
  off" needs the end date), that follow-on appears inside the same question, under the tap, not as a new card. The
  card never grows past 3 questions.
- **Short questions.** One line each, about 12 words or fewer, plain words, no jargon.
- **Tap answers first.** Up to 6 taps for a pick-one question and up to 8 for a "pick all that fit" question, before
  "Type my own" and "Skip" (tools/qa.js checks both limits). Taps are filled from the person's own data where possible
  (their products, their customers, their departments, their country's currency), built on the server under that
  person's own access (2.8). "Type my own" opens a box with no length limit
  (owner rule R3.2; the server keeps only its anti-abuse ceiling). "Skip, use your best judgement" is on every
  question.
- **The main button always works.** It is named for the job ("Write it", "Make the quote", "Start research", "Build
  my website", "Make the link", "Make my plan"). Any question left unanswered when it is tapped counts as "Skip, use
  your best judgement". One tap gets a result.
- **"Then I'll …" line.** One sentence that names the finished result he will hand over. It updates as answers come
  in ("…for WhatsApp" appears when WhatsApp is tapped).
- **Usage line, only before an expensive step:** "This uses about {amount} of your plan. Nothing is used until you
  tap {button}." The amount comes from the usage meter's own estimate (plan 8.1), never typed by hand.
- **While Conroy waits for answers** the chat status line reads "I'm here for you" and the emblem is idle. If working
  out the questions takes a moment (a typed request, 2.7), the emblem's brain pulses as it does for any wait (item 2
  of the same request).
- **Voice.** With Hey Conroy or voice chat, he asks the same questions one at a time, out loud, at most 3, and says
  "or say skip". The answers fill the same card on screen.
- **Language.** Question words come from the question bank in the app's language (the preview has 19; the real app
  follows plan 8.13). A question Conroy writes himself (2.4) is in the reply language. Patois mode asks in Patois.
- **Accessibility.** Each question is a labelled group (radio or checkbox), taps are at least 44 px, the card is read
  in order by screen readers, and the main button says what it does.

### 2.2 Choosing the 3 questions

When more than 3 facts are missing, Conroy asks the 3 that change the result most and uses his best judgement for the
rest (named in the "Based on" line). Each job in section 3 lists its questions in priority order. Where a job has no
order of its own, this order applies:

1. who it is for (the customer or account)
2. money (price, currency, budget)
3. the country
4. the date or deadline
5. the product or service
6. the quantity
7. the audience
8. the tone

Facts saved once for the whole business (section 3.0) win a place over one-off facts only the first time; after that
they are known.

### 2.3 What happens after the card

1. The answers go to the server with the job (one request; typed answers are not a separate message).
2. Business facts are saved (2.6). The chip "Saved to Memory" (preview: "Saved to Conroy's Brain") shows with Undo,
   as it does today (the "Saved to Conroy's Brain" chip in js/views/conroy.js).
3. Conroy does the job once, with every fact in hand, and shows the result.
4. Under the result: the "Based on" line.

### 2.4 Questions Conroy writes himself

The question bank covers the usual jobs. When a job needs a fact that no bank question covers, Conroy may write one
question of his own (at most one per card, under 15 words, plain words). It gets "Type my own" and "Skip, use your
best judgement", no taps. The server checks its length and that it does not ask for private details (1.6): it matches
the question against a short word list in each of the app's languages (card, bank account, PIN, password, ID or
passport number, tax number) and runs the same privacy check used on typed answers (plan 8.23). On a match the
question is dropped and the card goes ahead without it.

### 2.5 The "Based on" line

Every result that used facts the person did not type in this job ends with one small line, each fact tappable:

"Based on: US$40 (you said) · WhatsApp (your usual) · friendly tone (my choice)"

- "(you said)" a fact from this card or this chat
- "(your usual)" a saved business fact
- "(my choice)" a skipped or defaulted fact, Conroy's judgement

Tapping a fact opens the same tap answers; changing it redoes only that result. This keeps the owner in control
(owner rule 10) and keeps real facts apart from assumptions (owner rule 6).

### 2.6 Saving answers so he never asks again

| Kind of fact | Examples | Saved to | Asked again? |
|---|---|---|---|
| Business facts | currency, where customers find you, where you post, opening days, best posting time, what customers love, whether you add sales tax, registered or not, business set-up, a product's price, your usual payment terms, your tone, what people do after seeing a post | Real app: **`public.business_facts`** (new; one row per business and key, shared with the team by its visibility, written only by people who may change team settings; REAL-APP-ADDITIONS.md), read first; plus a readable line in the saver's own `memory_items` with source `question`. Preview: the business profile (`profile.facts[key] = { value, at }`) and Conroy's Brain | Never, unless someone with team-settings rights removes it, or it is a price, offer or hours fact older than 90 days (confirm only, 1.4) |
| A person's own answers | their goals, how much time they can give, what they want from Conroy | `onboarding_answers` and `memory_items` (P-OWNBIZ: only that person reads them) | Never, unless they remove it |
| Job facts | this customer, this quantity, this date, this offer's end, this research's question and country | With the job: the quote, invoice, post, link, research record or chat | Yes, for the next job; the last answer is offered as the first tap ("Same as last time: 50") |
| Preferences about asking | "For posts, go ahead without asking" | Memory, "How you like things" | Not asked; can be turned off in Memory |

Who can save business facts in a team (Judy Team, Judy Enterprise, CRM-only businesses using Meet Conroy): each
person signs in as themselves. An answer becomes a business fact only if that person may change team settings (the
`team_settings` access area that also guards `business_profiles`). Otherwise it is saved with the job only, and the
business fact stays as it was. Everyone in the business reads business facts by their visibility (the whole business,
or one department), so a fact the owner or a manager saved is never asked of the rest of the team.

### 2.7 Usage: questions cost almost nothing

- **The card, the taps and saving answers use no usage.** They are app screens and database rows, not model calls.
- **Jobs started from a button** (Storefront "Write it for me", a payment link, the website builder, a research
  button, a CRM form, the five things after Welcome): the server decides which questions are needed by checking the
  job's question keys in the catalogue (`public.ready_jobs`) against what is saved. No model call, no usage.
- **Jobs typed into chat:** the same lowest-usage call that reads the message (plan 8.23: new chats start on the
  routine model, metered at US$0.0035) decides "ask or act". **That step counts as one routine message on the
  person's meter** (half a message once plan 8.23's proposal is confirmed), shown in the usage history as "Questions
  before {job}". If it asks, that is all the asking costs; the typed answers go with the next step, not as a new
  message. In Build mode the "ask or act" step is still run on the routine model, so asking never costs a build
  message. The "Nothing is used until you tap {button}" line refers to the expensive step after the card.
- **Expensive steps come after the card.** Research, images, video, 3D, a website, Build mode jobs and My Employee
  work do not start, and no usage is reserved, until the card is answered or skipped. A wrong guess on a video or a
  website costs far more than a question.
- **Margin.** The asking step is a routine message, metered above its cost (about US$0.002 a call, metered at
  US$0.0035), and the card itself costs nothing, so every plan keeps its 32% worst-case margin.
- **Not in the CRM web app yet (OS-7).** The CRM web app is a separate product with its own cached Claude prompt, no
  routine model, and questions counted by cost from the department's pot (crm-seats.md). The question card is in Meet
  Conroy only until the CRM has its own design for it under its AI-ASSISTANT.md, metered by cost. CRM-only businesses
  see it when they use Meet Conroy.

### 2.8 Security: every rule enforced on the server

- The server loads each job's allowed question keys from the one job catalogue (`public.ready_jobs`, 5.1) and
  **strips** any question whose fact is already saved, any key not on that job's list, and anything past 3. An unknown
  job key is refused. If nothing is left, it tells the model to go ahead.
- **Tap lists respect access.** Every filled tap list ({customers}, {people}, {departments}, {refundable sales}) is
  built on the server, running as the signed-in person under their row rules (`private.can_access`), never with the
  service role. A tap answer is checked against that same list. So a Sales rep's follow-up card lists only the
  customers they look after.
- One card per job: the job record carries `asked_at`; a second card for the same job is refused.
- Answers are checked on the server: a tap answer must be one of that question's allowed values; typed answers are
  stored as text (anti-abuse ceiling only) and passed to the model only as a data block, never as instructions (the
  real app's `lib/ai/prompt.ts` will, COVERAGE P6-130, backend step 5; rows for `prompt.ts` and `ask-first.ts` are
  proposed in REAL-APP-ADDITIONS.md).
- Business facts are written to `public.business_facts` only if the signed-in person may change team settings
  (P-BIZ(team_settings)); a person's own answers go to `onboarding_answers` and `memory_items` (P-OWNBIZ).
- The answers route loads the job by id with `business_id` and `user_id` from the session; a job that is not theirs
  returns 404.
- The system prompt text and the server's job lists stay on the server (`private.conroy_prompt_content`, never sent to
  the app). The question words are not secret: they are shown to customers, so they can ship with the app.
- Nothing from Incognito chats is saved (plan 8.22).

---

## 3. The question bank

### 3.0 Common to every question

- Every question has, after its taps: **[Type my own]** and **[Skip, use your best judgement]**. They are not repeated
  in the tables below.
- `{…}` is filled from the person's own data: `{products}` their products or services (up to 4, most used first),
  `{customers}` people in the CRM with something open (a quote sent, an unpaid invoice, a price asked), `{country}` the
  business's country, `{local}` its currency sign (for example J$), `{tax}` its sales tax name (for example GCT, from
  the country details), `{departments}` the CRM departments, `{day}` a weekday.
- "B" in the last column means a **business fact** (saved, asked once). "J" means a **job fact** (kept with the job).
- Keys are written `area.name` and fit 64 characters (`business_facts.key`, `onboarding_answers.question_key`).
- Job keys use the same dotted style and come from the one catalogue (5.1). Each job's heading below gives its key.
- Facts that sound alike but are kept apart: `biz.hours_week` (hours a week the person can give to growing the
  business, 3.9) is not `biz.work_hours` (total hours they work a week, business-os.md section 4.2). The 30-day goal
  (`plan.goal_30_days`, 3.9) is not the quarter's goal (`biz.main_goal`, business-os.md); both are kept.

Business facts used across many jobs (asked the first time a job needs them, then never again):

| Key | Question (exact English) | Tap answers |
|---|---|---|
| `biz.currency` | Which currency do your customers pay in? | [{local}] [US$] [Both] |
| `biz.country` | Which country is the business in, or will it be? | [{country}] [Pick a country] |
| `biz.channels` | Where do customers find you now? (pick all that fit) | [WhatsApp] [Instagram] [Facebook] [TikTok] [Walk-ins] [Friends and family] [Nowhere yet] |
| `biz.post_where` | Where do you post? (pick all that fit) | [Instagram] [Facebook] [TikTok] [X] [Threads] [YouTube] [WhatsApp, I'll share it myself] |
| `biz.post_time` | When do your customers look at their phones most? | [Morning] [Lunchtime] [Evening] [Late night] |
| `biz.open_days` | Which days are you open? (pick all that fit) | [Mon] [Tue] [Wed] [Thu] [Fri] [Sat] [Sun] [I'm online every day] |
| `biz.sell_mode` | Do customers book a time with you, or order something? | [They book a time] [They order] [Both] |
| `biz.best_customer` | Who is your best customer? | [People nearby] [Parents] [Young adults] [Businesses] [Schools or churches] [People overseas] |
| `biz.love` | What do happy customers say they love about it? | [The quality] [The price] [The service] [It's quick] [It's made fresh] |
| `biz.cta` | After people see your post, what should they do? | [WhatsApp me] [Call me] [Book a time] [Buy online] [Come in] |
| `biz.tone` | How do you like to sound? | [Warm and friendly] [Short and simple] [Professional] [Fun] |
| `biz.tax` | Do you add {tax} to your prices? | [Yes, I'll type the rate] [No, I'm not registered for it] [Not sure] |
| `biz.terms` | When do customers usually pay you? | [Before I start] [When they get it] [Within 7 days] [Within 30 days] |
| `biz.registered` | Is the business registered yet? | [Yes] [Not yet] [Not sure] |
| `biz.structure` | Is it just you, or do you have partners? | [Just me] [With partners] [A company] [Not sure yet] |

`biz.tone` is never asked on its own: Conroy uses "Warm and friendly" (the house style) until the owner changes it in
Memory or says otherwise. `biz.tax` takes the rate the person types; Conroy never assumes a rate (preview B47). "Not
sure" means the quote or invoice goes out without tax and with a note: "Check if you need to add {tax}. I can show
you how to find out."

### 3.1 Sales

**Selling a product or writing a sales message** (`sales.message`)
Then I'll: "Then I'll write your sales message for {channel}, ready to send, and a follow-up for {day}."

| # | Key | Question | Tap answers | Ask when | B/J |
|---|---|---|---|---|---|
| 1 | `offer.price` | What's the price? | [Use {saved price}, your usual] [Type my own] | No saved price for this product, or older than 90 days (then: "Still {price}?" [Yes] [Change]) | B (per product) |
| 2 | `sale.product` | Which one is it for? | [{products}] | They sell more than one thing and the message does not say | J |
| 3 | `sale.who` | Who are you sending it to? | [People who bought before] [People who asked but didn't buy] [New people] [A business] | Always unless the message says | J |
| 4 | `sale.offer` | Is there a real offer right now? | [No offer] [Money off] [A bonus or extra] [Delivery included]; after any offer: "When does it end?" [Pick a date] | Only if they mention a deal, special or sale | J |
| 5 | `biz.channels` | (from 3.0) | | No saved channel | B |
| 6 | `biz.love` | (from 3.0) | | Only if 1 to 4 are known | B |

**A follow-up** (`sales.follow_up`)
Then I'll: "Then I'll write the follow-up, ready to send, and remind you on {day} if they don't reply."

| # | Key | Question | Tap answers | Ask when | B/J |
|---|---|---|---|---|---|
| 1 | `fu.who` | Who are you following up with? | [{customers}] [Someone new] | The message names nobody and the CRM has more than one open item | J |
| 2 | `fu.last` | What happened last time? | [They asked the price] [I sent a quote] [They said "maybe later"] [They didn't reply] [They haven't paid yet] | The CRM does not show it | J |
| 3 | `fu.when` | When should it go? | [Now] [Tomorrow morning] [In 3 days] [Pick a day] | Only when they want it sent later | J |

**Handling an objection** (`sales.objection`)
Then I'll: "Then I'll write your reply, calm and honest, and a follow-up if they go quiet."

| # | Key | Question | Tap answers | Ask when | B/J |
|---|---|---|---|---|---|
| 1 | `obj.said` | What did they say? | [It's too expensive] [I need to think about it] [I can get it cheaper] [I'm not sure it works] [Not right now] | The message does not say | J |
| 2 | `obj.can_offer` | What can you really offer them? (pick all that fit) | [A smaller option] [A payment plan] [A guarantee I really give] [Proof from real customers] [Nothing extra] | Always (the reply must only promise what is real) | J; a guarantee or proof they describe is saved as B |
| 3 | `obj.who` | Who is it? | [{customers}] [Someone new] | Only to save the reply to their record | J |

**Pricing** (`sales.pricing`). Today's preview already asks these two (B7); they move into the card.
Then I'll: "Then I'll give you a price, show how I worked it out, and write how to say it to customers."

| # | Key | Question | Tap answers | Ask when | B/J |
|---|---|---|---|---|---|
| 1 | `cost.unit` | What does one cost you to make or buy? | [Type the amount] [Help me add it up] | No saved cost | B (per product) |
| 2 | `cost.time` | How long does one take you? | [Under 30 minutes] [About an hour] [Half a day] [A day or more] | No saved time | B (per product) |
| 3 | `price.market` | Do you know what others charge? | [Yes, I'll type it] [No, look it up for me] | Always (the second tap adds a prices search, 3.2, with its usage line) | J |

**A quote** (`sales.quote`)
Then I'll: "Then I'll make the quote as a PDF, ready for you to check and send."

| # | Key | Question | Tap answers | Ask when | B/J |
|---|---|---|---|---|---|
| 1 | `q.customer` | Who is the quote for? | [{customers}] [Someone new] | The message names nobody | J |
| 2 | `q.items` | What's in it, and how many? | [{products} with a number for each] | The message does not say | J |
| 3 | `biz.tax` | (from 3.0) | | First quote or invoice only | B |
| 4 | `q.date` | When is it needed by? | [This week] [This month] [Pick a date] [No date] | Only if 1 to 3 are known | J |

A product with no saved price gets `offer.price` in place of question 4.

### 3.2 Research

Every research card ends with the usage line and one main button, **[Start research]**. It takes a quick look unless
the question needs more, and the "Then I'll" line says which ("Then I'll take a quick look…" or "Then I'll do full
research…"); the usage line shows the meter's estimate for that depth. Under a quick result, **[Look deeper]** shows
its own estimate before anything more is used. More on research in section 4.

**A market** (`research.market`)
Then I'll: "Then I'll look into it and bring back a clear answer, with a link for every source."

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `rs.decision` | What will this help you decide? | [Whether to start it] [Who to sell to] [What to charge] [Where to sell] | J |
| 2 | `rs.where` | Which country or area? | [{country}] [The Caribbean] [USA] [UK] [Canada] [Worldwide] | J (first answer offered next time) |
| 3 | `rs.what` | What exactly should I look into? | (Type my own) | J; asked only if the message is a single word or two |

**Competitors** (`research.competitors`)
Then I'll: "Then I'll compare them side by side, with links, and show where you can win."

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `rc.names` | Do you know who they are? | [Yes, I'll name them] [Find them for me] | J |
| 2 | `rs.where` | Which country or area? | as above | J |
| 3 | `rs.decision` | What will this help you decide? | [My prices] [What to sell] [How to advertise] [Where to sell] | J |

He compares prices, what they sell, how they advertise and what their customers say, from public information only.

**Suppliers** (`research.suppliers`)
Then I'll: "Then I'll find suppliers that fit, cheapest first where prices are shown, with links. I won't contact or
buy from anyone."

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `sp.what` | What do you need, and how many? | (Type my own) and [Under 50] [50 to 500] [500 or more] | J |
| 2 | `sp.where` | Where should the supplier be? | [In {country}] [Ships to {country}] [Anywhere] | J |
| 3 | `sp.when` | When do you need it by? | [This week] [This month] [No rush] | J |

**Prices** (`research.prices`)
Then I'll: "Then I'll find what it sells for now, with the place, the date and a link for each price."

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `pr.what` | What exactly? Size, type or quality. | (Type my own) | J |
| 2 | `pr.side` | Are you buying it or selling it? | [Buying it (my cost)] [Selling it (what customers pay)] | J |
| 3 | `rs.where` | Which country or area? | as above | J |

**Grants and funding** (`research.grants`)
Then I'll: "Then I'll find grants and funding you may qualify for, with deadlines and the official links."

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `biz.country` | (from 3.0) | | B; asked only if the country was guessed, not chosen |
| 2 | `gr.stage` | Where is the business now? | [Just an idea] [Started, not registered] [Registered] | B (saved as `biz.registered`) |
| 3 | `gr.use` | What is the money for? (pick all that fit) | [Equipment] [Stock] [Training] [Marketing] [Hiring] | J |

He does not ask the person's age, sex or background. Grants for particular groups (for example young people or women
in business) are included and marked with who each one is for, so the person can see what fits.

**A country's rules** (`research.rules`)
Then I'll: "Then I'll explain the rules for {country} in plain words, with the official links."

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `biz.country` | (from 3.0) | | B; asked if guessed, or if the message names another country |
| 2 | `rl.topic` | What is it about? | [Registering] [Tax] [Hiring someone] [Selling online] [Importing or exporting] [Food or health permits] | J; skipped when the message says |
| 3 | `biz.registered` | (from 3.0) | | B |

### 3.3 Marketing posts (`mkt.post`)

Then I'll: "Then I'll write the post and set it in Auto Post for {day} at {time}, ready for you to confirm."

| # | Key | Question | Tap answers | Ask when | B/J |
|---|---|---|---|---|---|
| 1 | `po.about` | What is this post about? | [A product] [An offer] [News or opening hours] [A tip for customers] [Behind the scenes] | The message does not say | J |
| 2 | `po.offer` | What's the offer, and when does it end? | (Type my own) and [Pick a date] | Only for an offer: the end date must be real | J |
| 3 | `offer.price` | What's the price? | as in 3.1 | The post names a price and none is saved | B |
| 4 | `biz.post_where` | (from 3.0) | | No saved platform | B |
| 5 | `biz.open_days` | (from 3.0) | | Scheduling, and no saved days (preview B40) | B |
| 6 | `po.when` | When should it go out? | [Today] [Tomorrow] [Pick a day and time] | Only if they ask to choose; otherwise Conroy picks from `biz.post_time` and says so in "Based on" | J |

A caption with nothing scheduled ("write a caption for this photo") is a small job: no card (1.3).

### 3.4 Storefront products (`store.product`, `store.ideas`)

Writing a product ("Write it for me") — Then I'll: "Then I'll write the title, the description and the cover, ready
for you to check."

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `st.kind` | What are you selling? | [A guide or e-book] [Templates] [A course] [Checklists or planners] | J |
| 2 | `st.buyer` | Who is it for? | [{biz.best_customer}] (Type my own) | J |
| 3 | `st.result` | What will they be able to do after? | (Type my own) | J (fixes the "[Say what the buyer gets in one line.]" gap, preview B38) |

Before publishing (not before writing): `st.price` "What price? The lowest is US$9." [Type my own] [Help me work it
out] (the second runs the pricing questions in 3.1). The Storefront already refuses a price under US$9.

Product ideas (`store.ideas`, "What could I sell?") — Then I'll: "Then I'll pick the product that fits you best and draft it."

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `st.asked` | What do people often ask you for help with? | (Type my own) | B |
| 2 | `st.buyer` | Who would buy it? | [{biz.best_customer}] (Type my own) | J |
| 3 | `st.range` | What price feels right for it? | [US$9 to US$19] [US$20 to US$49] [US$50 or more] | J |

Results, not options: he drafts the one idea that fits best. "Make a different one" sits under it.

### 3.5 Payment links and invoices

**A payment link** (`fin.payment_link`)
Then I'll: "Then I'll make the link for you to check. You get {amount less the 3% seller fee} before Whop's
processing fee."

| # | Key | Question | Tap answers | Ask when | B/J |
|---|---|---|---|---|---|
| 1 | `link.amount` | How much, and in which currency? | [{amount} in US$] [{amount} in {local}] | A bare number was typed and the business does not use US$ only (preview B30) | J |
| 2 | `link.repeat` | One payment, or every month? | [One payment] [Every month] | Not said (preview B32) | J |
| 3 | `link.for` | What is the payment for? | [{products}] | Not said | J |

The lowest price is US$9. If the amount is under that, the card says so under question 1: "The lowest a link can be
is US$9."

**A discount code** (`fin.discount_code`): `dc.code` "What should people type at checkout?" [SAVE{n}] [Type my own];
`dc.ends` "When does it end?" [Pick a date] [When I turn it off]. (Preview B31: no code is made up without asking.)

**An invoice** (`fin.invoice`)
Then I'll: "Then I'll make the invoice as a PDF, ready for you to check and send."

| # | Key | Question | Tap answers | Ask when | B/J |
|---|---|---|---|---|---|
| 1 | `inv.customer` | Who is it for? | [{customers}] [Someone new] | Not said | J |
| 2 | `inv.items` | What's on it, and how many? | [{products} with a number for each] | Not said, and no quote to copy | J |
| 3 | `biz.tax` | (from 3.0) | | First quote or invoice only | B |
| 4 | `biz.terms` | (from 3.0) | | No saved terms | B |

**A receipt** (`fin.receipt`): `rc.paid` "When did they pay, and in which currency?" [Today] [Yesterday] [Pick a date] with
[US$] [{local}]. (Preview B34.)

**A refund** (`fin.refund`): `rf.sale` "Which sale, and how much back?" [{refundable sales, newest first}] with [All of it]
[Part of it]. Always asked unless the message names the sale and the amount; then the Confirm card and the PIN or
password, as today. (Preview B33.)

### 3.6 Website builder (`build.website`)

Then I'll: "Then I'll build you a modern website and show it to you before anything goes live."
The card shows the Build mode line and the usage line (plan 8.23). Conroy never names or describes how the website is
made (WEBSITE rule).

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `ws.goal` | What should the website do first? | [Take orders] [Take bookings] [Show my work and get enquiries] [Share information] | B |
| 2 | `ws.look` | How should it feel? | [Warm and friendly] [Clean and simple] [Bold and bright] [Calm and premium] (each with a small picture from the owner's approved looks) | B |
| 3 | `ws.address` | What name should be in the web address? | [{business-name}] [Type my own] | B |

Pages follow from the goal (orders: home, menu or shop, order, contact; bookings: home, services, book, contact; and
so on). Pictures: the person's Library first, then suitable stock pictures, said in "Based on".

### 3.7 CRM records

**Adding a customer** (`crm.customer`)
Then I'll: "Then I'll add them to your customers and set the first follow-up."

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `cu.contact` | What's their name, and the best way to reach them? | (Type my own) with [WhatsApp] [Phone] [Email] | J |
| 2 | `cu.consent` | Did they agree to get messages from you? | [Yes, they agreed] [Not yet] [Not sure] | J; saved on the record with the date (owner rule 4) |
| 3 | `cu.owner` | Who looks after them? | [Me] [{people in the department}] | J; only in a team |

"Not yet" or "Not sure" means Conroy will not send them marketing messages; he can still draft a reply to a message
they sent.

**Adding a person to the team** (`crm.person`)
This card has no way of its own to add anyone: its answers fill in the Team page's own "Add a person" form, which
opens ready to check. Then I'll: "Then I'll fill in the invite for {name} on your Team page, ready for you to confirm."

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `pe.email` | What's their email? They'll sign in with it. | (Type my own) | J (always needed: each person signs in as themselves) |
| 2 | `pe.dept` | Which department? | [{departments}] [A new department] | J |
| 3 | `pe.access` | What should they be able to do? | CRM-only business (the CRM's access levels, PERMISSIONS.md section 1): [Full access] [Operations] [Sales manager] [Sales rep]. Meet Conroy team (Judy Team, Judy Enterprise): [Manager] [Staff], with the department's usual areas already ticked on the form (CONFLICTS K-46) and changeable there | J |

Adding the person happens only on the Team page's server route, which requires the owner's or a Full-access person's
fresh two-step code and a Confirm that shows the new monthly total, for example "This adds US$10 a month to Sales.
Your new total is US$75 a month." Until the owner settles the seat structure (crm-seats.md), the Confirm says: "This
changes your bill. You'll see the new total before you confirm." Changing someone's access level or department later
goes through the same Confirm and fresh code (1.6).

**A new department** (`crm.department`): `dp.lead` "Who leads this department?" [Me for now] [{people}] (preview B46:
the first person is no longer made manager without asking). It also fills in the Team page's own form, and the same
Confirm and fresh code apply, because a new department changes the bill and who can see what.

### 3.8 Legal and registration advice (`legal.advice`): country first

Then I'll: "Then I'll give you the steps for {country}, with the offices and official links."

| # | Key | Question | Tap answers | Ask when | B/J |
|---|---|---|---|---|---|
| 1 | `biz.country` | Which country is the business in, or will it be? | [{country}] [Pick a country] | Always first, unless the person chose the country themselves (not a guess from the phone) and the message names no other country | B |
| 2 | `lg.topic` | What is it about? | [Registering] [Tax] [Hiring someone] [A contract] [Customer data] [Selling online] | The message does not say | J |
| 3 | `biz.structure` | (from 3.0) | | Registering or tax, and not saved | B |
| 4 | `biz.registered` | (from 3.0) | | Only if 1 to 3 are known | B |

Every answer ends: "General guidance, not legal advice. For legal decisions, speak to a lawyer." It names that
country's offices from the app's country details and never makes up an office, fee, form number or deadline.

### 3.9 The five-things plan after onboarding (`plan.five_things`)

Then I'll: "Then I'll make your five things, each with a day and the result it should bring."
Discovery (plan 8.17) and the Welcome "tell me" step fill most of this first; nothing they already answered is asked.

| # | Key | Question | Tap answers | B/J |
|---|---|---|---|---|
| 1 | `plan.goal_30_days` | What do you want most in the next 30 days? | [My first sales] [More customers] [More from each customer] [Get organised] | B |
| 2 | `biz.channels` | (from 3.0) | | B |
| 3 | `biz.start_budget` | How much can you put in to start? You can skip this. | [Nothing for now] [Under US$100] [US$100 to US$500] [Over US$500] | B |
| 4 | `biz.hours_week` | How many hours a week can you give it? | [A few hours] [Part-time] [Full-time] | B; only if 1 to 3 are known |

The money bands are shown in the business's currency when the app has a rate; otherwise in US$.

### 3.10 Other places in chat

| Key | Question | Tap answers | Used for |
|---|---|---|---|
| `goal.result` | What do you want this to get you? | [More orders] [More bookings] [Get paid] [Save time] | An unclear request (`chat.unclear`, 1.5) |
| `biz.reach` | About how many people could you message today? | [Under 10] [10 to 30] [30 to 100] [More than 100] | A seven-day sales plan (`sales.plan`, preview B5) |
| `cap.use` | What do you need the money for? | [Stock] [Equipment] [A place to work] [Marketing] | Money to start or grow (`fin.capital`, preview B12) |
| `cap.amount` | About how much? You can skip this. | [Under US$500] [US$500 to US$5,000] [More than US$5,000] | as above |
| `cap.when` | By when? | [This month] [In 3 months] [This year] | as above |
| `biz.product` | In a few words, what do you sell? | (Type my own) | When the product found in their words is weak (preview B18) |

---

## 4. Research

### 4.1 Before it starts

- The card from 3.2. At most 3 questions: what decision it is for, which country or market, and the one detail that
  changes the search most (for suppliers how many and by when; for prices buying or selling; for rules the topic).
- The country is taken from the business when the person chose it; asked when it was only guessed.
- Under the questions: the usage line and [Start research], with the meter's estimate for the depth the "Then I'll"
  line names. Nothing is used before it is tapped. [Look deeper], with its own estimate, sits under a quick result.
- Research uses public information only. Conroy never signs in, signs up, buys, books or contacts anyone while
  researching.

### 4.2 While it runs

The card-sized emblem with its brain pulsing (item 2 of this request; survey A50), with the steps as they happen
("Understanding your question", "Finding sources", "Checking the facts", "Writing your answer": the same list as
thinking-brain.md A50) and a "Show what you have so far" button.

### 4.3 What every research result contains

In this order, with these headings:

1. **Your question.** In their words, then one line: "I looked into: {what Conroy searched for}."
2. **Where and when.** The country or market, and the date: "For Jamaica. Checked on 22 December 2026."
3. **The answer.** Two to four plain sentences that answer the question. If the honest answer is "it depends" or "I
   couldn't find out", it says so.
4. **What I found.** Up to 5 short points. Each ends with its source number, like [2].
5. **Sources.** Numbered. For each: the page title, who published it, the date on the page (or "no date shown"), and
   the full link. Only pages Conroy actually opened. Official sources first for laws, tax, registration and grants.
6. **How sure I am.** "Sure", "Fairly sure" or "Not sure", and why in one line (for example "Only one supplier shows
   prices online").
7. **Next step.** One thing Conroy will do next, starting "Next, I'll": for example "Next, I'll write an enquiry to
   the 3 cheapest suppliers for 200 jars. Nothing is sent until you tap Send." With [Go] and "Anything else?" It is a
   commitment, not a menu.

For laws, tax and registration, the result also carries "General guidance, not legal advice. For legal decisions,
speak to a lawyer."

### 4.4 Rules for sources

- Every number has a source; a market price or a market size needs two independent sources, or it is marked "from one
  source".
- Prices found online are estimates: the place, the date and the link are always given (plan 8.1).
- Every link is checked on the server before it is shown (the real app's `lib/ai/guard.ts` link checks, planned for
  backend step 5, COVERAGE P6-130). A fact with no working source is left out or marked "I couldn't confirm this".
- If sources disagree, both are shown and Conroy says which he trusts more and why.
- Never invented: a law, fee, deadline, form number, grant, supplier, review or link.
- The result is saved to Smart Notes with its sources and the card's answers, and can be downloaded (plan item 140).
- **Usage (provisional rule until the owner replaces the caps):** research counts as messages, as the plan already
  says for current official pages (COVERAGE P3-157).
  - A quick look reads at most 5 searches and 5 pages.
  - Full research reads at most 20 searches and 20 pages.
  - The meter charges the measured vendor cost of the run (search calls plus tokens) divided by US$0.007, rounded up,
    in messages. US$0.007 is the worst-case cost of one message in plan v2's credit maths (section 5, item 81), so
    research keeps the same margin as chat.
  - The card shows the meter's estimate before the run starts. The plan v2 section 6.2 cost ceiling stops a run that
    would cross it, and the person gets what was found so far.
  The owner can change the caps later (section 7).

### 4.5 Example result (sample, made up for this design)

```
Your question
"Where can I get glass jars for my pepper sauce?"
I looked into: suppliers of 5 oz glass sauce jars with lids, 200 a month, delivering to Jamaica.

Where and when
For Jamaica, suppliers in Jamaica or shipping here. Checked on 22 December 2026.

The answer
Two suppliers in Jamaica list 5 oz sauce jars, and one overseas supplier ships to Jamaica. Only one local supplier
shows a price online, so the others need a short enquiry before you can compare.

What I found
- {Supplier A}, Kingston: 5 oz jars with lids, sold by the case of 24, price shown on its page. [1]
- {Supplier B}, Spanish Town: lists sauce bottles and jars, no prices online, asks for a quote by email. [2]
- {Supplier C}, overseas: ships to Jamaica; import duty and shipping are extra. [3]

Sources
1. {page title}, {publisher}, {date on page}, {link}
2. {page title}, {publisher}, no date shown, {link}
3. {page title}, {publisher}, {date on page}, {link}

How sure I am
Fairly sure. Only one supplier shows a price online.

Next step
Next, I'll write a short enquiry to {Supplier B} and {Supplier C} asking for the price of 200 jars a month.
Nothing is sent until you tap Send.     [Go]    Anything else?

Based on: 200 a month (you said) · Jamaica (your country) · 5 oz (you said)
```

---

## 5. The prompt text

### 5.1 The real app (Grok)

Where it goes: two rows in `private.conroy_prompt_content` (`kind = 'system_rule'`, `locale = 'en'`, `status =
'draft'` until the owner approves), loaded by `apps/server/lib/ai/prompt.ts` (to be built in backend step 5) for every
Conroy chat, Help excepted. The server part of the rule (strip known facts, one card per job, check answers, save)
goes in a new `apps/server/lib/ai/ask-first.ts`. Answers arrive at a new `POST /api/conroy/answers` (job id plus
`{ key, value | skipped }` per question); the route loads the job by id with `business_id` and `user_id` from the
session, and a job that is not theirs returns 404.

**One job catalogue (AF-1).** Every job, the 28 below and every ready job in business-os.md section 2.5, is one row in
`public.ready_jobs`: `key` (dotted, at most 64 characters), `work_area` (the nine areas named in plan 8.19, plus the
owner's Run My Business desk; business-os.md section 7.1), `question_keys text[]` (in priority order), `usage_class`
(`none`, `routine`, `message`, `research`, `build` or `my_employee`), `result_shape` (for example `message`, `pdf`,
`research_result`, `plan`, `team_form`), `money_or_legal boolean` (1.3), `min_feature` and `status`. Signed-in people
can read it (the keys are not secret); only the server writes it. Each job's hidden instruction text stays in
`private.conroy_prompt_content`, keyed by the job key. The 28 jobs of this design are seeded as:

| Job | Key | Job | Key |
|---|---|---|---|
| Sales message | `sales.message` | Payment link | `fin.payment_link` |
| Follow-up | `sales.follow_up` | Discount code | `fin.discount_code` |
| Objection | `sales.objection` | Invoice | `fin.invoice` |
| Pricing | `sales.pricing` | Receipt | `fin.receipt` |
| Quote | `sales.quote` | Refund | `fin.refund` |
| Seven-day sales plan | `sales.plan` | Money to start or grow | `fin.capital` |
| Market research | `research.market` | Website | `build.website` |
| Competitors | `research.competitors` | Add a customer | `crm.customer` |
| Suppliers | `research.suppliers` | Add a person | `crm.person` |
| Prices | `research.prices` | New department | `crm.department` |
| Grants | `research.grants` | Legal advice | `legal.advice` |
| A country's rules | `research.rules` | The five things | `plan.five_things` |
| Marketing post | `mkt.post` | Storefront product | `store.product` |
| An unclear request | `chat.unclear` | Storefront ideas | `store.ideas` |

The prompt gets a compact list of the job keys the person's plan includes, each with its question keys, built on the
server from the catalogue.

**Row `ask_first`, exact text:**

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

**Row `research_result`, exact text:**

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

**The tool Grok calls (function definition):**

```json
{
  "type": "function",
  "function": {
    "name": "ask_before_acting",
    "description": "Show the person one card of up to 3 short questions before doing the job. Use only when a missing fact would change the result.",
    "parameters": {
      "type": "object",
      "properties": {
        "job": { "type": "string", "maxLength": 64, "description": "The job's key from the job list given in the prompt, for example sales.message or research.suppliers." },
        "questions": { "type": "array", "minItems": 1, "maxItems": 3, "items": { "type": "object",
          "properties": { "key": { "type": "string", "maxLength": 64 }, "text": { "type": "string", "maxLength": 100 } },
          "required": ["key"] } },
        "will_do": { "type": "string", "maxLength": 160 }
      },
      "required": ["job", "questions", "will_do"]
    }
  }
}
```

`text` is used only with `key: "custom"` (at most one). `job` is a plain string, not a fixed list, so new ready jobs
need no change to the tool: the server checks it against `public.ready_jobs` and refuses an unknown key ("Unknown
job. Do the job without a card."). It loads that job's question keys from the catalogue, drops keys that are not on
the job's list or whose fact is saved, cuts the list to 3, and, if nothing is left, returns to the model with "All
facts known. Do the job." The app shows the card in the person's language from the bank; the model never chooses the
tap answers.

**Suggestions are result cards, not offers (business-os.md OS-21).** When Conroy notices a job that would help but the
person did not ask for it, the reply carries an optional `suggested_job` (a job key), checked by the server against
`public.ready_jobs` and the person's plan; the app shows it as one card named for its result ("Call plan for Marcia"
[Make it]). The third prompt row, `ready_jobs`, is in REAL-APP-ADDITIONS.md section 3.

### 5.2 The preview

**AI path (js/advice.js).** Add one part to `RULE_PARTS` (and so to `RULES`), after `sales`:

```js
ask: 'ASK: Before a job, check you have the facts it needs: from their message, this chat, the business profile, what you remember, and the business data below. Ask only if a fact is missing AND a wrong guess would change the result (it goes to a customer, is published, involves money, prices, tax or the law, or starts research or a website). Usual facts: which customer, the product, the price and currency, a real offer and its end date, the country, the budget, the date, the audience, the quantity. Do not ask if you already know it, if they said to go ahead, or if the job is small and quick to redo (a caption, a short reply): choose, and say what you chose. To ask, reply with ONLY a line [[ASK]], then 1 to 3 lines "key | question" (use the keys given for the job, or "custom | your question" once, under 15 words), then [[/ASK]], then one line [[WILL]]Then I\'ll …[[/WILL]]. Ask once per job. Questions ask for facts, never which job to do. Never ask for card numbers, passwords or PINs. After the answers, give the finished result: no menu of ideas, no "would you like me to". End with "Based on:" and the facts used, each marked (you said), (your usual) or (my choice).',
```

Replace the `honesty` part with:

```js
honesty: 'HONESTY: Never invent reviews, testimonials, results, numbers, discounts, prices, stock levels, scarcity or deadlines. If a price or fact you need is missing, ask for it first (ASK). Write [YOUR PRICE] or [Owner to fill in: ...] only where they chose to skip that question.',
```

Matching sentences elsewhere (exact replacements, found by function and string, not by line number, because the 17
December work is still moving lines; re-check each once that work is committed):

- js/views/conroy.js, in `instructions()`, the sentence for the person's own business: replace "if something is
  unknown, say so plainly, ask, or write [Owner to fill in: …]." with "if something you need is unknown, ask first
  (ASK); write [Owner to fill in: …] only where they skipped it."
- js/views/autopost.js, in the caption prompt for a real business: replace "If you need a price, write [YOUR PRICE]."
  with "The price is given below when known. If it says SKIPPED, write [YOUR PRICE]."
- js/views/welcome.js, in the setup prompt that contains "Never invent facts they did not give": add "The goal for
  the next 30 days, where customers find them, and what they can put in are given below when they answered; where it
  says SKIPPED, choose low-cost steps." before "Never invent facts they did not give."

`ask()` callers in conroy.js parse `[[ASK]] … [[/ASK]]` and `[[WILL]] … [[/WILL]]` the way they parse `[[CAPTION]]`
today, keep only keys allowed for that job and not already known, and show the card. The answers go back in the next
`ask()` as a block "ANSWERS: key = value (or SKIPPED)".

**Offline brain (no AI).** A new module `js/ask.js` (design only):

```
import * as ask from '../ask.js';
ask.BANK                                  → { [job key, dotted as in 5.1]: [{ key, q, taps(profile, ctx) → [{ id, label }], multi, when(profile, ctx) }] }
ask.needed(job, { profile, text, ctx })   → { questions: [up to 3], willDo }   (no AI; reads profile.facts, Conroy's Brain,
                                            js/crm.js, js/data.js, priceIn from js/conroy-money.js, productOf and countryOf
                                            from js/advice.js)
await ask.card(el, plan)                  → { answers: { key: value | 'SKIPPED' } }  (renders the one-screen card)
ask.save(profile, answers)                → business facts to profile.facts and Conroy's Brain (chip with Undo);
                                            job facts returned to the caller only
ask.basedOn(used)                         → the "Based on: …" line
```

Every quick answer in conroy.js that writes for a customer, and the Welcome plan, Storefront, Auto Post, Create,
money cards and CRM forms, call `ask.needed()` first; if it returns questions they show the card, then run the
existing local answer with the facts filled in (a real price in place of [YOUR PRICE]). Words go into
content/strings.en.json and the 19 language files (the bank is about 140 strings). tools/qa.js gains checks: never more
than 3 questions, at most 6 taps on a pick-one question and 8 on a pick-all question, every question has "Type my
own" and "Skip, use your best judgement", a saved fact is never asked twice, a money or legal job shows its assumed
values on the Confirm card after "just do it", no bank string contains "free", "no cost", "AI" or an emoji, and the
main button works with nothing answered.

The sample salon knows almost everything (js/data.js), so it rarely asks; it asks "Which day?" where it now assumes
Sunday (B13), which shows the card in the sample.

### 5.3 Preview places to change (from survey part B)

Places are named by file, function and the exact words in the code today, not by line number (AF-12). "Survey" means
preview-survey.md part B, which gives the line numbers as they were on 22 December.

| # | Where (file, function, words in the code) | Change | Question asked (exact) | Saved |
|---|---|---|---|---|
| B1 | js/views/conroy.js `adviceIntent()`, `salesIntent()` | Unclear request: one result question, not a general answer | "What do you want this to get you?" [More orders] [More bookings] [Get paid] [Save time] | J |
| B2 | js/views/conroy.js `starterReply()`: `const verb = service ? 'book' : 'order'` | Stop guessing book or order from the industry | "Do customers book a time with you, or order something?" | B |
| B3 | js/views/conroy.js `benefitFor()` | Drop the stock selling line; use their words | "What do happy customers say they love about it?" | B |
| B4 | js/views/conroy.js `starterReply()`: "Fill in [YOUR PRICE] first: I never guess a price." | Card before the sales message; [YOUR PRICE] only after a skip | "What's the price?" · "Which one is it for?" · "Who are you sending it to?" | B / J |
| B5 | js/views/conroy.js `starterReply()`: "Day 1: send the message below to 30 people in your phone who could buy."; `sampleReply()`: "…who would want a silk press." | Seven-day plan stops assuming WhatsApp and 30 people | "Where do customers find you now?" · "About how many people could you message today?" | B |
| B6 | js/views/conroy.js `starterReply()`: "Here's a post you can use. I don't know your prices yet, so fill in [YOUR PRICE] before you post it." | Post card before writing | "What is this post about?" · "What's the price?" · "Where do you post?" | J / B |
| B7 | js/views/conroy.js `starterReply()`: "I don't know your prices yet, so I won't guess. Tell me two things:" | Keep; move into the card and save the answers | "What does one cost you to make or buy?" · "How long does one take you?" | B |
| B8 | js/views/conroy.js `starterReply()`: "Four things that bring customers without spending much:" … "Want me to write the WhatsApp message?" | Ask, then write the message itself (no "Want me to write…?") | "Who is your best customer?" · "Where do customers find you now?" | B |
| B9 | js/views/conroy.js `starterReply()`: "Start small, and digital first:" … "Tell 30 people" | Starting out: ask before "tell 30 people" | "How much can you put in to start? You can skip this." · "How many hours a week can you give it?" | B |
| B10 | js/views/conroy.js `starterReply()`: "I don't know your hours yet. Tell me, and I'll remember them for your posts." | Keep; becomes the card | "Which days are you open?" (and the hours) | B |
| B11 | the "Help me with this: {step}" request (sent from js/views/home.js), answered in js/views/conroy.js `starterReply()` | Asks up to 2 questions for that step's job | from the step's job in section 3 (for example "When should it go out?") | J |
| B12 | js/views/conroy.js `starterReply()` and `sampleReply()`: `adv === 'capital'`; js/advice.js `capitalAnswer()` | Money to start or grow | "What do you need the money for?" · "About how much? You can skip this." · "By when?" | J |
| B13 | js/views/conroy.js `sampleReply()`, the message to a client by name (`dayIn(tx)`) and `captionFor()` ("Silk Press Sunday") | Sample: no more Sunday by default | "Which day?" [{open days}] | J |
| B14 | js/views/conroy.js `sampleReply()`: "[Owner to fill in: the real open times]" | Open times instead of a placeholder | "Which times are still open?" [{open slots}] (real businesses: Type my own) | J |
| B15 | js/views/conroy.js `bizCurrency()`, `todayLine()`; js/ai.js `businessContext()` | Currency asked once, not assumed JMD | "Which currency do your customers pay in?" | B |
| B16 | js/views/conroy.js `websiteReply` | Website card before "I'll build you a modern website" | "What should the website do first?" · "How should it feel?" · "What name should be in the web address?" | B |
| B17 | js/advice.js `countryOf()` | A guessed country is confirmed before legal, tax, registration or grants | "Which country is the business in, or will it be?" | B |
| B18 | js/advice.js `productPhrase()`, `productOf()` | Weak product phrase | "In a few words, what do you sell?" | B |
| B21 | js/brain.js `RX` (the "Price mentioned" entry), `heuristicExtract()`, `learnFrom()` | A price in chat is no longer saved silently as "Price mentioned" | one-tap chip: "Remember {price} as your price for {product}?" [Yes] [No] | B |
| B22 | js/views/conroy.js `moneyReply()` | Money card shows the card for missing fields first | see B30 to B34 | J |
| B23 | js/views/welcome.js `KINDS`, `detect()`, `localRead()` | Confirm the industry read without the Smart assistant | "Is this right: {industry}?" [Yes] [Change] | B |
| B24 | js/views/welcome.js `workingName()` | Do not fill a made-up name | "Do you have a name yet?" [Yes, I'll type it] [Not yet, suggest one] | B |
| B25, B26 | js/views/welcome.js `TIME`, `BUDGET`, and the plan line "with little or no money up front" | Time and budget asked, not read from words; no "little or no money" for everyone | "How much can you put in to start? You can skip this." · "How many hours a week can you give it?" | B |
| B27, B28 | js/views/welcome.js `ACTIONS_SPEC`, `planInput()`, `goPlan()`, `runPlan()`, `GENERIC`, `EXPLORE_ALL` | Card before the five things | "What do you want most in the next 30 days?" · "Where do customers find you now?" · the money question | B |
| B29 | js/views/welcome.js, the "tell me" step | No new fields in "tell me": the five-things card covers who buys and where | (as B27) | B |
| B30 | js/conroy-money.js `priceIn()` | A bare number is not assumed US$ | "How much, and in which currency?" [{n} in US$] [{n} in {local}] | J |
| B31 | js/conroy-money.js, the discount code made as `SAVE` plus the percent | No made-up code | "What should people type at checkout?" [SAVE{n}] | J |
| B32 | js/conroy-money.js, the payment link's one-time default | No assumed one-time | "One payment, or every month?" | J |
| B33 | js/conroy-money.js, the refund's sale and amount | No guessed sale or full amount | "Which sale, and how much back?" [All of it] [Part of it] | J |
| B34 | js/conroy-money.js, the receipt's currency and date | No assumed date or currency | "When did they pay, and in which currency?" | J |
| B35 | js/conroy-money.js `missingOf()`, `MONEY_SYSTEM` | Keep the marked fields; the card asks first | (from B30 to B34) | J |
| B36 | js/views/store.js `openEditor()` (kind "Guide") | Kind asked, not "Guide" | "What are you selling?" | J |
| B38 | js/views/store.js: "[Say what the buyer gets in one line.]" | No gap left in the description | "What will they be able to do after?" | J |
| B39 | js/views/store.js `askIdeas()` | Ideas: ask, then draft the one that fits best | "What do people often ask you for help with?" · "Who would buy it?" · "What price feels right for it?" | B / J |
| B40 | js/views/autopost.js `openOn()`, `quietDays()` | No "open every day" | "Which days are you open?" | B |
| B41 | js/views/autopost.js, the Instagram default and the 10:00 time | No assumed Instagram at 10:00 | "Where do you post?" · "When do your customers look at their phones most?" | B |
| B42 | js/views/autopost.js, the starter caption "Prices from [YOUR PRICE]" | Price asked, not "Prices from [YOUR PRICE]" | "What's the price?" | B |
| B43 | js/views/create.js `ctaFor()`, `templateFor()`, `localSpec()`, "Made with care, every day." | Call to action asked; drop "Made with care, every day." unless they said it | "After people see your post, what should they do?" | B |
| B46 | js/views/crm.js set-up (Sales and Accounting ticked); js/crm.js `defaultAreas()`, `create()` (first person made manager) | First person is not made manager without asking | "Who leads this department?" · "What should they be able to do?" | J |
| B49 | (research) | Research card and result format (section 4); the preview shows the card and a sample result | section 3.2 | J |
| B50 | (website) | As B16 | section 3.6 | B |

Keep as they are (they already ask or refuse to guess): B7 and B10 (moved into the card), B19, B20, B37, B45, B47.
Safe already: B44, B48.

---

## 6. Test cases

The sample business for these tests (made up): Tanya's Cakes, Kingston, Jamaica. Country chosen by the owner,
currency J$, sells rum cakes and cupcakes, customers find her on WhatsApp and Instagram, posts on Instagram, open
Tuesday to Saturday. No saved prices unless a test says so. The CRM has Marcia Brown (quote Q-104 for 50 cupcakes,
sent 5 days ago, not paid) and two other customers.

**1. "Write a sales message for my rum cakes."**
Knows: the product (rum cakes), the channel (WhatsApp, saved). Missing: price, who.
Asks (2): "What's the price?" [Type my own] · "Who are you sending it to?" [People who bought before] [People who
asked but didn't buy] [New people] [A business].
Then I'll: "Then I'll write your sales message for WhatsApp, ready to send, and a follow-up for Thursday."
Answers: J$4,500 · People who bought before.
Result: "Hi {name}! Rum cakes are back this week, baked to order. A full cake is J$4,500. Want me to put one aside for
you for the weekend?" plus a Thursday follow-up and a reminder. Based on: J$4,500 (you said) · WhatsApp (your usual) ·
past buyers (you said). J$4,500 is saved as the rum cake price.

**2. "Follow up with Marcia."**
Asks nothing: the CRM has one open item for Marcia (quote Q-104, sent 5 days ago, not paid).
Result: "Hi Marcia, just checking you got the quote for the 50 cupcakes. Happy to change anything. If it works for you,
I can lock in your date today." Shown with [Send on WhatsApp] (needs Confirm). Based on: quote Q-104 (your records).

**3. "A customer says my cakes are too expensive."**
Knows what they said. Missing: what Tanya can really offer.
Asks (1): "What can you really offer them?" [A smaller option] [A payment plan] [A guarantee I really give] [Proof from
real customers] [Nothing extra].
Answer: A smaller option (Type my own: "half cake J$2,500").
Result: a calm reply that shows the value, offers the half cake at J$2,500, and asks for the sale; a follow-up for 2
days later. Never a price cut she did not give.

**4. "How much should I charge for cupcakes?"**
Missing: cost and time (nothing saved).
Asks (3): "What does one cost you to make or buy?" · "How long does one take you?" · "Do you know what others charge?"
[Yes, I'll type it] [No, look it up for me].
Answers: J$120 each · about an hour for 12 · Skip.
Result: a price per cupcake and per dozen with the working shown (cost, time, a fair margin), and one line to say it to
customers. Based on: J$120 (you said) · 1 hour per dozen (you said) · no market check (my choice). Cost and time are
saved; next time he does not ask.

**5. "Make a quote for 50 lunch boxes for St Andrew High School."**
Knows: the customer is new, the quantity (50). Missing: lunch boxes are not a saved product, so the price; tax never
answered.
Asks (2): "What's the price?" · "Do you add GCT to your prices?" [Yes, I'll type the rate] [No, I'm not registered for
it] [Not sure].
Answers: J$900 each · No.
Result: quote PDF, 50 × J$900 = J$45,000, no GCT, valid 30 days, ready to check and send. Based on: J$900 (you said) ·
no GCT (you said) · valid 30 days (my choice). "No GCT" is saved and never asked again.

**6. "Find me suppliers for glass jars."**
Missing: what size and how many, where, when.
Asks (3): "What do you need, and how many?" · "Where should the supplier be?" [In Jamaica] [Ships to Jamaica]
[Anywhere] · "When do you need it by?" Then the usage line and [Start research] ("Then I'll take a quick look…").
Under the quick result: [Look deeper] with its own estimate.
Result: the research result in 4.3 (as the example in 4.5), with a "Next, I'll write an enquiry…" step that waits for
Send. Nothing is contacted or bought.

**7. "Are there grants for my business?"**
Knows the country (chosen). Missing: stage and use.
Asks (2): "Where is the business now?" [Just an idea] [Started, not registered] [Registered] · "What is the money
for?" (pick all that fit).
Answers: Started, not registered · Equipment.
Result: research result for Jamaica dated today: the grants that fit, each with who it is for, its deadline from the
official page (or "no deadline shown"), and the official link; a note that most need registration first; Next, I'll:
"make you a checklist for the best fit and the steps to register first." "Started, not registered" is saved.

**8. "Do I need to register my business?" (a new account whose country was only guessed from the phone)**
Asks (2): "Which country is the business in, or will it be?" [Jamaica] [Pick a country] · "Is it just you, or do you
have partners?"
Answers: Trinidad and Tobago · Just me.
Result: the registration steps for Trinidad and Tobago from the app's country details, naming its offices; where the
app has no checked details it says so plainly and names the kind of office to ask. Ends with "General guidance, not
legal advice. For legal decisions, speak to a lawyer." The country is saved to the business.

**9. "Post about our Saturday special."**
Knows: the day (Saturday), where she posts (Instagram), open days. Missing: what the special is and its price.
Asks (1): "What's the offer, and when does it end?"
Answer: "Cupcakes 6 for J$900, this Saturday only".
Result: a caption under 280 characters, no emoji, at most 2 hashtags, with the real offer and its real end, set in
Auto Post for Friday at the saved posting time, waiting for Confirm. Based on: 6 for J$900 (you said) · Instagram
(your usual) · Friday evening (my choice).

**10. "Write a caption for this photo."**
Asks nothing: a caption is a small job, quick to redo, and nothing is scheduled or sent.
Result: one caption in her usual tone. Based on: Instagram (your usual) · warm and friendly (your usual). One tap
changes either.

**11. "Build me a website."**
Missing: goal, look, web address name (nothing saved). This is an expensive step.
Asks (3): "What should the website do first?" · "How should it feel?" · "What name should be in the web address?"
[tanyascakes] [Type my own]. Then the Build mode line and the usage line, and [Build my website].
Answers: Take orders · Warm and friendly · tanyascakes.
Result: "I'll build you a modern website." The thinking emblem with steps, then the site to look at before anything
goes live. The method is never named. The three answers are saved.

**12. "Make a payment link for 40."**
Missing: currency (business uses J$), one-time or monthly, what it is for.
Asks (3): "How much, and in which currency?" [40 in US$] [40 in J$] · "One payment, or every month?" · "What is the
payment for?" [Rum cake] [Cupcakes].
Answers: 40 in US$ · One payment · Rum cake.
Result: the payment link card: US$40, one payment, "Rum cake". "You get US$38.80 before Whop's processing fee." Waits
for Confirm. (Had she tapped "40 in J$", the card would have said "The lowest a link can be is US$9" before anything
was made.)

**Rule checks (not counted in the 12)**

- **Skip everything.** On test 1 she taps [Write it] with nothing answered. Result: the message with [YOUR PRICE] in
  the one place a price goes, written for new people. Based on: price skipped · new people (my choice). No second card.
- **Never asked twice.** After test 5, a second quote does not ask about GCT. After test 1, a second rum cake message
  does not ask the price (until it is 90 days old, then "Still J$4,500?").
- **"Just do it."** She writes "post something for Saturday, just do it". No card; Conroy picks the most recent product
  with a saved price, writes the post with no offer, and shows the Based on line.
- **A team member.** In a Meet Conroy team, a staff member in Sales without team-settings rights answers "No GCT" on a
  quote. It is used for that quote only; the business's saved tax fact does not change.
- **Taps respect access.** A Sales rep asks "Follow up with my customers". The follow-up card's [{customers}] taps list
  only the customers that rep looks after; a customer of another rep is not listed, and sending that customer's id in
  the answers is refused by the server.
- **The owner's facts reach the team.** The owner answered "No GCT" once. A staff member's first quote does not ask
  about GCT (read from `business_facts`).
- **Money jobs still confirm.** She writes "make a payment link for 40, just do it". No card, but the Confirm card
  shows "I used: US$40 · one payment · for Rum cake" with each value changeable before the link is made.
- **Adding a person.** "Add Kerry to Sales." The card fills in the Team page form; nothing is added until the owner
  confirms the new monthly total with a fresh two-step code.
- **Someone else's job.** A request to the answers route with another business's job id returns 404.
- **No menu.** For every test, the first thing after the card is a finished result, never a list of ideas to choose
  from.

---

## 7. Conflicts found, and questions for the owner

1. **"2 to 4 suggestions" versus "results, not options."** The plan (section 0 rule 6, 8.1, acceptance P4-222) says
   ask a clarifying question "and give 2 to 4 suggested interpretations or next steps" as chips. Read with the owner's
   12 December rule, the chips are **answers to a fact question** (2 to 8 taps plus "Type my own" and "Skip, use your
   best judgement"), never a list of jobs to choose from. Suggested wording for P4-222: "Ambiguous prompts produce one
   question card (at most 3 questions, tap answers, Type my own, Skip), then a finished result."
2. **Find Customers asks 5 questions (plan 8.19); this design caps a card at 3.** The cap stays at 3, with no
   exception to the server or tool limits. The card asks what you are selling, who the ideal buyer is, and where. The
   other two facts appear on the card as pre-filled "Based on" lines, each changed with one tap: the number of leads
   (the plan's default) and the outreach style ("A list only": nothing is sent). Suggested wording for plan 8.19 and
   acceptance P4-222 is logged as a new CONFLICTS entry, K-68 (text in REAL-APP-ADDITIONS.md section 5.3).
3. **Old wording in plan 8.17.** Already K-03; no new question.
4. **`memory_items.source`** allows `user_added | chat | discovery | improvement_plan | note`. Answers from a card need
   a new value (`question`) so Memory can show "From your answers". Business facts themselves go to the new
   `public.business_facts` table (2.6); a small migration for the builder (REAL-APP-ADDITIONS.md).
5. **The owner's PDF tells its reader to ask the assistant for 3 options when choosing.** Not adopted: the owner's own
   rule (results, not options) wins. Its "ask up to 3 short questions, then act, do not stall" idea is adopted, in
   Meet Conroy's words.
6. **Research usage.** Plan 8.1 and COVERAGE P3-157 count research as messages, but no amount per search was set.
   A provisional rule is now in 4.4 (quick look at most 5 searches and 5 pages, full research at most 20 and 20,
   charged at measured cost ÷ US$0.007 in messages, the plan v2 6.2 ceiling stopping a run). The owner can replace the
   caps.
7. **Questions for the owner:**
   - Is 90 days right before Conroy re-confirms a saved price, offer or opening hours?
   - Should "just do it" twice for the same kind of job turn off asking for that kind of job (it can be turned back
     on in Memory)? Money and legal jobs are never turned off; they always show what was assumed before Confirm.
   - Research caps: are 5 searches and 5 pages for a quick look, and 20 and 20 for full research, right?
   - The money question before the five things ("How much can you put in to start? You can skip this."): keep it, or
     ask only hours a week?

---

## 8. Review changes (22 December 2026)

| Finding | What changed |
|---|---|
| AF-1 | One job catalogue, `public.ready_jobs`, with dotted keys; the 28 jobs re-keyed (table in 5.1) and the same keys used in section 3, 1.3 and business-os.md 2.5; the tool's `job` is a string checked on the server, no fixed list; question keys loaded from the catalogue. |
| AF-2 | `crm.person` and `crm.department` only fill in the Team page's own form; taps are the CRM's four access levels or Manager/Staff with area defaults; the server needs a fresh two-step code and a Confirm with the new monthly total; "inviting a person or changing access" added to 1.6. |
| AF-3 | Provisional research caps and meter rule in 4.4 and 7.6; owner question added. |
| AF-4 | Find Customers keeps 3 questions; lead count and outreach style as "Based on" lines; new CONFLICTS entry in REAL-APP-ADDITIONS.md. |
| AF-5 | Money and legal jobs never switched off by "just do it"; assumed values shown, changeable, on the Confirm card; test added. |
| AF-6 | Tap lists built on the server as the signed-in person under their row rules; answers checked against the same list; test added. |
| AF-7 | `public.business_facts` under P-BIZ(team_settings) for business facts, read first; own answers stay in `onboarding_answers` and `memory_items`; `memory_items.source` gains `question`; test added. |
| AF-8 | One [Start research] button; [Look deeper] with its estimate under a quick result (3.2, 4.1, test 6). |
| AF-9 | Up to 6 taps for pick-one and 8 for pick-all questions, in 2.1 and the qa.js check. |
| AF-10 | `link.amount`, `link.repeat`, `link.for`; `plan.goal_30_days`; note in 3.0 that hours-for-growth and total work hours, and the 30-day and quarter goals, are separate facts. |
| AF-11 | `prompt.ts` and `guard.ts` described as planned for backend step 5 (COVERAGE P6-130); coverage rows for `prompt.ts` and `ask-first.ts` proposed in REAL-APP-ADDITIONS.md. |
| AF-12 | 5.2 and 5.3 name each place by file, function and exact words, not line numbers; re-check after the 17 December work is committed. |
| AF-13 | 7.3 now reads "Already K-03; no new question." |
| AF-14 | Word list per language plus the privacy check for questions Conroy writes (2.4); answers route returns 404 for a job that is not the person's (2.8, 5.1); test added. |
| AF-15 | "Ask or act" counts as one routine message (half once plan 8.23 is confirmed), shown as "Questions before {job}" (2.7). |
| OS-7 | The question card is Meet Conroy only until the CRM web app has its own design; the claim about department pot savings removed from 2.7. |
| TB-5 | Research steps in 4.2 now match thinking-brain.md A50. |

Not applied: none. Every finding above is applied as written.

