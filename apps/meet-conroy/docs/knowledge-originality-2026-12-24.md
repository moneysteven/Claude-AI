# Advice knowledge: the originality list (24 December 2026)

Internal. This file is in `docs/`, which `tools/build_preview.py` never publishes, and it is never read by the app, put
in a prompt or sent to a device. It names the speaker whose speeches and books the advice knowledge was researched from,
only so the checks can prove that nothing shipped names him or repeats his best-known lines. Provenance (what each
principle came from, and what could not be reached) is in `docs/knowledge-provenance-2026-12-24.md`.

The owner, 24 December 2026: "I want Conroy to adopt the knowledge of Jim rohn so that it could use his advice whenever
persons ask for one. Get as much data from his speeches but don't mention that's what you do in the app." Then: "But
you understand that this is not just any advice. This is just personal development advice that I want, right?" and "Use
other IQ knowledge for other information". The knowledge was rewritten for personal development only the same day
(`docs/knowledge-provenance-2026-12-24.md`); the four lines R96, R97, R98 and O17 were added to the list below for that
rewrite, and the names list gained the spellings and titles from the provenance file's "Names the app never says".

What uses this file: `tools/qa-advice.js` (run it with `node tools/qa-advice.js`, or `node tools/qa.js --r2=advice`).
It walks the same files `tools/build_preview.py` publishes (css/, js/, vendor/ and assets/, without .md and .map files),
plus index.html, sw.js and manifest.webmanifest, and checks that:

- (a) no file names anyone or anything in "Names and titles that never ship" below (any letter case, whole words);
- (b) no file holds a line from "Famous lines" below: the whole line, any clause of 4 words or more, or any run of 5
  words in a row (letter case, punctuation and curly quotes ignored). At 4 words in a row the shipped files give 41
  hits, all everyday phrases ("you get paid for", "what you know and"); at 5 there are none, so 5 is the check.

The same knowledge text is checked against this list when it is written (`content/advice-knowledge.md`, copied into
`js/wisdom.js` by `tools/build_wisdom.js`), at 4 and 5 words in a row, with 0 hits on 24 December 2026.

## Names and titles that never ship

One per line; `tools/qa-advice.js` reads the lines that start with "- " in this section.

- Jim Rohn
- Rohn
- Jim Ron
- Jim Rhon
- Rhon
- E. James Rohn
- Emanuel James Rohn
- Earl Shoaff
- Shoaff
- Jim Rohn International
- The Five Major Pieces to the Life Puzzle
- Five Major Pieces
- 7 Strategies for Wealth and Happiness
- Seven Strategies for Wealth and Happiness
- The Seasons of Life
- Seasons of Life
- Leading an Inspired Life
- My Philosophy for Successful Living
- Twelve Pillars
- The Art of Exceptional Living
- The Challenge to Succeed
- Take Charge of Your Life
- Cultivating an Unshakable Character
- How to Have Your Best Year Ever
- The Treasury of Quotes
- Building Your Network Marketing Business
- One-Year Success Plan
- Weekend Leadership
- law of diminishing intent
- ant philosophy
- four emotions
- five abilities
- active and passive capital
- Shoaf
- jimrohn
- Nightingale Conant
- Nightingale-Conant
- Vitamins for the Mind
- The Day That Turns Your Life Around
- Cultivating an Unshakeable Character
- diminishing intent

## Famous lines

Short quotations kept only to test that the app does NOT copy or closely paraphrase them. Evidence marks: S = wording
seen in web-search result summaries on 24 December 2026 (no page opened; fetching stopped when the quote sites failed);
K = widely attributed in quote collections, from general knowledge, not checked that day. Wording varies between
collections, so the check also looks at clauses and runs of words, not only the whole line. `tools/qa-advice.js` reads
every table row whose first cell is an ID such as R01 or O01.

### A. Jim Rohn's best-known lines (90)

