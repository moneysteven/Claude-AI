# Provenance: Conroy's advice knowledge (internal, never shipped)

> In this repository (copied here on 24 December 2026): `knowledge.md` is `content/advice-knowledge.md`, which
> `node tools/build_wisdom.js` copies into `js/wisdom.js` for the Smart model. This file and
> `docs/knowledge-originality-2026-12-24.md` stay in `docs/`, which `tools/build_preview.py` never publishes.

This file records where each principle in `knowledge.md` came from. It names the source. It must never be bundled
into the app, a prompt, a seed or any file sent to people's devices. Only `knowledge.md` may be built in.

- **Owner's request (24 December 2026):** Conroy should use Jim Rohn's advice whenever people ask for advice, gathered
  from as much of his speaking as possible, without saying so in the app, and the owner wants to hear about anything
  that could not be obtained. Recorded in `/home/user/meet-conroy/docs/requests/2026-12-24-advice-knowledge.md`.
- **Made by:** three research passes (speeches, books, themes) on 24 December 2026, merged and rewritten by one writer.
- **Evidence level: summaries only.** No source page was opened. In this session WebFetch could not reach
  www.jimrohn.com, spreadgreatideas.org or readingraphics.com (DNS failure: those hosts are not on the session's
  network allowlist), so the researchers stopped fetching, as the tool's guidance says. Every principle rests on
  search-engine result summaries of the pages below, and every source is marked "not read". The ideas are well
  supported across many independent summaries, but no sentence was checked against his own text.
- **Second check, 24 December 2026 (verification round, finding V-01): the same block.** A verifier checked 82
  principles by web search. Fetching pages failed again: www.jimrohn.com, www.success.com and appleseeds.org all
  returned ENOTFOUND (not on the network allowlist). Every result rests on search summaries and official-site
  snippets, not his full text, and several confirmations come from 2025-26 jimrohn.com pieces his estate wrote "based
  on his teachings". Confirmed at summary level: A1, A5, B1, B2, B3, C1, C2, C3, C4, C6, D3, D5, E1, E2, E3, E5, E7,
  F3, G1, G3, H1 to H5, I1, I2, J1 to J3, K2, K4, K6, L1, L4, L5, M1 to M3, O1, O4, O5, P2, P3, P5, P6, Q1 to Q4, Q6,
  Q7, R1 to R4, T1, U2, V1, V2, X1, X2, X4, Y1, Y2, Z2, Z3. Partly confirmed: E4, J4, K3, K5, K9, L3, M4, N1 to N5
  (sincerity, brevity, repetition and vocabulary confirmed; substance and intensity not), O6, Q5, U1. Weak or not
  found: N6, C5, Q8, E9, O7. No principle was found to be invented outright, except possibly N6 (now kept only as
  general good practice). Before the knowledge ships, at least www.jimrohn.com, jimrohn.com, www.success.com,
  appleseeds.org and spreadgreatideas.org should be allowed, and N6, C5, Q8, E9, O7, K9, E4 and the four-attitudes
  transcript re-checked against the pages.
- **How it was written:** ideas, frameworks and story gists only, all in fresh words. His well-known lines were kept
  out (list below). Distinctive labels and stories that would point to him were left out of `knowledge.md` (list
  below).
- **Originality check (24 December 2026, after the verification round).** The first draft still carried many of his
  well-known lines in close paraphrase (verification findings OR-01 to OR-65). All of them were rewritten, and the
  file was checked again against the comparison list of 95 of his best-known lines and 16 other famous sayings
  (scratch `originality/famous-lines.md`, kept in the preview repository as
  `apps/meet-conroy/docs/knowledge-originality-2026-12-24.md`; the preview's `tools/qa-advice.js` runs the same check
  on every shipped file). Only after that check passed: no sentence of his is copied, and none of his famous lines is
  reused, even reworded.

## 1. Source key

"E" marks jimrohn.com pages labelled "written based on the teachings of Jim Rohn": modern rewrites by his estate's
team, not his own words, used as secondary support only. "W" marks weak or single-source support.

**Official site (jimrohn.com)**

