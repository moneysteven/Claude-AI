// #welcome · first run, "Add a business" and "Open another account" · no shell chrome. Owned by the Welcome builder.
// Contract: docs/VIEW-CONTRACT.md. CSS: css/views/welcome.css (.v-welcome). Spec: docs/CHANGES-2026-12-12.md §R3.2 (round 3:
// country beside language, no limits on describing, the CRM-only path, five actions) on top of docs/CHANGES-2026-12-03.md
// §1 (+ 0.3 languages, 0.4 ground, 0.5 colour circle, 0.9 Face ID, 0.10 "I'm here for you", 0.11 the app PIN).
//
// The story ("Skip" lands on the sample salon; it shows until Conroy reads the business back, never next to the PIN):
//   1 · hello   HI, I'M / CONROY. + the lede + "Make it yours": Language · Country (js/country.js, side by side, same look)
//               · Background (the colour circle, live on the app)
//   2 · where   "Where are you right now?": I have a business · I have a business idea (path "start"; the owner, 27 December
//               2026: was "I want to start a business") · I don't know what I want yet
//               · I only want the CRM ("Run your team, customers and accounts in one place.")
//       tell    the questions for that choice. The describing box has NO length limit: a large box that grows as they
//               type, "Say as much as you like. There's no limit…". Nothing under it counts, measures or fills up while
//               they type: no line and no word count (the owner, docs/CHANGES-2026-12-17.md: a line under the box made
//               people feel there was a limit). Name fields keep generous limits. Everything they write is saved
//               (draft + profile.about) and sent to Conroy.
//       read    Conroy reads it (js/ai.js; a personal local read when AI is not here) and answers in a card: what I
//               understood (have / start) · three business matches (I don't know yet: Start this one / keep all three)
//   3 · plan    HERE'S WHAT / I'LL DO. Exactly five actions Conroy commits to, each "do → result", digital first with
//               little money up front (js/advice.js RULES + countryContext in the AI prompt; five local actions for every
//               kind of business), then "Anything else you'd like me to do?" (no limit) + "Add to my plan".
//               → profile.plan = { actions: [{ id, do, result, status }] ×5, extras: [{ id, text, status }], madeAt }
//       here    I'M HERE / FOR YOU. Three promises, the Face ID / fingerprint row (js/unlock.js), "Continue"
//       heard   HOW DID YOU / HEAR ABOUT US? (the owner, 26 December 2026; docs/CHANGES-2026-12-26.md). One choice from her
//               list (HEARD in js/heard.js: her 11 options in her order, "ChatGPT / chat assistant" for the word rule, and
//               "Steven's live stream" after Reddit; the codes are the real app's), a radio group; "Other" opens one
//               optional box inside the group, right after its row (80 characters, counted as the server counts them).
//               Continue once a choice is made; a quiet "Skip" in the top bar goes on without one. The honest line
//               under the list says the answer goes to the Meet Conroy team, and a quiet "Demo: …" line under it says the
//               preview sends nothing (a line in the panel, not a toast, which would sit over the PIN pad). The FIRST
//               RUN only, right before the step where the person becomes a member (the PIN here; the password on the
//               CRM path), or right before the business is added when that step doesn't show. Never on
//               the Skip path, never in "Add a business" / "Open another account", and once per device: once the
//               business is added (the stand-in for "the sign-up succeeded"), the answer or the skip is kept on the
//               device (ui.store 'heard') and a later first run goes straight on; leaving before that (Back, then Skip
//               to the sample) leaves the device unasked. Going Back and forth in the same run keeps it in the story
//               (draft.heard). → profile.heard = { source, other, at } | { skipped, at }
//       pin     ONE MORE THING: / YOUR APP PIN. (js/pin.js + the js/lock.js pad). Not on the Skip path, not in "Add a
//               business" / "Open another account", not when a PIN is already on, never on the CRM path.
//               → business.add() (becomes active) → #home
//   CRM only (2 → 3): company · your name + email · departments (suggested chips, rename, "Name a department") · people
//               per department (a stepper, with the live monthly total) · YOUR PLAN. (Part C, decided 23 December 2026:
//               US$35 a month for the business until the cloud computer opens, then US$39; US$14 for each extra person;
//               US$20 for each 10 client companies, with a client-company stepper; all from js/crm.js, never typed here)
//       heard    HOW DID YOU / HEAR ABOUT US? (as above: first run, once per device), right before the password
//       password CREATE YOUR / PASSWORD. (docs/CHANGES-2026-12-13.md "Password for CRM accounts": the CRM is mostly used
//               on a computer, so it's protected with a password typed on a keyboard, not the PIN). One box with Show /
//               Hide and the live checklist (js/lock.js passwordBox, js/password.js rules), the owner's email as the
//               sign-in name. Whenever the account the CRM goes into has no password yet: the first run, "Add a business"
//               and "Open another account" too. Never on the Skip path. Only its hash is kept, never in the draft.
//               → business.add({ kind: 'crm', … }) + crm.create(…) + password.store(…) → #crm
// #welcome?add=1         (Account, the business switcher): where → … → plan, titled "Add a business", then back. No
//                        "How did you hear about us?" here or in "Open another account": they already have an account.
// #welcome?account=new   (Account, the CRM menu): "Open another account": the new account's email first, then the paths;
//                        at the end accounts.add({ email, name, kind }) and the new business belongs to that account.
//                        An email that already has an account on this device: Welcome switches to that account and
//                        its own lock shows (its password, or the device PIN) BEFORE the next step; only once it is
//                        open does the flow go on, and then it adds to that account like "Add a business". A person
//                        who can't open it stays on the email step ("Use another account" on the lock goes back).
//                        Welcome never sets or replaces the password of an account that exists and was not opened
//                        with its own lock (docs/CHANGES-2026-12-13.md "Several accounts on one device").
// The one orchestrated moment: each panel's words rise through line masks while the living mark changes state
// (idle → listening → thinking → a gold glint when Conroy has read you). Nothing waits in front of a tap.
import { langInfo, openLanguageSheet, t } from '../i18n.js';
import { colorWheel } from '../color-wheel.js';
import { themeTilesHTML, wireThemeTiles } from '../theme-tiles.js';
import { getGround, setGround } from '../ground.js';
import { ask } from '../ai.js';
import { VOICE } from '../house-style.js';
import * as brain from '../brain.js';
import { support as unlockSupport, enable as unlockEnable, disable as unlockDisable, isEnabled as unlockIsOn, deviceLabel, friendlyLabel, labelText } from '../unlock.js';
import * as pin from '../pin.js';
import * as password from '../password.js';
import { pinPad, pinChooser, pinEmailField, passwordBox, showLock, needsLockNow } from '../lock.js';
import { getCountry, countryName, countryInfo, openCountrySheet, money } from '../country.js';
import { RULES, countryContext, productPhrase } from '../advice.js';
import * as crm from '../crm.js';
import * as accounts from '../accounts.js';
import { createThinking, withThinking, idleWait, STEPS } from '../thinking.js';
import * as AQ from '../ask.js';
import { hasChosenCountry } from '../country.js';
import { HEARD, HEARD_IDS, HEARD_KEY, HEARD_OTHER_MAX, heardLabel, heardRecord, heardClip } from '../heard.js';

export const meta = { title: 'Welcome', chrome: 'none', remountOnBusiness: false, remountOnLang: false };

/* remember the screen before Welcome, so "Add a business" can go back to it */
let lastHash = null;
if (typeof document !== 'undefined') document.addEventListener('mc:view', e => { if (e.detail?.id !== 'welcome') lastHash = location.hash; });

/* ------------------------------------------------------------------ inline icons (stroke, 24 grid) */
const svg = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ROCKET = svg('<path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1Z"/><path d="m12 15-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2Z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>');
const COMPASS = svg('<circle cx="12" cy="12" r="9.5"/><path d="m15.8 8.2-2.1 5.5-5.5 2.1 2.1-5.5 5.5-2.1Z"/>');
const ORG = svg('<rect x="9" y="2.5" width="6" height="5" rx="1.2"/><rect x="2.5" y="16.5" width="6" height="5" rx="1.2"/><rect x="15.5" y="16.5" width="6" height="5" rx="1.2"/><path d="M12 7.5V12M5.5 16.5V12h13v4.5"/>');

/* ------------------------------------------------------------------ the local read: industries, five actions, ideas
   Conroy's quick read when AI is not here. Keyword groups find the industry in what the person wrote; ideas for
   "I don't know yet" are picked from the hobbies they named, and quote their own words back to them.
   actions: the five things Conroy commits to for that kind of business ([what I'll do, the result it gets you]):
   each puts the product in front of buyers, brings customers or makes a sale; digital first, little money up front
   (CHANGES-2026-12-12 §R3.2, §R3.3). English sources: shown and saved through t(). */
const KINDS = [
  { id: 'beauty', industry: 'Beauty and hair', rx: /\b(hair|salon|braid\w*|silk press\w*|nails?|lash\w*|brows?|barber\w*|beauty|wigs?|locs?|make-?up|spa|facials?|skin ?care|pedicures?|manicures?|relaxers?|weaves?|cornrows?|lashes)\b/gi,
    actions: [
      ['Write your price list for your top three services and design it as a post', 'Clients know what to book and what it costs'],
      ['Set up booking with a deposit for each service on your Storefront', 'Clients book and pay ahead, day or night'],
      ['Plan a week of before-and-after posts and schedule them with Auto Post', 'People see your work every day'],
      ['Write an offer for your quietest day and the WhatsApp message that sends it to past clients', 'Your slow days fill up'],
      ['Draft a reminder, a thank-you and a rebook message for every client', 'Clients come back and bring friends'],
    ],
    ideas: [{ name: 'Home hair studio', why: 'Hair gets booked every week, and happy clients come back.', firstStep: 'Do one style for a friend and post the photo with a price.' },
      { name: 'Mobile nails and lashes', why: 'Clients pay more when you come to them.', firstStep: 'Price three services and share them on your WhatsApp status.' }] },
  { id: 'food', industry: 'Food and drink', rx: /\b(cook\w*|bak(e|es|ing|er|ery)|cakes?|pastr\w*|patt(y|ies)|food|chef|kitchen|jerk|curry|juices?|smoothies?|cater\w*|lunch\w*|dinners?|meals?|restaurant|cookshop|drinks?|coffee|sauces?|seasoning|snacks?|ice cream|bread|buns?|cookies|desserts?|recipes?)\b/gi,
    actions: [
      ['Price your best seller so it pays you, and turn it into a menu post', 'Buyers see exactly what to order'],
      ['Write a pre-order post for your next batch with a clear order cut-off', 'You get paid before you buy ingredients'],
      ['Set up WhatsApp order messages that take the order, the time and the payment', 'Orders come in without the back-and-forth'],
      ['Plan a week of food photos and posts, scheduled with Auto Post', 'People crave it before lunch every day'],
      ['Make a QR code that opens your menu and your order chat', 'People walking by can order in seconds'],
    ],
    ideas: [{ when: /\b(?:bak|cake|pastr|bread|bun|cookie|dessert)/i, name: 'Cakes and pastries to order', why: 'Birthdays, church days and holidays need cakes all year.', firstStep: 'Bake one batch, price it, and take three orders from people you know.' },
      { name: 'Home kitchen orders', why: 'Good home food has buyers in every community.', firstStep: 'Cook one dish, price it and post it on your WhatsApp status.' },
      { name: 'Lunch-box delivery', why: 'Work and school lunch is a need every single day.', firstStep: 'Ask five workers nearby what they pay for lunch.' }] },
  { id: 'fashion', industry: 'Fashion and sewing', rx: /\b(sew\w*|tailor\w*|dress(es|maker|making)?|fashion|stitch\w*|fabric|crochet\w*|knit\w*|embroider\w*)\b/gi,
    actions: [
      ['Write a post for your best piece with the price and how to order', 'Your next custom orders come in'],
      ['Set up made-to-order pieces with a deposit on your Storefront', 'You get paid before you buy fabric'],
      ['Plan a week of try-on and close-up posts, scheduled with Auto Post', 'People see your work and want their own'],
      ['Write the measurements message and order form you send every buyer', 'Orders are clear and quick to take'],
      ['Draft a message to ten people you know, showing your work and how to order', 'Orders from people who already trust you'],
    ],
    ideas: [{ name: 'Custom tailoring', why: 'Made-to-fit clothes earn more than shop clothes.', firstStep: 'Make one piece, photograph it, and take two orders with deposits.' },
      { name: 'Outfits for events', why: 'Weddings, graduations and parties need outfits every season.', firstStep: 'Sketch three outfits and share them with prices.' }] },
  { id: 'crafts', industry: 'Crafts and home goods', rx: /\b(crafts?|crafting|candles?|soaps?|jewel\w*|beads?|handmade|pottery|gifts?|decor|baskets?|resin|art ?work)\b/gi,
    actions: [
      ['Price your three best pieces so they pay you, and write a post for each', 'Buyers see clear prices and order'],
      ['Set up your Storefront with photos, prices and pre-orders', 'People can buy any time, even while you sleep'],
      ['Plan a week of making-of and close-up posts, scheduled with Auto Post', 'People fall for the craft and buy'],
      ['Write a gift-season message for your WhatsApp contacts', 'Gift buyers think of you first'],
      ['Make a QR code and a business card for markets and pop-ups', 'Market visitors find you and buy later'],
    ],
    ideas: [{ when: /\b(?:candle|soap)/i, name: 'Candles and soaps', why: 'Small batches cost little, and happy buyers come back.', firstStep: 'Make one small batch and give three to friends for honest feedback.' },
      { name: 'Handmade gifts shop', why: 'Handmade pieces sell well for birthdays and holidays.', firstStep: 'Make five pieces, price them, and post them together.' }] },
  { id: 'trades', industry: 'Trades and repairs', rx: /\b(plumb\w*|electric\w*|carpent\w*|mason\w*|construct\w*|build\w*|repair\w*|fix\w*|weld\w*|til(e|es|ing)|roof\w*|handyman|appliances?|furniture|woodwork\w*|a\/?c units?)\b/gi,
    actions: [
      ['Write your list of jobs with a starting price for each and post it', 'People know what you do and what it costs'],
      ['Make a quote template you can send from your phone the same day', 'You win jobs before others call back'],
      ['Plan before-and-after posts from your next three jobs', 'Your work sells itself'],
      ['Write the message that asks every happy customer for a referral', 'New jobs from people they trust'],
      ['Make a business card with a QR code that opens your WhatsApp', 'Anyone can reach you straight from the card'],
    ],
    ideas: [{ name: 'Handyman services', why: 'Every home needs small fixes, and good help is hard to find.', firstStep: 'Offer three neighbours a small fix this week and set your price.' },
      { when: /\b(?:furniture|wood)/i, name: 'Furniture repair and upcycling', why: 'Old pieces become new sales with a little work.', firstStep: 'Fix up one piece and post the before and after.' }] },
  { id: 'auto', industry: 'Cars and transport', rx: /\b(cars?|vehicles?|auto|mechanic\w*|detail(ing)?|car wash|driv(e|es|ing|er)|taxi|deliver\w*|transport\w*|trucks?|motor ?bikes?|tyres?|tires?|engines?)\b/gi,
    actions: [
      ['Price your first three services and turn them into one clear post', 'Drivers know what you do and what it costs'],
      ['Set up WhatsApp booking messages with your times and prices', 'Bookings come straight to your phone'],
      ['Plan a week of before-and-after posts, scheduled with Auto Post', 'People see the shine and book'],
      ['Write a monthly package for regular clients and the message that offers it', 'Steady income every month'],
      ['Make a QR code sign for your car or stall that opens your booking chat', 'People can book you on the spot'],
    ],
    ideas: [{ when: /\b(?:driv|deliver|taxi|transport)/i, name: 'Errand and delivery runs', why: 'People and small shops pay to get things moved on time.', firstStep: 'Offer three shops a delivery run this week.' },
      { name: 'Mobile car wash', why: 'It starts small, and people pay for the time it saves them.', firstStep: 'Wash three cars for neighbours this Saturday and set your price.' },
      { name: 'Car detailing', why: 'A full detail earns more per job and brings repeat clients.', firstStep: 'Price a full detail against two local shops.' }] },
  { id: 'creative', industry: 'Creative and media', rx: /\b(photo\w*|camera|videos?|film\w*|edit(ing)?|design\w*|graphics?|draw\w*|art|paint(ing)?|music|dj|sing\w*|instruments?|content|social media|instagram|tiktok|youtube|writ(e|ing)|poetry|logos?)\b/gi,
    actions: [
      ['Put your three best pieces of work (photos, mixes or designs) on your Storefront as a simple portfolio', 'Clients see your work in one link'],
      ['Write two clear packages with prices and what clients get', 'Clients know exactly what to buy'],
      ['Draft the message to five local businesses that could use your work', 'Real replies from businesses that need you'],
      ['Plan a week of work-in-progress posts, scheduled with Auto Post', 'People see your skill every day'],
      ['Make an invoice template so every job gets paid on time', 'You get paid for every job'],
    ],
    ideas: [{ when: /\b(?:photo|camera|video|film)/i, name: 'Event photos and video', why: 'Weddings, parties and shops need good pictures all year.', firstStep: 'Shoot one event for a friend and post the best ten photos.' },
      { when: /\b(?:music|dj|sing|instrument)/i, name: 'Event DJ and music lessons', why: 'Music gets booked for every party, and lessons bring steady pay.', firstStep: 'Make a one-hour mix or lesson plan and share it.' },
      { when: /\b(?:design|graphic|draw|art|paint|logo)/i, name: 'Design for small businesses', why: 'Every shop needs flyers, logos and posts.', firstStep: 'Make one flyer for a shop you like and show it to them.' },
      { name: 'Social media help for local shops', why: 'Many small shops need posts but have no time to make them.', firstStep: 'Offer one shop a week of posts and ask what it is worth to them.' }] },
  { id: 'teach', industry: 'Teaching and care', rx: /\b(teach\w*|tutor\w*|homework|explain\w*|kids|children|child|school|lessons?|classes|mentor\w*|elderly|babysit\w*|nanny|nurs(e|ing)|caregiv\w*|math|maths|reading)\b/gi,
    actions: [
      ['Write your offer: the subject or service, your hours and a weekly price', 'Families know exactly what they get'],
      ['Draft the message to five families you know, with a trial session', 'Bookings from people who already trust you'],
      ['Set up booking and monthly payment on your Storefront', 'Families book and pay ahead'],
      ['Plan a week of tips and posts that show how you help', 'Parents see you know your stuff'],
      ['Write a weekly progress message for every family', 'Families stay, and tell other parents'],
    ],
    ideas: [{ when: /\b(?:teach|tutor|homework|explain|school|lesson|class|math|reading)/i, name: 'After-school tutoring', why: 'Parents pay for help that lifts their child’s grades.', firstStep: 'Run one trial lesson for a friend’s child this week.' },
      { name: 'Child and elder care', why: 'Families need care they can trust, every week.', firstStep: 'Tell five families nearby the hours you can offer.' }] },
  { id: 'fitness', industry: 'Health and fitness', rx: /\b(gym|fitness|work ?outs?|exercis\w*|train(er|ing)|yoga|running|sports?|football|danc\w*|health\w*|massag\w*|nutrition|wellness)\b/gi,
    actions: [
      ['Plan your next class or session with a price per session and per month', 'People know what they get and what it costs'],
      ['Write the invite for your next session and send it to ten people', 'Real people at your next class'],
      ['Set up booking and monthly payments on your Storefront', 'Clients pay ahead and keep showing up'],
      ['Plan a week of short workout and tip posts, scheduled with Auto Post', 'People trust you before they join'],
      ['Write a check-in message for every client after each session', 'Clients stay longer and bring friends'],
    ],
    ideas: [{ when: /\b(?:danc)/i, name: 'Dance classes', why: 'People pay to learn, and groups bring friends along.', firstStep: 'Run one class in a yard or hall and see who comes back.' },
      { name: 'Personal training', why: 'People pay for someone who keeps them on track.', firstStep: 'Train two friends for a week and ask what they would pay.' },
      { name: 'Group fitness classes', why: 'One session is paid by many people at once.', firstStep: 'Run one class in a park and count who comes back.' }] },
  { id: 'farming', industry: 'Farming and growing', rx: /\b(farm\w*|garden\w*|plants?|crops?|growing|livestock|rearing|rais(e|ing) (chickens|goats|pigs|animals)|herbs?|vegetables?|fruit trees?|yard|lawns?)\b/gi,
    actions: [
      ['Write a post with what’s fresh this week and the price of each', 'Buyers know what to order'],
      ['Set up pre-orders before harvest on WhatsApp and your Storefront', 'You know what’s sold before you pick'],
      ['Draft a message to five shops or cookshops that could buy every week', 'Steady buyers for every harvest'],
      ['Plan a week of farm photos and posts, scheduled with Auto Post', 'People see where their food comes from'],
      ['Make a QR code sign for your stall that opens your order chat', 'People who pass by can order again later'],
    ],
    ideas: [{ when: /\b(?:yard|garden|lawn)/i, name: 'Garden and yard care', why: 'Busy families pay to keep their yards neat.', firstStep: 'Offer to clean one yard this weekend and set your price.' },
      { name: 'Fresh produce boxes', why: 'Fresh, local food sells to neighbours every week.', firstStep: 'Put together one box and sell it to a neighbour.' }] },
  { id: 'tourism', industry: 'Tourism and hospitality', rx: /\b(tours?|tourists?|travel\w*|guid(e|ing)|airbnb|guests?|hotels?|villas?|beach\w*|hik(e|ing)|rivers?|culture|history|host(ing)?)\b/gi,
    actions: [
      ['Write your tour or stay as one clear offer with a price per person', 'Visitors know exactly what they’re booking'],
      ['Set up booking with a deposit on your Storefront', 'Guests book and pay ahead'],
      ['Plan a week of photo and video posts from your best spots', 'Travellers find you before they arrive'],
      ['Write a message for hotels, hosts and drivers who can send you guests', 'More guests sent your way'],
      ['Draft a thank-you and a review request for after every trip', 'Real reviews that bring the next guests'],
    ],
    ideas: [{ name: 'Local tour guiding', why: 'Visitors pay well to see the island with someone who knows it.', firstStep: 'Plan one half-day tour and run it for friends.' },
      { name: 'Help for short-stay hosts', why: 'Hosts need cleaning, check-ins and local tips.', firstStep: 'Offer your help to two hosts nearby.' }] },
  { id: 'tech', industry: 'Tech and phones', rx: /\b(computers?|laptops?|phones?|tech\w*|cod(e|ing)|apps?|websites?|software|gaming|games|networks?|gadgets?)\b/gi,
    actions: [
      ['Write your list of fixes or builds with a price for each and post it', 'People know you can help and what it costs'],
      ['Make a quote template you can send the same day', 'You win jobs fast'],
      ['Set up WhatsApp booking messages with your turnaround times', 'Jobs come straight to your phone'],
      ['Plan a week of before-and-after and tip posts, scheduled with Auto Post', 'People trust you with their devices'],
      ['Make an invoice template so every job gets paid on time', 'You get paid for every job'],
    ],
    ideas: [{ when: /\b(?:cod|website|app|software)/i, name: 'Websites for small businesses', why: 'Many local shops still have no website.', firstStep: 'Build one simple page for a shop you like.' },
      { name: 'Phone and laptop repair', why: 'Everybody needs a fix they can trust, fast.', firstStep: 'Fix two devices for friends and set your prices from that.' }] },
  { id: 'events', industry: 'Events and parties', rx: /\b(events?|part(y|ies)|weddings?|decorat\w*|balloons?|planning|organi[sz]\w*)\b/gi,
    actions: [
      ['Write a price list for three event packages and post it', 'Clients know what to book'],
      ['Set up deposits on your Storefront to lock in dates', 'Dates are paid for, not just promised'],
      ['Plan a week of setup photos and posts, scheduled with Auto Post', 'People picture their event with you'],
      ['Write the reply you send every enquiry, with your packages and next steps', 'More enquiries turn into bookings'],
      ['Draft a follow-up message for every enquiry that went quiet', 'Bookings you would have lost'],
    ],
    ideas: [{ name: 'Party decor and setup', why: 'Every birthday and wedding needs someone to make it look good.', firstStep: 'Decorate one party for a friend and post the photos.' },
      { name: 'Event planning', why: 'Busy families pay someone to handle the details.', firstStep: 'Write a simple checklist and price for one small event.' }] },
  { id: 'cleaning', industry: 'Cleaning and home care', rx: /\b(clean\w*|tidy\w*|laundry|ironing|housekeep\w*)\b/gi,
    actions: [
      ['Write your services with a price per visit and post them', 'People know what you do and what it costs'],
      ['Write a weekly and a monthly plan and the message that offers them', 'One-off jobs become regular clients'],
      ['Set up WhatsApp booking messages with your open times', 'Bookings come straight to your phone'],
      ['Plan before-and-after posts from your next three jobs', 'Your work sells itself'],
      ['Draft the message that asks every happy client for a referral', 'New clients from people they trust'],
    ],
    ideas: [{ name: 'Home and office cleaning', why: 'People pay for clean spaces every week.', firstStep: 'Clean one home this week and set your price from the hours.' },
      { name: 'Short-stay turnover cleaning', why: 'Hosts need fast, careful cleans between guests.', firstStep: 'Offer your service to two hosts nearby.' }] },
  { id: 'pets', industry: 'Pets and animals', rx: /\b(dogs?|cats?|pets?|animals?|groom\w*|puppies|puppy)\b/gi,
    actions: [
      ['Write your services with prices and post them with a photo', 'Pet owners know what to book'],
      ['Set up WhatsApp booking and reminder messages', 'Bookings and repeat visits without the chasing'],
      ['Plan a week of happy-pet and before-and-after posts, scheduled with Auto Post', 'Pet owners fall in love and book'],
      ['Write a regular-visit plan and the message that offers it', 'First clients become regulars'],
      ['Draft a message to ten pet owners you know, with how to book', 'Bookings from people who already trust you'],
    ],
    ideas: [{ name: 'Dog walking and pet sitting', why: 'Owners pay for care they trust while they are away.', firstStep: 'Offer to care for one pet this week.' },
      { name: 'Pet grooming', why: 'Groomed pets come back every few weeks.', firstStep: 'Groom one dog for a friend and post the before and after.' }] },
  { id: 'retail', industry: 'Shop and retail', rx: /\b(sell\w*|shops?|stores?|boutiques?|retail|resell\w*|clothes|clothing|shoes|bags|accessor\w*|wholesale|grocer\w*|market\w*|vendors?|thrift\w*|products?)\b/gi,
    actions: [
      ['Pick five products and write a post for each with the price', 'Buyers see exactly what you sell'],
      ['Set up your Storefront with photos, prices and WhatsApp ordering', 'People can buy from you any time'],
      ['Write a pre-order post before you buy more stock', 'You buy only what’s already sold'],
      ['Plan a week of new-stock posts, scheduled with Auto Post', 'Buyers check your page every day'],
      ['Draft a message that turns first-time buyers into regulars', 'People come back and buy again'],
    ],
    ideas: [{ when: /\b(?:thrift|clothes|clothing|shoes|bags)/i, name: 'Pre-loved fashion', why: 'Good pieces sell fast when the photos are clean.', firstStep: 'Collect ten good pieces and post the best three.' },
      { name: 'Online reselling shop', why: 'You can start small and grow with what sells.', firstStep: 'Find three items people ask for and check what they cost wholesale.' }] },
];
const GENERIC = {
  actions: [
    ['Write one clear offer: who it’s for, what they get, the price and how to buy', 'People know exactly how to buy from you'],
    ['Set up your Storefront page and WhatsApp ordering', 'People can buy from you any time'],
    ['Draft the message to ten people you know, with your offer', 'Buyers from people who already trust you'],
    ['Plan a week of posts, scheduled with Auto Post', 'People see you every day'],
    ['Write the follow-up message for everyone who asks but doesn’t buy', 'Sales you would have missed'],
  ],
  ideas: [
    { name: 'Online reselling shop', why: 'You can start small and grow with what sells.', firstStep: 'Ask ten people what they wish was easier to buy nearby.', industry: 'Shop and retail' },
    { name: 'Errand and delivery runs', why: 'People and small shops pay to save time.', firstStep: 'Offer three neighbours an errand run this week.', industry: 'Services' },
    { name: 'Social media help for local shops', why: 'Many small shops need posts but have no time to make them.', firstStep: 'Offer one shop a week of posts and ask what it is worth to them.', industry: 'Creative and media' },
  ],
};
/** "Not sure yet, keep all three": five actions that find out which idea people will pay for, before spending. */
const EXPLORE_ALL = [
  ['Write a post about your three ideas and ask people which one they would buy', 'You learn what people want before you spend'],
  ['Make a simple offer and a price for each idea', 'Each idea is ready to test'],
  ['Draft the message to ten people you know, asking which one they would pay for', 'Real answers from real buyers this week'],
  ['Set up a pre-order on your Storefront for the idea people like most', 'You get paid before you buy anything'],
  ['Plan your first week of posts for the winner, scheduled with Auto Post', 'People see your new business from day one'],
];
const INDUSTRY_CHIPS = ['Beauty and hair', 'Food and drink', 'Shop and retail', 'Trades and repairs', 'Creative and media', 'Health and fitness', 'Services'];
const TIME = [
  [/\bweekends?\b|\bsaturdays?\b|\bsundays?\b/i, 'your weekends', 'It fits your weekends.'],
  [/\bevenings?\b|\bafter work\b|\bnights?\b/i, 'your evenings', 'It can start in your evenings.'],
  [/\bfew hours\b|\bpart[- ]time\b|\bspare time\b|\bon the side\b|\bside hustle\b/i, 'a few hours a week', 'It can start with a few hours a week.'],
  [/\bfull[- ]time\b|\ball day\b|\bevery day\b/i, 'full-time hours', 'It can grow into full-time work.'],
];
const BUDGET = /\b(small budget|little money|no money|not much money|low budget|tight budget|broke)\b/i;