| ID | Line (short form) | Ev |
| --- | --- | --- |
| R01 | Work harder on yourself than you do on your job. | S |
| R02 | Work hard on your job and you make a living; work hard on yourself and you can make a fortune. | S |
| R03 | You are the average of the five people you spend the most time with. | S |
| R04 | We must all suffer one of two things: the pain of discipline or the pain of regret. | S |
| R05 | Discipline weighs ounces while regret weighs tons. | S |
| R06 | Failure is not a single, cataclysmic event; you don't fail overnight. | S |
| R07 | Failure is a few errors in judgment, repeated every day. | S |
| R08 | Success is nothing more than a few simple disciplines, practised every day. | S |
| R09 | Don't wish it were easier, wish you were better. | S |
| R10 | Don't wish for fewer problems, wish for more skills; don't wish for less challenge, wish for more wisdom. | S |
| R11 | Profits are better than wages; wages make you a living, profits can make you a fortune. | K |
| R12 | Formal education will make you a living; self-education will make you a fortune. | S |
| R13 | If you don't design your own life plan, you'll fall into someone else's plan, and they don't have much planned for you. | S |
| R14 | Either you run the day or the day runs you. | S |
| R15 | Discipline is the bridge between goals and accomplishment. | S |
| R16 | Motivation is what gets you started; habit is what keeps you going. | S |
| R17 | Happiness is not something you postpone for the future; it is something you design for the present. | S |
| R18 | Learn to be thankful for what you already have, while you pursue all that you want. | S |
| R19 | The major value in life is not what you get, it's what you become. | S |
| R20 | Set a goal for what it will make of you to achieve it; that is worth more than what you get. | S |
| R21 | The ultimate reason for setting goals is to entice you to become the person it takes to achieve them. | S |
| R22 | Success is not to be pursued; it is to be attracted by the person you become. | K |
| R23 | Money is usually attracted, not pursued. | S |
| R24 | The same wind blows on us all; it's the set of the sail, not the wind, that decides where you arrive. | K |
| R25 | You cannot change the seasons (or the wind, or circumstances), but you can change yourself. | S |
| R26 | You must get good at one of two things: planting in the spring or begging in the fall. | S |
| R27 | Ants think winter all summer and summer all winter; ants never quit; an ant gathers all it possibly can. | K |
| R28 | Let the past be a school, not a club (to beat yourself with). | K |
| R29 | Reasons come first, answers second. | S |
| R30 | Effective communication is 20 percent what you know and 80 percent how you feel about what you know. | S |
| R31 | Take good care of your body; it's the only place you have to live. | S |
| R32 | Casualness leads to casualties. | S |
| R33 | Wherever you are, be there (be all there). | K |
| R34 | Give whatever you are doing and whoever you are with the gift of your attention. | S |
| R35 | Don't join an easy crowd; you won't grow; go where the expectations are high. | K |
| R36 | Strong but not rude; kind but not weak; bold but not bully; thoughtful but not lazy; humble but not timid; proud but not arrogant; humour without folly. | S |
| R37 | Your income seldom exceeds your personal development. | K |
| R38 | Don't bring your need to the marketplace, bring your skill. | S |
| R39 | You don't get paid for the hour; you get paid for the value you bring to the hour. | S |
| R40 | You can't hire someone else to do your push-ups for you. | S |
| R41 | Don't trust your memory; write it down. | K |
| R42 | Life responds to deserve, not to need. | S |
| R43 | Don't go to the ocean with a teaspoon; at least take a bucket. | S |
| R44 | Some will, some won't, so what, someone's waiting. | K |
| R45 | Stand guard at the door of your mind. | K |
| R46 | Character isn't something you were born with and can't change, like your fingerprints; you must take responsibility for forming it. | S |
| R47 | Success is doing ordinary things extraordinarily well. | K |
| R48 | One customer, well taken care of, could be more valuable than $10,000 worth of advertising. | K |
| R49 | Days are expensive; when you spend a day, you have one less day to spend. | S |
| R50 | Time is more valuable than money; you can get more money, but you cannot get more time. | S |
| R51 | If you really want to do something, you'll find a way; if you don't, you'll find an excuse. | S |
| R52 | Don't let your learning lead to knowledge; let your learning lead to action. | S |
| R53 | What is easy to do is also easy not to do. | K |
| R54 | Whatever good things we build end up building us. | S |
| R55 | Successful people have libraries; the rest have big screen TVs. | S |
| R56 | Start with pennies / learn to turn pennies into fortunes. | S |
| R57 | Don't start your day until it is finished (on paper). | K |
| R58 | Learn to separate the majors and the minors; don't major in minor things. | K |
| R59 | For things to change, you have to change; for things to get better, you have to get better. | K |
| R60 | If you will change, everything will change for you. | K |
| R61 | Unless you change how you are, you will always have what you've got. | K |
| R62 | We change for one of two reasons: inspiration or desperation. | K |
| R63 | If you are not willing to risk the unusual, you will have to settle for the ordinary. | K |
| R64 | Let others lead small lives, but not you. | K |
| R65 | The few who do are the envy of the many who only watch. | K |
| R66 | Your income is directly related to your philosophy, not the economy. | K |
| R67 | It's not what happens that decides your future; what happens happens to us all; it's what you do about it that counts. | K |
| R68 | Giving is better than receiving because giving starts the receiving process. | K |
| R69 | Go to work on your goals and your goals will go to work on you. | K |
| R70 | Success is steady progress toward one's personal goals. | S |
| R71 | Learning is the beginning of wealth, of health, of spirituality. | K |
| R72 | Without a sense of urgency, desire loses its value. | K |
| R73 | Ideas can be life-changing; sometimes all you need is one more good idea. | K |
| R74 | The greatest gift you can give somebody is your own personal development. | K |
| R75 | Don't mistake movement for achievement; it's easy to get faked out by being busy. | K |
| R76 | Most people plan their vacation with better care than they plan their lives. | K |
| R77 | Discipline is the foundation upon which all success is built. | K |
| R78 | Every discipline affects every other discipline; the least lack of discipline erodes self-esteem. | K |
| R79 | The walls we build to keep sadness out also keep out the joy. | S |
| R80 | Words do two things: they provide food for the mind and create light for understanding. | K |
| R81 | Take advantage of every opportunity to practise your communication skills. | K |
| R82 | A good objective of leadership is to help those doing poorly to do well, and those doing well to do even better. | S |
| R83 | Start where people are before you try to take them where you want them to go. | S |
| R84 | Asking is the beginning of receiving. | K |
| R85 | Results are the best measure of progress: not conversation, explanation or justification. | K |
| R86 | You must either modify your dreams or magnify your skills. | K |
| R87 | If you don't like how things are, change it; you're not a tree. | K |
| R88 | Spend major time with major influences, minor time with minor influences. | K |
| R89 | Who am I around? What are they doing to me, having me read, say, think, become? Is that okay? | K |
| R90 | All good will be attacked; every garden will be invaded. | K |
| R91 | Reap without complaint if you did poorly, without apology if you did well. | K |
| R92 | The longer you wait to act on something you should do now, the less likely you'll ever do it (diminishing intent). | K |
| R93 | Neglect is like an infection; left alone it spreads through all your disciplines. | K |
| R94 | Poor people spend and save what's left; rich people save and spend what's left. | K |
| R95 | Become a person of quality to attract quality people. | K |
| R96 | You cannot change your destination overnight, but you can change your direction overnight. | K |
| R97 | You cannot be too busy to reflect. | K |
| R98 | A child says I need $10 ... how could I earn $10? | K |