| Code | Source |
| --- | --- |
| J01 | Five Major Pieces (concept page): https://www.jimrohn.com/wisdom/concepts/five-major-pieces |
| J02 | The Ant Philosophy (concept page): https://www.jimrohn.com/wisdom/concepts/the-ant-philosophy |
| J03 | Ant philosophy, four principles (E): https://www.jimrohn.com/wisdom/articles/ant-philosophy-four-principles-extraordinary-life |
| J04 | The Seasons of Life (concept page): https://www.jimrohn.com/wisdom/concepts/the-seasons-of-life |
| J05 | The day that changed everything: https://www.jimrohn.com/wisdom/articles/day-that-changed-everything |
| J06 | Disgust, decision, desire, resolve (E): https://www.jimrohn.com/wisdom/articles/disgust-decision-desire-resolve |
| J07 | The day that turns your life around: https://www.jimrohn.com/wisdom/articles/the-day-that-turns-your-life-around |
| J08 | Four emotions that change your life (E): https://www.jimrohn.com/wisdom/articles/four-emotions-that-change-your-life |
| J09 | Change for the better (cookie story): https://jimrohn.com/change-for-the-better |
| J10 | Sowing and reaping (concept page): https://www.jimrohn.com/wisdom/concepts/sowing-and-reaping |
| J11 | Law of averages: https://www.jimrohn.com/wisdom/articles/law-of-averages |
| J12 | The challenge of leadership (E per one researcher): https://www.jimrohn.com/wisdom/articles/the-challenge-of-leadership |
| J13 | Weekly wisdom, leadership: https://www.jimrohn.com/wisdom/articles/weekly-wisdom-leadership |
| J14 | Financial independence (concept page): https://www.jimrohn.com/wisdom/concepts/financial-independence |
| J15 | Profits are better than wages: https://www.jimrohn.com/wisdom/articles/profits-are-better-than-wages |
| J16 | Don't join an easy crowd (E): https://www.jimrohn.com/wisdom/articles/dont-join-easy-crowd-comfort-enemy-of-growth |
| J17 | How to become more valuable in the marketplace (E): https://www.jimrohn.com/wisdom/articles/how-to-become-more-valuable-marketplace |
| J18 | Personal responsibility, stop making excuses (E): https://www.jimrohn.com/wisdom/articles/personal-responsibility-for-success-stop-making-excuses |
| J19 | What your children will remember: https://www.jimrohn.com/wisdom/articles/what-your-children-will-remember |
| J20 | Character is your masterpiece to build: https://www.jimrohn.com/wisdom/articles/character-is-your-masterpiece-to-build |
| J21 | Time management (concept page): https://www.jimrohn.com/wisdom/concepts/time-management |
| J22 | Easy to do, easy not to do: https://www.jimrohn.com/wisdom/articles/easy-to-do-easy-not-to-do |
| J23 | Why most people quit in February (E): https://www.jimrohn.com/wisdom/articles/why-most-people-quit-february-how-to-stay-disciplined |
| J24 | Seizing opportunities, spring won't wait: https://www.jimrohn.com/wisdom/articles/seizing-opportunities-in-life-spring-wont-wait |
| J25 | Don't chase money, create value: https://www.jimrohn.com/wisdom/articles/dont-chase-money-create-value |
| J26 | Quote page, the major reason for setting a goal: https://www.jimrohn.com/wisdom/quotes/the-major-reason-for-setting-a-goal-is-for-what-it-makes-of |
| J27 | Quote page, kids can start becoming financially independent: https://www.jimrohn.com/wisdom/quotes/kids-can-start-becoming-financially-independent |
| J28 | Quote page, teach kids to be rich by 40: https://www.jimrohn.com/wisdom/quotes/teach-kids-to-be-rich-by-40 |
| J29 | Personal philosophy: https://jimrohn.com/personal-philosophy |
| J30 | Don't borrow someone else's plan: https://www.jimrohn.com/wisdom/articles/dont-borrow-someone-elses-plan |
| J31 | Earning well vs living well (E): https://www.jimrohn.com/wisdom/articles/earning-well-vs-living-well |
| J32 | The financial seasons of life (E): https://www.jimrohn.com/wisdom/articles/financial-seasons |
| J33 | The seasons of your career (E): https://www.jimrohn.com/journal/seasons-of-your-career |
| J34 | Work harder on yourself than your job: https://www.jimrohn.com/wisdom/articles/work-harder-on-yourself-than-your-job |
| J35 | The investment that always pays (E): https://www.jimrohn.com/wisdom/articles/the-investment-that-always-pays |
| J36 | Be a student of your own life: https://jimrohn.com/be-a-student-of-your-own-life |
| J37 | Quote page, learning from others' experiences: https://www.jimrohn.com/wisdom/quotes/learning-from-others-positive-and-negative-experiences |
| J38 | Turning knowledge into wisdom through action (E): https://www.jimrohn.com/wisdom/articles/turning-knowledge-into-wisdom-through-action |
| J39 | Keep a journal: https://jimrohn.com/keep-a-journal |
| J40 | How to build a daily reading habit: https://www.jimrohn.com/wisdom/articles/how-to-build-daily-reading-habit-that-sticks |
| J41 | Why set goals: https://www.jimrohn.com/wisdom/articles/why-set-goals-journey-transformation |
| J42 | 4 tips for setting powerful goals: https://jimrohn.com/4-tips-for-setting-powerful-goals |
| J43 | Define where you're going in life: https://jimrohn.com/define-where-youre-going-in-life |
| J44 | Discipline (concept page): https://www.jimrohn.com/wisdom/concepts/discipline |
| J45 | Bounce back from failure: https://jimrohn.com/bounce-back-failure |
| J46 | Your productivity: https://www.jimrohn.com/your-productivity/ |
| J47 | The 4 powerful ways to change a bad habit: https://www.jimrohn.com/the-4-powerful-ways-to-change-a-bad-habit/ |
| J48 | Taking ownership of your growth (E): https://www.jimrohn.com/wisdom/articles/taking-ownership-of-your-growth |
| J49 | Weekly wisdom, the power of association: https://www.jimrohn.com/wisdom/articles/weekly-wisdom-weekly-wisdom-the-power-of-association |
| J50 | 3 money habits that separate the rich from the poor: https://jimrohn.com/3-money-habits-separate-rich-poor |
| J51 | Enterprise mindset (E): https://www.jimrohn.com/wisdom/articles/enterprise-mindset |
| J52 | Rules for building wealth (E): https://www.jimrohn.com/wisdom/articles/rules-for-building-wealth |
| J53 | Quote page (what you do with what you have): https://www.jimrohn.com/wisdom/quotes/he-is-widely-regarded-as-one-lneud |
| J54 | Discipline of saving (E): https://www.jimrohn.com/wisdom/articles/discipline-of-saving |
| J55 | Weeds into gardens, pennies into fortunes: https://www.jimrohn.com/wisdom/articles/weeds-into-gardens-pennies-into-fortunes |
| J56 | Philosophy of wealth: https://www.jimrohn.com/wisdom/articles/philosophy-of-wealth |
| J57 | Law of sowing and reaping: https://www.jimrohn.com/wisdom/articles/law-of-sowing-and-reaping-harvest-what-you-plant |
| J58 | Communication (concept page): https://www.jimrohn.com/wisdom/concepts/communication |
| J59 | Quotes index: https://www.jimrohn.com/wisdom/quotes |
| J60 | Guide to leadership: https://www.jimrohn.com/guide-to-leadership/ |
| J61 | Quote page, a good objective of leadership: https://www.jimrohn.com/wisdom/quotes/a-good-objective-of-leadership-is-to-help-those-who-are-doing-poorly-to-do-well- |
| J62 | Life responds to deserve (E): https://www.jimrohn.com/wisdom/articles/life-responds-to-deserve |
| J63 | Quote page, start where people are: https://www.jimrohn.com/wisdom/quotes/start-where-people-are-before-taking-them-further |
| J64 | Leadership as service: https://www.jimrohn.com/wisdom/articles/weekly-wisdom-leadership-as-service |
| J65 | Design your ideal week: https://www.jimrohn.com/wisdom/articles/how-to-design-your-ideal-week-before-it-designs-you |
| J66 | Setbacks into setups (E): https://www.jimrohn.com/wisdom/articles/entrepreneurial-mindset-setbacks-into-setups |
| J67 | Integrity, foundation of every success (E): https://www.jimrohn.com/wisdom/articles/integrity-foundation-of-every-success |
| J68 | The character you build in private: https://www.jimrohn.com/wisdom/articles/character-you-build-in-private |
| J69 | Gratitude and ambition (E): https://jimrohn.com/wisdom/articles/gratitude-and-ambition |
| J70 | Finding mentors in books and biographies: https://www.jimrohn.com/wisdom/articles/how-to-find-mentors-books-biographies-distant-teachers |
| J71 | You attract what you become: https://www.jimrohn.com/wisdom/articles/you-attract-what-you-become |

**SUCCESS magazine reprints and articles**

| Code | Source |
| --- | --- |
| S01 | Broke at 25, millionaire by 31: https://www.success.com/?p=23811 |
| S02 | Nitty-gritty reasons to change for the better (cookie story): https://www.success.com/rohn-nitty-gritty-reasons-to-change-for-the-better |
| S03 | Why personal development is critical to success: https://www.success.com/rohn-why-personal-development-is-critical-to-success |
| S04 | How to build character: https://www.success.com/rohn-how-to-build-character |
| S05 | 7 personality traits of a great leader: https://www.success.com/rohn-7-personality-traits-of-a-great-leader |
| S06 | 3 money habits of a rich mindset: https://www.success.com/jim-rohn-says-these-are-the-3-money-habits-of-a-rich-mindset |
| S07 | How to evaluate your relationships: https://www.success.com/?p=61344 |
| S08 | How to deal with the negative influences in your life: https://www.success.com/rohn-how-to-deal-with-the-negative-influences-in-your-life |
| S09 | 4 tips for setting powerful goals: https://www.success.com/rohn-4-tips-for-setting-powerful-goals |
| S10 | It only takes 6 steps to plan your success: https://www.success.com/rohn-it-only-takes-6-steps-to-plan-your-success |
| S11 | 5 tips for using your time wisely: https://www.success.com/rohn-5-tips-for-using-your-time-wisely |
| S12 | How to turn your ideas into action: https://www.success.com/rohn-how-to-turn-your-ideas-into-action |
| S13 | How to start a new discipline: https://www.success.com/rohn-how-to-start-a-new-discipline |
| S14 | Why you should keep a journal: https://www.success.com/rohn-why-you-should-keep-a-journal |
| S15 | 8 ways to master the art of communication: https://www.success.com/rohn-8-ways-to-master-the-art-of-communication |
| S16 | The powerful combination of words and emotion: https://www.success.com/rohn-the-powerful-combination-of-words-and-emotion |
| S17 | 7 tips for developing your personal philosophy: https://www.success.com/rohn-7-tips-for-developing-your-personal-philosophy |
| S18 | The formula for success (and failure): https://www.success.com/rohn-the-formula-for-success-and-failure |
| S19 | Are you moving to the natural rhythm of life?: https://www.success.com/rohn-are-you-moving-to-the-natural-rhythm-of-life |
| S20 | Four emotions article (per researcher 1): https://www.success.com/?p=22612 |
| S21 | Generosity article (per researcher 1): https://www.success.com/?p=28890 |
| S22 | Why attitude matters: https://www.success.com/why-attitude-matters |
| S23 | 9 things more important than money: https://www.success.com/rohn-9-things-more-important-than-money |
| S24 | 4 reasons you should think like an ant: https://www.success.com/rohn-4-reasons-you-should-think-like-an-ant |
| S25 | These 5 questions will define where you're going in life: https://www.success.com/rohn-these-5-questions-will-define-where-youre-going-in-life |
| S26 | 4 straightforward steps to success: https://www.success.com/rohn-4-straightforward-steps-to-success |
| S27 | The 3 areas of personal development: https://success.com/rohn-the-3-parts-of-personal-development/ |
| S28 | From making a living to designing a life: https://www.success.com/rohn-how-to-go-from-making-a-living-to-designing-a-life |
| S29 | 5 money principles you need to know: https://www.success.com/rohn-5-money-principles-you-need-to-know |
| S30 | 3 keys to becoming wealthy: https://www.success.com/rohn-3-keys-to-becoming-wealthy |
| S31 | Author page: https://www.success.com/author/jim-rohn |
| S32 | 10 unforgettable quotes: https://www.success.com/10-unforgettable-quotes-by-jim-rohn |
| S33 | Working harder on yourself than your job: https://www.success.com/jim-rohn-on-working-harder-on-yourself-than-your-job |
| S34 | Video page (value to the marketplace): https://www.success.com/video/watch/rsz_Xh-58R4 |
| S35 | Read all the books to rise above the ordinary: https://www.success.com/rohn-read-all-the-books-to-rise-above-the-ordinary |
| S36 | Happiness is in the becoming: https://www.success.com/rohn-happiness-is-not-in-the-getting-happiness-is-in-the-becoming |
| S37 | The key to getting all you want? Discipline: https://www.success.com/rohn-the-key-to-getting-all-you-want-discipline |
| S38 | 6 essential traits of good character: https://www.success.com/rohn-6-essential-traits-of-good-character |
| S39 | Begin with gratitude: https://www.success.com/rohn-begin-with-gratitude-and-watch-the-miracles-flow-your-way |
| S40 | 5 ways to be more grateful: https://www.success.com/rohn-5-ways-to-be-more-grateful-on-the-daily |
| S41 | How to bounce back from failure: https://www.success.com/rohn-how-to-bounce-back-from-failure |
| S42 | Success must be attracted, not pursued: https://www.success.com/rohn-success-must-be-attracted-not-pursued |
| S43 | How do you attract opportunity into your life?: https://www.success.com/rohn-how-do-you-attract-opportunity-into-your-life |