/* text helpers */
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
/** Everything they wrote, tidied but whole: paragraphs kept, never shortened (what we save and send to Conroy). */
const full = s => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const words = s => (clean(s).match(/[\p{L}\p{N}'’-]+/gu) || []).length;
const ucfirst = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const lcfirst = s => (s && !/^[A-Z]{2}/.test(s) && !/^I\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const sentence = s => { s = clean(s).replace(/[\s.!,;:]+$/, ''); return s ? ucfirst(s) + '.' : ''; };
const firstSentence = s => clean(String(s ?? '').split(/(?<=[.!?])\s+|\n+/).find(x => clean(x)) || '');
/** The opening of a long answer, for a one-line read-back: all of it when short, else its first sentence (or ~24 words). */
function opening(s) {
  const all = clean(s);
  if (words(all) <= 30) return all;
  const first = firstSentence(all);
  if (words(first) <= 30) return first;
  return first.split(' ').slice(0, 24).join(' ').replace(/[,;:]+$/, '') + '…';
}
/** A short line for screens that show what the business does (the card, promos): the whole answer stays in `about`. */
function shortLine(s) {
  const all = clean(s);
  if (all.length <= 160) return all;
  const first = firstSentence(all).replace(/[.!?]+$/, '');
  if (first.length <= 160) return first;
  return first.slice(0, 150).replace(/\s+\S*$/, '').replace(/[,;:]+$/, '') + '…';
}
/** "I bake cakes from my kitchen" → "You bake cakes from your kitchen" (Conroy reads it back to them) */
function secondPerson(s) {
  const patois = /\b(?:mi|wi)\s+(?:waan|a|did|nuh|cyaan|mek|sell|cook|bake|ave|av)\b|\b(?:likkle|dem|fi|nuff)\b/i.test(s);
  let out = clean(s).replace(/\b(I am|I'm|I’m|we are|we're|we’re)\b/gi, 'you are').replace(/\b(I|we)\b/g, 'you').replace(/^(i|we)\b/i, 'you')
    .replace(/\b(my|our)\b/gi, 'your').replace(/\b(me|us)\b/gi, 'you').replace(/\bmyself\b/gi, 'yourself');
  // Jamaican Patois read back in Patois: "mi waan" → "yuh waan", "mi likkle shop" → "yuh likkle shop" (never "you waan")
  if (patois) out = out.replace(/\b(?:mi|wi)\b/gi, m => (m[0] === 'M' || m[0] === 'W' ? 'Yuh' : 'yuh')).replace(/\byou\b/g, 'yuh').replace(/\bYou\b/g, 'Yuh');
  return out;
}
/* Explicit skills outweigh loose words: "I fix phones" is a skill (tech), while "sell" or "kids" on their own say little.
   SKILLS: a phrase → the kind it proves (worth 3 words) and the words it uses up (so "fix" in "fix phones" is not also
   a trades hit). WEAK: words that only hint (worth 0.4, never shown in "What stood out" when a stronger word exists). */
const SKILLS = [
  { kind: 'tech', rx: /\b(?:fix(?:es|ing)?|repair(?:s|ing)?|unlock(?:s|ing)?)\s+(?:\S+\s+){0,2}?(?:phones?|laptops?|computers?|screens?|tablets?|gadgets?)\b/gi },
  { kind: 'auto', rx: /\b(?:fix(?:es|ing)?|repair(?:s|ing)?|wash(?:es|ing)?|detail(?:s|ing)?)\s+(?:\S+\s+){0,2}?(?:cars?|vehicles?|engines?|bikes?|trucks?)\b/gi },
  { kind: 'trades', rx: /\b(?:fix(?:es|ing)?|repair(?:s|ing)?|build(?:s|ing)?)\s+(?:\S+\s+){0,2}?(?:furniture|roofs?|pipes?|doors?|houses?|appliances?|fridges?)\b/gi },
  { kind: 'teach', rx: /\b(?:help(?:s|ing)?\s+(?:\S+\s+){0,3}?with\s+(?:their\s+|his\s+|her\s+)?(?<show>homework)|(?<show2>teach(?:es|ing)?|tutor(?:s|ing)?)\s+(?:kids|children|students|math|maths|reading|english|lessons?|classes)\b)/gi },
  { kind: 'food', rx: /\b(?:people\s+(?:always\s+)?ask\s+me\s+for\s+(?:my\s+)?(?:\S+\s+){0,2}?(?<show>curry|cakes?|food|patt(?:y|ies)|juices?|bread|cooking|jerk|soup)\w*|(?:i|we)\s+(?:really\s+)?(?:love\s+(?:to\s+)?|like\s+(?:to\s+)?)?(?<show2>cook(?:ing)?|bak(?:e|ing)))\b/gi },
  { kind: 'beauty', rx: /\b(?:do(?:es|ing)?|style|braid)(?:s|ing)?\s+(?:\S+\s+){0,2}?(?:hair|nails|lashes|braids|make-?up)\b/gi },
];
const WEAK = new Set(['sell', 'selling', 'sells', 'seller', 'shop', 'shops', 'store', 'stores', 'market', 'markets', 'marketing', 'products', 'product', 'vendor', 'vendors',
  'kids', 'children', 'child', 'school', 'art', 'content', 'yard', 'guests', 'host', 'hosting', 'build', 'building', 'fix', 'fixing', 'fixes', 'driving', 'drive', 'party',
  'parties', 'events', 'event', 'planning', 'games', 'gaming', 'apps', 'app', 'health', 'healthy', 'running', 'sports', 'reading', 'writing', 'write', 'history', 'culture', 'travel',
  'gifts', 'gift', 'animals', 'animal', 'plants', 'food', 'drinks', 'meals']);
function detect(text) {
  const src = String(text), hits = new Map(), used = [];
  // explicit skills first: they score high and keep the phrase to show and quote
  for (const sk of SKILLS) {
    sk.rx.lastIndex = 0;
    for (const m of src.matchAll(sk.rx)) {
      const k = KINDS.find(x => x.id === sk.kind); if (!k) continue;
      const h = hits.get(k.id) || { kind: k, n: 0, words: [], phrases: [], at: m.index };
      h.n += 3; h.phrases.push(clean(m.groups?.show || m.groups?.show2 || m[0]).toLowerCase()); h.at = Math.min(h.at, m.index);
      hits.set(k.id, h); used.push([m.index, m.index + m[0].length]);
    }
  }
  const inUsed = i => used.some(([a, b]) => i >= a && i < b);
  for (const k of KINDS) {
    k.rx.lastIndex = 0;
    for (const m of src.matchAll(k.rx)) {
      const w = m[0].toLowerCase();
      if (inUsed(m.index) && !(hits.get(k.id)?.phrases.length)) continue;   // that word belongs to a skill of another kind
      const h = hits.get(k.id) || { kind: k, n: 0, words: [], phrases: [], at: m.index };
      if (!h.words.includes(w)) h.words.push(w);
      h.n += WEAK.has(w) ? 0.4 : 1; h.at = Math.min(h.at, m.index);
      hits.set(k.id, h);
    }
  }
  return [...hits.values()].filter(h => h.n >= 0.8 || h.phrases.length || h.words.some(w => !WEAK.has(w)))
    .map(h => ({ ...h, words: [...h.words.filter(w => !WEAK.has(w)), ...h.words.filter(w => WEAK.has(w))] }))
    .sort((a, b) => b.n - a.n || a.at - b.at);
}
/** the word or phrase to quote for a hit: the skill phrase they wrote, else their strongest word */
const cue = h => h.phrases[0] || h.words[0] || '';
/** the words that stood out in ALL of what they wrote (up to three, quoted) */
const standOut = hits => [...new Set(hits.slice(0, 3).map(cue).filter(w => w && !WEAK.has(w)).map(w => `“${w}”`))];
/** the short clause of their text that holds a word: "I love cooking for my family" */
function quoteAround(text, word) {
  const parts = String(text).split(/(?<=[.!?;\n])\s+|\s+(?:but|because)\s+/i).map(clean).filter(Boolean);
  const p = parts.find(x => x.toLowerCase().includes(word)) || '';
  if (!p) return '';
  const w = p.replace(/[.!?;,]+$/, '').split(' ');
  if (w.length <= 12) return w.join(' ');
  const first = word.split(' ')[0];
  const i = Math.max(0, w.findIndex(x => x.toLowerCase().includes(first)) - 5);
  return (i > 0 ? '…' : '') + w.slice(i, i + 11).join(' ') + '…';
}
const listFmt = items => { try { return new Intl.ListFormat(langInfo().tag, { type: 'conjunction' }).format(items); } catch (e) { return items.join(', '); } };
/** [do, result] pairs → plan actions (English sources; `ai: true` marks words the AI wrote in the person's language) */
const pairs = list => list.map(([d, r]) => ({ do: d, result: r }));
// "I want to start …" / "We'd like to open …" and the Jamaican Patois forms ("Mi waan start …", "Mi a go open …", "Wi want fi start …")
const START_RX = /^(?:(?:(?:i|we)\s+(?:want|would like|wanna|plan|hope|am planning|'d like|’d like)\s+to|(?:mi|wi|me)\s+(?:waan|want|wah|a\s+go|ago|gwine|did\s+waan)(?:\s+(?:fi|to))?)\s+)?(?:start|open|run|have|build|launch|do|mek|set\s+up)\s+(?=\S)/i;

/** Conroy's quick read, made on this device, from EVERYTHING they wrote:
 *  { source:'local', summary, industry, actions[5] (have / start), matches[] (explore), words } */
function localRead(d) {
  const path = d.path;
  if (path === 'explore') {
    const text = clean(d.love);
    const hits = detect(text);
    const ideas = [];
    const take = (k, idea, word) => { if (ideas.length < 3 && !ideas.some(x => x.name === idea.name)) ideas.push({ name: t(idea.name), why: t(idea.why), firstStep: t(idea.firstStep), industry: t(idea.industry || k?.industry || ''), said: word ? quoteAround(text, word) : '' }); };
    const best = k => k.ideas.find(i => i.when && i.when.test(text)) || k.ideas.find(i => !i.when) || k.ideas[0];
    // one idea per kind first (so three different kinds of business), each quoting the words that brought it up
    hits.forEach(h => take(h.kind, best(h.kind), cue(h)));
    hits.forEach(h => h.kind.ideas.forEach(i => { if (!i.when || i.when.test(text)) take(h.kind, i, cue(h)); }));
    GENERIC.ideas.forEach(i => take(null, i, ''));
    const time = TIME.find(([rx]) => rx.test(text));
    if (time && ideas[0]) ideas[0].why = `${ideas[0].why} ${t(time[2])}`;
    if (BUDGET.test(text) && ideas[1]) ideas[1].why = `${ideas[1].why} ${t('It starts with very little money.')}`;
    if (!ideas.some(x => x.said)) { const first = clean(text.split(/(?<=[.!?\n])\s+/)[0]).replace(/[.!?]+$/, ''); if (first && words(first) <= 14) ideas[0].said = first; }
    const stood = standOut(hits);
    if (time) stood.push(t(time[1]));
    const summary = stood.length
      ? t('What stood out to me: {list}. Here are three businesses that could fit you.', { list: listFmt(stood) })
      : t('Thank you for telling me about you. Here are three places we could start.');
    return { source: 'local', summary, industry: '', actions: [], matches: ideas, words: words(text) };
  }
  const all = clean(d.does);
  const hits = detect(`${all} ${d.industry} ${d.name}`);
  const k = hits[0] ? hits[0].kind : null;
  const industry = clean(d.industry) || (k ? t(k.industry) : '');
  const actions = pairs(k ? k.actions : GENERIC.actions);
  // a long answer: the read-back opens with their first sentence, then what stood out in all of it
  const long = words(all) > 30, stood = long ? standOut(detect(all)) : [];
  const tail = stood.length ? ` ${t('What stood out to me: {list}.', { list: listFmt(stood) })}` : '';
  let summary;
  if (path === 'start') {
    const thing = opening(all).replace(START_RX, '');
    const s = secondPerson(thing);
    const th = lcfirst(s).replace(/[.!]+$/, '');
    // nothing left once "I want to start" is taken off: say it from the industry, never echo a half sentence
    summary = !th ? (industry ? t('You want to start a business in {industry}.', { industry: lcfirst(industry) }) : t('You want to start something of your own.'))
      : /^(?:you|yuh)\b/i.test(s) ? sentence(s)
      : /^(a|an|the|your|yuh|some)\b/i.test(th) ? t('You want to start {thing}.', { thing: th }) : t('You want to build a business around {thing}.', { thing: th });
  } else summary = sentence(secondPerson(opening(all)));
  return { source: 'local', summary: (summary + tail).trim(), industry, actions, matches: [], words: words(all) };
}
/* A working name from their idea when they gave no name (so Home never greets "My new business"):
   "I want to start a candle business" → "Candle business" · "phone repair" → "Phone repair business" · a long answer →
   from the industry ("Beauty and hair business") · nothing usable → '' (the profile keeps a default name). */
const BIZ_NOUN = /^(?:business|shop|store|salon|studio|services?|company|kitchen|bakery|bar|caf[eé]|restaurant|truck|stall|stand|boutique|agency|farm|spa|gym|clinic|academy|school|tours?|brand|label|market|lounge|parlou?r|barbershop|daycare|garage|workshop|wash)$/i;
function workingName(text) {
  let s = clean(text)
    .replace(START_RX, '')
    .replace(/^(?:(?:a|an|the|my|our|some|mi|wi)\s+)+(?:(?:own|little|small|new|likkle|tiny)\s+)*/i, '')
    .split(/[.!?;:,()\n]|\s(?:with|for|from|in|at|on|near|that|which|who|where|so|because|but|to|by)\s/i)[0].trim();
  const w = s.split(' ');
  const noun = w.findIndex(x => BIZ_NOUN.test(x));
  if (noun >= 0 && noun < 4) s = w.slice(0, noun + 1).join(' ');            // "candle business with island scents" → "candle business"
  if (!s || /^(?:i|we|you|my|our)\b/i.test(s) || /\s(?:and|or|&)\s/i.test(s) || words(s) > 4 || s.length > 36) return '';
  if (noun >= 0 || (/^\p{L}+ing\b/u.test(s) && words(s) > 1)) return ucfirst(s);   // "Selling candles"
  return ucfirst(t('{thing} business', { thing: langInfo().code === 'en' ? s.replace(/\S+$/, singular) : s }));
}
/** "candles" → "candle" (English only, for "Candle business"): ies → y, (sh|ch|x|ss)es → -es, s → -s, a few kept as they are */
const KEEP_S = /^(?:clothes|news|goods|sweets|sales|electronics|cosmetics|graphics|logistics|series|species|gas|bus|plus)$/i;
function singular(w) {
  if (KEEP_S.test(w) || w.length < 4 || /(?:ss|us|is)$/i.test(w)) return w;
  if (/ies$/i.test(w)) return w.slice(0, -3) + 'y';
  if (/(?:sh|ch|x|zz)es$/i.test(w)) return w.slice(0, -2);
  return /s$/i.test(w) ? w.slice(0, -1) : w;
}
/** the kind of business a text is about (the industry guess, a picked match's actions) */
function kindFor(text) { const h = detect(text)[0]; return h ? h.kind : null; }

/* ------------------------------------------------------------------ the AI read (js/ai.js; null → the local read) */
/** Conroy's instructions for the read and the plan: the voice, who Conroy is, the advice rules (js/advice.js) and the
 *  person's country (asked for at the moment of the call, so a country picked a minute ago counts). */
const systemPrompt = () => [VOICE,
  'You are Conroy, the warm, sharp business best friend inside the Meet Conroy app, for small-business owners in Jamaica, the Caribbean and beyond. '
  + 'A new person just told you about themselves during setup. Read ALL of what they wrote, every word, and show them you understood. Short sentences, plain words a 12-year-old follows. '
  + 'Speak to them as "you". Be specific to what they wrote. '
  + 'The goal for the next 30 days, where customers find them, and what they can put in are given below when they answered; where it says SKIPPED, choose low-cost steps. '
  + 'Never invent facts they did not give (no prices, numbers, places, names or reviews). '
  + 'No emoji. Never use the words "free" or "no cost". Keep the JSON keys in English.',
  RULES, countryContext(getCountry())].join('\n\n');
// an AI instruction, never shown: one template literal (with its numbers filled in) so the string freeze never takes it for UI text
const ACTIONS_N = 5;
const ACTIONS_SPEC = `"actions": exactly ${ACTIONS_N} things YOU (Conroy) will do with them, starting now, for results. Each one gets their product or service in front of buyers, brings customers or makes sales. Each is digital first and needs little or no money up front (WhatsApp, social media, the phone camera, pre-orders and deposits, booking links, the Meet Conroy Storefront, Auto Post, QR codes, quotes and invoices). Each is one concrete deliverable, never a menu of options and never vague advice like "build your brand". "do": what you will do, starting with a verb, at most ${16} words, specific to their business (for example "Write your launch post and schedule it for Friday 7 pm"). "result": what it gets them, at most ${10} words (for example "People see you this week"). Never promise numbers or sales you cannot know.`;
const ACTIONS_JSON = '"actions": [{"do": "…", "result": "…"}, … exactly 5]';
function aiInput(d) {
  const owner = clean(d.owner) ? `Their first name: ${clean(d.owner)}\n` : '';
  if (d.path === 'explore') {
    return `${owner}They do not know what business to start yet. What they wrote about themselves (all of it):\n"""${full(d.love)}"""\n\n`
      + 'Find three different small businesses that fit them: their hobbies, skills, what people ask them for, and the time and money they have. Each must be realistic to start small, online first, where they live.\n'
      + 'Return JSON exactly like: {"summary": "one sentence, at most 24 words, about what stood out in what they wrote", "matches": [{"name": "the business, 2 to 4 words", "industry": "2 to 3 words", "why": "one sentence, at most 22 words, why it fits them, using their own words", "firstStep": "one small step for this week, at most 14 words"}]} with exactly 3 matches.';
  }
  const head = d.path === 'start'
    ? `They want to start a business.\nWhat they want to start (their words, all of it):\n"""${full(d.does)}"""\n`
    : `They already run a business.\nWhat it does (their words, all of it):\n"""${full(d.does)}"""\n`;
  const extra = `Industry (their words, may be empty): ${clean(d.industry)}\nBusiness name (may be empty): ${clean(d.name)}\n${owner}\n`;
  return head + extra
    + `Return JSON exactly like: {"summary": "one sentence, at most 24 words, saying what ${d.path === 'start' ? 'they want to start' : 'the business does'}", "industry": "the industry in 2 to 4 words", ${ACTIONS_JSON}}\n`
    + ACTIONS_SPEC;
}
/** The plan for "I don't know yet", once they picked a match (or kept all three). */
/** The five-things card's answers for the prompt: "key = value" lines, SKIPPED where they skipped (round 5 B27). */
const fiveLines = d => (d.five ? `\nTheir answers:\n${Object.entries(d.five).map(([k, a]) => `${k} = ${a && a !== 'SKIPPED' ? a.value : 'SKIPPED'}`).join('\n')}\n` : '');
function planInput(d, m, all) {
  const owner = clean(d.owner) ? `Their first name: ${clean(d.owner)}\n` : '';
  if (d.path !== 'explore') {
    return `${owner}${d.path === 'start' ? 'They want to start a business' : 'They already run a business'}. In their words (all of it):\n"""${full(d.does)}"""\n`
      + `Industry: ${clean(d.industry) || '-'}\n${fiveLines(d)}Return JSON exactly like: {${ACTIONS_JSON}} with 5 actions for this business.\n${ACTIONS_SPEC}`;
  }
  const said = `What they wrote about themselves (all of it):\n"""${full(d.love)}"""\n\n`;
  if (!m) {
    return `${owner}They do not know what business to start yet. ${said}${fiveLines(d)}You suggested three businesses: ${all.map(x => `${x.name} (${x.why})`).join('; ')}. They want to keep all three for now.\n`
      + `Return JSON exactly like: {${ACTIONS_JSON}} with 5 actions that find out, quickly and with almost no money, which of the three people will pay for, and get the first sale.\n${ACTIONS_SPEC}`;
  }
  return `${owner}They picked a business to start: ${m.name}${m.industry ? ` (${m.industry})` : ''}. Why it fits them: ${m.why || '-'}. First small step: ${m.firstStep || '-'}.\n${said}${fiveLines(d)}`
    + `Return JSON exactly like: {${ACTIONS_JSON}} with 5 actions for this business.\n${ACTIONS_SPEC}`;
}
/** AI actions (any reasonable shape) → [{ do, result, ai: true }] */
function actionsFrom(v) {
  return (Array.isArray(v) ? v : []).map(x => {
    if (typeof x === 'string') { const [d, r = ''] = x.split(/\s+(?:→|->)\s+/); return clean(d) ? { do: clean(d).slice(0, 240), result: clean(r).slice(0, 160), ai: true } : null; }
    if (!x || typeof x !== 'object') return null;
    const d = clean(x.do || x.action || x.text || x.title).replace(/[.]+$/, '').slice(0, 240);
    const r = clean(x.result || x.outcome || x.gets || '').replace(/^[→\->–—\s]+/, '').replace(/[.]+$/, '').slice(0, 160);
    return d ? { do: d, result: r, ai: true } : null;
  }).filter(Boolean);
}
/** exactly five: the AI's first (when it gave any), topped up from the local five */
function fiveOf(aiList, local) {
  const out = actionsFrom(aiList).slice(0, 5);
  for (const a of local) { if (out.length >= 5) break; if (!out.some(x => x.do.toLowerCase() === a.do.toLowerCase())) out.push(a); }
  return out.slice(0, 5);
}
/** a valid AI answer merged over the local read (anything missing comes from the local read) */
function fromAI(r, local, path) {
  if (!r || typeof r !== 'object' || !clean(r.summary)) return null;
  const out = { ...local, source: 'ai', summary: clean(r.summary).slice(0, 300), industry: clean(r.industry).slice(0, 60) || local.industry };
  if (path === 'explore') {
    const m = (Array.isArray(r.matches) ? r.matches : []).filter(x => x && clean(x.name)).slice(0, 3)
      .map(x => ({ name: clean(x.name).slice(0, 60), why: clean(x.why).slice(0, 240), firstStep: clean(x.firstStep || x.first_step).slice(0, 200), industry: clean(x.industry).slice(0, 60), said: '' }));
    if (!m.length) return null;
    for (const x of local.matches) if (m.length < 3 && !m.some(y => y.name.toLowerCase() === x.name.toLowerCase())) m.push(x);
    out.matches = m;
    return out;
  }
  out.actions = fiveOf(r.actions, local.actions);
  return out;
}

/* ------------------------------------------------------------------ the view */
export function mount(root, ctx) {
  const { ui, data, icon, esc, business } = ctx;
  const addMode = ctx.params.get('add') === '1';
  const acctMode = !addMode && ctx.params.get('account') === 'new';
  const extraMode = addMode || acctMode;               // no hello / here / PIN; "Cancel" instead of "Skip"
  const R = document.documentElement;
  const cameFrom = extraMode ? (lastHash && !/^#welcome\b/.test(lastHash) ? lastHash : (R.dataset.view && R.dataset.view !== 'welcome' ? '#' + R.dataset.view : null)) : null;
  if (addMode) ctx.meta.title = 'Add a business';            // the router titles the tab from ctx.meta after mount
  if (acctMode) ctx.meta.title = 'Open another account';
  root.classList.add('view--bleed');

  const DRAFT = acctMode ? 'welcome-acct-draft' : addMode ? 'welcome-add-draft' : 'welcome-draft';
  const saved = ui.store.get(DRAFT, null);
  const s0 = saved && typeof saved === 'object' ? saved : {};
  const draft = {
    path: '', does: '', industry: '', name: '', owner: '', love: '', read: null, pick: null, plan: null, extras: [], more: '', ...s0,
    crm: { company: '', name: '', email: '', depts: [], clients: 0, ...(s0.crm && typeof s0.crm === 'object' ? s0.crm : {}) },
    acct: { email: '', name: '', ...(s0.acct && typeof s0.acct === 'object' ? s0.acct : {}) },
  };
  if (!Array.isArray(draft.extras)) draft.extras = [];
  if (!Array.isArray(draft.crm.depts)) draft.crm.depts = [];
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => ui.store.set(DRAFT, draft), 250); };
  ctx.onCleanup(() => { clearTimeout(saveT); if (draft.path || draft.acct.email) ui.store.set(DRAFT, draft); });

  const lang = langInfo();
  const mono = l => `lang="${esc(l.tag)}" dir="${esc(l.dir)}"`;
  // the app PIN step follows "here" (or the CRM plan) unless a PIN is already on (CHANGES 0.11)
  const pinStep = () => !extraMode && !pin.isSet();
  // the CRM path ends on "Create your password" when the account the CRM goes into has none yet (js/password.js)
  const knownAccount = e => { const v = clean(e).toLowerCase(); return (v && accounts.list().find(a => a.email && a.email === v)) || null; };
  const pwTarget = () => {
    if (!acctMode) return accounts.current().id;
    return knownAccount(draft.acct.email)?.id || null;       // null: a new account (an existing one was opened with its own lock)
  };
  const pwStep = () => draft.path === 'crm' && !(pwTarget() && password.isSet(pwTarget()));
  // "How did you hear about us?": the first run only, once per device. An answer (or a skip) given in THIS run keeps the
  // panel in the story, so Back from the PIN or the password still finds it; a device that answered before goes on.
  draft.heard = extraMode ? null : heardRecord(draft.heard);
  {
    const hu = draft.heardUI && typeof draft.heardUI === 'object' ? draft.heardUI : {};   // what is picked and typed, before Continue
    draft.heardUI = { pick: HEARD_IDS.has(hu.pick) ? hu.pick : draft.heard?.source || '', other: heardClip(hu.other ?? draft.heard?.other ?? '') };
  }
  const heardStep = () => !extraMode && (!!draft.heard || !ui.store.get(HEARD_KEY, null));
  const NEXT = { hello: 'Get started', read: 'Looks right', pin: 'Let’s go' };
  const STEP = acctMode ? { acct: 1, where: 1, tell: 2, read: 2, company: 2, owner: 2, depts: 2, seats: 2, plan: 3, enterprise: 3, password: 3 }
    : addMode ? { where: 1, tell: 2, read: 2, company: 2, owner: 2, depts: 2, seats: 2, plan: 3, enterprise: 3, password: 3 }
      : { hello: 1, where: 2, tell: 2, read: 2, company: 2, owner: 2, depts: 2, seats: 2, plan: 3, enterprise: 3, password: 3, here: 3, heard: 3, pin: 3 };
  const startAt = acctMode ? 'acct' : addMode ? 'where' : 'hello';
  const speaker = (eyebrow, extra = '') => `<div class="wl__speaker wl__in" style="--i:0"><conroy-mark class="wl__mini" size="48"></conroy-mark><p class="eyebrow eyebrow--gold"${extra}>${eyebrow}</p></div>`;
  const stepEyebrow = panel => esc(t('Step {n} of 3', { n: STEP[panel] || 3 }));
  const field = (id, label, control, { hint = '', optional = false } = {}) => `
    <div class="field wl-field" data-field="${id}">
      <label class="label" for="${id}">${label}${optional ? ` <span class="wl-opt">(optional)</span>` : ''}</label>
      ${hint ? `<p class="hint" id="${id}-h">${hint}</p>` : ''}
      ${control}
      <p class="wl-err" id="${id}-e" hidden></p>
    </div>`;
  const hidden = name => (name === startAt ? '' : ' hidden');

  root.innerHTML = `
  <div class="wl${extraMode ? ' wl--add' : ''}" data-step="${STEP[startAt]}" data-panel="${startAt}">
    <div class="wl__bg" aria-hidden="true"><div class="ambient ambient--gold"></div><div class="wl__circuit"></div><div class="vignette"></div></div>

    <header class="wl__bar">
      <ol class="wl__progress" aria-hidden="true"><li class="is-on is-now"></li><li></li><li></li></ol>
      <div class="wl__bar-end">
        <button class="demo-badge" type="button" data-demo aria-label="Demo. What does this mean?"><span>DEMO</span></button>
        ${extraMode
    ? `<button class="btn btn--ghost btn--sm wl__skip" type="button" data-cancel>${icon('close')}<span>Cancel</span></button>`
    : `<a class="btn btn--ghost btn--sm wl__skip" href="#home" data-skip aria-label="Skip and look around the sample salon">Skip${icon('arrow-right', { cls: 'arrow' })}</a>
        <button class="btn btn--ghost btn--sm wl__skip" type="button" data-heard-skip aria-label="Skip this question" hidden>Skip${icon('arrow-right', { cls: 'arrow' })}</button>`}
      </div>
    </header>

    <h1 class="sr-only">${addMode ? 'Add a business' : acctMode ? 'Open another account' : 'Welcome to <span translate="no">Meet Conroy</span>'}</h1>
    <p class="sr-only" aria-live="polite" data-live></p>

    <div class="wl__main">
      <div class="wl__stage" data-launch="hero" aria-hidden="true"><div class="wl__stage-in">
        <div class="wl__orb">
          <div class="wl__halo"></div>
          ${dialSVG()}
          <conroy-mark class="wl__mark"></conroy-mark>
        </div>
        <div class="wl__words">
          <span class="mask wl__name"><span><img src="${esc(data.MEDIA.wordmark.name)}" width="856" height="108" alt=""></span></span>
          <img class="wl__tag" src="${esc(data.MEDIA.wordmark.tag)}" width="856" height="54" alt="">
        </div>
      </div></div>

      <div class="wl__col">
        <div class="wl__panels">
          <!-- 1 · hello: meet Conroy + make it yours -->
          <section class="wl__panel" data-panel="hello" aria-labelledby="wl-t1"${hidden('hello')}>
            <p class="eyebrow eyebrow--gold eyebrow--diamond wl__in" style="--i:0">Your business best friend</p>
            <h2 class="display wl__title" id="wl-t1" tabindex="-1">
              <span class="mask"><span>HI, I’M</span></span>
              <span class="mask"><span class="gold">CONROY.</span></span>
            </h2>
            <p class="wl__lede wl__in" style="--i:2">I’m your business partner. Whether you have a business, want to start one, or don’t know what to do yet, I’m here to help you grow.</p>
            <div class="wl-mine wl__in" style="--i:3" role="group" aria-labelledby="wl-mine-t">
              <p class="eyebrow wl-mine__title" id="wl-mine-t">Make it yours</p>
              <div class="wl-mine__row">
                <button class="wl-lang" type="button" aria-haspopup="dialog" aria-labelledby="wl-lang-l wl-lang-n" data-lang-btn>
                  <span class="wl-lang__ic" aria-hidden="true">${icon('globe')}</span>
                  <span class="wl-lang__text"><span class="wl-lang__label" id="wl-lang-l">Language</span><span class="wl-lang__name" id="wl-lang-n" translate="no" ${mono(lang)}>${esc(lang.name)}</span></span>
                  <span class="wl-lang__chev" aria-hidden="true">${icon('chevron-down', { size: 18 })}</span>
                </button>
                <button class="wl-lang wl-ctry" type="button" aria-haspopup="dialog" aria-labelledby="wl-ctry-l wl-ctry-n" data-country-btn>
                  <span class="wl-lang__ic" aria-hidden="true">${icon('map-pin')}</span>
                  <span class="wl-lang__text"><span class="wl-lang__label" id="wl-ctry-l">Country</span><span class="wl-lang__name" id="wl-ctry-n" translate="no" ${mono(lang)}>${esc(countryName(getCountry()))}</span></span>
                  <span class="wl-lang__chev" aria-hidden="true">${icon('chevron-down', { size: 18 })}</span>
                </button>
              </div>
              <div class="wl-mine__look">
                <div class="wl-mine__cw"></div>
                ${themeTilesHTML({ id: 'wl-theme', headingTag: 'p', headingClass: 'eyebrow', compact: true })}
              </div>
              <p class="wl-mine__hint">Press and move on the circle to try a colour. Night or Day sets how light the app is.</p>
            </div>
          </section>

          <!-- 1 · open another account (#welcome?account=new): its email first -->
          <section class="wl__panel" data-panel="acct" aria-labelledby="wl-t0"${hidden('acct')}>
            ${speaker(stepEyebrow('acct'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t0" tabindex="-1"><span class="mask"><span>OPEN ANOTHER</span></span> <span class="mask"><span class="gold">ACCOUNT.</span></span></h2>
            <p class="wl__lede wl__in" style="--i:2">A new account for a new or existing business, under another email. Your other accounts stay just as they are.</p>
            <form class="wl-form wl__in" style="--i:3" novalidate data-acct-form>
              ${field('wl-acct-email', 'Email for this account', `<input class="input" id="wl-acct-email" name="email" type="email" inputmode="email" autocomplete="email" spellcheck="false" maxlength="160" dir="ltr" translate="no" placeholder="you@example.com" aria-describedby="wl-acct-email-n">
                <p class="hint wl-acct__known" id="wl-acct-email-n" hidden>This email already has an account on this device. What you set up next goes into it, after its own password or PIN.</p>`)}
              ${field('wl-acct-name', 'Your name', `<input class="input" id="wl-acct-name" name="name" autocomplete="name" maxlength="80" translate="no" placeholder="Your name">`, { optional: true })}
              <p class="wl-note">${icon('info', { size: 16 })}<span>Prototype: in the real app each account signs in with its own email, and its own PIN or password.</span></p>
            </form>
          </section>

          <!-- 2 · where are you right now? -->
          <section class="wl__panel" data-panel="where" aria-labelledby="wl-t2"${hidden('where')}>
            ${speaker(stepEyebrow('where'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t2" tabindex="-1">
              ${addMode ? `<span class="mask"><span>${t('ADD A')}</span></span> <span class="mask"><span class="gold">BUSINESS.</span></span>`
    : `<span class="mask"><span>WHERE ARE YOU</span></span> <span class="mask"><span class="gold">RIGHT NOW?</span></span>`}
            </h2>
            <p class="wl__lede wl__in" style="--i:2">${addMode ? 'Where are you with this one? I’ll set it up with you.' : 'Pick the one that sounds like you. I’ll take it from there.'}</p>
            <ul class="wl-paths wl__in" style="--i:3" role="list">
              <li><button class="wl-path" type="button" data-path="have" aria-pressed="false">
                <span class="wl-path__ic">${icon('store')}</span>
                <span class="wl-path__text"><span class="wl-path__title">I have a business</span><span class="wl-path__sub">Tell me what you do and I’ll help you grow it.</span></span>
                <span class="wl-path__go" aria-hidden="true">${icon('arrow-right', { size: 20 })}</span></button></li>
              <li><button class="wl-path" type="button" data-path="start" aria-pressed="false">
                <span class="wl-path__ic">${ROCKET}</span>
                <span class="wl-path__text"><span class="wl-path__title">I have a business idea</span><span class="wl-path__sub">Share your idea and I’ll map the first steps.</span></span>
                <span class="wl-path__go" aria-hidden="true">${icon('arrow-right', { size: 20 })}</span></button></li>
              <li><button class="wl-path" type="button" data-path="explore" aria-pressed="false">
                <span class="wl-path__ic">${COMPASS}</span>
                <span class="wl-path__text"><span class="wl-path__title">I don’t know what I want yet</span><span class="wl-path__sub">Tell me what you love and I’ll find what fits you.</span></span>
                <span class="wl-path__go" aria-hidden="true">${icon('arrow-right', { size: 20 })}</span></button></li>
              <li class="wl-paths__crm"><button class="wl-path wl-path--crm" type="button" data-path="crm" aria-pressed="false">
                <span class="wl-path__ic">${ORG}</span>
                <span class="wl-path__text"><span class="wl-path__title">I only want the CRM</span><span class="wl-path__sub">Run your team, customers and accounts in one place.</span></span>
                <span class="wl-path__go" aria-hidden="true">${icon('arrow-right', { size: 20 })}</span></button></li>
            </ul>
          </section>

          <!-- 2 · the questions for that choice -->
          <section class="wl__panel" data-panel="tell" aria-labelledby="wl-t3" hidden>
            ${speaker(stepEyebrow('tell'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t3" tabindex="-1"></h2>
            <p class="wl__lede wl__in" style="--i:2" data-tell-lede></p>
            <form class="wl-form wl__in" style="--i:3" novalidate data-form></form>
          </section>

          <!-- 2 · Conroy reads it -->
          <section class="wl__panel" data-panel="read" aria-labelledby="wl-t4" hidden>
            ${speaker(stepEyebrow('read'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t4" tabindex="-1"></h2>
            <div class="wl-read wl__in" style="--i:2" data-read aria-live="polite"></div>
          </section>

          <!-- 3 · here's what I'll do: five actions + anything else -->
          <section class="wl__panel" data-panel="plan" aria-labelledby="wl-t7" hidden>
            ${speaker(stepEyebrow('plan'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t7" tabindex="-1"><span class="mask"><span>HERE’S WHAT</span></span> <span class="mask"><span class="gold">I’LL DO.</span></span></h2>
            <p class="wl__lede wl__in" style="--i:2" data-plan-lede></p>
            <div class="wl-plan wl__in" style="--i:3" data-plan aria-live="polite"></div>
            <div class="wl-more wl__in" style="--i:4" data-more>
              <label class="label" for="wl-more">Anything else you’d like me to do?</label>
              <p class="hint" id="wl-more-h">Say as much as you like. I’ll add it to your plan.</p>
              <textarea class="textarea wl-more__box wl-grow" id="wl-more" name="more" rows="3" translate="no" aria-describedby="wl-more-h" placeholder="For example: Help me find my first wholesale buyer"></textarea>
              <button class="btn btn--ghost wl-more__add" type="button" data-add-extra>${icon('plus')}<span>Add to my plan</span></button>
              <p class="wl-more__h" id="wl-x-h" data-extras-h hidden>Also on your plan</p>
              <ul class="wl-extras" role="list" aria-labelledby="wl-x-h" data-extras></ul>
            </div>
          </section>

          <!-- 2 · CRM only: the company -->
          <section class="wl__panel" data-panel="company" aria-labelledby="wl-t8" hidden>
            ${speaker(stepEyebrow('company'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t8" tabindex="-1"><span class="mask"><span>YOUR</span></span> <span class="mask"><span class="gold">COMPANY.</span></span></h2>
            <p class="wl__lede wl__in" style="--i:2">Let’s set up your CRM, one short question at a time.</p>
            <form class="wl-form wl__in" style="--i:3" novalidate data-crm-form="company">
              ${field('wl-co', 'What’s your company called?', `<input class="input" id="wl-co" name="company" autocomplete="organization" maxlength="120" translate="no" placeholder="For example: Blue Mountain Supplies" aria-describedby="wl-co-h">`, { hint: 'This name sits at the top of your CRM.' })}
            </form>
          </section>

          <!-- 2 · CRM only: the owner -->
          <section class="wl__panel" data-panel="owner" aria-labelledby="wl-t9" hidden>
            ${speaker(stepEyebrow('owner'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t9" tabindex="-1"><span class="mask"><span>ABOUT</span></span> <span class="mask"><span class="gold">YOU.</span></span></h2>
            <p class="wl__lede wl__in" style="--i:2">You’re the owner. You see every department and every area.</p>
            <form class="wl-form wl__in" style="--i:3" novalidate data-crm-form="owner">
              ${field('wl-crm-name', 'Your name', `<input class="input" id="wl-crm-name" name="name" autocomplete="name" maxlength="80" translate="no" placeholder="Your full name">`)}
              ${field('wl-crm-email', 'Your email', `<input class="input" id="wl-crm-email" name="email" type="email" inputmode="email" autocomplete="email" spellcheck="false" maxlength="160" dir="ltr" translate="no" placeholder="you@example.com">`)}
              <p class="wl-note">${icon('lock', { size: 16 })}<span>What you write stays on this device in this prototype.</span></p>
            </form>
          </section>

          <!-- 2 · CRM only: departments -->
          <section class="wl__panel" data-panel="depts" aria-labelledby="wl-t10" hidden>
            ${speaker(stepEyebrow('depts'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t10" tabindex="-1"><span class="mask"><span>YOUR</span></span> <span class="mask"><span class="gold">DEPARTMENTS.</span></span></h2>
            <p class="wl__lede wl__in" style="--i:2">Pick the ones you have, or name your own. You can rename any of them.</p>
            <div class="wl-depts wl__in" style="--i:3">
              <p class="label wl-depts__h" id="wl-dsug-l">Suggested</p>
              <div class="chips wl-dchips" role="group" aria-labelledby="wl-dsug-l" data-dchips></div>
              <div class="field wl-field">
                <label class="label" for="wl-dnew">Name a department</label>
                <div class="wl-dadd"><input class="input" id="wl-dnew" maxlength="60" autocomplete="off" translate="no" placeholder="For example: Deliveries"><button class="btn btn--solid wl-dadd__btn" type="button" data-dadd>${icon('plus')}<span>Add</span></button></div>
                <p class="wl-err" id="wl-dnew-e" hidden></p>
              </div>
              <p class="label wl-depts__h" id="wl-dlist-l">Your departments</p>
              <ul class="wl-dlist" role="list" aria-labelledby="wl-dlist-l" data-dlist></ul>
              <p class="wl-dlist__none muted" data-dnone hidden>None yet. Tap a suggestion or name one.</p>
              <p class="wl-err" id="wl-depts-e" role="alert" hidden></p>
            </div>
          </section>

          <!-- 2 · CRM only: people per department -->
          <section class="wl__panel" data-panel="seats" aria-labelledby="wl-t11" hidden>
            ${speaker(stepEyebrow('seats'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t11" tabindex="-1"><span class="mask"><span>WHO NEEDS</span></span> <span class="mask"><span class="gold">ACCESS?</span></span></h2>
            <p class="wl__lede wl__in" style="--i:2">For each department, how many people need the CRM? Count the head of the department too.</p>
            <ul class="wl-seats wl__in" style="--i:3" role="list" data-seats></ul>
            <div class="wl-seats__live wl__in" style="--i:4" aria-live="polite">
              <p class="wl-seats__sum" data-seat-sum></p>
              <p class="wl-seats__price tnum" data-seat-price></p>
            </div>
          </section>

          <!-- 3 · CRM only: the plan (Part C, decided 23 December 2026; the panel keeps its internal name "enterprise") -->
          <section class="wl__panel" data-panel="enterprise" aria-labelledby="wl-t12" hidden>
            ${speaker(stepEyebrow('enterprise'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t12" tabindex="-1"><span class="mask"><span>YOUR</span></span> <span class="mask"><span class="gold">PLAN.</span></span></h2>
            <div class="card card--neural wl-ent wl__in" style="--i:2" data-ent></div>
            <div class="wl-ent-notes wl__in" style="--i:3" data-ent-notes></div>
            <p class="sr-only" aria-live="polite" data-ent-live></p>
          </section>

          <!-- 3 · CRM only: create your password (docs/CHANGES-2026-12-13.md) -->
          <section class="wl__panel" data-panel="password" aria-labelledby="wl-t13" hidden>
            ${speaker(stepEyebrow('password'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t13" tabindex="-1"><span class="mask"><span>CREATE YOUR</span></span> <span class="mask"><span class="gold">PASSWORD.</span></span></h2>
            <p class="wl__lede wl__in" style="--i:2">You’ll mostly use your CRM on a computer, so it’s protected with a password you type.</p>
            <form class="wl-pw wl__in" style="--i:3" novalidate data-pw-host></form>
          </section>

          <!-- 3 · I'm here for you -->
          <section class="wl__panel" data-panel="here" aria-labelledby="wl-t5" hidden>
            ${speaker(stepEyebrow('here'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t5" tabindex="-1">
              <span class="mask"><span>I’M HERE</span></span>
              <span class="mask"><span class="gold">FOR YOU.</span></span>
            </h2>
            <ul class="wl-pr" role="list">
              <li class="wl-pr__item wl__in" style="--i:2">
                <div class="wl-pr__head"><span class="icon-tile icon-tile--gold">${icon('heart')}</span><h3>Your success is my happiness.</h3></div>
                <p>So I’ll work alongside you through every phase of your business, and help you break through the wall to success with hard work and consistency.</p>
              </li>
              <li class="wl-pr__item wl__in" style="--i:3">
                <div class="wl-pr__head"><span class="icon-tile icon-tile--neural">${icon('eye')}</span><h3>I’ll help you see the world as it is.</h3></div>
                <p>Not the way the weak frame it to be. It’s a dog-eat-dog world, and I’m here to move through this journey of life with you.</p>
              </li>
              <li class="wl-pr__item wl__in" style="--i:4">
                <div class="wl-pr__head"><span class="icon-tile">${icon('download')}</span><h3>Everything you make is yours.</h3></div>
                <p>Download any promo, invoice, note or report to your phone, any time.</p>
              </li>
            </ul>
            <div class="wl-unlock wl__in" style="--i:5">
              <span class="wl-unlock__ic" aria-hidden="true" data-unlock-ic></span>
              <div class="wl-unlock__text"><p class="wl-unlock__title" id="wl-ul-t"></p><p class="wl-unlock__sub" id="wl-ul-s" aria-live="polite"></p></div>
              <button class="switch" type="button" role="switch" aria-checked="false" aria-labelledby="wl-ul-t" aria-describedby="wl-ul-s" data-unlock><span class="switch__track"></span></button>
            </div>
          </section>

          <!-- 3 · how did you hear about us? (the owner, 26 December 2026; docs/CHANGES-2026-12-26.md): first run, once per device -->
          <section class="wl__panel" data-panel="heard" aria-labelledby="wl-t14" hidden>
            ${speaker(stepEyebrow('heard'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t14" tabindex="-1"><span class="mask"><span>HOW DID YOU</span></span> <span class="mask"><span class="gold">HEAR ABOUT US?</span></span></h2>
            <p class="wl__lede wl__in" style="--i:2">One quick question. Pick the one that fits best.</p>
            <fieldset class="wl-heard wl__in" style="--i:3" aria-describedby="wl-heard-n">
              <legend class="sr-only">How did you hear about us?</legend>
              <div class="wl-heard__list">
                ${HEARD.map(o => `<label class="wl-heard__o" data-heard="${o.id}">
                  <input class="wl-heard__in" type="radio" name="wl-heard" value="${o.id}"${draft.heardUI.pick === o.id ? ' checked' : ''}>
                  <span class="wl-heard__ic" aria-hidden="true">${icon(o.icon, { size: 20 })}</span>
                  <span class="wl-heard__t" translate="no" data-heard-t>${heardLabel(o, esc)}</span>
                  <span class="wl-heard__dot" aria-hidden="true"></span>
                </label>${o.id === 'other' ? `
                <div class="wl-heard__other" data-heard-other${draft.heardUI.pick === 'other' ? '' : ' hidden'}>
                  ${field('wl-heard-other', 'Where did you hear about us?', `<input class="input" id="wl-heard-other" name="other" maxlength="${HEARD_OTHER_MAX * 2}" autocomplete="off" translate="no" placeholder="For example: a podcast or a flyer">`, { optional: true })}
                </div>` : ''}`).join('')}
              </div>
            </fieldset>
            <p class="wl-note wl-heard__note wl__in" style="--i:4" id="wl-heard-n">${icon('info', { size: 16 })}<span>Your answer goes to the Meet Conroy team, to help us reach more people like you.</span></p>
            <p class="wl-heard__demo wl__in" style="--i:5" data-heard-demo>Demo: in the real app this goes to the Meet Conroy team.</p>
          </section>

          <!-- 3 · one more thing: the app PIN (CHANGES 0.11) -->
          <section class="wl__panel" data-panel="pin" aria-labelledby="wl-t6" hidden>
            ${speaker(stepEyebrow('pin'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t6" tabindex="-1">
              <span class="mask"><span>ONE MORE THING:</span></span>
              <span class="mask"><span class="gold">YOUR APP PIN.</span></span>
            </h2>
            <p class="wl__lede wl__in" style="--i:2">Six digits you type each time you open the app, so your business stays yours.</p>
            <div class="wl-pin wl__in" style="--i:3" data-pin-host></div>
          </section>
        </div>

        <!-- the "Powered by" line (js/powered.js fills it): above Back / Continue while they are pinned to the
             bottom of the screen, after them where they sit in the flow (placePoweredSlot below) -->
        <div class="wl__powered" data-powered-slot></div>
        <div class="wl__foot">
          <button class="btn btn--ghost btn--lg wl__back" type="button" hidden>${icon('chevron-left', { cls: 'arrow' })}<span>Back</span></button>
          <button class="btn btn--gold btn--lg wl__next" type="button"><span>${NEXT.hello}</span>${icon('arrow-right', { cls: 'arrow' })}</button>
        </div>
      </div>
    </div>
  </div>`;

  const wl = root.querySelector('.wl');
  const panels = Object.fromEntries([...root.querySelectorAll('.wl__panel')].map(p => [p.dataset.panel, p]));
  const dots = [...root.querySelectorAll('.wl__progress li')];
  const big = root.querySelector('.wl__mark');
  const next = root.querySelector('.wl__next'), nextLabel = next.querySelector('span'), back = root.querySelector('.wl__back'), backLabel = back.querySelector('span');
  const live = root.querySelector('[data-live]');
  const skip = root.querySelector('[data-skip]');
  const heardSkip = root.querySelector('[data-heard-skip]');
  const form = root.querySelector('[data-form]');
  const readHost = root.querySelector('[data-read]');
  let cur = startAt;
  let pinAt = 'first';                             // where the app PIN step is (see renderPin)

  /* ---------------------------------------------------------------- the living mark: the big one (computers, step 1) + the speaker minis */
  function setMark(state) {
    big.state = state;
    panels[cur]?.querySelector('.wl__mini')?.setAttribute('state', state);
  }
  function glint() { big.success(); panels[cur]?.querySelector('.wl__mini')?.success?.(); }

  /* ---------------------------------------------------------------- panels */
  function enterPanel(p) {
    if (ctx.reduceMotion) { p.classList.add('is-in'); return; }
    p.classList.remove('is-in'); void p.offsetWidth;
    requestAnimationFrame(() => p.classList.add('is-in'));
  }
  function show(name, { focus = true, dir = 1 } = {}) {
    if (name === cur) return;
    const from = panels[cur], to = panels[name];
    from.hidden = true; from.classList.remove('is-in');
    to.hidden = false;
    cur = name;
    wl.dataset.panel = name; wl.dataset.step = STEP[name]; wl.dataset.dir = dir > 0 ? 'fwd' : 'back';
    const n = STEP[name];
    dots.forEach((d, i) => { d.classList.toggle('is-on', i < n); d.classList.toggle('is-now', i === n - 1); });
    paintFoot();
    setMark(name === 'where' || name === 'tell' || name === 'acct' || name === 'heard' ? 'listening' : 'idle');
    enterPanel(to);
    live.textContent = t('Step {n} of 3', { n });
    window.scrollTo(0, 0);
    to.querySelectorAll('.wl-grow').forEach(grow);              // a box that grows: its height is known once it shows
    if (focus) to.querySelector('h2').focus({ preventScroll: true });
  }
  // each label a literal t('…'), so the string freeze collects every one (some only show deep in the flow)
  function nextText() {
    if (cur === 'plan') return addMode ? t('Add this business') : acctMode ? t('Open this account') : t('Let’s do it');
    if (cur === 'enterprise') return heardStep() || pwStep() ? t('Continue') : t('Open my CRM');
    if (cur === 'password') return t('Open my CRM');
    if (cur === 'here') return heardStep() || pinStep() ? t('Continue') : t('Let’s go');
    if (cur === 'heard') return draft.path === 'crm' ? (pwStep() ? t('Continue') : t('Open my CRM')) : pinStep() ? t('Continue') : t('Let’s go');
    return cur === 'hello' ? t('Get started') : cur === 'read' ? t('Looks right') : cur === 'pin' ? t('Let’s go') : t('Continue');
  }
  function paintFoot() {
    back.hidden = cur === 'hello' || cur === 'acct' || (addMode && cur === 'where');
    backLabel.textContent = cur === 'read' ? t('Edit') : t('Back');
    next.hidden = cur === 'where' || (cur === 'read' && draft.path === 'explore') || (cur === 'pin' && pinAt !== 'email' && pinAt !== 'off');
    nextLabel.textContent = nextText();
    next.disabled = (cur === 'read' && !draft.read) || (cur === 'plan' && !draft.plan) || (cur === 'heard' && !HEARD_IDS.has(draft.heardUI.pick));
    wl.classList.toggle('wl--solo', next.hidden);
    // "Skip" (→ the sample salon) only before the business is described: from Conroy's read-back on, it would throw
    // away what the person just told Conroy (and next to the PIN pad it reads as "skip the PIN")
    if (skip) skip.hidden = !extraMode && ['read', 'plan', 'here', 'heard', 'pin', 'enterprise', 'password'].includes(cur);
    // in its place on "How did you hear about us?": the quiet Skip that goes on without an answer
    if (heardSkip) heardSkip.hidden = cur !== 'heard';
    placePoweredSlot();
  }
  /* "Powered by" (js/powered.js, the owner, 26 December 2026): the end of the screen. While Back / Continue are pinned to the
     bottom (phones; "How did you hear about us?" everywhere) the line sits just above them, so it is never under them; where
     they sit in the flow (tablets, computers, the PIN pad's lone Back) it comes after them. */
  function placePoweredSlot() {
    const slot = root.querySelector('[data-powered-slot]'), foot = root.querySelector('.wl__foot');
    if (!slot || !foot) return;
    const pinned = getComputedStyle(foot).position === 'sticky';
    if (pinned && slot.nextElementSibling !== foot) foot.before(slot);
    else if (!pinned && foot.nextElementSibling !== slot) foot.after(slot);
  }
  for (const q of ['(min-width: 640px)', '(min-width: 1024px)']) matchMedia(q).addEventListener('change', placePoweredSlot, { signal: ctx.signal });

  /* ---------------------------------------------------------------- errors on any field (by id) */
  function err(id, msg) {
    const el = root.querySelector('#' + id), out = root.querySelector(`#${id}-e`);
    if (!el || !out) return;
    out.textContent = msg; out.hidden = false;
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', [...new Set([...(el.getAttribute('aria-describedby') || '').split(' ').filter(Boolean), `${id}-e`])].join(' '));
    el.focus();
  }
  function clearErr(el) {
    if (!el || el.getAttribute('aria-invalid') !== 'true') return;
    el.removeAttribute('aria-invalid');
    const out = root.querySelector(`#${el.id}-e`); if (out) out.hidden = true;
    el.setAttribute('aria-describedby', (el.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== `${el.id}-e`).join(' '));
  }
  /** a box that grows as they type (no cut-off, no limit): up to about 60% of the screen, then it scrolls inside, so
   *  Continue stays close by however much they write */
  function grow(el) {
    if (!el || el.tagName !== 'TEXTAREA' || !el.isConnected || el.closest('[hidden]')) return;
    el.style.height = 'auto';
    const cap = Math.max(220, Math.round(innerHeight * 0.6)), h = el.scrollHeight + 2;
    el.style.height = `${Math.min(h, cap)}px`;
    el.classList.toggle('is-capped', h > cap);
  }
  let growT = 0;
  addEventListener('resize', () => { clearTimeout(growT); growT = setTimeout(() => panels[cur]?.querySelectorAll('.wl-grow').forEach(grow), 120); }, { signal: ctx.signal });
  ctx.onCleanup(() => clearTimeout(growT));

  /* ---------------------------------------------------------------- 1 · make it yours: language + country + background */
  const langBtn = root.querySelector('[data-lang-btn]'), langName = root.querySelector('#wl-lang-n');
  const ctryBtn = root.querySelector('[data-country-btn]'), ctryName = root.querySelector('#wl-ctry-n');
  function paintLang() { const l = langInfo(); langName.textContent = l.name; langName.setAttribute('lang', l.tag); langName.setAttribute('dir', l.dir); }
  function paintCountry() { const l = langInfo(); ctryName.textContent = countryName(getCountry()); ctryName.setAttribute('lang', l.tag); ctryName.setAttribute('dir', l.dir); }
  langBtn.addEventListener('click', () => { openLanguageSheet({ eyebrow: 'Make it yours' }); }, { signal: ctx.signal });
  ctryBtn.addEventListener('click', async () => {
    ctryBtn.setAttribute('aria-expanded', 'true');
    const code = await openCountrySheet({ eyebrow: 'Make it yours' });
    ctryBtn.setAttribute('aria-expanded', 'false');
    if (!root.isConnected) return;
    paintCountry();
    if (code) ui.announce(t('Country: {name}', { name: countryName(code) }));
    if (cur === 'hello') ctryBtn.focus({ preventScroll: true });
  }, { signal: ctx.signal });
  addEventListener('mc:country', () => paintCountry(), { signal: ctx.signal });

  const cw = colorWheel({
    label: 'Background', mode: 'ground', value: getGround(),
    onInput: (hex, d) => setGround({ h: d.h, c: d.c }, { persist: false }),
    onChange: (hex, d) => { setGround({ h: d.h, c: d.c }); },
  });
  root.querySelector('.wl-mine__cw').append(cw);
  ctx.onCleanup(() => cw.destroy());
  // Night or Day, beside Background (CHANGES-2026-12-16 D6): the same tiles and the same setting as Account > Appearance
  wireThemeTiles(root.querySelector('.wl-mine [data-theme-tiles]'), { getTheme: ctx.getTheme, setTheme: ctx.setTheme, reduceMotion: ctx.reduceMotion, signal: ctx.signal });

  /* ---------------------------------------------------------------- 1 · open another account: its email first */
  const acctForm = root.querySelector('[data-acct-form]');
  const acctEmail = acctForm.querySelector('#wl-acct-email'), acctName = acctForm.querySelector('#wl-acct-name'), acctKnown = acctForm.querySelector('.wl-acct__known');
  acctEmail.value = draft.acct.email || ''; acctName.value = draft.acct.name || '';
  const knownEmail = e => { const v = clean(e).toLowerCase(); return !!v && accounts.list().some(a => a.email && a.email === v); };
  const paintKnown = () => { acctKnown.hidden = !(accounts.validEmail(acctEmail.value) && knownEmail(acctEmail.value)); };
  paintKnown();
  acctForm.addEventListener('input', e => {
    clearErr(e.target);
    draft.acct[e.target.name] = e.target.value; save();
    if (e.target === acctEmail) paintKnown();
  }, { signal: ctx.signal });
  acctForm.addEventListener('submit', e => { e.preventDefault(); submitAcct(); }, { signal: ctx.signal });
  acctForm.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); submitAcct(); } }, { signal: ctx.signal });
  let acctOpening = false;
  /** The account under this email is the one in use, opened with its own lock in this app session. */
  const openedHere = acc => !!acc && acc.id === accounts.current().id && !needsLockNow();
  const notOpened = () => err('wl-acct-email', t('That account didn’t open. Unlock it with its own password or PIN, or use another email.'));
  async function submitAcct() {
    if (acctOpening) return;
    const email = clean(acctEmail.value);
    if (!accounts.validEmail(email)) return err('wl-acct-email', t('Type an email like name@example.com.'));
    draft.acct = { email, name: clean(acctName.value).slice(0, 80) };
    if (!clean(draft.owner) && draft.acct.name) draft.owner = draft.acct.name.split(' ')[0].slice(0, 60);
    save();
    // An email that already has an account here: that account's own lock first (its password, or the device PIN), and
    // nothing is added to it, nor its password set, until it is open. Switching makes the app ask (js/lock.js watchLock).
    const known = knownAccount(email);
    if (known && !openedHere(known)) {
      acctOpening = true;
      // A13: a small brain in the button while the account opens, only if that takes over 300 ms (announce off: the lock
      // says what is happening). It stops once the lock is up: from there the wait is on the person, not on Conroy, and
      // the answer below is not held back by the brain's fade.
      try {
        if (known.id !== accounts.current().id) accounts.switchTo(known.id);
        const opening = showLock();
        const lockUp = new Promise(res => { const t0 = performance.now(); const look = () => (document.getElementById('lock') || performance.now() - t0 > 5000 ? res() : requestAnimationFrame(look)); look(); });
        withThinking(Promise.race([opening, lockUp]), { host: next, label: nextLabel.textContent }).catch(() => {});
        await opening;
      } catch (e) {}
      acctOpening = false;
      if (!root.isConnected) return;
      if (!openedHere(known)) { notOpened(); acctEmail.focus(); return; }
    }
    show('where');
  }

  /* ---------------------------------------------------------------- 2 · where: the four choices */
  const pathBtns = [...root.querySelectorAll('.wl-path')];
  const paintPaths = () => pathBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.path === draft.path)));
  paintPaths();
  pathBtns.forEach(b => b.addEventListener('click', () => {
    if (draft.path !== b.dataset.path) { draft.path = b.dataset.path; draft.read = null; draft.pick = null; draft.plan = null; save(); }
    paintPaths();
    if (draft.path === 'crm') { renderCompany(); return show('company'); }
    renderTell();
    show('tell');
  }, { signal: ctx.signal }));

  /* ---------------------------------------------------------------- 2 · tell: the questions (no limits on describing) */
  // headings and ledes through literal t('…') calls (the extractor collects them; a new language re-renders them)
  const tellCfg = p => ({
    have: { h: [t('TELL ME ABOUT'), t('YOUR BUSINESS.')], lede: t('Tell me everything in your own words. I’ll read it all and tell you what I understood.') },
    start: { h: [t('LET’S START'), t('SOMETHING.')], lede: t('Tell me your idea in your own words, every part of it. I’ll read it all and show you what I’ll do.') },
    explore: { h: [t('TELL ME WHAT'), t('YOU LOVE.')], lede: '' },
  }[p] || null);
  const heading = (h, [a, b]) => { h.innerHTML = `<span class="mask"><span>${a}</span></span> <span class="mask"><span class="gold">${b}</span></span>`; };
  const ownerField = () => field('wl-owner', 'What should I call you?', `<input class="input" id="wl-owner" name="owner" autocomplete="given-name" maxlength="60" translate="no" placeholder="Your first name">`, { optional: true });

  function renderTell() {
    const p = draft.path || 'have';
    paintTellWords();
    if (p === 'explore') {
      form.innerHTML = `
        ${field('wl-love', 'Tell me what you love to do.', `<textarea class="textarea wl-love__box wl-grow" id="wl-love" name="love" rows="7" translate="no" aria-describedby="wl-love-h" placeholder="I love cooking for my family and people always ask me for my curry. I’m good with kids, and I have weekends open…"></textarea>`,
          { hint: 'Say as much as you like. There’s no limit. Your hobbies, what you’re good at, what people ask you to help with, and how much time and money you have: the more you tell me, the better I can help.' })}
        ${ownerField()}
        <p class="wl-note">${icon('lock', { size: 16 })}<span>What you write stays on this device in this prototype.</span></p>`;
    } else {
      const have = p === 'have';
      form.innerHTML = `
        ${field('wl-does', have ? 'What does your business do?' : 'What kind of business do you want to start?',
    `<textarea class="textarea wl-does wl-grow" id="wl-does" name="does" rows="5" translate="no" aria-describedby="wl-does-h" placeholder="${esc(have ? t('For example: Silk presses and braids from my home salon. My regulars come on Saturdays, and I want more weekday clients.') : t('For example: Hand-poured candles with island scents. I’d sell them online and at weekend markets.'))}"></textarea>`,
    { hint: 'Say as much as you like. There’s no limit. The more you tell me, the better I can help.' })}
        ${field('wl-ind', have ? 'What industry is it in?' : 'What industry?',
    `<input class="input" id="wl-ind" name="industry" autocomplete="off" translate="no" placeholder="For example: Beauty and hair">
          <div class="chips chips--scroll wl-chips" role="group" aria-label="Industry suggestions" data-chips></div>`)}
        <div class="wl-pair">
          ${field('wl-name', have ? 'Business name' : 'Got a name for it yet?', `<input class="input" id="wl-name" name="name" autocomplete="organization" maxlength="80" translate="no" placeholder="${have ? 'For example: Tasha’s Beauty Salon' : 'You can add it later'}">`, { optional: true })}
          ${ownerField()}
        </div>
        <p class="wl-note">${icon('lock', { size: 16 })}<span>What you write stays on this device in this prototype.</span></p>`;
    }
    form.querySelectorAll('[name]').forEach(el => { el.value = draft[el.name] || ''; });
    paintChips();
    requestAnimationFrame(() => form.querySelectorAll('.wl-grow').forEach(grow));
  }
  function paintTellWords() {
    const cfg = tellCfg(draft.path) || tellCfg('have');
    heading(panels.tell.querySelector('h2'), cfg.h);
    const lede = panels.tell.querySelector('[data-tell-lede]');
    lede.textContent = cfg.lede; lede.hidden = !cfg.lede;
  }
  // live: the industry guess (a neural chip leads the row). Nothing counts what they write.
  let chipT = 0;
  function paintChips() {
    const host = form.querySelector('[data-chips]'); if (!host) return;
    const guess = kindFor(`${draft.does} ${draft.name}`);
    const g = guess ? t(guess.industry) : '';
    const list = [...new Set([g, ...INDUSTRY_CHIPS.map(x => t(x))].filter(Boolean))].slice(0, 6);
    const v = clean(draft.industry).toLowerCase();
    host.innerHTML = list.map((x, i) => `<button class="chip${i === 0 && g ? ' chip--neural' : ''}" type="button" data-chip aria-pressed="${x.toLowerCase() === v}">${i === 0 && g ? icon('sparkle') : ''}<span>${esc(x)}</span></button>`).join('');
  }
  // with a very long text (a whole document pasted in), measuring the box on each key press makes typing lag, so past
  // 20,000 characters it waits for a short pause in the typing
  let heavyT = 0;
  ctx.onCleanup(() => clearTimeout(heavyT));
  form.addEventListener('input', e => {
    const el = e.target; if (!el.name) return;
    draft[el.name] = el.value; draft.read = null; draft.plan = null; save();
    clearErr(el);
    const measure = () => { if (el.classList.contains('wl-grow')) grow(el); };
    clearTimeout(heavyT);
    if (el.value.length > 20000) heavyT = setTimeout(measure, 180); else measure();
    if (el.name === 'does' || el.name === 'name') { clearTimeout(chipT); chipT = setTimeout(paintChips, 220); }
    if (el.name === 'industry') form.querySelectorAll('[data-chip]').forEach(c => c.setAttribute('aria-pressed', String(c.textContent.trim().toLowerCase() === clean(el.value).toLowerCase())));
  }, { signal: ctx.signal });
  form.addEventListener('click', e => {
    const c = e.target.closest('[data-chip]'); if (!c) return;
    const inp = form.querySelector('#wl-ind'); inp.value = c.textContent.trim();
    draft.industry = inp.value; draft.read = null; draft.plan = null; save();
    form.querySelectorAll('[data-chip]').forEach(x => x.setAttribute('aria-pressed', String(x === c)));
  }, { signal: ctx.signal });
  form.addEventListener('submit', e => { e.preventDefault(); submitTell(); }, { signal: ctx.signal });
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); submitTell(); } }, { signal: ctx.signal });
  ctx.onCleanup(() => clearTimeout(chipT));

  function submitTell() {
    if (draft.path === 'explore') {
      if (words(draft.love) < 5) return err('wl-love', t('A few more words, please. Even one line about what you enjoy helps.'));
    } else if (words(draft.does) < 2) {
      return err('wl-does', draft.path === 'start' ? t('Tell me your idea in a few words, so I can help.') : t('Tell me in a few words what your business does.'));
    }
    runRead();
  }

  /* ---------------------------------------------------------------- 2 · read: Conroy answers in a card */
  const READ = p => ({
    have: [t('HERE’S WHAT I'), t('UNDERSTOOD.')],
    start: [t('HERE’S YOUR IDEA,'), t('IN MY WORDS.')],
    explore: [t('THREE THAT'), t('FIT YOU.')],
  }[p] || [t('HERE’S WHAT I'), t('UNDERSTOOD.')]);
  let reading = null;                               // { ctl, quickT } while the AI reads
  function stopReading() { wl.classList.remove('is-reading'); if (!reading) return; clearTimeout(reading.quickT); reading.ctl.abort(); reading = null; }
  ctx.onCleanup(stopReading);

  /* A11: the 88 px Thinking Brain over the grey lines, with real steps: "Reading what you wrote" is the step in progress
     while the Smart read runs (the same words as the label, so nothing reads as done and still happening at once); once
     it answers, reading and finding the kind of business are ticked and it writes it back. 15 s: "This is taking longer
     than usual." and Try again (one new attempt, the same brain). "Use my quick read instead" still comes after 4 s. */
  async function runRead({ again = false } = {}) {
    const keep = again && reading && readHost.querySelector('conroy-thinking');
    stopReading();
    const local = localRead(draft);
    if (!keep) {
      heading(panels.read.querySelector('h2'), READ(draft.path));
      draft.read = null; draft.plan = null;
      show('read');
      renderThinking();
    }
    wl.classList.add('is-reading');
    const my = { ctl: new AbortController(), quickT: 0 };
    reading = my;
    my.quickT = setTimeout(() => { if (reading === my) readHost.querySelector('[data-quick]')?.removeAttribute('hidden'); }, keep ? 0 : 4000);
    const r = await ask({ system: systemPrompt(), input: aiInput(draft), json: true, business: false, signal: my.ctl.signal, tier: 'quick', timeout: 20000 });
    if (reading !== my) return;                     // they edited, took the quick read, or left
    const tb = readHost.querySelector('conroy-thinking');
    if (tb) { tb.step = 2; await tb.done(); }       // a brain that showed stays its 600 ms, then fades
    if (reading !== my) return;
    clearTimeout(my.quickT); reading = null;
    finishRead(fromAI(r, local, draft.path) || local);
  }
  function finishRead(res) {
    wl.classList.remove('is-reading');
    draft.read = res; save();
    renderRead(); paintFoot();
    setMark('idle'); glint();
    ui.haptic(8);
    live.textContent = t('Conroy has read it.');
  }
  function renderThinking() {
    readHost.innerHTML = `
      <div class="card card--neural wl-read__card is-thinking" aria-busy="true">
        <div class="wl-read__skel">${ui.skeleton('title', 1)}${ui.skeleton('text', 3)}</div>
        <button class="btn btn--quiet btn--sm wl-read__quick" type="button" data-quick hidden>Use my quick read instead</button>
      </div>`;
    readHost.firstElementChild.prepend(createThinking({ size: 'medium', px: 88, label: t('Reading what you wrote…'), steps: STEPS.read(), step: 0,
      slowAfter: 15, className: 'wl-read__tb', onRetry: () => runRead({ again: true }) }));
    paintFoot();
  }
  /** "I read every word you wrote." (shown for a real paragraph: proof that nothing was cut; never a number, nothing on
      Welcome counts what they wrote, docs/CHANGES-2026-12-17.md item 2) */
  const everyWord = n => (n >= 30 ? `<p class="wl-read__every">${icon('check-circle', { size: 16 })}<span>${esc(t('I read every word you wrote.'))}</span></p>` : '');
  function renderRead() {
    const r = draft.read; if (!r) return;
    const tn = r.source === 'ai' ? ' translate="no"' : '';       // the AI already wrote it in the person's language
    const name = clean(draft.name);
    const n = words(draft.path === 'explore' ? draft.love : draft.does);
    const note = r.source === 'local' ? `<p class="wl-read__src">${icon('info', { size: 16 })}<span>A quick read made on this device. You can change any of it later in Account.</span></p>` : '';
    if (draft.path === 'explore') {
      readHost.innerHTML = `
        <p class="wl-read__lead"${tn}>${esc(r.summary)}</p>
        ${everyWord(n)}
        <ol class="wl-matches" role="list">${r.matches.map((m, i) => `
          <li class="card wl-match${draft.pick === i ? ' is-picked' : ''}" style="--i:${i}">
            <div class="wl-match__head"><span class="wl-match__n" aria-hidden="true">${i + 1}</span><div class="wl-match__titles">${m.industry ? `<p class="wl-match__ind"${tn}>${esc(m.industry)}</p>` : ''}<h3 class="wl-match__name"${tn}>${esc(m.name)}</h3></div></div>
            ${m.said ? `<p class="wl-match__said"><span class="sr-only">You said: </span><span translate="no">“${esc(m.said)}”</span></p>` : ''}
            <p class="wl-match__why"${tn}>${esc(m.why)}</p>
            ${m.firstStep ? `<p class="wl-match__step"><strong>First small step</strong><span${tn}>${esc(m.firstStep)}</span></p>` : ''}
            <button class="btn btn--solid btn--block wl-match__go" type="button" data-pick="${i}" aria-describedby="wl-m${i}">${icon('arrow-right', { cls: 'arrow' })}<span>Start this one</span></button>
            <span class="sr-only" id="wl-m${i}" translate="no">${esc(m.name)}</span>
          </li>`).join('')}</ol>
        <button class="btn btn--ghost btn--block wl-read__all" type="button" data-pick="all">Not sure yet — keep all three</button>
        ${note}`;
    } else {
      readHost.innerHTML = `
        <div class="card card--neural wl-read__card">
          <div class="wl-read__who"><conroy-mark size="44"></conroy-mark><p class="wl-read__status">${draft.path === 'start' ? 'Your idea, in my words' : 'Your business, in my words'}</p></div>
          ${name ? `<p class="wl-read__name" translate="no">${esc(name)}</p>` : ''}
          <p class="wl-read__summary"${tn}>${esc(r.summary)}</p>
          ${r.industry ? `<p class="wl-read__ind"><span class="pill pill--gold"><span class="sr-only">Industry: </span><span translate="no">${esc(r.industry)}</span></span></p>` : ''}
          ${everyWord(n)}
          <p class="wl-read__next">${icon('target', { size: 18 })}<span>Next: the five things I’ll do to get you results.</span></p>
        </div>
        <div class="wl-read__ask" data-read-ask></div>
        ${note}`;
      readAsk(r);
    }
  }
  /* B23, B24: a quick read made on this device is checked, not assumed: "Is this right: {industry}?" and, with no
     name given, "Do you have a name yet?" (no made-up name). Skipping keeps the read as it is. */
  function readAsk(r) {
    const host = readHost.querySelector('[data-read-ask]'); if (!host) return;
    if (r.source !== 'local' || draft.readAsked) return;
    const keys = [r.industry ? 'biz.industry' : '', clean(draft.name) ? '' : 'biz.has_name'].filter(Boolean);
    const plan = keys.length ? AQ.needed('chat.unclear', { profile: { id: 'welcome' }, text: '', ctx: { keys, vars: { industry: r.industry } } }) : null;
    if (!plan) return;
    plan.will = t('Then I’ll use this for your plan and your posts.');
    AQ.card(host, plan, { signal: ctx.signal }).then(({ answers }) => {
      const ind = answers['biz.industry'], nm = answers['biz.has_name'];
      if (ind && ind !== 'SKIPPED' && ind.own) { draft.industry = ind.own; r.industry = ind.own; }
      if (nm && nm !== 'SKIPPED') { if (nm.own) draft.name = nm.own; else if (nm.id === 'suggest') draft.nameChoice = 'suggest'; }
      draft.readAsked = true; save(); renderRead();
      live.textContent = AQ.FRAME.answered();
    });
  }
  readHost.addEventListener('click', e => {
    if (e.target.closest('[data-quick]')) {
      if (!reading) return;
      stopReading();
      finishRead(localRead(draft));
      return;
    }
    const pick = e.target.closest('[data-pick]');
    if (pick) { draft.pick = pick.dataset.pick === 'all' ? 'all' : Number(pick.dataset.pick); save(); if (draft.fiveAsked) runPlan(); else { draft.plan = null; show('plan'); renderPlan(); } }
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- 3 · plan: HERE'S WHAT I'LL DO (five actions + anything else) */
  const planHost = root.querySelector('[data-plan]'), planLede = root.querySelector('[data-plan-lede]');
  const more = root.querySelector('[data-more]'), moreBox = root.querySelector('#wl-more'), extrasHost = root.querySelector('[data-extras]'), extrasH = root.querySelector('[data-extras-h]');
  moreBox.value = draft.more || '';
  const pickedMatch = () => (draft.path === 'explore' && typeof draft.pick === 'number' ? draft.read?.matches?.[draft.pick] || null : null);
  /** the local five for this path: the kind of business (have / start / a picked match), or "test all three" */
  function localPlan() {
    if (draft.path !== 'explore') return { source: 'local', actions: (draft.read?.actions?.length ? draft.read.actions : localRead(draft).actions) };
    const m = pickedMatch();
    if (!m) return { source: 'local', actions: pairs(EXPLORE_ALL) };
    const k = kindFor(`${m.name} ${m.industry} ${m.why}`);
    return { source: 'local', actions: pairs(k ? k.actions : GENERIC.actions) };
  }
  function planLedeText() {
    const b = draft.five?.['biz.start_budget'], low = b && b !== 'SKIPPED' && (b.id === 'none' || b.id === 'u100');
    if (draft.path === 'explore') {
      const m = pickedMatch();
      return m ? (low ? t('Five things I’ll do to get {name} its first customers, with little or no money up front.', { name: m.name }) : t('Five things I’ll do to get {name} its first customers.', { name: m.name }))
        : t('Five things I’ll do to find out which of your three ideas people will pay for, before you spend.');
    }
    if (draft.path === 'start') return low ? t('Five things I’ll do to get your first customers, starting today, with little or no money up front.') : t('Five things I’ll do to get your first customers, starting today.');
    return low ? t('Five things I’ll do to bring you more customers and sales, starting today, with little or no money up front.') : t('Five things I’ll do to bring you more customers and sales, starting today.');
  }
  /* round 5 B25 to B29: one question card before the five things (the goal, where customers are, what they can put in) */
  const FIVE_KEYS = () => (draft.path === 'explore' ? ['plan.goal_30_days', 'biz.start_budget', 'biz.hours_week'] : ['plan.goal_30_days', 'biz.channels', 'biz.start_budget']);
  // what the plan goes by when a question was skipped (the local five are written for these): "(my choice)" (B-07)
  const FIVE_CHOICE = () => ({ 'plan.goal_30_days': draft.path === 'have' ? t('More customers') : t('My first sales'), 'biz.channels': 'WhatsApp',
    'biz.start_budget': t('Nothing for now'), 'biz.hours_week': t('A few hours') });
  /** "Based on:" under the five things: each answer (you said), or what the plan went by (my choice) */
  const fiveBased = () => (draft.fiveAsked && draft.five ? AQ.basedOnHTML(AQ.usedFrom({ keys: FIVE_KEYS() }, draft.five, FIVE_CHOICE())) : '');
  function fiveCard() {
    const plan = AQ.needed('plan.five_things', { profile: { id: 'welcome' }, text: '', ctx: { keys: FIVE_KEYS() } });
    if (!plan) { draft.fiveAsked = true; save(); return afterFive(); }
    planLede.textContent = planLedeText();          // the card says "A few quick questions…" itself; the line above says what they lead to
    more.hidden = true;
    planHost.innerHTML = '';
    AQ.card(planHost, plan, { signal: ctx.signal }).then(({ answers }) => {
      draft.five = answers; draft.fiveAsked = true; save();
      live.textContent = AQ.FRAME.answered();
      afterFive();
    });
  }
  function afterFive() {
    if (draft.path === 'explore' || draft.read?.source === 'ai') runPlan(); else goPlan();
  }
  let planning = null;                              // { ctl, quickT } while the AI makes the plan (explore)
  function stopPlanning() { wl.classList.remove('is-reading'); if (!planning) return; clearTimeout(planning.quickT); planning.ctl.abort(); planning = null; }
  ctx.onCleanup(stopPlanning);
  /** have / start: the read already holds the five (one AI call, or the local read) */
  function goPlan() {
    const r = draft.read; if (!r) return;
    if (!draft.fiveAsked) { draft.plan = null; save(); show('plan'); renderPlan(); return; }
    draft.plan = { source: r.source, actions: (r.actions || []).slice(0, 5) };
    if (draft.plan.actions.length < 5) draft.plan.actions = fiveOf(draft.plan.actions, localPlan().actions);
    save(); renderPlan(); show('plan');
  }
  /** explore: after a pick (or "keep all three"), the five for that business */
  async function runPlan({ again = false } = {}) {
    const keep = again && planning && planHost.querySelector('conroy-thinking');
    stopPlanning();
    const local = localPlan();
    if (!keep) {
      draft.plan = null;
      renderPlan();
      show('plan');
    }
    wl.classList.add('is-reading');
    const my = { ctl: new AbortController(), quickT: 0 };
    planning = my;
    my.quickT = setTimeout(() => { if (planning === my) planHost.querySelector('[data-quick-plan]')?.removeAttribute('hidden'); }, keep ? 0 : 4000);
    const m = pickedMatch();
    const r = await ask({ system: systemPrompt(), input: planInput(draft, m, draft.read?.matches || []), json: true, business: false, signal: my.ctl.signal, tier: 'quick', timeout: 20000 });
    if (planning !== my) return;
    const tb = planHost.querySelector('conroy-thinking');
    if (tb) { tb.step = 2; await tb.done(); }
    if (planning !== my) return;
    clearTimeout(my.quickT); planning = null;
    const ai = r && typeof r === 'object' ? actionsFrom(r.actions) : [];
    finishPlan(ai.length ? { source: 'ai', actions: fiveOf(ai, local.actions) } : local);
  }
  function finishPlan(p) {
    wl.classList.remove('is-reading');
    draft.plan = p; save();
    renderPlan(); paintFoot();
    setMark('idle'); glint();
    ui.haptic(8);
    live.textContent = t('Your plan is ready.');
  }
  function renderPlan() {
    const p = draft.plan;
    if (!p && !draft.fiveAsked && !planning) { fiveCard(); return; }
    planLede.textContent = planLedeText();
    if (!p) {
      more.hidden = true;
      planHost.innerHTML = `
        <div class="card card--neural wl-read__card is-thinking" aria-busy="true">
          <div class="wl-read__skel">${ui.skeleton('text', 5)}</div>
          <button class="btn btn--quiet btn--sm wl-read__quick" type="button" data-quick-plan hidden>Use my quick plan instead</button>
        </div>`;
      // A12: the 88 px brain with the plan's real steps (the answers are read at once; then the Smart pick; then the order)
      planHost.firstElementChild.prepend(createThinking({ size: 'medium', px: 88, label: t('Making your plan…'), steps: STEPS.plan(), step: 1,
        slowAfter: 15, className: 'wl-read__tb', onRetry: () => runPlan({ again: true }) }));
      return paintFoot();
    }
    more.hidden = false;
    planHost.innerHTML = `
      <ol class="wl-acts" role="list">${p.actions.map((a, i) => {
    const tn = a.ai ? ' translate="no"' : '';
    return `
        <li class="wl-act" style="--i:${i}">
          <span class="wl-act__n" aria-hidden="true">${i + 1}</span>
          <div class="wl-act__body">
            <p class="wl-act__do"${tn}>${esc(a.ai ? a.do : t(a.do))}</p>
            ${a.result ? `<p class="wl-act__res">${icon('arrow-right', { size: 16 })}<span class="sr-only">Result: </span><span${tn}>${esc(a.ai ? a.result : t(a.result))}</span></p>` : ''}
          </div>
        </li>`;
  }).join('')}</ol>
      ${fiveBased()}
      <p class="wl-read__src">${icon('target', { size: 16 })}<span>${p.source === 'local' ? `<span>A quick plan made on this device.</span> ` : ''}<span>It becomes Conroy’s plan on your Home screen: To do, Doing, Done.</span></span></p>`;
    paintExtras();
    paintFoot();
  }
  function paintExtras() {
    extrasHost.innerHTML = draft.extras.map((x, i) => `
      <li class="wl-extra"><span class="wl-extra__ic" aria-hidden="true">${icon('check', { size: 16 })}</span><p class="wl-extra__t" id="wl-x${i}" translate="no">${esc(x)}</p>
        <button class="btn btn--icon btn--quiet wl-extra__x" type="button" data-x-remove="${i}" aria-label="Remove from my plan" aria-describedby="wl-x${i}">${icon('close')}</button></li>`).join('');
    extrasH.hidden = !draft.extras.length;
  }
  /** "Add to my plan": everything they typed, as one extra (no limit). quiet: on "Let's do it", so nothing typed is lost */
  function addExtra({ quiet = false } = {}) {
    const v = full(moreBox.value);
    if (!v) { if (!quiet) { moreBox.focus(); ui.announce(t('Type what you’d like me to do first.')); } return false; }
    draft.extras.push(v); draft.more = ''; moreBox.value = ''; grow(moreBox); save();
    paintExtras();
    if (!quiet) { extrasHost.lastElementChild?.classList.add('is-pop'); ui.announce(t('Added to your plan. I’m on it with you.')); moreBox.focus(); }
    return true;
  }
  root.querySelector('[data-add-extra]').addEventListener('click', () => addExtra(), { signal: ctx.signal });
  moreBox.addEventListener('input', () => { draft.more = moreBox.value; grow(moreBox); save(); }, { signal: ctx.signal });
  moreBox.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); addExtra(); } }, { signal: ctx.signal });
  extrasHost.addEventListener('click', e => {
    const b = e.target.closest('[data-x-remove]'); if (!b) return;
    const i = Number(b.dataset.xRemove);
    draft.extras.splice(i, 1); save(); paintExtras();
    ui.announce(t('Removed from your plan.'));
    (extrasHost.querySelector(`[data-x-remove="${Math.min(i, draft.extras.length - 1)}"]`) || moreBox).focus();
  }, { signal: ctx.signal });
  planHost.addEventListener('click', e => {
    if (!e.target.closest('[data-quick-plan]') || !planning) return;
    stopPlanning();
    finishPlan(localPlan());
  }, { signal: ctx.signal });
  function afterPlan() {
    if (!draft.plan) return;
    addExtra({ quiet: true });
    if (extraMode) return finish();
    show('here');
  }

  /* ---------------------------------------------------------------- 2 → 3 · CRM only: company · you · departments · people · plan */
  const C = draft.crm;
  const coIn = root.querySelector('#wl-co'), nameIn = root.querySelector('#wl-crm-name'), emailIn = root.querySelector('#wl-crm-email');
  function renderCompany() { coIn.value = C.company || ''; }
  function renderOwner() {
    nameIn.value = C.name || draft.acct.name || '';
    emailIn.value = C.email || draft.acct.email || '';
  }
  root.querySelectorAll('[data-crm-form]').forEach(f => {
    f.addEventListener('input', e => { const el = e.target; clearErr(el); if (el === coIn) C.company = el.value; if (el === nameIn) C.name = el.value; if (el === emailIn) C.email = el.value; save(); }, { signal: ctx.signal });
    f.addEventListener('submit', e => { e.preventDefault(); next.click(); }, { signal: ctx.signal });
    f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); next.click(); } }, { signal: ctx.signal });
  });
  function submitCompany() {
    C.company = clean(coIn.value).slice(0, 120);
    if (!C.company) return err('wl-co', t('Type your company’s name, so I can put it at the top of your CRM.'));
    save(); renderOwner(); show('owner');
  }
  function submitOwner() {
    C.name = clean(nameIn.value).slice(0, 80); C.email = clean(emailIn.value).slice(0, 160);
    if (!C.name) return err('wl-crm-name', t('Type your name.'));
    if (!accounts.validEmail(C.email)) return err('wl-crm-email', t('Type an email like name@example.com.'));
    save(); renderDepts(); show('depts');
  }

  // departments: suggested chips (toggle), "Name a department", every one renamable
  const dchips = root.querySelector('[data-dchips]'), dlist = root.querySelector('[data-dlist]'), dnone = root.querySelector('[data-dnone]');
  const dnew = root.querySelector('#wl-dnew'), deptsErr = root.querySelector('#wl-depts-e');
  // the suggested departments in the person's language (literal t('…') calls, so the extractor collects every one)
  const DEPT_T = { 'Sales': () => t('Sales'), 'Accounting': () => t('Accounting'), 'Customer service': () => t('Customer service'),
    'Operations': () => t('Operations'), 'Marketing': () => t('Marketing'), 'Human resources': () => t('Human resources') };
  const deptLabel = k => (DEPT_T[k] ? DEPT_T[k]() : t(k));
  const newDeptId = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  function renderDepts() {
    dchips.innerHTML = crm.SUGGESTED_DEPARTMENTS.map(k => { const on = C.depts.some(d => d.key === k); return `<button class="chip" type="button" data-dkey="${esc(k)}" aria-pressed="${on}">${icon(on ? 'check' : 'plus')}<span>${esc(deptLabel(k))}</span></button>`; }).join('');
    dlist.innerHTML = C.depts.map(d => `
      <li class="wl-drow">
        <input class="input wl-drow__name" id="wl-dn-${esc(d.id)}" value="${esc(d.name)}" maxlength="60" autocomplete="off" translate="no" data-dname="${esc(d.id)}" aria-label="${esc(t('Department name'))}">
        <button class="btn btn--icon btn--quiet wl-drow__x" type="button" data-dx="${esc(d.id)}" aria-label="${esc(t('Remove {name}', { name: d.name || t('Department') }))}">${icon('close')}</button>
      </li>`).join('');
    dnone.hidden = C.depts.length > 0;
  }
  function addDept(name, key = '') {
    const n = clean(name).slice(0, 60);
    if (!n) return null;
    const same = C.depts.find(d => d.name.toLowerCase() === n.toLowerCase());
    if (same) { ui.announce(t('{name} is already on your list.', { name: n })); root.querySelector(`#wl-dn-${same.id}`)?.focus(); return null; }
    const d = { id: newDeptId(), key, name: n, seats: 1 };
    C.depts.push(d); save();
    deptsErr.hidden = true;
    return d;
  }
  dchips.addEventListener('click', e => {
    const b = e.target.closest('[data-dkey]'); if (!b) return;
    const k = b.dataset.dkey, i = C.depts.findIndex(d => d.key === k);
    if (i >= 0) { const [d] = C.depts.splice(i, 1); save(); ui.announce(t('Removed {name}.', { name: d.name })); }
    else { const d = addDept(deptLabel(k), k); if (d) ui.announce(t('Added {name}.', { name: d.name })); }
    renderDepts();
    dchips.querySelector(`[data-dkey="${CSS.escape(k)}"]`)?.focus();
  }, { signal: ctx.signal });
  function addTyped() {
    const v = clean(dnew.value);
    if (!v) return err('wl-dnew', t('Type a name first.'));
    const d = addDept(v);
    if (!d) return;
    dnew.value = ''; clearErr(dnew);
    renderDepts();
    ui.announce(t('Added {name}.', { name: d.name }));
    dnew.focus();
  }
  root.querySelector('[data-dadd]').addEventListener('click', addTyped, { signal: ctx.signal });
  dnew.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addTyped(); } }, { signal: ctx.signal });
  dnew.addEventListener('input', () => clearErr(dnew), { signal: ctx.signal });
  dlist.addEventListener('input', e => {
    const el = e.target.closest('[data-dname]'); if (!el) return;
    const d = C.depts.find(x => x.id === el.dataset.dname); if (!d) return;
    d.name = el.value.replace(/\s+/g, ' ').slice(0, 60); save();
    clearErr(el); deptsErr.hidden = true;
    el.nextElementSibling?.setAttribute('aria-label', t('Remove {name}', { name: clean(d.name) || t('Department') }));
  }, { signal: ctx.signal });
  dlist.addEventListener('click', e => {
    const b = e.target.closest('[data-dx]'); if (!b) return;
    const i = C.depts.findIndex(d => d.id === b.dataset.dx); if (i < 0) return;
    const [d] = C.depts.splice(i, 1); save();
    renderDepts();
    ui.announce(t('Removed {name}.', { name: clean(d.name) || t('Department') }));
    const rows = dlist.querySelectorAll('[data-dx]');
    (rows[Math.min(i, rows.length - 1)] || dnew).focus();
  }, { signal: ctx.signal });
  function submitDepts() {
    C.depts.forEach(d => { d.name = clean(d.name); });
    if (!C.depts.length) { deptsErr.textContent = t('Pick or name at least one department.'); deptsErr.hidden = false; dchips.querySelector('.chip')?.focus(); return; }
    const blank = C.depts.find(d => !d.name);
    if (blank) { deptsErr.textContent = t('Every department needs a name.'); deptsErr.hidden = false; root.querySelector(`#wl-dn-${blank.id}`)?.focus(); return; }
    save(); renderSeats(); show('seats');
  }

  // people per department: a stepper (− number +), any number from 0 to 500
  const seatsHost = root.querySelector('[data-seats]'), seatSum = root.querySelector('[data-seat-sum]');
  const MAX_SEATS = 500;
  const people = () => C.depts.reduce((n, d) => n + (Number(d.seats) || 0), 0);
  function renderSeats() {
    seatsHost.innerHTML = C.depts.map(d => `
      <li class="wl-seat">
        <span class="wl-seat__name" id="wl-sn-${esc(d.id)}" translate="no">${esc(d.name)}</span>
        <div class="wl-step" role="group" aria-labelledby="wl-sn-${esc(d.id)}">
          <button class="wl-step__b" type="button" data-press data-sd="-1" data-sid="${esc(d.id)}" aria-label="${esc(t('One less person in {name}', { name: d.name }))}"${d.seats <= 0 ? ' disabled' : ''}>${icon('minus')}</button>
          <input class="wl-step__n tnum" type="number" inputmode="numeric" min="0" max="${MAX_SEATS}" step="1" value="${Number(d.seats) || 0}" data-sn="${esc(d.id)}" aria-label="${esc(t('People in {name}', { name: d.name }))}">
          <button class="wl-step__b" type="button" data-press data-sd="1" data-sid="${esc(d.id)}" aria-label="${esc(t('One more person in {name}', { name: d.name }))}"${d.seats >= MAX_SEATS ? ' disabled' : ''}>${icon('plus')}</button>
        </div>
      </li>`).join('');
    paintSum();
  }
  const seatPrice = root.querySelector('[data-seat-price]');
  const usd$ = n => money(n, 'USD');
  function paintSum() {
    const n = people();
    seatSum.textContent = n === 1 ? t('1 person with access, plus you.') : t('{n} people with access, plus you.', { n });
    // the live total (Part C, C.3): you + everyone counted here, once they have all joined
    const total = usd$(crm.priceFor({ people: 1 + n, clientCompanies: C.clients }));
    seatPrice.textContent = n ? t('{total} a month when everyone has joined', { total }) : t('{amount} a month', { amount: total });
  }
  function setSeats(id, v, { input = null } = {}) {
    const d = C.depts.find(x => x.id === id); if (!d) return;
    d.seats = Math.max(0, Math.min(MAX_SEATS, Math.floor(Number(v) || 0)));
    save();
    const row = seatsHost.querySelector(`[data-sn="${CSS.escape(id)}"]`)?.closest('.wl-step');
    if (row) {
      const box = row.querySelector('[data-sn]');
      if (box !== input) box.value = d.seats;
      row.querySelector('[data-sd="-1"]').disabled = d.seats <= 0;
      row.querySelector('[data-sd="1"]').disabled = d.seats >= MAX_SEATS;
    }
    paintSum();
  }
  seatsHost.addEventListener('click', e => {
    const b = e.target.closest('[data-sd]'); if (!b || b.disabled) return;
    const d = C.depts.find(x => x.id === b.dataset.sid); if (!d) return;
    setSeats(d.id, (Number(d.seats) || 0) + Number(b.dataset.sd));
    if (b.disabled) b.parentElement.querySelector('[data-sn]')?.focus();
  }, { signal: ctx.signal });
  seatsHost.addEventListener('input', e => {
    const el = e.target.closest('[data-sn]'); if (!el) return;
    if (el.value === '') return;                     // mid-typing: settle on blur
    setSeats(el.dataset.sn, el.value, { input: el });
  }, { signal: ctx.signal });
  seatsHost.addEventListener('change', e => { const el = e.target.closest('[data-sn]'); if (el) setSeats(el.dataset.sn, el.value); }, { signal: ctx.signal });
  function submitSeats() {
    seatsHost.querySelectorAll('[data-sn]').forEach(el => setSeats(el.dataset.sn, el.value));
    renderEnterprise(); show('enterprise');
  }

  // YOUR PLAN. (Part C, decided 23 December 2026): the business price, each extra person, each 10 client companies (all from
  // js/crm.js); your team; the client-company stepper; the bill, its sum and the total change live as the number changes
  const entHost = root.querySelector('[data-ent]'), entNotes = root.querySelector('[data-ent-notes]'), entLive = root.querySelector('[data-ent-live]');
  const amt = n => `<bdi translate="no">${esc(usd$(n))}</bdi>`;
  const MAX_CC = crm.MAX_CLIENT_COMPANIES;
  const wholeCC = v => Math.max(0, Math.min(MAX_CC, Math.floor(Number(v) || 0)));
  C.clients = wholeCC(C.clients);
  /** the bill for this draft: you + every place counted on the people step (none named yet), and the client companies */
  const draftBill = () => crm.billFor({ people: 1, open: people(), clientCompanies: C.clients });
  function renderEnterprise() {
    const W = crm.priceWords(), b = draftBill();
    if (entLive) entLive.textContent = '';                  // a fresh visit to the step says nothing until something changes
    entHost.innerHTML = `
      <div class="wl-ent__head">
        <p class="eyebrow eyebrow--neural">${esc(t('CRM & Accounting'))}</p>
        <p class="wl-ent__co" translate="no">${esc(C.company)}</p>
      </div>
      <ul class="wl-ent__prices" role="list">
        <li><p class="wl-ent__price"><span class="wl-ent__amt tnum">${amt(b.business)}</span><span class="wl-ent__per">${esc(t('a month for your business'))}</span></p>
          <p class="wl-ent__sub">${esc(W.allowance)}</p></li>
        <li><p class="wl-ent__price"><span class="wl-ent__amt wl-ent__amt--sm tnum">${amt(crm.EXTRA_PERSON_USD)}</span><span class="wl-ent__per">${esc(t('a month for each extra person'))}</span></p>
          <p class="wl-ent__sub">${esc(W.person)}</p></li>
        <li><p class="wl-ent__price"><span class="wl-ent__amt wl-ent__amt--sm tnum">${amt(crm.CLIENT_BLOCK_USD)}</span><span class="wl-ent__per">${esc(t('a month for each 10 client companies'))}</span></p>
          <p class="wl-ent__sub">${esc(W.clients)}</p></li>
      </ul>
      <div class="wl-ent__team">
        <p class="wl-ent__h" id="wl-ent-team">${esc(t('Your team'))}</p>
        <button class="wl-ent__change" type="button" data-back="seats">${esc(t('Change'))}</button>
      </div>
      <ul class="wl-ent__rows" role="list" aria-labelledby="wl-ent-team">
        <li><span>${esc(t('You (owner)'))}</span><span>${esc(t('Included'))}</span></li>
        ${C.depts.map(d => { const n = Number(d.seats) || 0; return `<li><span translate="no">${esc(d.name)}</span><span class="tnum">${esc(n === 1 ? t('1 person') : n ? t('{n} people', { n }) : t('No one yet'))}</span></li>`; }).join('')}
      </ul>
      <div class="wl-ent__cc">
        <p class="label wl-ent__cc-l" id="wl-cc-l">${esc(t('Do you keep books or file taxes for other companies?'))}</p>
        <div class="wl-ent__cc-row">
          <div class="wl-step" role="group" aria-labelledby="wl-cc-l">
            <button class="wl-step__b" type="button" data-press data-cd="-1" aria-label="${esc(t('One less client company'))}"${C.clients <= 0 ? ' disabled' : ''}>${icon('minus')}</button>
            <input class="wl-step__n wl-step__n--wide tnum" type="number" inputmode="numeric" min="0" max="${MAX_CC}" step="1" value="${C.clients}" data-cn aria-label="${esc(t('Client companies'))}">
            <button class="wl-step__b" type="button" data-press data-cd="1" aria-label="${esc(t('One more client company'))}"${C.clients >= MAX_CC ? ' disabled' : ''}>${icon('plus')}</button>
          </div>
          <span class="wl-ent__cc-unit" data-cc-unit>${esc(C.clients === 1 ? t('client company') : t('client companies'))}</span>
        </div>
        <p class="wl-ent__hint">${esc(W.tens)}</p>
        <p class="wl-ent__hint">${esc(W.folders)}</p>
      </div>
      <div data-ent-bill></div>`;
    paintEntBill();
    entNotes.innerHTML = [[W.departments, 'users'], [W.cloudNote, 'cloud'], [W.billing, 'info'],
      // the owner, 23 December 2026: "No the CRM doesn't get a storefront"
      [t("The CRM plan doesn't include the Storefront."), 'info'],
      [t('Nothing is charged in this preview. In the real app each person signs in with their own email and password, and the server decides what they can see.'), 'shield'],
      [t("Not sure what to choose? Ask me. I'm here for you."), 'chat']]
      .filter(([x]) => x).map(([x, ic]) => `<p class="wl-note">${icon(ic, { size: 16 })}<span>${esc(x)}</span></p>`).join('');
  }
  /** the bill lines, the sum and the total (and "Today that is …" while places wait for a name): live, without touching the stepper.
   *  The bill is repainted whole, so it is not itself a live region: with { say: true } (a change on the stepper) the one
   *  live region made with the step, [data-ent-live], gets the counted line and the totals, so a screen reader hears
   *  them (review W-2: a region that is replaced on every change is never announced) */
  function paintEntBill({ say = false } = {}) {
    const host = entHost.querySelector('[data-ent-bill]'); if (!host) return;
    const b = draftBill(), extra = b.extra + b.open, today = crm.priceFor({ people: 1, clientCompanies: C.clients });
    // with nobody waiting to join (a business of one), the total is simply the monthly price
    const sumLine = b.open ? t('{amount} a month when everyone has joined', { amount: usd$(b.planned) }) : t('{amount} a month', { amount: usd$(b.planned) });
    const rows = [[t('Your business'), b.business], ...(extra ? [[crm.extraLine(extra), extra * crm.EXTRA_PERSON_USD]] : []),
      ...(b.blocks ? [[crm.clientsLine(C.clients), b.blocks * crm.CLIENT_BLOCK_USD]] : [])];
    host.innerHTML = `
      <ul class="wl-ent__bill" role="list">${rows.map(([l, n]) => `<li><span>${esc(l)}</span><span class="tnum">${amt(n)}</span></li>`).join('')}</ul>
      <div class="wl-ent__total">
        <span class="wl-ent__calc tnum"><bdi dir="ltr" translate="no">${esc(crm.calcText(b, { planned: true }))}</bdi></span>
        <strong class="wl-ent__sum tnum">${esc(sumLine)}</strong>
        ${b.open ? `<p class="wl-ent__today">${esc(t('You pay only for people who have joined. Today that is {amount} a month.', { amount: usd$(today) }))}</p>` : ''}
      </div>`;
    const unit = entHost.querySelector('[data-cc-unit]');
    if (unit) unit.textContent = C.clients === 1 ? t('client company') : t('client companies');
    if (say && entLive) entLive.textContent = crm.spoken([crm.clientsLine(C.clients), sumLine,
      b.open ? t('You pay only for people who have joined. Today that is {amount} a month.', { amount: usd$(today) }) : '']);
  }
  function setClients(v, { input = null } = {}) {
    C.clients = wholeCC(v); save();
    const box = entHost.querySelector('[data-cn]');
    if (box && box !== input) box.value = C.clients;
    const less = entHost.querySelector('[data-cd="-1"]'), more = entHost.querySelector('[data-cd="1"]');
    if (less) less.disabled = C.clients <= 0;
    if (more) more.disabled = C.clients >= MAX_CC;
    paintEntBill({ say: true });
  }
  entHost.addEventListener('click', e => {
    const b = e.target.closest('[data-cd]');
    if (b && !b.disabled) { setClients(C.clients + Number(b.dataset.cd)); if (b.disabled) entHost.querySelector('[data-cn]')?.focus(); return; }
    if (e.target.closest('[data-back="seats"]')) { renderSeats(); show('seats', { dir: -1 }); }
  }, { signal: ctx.signal });
  entHost.addEventListener('input', e => {
    const el = e.target.closest('[data-cn]'); if (!el || el.value === '') return;      // mid-typing: settle on blur
    setClients(el.value, { input: el });
  }, { signal: ctx.signal });
  entHost.addEventListener('change', e => { const el = e.target.closest('[data-cn]'); if (el) setClients(el.value); }, { signal: ctx.signal });
  entHost.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('[data-cn]')) { e.preventDefault(); setClients(e.target.value); } }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- 3 · here: Face ID / fingerprint */
  const ulBtn = root.querySelector('[data-unlock]'), ulTitle = root.querySelector('#wl-ul-t'), ulSub = root.querySelector('#wl-ul-s'), ulIc = root.querySelector('[data-unlock-ic]');
  let ul = { available: false, label: deviceLabel(), message: '' };
  const ulDefault = () => (ul.available ? t('Open the app faster next time.') : t('Works in the installed app on your phone.'));
  function paintUnlock(msg) {
    const label = friendlyLabel(ul.label);          // the same words as Account › Security (js/unlock.js)
    ulTitle.textContent = t('Unlock with {label}', { label: labelText(label) });
    ulIc.innerHTML = icon(label === 'Face ID' ? 'face-id' : 'fingerprint');
    const on = unlockIsOn();
    ulBtn.setAttribute('aria-checked', String(on));
    ulBtn.setAttribute('aria-disabled', String(!ul.available && !on));
    ulSub.textContent = msg || (on ? t('On for this device.') : ulDefault());
  }
  paintUnlock();
  if (!extraMode) unlockSupport().then(s => { if (!root.isConnected) return; ul = s; paintUnlock(); }).catch(() => {});
  ulBtn.addEventListener('click', async () => {
    if (ulBtn.getAttribute('aria-busy') === 'true') return;
    if (unlockIsOn()) { unlockDisable(); paintUnlock(t('Off. You can switch it on any time in Account.')); return; }
    if (!ul.available) { paintUnlock(ulDefault()); ui.announce(ulDefault()); return; }
    // A14: the wait is on the person (the phone's own prompt): the calm idle emblem with the words, never a pulse (TB-4)
    ulBtn.setAttribute('aria-busy', 'true');
    ulSub.replaceChildren(idleWait({ label: t('Follow the prompt on your phone'), announce: 'off' }));
    const r = await unlockEnable();
    ulBtn.removeAttribute('aria-busy');
    if (!root.isConnected) return;
    paintUnlock(r.ok ? t('On. Next time, {label} opens the app.', { label: labelText(friendlyLabel(r.label || ul.label)) }) : t(r.message));
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- 3 · how did you hear about us? (docs/CHANGES-2026-12-26.md) */
  const heardBox = root.querySelector('[data-heard-other]'), heardIn = root.querySelector('#wl-heard-other');
  const heardRadios = [...root.querySelectorAll('input[name="wl-heard"]')];
  heardIn.value = draft.heardUI.other;
  /** the panel as the draft has it: the choice, the "Other" box (shown only for Other), the foot. The box sits in the
   *  radio group right after the Other row; when a choice opens it, a polite line says so too, so a screen-reader user
   *  who chose Other with the arrow keys knows the optional box is there (review P6). */
  function paintHeard({ said = false } = {}) {
    heardRadios.forEach(r => { r.checked = r.value === draft.heardUI.pick; });
    const was = !heardBox.hidden;
    heardBox.hidden = draft.heardUI.pick !== 'other';
    if (said && !was && !heardBox.hidden) ui.announce(`${t('Where did you hear about us?')} ${t('(optional)')}`);
    if (heardIn.value !== draft.heardUI.other) heardIn.value = draft.heardUI.other;
    if (cur === 'heard') paintFoot();
  }
  /** the labels are built in the language in use (brand names kept), so a new language builds them again */
  function paintHeardLabels() { root.querySelectorAll('[data-heard]').forEach(l => { const o = HEARD.find(x => x.id === l.dataset.heard); const tx = l.querySelector('[data-heard-t]'); if (o && tx) tx.innerHTML = heardLabel(o, esc); }); }
  function goHeard(o = {}) { paintHeard(); show('heard', o); }
  root.querySelector('.wl-heard').addEventListener('change', e => {
    const r = e.target.closest('input[name="wl-heard"]'); if (!r || !HEARD_IDS.has(r.value)) return;
    draft.heardUI.pick = r.value; save();
    paintHeard({ said: true });
  }, { signal: ctx.signal });
  /** at most 80 characters, counted as the server counts them (code points: 80 emoji fit, never half of one; the box's
   *  maxlength only stops a flood, as it counts UTF-16 units). Over 80, what was just typed or pasted (before the caret)
   *  is cut, so the words already there stay; never while an input method is still composing. */
  function clipHeardIn() {
    const v = heardIn.value;
    if ([...v].length <= HEARD_OTHER_MAX) return v;
    const at = heardIn.selectionEnd ?? v.length;
    let before = [...v.slice(0, at)], after = [...v.slice(at)];
    const over = before.length + after.length - HEARD_OTHER_MAX;
    before = before.slice(0, Math.max(0, before.length - over));
    after = after.slice(0, HEARD_OTHER_MAX - before.length);
    const head = before.join('');
    heardIn.value = head + after.join('');
    try { heardIn.setSelectionRange(head.length, head.length); } catch (e) {}
    return heardIn.value;
  }
  const keepHeardIn = () => { draft.heardUI.other = heardClip(clipHeardIn()); save(); };
  heardIn.addEventListener('input', e => { if (!e.isComposing) keepHeardIn(); }, { signal: ctx.signal });
  heardIn.addEventListener('compositionend', keepHeardIn, { signal: ctx.signal });
  heardIn.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submitHeard(); } }, { signal: ctx.signal });
  /** Continue (a choice) or the quiet Skip: kept in the draft (it joins the new profile at the end). This device remembers
   *  it was asked only once the business is added (finish), the preview's stand-in for "the sign-up succeeded" (review
   *  P4): someone who goes Back and leaves by Skip to the sample is not marked as asked. Nothing is sent from the preview
   *  (the panel's own "Demo: …" line says so, in place of a toast that would sit over the PIN pad); the real app sends it
   *  with the sign-up. */
  function submitHeard({ skipped = false } = {}) {
    if (!skipped && !HEARD_IDS.has(draft.heardUI.pick)) return;          // Continue waits for a choice
    const at = new Date().toISOString();
    if (skipped) draft.heardUI = { pick: '', other: '' };
    draft.heard = heardRecord(skipped ? { skipped: true, at } : { source: draft.heardUI.pick, other: draft.heardUI.other, at });
    save();
    if (draft.path === 'crm') return pwStep() ? goPassword() : finish();
    return pinStep() ? goPin() : finish();
  }
  heardSkip?.addEventListener('click', () => { if (cur === 'heard') submitHeard({ skipped: true }); }, { signal: ctx.signal });
  /** for the new profile: the answer from this run, checked again (first run only) */
  const heardFor = () => { const h = !extraMode && heardRecord(draft.heard); return h ? { heard: h } : {}; };

  /* ---------------------------------------------------------------- 3 · one more thing: the app PIN (CHANGES 0.11) */
  const pinHost = root.querySelector('[data-pin-host]');
  let pad = null, chooser = null, newPin = '';
  ctx.onCleanup(() => pad?.destroy());
  /** 'first' | 'again': the pad · 'email': "Your email, for PIN resets" · 'off': this browser can't keep a PIN */
  function renderPin(at = 'first') {
    pad?.destroy(); pad = null; chooser = null;
    if (!pin.available()) {
      pinAt = 'off';
      pinHost.innerHTML = `<p class="wl-pin__note">${icon('info')}<span>${esc(t(pin.UNAVAILABLE_MESSAGE))}</span></p>`;
      return paintFoot();
    }
    if (at === 'email') {
      pinAt = 'email';
      pinHost.innerHTML = `<form class="wl-pin__email" novalidate>
          <p class="wl-pin__ok">${icon('check-circle')}<span>Your PIN matches.</span></p>
          ${pinEmailField('wl-pin-email')}
          <p class="pin__msg" role="status" aria-live="polite"></p>
        </form>`;
      const f = pinHost.querySelector('form');
      if (draft.path === 'crm' && accounts.validEmail(C.email)) pinHost.querySelector('input').value = C.email;   // the email they just gave
      f.addEventListener('submit', e => { e.preventDefault(); savePin(); });
      requestAnimationFrame(() => pinHost.querySelector('input')?.focus({ preventScroll: true }));
      return paintFoot();
    }
    pinAt = 'first'; newPin = '';
    pinHost.innerHTML = '';
    pad = pinPad({ label: () => t('Create your app PIN') });
    pinHost.appendChild(pad.el);
    chooser = pinChooser(pad, {
      onStep: step => { pinAt = step; paintFoot(); },
      onDone: v => { newPin = v; pad.success(); setTimeout(() => { if (root.isConnected && cur === 'pin') renderPin('email'); }, ctx.reduceMotion ? 0 : 260); },
    });
    paintFoot();
  }
  let saving = false;
  async function savePin() {
    if (saving) return;
    const input = pinHost.querySelector('input'), msg = pinHost.querySelector('.pin__msg');
    if (!newPin) return renderPin('first');
    if (!pin.validEmail(input?.value)) {
      msg.textContent = t('Type an email like name@example.com.'); msg.dataset.tone = 'bad';
      input?.focus(); return;
    }
    saving = true;
    const r = await withThinking(pin.set(newPin, { email: input.value }), { host: next, label: t('Saving…'), swap: nextLabel });   // A15
    saving = false;
    if (!root.isConnected) return;
    if (!r.ok) { msg.textContent = t(r.message || "That didn't work. Try again."); msg.dataset.tone = 'bad'; return; }
    newPin = '';
    finish({ pinOn: true });
  }
  /** The PIN step: on a short phone, scroll so the whole pad (down to 0 and Delete) is on screen, the card's top still in view. */
  function goPin() {
    renderPin('first'); show('pin');
    requestAnimationFrame(() => {
      if (!root.isConnected || cur !== 'pin') return;
      const keys = pinHost.querySelector('.pin__keys'); if (!keys) return;
      const foot = root.querySelector('.wl__foot');
      const footH = foot && getComputedStyle(foot).position === 'sticky' ? foot.offsetHeight : 0;
      const over = keys.getBoundingClientRect().bottom + 12 - (innerHeight - footH);
      const room = pinHost.getBoundingClientRect().top - 8;
      if (over > 0 && room > 0) window.scrollBy(0, Math.min(over, room));
    });
  }
  // a physical keyboard types the PIN (digits and Backspace), unless the person is typing in a field
  document.addEventListener('keydown', e => {
    if (cur !== 'pin' || !pad || pinAt === 'email' || e.target.closest?.('input,textarea,select,[contenteditable="true"]')) return;
    if (document.querySelector('.sheet-layer, #lock')) return;
    pad.handleKey(e);
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- 3 · CRM only: create your password (docs/CHANGES-2026-12-13.md) */
  const pwHost = root.querySelector('[data-pw-host]');
  let pwBox = null, pwOff = false, pwSaving = false;
  ctx.onCleanup(() => pwBox?.destroy());
  // the names typed here, and those the account already has (its name, its businesses' owners and CRM companies)
  const pwNames = () => [...new Set([C.company, C.name, draft.acct.name, ...(pwTarget() ? password.namesFor(pwTarget()) : [])])].filter(Boolean);
  function renderPassword() {
    pwBox?.destroy(); pwBox = null;
    pwOff = !password.available();
    // where the browser keeps nothing, the line about the password would contradict the one that follows: only that one
    const lede = panels.password.querySelector('.wl__lede'); if (lede) lede.hidden = pwOff;
    if (pwOff) {
      pwHost.innerHTML = `<p class="wl-pin__note">${icon('info')}<span>${esc(t(password.UNAVAILABLE_MESSAGE))}</span></p>`;
      return paintFoot();
    }
    pwHost.innerHTML = '';
    pwBox = passwordBox({ mode: 'new', email: clean(C.email), names: pwNames });
    pwHost.appendChild(pwBox.el);
    paintFoot();
  }
  function goPassword() {
    renderPassword();
    // with a keyboard and a mouse (a computer), straight into the box; on a phone the heading, so the keyboard waits
    const fine = matchMedia('(pointer: fine)').matches;
    show('password', { focus: !fine || !pwBox });
    if (fine && pwBox) pwBox.focus();
  }
  pwHost.addEventListener('submit', e => { e.preventDefault(); savePassword(); }, { signal: ctx.signal });
  /** Check the rules, make the hash (600,000 rounds: a moment), then finish: the hash is kept with the new account. */
  async function savePassword() {
    if (pwSaving) return;
    if (pwOff || !pwBox) return finish();
    const c = pwBox.check();
    if (!c.ok) { pwBox.tried(); pwBox.say(t(c.message), 'bad'); pwBox.focus(); return; }
    pwSaving = true; pwBox.busy(true); next.classList.add('is-busy');
    const prep = await withThinking(password.prepare(pwBox.value, { names: pwNames() }), { host: next, label: t('Saving…'), swap: nextLabel });   // A16 (the welcome mark stays idle)
    pwSaving = false; next.classList.remove('is-busy');
    if (!root.isConnected || !pwBox) return;
    pwBox.busy(false);
    if (!prep.ok) {
      if (prep.code === 'storage') { renderPassword(); return; }
      pwBox.tried(); pwBox.say(t(prep.message || "That didn't work. Try again."), 'bad'); pwBox.focus(); return;
    }
    pwBox.hide();
    finish({ pw: prep });
  }

  /* ---------------------------------------------------------------- finish: the new business becomes active */
  /** the plan for the profile: five actions (in the person's language) + their extras, all 'todo' */
  function planFor() {
    const p = draft.plan || localPlan();
    const say = (a, k) => (a.ai ? a[k] : t(a[k]));
    return {
      actions: p.actions.slice(0, 5).map((a, i) => ({ id: `a${i + 1}`, do: say(a, 'do'), result: a.result ? say(a, 'result') : '', status: 'todo' })),
      extras: draft.extras.map((x, i) => ({ id: `x${i + 1}`, text: x, status: 'todo' })),
      madeAt: new Date().toISOString(),
    };
  }
  function profile() {
    const r = draft.read || localRead(draft);
    const owner = clean(draft.owner).slice(0, 60);
    const code = getCountry();
    const plan = planFor();
    const dos = plan.actions.map(a => a.do);
    // everything they wrote, whole (paragraphs kept): Account's "In their words" and every Conroy prompt read it
    const ind = clean(draft.industry);
    const about = [full(draft.path === 'explore' ? draft.love : draft.does), ind.length > 80 ? `${t('Industry')}: ${ind}` : ''].filter(Boolean).join('\n\n');
    // the five-things card's business answers are kept as facts, so Conroy never asks them again (round 5 part B)
    const facts = {};
    Object.entries(draft.five || {}).forEach(([k, a]) => { if (a && a !== 'SKIPPED' && AQ.BANK[k]?.scope === 'B') facts[k] = { value: String(a.value).slice(0, 400), id: a.id || '', at: new Date().toISOString() }; });
    const base = { owner: owner || undefined, about, country: code, currency: countryInfo(code).currency, plan, facts,
      countryFrom: hasChosenCountry() ? 'chosen' : 'guess' };
    if (draft.path === 'explore') {
      const m = typeof draft.pick === 'number' ? r.matches[draft.pick] : null;
      if (m) {
        return { ...base, name: m.name, nameFrom: 'idea', stage: 'starting', does: m.name, industry: m.industry,
          ai: { summary: m.why, focus: dos.slice(0, 3), firstSteps: [m.firstStep, ...dos].filter(Boolean).slice(0, 3), matches: [m, ...r.matches.filter(x => x !== m)].map(({ name, why, firstStep }) => ({ name, why, firstStep })) } };
      }
      return { ...base, name: owner ? t('{name}’s next business', { name: owner }) : '', nameFrom: 'default', stage: 'exploring', does: '', industry: '',
        ai: { summary: r.summary, focus: [], firstSteps: [], matches: r.matches.map(({ name, why, firstStep }) => ({ name, why, firstStep })) } };
    }
    const stage = draft.path === 'start' ? 'starting' : 'running';
    const industry = ind || r.industry;
    // no name given: a working name from their idea, else from the industry, else a default one (with their name if we have it)
    const typed = clean(draft.name);
    const indName = clean(industry).replace(/[.!]+$/, '');
    // B24: a working name only when they asked for one ("Not yet, suggest one"); otherwise the default name, never a made-up one
    const work = typed || draft.nameChoice !== 'suggest' ? '' : workingName(draft.does) || (indName && words(indName) <= 4 && indName.length <= 32 ? ucfirst(t('{thing} business', { thing: lcfirst(indName) })) : '');
    const name = typed || work || (owner ? (stage === 'starting' ? t('{name}’s new business', { name: owner }) : t('{name}’s business', { name: owner })) : '');
    const nameFrom = typed ? 'owner' : work ? 'idea' : 'default';
    // product: what they sell, read from their words ("I want to start a candle business" → "candles"; '' when unclear):
    // Conroy's sales drafts use it, or [WHAT YOU SELL], never their first sentence (js/advice.js productPhrase)
    return { ...base, name, nameFrom, stage, does: shortLine(draft.does), product: productPhrase(draft.does), industry,
      ai: { summary: r.summary, focus: dos.slice(0, 3), firstSteps: stage === 'starting' ? dos.slice(0, 3) : [], matches: [] } };
  }
  /** CRM only: the business (kind 'crm', the company's name) and its CRM; the account gets the owner's email if it has none. */
  function finishCRM(acc) {
    const code = getCountry(), cur$ = countryInfo(code).currency;
    const p = business.add({ kind: 'crm', name: C.company, nameFrom: 'owner', stage: 'running', owner: C.name || undefined, does: '', industry: '', about: '',
      country: code, currency: cur$, ...heardFor(), ...(acc ? { accountId: acc.id } : {}) });
    crm.create({ businessId: p.id, company: C.company, owner: { name: C.name, email: C.email }, departments: C.depts.map(d => ({ name: clean(d.name), seats: Number(d.seats) || 0 })),
      clientCompanies: wholeCC(C.clients), country: code, currency: cur$ });
    if (!acc) {
      try { const a = accounts.current(); if (a && !a.email && accounts.validEmail(C.email)) accounts.update(a.id, { email: C.email, name: a.name || C.name }); } catch (e) {}
    }
    return p;
  }
  function goBack() {
    if (cameFrom && history.length > 1) {
      const h0 = location.hash;
      history.back();
      setTimeout(() => { if (location.hash === h0) ctx.navigate(cameFrom); }, 400);      // nothing to go back to: go there instead
    } else ctx.navigate('#home');
  }
  function finish({ pinOn = false, pw = null } = {}) {
    if (!draft.path) return goSample();
    stopReading(); stopPlanning();
    const isCRM = draft.path === 'crm';
    // "Open another account": the account is opened now (Cancel before this point leaves nothing behind). An email that
    // already has an account here: only into that account once it is the one in use, opened with its own lock
    // (submitAcct asked for it); else nothing is added and the email step says why.
    let acc = null, created = false;
    if (acctMode && accounts.validEmail(draft.acct.email)) {
      const known = knownAccount(draft.acct.email);
      if (known) {
        if (!openedHere(known)) { show('acct', { dir: -1 }); notOpened(); return; }
        acc = known;
      } else {
        try { acc = accounts.add({ email: draft.acct.email, name: draft.acct.name || (isCRM ? C.name : clean(draft.owner)), kind: isCRM ? 'crm' : 'business' }); } catch (e) { acc = null; }
        created = !!acc;
      }
    }
    const p = isCRM ? finishCRM(acc) : business.add({ ...profile(), ...heardFor(), ...(acc ? { accountId: acc.id } : {}) });   // stored, and active
    // "How did you hear about us?": now that the business is added (the sign-up, in the real app), this device was asked
    { const h = heardFor().heard; if (h) ui.store.set(HEARD_KEY, { at: h.at, skipped: !!h.skipped }); }
    // the CRM account's password (its hash), in the same task as the account and the business, so the lock that
    // watches for another account (js/lock.js watchLock) finds it already set and opened. Only for the account just
    // made, or the account in use opened with its own lock that has no password yet: never one that exists elsewhere.
    const pwId = acc ? acc.id : accounts.current().id;
    const mayStore = created || (pwId === accounts.current().id && !needsLockNow() && !password.isSet(pwId));
    const pwOn = isCRM && !!pw && mayStore && password.store(pw, { accountId: pwId, email: clean(C.email) });
    rememberOnboarding(p);
    // the five-things answers go into Conroy's Brain too, like every card's (B-07): "Saved to Conroy's Brain", with Undo
    const fiveSaved = !isCRM && draft.five && Object.values(draft.five).some(a => a && a !== 'SKIPPED')
      ? AQ.save(p, draft.five, { job: 'plan.five_things', keys: FIVE_KEYS(), vars: {} }) : null;
    ui.store.remove(DRAFT);
    draft.path = ''; draft.acct.email = '';          // the cleanup must not save it again
    glint(); ui.haptic([10, 40, 16]);
    if (isCRM) {
      ui.toast(pwOn ? t('Your CRM is ready, and your password is set.') : t('Your CRM for {company} is ready.', { company: p.name }), { tone: 'success', icon: 'check' });
      return ctx.navigate('#crm');
    }
    if (addMode) {
      ui.toast(t('Added {name}. It’s your active business now.', { name: p.name }), { tone: 'success', icon: 'check' });
      AQ.savedToast(p, fiveSaved);
      return goBack();
    }
    if (acctMode) ui.toast(created ? t('Your new account is open: {email}', { email: acc?.email || '' }) : t('Added {name}. It’s your active business now.', { name: p.name }), { tone: 'success', icon: 'check' });
    else if (pinOn) ui.toast(t('Your app PIN is on.'), { tone: 'success', icon: 'lock' });
    AQ.savedToast(p, fiveSaved);                    // toasts stack: "Saved to Conroy's Brain" (with Undo) shows as well
    ctx.navigate('#home');
  }
  /** CHANGES §10: what the person told Conroy here becomes the first things in Conroy's Brain (their own words, all of them:
   *  a long answer is kept in parts, never cut). */
  function rememberOnboarding(p) {
    try {
      if (!p || !brain.isOn()) return;
      const src = { kind: 'onboarding', label: 'Onboarding' };
      const say = (topic, title, text) => { text = clean(text); if (text) brain.remember({ businessId: p.id, topic, title, text, source: src }); };
      const sayAll = (topic, title, text) => {                     // brain notes hold ~600 characters: split at sentences, keep all
        const parts = chunks(text, 560);
        parts.forEach((x, i) => say(topic, parts.length > 1 ? t('{title}, part {n}', { title, n: i + 1 }) : title, x));
      };
      const owner = clean(draft.owner);
      if (draft.path === 'crm') {
        say('about', t('Your company'), C.company);
        if (C.depts.length) say('about', t('Departments'), C.depts.map(d => `${clean(d.name)} (${Number(d.seats) || 0})`).join(', '));
        if (C.name) say('preferences', t('Your name'), C.name);
        return;
      }
      const plan = planFor();
      if (draft.path === 'explore') {
        sayAll('about', t('What you love to do'), draft.love);
        const r = draft.read || localRead(draft);
        const m = typeof draft.pick === 'number' ? r.matches[draft.pick] : null;
        if (m) say('goals', t('Start {name}', { name: m.name }), [t('You picked {name} from my three matches.', { name: m.name }), m.firstStep ? t('First small step: {step}', { step: m.firstStep }) : ''].filter(Boolean).join(' '));
        (r.matches || []).filter(x => x !== m && x.name).forEach(x => say('ideas', x.name, x.why || x.name));
      } else {
        sayAll('about', draft.path === 'start' ? t('Your idea') : t('What the business does'), draft.does);
        if (clean(draft.industry)) say('about', t('Industry'), draft.industry);
        // "I want to start a candle business" → "You want to start a candle business." (the same phrasing as the read-back)
        if (draft.path === 'start') say('goals', t('Start the business'), localRead(draft).summary);
      }
      // Conroy's plan (what Home and the first chat show) is remembered too
      say('goals', t('Conroy’s five actions'), plan.actions.map(a => `${a.do}${a.result ? ` → ${a.result}` : ''}`).join('; '));
      plan.extras.forEach(x => sayAll('goals', t('You also asked me to'), x.text));
      if (clean(p.name)) say('about', t('Business name'), p.name);
      if (owner) say('preferences', t('Your name'), t('Call you {name}.', { name: owner }));
    } catch (e) {}
  }
  function goSample() {
    if (!business.get('sample')) business.restoreSample({ activate: true });
    else business.setActive('sample');
  }

  /* ---------------------------------------------------------------- the foot + the top bar */
  next.addEventListener('click', () => {
    if (next.disabled) return;
    if (cur === 'hello') return show('where');
    if (cur === 'acct') return submitAcct();
    if (cur === 'tell') return submitTell();
    if (cur === 'read') { if (draft.read) goPlan(); return; }
    if (cur === 'plan') return afterPlan();
    if (cur === 'company') return submitCompany();
    if (cur === 'owner') return submitOwner();
    if (cur === 'depts') return submitDepts();
    if (cur === 'seats') return submitSeats();
    if (cur === 'enterprise') return heardStep() ? goHeard() : pwStep() ? goPassword() : finish();
    if (cur === 'password') return pwHost.requestSubmit();     // a real submit, so every browser offers to save the password
    if (cur === 'here') return heardStep() ? goHeard() : pinStep() ? goPin() : finish();
    if (cur === 'heard') return submitHeard();
    if (cur === 'pin') return pinAt === 'email' ? savePin() : finish();
  }, { signal: ctx.signal });
  back.addEventListener('click', () => {
    const b = { dir: -1 };
    if (cur === 'where') return acctMode ? show('acct', b) : addMode ? goBack() : show('hello', b);
    if (cur === 'tell') return show('where', b);
    if (cur === 'read') { stopReading(); renderTell(); return show('tell', b); }
    if (cur === 'plan') { stopPlanning(); if (draft.read) { renderRead(); return show('read', b); } renderTell(); return show('tell', b); }
    if (cur === 'company') return show('where', b);
    if (cur === 'owner') { renderCompany(); return show('company', b); }
    if (cur === 'depts') { renderOwner(); return show('owner', b); }
    if (cur === 'seats') { renderDepts(); return show('depts', b); }
    if (cur === 'enterprise') { renderSeats(); return show('seats', b); }
    if (cur === 'password') { pwBox?.destroy(); pwBox = null; if (heardStep()) return goHeard(b); renderEnterprise(); return show('enterprise', b); }
    if (cur === 'here') { if (draft.plan) { renderPlan(); return show('plan', b); } if (draft.read) { renderRead(); return show('read', b); } return show('tell', b); }
    if (cur === 'heard') { if (draft.path === 'crm') { renderEnterprise(); return show('enterprise', b); } return show('here', b); }
    if (cur === 'pin') {
      if (pinAt === 'again' && chooser?.back()) return;                // "Type it again" → "Create your app PIN"
      if (pinAt === 'email') return renderPin('first');                // start the PIN again
      pad?.destroy(); pad = null;
      if (heardStep()) return goHeard(b);
      if (draft.path === 'crm') { renderEnterprise(); return show('enterprise', b); }
      return show('here', b);
    }
  }, { signal: ctx.signal });
  skip?.addEventListener('click', () => { stopReading(); stopPlanning(); goSample(); }, { signal: ctx.signal });
  root.querySelector('[data-cancel]')?.addEventListener('click', () => { stopReading(); stopPlanning(); goBack(); }, { signal: ctx.signal });
  root.querySelector('[data-demo]').addEventListener('click', () => {
    ui.toast(t('Demo: this is a prototype. What you type stays in this browser on this device.'), { icon: 'info', duration: 5200 });
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- a new language: the translator swaps the markup; rebuild what code wrote */
  document.addEventListener('mc:lang', () => {
    paintLang(); paintCountry(); paintFoot(); paintUnlock(); paintHeardLabels(); chooser?.relabel(); pwBox?.refresh();
    if (draft.path && draft.path !== 'crm') { paintTellWords(); heading(panels.read.querySelector('h2'), READ(draft.path)); }
    if (cur === 'tell') paintChips();
    if (cur === 'read' && draft.read && draft.read.source === 'local') { draft.read = localRead(draft); renderRead(); }
    if (cur === 'plan') renderPlan();
    if (cur === 'depts') renderDepts();
    if (cur === 'seats') renderSeats();
    if (cur === 'enterprise') renderEnterprise();
    requestAnimationFrame(() => panels[cur]?.querySelectorAll('.wl-grow').forEach(grow));
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- the first entrance (after the launch, if one plays) */
  if (draft.path && draft.path !== 'crm') renderTell();
  if (draft.path === 'crm') { renderCompany(); renderOwner(); }
  paintFoot();
  setMark(extraMode ? 'listening' : 'idle');
  const first = () => { if (!root.isConnected) return; wl.classList.add('is-in'); enterPanel(panels[cur]); };
  if (ctx.reduceMotion || !R.classList.contains('launch-on')) first();
  else {
    const mo = new MutationObserver(() => { if (!R.classList.contains('launch-on')) { mo.disconnect(); first(); } });
    mo.observe(R, { attributes: true, attributeFilter: ['class'] });
    ctx.onCleanup(() => mo.disconnect());
    ctx.launch.then(() => { mo.disconnect(); if (!wl.classList.contains('is-in')) first(); });
  }
}

/** Long text → parts of at most `max` characters, split at sentence ends (else at a space), nothing dropped. */
function chunks(text, max = 560) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s ? [s] : [];
  const out = [];
  let rest = s;
  while (rest.length > max) {
    const win = rest.slice(0, max + 1);
    let cut = Math.max(win.lastIndexOf('. '), win.lastIndexOf('! '), win.lastIndexOf('? '));
    cut = cut > max * 0.4 ? cut + 1 : win.lastIndexOf(' ');
    if (cut <= 0) cut = max;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/* ------------------------------------------------------------------ the gold dial around the mark (the C engraving of the logo) */
function dialSVG() {
  const c = 200, f = n => Math.round(n * 10) / 10, rad = d => d * Math.PI / 180;
  let ticks = '', majors = '';
  for (let i = 0; i < 120; i++) {
    const a = rad(i * 3), major = i % 10 === 0, r1 = 194, r2 = major ? 182 : 188;
    const seg = `M${f(c + r1 * Math.cos(a))} ${f(c + r1 * Math.sin(a))}L${f(c + r2 * Math.cos(a))} ${f(c + r2 * Math.sin(a))}`;
    if (major) majors += seg; else ticks += seg;
  }
  const arc = (r, from, to) => {
    const p = d => `${f(c + r * Math.cos(rad(d)))} ${f(c + r * Math.sin(rad(d)))}`;
    return `M${p(from)}A${r} ${r} 0 ${((to - from + 360) % 360) > 180 ? 1 : 0} 1 ${p(to)}`;
  };
  const node = (r, d) => `<circle cx="${f(c + r * Math.cos(rad(d)))}" cy="${f(c + r * Math.sin(rad(d)))}" r="3.2"/>`;
  const stub = (d, len) => { const a = rad(d), r = 170; return `M${f(c + r * Math.cos(a))} ${f(c + r * Math.sin(a))}L${f(c + (r + len) * Math.cos(a))} ${f(c + (r + len) * Math.sin(a))}`; };
  return `<svg class="hh__dial" viewBox="0 0 400 400" fill="none" aria-hidden="true">
    <circle class="dial__hair" cx="200" cy="200" r="194"/>
    <g class="dial__ticks"><path class="dial__minor" d="${ticks}"/><path class="dial__major" d="${majors}"/></g>
    <circle class="dial__orbit" cx="200" cy="200" r="150"/>
    <g class="dial__c-wrap">
      <path class="dial__c" d="${arc(170, 36, 320)}" pathLength="100"/>
      <path class="dial__stubs" d="${stub(150, 10)}${stub(205, 8)}${stub(250, 12)}${stub(110, 7)}"/>
      <g class="dial__nodes">${node(170, 36)}${node(170, 320)}${node(180, 150)}${node(178, 205)}${node(182, 250)}</g>
    </g>
  </svg>`;
}