### B. Other people's famous lines that knowledge.md echoes (rule 2 bans all famous sayings)

| ID | Line | Usually credited to |
| --- | --- | --- |
| O01 | Do not save what is left after spending; spend what is left after saving. | Warren Buffett |
| O02 | Pay yourself first. | George Clason / David Bach |
| O03 | Give every dollar a job. | YNAB (budgeting app slogan) |
| O04 | Ability may get you to the top, but it takes character to keep you there. | John Wooden (also Zig Ziglar) |
| O05 | Character is what you do when no one is watching. | attributed to John Wooden and others |
| O06 | Experience isn't the best teacher; evaluated experience is. | John Maxwell |
| O07 | Leadership ability is the lid on a person's (organisation's) effectiveness. | John Maxwell (Law of the Lid) |
| O08 | Everyone lives by selling something. | Robert Louis Stevenson |
| O09 | Wherever you are, be all there. | Jim Elliot |
| O10 | Life is 10 percent what happens to you and 90 percent how you react to it. | Charles Swindoll |
| O11 | Whoever is faithful in very little is faithful also in much. | Luke 16:10 (scripture) |
| O12 | Ask, and it shall be given you. | Matthew 7:7 (scripture) |
| O13 | Whatever a man sows, that he will also reap (thirty, sixty, a hundredfold). | Galatians 6:7, Mark 4:8 (scripture) |
| O14 | The sower: seed eaten by birds, on rocky ground, among thorns, on good soil. | Mark 4 / Matthew 13 (scripture) |
| O15 | He who has a why to live can bear almost any how. | Nietzsche |
| O16 | Never mistake activity for achievement. | John Wooden |
| O17 | Children learn more from observation than from instruction. | old saying |