**Seminar transcripts (spreadgreatideas.org, "How to Have Your Best Year Ever"), all blocked**

| Code | Source |
| --- | --- |
| G01 | Full transcript: https://spreadgreatideas.org/speeches/jim-rohn-how-to-have-your-best-year-ever-seminar-full-transcript/ |
| G02 | Ch. 3, five abilities: https://spreadgreatideas.org/speeches/jim-rohn-best-year-ever-chapter-3-five-abilities-personal-development/ |
| G03 | Ch. 3, setting goals: https://spreadgreatideas.org/speeches/jim-rohn-best-year-ever-chapter-3-setting-goals/ |
| G04 | Ch. 1, attitude: https://spreadgreatideas.org/speeches/jim-rohn-best-year-ever-chapter-1-attitude/ |
| G05 | Ch. 1, lifestyle: https://spreadgreatideas.org/speeches/jim-rohn-best-year-ever-chapter-1-lifestyle/ |
| G06 | Ch. 4, communication: https://spreadgreatideas.org/speeches/jim-rohn-best-year-ever-chapter-4-communication/ |
| G07 | Ch. 4, financial independence: https://spreadgreatideas.org/speeches/jim-rohn-best-year-ever-chapter-4-financial-independence/ |
| G08 | Ch. 2, personal development and money: https://spreadgreatideas.org/speeches/jim-rohn-best-year-ever-chapter-2-personal-development-money/ |
| G09 | Ch. 1, philosophy: https://spreadgreatideas.org/speeches/jim-rohn-best-year-ever-chapter-1-philosophy/ |
| G10 | Ch. 1, intro: https://spreadgreatideas.org/speeches/jim-rohn-best-year-ever-chapter-1-intro/ |
| G11 | Ch. 1, activity: https://spreadgreatideas.org/speeches/jim-rohn-best-year-ever-chapter-1-activity/ |

**Magazines, publisher, reprints**

| Code | Source |
| --- | --- |
| E01 | Entrepreneur, Just Do It (1996 profile): https://www.entrepreneur.com/article/29016 |
| E02 | Entrepreneur, top piece of financial advice (70/10/10/10): https://www.entrepreneur.com/finance/jim-rohns-top-piece-of-financial-advice-you-can-use/452123 |
| E03 | Entrepreneur, you are the secret to your own prosperity: https://www.entrepreneur.com/article/236807 |
| E04 | Entrepreneur, 10 reasons to remain inspired when the wind blows: https://www.entrepreneur.com/article/240600 |
| N01 | Nightingale-Conant, seasons of life, how to survive winter: https://www.nightingale.com/blogs/articles/jim-rohn-on-the-seasons-of-life-and-handling-the-winters |
| N02 | Nightingale-Conant, how to build a personal success library: https://www.nightingale.com/blogs/articles/jim-rohn-how-to-build-a-personal-success-library-579 |
| N03 | Nightingale-Conant, Cultivating an Unshakable Character: https://www.nightingale.com/categories/achievement/cultivating-unshakable-character.html |
| N04 | Nightingale-Conant, Art of Exceptional Living news page: https://www.nightingale.com/news/art-of-exceptional-living-664-2018e10 |
| N05 | Nightingale-Conant, Art of Exceptional Living product: https://www.nightingale.com/products/the-art-of-exceptional-living |
| A01 | Appleseeds, The Seasons of Life reprint: https://appleseeds.org/Seasons-of-Life_Rohn.htm |
| A02 | Appleseeds, Qualities of skillful leadership: https://www.appleseeds.org/rohn-leadership.htm |
| A03 | Appleseeds, time management: https://appleseeds.org/rohn_time-mang.htm |
| A04 | Appleseeds, the set of the sail: https://appleseeds.org/Rohn_set-sail.htm |
| A05 | Appleseeds, time and action: https://appleseeds.org/Rohn_Time-Act.htm |
| M01 | Meaningring, why success can be easy: https://meaningring.com/2015/12/20/why-success-can-be-easy-by-jim-rohn |
| M02 | Meaningring, the ant philosophy: https://meaningring.com/2015/11/05/the-ant-philosophy-by-jim-rohn |
| M03 | Meaningring, keeping a journal: https://meaningring.com/2015/09/18/keeping-a-journal-by-jim-rohn |
| M04 | Meaningring, intensifying your words: https://meaningring.com/2015/10/18/intensifying-your-words-by-jim-rohn |
| M05 | Meaningring, accessing the information you need: https://meaningring.com/2015/09/15/accessing-the-information-you-need-by-jim-rohn |
| M06 | Meaningring, what you do with what you have: https://meaningring.com/2015/10/13/what-you-do-with-what-you-have-by-jim-rohn |
| M07 | Meaningring, asking and receiving: https://meaningring.com/2015/10/24/asking-and-receiving-by-jim-rohn |
| M08 | Meaningring, managing your time: https://meaningring.com/2015/11/08/managing-your-time-by-jim-rohn |

**Book summaries, notes, reviews, other**

| Code | Source |
| --- | --- |
| O01 | Heroic, Five Major Pieces note: https://www.heroic.us/pn/the-five-major-pieces-to-the-life-puzzle-jim-rohn |
| O02 | Heroic, Leading an Inspired Life note (also at heroic.us/optimize/pn/... and account.heroic.us/pn/...): https://www.heroic.us/plus-one/leading-an-inspired-life-by-jim-rohn |
| O03 | Blinkist, Leading an Inspired Life (first idea only): https://www.blinkist.com/books/leading-an-inspired-life-en |
| O04 | Coopoly summary, Leading an Inspired Life: https://coopoly.ca/english/p-543402-summary-of-jim-rohn-s-leading-an-inspired-life |
| O05 | Derek Sivers book notes, Leading an Inspired Life: https://sive.rs/book/InspiredLife |
| O06 | Goodreads, Leading an Inspired Life: https://www.goodreads.com/book/show/1389193.Leading_an_Inspired_Life |
| O07 | Sources of Insight, 5 major pieces: https://sourcesofinsight.com/the-5-major-pieces-to-the-life-puzzle/ |
| O08 | Ghanaian Times, five major pieces column: https://ghanaiantimes.com.gh/the-five-major-pieces-of-the-life-puzzle/ |
| O09 | Penguin Random House, 7 Strategies listing: https://penguinrandomhouse.com/books/156807/7-strategies-for-wealth-and-happiness-by-jim-rohn |
| O10 | Shortform, 7 Strategies summary: https://www.shortform.com/summary/7-strategies-for-wealth-happiness-summary-jim-rohn |
| O11 | ReadingGraphics, 7 Strategies summary (fetch blocked): https://readingraphics.com/book-summary-7-strategies-for-wealth-happiness-jim-rohn/ |
| O12 | Four Minute Books, 7 Strategies summary: https://fourminutebooks.com/7-strategies-for-wealth-and-happiness-summary/ |
| O13 | SoBrief, 7 Strategies summary: https://sobrief.com/books/7-strategies-for-wealth-and-happiness |
| O14 | Goodreads, The Seasons of Life: https://www.goodreads.com/book/show/298739 |
| O15 | Oratory Club, Seasons of Life chapter summary: https://oratoryclub.com/the-seasons-of-life/ |
| O16 | 4books, The Seasons of Life: https://4books.com/en/book/the-seasons-of-life |
| O17 | Property Update, Thinking like a farmer (reprint): https://propertyupdate.com.au/thinking-like-farmer/ |
| O18 | Property Update, profits are better than wages (reprint): https://propertyupdate.com.au/profits-are-better-than-wages/ |
| O19 | Property Update, four emotions (reprint): https://propertyupdate.com.au/four-emotions-can-lead-life-change/ |
| O20 | Medium, Twelve Pillars review: https://medium.com/@waynetaus/book-review-twelve-pillars-5e04a243ef1a |
| O21 | Freedom Sprout, Twelve Pillars: https://freedomsprout.com/book/twelve-pillars/ |
| O22 | Motivational School Leadership blog, Twelve Pillars part 1: http://motivationalschoolleadership.blogspot.com/2013/08/post-21-rohn-and-wideners-twelve.html |
| O23 | Blinkist, My Philosophy for Successful Living: https://www.blinkist.com/books/my-philosophy-for-successful-living-en |
| O24 | Bookey, My Philosophy for Successful Living: https://www.bookey.app/book/my-philosophy-for-successful-living |
| O25 | Chris Weatherburn, My Philosophy for Successful Living: https://chrisweatherburn.com/my-philosophy-for-successful-living-by-jim-rohn/ |
| O26 | abook.ai, My Philosophy for Successful Living: https://www.abook.ai/summary/My-Philosophy-for-Successful-Living-590 |
| O27 | Everand, My Philosophy for Successful Living: https://www.everand.com/book/206618075/My-Philosophy-for-Successful-Living |
| O28 | Robert Finkelstein blog, nine things more important than capital (reprint): https://robertfinkelstein.wordpress.com/2010/06/30/nine-things-more-important-than-capital-by-jim-rohn/ |
| O29 | Honor Society reprint, 5 time tips: https://www.honorsociety.org/articles/rohn-5-tips-using-your-time-wisely |
| O30 | GetMotivation, what constitutes a good life: https://www.getmotivation.com/jimrohn/jim-rohn-the-good-life.html |
| O31 | Three Minute Leadership, six essentials: https://threeminuteleadership.com/2020/04/19/a-good-life-contains-these-six-essentials/ |
| O32 | GetMotivation, evaluating your associations part I: https://www.getmotivation.com/jimrohn/jrassociationspt1.html |
| O33 | Shawn Blanc, the law of diminishing intent: https://shawnblanc.net/2018/01/law-of-diminishing-intent |
| O34 | Full Focus, diminishing intent: https://fullfocus.co/?p=34989 |
| O35 | New Trader U, law of averages (transcript excerpts): https://newtraderu.com/2023/06/26/the-law-of-averages-jim-rohn |
| O36 | Lanre Dahunsi, the day that turns your life around: https://lanredahunsi.com/the-day-that-turns-your-life-around/ |
| O37 | Academia.edu, the keys to success (W): https://www.academia.edu/42897801/Jim_Rohn_The_Keys_to_Success |
| O38 | Philippine Star, the sower and the seed: https://www.philstar.com/business/2024/03/16/2340870/sower-and-seed |
| O39 | The Joy Within, law of sowing and reaping: https://thejoywithin.org/?p=2409 |
| O40 | Motivational Zone blog, sowing and reaping: https://motivationalzone.blogspot.com/2009/10/law-of-sowing-and-reaping.html |
| O41 | NMPro podcast notes, building your network marketing business: https://nmpro.libsyn.com/jim-rohn-building-your-network-marketing-business |
| O42 | Scribd, 2004 Weekend Leadership attendee notes (sign-in): https://www.scribd.com/document/291720919/Jim-Rohn-2004-Weekend-Leadership |
| O43 | Swiss Miss, the challenge of leadership: https://www.swiss-miss.com/2014/02/the-challenge-of-leadership.html |
| O44 | Scribd, goal-setting worksheet (third party): https://www.scribd.com/document/631366960/jim-rohn-worksheet-1 |
| O45 | Audible, Goal Setting workshop (paid audio): https://www.audible.com/pd/Goal-Setting-Audiobook/B002V1CGDA |
| O46 | Ali Abdaal newsletter, goal-list story: https://aliabdaal.com/newsletter/a-story-about-setting-goals/ |
| O47 | Coconote, notes on a 1981 seminar: https://coconote.app/notes/09408665-5657-4939-bea2-f87fe15310ca |
| O48 | Sozai transcript, get what you want: https://sozai.app/transcript/get-what-you-want-life-jim-rohn/ |
| O49 | Fox Business, 4 tips for setting powerful goals: https://www.foxbusiness.com/features/4-tips-for-setting-powerful-goals |
| O50 | Recapio digest, Best Year Ever video: https://recapio.com/digest/jim-rohn-how-to-have-the-best-year-ever-full-4-hr-video-on-personal-development-life-coaching-by-for |
| O51 | Recapio digest, The Challenge to Succeed part 1: https://recapio.com/digest/the-challenge-to-succeed-part-1-jim-rohn-by-journey-into-spirituality |
| O52 | Recapio digest, Start Over seminar: https://recapio.com/digest/start-over-jim-rohn-motivation-by-jim-rohn-seminar |
| O53 | Simon & Schuster, The Challenge to Succeed listing: https://www.simonandschuster.co.uk/books/The-Challenge-to-Succeed/Jim-Rohn/9781640958081 |
| O54 | Gitomer, driving for sales success: https://gitomer.com/?p=3570 |
| O55 | Corporate Coach Group, wise words: https://corporatecoachgroup.com/blog/personal-development-wise-words-from-jim-rohn |
| O56 | Wikipedia, Jim Rohn: https://en.wikipedia.org/wiki/Jim_Rohn |
| O57 | Pocket Casts transcript, philosophy on life: https://pocketcasts.com/podcasts/1d9d6130-d7f1-0139-9b8a-0acc26574db2/4043bfeb-9be7-43cd-91ae-c6f36b882437/transcript |
| O58 | Everand podcast listing, ambition unused declines (W): https://www.everand.com/podcast/418245679/538-Jim-Rohn-Ambition-Unused-Declines-Jim-Rohn-returns-to-talk-about-the-law-of-use-and-show-us-that-whatever-we-don-t-use-we-will-lose-includ |
| O59 | Lichess blog mentioning the law of use (W): https://ja.lichess.org/@/Steven_Rojas/blog/the-game-changing-advice-i-wish-i-received-in-my-youth/UQ8wWHWN |
| O60 | Goodreads, Leading an Inspired Life quotes: https://www.goodreads.com/work/quotes/1379277 |
| O61 | AZ Quotes, casual approach: https://www.azquotes.com/quote/824367 |
| O62 | Unofficial study notes (Google Doc): https://docs.google.com/document/u/1/d/1iKIR0PLCqpkVKHImNhhgGgJaKaZ0tPIfrLuOc4xWLls/pub |
| O63 | Goodreads, Art of Exceptional Living quotes: https://www.goodreads.com/work/quotes/942265 |
| O64 | Personal MBA review, Art of Exceptional Living: https://personalmba.com/review/art-of-exceptional-living/ |
| O65 | Goodreads, Cultivating an Unshakable Character: https://www.goodreads.com/book/show/17605261 |
| O66 | iHeart podcast, the future: https://www.iheart.com/podcast/867-jim-rohn-108853319/episode/jim-rohn-the-future-272565208 |
| O67 | Personal notes on the five abilities: https://sliao7.github.io/home/drafts/2024/08/17/notes_on_personal_development.html |
| O68 | Goals on Track, the ant philosophy: https://blog.goalsontrack.com/2025/03/29/the-ant-philosophy/ |
| O69 | BrainyQuote author page (need and skill): https://www.brainyquote.com/authors/jim_rohn |
| O70 | Michael Drogalis, wish it was easier: https://michaeldrogalis.substack.com/p/wish-it-was-easier |
| O71 | Ghanaian Times, developing a personal philosophy: https://ghanaiantimes.com.gh/developing-personal-philosophy/ |
| O72 | Ghanaian Times, rewards for a disciplined existence: https://ghanaiantimes.com.gh/the-rewards-for-a-disciplined-existence/ |
| O73 | Goodreads quote, failure is seldom a single event: https://www.goodreads.com/quotes/10626288-failure-is-seldom-a-single-cataclysmic-event-failure-is-a |
| O74 | Jeff Sanders, easy to do, easy not to do: https://www.jeffsanders.com/whats-easy-to-do-is-whats-easy-not-to-do |
| O75 | Conspire Creative, asks: https://conspirecreative.substack.com/p/inspiration-for-your-author-asks |
| O76 | Buttondown, how to get whatever you want: https://buttondown.com/ourculture/archive/how-to-get-whatever-you-want-jim-rohn-00011 |
| O77 | Buffer blog, thinking in ratios: https://blog.bufferapp.com/the-habits-of-successful-people-thinking-in-ratios/ |
| O78 | Goodreads, 7 Strategies quotes: https://www.goodreads.com/work/quotes/750775 |

## 2. Principle by principle

"Researchers" counts how many of the three passes found the idea (1 to 3). Every row is summary-level evidence.

| ID | Title in knowledge.md | Sources | Researchers | Notes |
| --- | --- | --- | --- | --- |
| A1 | Fix the chain higher up | J01, O01, O07, O08, G01, G10, O53, O54 | 3 | His five-part life puzzle (philosophy, attitude, activity, results, lifestyle), relabelled in plain words. |
| A2 | Better ideas, better calls | J01, G09, E04, S17 | 1 | Philosophy piece: ideas from own experience, others' experience and study. |
| A3 | Write your own business rulebook | S17, J29, J30, O71 | 1 | Personal philosophy; only tips 1 and 2 of 7 confirmed. |
| A4 | Change on purpose | O09, O12, O13, S17, J29 | 1 | "Learn to change" strategy (title only confirmed) plus philosophy tips 1 and 2. Partial. Rewritten so it no longer follows his "for things to get better, you have to get better" line (OR-23). |
| A5 | Find the weakest area | O09, O10, O11, O12, O13 | 3 | The seven strategies, now loosened: a few example areas in a different order, never listed in full or counted (OR-45, N-06). Strategies 5 and 6 detail only in summaries. |
| B1 | Find the part that's yours | J05, E01, J18 (E), O55, O51 | 1 | Turning-point story at 25 (blame list); story and its "add yourself to the list" punchline left out (OR-41). |
| B2 | Learn from whoever is coping better | A04, E04, S17 | 2 | "Set of the sail" idea; the same-road, same-power-cut picture was his same-wind line moved to a street, so it was replaced (OR-21). |
| B3 | Owning it is power, not blame | J48 (E), J18 (E), J05, O06, J33 (E) | 2 | Blame to responsibility; the push-ups line left out. |
| C1 | Learn the skill that moves the numbers | S03, O51, J11, G08, J34, S33, J35 (E) | 2 | Personal development as the route to income; the "roof" image restated his income-and-development line and the lid law, so it was replaced (OR-22). |
| C2 | Learn the fix for a recurring headache | J05, G08, O70 | 1 | Mentor's advice to seek more skill rather than fewer problems; the complaint-to-skill wording echoed his "more skills" and "wish it were easier" lines and was rewritten (OR-04). |
| C3 | Be the obvious choice | S42, S43, J71 | 1 | Success attracted, not pursued; the pursue-versus-attract contrast removed (OR-05). |
| C4 | Weekly lesson | G02, O67 | 2 | Five abilities (absorb, respond, reflect, act, share); now four plain steps with no count (OR-59). Only absorb and respond definitions confirmed. |
| C5 | What you stop using fades | O58 (W), O59 (W) | 1 | Law of use. Weak: a podcast listing title only, and the phrase is also credited to Charles "Tremendous" Jones. Keep or drop at the build stage. |
| C6 | Look after yourself | S27, O22 | 1 | Three areas of personal development; "body, mind and spirit" read as religious and was dropped (OR-64). Body line left out. |
| D1 | Weekly look back | J36, J38 (E), G02, S17 | 1 | Reflection. The heading echoed his article title "Be a student of your own life" and the line echoed an evaluated-experience saying; both replaced (OR-28). |
| D2 | Borrow other people's lessons | M05, J37, O71, S17, J36 | 2 | Learning from others' positive and negative experiences. |
| D3 | Keep a business notebook | S14, J39, M03, N02, S10, S17 | 3 | Journals; "don't trust your memory" line left out. |
| D4 | Read a little every day | S35, N02, J40, S17 | 2 | Personal library; reading lines and his book list left out. |
| D5 | One subject, one month | O13, O23, J35 (E) | 2 | Seek knowledge (30 minutes a day); self-education line left out, and the echo of it removed (OR-60). |
| E1 | Write down what drives you | O47, O48, S09, J42, O78, J06 (E) | 3 | "Reasons first" idea; the "reasons before methods" wording echoed his line and a well-known why-and-how saying, so it was replaced (OR-03). |
| E2 | Write the big wish list | S25, J43, O44, S09, O12, O02 | 3 | Five questions (do, be, see, have, go). The list is no longer recited in the Idea or the example line (OR-46, N-06). |
| E3 | Give every wish a time frame | S25, O44, J43, O12 | 2 | Time frames now "this year, the next few years, later on" instead of his 1, 3, 5 and 10 years (OR-46); balance check kept. |
| E4 | Keep the top few and write why | O44, S25, S09 | 2 | Partly confirmed: the top-four step appears only in a third-party worksheet; his article says brainstorm 3 to 6 per category. Now "the top three" per time frame, and his figure of sixteen goals is gone (OR-46). |
| E5 | Tell someone who will hold you to it | O44, O45, S25 | 1 | Accountability partner from the worksheet. |
| E6 | Write goals down and keep the old lists | O46, G03, S10, O12 | 1 | Goal-list breakfast story (bank balance guess) left out. The unsupported "most people drift to an average result" claim removed (OR-65). |
| E7 | Count what the attempt gave you | J26, O49, S09, S25, O20, J41 | 3 | One of his best-known ideas; the "person you build on the way" heading still followed his what-it-makes-of-you line, so it was replaced (OR-02). |
| E8 | Goals beyond money | J31 (E), O10, S36 | 1 | Balance. |
| E9 | A purpose bigger than you | O02 | 1 | W. Single summary source (O02), though his "service to many" teaching would support it. |
| F1 | A 90-day plan that fits you | S10, S26 | 1 | Only steps 3 and 6 of the six-step article confirmed. The "design" plus "someone else's plan" shape echoed his life-plan line and article title, so it was replaced (OR-29). |
| F2 | Break the dream down to today | S13, E01, S10 | 1 |  |
| F3 | Four habits of good planning | S26 | 1 | Four steps seen only in secondary versions. |
| G1 | Move while the idea is warm | S12, O33, A05, O02, O34 | 3 | His "law of diminishing intent"; the label, the "when the idea is hot" wording and the weakening-pull sentence left out (OR-24). |
| G2 | Count the actions that bring in money | J01, O08, O01, G11, J46 | 2 | Activity piece. |
| G3 | Judge the day by what it produced | G11, J46, S11 | 1 | Busy versus productive; the "movement and achievement" line and its echo left out (OR-25). |
| G4 | Read your results on a schedule | J01, O01 | 1 | Results piece. |
| H1 | Daily minimums | M01, J22, J23 (E), S18, J44, O02, O05, S37, O74 | 3 | The success and failure formula; his paired lines, the "easy to do" wording and their echoes left out (OR-06). |
| H2 | Clear the put-off jobs | S18, E01, O73, O52 | 2 | Neglect; the infection image and the "single cataclysmic event" echo removed (OR-07). |
| H3 | Start with the smallest habit you can keep | S13, O03, O02, O04, O05 | 3 | Self-discipline first; self-worth. |
| H4 | Habits are linked | S37, S13, O72, J44, O05 | 2 | "Every discipline affects every other" wording and its echo left out (OR-26). |
| H5 | One habit at a time, and restart without drama | J23 (E), J45, S13 | 1 |  |
| H6 | Pay the small cost now | J44, S37, S18 | 1 | Added in the verification round (C-02): the small daily price of effort against the heavier later cost of the missed chance (his "two pains"), in fresh words, with no weight image and no "pain" pairing. |
| I1 | Turn fed up into a decision | J06 (E), J07, J08 (E), S20, O36, E01, J47, O19 | 3 | Disgust, decision, desire, resolve, now without the count or the sequence of named feelings (OR-47). Some versions list three emotions. |
| I2 | Let a small sting push a big change | S02, J09, E01, O27 | 1 | The cookie story pattern only; the story's details (a small expense he could not cover, the cover story) removed (OR-44). One researcher could not confirm the story; two summaries describe it. |
| J1 | Old mistakes are fees already paid | G04, J01, O01, S22 | 2 | Attitude toward the past; "school, not a club" and its echo left out (OR-27). |
| J2 | Picture the future clearly | G04, J01, O07, O66 | 2 | Attitude toward the future. |
| J3 | Follow your own plan | G04, J30 | 1 | Attitude toward others; "someone else's plan" line and its echo left out (OR-17). |
| J4 | Count the small wins | S11; his definition of success as steady progress toward one's own goals (quote collections, J59) | 1 | Re-cited (N-05): its real support is his definition of success; the sentence that followed that definition was rewritten (OR-16). |
| J5 | See yourself as able | G04, G01 | 1 | Added in the verification round (C-01): the fourth attitude in his attitude chapter (how you see yourself); his "if they can, I can" self-talk not used. |
| K1 | Split money as it lands | O12, O10, O13, E02, M06 | 3 | "Give every dollar a job" (a budgeting slogan) removed from heading and example (OR-56). Giving is optional in the plan. |
| K2 | A simple split of income | E02, J14, S06, J50, G07, O12 | 3 | 70/10/10/10 after tax in his teaching. K-97 adaptation: his "passive capital" (lending money to others, investing) dropped; capital read as putting money back into your own business; savings read as a cash reserve. Now shown only as one example, 80/10/10 (live on, back into the business, cash reserve), with a giving part only if the person asks about giving (OR-62). "Stock (goods to sell)" on first use (N-04). Summaries disagree on what "70/30" refers to. |
| K3 | Move the set-aside the day money lands | O25, S06 | 1 | Partly confirmed: save first is on his site, but the "pay yourself first" phrase is Clason's. The heading, the "whatever is left" lines (Buffett's and his) and "shares" removed (OR-18, N-04). |
| K4 | Start the habit with small sums | G07, J54 (E), J55 | 1 | Child-and-pennies tax story left out. The "faithful in little" echo removed (OR-51). |
| K5 | Short of money is usually a plan problem | M06, J52 (E), J53 | 1 | Student story (more income, same plan) left out. |
| K6 | Keep debt low | O24, S29, S30, J14 | 2 | Debt first, borrower serves the lender (S29). One payoff method only, the costliest debt first (N-03); no lending-product advice. |
| K7 | Wealth grows slowly | S30, J56 | 2 |  |
| K8 | Let profit build the business | J14, J56, E02 | 1 | Income, capital, enterprise, profit chain, kept to the owner's own business (K-97). |
| K9 | Cash is rarely the real barrier | S23, O28 | 1 | Nine things more important than capital; the nine-item list was a near-copy and is replaced with plain examples (OR-43). Only time, determination and courage were confirmed; one repost lists "desperation" where the draft said "urgency". |
| L1 | Make what you deliver worth more | J17 (E), E03, G08, J25, S34, O23 | 3 | Value to the marketplace; the "paid for the result, not your hours" heading and lines restated his value-to-the-hour line and were replaced (OR-08). |
| L2 | Value has two sides | J17 (E), O23, G08 | 2 |  |
| L3 | Keep money worries away from the counter | O69, J25, J17 (E) | 1 | Quote collections only. "Bring your skill, not your need" line and its echo left out (OR-09). |
| L4 | Offers that sell while you work | J15, J51 (E), O23, S06, O57 | 3 | "Profits are better than wages" line and its hours-have-a-ceiling echo left out (OR-10). |
| L5 | Start on the side | J15, O57, O18, J51 (E) | 2 | His first part-time target story (beating job pay within a year, in direct selling) left out; no income promised. |
| M1 | Know your ratio | J11, O35, O41, O77 | 3 | Law of averages; network-marketing framing left out. |
| M2 | Work back from the target | J11, O35 | 2 |  |
| M3 | Not everyone is ready, and that's not about you | O38, O39, J10, O41, O14 | 3 | His reading of the parable of the sower. The parable's three reasons in order and his "some will, some won't" refrain left out (scripture rule and attribution, OR-42); reasons kept in plain words (timing, money, a busy week). |
| M4 | Feel the loss briefly, then get back to it | O39, O38 | 2 | "Discipline your disappointment" idea. |
| M5 | Ask clearly | O75, M07, O76 | 1 | Ocean-and-teaspoon image and the asking-is-the-beginning echo left out (OR-19). |
| M6 | Selling is every owner's job | O21, O20, S15 | 2 | Influence pillar; the heading no longer echoes a famous "everyone lives by selling" line (OR-57). |
| M7 | Believe in it before you offer it | S15, S16, J58 | 1 |  |
| N1 | Have something worth saying | S15, J58, G06 | 3 |  |
| N2 | Put honest feeling behind the words | S16, S15, M04 | 2 | "20 percent what you know, 80 percent how you feel" line left out. |
| N3 | Short, with the main point said twice | S15, J58 | 1 | Brevity and repetition. |
| N4 | Grow your words | S15, J58 | 1 | Vocabulary. |
| N5 | Practise on everyday talks | S15, G06 | 1 | The heading no longer restates his practise-at-every-opportunity line (OR-55). |
| N6 | Show, explain, connect | O23, O26 | 1 | W, not found in any of his texts or talks; summary sites only (O23 Blinkist, O26 abook.ai, an automated summary service). Kept as general good practice, not his: his three labels (train, teach, inspire) removed (N-01, OR-58). |
| O1 | High standards, respectful manner | J12, J13, A02, O42, S05, O43 | 3 | His seven paired leadership qualities. The list, its rhythm and the remaining paired lines are left out (OR-11). |
| O2 | Correct the work, respect the person | J12, S05, A02 | 1 |  |
| O3 | Be the standard you want | S05, S32, J60 | 2 | "Become a person of quality to attract quality" echo removed (OR-32). |
| O4 | Give every worker a next level | J61, J63, J64, S32 | 1 | Quote-page ideas (start where people are; help the poor performer do well) now in fresh words (OR-12). |
| O5 | Put your coaching where the effort is | J62 (E), J61 | 1 | "Life responds to deserve, not need" wording left out. |
| O6 | Check the track record before you hire | S05, J59, J60 | 1 |  |
| O7 | Practise leading while the team is small | O37 (W), S31 | 1 | Weak support. |
| P1 | Plan tomorrow tonight | S11, A03, J21, M08, J65 | 3 | "Finish the day on paper" and "run the day" lines and their echoes left out (OR-30). |
| P2 | Best hours for the money tasks | S11, A03, J21 | 2 | "Majors and minors" wording left out. |
| P3 | Hours go stale like bread | O50, G01, S23, S11, O13 | 2 | The "more money but not more time" line left out; a fresh bread image used; the time-as-cash echo removed (OR-31). |
| P4 | Phone down at the counter | S11, O29 | 1 | "Wherever you are, be there" and "gift of your attention" lines and their echoes left out (OR-13). |
| P5 | Pause before you say yes | S11, O13 | 1 |  |
| P6 | Track a push on one sheet | J21, M08 | 1 | Graph-paper activity plan. |
| Q1 | Map your business year | J04, S19, O17, J24 | 2 | Seasons framework rewritten for the Caribbean calendar; no spring, summer, autumn or winter labels in the app text. |
| Q2 | When a window opens, move | J24, J04, A01, O14, N01 | 3 | Spring; "plant in the spring or beg in the fall" left out. |
| Q3 | Guard what is growing | J04, A01, O15 | 2 | Summer; the "all good will be attacked" echo removed (OR-33). |
| Q4 | Own the harvest | J04, A01, N01, J33 (E) | 3 | Autumn. The reap-without-complaint, without-apology echo removed (OR-52). Finding N-02 (rewrite as "a good one needs no apology") was not applied, because it would bring that same line back. |
| Q5 | Fund the next start from this harvest | J04, J33 (E), O16 | 1 | "Goods to sell" instead of bare "stock" (N-04). |
| Q6 | Slow seasons are for repairs | J04, A01, N01, S19, O15 | 3 | Winter; "you can't change the seasons" line left out. "They pass" softened to "often pass" (OR-54). |
| Q7 | Prepare in the good months | S24, J02, J03 (E), M02, O68 | 3 | Ant philosophy part 2; the ant image and "think winter all summer" left out. |
| Q8 | Different parts, different seasons | J32 (E) | 1 | W. Estate piece only (J32, E). |
| R1 | Find another way round | S24, J02, J03 (E), M02, O68 | 3 | Ant part 1; his "over, under, around" wording left out. |
| R2 | Stay hopeful in the lean stretch | S24, J02, J03 (E) | 3 | Ant part 3. "Lean stretches end" softened (OR-54). |
| R3 | Give it everything when the season is good | S24, J02, J03 (E) | 3 | Ant part 4; the "all you can" echo removed (OR-53). |
| R4 | Give effort time to show | J10, O39, O40, J57 | 2 | Sowing and reaping; the scripture echo ("often multiplied") and the promise removed (OR-34); the seed-digging image swapped for a cooking-pot image. |
| S1 | Lesson, then restart | S41, J66 (E), O52, J45 | 1 | The "what happens to us all; what counts is the response" echo removed (OR-15). |
| S2 | A setback can be where it starts | O15, O14 | 1 | Last chapter of the seasons book. |
| T1 | Build character on purpose | S04, J20, O65, N03, S38 | 3 | Twelve-pillar character programme; only "courage" confirmed as a pillar title. The ability-gets-you-there, character-keeps-you-there echo removed (OR-35). |
| T2 | Keep your word, and own mistakes fast | S04, S38, J67 (E), J20 | 2 |  |
| T3 | Small promises build your name | J68, J67 (E), S38 | 1 | Fingerprint line about character left out; the built-in-private and no-one-watching echoes removed (OR-36). |
| U1 | Half-hearted work costs money | O60, O61, O62, O67 | 1 | Casual approach; "casualness leads to casualties" left out. Quote collections, and notes on his five abilities (O67). |
| U2 | Score your basics | O63, N05, O64 | 1 | "Ordinary things extraordinarily well" wording and its echo left out (OR-14). |
| V1 | Notice whose habits rub off on you | S07, S08, O32, J49 | 3 | Three questions; only "who am I around" confirmed word for word. The "people you spend the most time with" phrase (his average-of-five line) and the question set removed (OR-01). |
| V2 | Spend time with people a step ahead | S07, S08, O32, J16 (E), O13, J49 | 3 | Disassociation, limited, expanded association; the three moves in order and the major-time line removed (OR-39); "average of five" and "easy crowd" lines left out. |
| V3 | Choose what you take in | J59, O32 | 1 | W. Added in the verification round (C-03): his guard-what-you-let-into-your-mind teaching (credited by him to his mentor), in fresh words; the "door of your mind" line left out. Support from the verifier's search summaries only. |
| W1 | Find someone a few steps ahead | J05, O56, N04, S01 | 2 | Mentor (Earl Shoaff) never named in the app. |
| W2 | Welcome the hard truth | S01, J05 | 2 | "The problem is inside, not outside" from the turning-point story; its punchline removed (OR-40). |
| W3 | Learn from distant teachers | J70, N02 | 1 |  |
| X1 | Give a small part now | E02, J01, S21, G07, J50 | 3 | Giving tenth of the split; church named only if the person brings faith up. The example no longer promises that big money will come (OR-48). |
| X2 | Give what you know, too | S39, G07 | 1 | Abundance; the produce-more-than-you-need definition removed (OR-61); know-how sharing kept. |
| X3 | Notice what is going right | S39, S40 | 1 | The thankful-while-you-pursue echo removed from the Idea. |
| X4 | Start a big plan from what works | J69 (E), S40 | 1 | "Happy with what you have while you pursue what you want" line and its echo left out (OR-37). |
| Y1 | Book time for life too | G05, J31 (E), O13, S28, O09, J01 | 3 | Lifestyle piece; "happiness is not postponed" line and its echo left out, and the heading no longer matches the estate article (OR-38). |
| Y2 | A good life has more than work | O30, O31, G05 | 1 | Six essentials (lists vary); culture point fitted to Caribbean users; spirituality rendered as "time for what matters to you". |
| Z1 | Your children copy how you run your days | J19 | 1 |  |
| Z2 | Let children learn to earn | J27, J28, J19 | 1 | His "profits before wages" contrast left out; safety and age noted. |
| Z3 | Leave the business written down | O21, S14 | 1 | Legacy pillar; photos, library, journals as things to pass on. |

## 3. What was changed for Meet Conroy

- **No investment or trading tips (K-97).** In the money split, his savings share that "lends money to others who pay
  you" and any talk of investing were dropped. "Capital" is read only as putting money back into the owner's own
  business, and "savings" as a cash reserve. K2, K7 and K8 say never to suggest what to buy.
- **No religion unless raised.** The parable of the sower (scripture) became plain reasons people don't buy, no longer
  in the parable's order. The nine-things list was replaced by plain examples. "Spirituality" became "time for what
  matters to you", and "body, mind and spirit" became "look after yourself". Scripture echoes (sowing and reaping,
  faithful in little, ask and receive) were removed. Church giving appears only if the person brings faith up.
- **Caribbean fit.** The four-season framework was rewritten around the local business year (Christmas, Easter,
  carnival, back-to-school, visitor season, hurricane season). The ant image became hurricane-season readiness and
  water finding its way around a stone.
- **No stories told as true.** Conroy is not a person, so his life stories are never told, and the app never presents
  a story as Conroy's own.
- **House rules.** All 122 "Conroy might say" lines (119 first, 3 added in the verification round) were run through the server's real output check
  (`checkReply` in `apps/server/lib/ai/guard.ts`) and all pass: no offer phrases, no option lists, no "free" in any
  language, no emoji, no "AI", no coach phrases, no internal names, no self-reference. The file uses no "free" and no
  "AI" anywhere, matching the `/\bfree\b/i` and `/\bAI\b/` checks in `apps/server/tests/ai/prompt-seeds.test.ts`.
  The only check hit in the whole file is rule 10 quoting "Want me to" as a thing never to say, as SERVER_RULES does.
  Re-run after the verification round's rewrites on 24 December 2026: the same result (two lines that said "pick one"
  were reworded first, because the guard reads "pick one" as offering a choice).
- **Where the ideas come from, if asked (rule 1, findings H-01 and OR-49).** The first draft told Conroy to call them
  "Conroy's own principles, drawn from years of business wisdom". That claimed authorship and a past. Rule 1 now says
  they are well-known, widely shared principles of business and personal growth, put in plain words, names no source,
  and claims none as Conroy's own invention.
- **No persona (finding N-08).** Rule 6 no longer compares Conroy to "a wise older friend from the islands"; it
  describes the tone only.
- **One step per example (finding N-07).** The X3, Y2, E8, W1, K1 and A3 examples were trimmed to one step. "Never
  recite a whole list from a principle" was added to "How to use it" (finding N-06).
- **Money words (finding N-04).** "Shares" became "portions" or "parts", and bare "stock" in the money principles
  became "stock (goods to sell)" or "goods to sell", so nothing reads as equities.
- **Topic finder (finding C-04).** Every one of the 122 principles is now reachable from at least one row.
- **Header name.** The lead asked for a "SOURCE-FREE ADVICE KNOWLEDGE" header. It is "SOURCE-NEUTRAL ADVICE KNOWLEDGE"
  instead, because "free" would fail the prompt-seeds free-word check if the file becomes a prompt seed.
- **Added safety line (rule 12).** If the person sounds unsafe or in deep distress, business advice is set aside. No
  such rule existed in the server prompts; the lead may keep, move or drop it.

## 4. Kept out of knowledge.md on purpose

**Names and labels that point to him:** his name; his mentor Earl Shoaff; his company and seminars; his book and
programme titles (The Five Major Pieces to the Life Puzzle, 7 Strategies for Wealth and Happiness, The Seasons of Life,
Leading an Inspired Life, My Philosophy for Successful Living, Twelve Pillars, The Art of Exceptional Living, The
Challenge to Succeed, Take Charge of Your Life, Cultivating an Unshakable Character, How to Have Your Best Year Ever,
The Treasury of Quotes); his coined labels (law of diminishing intent, the ant philosophy, the five major pieces, the
seasons of life, the four emotions, the five abilities, active and passive capital).

**Stories:** broke at 25 and the blame list; the mentor's questions; the cookie seller at the door; the breakfast goal
list and bank-balance guess; his first part-time target; the child paying tax on sweets; the student who wanted more
income. Only the lesson pattern of each is used.

**Famous lines (described, not quoted), none reused even reworded:** working harder on yourself than on your job;
the average of the people you spend most time with; discipline weighing ounces and regret tons, and the pain of
discipline or regret; failure as errors of judgement repeated daily, and success as simple disciplines practised
daily; failure not being a single cataclysmic event; easy to do being easy not to do; wishing it were easier versus
wishing you were better; profits better than wages and the living-versus-fortune line; formal education versus
self-education; designing your own life plan or falling into someone else's; running the day or the day running you;
majors and minors; finishing the day on paper; time more valuable than money; happiness not postponed; being happy with
what you have while pursuing what you want; what a goal makes of you, and the value of who you become; success
attracted by the person you become; the same wind and the set of the sail; changing yourself because you can't change
the seasons; planting in spring or begging in the fall; thinking winter all summer; the past as a school, not a club;
reasons first, answers second; 20 percent knowledge, 80 percent feeling; motivation starts, habit keeps you going;
your body as the only place you have to live; casualness leading to casualties; wherever you are, be there; the gift
of your attention; don't join an easy crowd; strong but not rude and the other paired leadership lines; income seldom
exceeding personal development; bring your skill, not your need; paid for the value you bring to the hour; the
push-ups line; don't trust your memory; life responds to deserve, not need; asking with a teaspoon at the ocean; some
will, some won't; stand guard at the door of your mind; character not being like fingerprints; doing ordinary things
extraordinarily well; one customer worth more than a sum of advertising.

**Removed in the verification round (close paraphrases and echoes, findings OR-01 to OR-65):** the people you spend
the most time with; what a goal makes of you; reasons before methods; more skills, not fewer problems; chasing versus
attracting customers; small tasks piling up for or against you, and easy to skip; neglect as an uncleaned cut and the
crisis that is not one event; paid for the result, not the hours; need showing at the counter; hours with a ceiling;
firm but not harsh; meeting people where they are; be fully where you are and full attention; doing the basics
unusually well; setbacks come to all, the response counts; success as steady progress; other people's priorities
filling your days; save first, spend what is left, and pay your future first; getting starts with asking; sales
trace to belief, not the market; the same road and the same power cut; the owner's skill as the roof; better results
need you to change; the weakening pull of an idea; a full day not a productive one; habits feeding one another;
mistakes to learn from, not to punish; experience teaching only when examined; a designed plan, not someone else's;
a day eaten by others' emergencies; guarding time like cash; being a person of quality; everything good being
tested; planting returning multiplied; character keeping success; private self becoming public; gratitude and
ambition as partners; earning and living well as two skills, and not waiting until you have made it; the three
association moves; the problem being inside you; the blame list's punchline; the sower's three reasons; the nine
things worth more than capital; the cookie story's details; the seven areas in order; the goal workshop's prompts,
year marks and sixteen goals; the four feelings with their count; the harvest without complaint or apology; all you
can; practise at every chance; give every dollar a job; everyone sells; train, teach, inspire; the five moves of
learning; learning after school ends; producing more than you need; the 10 percent giving slice as the default.

**Left out as unsupported or unsafe:** "sort, not convert" (credited to another author); the story of the twelve and
the one who betrayed (no source found); the archive.org text of 7 Strategies (looks like an unauthorised upload, not
opened, not used); his savings-into-investments advice (K-97).

## 5. What could not be reached (for the owner)

1. **No page could be opened.** WebFetch could not resolve www.jimrohn.com, spreadgreatideas.org or readingraphics.com
   because they are outside this session's network allowlist, so the researchers stopped fetching. Everything rests on
   search-engine summaries; no principle was checked against his own words. To read the pages, these hosts would need
   allowing: www.jimrohn.com, jimrohn.com, spreadgreatideas.org, www.success.com, appleseeds.org, meaningring.com,
   www.nightingale.com, heroic.us, sive.rs, www.entrepreneur.com, propertyupdate.com.au, www.getmotivation.com.
2. **The richest free primary source, the "How to Have Your Best Year Ever" seminar transcript** (spreadgreatideas.org,
   chapter by chapter, including the full money talk and its stories), was blocked. Without it, the goal-setting
   "two keys", the five abilities beyond the first two, and the exact four-part attitude list could not be checked.
3. **Paid books were not read** (summaries, listings and reviews only): The Five Major Pieces to the Life Puzzle,
   7 Strategies for Wealth and Happiness, The Seasons of Life, Leading an Inspired Life, My Philosophy for Successful
   Living, Twelve Pillars, The Treasury of Quotes, Cultivating an Unshakable Character, The Art of Exceptional Living,
   The Challenge to Succeed.
4. **Paid audio and video programmes were not reached**, and no free official transcript was found: The Art of
   Exceptional Living, The Challenge to Succeed, Take Charge of Your Life, Cultivating an Unshakable Character,
   Building Your Network Marketing Business, Leading an Inspired Life (audio), How to Have Your Best Year Ever (DVD
   set), the Goal Setting workshop, the 2004 Weekend Leadership event, and YouTube or Dailymotion uploads.
5. **Lists only partly seen:** the twelve character pillars (only "courage" confirmed); 7 Strategies (detail for
   strategies 5 and 6 only in summaries); Leading an Inspired Life key ideas 2 to 6 (paywall); 7 tips for a personal
   philosophy (2 of 7 confirmed); 6 steps to plan your success (steps 3 and 6); 4 ways to change a bad habit (steps 1
   and 2); 3 keys to becoming wealthy, 5 money principles and 3 money habits (fragments); 7 traits of a great leader
   (traits not shown in summaries); 5 tips for using time (tip 1 missing); the six essentials of a good life (sixth item
   varies); the three questions on associations (one confirmed word for word).
6. **Little on selling method.** Nothing reliable was found on his closing steps, objection handling or sales talks;
   only the ratio idea, the sower lesson, asking well, everyone sells, and preparing your mind. An unofficial selling
   text on Scribd was not used.
7. **Stories not fully confirmed:** the cookie story (two summaries describe it, one researcher could not confirm it);
   the twelve-and-the-traitor story (not found); the sower talk's exact wording (no primary source).
8. **Members-only or paywalled material:** the jimrohn.com membership (audio, video, courses), individual weekly letter
   issues, paywalled parts of SUCCESS articles, Blinkist, Shortform and SuperSummary full summaries, Scribd documents.
9. **Authorship caution:** many 2025 and 2026 jimrohn.com articles are labelled as written by his estate's team based on
   his teachings. They were used only as secondary support and are marked (E) above.
10. **Weak support:** the "law of use" (C5) rests on a podcast listing ("Ambition Unused Declines", a real episode by
    him on the law of use) and the phrase is also credited to Charles "Tremendous" Jones; O7 rests on thin sources;
    N6 was not found in any of his texts or talks and is kept only as general good practice; Q8 rests on one estate
    piece; E9 on one summary; V3 on the verifier's search summaries.
11. **24 December 2026, second check: the same block.** The verification round tried again to open his pages:
    www.jimrohn.com, www.success.com and appleseeds.org returned ENOTFOUND (not on the network allowlist). Its 82
    principle checks rest on search summaries and official-site snippets only. To check against his own text, allow at
    least www.jimrohn.com, jimrohn.com, www.success.com, appleseeds.org and spreadgreatideas.org, then re-check N6, C5,
    Q8, E9, O7, K9, E4 and the four-attitudes transcript.
