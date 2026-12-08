// #welcome · first run + "Add a business" · no shell chrome. Owned by the Welcome builder. Contract: docs/VIEW-CONTRACT.md.
// CSS: css/views/welcome.css (.v-welcome). Spec: docs/CHANGES-2026-12-03.md §1 (+ 0.3 languages, 0.4 ground, 0.5 colour
// circle, 0.9 Face ID, 0.10 "I'm here for you").
//
// The story ("Skip" lands on the sample salon; it shows until Conroy reads the business back, never next to the PIN):
//   1 · hello   HI, I'M / CONROY. + the lede + "Make it yours" (Language sheet · Background colour circle, live on the app)
//   2 · where   "Where are you right now?": I have a business · I want to start one · I don't know what I want yet
//       tell    the questions for that choice (live industry guess, word count for the long answer)
//       read    Conroy reads it (js/ai.js; a personal local read when AI is not here) and answers in a card:
//               what I understood + 3 things first · the first 3 steps · three business matches (Start this one / keep all)
//   3 · here    I'M HERE / FOR YOU. Three promises, the Face ID / fingerprint row (js/unlock.js), "Continue"
//       pin     ONE MORE THING: / YOUR APP PIN. (CHANGES 0.11): "Create your app PIN" → "Type it again" → "Your email,
//               for PIN resets" → "Let's go" (js/pin.js + the js/lock.js pad). Not on the Skip path, not in "Add a
//               business", not when a PIN is already on; where this browser can't keep a PIN it says so and goes on.
//               → business.add() (becomes active) → #home
// #welcome?add=1 (Account, the business switcher): only where → tell → read, titled "Add a business", then back to
// where the person came from (or #home) with the new business active.
// The one orchestrated moment: each panel's words rise through line masks while the living mark changes state
// (idle → listening → thinking → a gold glint when Conroy has read you). Nothing waits in front of a tap.
import { langInfo, openLanguageSheet, t } from '../i18n.js';
import { colorWheel } from '../color-wheel.js';
import { getGround, setGround } from '../ground.js';
import { ask } from '../ai.js';
import { VOICE } from '../house-style.js';
import * as brain from '../brain.js';
import { support as unlockSupport, enable as unlockEnable, disable as unlockDisable, isEnabled as unlockIsOn, deviceLabel, friendlyLabel, labelText } from '../unlock.js';
import * as pin from '../pin.js';
import { pinPad, pinChooser, pinEmailField } from '../lock.js';

export const meta = { title: 'Welcome', chrome: 'none', remountOnBusiness: false, remountOnLang: false };

/* remember the screen before Welcome, so "Add a business" can go back to it */
let lastHash = null;
if (typeof document !== 'undefined') document.addEventListener('mc:view', e => { if (e.detail?.id !== 'welcome') lastHash = location.hash; });

/* ------------------------------------------------------------------ inline icons (stroke, 24 grid) */
const svg = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ROCKET = svg('<path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1Z"/><path d="m12 15-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2Z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>');
const COMPASS = svg('<circle cx="12" cy="12" r="9.5"/><path d="m15.8 8.2-2.1 5.5-5.5 2.1 2.1-5.5 5.5-2.1Z"/>');

/* ------------------------------------------------------------------ the local read: industries, focus, first steps, ideas
   Conroy's quick read when AI is not here. Keyword groups find the industry in what the person wrote; ideas for
   "I don't know yet" are picked from the hobbies they named, and quote their own words back to them. */
const KINDS = [
  { id: 'beauty', industry: 'Beauty and hair', rx: /\b(hair|salon|braid\w*|silk press\w*|nails?|lash\w*|brows?|barber\w*|beauty|wigs?|locs?|make-?up|spa|facials?|skin ?care|pedicures?|manicures?|relaxers?|weaves?|cornrows?|lashes)\b/gi,
    focus: ['Fill your quiet days with a weekly offer', 'Send booking reminders on WhatsApp', 'Show your prices in every post'],
    steps: ['Write a price list for your first three services', 'Do two looks and take photos that sell', 'Tell ten people and open your first bookings'],
    ideas: [{ name: 'Home hair studio', why: 'Hair gets booked every week, and happy clients come back.', firstStep: 'Do one style for a friend and post the photo with a price.' },
      { name: 'Mobile nails and lashes', why: 'Clients pay more when you come to them.', firstStep: 'Price three services and share them on your WhatsApp status.' }] },
  { id: 'food', industry: 'Food and drink', rx: /\b(cook\w*|bak(e|es|ing|er|ery)|cakes?|pastr\w*|patt(y|ies)|food|chef|kitchen|jerk|curry|juices?|smoothies?|cater\w*|lunch\w*|dinners?|meals?|restaurant|cookshop|drinks?|coffee|sauces?|seasoning|snacks?|ice cream|bread|buns?|cookies|desserts?|recipes?)\b/gi,
    focus: ['Take orders ahead on WhatsApp', 'Post today’s menu with prices', 'Sell more in your quiet hours'],
    steps: ['Cost out one dish and set a price that pays you', 'Make a small batch and get honest feedback', 'Post your first menu on WhatsApp'],
    ideas: [{ when: /\b(?:bak|cake|pastr|bread|bun|cookie|dessert)/i, name: 'Cakes and pastries to order', why: 'Birthdays, church days and holidays need cakes all year.', firstStep: 'Bake one batch, price it, and take three orders from people you know.' },
      { name: 'Home kitchen orders', why: 'Good home food has buyers in every community.', firstStep: 'Cook one dish, price it and post it on your WhatsApp status.' },
      { name: 'Lunch-box delivery', why: 'Work and school lunch is a need every single day.', firstStep: 'Ask five workers nearby what they pay for lunch.' }] },
  { id: 'fashion', industry: 'Fashion and sewing', rx: /\b(sew\w*|tailor\w*|dress(es|maker|making)?|fashion|stitch\w*|fabric|crochet\w*|knit\w*|embroider\w*)\b/gi,
    focus: ['Show your pieces with prices', 'Take custom orders with deposits', 'Post new work every week'],
    steps: ['Make one sample piece you are proud of', 'Work out the cost of fabric and your time', 'Post it and take your first two orders'],
    ideas: [{ name: 'Custom tailoring', why: 'Made-to-fit clothes earn more than shop clothes.', firstStep: 'Make one piece, photograph it, and take two orders with deposits.' },
      { name: 'Outfits for events', why: 'Weddings, graduations and parties need outfits every season.', firstStep: 'Sketch three outfits and share them with prices.' }] },
  { id: 'crafts', industry: 'Crafts and home goods', rx: /\b(crafts?|crafting|candles?|soaps?|jewel\w*|beads?|handmade|pottery|gifts?|decor|baskets?|resin|art ?work)\b/gi,
    focus: ['Price each piece so it pays you', 'Take photos that sell', 'Open a storefront for your pieces'],
    steps: ['Write down what each piece costs to make', 'Take photos that show the detail', 'Post the first piece with its price'],
    ideas: [{ when: /\b(?:candle|soap)/i, name: 'Candles and soaps', why: 'Small batches cost little, and happy buyers come back.', firstStep: 'Make one small batch and give three to friends for honest feedback.' },
      { name: 'Handmade gifts shop', why: 'Handmade pieces sell well for birthdays and holidays.', firstStep: 'Make five pieces, price them, and post them together.' }] },
  { id: 'trades', industry: 'Trades and repairs', rx: /\b(plumb\w*|electric\w*|carpent\w*|mason\w*|construct\w*|build\w*|repair\w*|fix\w*|weld\w*|til(e|es|ing)|roof\w*|handyman|appliances?|furniture|woodwork\w*|a\/?c units?)\b/gi,
    focus: ['Send clear quotes the same day', 'Get paid faster on finished jobs', 'Show before-and-after photos of your work'],
    steps: ['List the jobs you can do and a price for each', 'Take before-and-after photos on your next job', 'Tell ten people and ask each for one referral'],
    ideas: [{ name: 'Handyman services', why: 'Every home needs small fixes, and good help is hard to find.', firstStep: 'Offer three neighbours a small fix this week and set your price.' },
      { when: /\b(?:furniture|wood)/i, name: 'Furniture repair and upcycling', why: 'Old pieces become new sales with a little work.', firstStep: 'Fix up one piece and post the before and after.' }] },
  { id: 'auto', industry: 'Cars and transport', rx: /\b(cars?|vehicles?|auto|mechanic\w*|detail(ing)?|car wash|driv(e|es|ing|er)|taxi|deliver\w*|transport\w*|trucks?|motor ?bikes?|tyres?|tires?|engines?)\b/gi,
    focus: ['Get booked on WhatsApp', 'Show clear prices for every job', 'Keep regular clients coming back'],
    steps: ['Pick your first three services and price them', 'Get the basic tools or supplies you need', 'Tell ten drivers and take your first jobs'],
    ideas: [{ when: /\b(?:driv|deliver|taxi|transport)/i, name: 'Errand and delivery runs', why: 'People and small shops pay to get things moved on time.', firstStep: 'Offer three shops a delivery run this week.' },
      { name: 'Mobile car wash', why: 'It starts small, and people pay for the time it saves them.', firstStep: 'Wash three cars for neighbours this Saturday and set your price.' },
      { name: 'Car detailing', why: 'A full detail earns more per job and brings repeat clients.', firstStep: 'Price a full detail against two local shops.' }] },
  { id: 'creative', industry: 'Creative and media', rx: /\b(photo\w*|camera|videos?|film\w*|edit(ing)?|design\w*|graphics?|draw\w*|art|paint(ing)?|music|dj|sing\w*|instruments?|content|social media|instagram|tiktok|youtube|writ(e|ing)|poetry|logos?)\b/gi,
    focus: ['Package your work into clear prices', 'Post your best work every week', 'Send invoices that get paid on time'],
    steps: ['Pick three pieces that show your best work', 'Set prices for two simple packages', 'Share them and ask five people for a first job'],
    ideas: [{ when: /\b(?:photo|camera|video|film)/i, name: 'Event photos and video', why: 'Weddings, parties and shops need good pictures all year.', firstStep: 'Shoot one event for a friend and post the best ten photos.' },
      { when: /\b(?:music|dj|sing|instrument)/i, name: 'Event DJ and music lessons', why: 'Music gets booked for every party, and lessons bring steady pay.', firstStep: 'Make a one-hour mix or lesson plan and share it.' },
      { when: /\b(?:design|graphic|draw|art|paint|logo)/i, name: 'Design for small businesses', why: 'Every shop needs flyers, logos and posts.', firstStep: 'Make one flyer for a shop you like and show it to them.' },
      { name: 'Social media help for local shops', why: 'Many small shops need posts but have no time to make them.', firstStep: 'Offer one shop a week of posts and ask what it is worth to them.' }] },
  { id: 'teach', industry: 'Teaching and care', rx: /\b(teach\w*|tutor\w*|homework|explain\w*|kids|children|child|school|lessons?|classes|mentor\w*|elderly|babysit\w*|nanny|nurs(e|ing)|caregiv\w*|math|maths|reading)\b/gi,
    focus: ['Fill your class spots', 'Keep parents updated each week', 'Get paid on time each month'],
    steps: ['Pick the subject or service and the hours you can offer', 'Set a weekly price', 'Tell five families and book your first two'],
    ideas: [{ when: /\b(?:teach|tutor|homework|explain|school|lesson|class|math|reading)/i, name: 'After-school tutoring', why: 'Parents pay for help that lifts their child’s grades.', firstStep: 'Run one trial lesson for a friend’s child this week.' },
      { name: 'Child and elder care', why: 'Families need care they can trust, every week.', firstStep: 'Tell five families nearby the hours you can offer.' }] },
  { id: 'fitness', industry: 'Health and fitness', rx: /\b(gym|fitness|work ?outs?|exercis\w*|train(er|ing)|yoga|running|sports?|football|danc\w*|health\w*|massag\w*|nutrition|wellness)\b/gi,
    focus: ['Fill your class times', 'Keep clients coming back each week', 'Share results in your posts'],
    steps: ['Plan your first class or session', 'Set a price per session and per month', 'Invite ten people to the first one'],
    ideas: [{ when: /\b(?:danc)/i, name: 'Dance classes', why: 'People pay to learn, and groups bring friends along.', firstStep: 'Run one class in a yard or hall and see who comes back.' },
      { name: 'Personal training', why: 'People pay for someone who keeps them on track.', firstStep: 'Train two friends for a week and ask what they would pay.' },
      { name: 'Group fitness classes', why: 'One session is paid by many people at once.', firstStep: 'Run one class in a park and count who comes back.' }] },
  { id: 'farming', industry: 'Farming and growing', rx: /\b(farm\w*|garden\w*|plants?|crops?|growing|livestock|rearing|rais(e|ing) (chickens|goats|pigs|animals)|herbs?|vegetables?|fruit trees?|yard|lawns?)\b/gi,
    focus: ['Take orders before harvest', 'Post what is fresh this week with prices', 'Keep track of what sells best'],
    steps: ['Pick what you will grow or raise first', 'Work out your costs and a fair price', 'Line up your first five buyers'],
    ideas: [{ when: /\b(?:yard|garden|lawn)/i, name: 'Garden and yard care', why: 'Busy families pay to keep their yards neat.', firstStep: 'Offer to clean one yard this weekend and set your price.' },
      { name: 'Fresh produce boxes', why: 'Fresh, local food sells to neighbours every week.', firstStep: 'Put together one box and sell it to a neighbour.' }] },
  { id: 'tourism', industry: 'Tourism and hospitality', rx: /\b(tours?|tourists?|travel\w*|guid(e|ing)|airbnb|guests?|hotels?|villas?|beach\w*|hik(e|ing)|rivers?|culture|history|host(ing)?)\b/gi,
    focus: ['Get booked straight from WhatsApp', 'Show your tours with photos and prices', 'Follow up after every trip'],
    steps: ['Plan your first tour or stay', 'Set a price per person', 'Share it and book your first guests'],
    ideas: [{ name: 'Local tour guiding', why: 'Visitors pay well to see the island with someone who knows it.', firstStep: 'Plan one half-day tour and run it for friends.' },
      { name: 'Help for short-stay hosts', why: 'Hosts need cleaning, check-ins and local tips.', firstStep: 'Offer your help to two hosts nearby.' }] },
  { id: 'tech', industry: 'Tech and phones', rx: /\b(computers?|laptops?|phones?|tech\w*|cod(e|ing)|apps?|websites?|software|gaming|games|networks?|gadgets?)\b/gi,
    focus: ['Price your fixes clearly', 'Post your work and turnaround times', 'Get paid on time for every job'],
    steps: ['List the fixes or builds you can do', 'Set a price for each one', 'Tell ten people and take your first jobs'],
    ideas: [{ when: /\b(?:cod|website|app|software)/i, name: 'Websites for small businesses', why: 'Many local shops still have no website.', firstStep: 'Build one simple page for a shop you like.' },
      { name: 'Phone and laptop repair', why: 'Everybody needs a fix they can trust, fast.', firstStep: 'Fix two devices for friends and set your prices from that.' }] },
  { id: 'events', industry: 'Events and parties', rx: /\b(events?|part(y|ies)|weddings?|decorat\w*|balloons?|planning|organi[sz]\w*)\b/gi,
    focus: ['Show past setups with prices', 'Take deposits to lock dates', 'Follow up with every enquiry'],
    steps: ['Pick the events you want to do first', 'Make a simple price list', 'Do one for a friend and post the photos'],
    ideas: [{ name: 'Party decor and setup', why: 'Every birthday and wedding needs someone to make it look good.', firstStep: 'Decorate one party for a friend and post the photos.' },
      { name: 'Event planning', why: 'Busy families pay someone to handle the details.', firstStep: 'Write a simple checklist and price for one small event.' }] },
  { id: 'cleaning', industry: 'Cleaning and home care', rx: /\b(clean\w*|tidy\w*|laundry|ironing|housekeep\w*)\b/gi,
    focus: ['Turn one-off jobs into weekly clients', 'Send clear prices before each job', 'Get paid on time every week'],
    steps: ['Pick your first service and the hours you can work', 'Set a price per visit', 'Tell ten people and book your first two'],
    ideas: [{ name: 'Home and office cleaning', why: 'People pay for clean spaces every week.', firstStep: 'Clean one home this week and set your price from the hours.' },
      { name: 'Short-stay turnover cleaning', why: 'Hosts need fast, careful cleans between guests.', firstStep: 'Offer your service to two hosts nearby.' }] },
  { id: 'pets', industry: 'Pets and animals', rx: /\b(dogs?|cats?|pets?|animals?|groom\w*|puppies|puppy)\b/gi,
    focus: ['Turn first clients into regulars', 'Show before-and-after photos', 'Send booking reminders on WhatsApp'],
    steps: ['Pick your first service and price it', 'Care for one pet and take photos', 'Tell ten pet owners nearby'],
    ideas: [{ name: 'Dog walking and pet sitting', why: 'Owners pay for care they trust while they are away.', firstStep: 'Offer to care for one pet this week.' },
      { name: 'Pet grooming', why: 'Groomed pets come back every few weeks.', firstStep: 'Groom one dog for a friend and post the before and after.' }] },
  { id: 'retail', industry: 'Shop and retail', rx: /\b(sell\w*|shops?|stores?|boutiques?|retail|resell\w*|clothes|clothing|shoes|bags|accessor\w*|wholesale|grocer\w*|market\w*|vendors?|thrift\w*|products?)\b/gi,
    focus: ['Post new stock with prices', 'Know your best sellers each week', 'Turn first buyers into regulars'],
    steps: ['Pick five products you can buy at a good price', 'Work out your price after costs', 'Post them and take your first orders'],
    ideas: [{ when: /\b(?:thrift|clothes|clothing|shoes|bags)/i, name: 'Pre-loved fashion', why: 'Good pieces sell fast when the photos are clean.', firstStep: 'Collect ten good pieces and post the best three.' },
      { name: 'Online reselling shop', why: 'You can start small and grow with what sells.', firstStep: 'Find three items people ask for and check what they cost wholesale.' }] },
];
const GENERIC = {
  focus: ['Make your prices clear in every post', 'Follow up with every customer', 'Get paid faster on every invoice'],
  steps: ['Write down what it costs you to make or do', 'Set a price that pays you for your time', 'Tell ten people and ask what they would pay'],
  ideas: [
    { name: 'Online reselling shop', why: 'You can start small and grow with what sells.', firstStep: 'Ask ten people what they wish was easier to buy nearby.', industry: 'Shop and retail' },
    { name: 'Errand and delivery runs', why: 'People and small shops pay to save time.', firstStep: 'Offer three neighbours an errand run this week.', industry: 'Services' },
    { name: 'Social media help for local shops', why: 'Many small shops need posts but have no time to make them.', firstStep: 'Offer one shop a week of posts and ask what it is worth to them.', industry: 'Creative and media' },
  ],
};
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
const words = s => (clean(s).match(/[\p{L}\p{N}'’-]+/gu) || []).length;
const ucfirst = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const lcfirst = s => (s && !/^[A-Z]{2}/.test(s) && !/^I\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const sentence = s => { s = clean(s).replace(/[\s.!,;:]+$/, ''); return s ? ucfirst(s) + '.' : ''; };
/** "I bake cakes from my kitchen" → "You bake cakes from your kitchen" (Conroy reads it back to them) */
function secondPerson(s) {
  return clean(s).replace(/\b(I am|I'm|I’m|we are|we're|we’re)\b/gi, 'you are').replace(/\b(I|we)\b/g, 'you').replace(/^(i|we)\b/i, 'you')
    .replace(/\b(my|our)\b/gi, 'your').replace(/\b(me|us)\b/gi, 'you').replace(/\bmyself\b/gi, 'yourself');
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

/** Conroy's quick read, made on this device: { source:'local', summary, industry, focus[], firstSteps[], matches[] } */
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
    const stood = [...new Set(hits.slice(0, 3).map(cue).filter(w => w && !WEAK.has(w)).map(w => `“${w}”`))];
    if (time) stood.push(t(time[1]));
    const summary = stood.length
      ? t('What stood out to me: {list}. Here are three businesses that could fit you.', { list: listFmt(stood) })
      : t('Thank you for telling me about you. Here are three places we could start.');
    return { source: 'local', summary, industry: '', focus: [], firstSteps: [], matches: ideas };
  }
  const text = `${d.does} ${d.industry} ${d.name}`;
  const hit = detect(text)[0];
  const k = hit ? hit.kind : null;
  const industry = clean(d.industry) || (k ? t(k.industry) : '');
  const focus = (k ? k.focus : GENERIC.focus).map(x => t(x));
  const steps = (k ? k.steps : GENERIC.steps).map(x => t(x));
  let thing = clean(d.does);
  if (path === 'start') {
    thing = thing.replace(/^(?:(?:i|we)\s+(?:want|would like|wanna|plan|hope|am planning|'d like|’d like)\s+to\s+)?(?:start|open|run|have|build|launch|do)\s+(?=\S)/i, '');
    const s = secondPerson(thing);
    const th = lcfirst(s).replace(/[.!]+$/, '');
    const summary = /^you\b/i.test(s) ? sentence(s)
      : /^(a|an|the|your|some)\b/i.test(th) ? t('You want to start {thing}.', { thing: th }) : t('You want to build a business around {thing}.', { thing: th });
    return { source: 'local', summary, industry, focus, firstSteps: steps, matches: [] };
  }
  return { source: 'local', summary: sentence(secondPerson(thing)), industry, focus, firstSteps: [], matches: [] };
}
/* A working name from their idea when they gave no name (so Home never greets "My new business"):
   "I want to start a candle business" → "Candle business" · "phone repair" → "Phone repair business" · a long answer →
   from the industry ("Beauty and hair business") · nothing usable → '' (the profile keeps a default name). */
const BIZ_NOUN = /^(?:business|shop|store|salon|studio|services?|company|kitchen|bakery|bar|caf[eé]|restaurant|truck|stall|stand|boutique|agency|farm|spa|gym|clinic|academy|school|tours?|brand|label|market|lounge|parlou?r|barbershop|daycare|garage|workshop|wash)$/i;
function workingName(text) {
  let s = clean(text)
    .replace(/^(?:(?:i|we)\s+(?:want|would like|wanna|plan|hope|am planning|'d like|’d like)\s+to\s+)?(?:start|open|run|have|build|launch|do)\s+(?=\S)/i, '')
    .replace(/^(?:(?:a|an|the|my|our|some)\s+)+(?:(?:own|little|small|new)\s+)*/i, '')
    .split(/[.!?;:,()]|\s(?:with|for|from|in|at|on|near|that|which|who|where|so|because|but|to|by)\s/i)[0].trim();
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
/** the focus / first steps that suit a business idea (for a picked match) */
function kindFor(text) { const h = detect(text)[0]; return h ? h.kind : null; }

/* ------------------------------------------------------------------ the AI read (js/ai.js; null → the local read) */
const SYSTEM = VOICE + '\n\n'
  + 'You are Conroy, the warm, sharp business best friend inside the Meet Conroy app, for small-business owners in Jamaica and the Caribbean. '
  + 'A new person just told you about themselves during setup. Read it carefully and show them you understood. Short sentences, plain words a 12-year-old follows. '
  + 'Speak to them as "you". Be specific to what they wrote. Never invent facts they did not give (no prices, numbers, places, names or reviews). '
  + 'No emoji. Never use the words "free" or "no cost". Keep the JSON keys in English.';
function aiInput(d) {
  const owner = clean(d.owner) ? `Their first name: ${clean(d.owner)}\n` : '';
  if (d.path === 'explore') {
    return `${owner}They do not know what business to start yet. What they wrote about themselves:\n"""${clean(d.love).slice(0, 3000)}"""\n\n`
      + 'Find three different small businesses that fit them: their hobbies, skills, what people ask them for, and the time and money they have. Each must be realistic to start small in Jamaica.\n'
      + 'Return JSON exactly like: {"summary": "one sentence, at most 24 words, about what stood out in what they wrote", "matches": [{"name": "the business, 2 to 4 words", "industry": "2 to 3 words", "why": "one sentence, at most 22 words, why it fits them, using their own words", "firstStep": "one small step for this week, at most 14 words"}]} with exactly 3 matches.';
  }
  const head = d.path === 'start'
    ? `They want to start a business.\nWhat they want to start (their words): ${clean(d.does)}\n`
    : `They already run a business.\nWhat it does (their words): ${clean(d.does)}\n`;
  const extra = `Industry (their words, may be empty): ${clean(d.industry)}\nBusiness name (may be empty): ${clean(d.name)}\n${owner}\n`;
  return head + extra + (d.path === 'start'
    ? 'Return JSON exactly like: {"summary": "one sentence, at most 22 words, saying what they want to start", "industry": "the industry in 2 to 4 words", "firstSteps": ["exactly 3 first steps to start, each at most 12 words, each starting with a verb"], "focus": ["exactly 3 things you will help with first, each at most 9 words"]}'
    : 'Return JSON exactly like: {"summary": "one sentence, at most 22 words, saying what the business does", "industry": "the industry in 2 to 4 words", "focus": ["exactly 3 things you will help with first, each at most 9 words, each starting with a verb, specific to this business"]}');
}
const strs = (v, n = 3) => (Array.isArray(v) ? v.map(x => clean(typeof x === 'string' ? x : x?.text || x?.name || '')).filter(Boolean).slice(0, n) : []);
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
  const focus = strs(r.focus); while (focus.length < 3 && local.focus[focus.length]) focus.push(local.focus[focus.length]);
  out.focus = focus;
  if (path === 'start') { const s = strs(r.firstSteps || r.first_steps || r.steps); while (s.length < 3 && local.firstSteps[s.length]) s.push(local.firstSteps[s.length]); out.firstSteps = s; }
  return out;
}

/* ------------------------------------------------------------------ the view */
export function mount(root, ctx) {
  const { ui, data, icon, esc, business } = ctx;
  const addMode = ctx.params.get('add') === '1';
  const R = document.documentElement;
  const cameFrom = addMode ? (lastHash && !/^#welcome\b/.test(lastHash) ? lastHash : (R.dataset.view && R.dataset.view !== 'welcome' ? '#' + R.dataset.view : null)) : null;
  if (addMode) ctx.meta.title = 'Add a business';            // the router titles the tab from ctx.meta after mount
  root.classList.add('view--bleed');

  const DRAFT = addMode ? 'welcome-add-draft' : 'welcome-draft';
  const saved = ui.store.get(DRAFT, null);
  const draft = { path: '', does: '', industry: '', name: '', owner: '', love: '', read: null, ...(saved && typeof saved === 'object' ? saved : {}) };
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => ui.store.set(DRAFT, draft), 250); };
  ctx.onCleanup(() => { clearTimeout(saveT); if (draft.path) ui.store.set(DRAFT, draft); });

  const lang = langInfo();
  const mono = l => `lang="${esc(l.tag)}" dir="${esc(l.dir)}"`;
  // the app PIN step follows "here" unless a PIN is already on (CHANGES 0.11)
  const pinStep = () => !addMode && !pin.isSet();
  const NEXT = { hello: 'Get started', tell: 'Continue', read: addMode ? 'Add this business' : 'Looks right', here: 'Let’s go', pin: 'Let’s go' };
  const STEP = addMode ? { where: 1, tell: 2, read: 3 } : { hello: 1, where: 2, tell: 2, read: 2, here: 3, pin: 3 };
  const speaker = (eyebrow, extra = '') => `<div class="wl__speaker wl__in" style="--i:0"><conroy-mark class="wl__mini" size="48"></conroy-mark><p class="eyebrow eyebrow--gold"${extra}>${eyebrow}</p></div>`;
  const stepEyebrow = panel => `Step ${STEP[panel] || 3} of 3`;

  root.innerHTML = `
  <div class="wl${addMode ? ' wl--add' : ''}" data-step="${STEP[addMode ? 'where' : 'hello']}" data-panel="${addMode ? 'where' : 'hello'}">
    <div class="wl__bg" aria-hidden="true"><div class="ambient ambient--gold"></div><div class="wl__circuit"></div><div class="vignette"></div></div>

    <header class="wl__bar">
      <ol class="wl__progress" aria-hidden="true"><li class="is-on is-now"></li><li></li><li></li></ol>
      <div class="wl__bar-end">
        <button class="demo-badge" type="button" data-demo aria-label="Demo. What does this mean?"><span>DEMO</span></button>
        ${addMode
    ? `<button class="btn btn--ghost btn--sm wl__skip" type="button" data-cancel>${icon('close')}<span>Cancel</span></button>`
    : `<a class="btn btn--ghost btn--sm wl__skip" href="#home" data-skip aria-label="Skip and look around the sample salon">Skip${icon('arrow-right', { cls: 'arrow' })}</a>`}
      </div>
    </header>

    <h1 class="sr-only">${addMode ? 'Add a business' : 'Welcome to <span translate="no">Meet Conroy</span>'}</h1>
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
          <section class="wl__panel" data-panel="hello" aria-labelledby="wl-t1"${addMode ? ' hidden' : ''}>
            <p class="eyebrow eyebrow--gold eyebrow--diamond wl__in" style="--i:0">Your business best friend</p>
            <h2 class="display wl__title" id="wl-t1" tabindex="-1">
              <span class="mask"><span>HI, I’M</span></span>
              <span class="mask"><span class="gold">CONROY.</span></span>
            </h2>
            <p class="wl__lede wl__in" style="--i:2">I’m your business partner. Whether you have a business, want to start one, or don’t know what to do yet, I’m here to help you grow.</p>
            <div class="wl-mine wl__in" style="--i:3" role="group" aria-labelledby="wl-mine-t">
              <p class="eyebrow wl-mine__title" id="wl-mine-t">Make it yours</p>
              <div class="wl-mine__row">
                <button class="wl-lang" type="button" aria-haspopup="dialog" aria-labelledby="wl-lang-l wl-lang-n">
                  <span class="wl-lang__ic" aria-hidden="true">${icon('globe')}</span>
                  <span class="wl-lang__text"><span class="wl-lang__label" id="wl-lang-l">Language</span><span class="wl-lang__name" id="wl-lang-n" translate="no" ${mono(lang)}>${esc(lang.name)}</span></span>
                  <span class="wl-lang__chev" aria-hidden="true">${icon('chevron-down', { size: 18 })}</span>
                </button>
                <div class="wl-mine__cw"></div>
              </div>
              <p class="wl-mine__hint">Press and move on the circle to try a colour. Only the background changes.</p>
            </div>
          </section>

          <!-- 2 · where are you right now? -->
          <section class="wl__panel" data-panel="where" aria-labelledby="wl-t2"${addMode ? '' : ' hidden'}>
            ${speaker(stepEyebrow('where'))}
            <h2 class="display wl__title wl__title--sm" id="wl-t2" tabindex="-1">
              ${addMode ? `<span class="mask"><span>${t('ADD A')}</span></span><span class="mask"><span class="gold">BUSINESS.</span></span>`
    : `<span class="mask"><span>WHERE ARE YOU</span></span><span class="mask"><span class="gold">RIGHT NOW?</span></span>`}
            </h2>
            <p class="wl__lede wl__in" style="--i:2">${addMode ? 'Where are you with this one? I’ll set it up with you.' : 'Pick the one that sounds like you. I’ll take it from there.'}</p>
            <ul class="wl-paths wl__in" style="--i:3" role="list">
              <li><button class="wl-path" type="button" data-path="have" aria-pressed="false">
                <span class="wl-path__ic">${icon('store')}</span>
                <span class="wl-path__text"><span class="wl-path__title">I have a business</span><span class="wl-path__sub">Tell me what you do and I’ll help you grow it.</span></span>
                <span class="wl-path__go" aria-hidden="true">${icon('arrow-right', { size: 20 })}</span></button></li>
              <li><button class="wl-path" type="button" data-path="start" aria-pressed="false">
                <span class="wl-path__ic">${ROCKET}</span>
                <span class="wl-path__text"><span class="wl-path__title">I want to start a business</span><span class="wl-path__sub">Share your idea and I’ll map the first steps.</span></span>
                <span class="wl-path__go" aria-hidden="true">${icon('arrow-right', { size: 20 })}</span></button></li>
              <li><button class="wl-path" type="button" data-path="explore" aria-pressed="false">
                <span class="wl-path__ic">${COMPASS}</span>
                <span class="wl-path__text"><span class="wl-path__title">I don’t know what I want yet</span><span class="wl-path__sub">Tell me what you love and I’ll find what fits you.</span></span>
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
  const form = root.querySelector('[data-form]');
  const readHost = root.querySelector('[data-read]');
  let cur = addMode ? 'where' : 'hello';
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
    setMark(name === 'where' || name === 'tell' ? 'listening' : 'idle');
    enterPanel(to);
    live.textContent = t('Step {n} of 3', { n });
    window.scrollTo(0, 0);
    if (focus) to.querySelector('h2').focus({ preventScroll: true });
  }
  function paintFoot() {
    const reading = cur === 'read' && !draft.read;
    back.hidden = cur === 'hello' || (addMode && cur === 'where');
    backLabel.textContent = cur === 'read' ? t('Edit') : t('Back');
    next.hidden = cur === 'where' || (cur === 'read' && draft.path === 'explore') || (cur === 'pin' && pinAt !== 'email' && pinAt !== 'off');
    nextLabel.textContent = cur === 'here' && pinStep() ? t('Continue') : t(NEXT[cur] || 'Continue');
    next.disabled = reading;
    wl.classList.toggle('wl--solo', next.hidden);
    // "Skip" (→ the sample salon) only before the business is described: from Conroy's read-back on, it would throw
    // away what the person just told Conroy (and next to the PIN pad it reads as "skip the PIN")
    if (skip) skip.hidden = !addMode && (cur === 'read' || cur === 'here' || cur === 'pin');
  }

  /* ---------------------------------------------------------------- 1 · make it yours: language + background */
  const langBtn = root.querySelector('.wl-lang'), langName = root.querySelector('.wl-lang__name');
  function paintLang() { const l = langInfo(); langName.textContent = l.name; langName.setAttribute('lang', l.tag); langName.setAttribute('dir', l.dir); }
  langBtn.addEventListener('click', () => { openLanguageSheet({ eyebrow: 'Make it yours' }); }, { signal: ctx.signal });

  const cw = colorWheel({
    label: 'Background', mode: 'ground', value: getGround(),
    onInput: (hex, d) => setGround({ h: d.h, c: d.c }, { persist: false }),
    onChange: (hex, d) => { setGround({ h: d.h, c: d.c }); },
  });
  root.querySelector('.wl-mine__cw').append(cw);
  ctx.onCleanup(() => cw.destroy());

  /* ---------------------------------------------------------------- 2 · where: the three choices */
  const pathBtns = [...root.querySelectorAll('.wl-path')];
  const paintPaths = () => pathBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.path === draft.path)));
  paintPaths();
  pathBtns.forEach(b => b.addEventListener('click', () => {
    if (draft.path !== b.dataset.path) { draft.path = b.dataset.path; draft.read = null; draft.pick = null; save(); }
    paintPaths();
    renderTell();
    show('tell');
  }, { signal: ctx.signal }));

  /* ---------------------------------------------------------------- 2 · tell: the questions */
  const TELL = {
    have: { h: ['TELL ME ABOUT', 'YOUR BUSINESS.'], lede: 'A few words is enough. I’ll read it and tell you what I understood.' },
    start: { h: ['LET’S START', 'SOMETHING.'], lede: 'Tell me your idea in your own words. I’ll map the first steps with you.' },
    explore: { h: ['TELL ME WHAT', 'YOU LOVE.'], lede: '' },
  };
  const heading = (h, [a, b]) => { h.innerHTML = `<span class="mask"><span>${a}</span></span><span class="mask"><span class="gold">${b}</span></span>`; };
  const field = (id, label, control, { hint = '', optional = false } = {}) => `
    <div class="field wl-field" data-field="${id}">
      <label class="label" for="${id}">${label}${optional ? ` <span class="wl-opt">(optional)</span>` : ''}</label>
      ${hint ? `<p class="hint" id="${id}-h">${hint}</p>` : ''}
      ${control}
      <p class="wl-err" id="${id}-e" hidden></p>
    </div>`;
  const ownerField = () => field('wl-owner', 'What should I call you?', `<input class="input" id="wl-owner" name="owner" autocomplete="given-name" maxlength="40" translate="no" placeholder="Your first name">`, { optional: true });

  function renderTell() {
    const p = draft.path || 'have', cfg = TELL[p];
    heading(panels.tell.querySelector('h2'), cfg.h);
    const lede = panels.tell.querySelector('[data-tell-lede]');
    lede.textContent = cfg.lede; lede.hidden = !cfg.lede;
    if (p === 'explore') {
      form.innerHTML = `
        ${field('wl-love', 'Tell me what you love to do.', `<div class="wl-love"><textarea class="textarea wl-love__box" id="wl-love" name="love" rows="7" translate="no" aria-describedby="wl-love-h wl-love-c" placeholder="I love cooking for my family and people always ask me for my curry. I’m good with kids, and I have weekends open…"></textarea>
          <div class="wl-count" id="wl-love-c"><span class="wl-count__bar" aria-hidden="true"><span></span></span><span class="wl-count__text" data-count></span></div></div>`,
          { hint: 'Write as much as you can: your hobbies, what you’re good at, what people ask you to help with, and how much time you have. A long paragraph helps me understand you and find a business that fits you.' })}
        ${ownerField()}
        <p class="wl-note">${icon('lock', { size: 16 })}<span>What you write stays on this device in this prototype.</span></p>`;
    } else {
      const have = p === 'have';
      form.innerHTML = `
        ${field('wl-does', have ? 'What does your business do?' : 'What kind of business do you want to start?',
    `<textarea class="textarea wl-does" id="wl-does" name="does" rows="2" translate="no" placeholder="${have ? 'For example: Silk presses and braids from my home salon' : 'For example: Hand-poured candles with island scents'}"></textarea>`)}
        ${field('wl-ind', have ? 'What industry is it in?' : 'What industry?',
    `<input class="input" id="wl-ind" name="industry" autocomplete="off" maxlength="60" translate="no" placeholder="For example: Beauty and hair">
          <div class="chips chips--scroll wl-chips" role="group" aria-label="Industry suggestions" data-chips></div>`)}
        <div class="wl-pair">
          ${field('wl-name', have ? 'Business name' : 'Got a name for it yet?', `<input class="input" id="wl-name" name="name" autocomplete="organization" maxlength="80" translate="no" placeholder="${have ? 'For example: Tasha’s Beauty Salon' : 'You can add it later'}">`, { optional: true })}
          ${ownerField()}
        </div>
        <p class="wl-note">${icon('lock', { size: 16 })}<span>What you write stays on this device in this prototype.</span></p>`;
    }
    form.querySelectorAll('[name]').forEach(el => { el.value = draft[el.name] || ''; });
    paintChips(); paintCount();
  }
  // live: the industry guess (a neural chip leads the row) and the word count for the long answer
  let chipT = 0;
  function paintChips() {
    const host = form.querySelector('[data-chips]'); if (!host) return;
    const guess = kindFor(`${draft.does} ${draft.name}`);
    const g = guess ? t(guess.industry) : '';
    const list = [...new Set([g, ...INDUSTRY_CHIPS.map(x => t(x))].filter(Boolean))].slice(0, 6);
    const v = clean(draft.industry).toLowerCase();
    host.innerHTML = list.map((x, i) => `<button class="chip${i === 0 && g ? ' chip--neural' : ''}" type="button" data-chip aria-pressed="${x.toLowerCase() === v}">${i === 0 && g ? icon('sparkle') : ''}<span>${esc(x)}</span></button>`).join('');
  }
  function paintCount() {
    const out = form.querySelector('[data-count]'); if (!out) return;
    const n = words(draft.love);
    const msg = n === 0 ? t('Start anywhere. Even one line helps.')
      : n < 20 ? t('{n} words. Keep going: what do people ask you to help with?', { n })
        : n < 60 ? t('{n} words. Good. A little about your time and money helps too.', { n })
          : t('{n} words. That’s great. I can see you clearly now.', { n });
    out.textContent = n === 1 ? t('1 word. Keep going: what do people ask you to help with?') : msg;
    const box = form.querySelector('.wl-count');
    box.style.setProperty('--v', Math.min(1, n / 60).toFixed(3));
    box.classList.toggle('is-full', n >= 60);
    if ((n === 20 || n === 60) && paintCount.last !== n) ui.announce(out.textContent);
    paintCount.last = n;
  }
  form.addEventListener('input', e => {
    const el = e.target; if (!el.name) return;
    draft[el.name] = el.value; draft.read = null; save();
    clearErr(el);
    if (el.name === 'love') paintCount();
    if (el.name === 'does' || el.name === 'name') { clearTimeout(chipT); chipT = setTimeout(paintChips, 220); }
    if (el.name === 'industry') form.querySelectorAll('[data-chip]').forEach(c => c.setAttribute('aria-pressed', String(c.textContent.trim().toLowerCase() === clean(el.value).toLowerCase())));
  }, { signal: ctx.signal });
  form.addEventListener('click', e => {
    const c = e.target.closest('[data-chip]'); if (!c) return;
    const inp = form.querySelector('#wl-ind'); inp.value = c.textContent.trim();
    draft.industry = inp.value; draft.read = null; save();
    form.querySelectorAll('[data-chip]').forEach(x => x.setAttribute('aria-pressed', String(x === c)));
  }, { signal: ctx.signal });
  form.addEventListener('submit', e => { e.preventDefault(); submitTell(); }, { signal: ctx.signal });
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); submitTell(); } }, { signal: ctx.signal });
  ctx.onCleanup(() => clearTimeout(chipT));

  function err(id, msg) {
    const el = form.querySelector('#' + id), out = form.querySelector(`#${id}-e`);
    out.textContent = msg; out.hidden = false;
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', [el.getAttribute('aria-describedby'), `${id}-e`].filter(Boolean).join(' '));
    el.focus();
  }
  function clearErr(el) {
    if (el.getAttribute('aria-invalid') !== 'true') return;
    el.removeAttribute('aria-invalid');
    const out = form.querySelector(`#${el.id}-e`); if (out) out.hidden = true;
    el.setAttribute('aria-describedby', (el.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== `${el.id}-e`).join(' '));
  }
  function submitTell() {
    if (draft.path === 'explore') {
      if (words(draft.love) < 5) return err('wl-love', t('A few more words, please. Even one line about what you enjoy helps.'));
    } else if (words(draft.does) < 2) {
      return err('wl-does', draft.path === 'start' ? t('Tell me your idea in a few words, so I can help.') : t('Tell me in a few words what your business does.'));
    }
    runRead();
  }

  /* ---------------------------------------------------------------- 2 · read: Conroy answers in a card */
  const READ = {
    have: ['HERE’S WHAT I', 'UNDERSTOOD.'],
    start: ['HERE’S HOW', 'WE START.'],
    explore: ['THREE THAT', 'FIT YOU.'],
  };
  let reading = null;                               // { ctl, quickT } while the AI reads
  function stopReading() { wl.classList.remove('is-reading'); if (!reading) return; clearTimeout(reading.quickT); reading.ctl.abort(); reading = null; }
  ctx.onCleanup(stopReading);

  async function runRead() {
    stopReading();
    heading(panels.read.querySelector('h2'), READ[draft.path] || READ.have);
    const local = localRead(draft);
    draft.read = null;
    show('read');
    renderThinking();
    setMark('thinking');
    wl.classList.add('is-reading');
    const my = { ctl: new AbortController(), quickT: 0 };
    reading = my;
    my.quickT = setTimeout(() => { if (reading === my) readHost.querySelector('[data-quick]')?.removeAttribute('hidden'); }, 4000);
    const r = await ask({ system: SYSTEM, input: aiInput(draft), json: true, business: false, signal: my.ctl.signal, tier: 'quick', timeout: 20000 });
    if (reading !== my) return;                     // they edited, took the quick read, or left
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
      <div class="card card--neural wl-read__card is-thinking">
        <div class="wl-read__who"><conroy-mark size="44" state="thinking"></conroy-mark><p class="wl-read__status"><span class="neural-text">Reading what you wrote…</span></p></div>
        <div class="wl-read__skel">${ui.skeleton('title', 1)}${ui.skeleton('text', 3)}</div>
        <button class="btn btn--quiet btn--sm wl-read__quick" type="button" data-quick hidden>Use my quick read instead</button>
      </div>`;
    paintFoot();
  }
  function renderRead() {
    const r = draft.read; if (!r) return;
    const tn = r.source === 'ai' ? ' translate="no"' : '';       // the AI already wrote it in the person's language
    const name = clean(draft.name);
    const note = r.source === 'local' ? `<p class="wl-read__src">${icon('info', { size: 16 })}<span>A quick read made on this device. You can change any of it later in Account.</span></p>` : '';
    if (draft.path === 'explore') {
      readHost.innerHTML = `
        <p class="wl-read__lead"${tn}>${esc(r.summary)}</p>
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
      const list = draft.path === 'start' ? r.firstSteps : r.focus;
      readHost.innerHTML = `
        <div class="card card--neural wl-read__card">
          <div class="wl-read__who"><conroy-mark size="44"></conroy-mark><p class="wl-read__status">${draft.path === 'start' ? 'Your idea, in my words' : 'Your business, in my words'}</p></div>
          ${name ? `<p class="wl-read__name" translate="no">${esc(name)}</p>` : ''}
          <p class="wl-read__summary"${tn}>${esc(r.summary)}</p>
          ${r.industry ? `<p class="wl-read__ind"><span class="pill pill--gold"><span class="sr-only">Industry: </span><span translate="no">${esc(r.industry)}</span></span></p>` : ''}
          <p class="eyebrow eyebrow--gold wl-read__eyebrow">${draft.path === 'start' ? 'Your first 3 steps' : 'First, I’ll help you'}</p>
          <ol class="wl-read__list" role="list">${list.map((x, i) => `<li style="--i:${i}"><span class="wl-read__n" aria-hidden="true">${i + 1}</span><span${tn}>${esc(x)}</span></li>`).join('')}</ol>
        </div>
        ${note}`;
    }
  }
  readHost.addEventListener('click', e => {
    if (e.target.closest('[data-quick]')) {
      if (!reading) return;
      stopReading();
      finishRead(localRead(draft));
      return;
    }
    const pick = e.target.closest('[data-pick]');
    if (pick) { draft.pick = pick.dataset.pick === 'all' ? 'all' : Number(pick.dataset.pick); save(); afterRead(); }
  }, { signal: ctx.signal });

  function afterRead() {
    if (addMode) return finish();
    show('here');
  }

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
  if (!addMode) unlockSupport().then(s => { if (!root.isConnected) return; ul = s; paintUnlock(); }).catch(() => {});
  ulBtn.addEventListener('click', async () => {
    if (ulBtn.getAttribute('aria-busy') === 'true') return;
    if (unlockIsOn()) { unlockDisable(); paintUnlock(t('Off. You can switch it on any time in Account.')); return; }
    if (!ul.available) { paintUnlock(ulDefault()); ui.announce(ulDefault()); return; }
    ulBtn.setAttribute('aria-busy', 'true');
    const r = await unlockEnable();
    ulBtn.removeAttribute('aria-busy');
    if (!root.isConnected) return;
    paintUnlock(r.ok ? t('On. Next time, {label} opens the app.', { label: labelText(friendlyLabel(r.label || ul.label)) }) : t(r.message));
  }, { signal: ctx.signal });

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
    saving = true; next.setAttribute('aria-busy', 'true');
    const r = await pin.set(newPin, { email: input.value });
    saving = false; next.removeAttribute('aria-busy');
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

  /* ---------------------------------------------------------------- finish: the new business becomes active */
  function profile() {
    const r = draft.read || localRead(draft);
    const owner = clean(draft.owner).slice(0, 40);
    const base = { owner: owner || undefined, about: clean(draft.path === 'explore' ? draft.love : draft.does) };
    if (draft.path === 'explore') {
      const m = typeof draft.pick === 'number' ? r.matches[draft.pick] : null;
      if (m) {
        const k = kindFor(`${m.name} ${m.industry}`);
        const steps = [m.firstStep, ...(k ? k.steps : GENERIC.steps).map(x => t(x))].filter(Boolean).slice(0, 3);
        return { ...base, name: m.name, nameFrom: 'idea', stage: 'starting', does: m.name, industry: m.industry,
          ai: { summary: m.why, focus: (k ? k.focus : GENERIC.focus).map(x => t(x)), firstSteps: steps, matches: [m, ...r.matches.filter(x => x !== m)].map(({ name, why, firstStep }) => ({ name, why, firstStep })) } };
      }
      return { ...base, name: owner ? t('{name}’s next business', { name: owner }) : '', nameFrom: 'default', stage: 'exploring', does: '', industry: '',
        ai: { summary: r.summary, focus: [], firstSteps: [], matches: r.matches.map(({ name, why, firstStep }) => ({ name, why, firstStep })) } };
    }
    const stage = draft.path === 'start' ? 'starting' : 'running';
    const industry = clean(draft.industry) || r.industry;
    // no name given: a working name from their idea, else from the industry, else a default one (with their name if we have it)
    const typed = clean(draft.name);
    const ind = clean(industry).replace(/[.!]+$/, '');
    const work = typed ? '' : workingName(draft.does) || (ind && words(ind) <= 4 && ind.length <= 32 ? ucfirst(t('{thing} business', { thing: lcfirst(ind) })) : '');
    const name = typed || work || (owner ? (stage === 'starting' ? t('{name}’s new business', { name: owner }) : t('{name}’s business', { name: owner })) : '');
    const nameFrom = typed ? 'owner' : work ? 'idea' : 'default';
    return { ...base, name, nameFrom, stage, does: clean(draft.does), industry,
      ai: { summary: r.summary, focus: r.focus, firstSteps: stage === 'starting' ? r.firstSteps : [], matches: [] } };
  }
  function goBack() {
    if (cameFrom && history.length > 1) {
      const h0 = location.hash;
      history.back();
      setTimeout(() => { if (location.hash === h0) ctx.navigate(cameFrom); }, 400);      // nothing to go back to: go there instead
    } else ctx.navigate('#home');
  }
  function finish({ pinOn = false } = {}) {
    if (!draft.path) return goSample();
    stopReading();
    const p = business.add(profile());               // stored, and active
    rememberOnboarding(p);
    ui.store.remove(DRAFT);
    draft.path = '';                                 // the cleanup must not save it again
    glint(); ui.haptic([10, 40, 16]);
    if (addMode) {
      ui.toast(t('Added {name}. It’s your active business now.', { name: p.name }), { tone: 'success', icon: 'check' });
      goBack();
    } else {
      if (pinOn) ui.toast(t('Your app PIN is on.'), { tone: 'success', icon: 'lock' });
      ctx.navigate('#home');
    }
  }
  /** CHANGES §10: what the person told Conroy here becomes the first things in Conroy's Brain (their own words only). */
  function rememberOnboarding(p) {
    try {
      if (!p || !brain.isOn()) return;
      const src = { kind: 'onboarding', label: 'Onboarding' };
      const say = (topic, title, text) => { text = clean(text); if (text) brain.remember({ businessId: p.id, topic, title, text: text.slice(0, 600), source: src }); };
      const owner = clean(draft.owner);
      if (draft.path === 'explore') {
        say('about', t('What you love to do'), draft.love);
        const r = draft.read || localRead(draft);
        const m = typeof draft.pick === 'number' ? r.matches[draft.pick] : null;
        if (m) say('goals', t('Start {name}', { name: m.name }), [t('You picked {name} from my three matches.', { name: m.name }), m.firstStep ? t('First small step: {step}', { step: m.firstStep }) : ''].filter(Boolean).join(' '));
        (r.matches || []).filter(x => x !== m && x.name).forEach(x => say('ideas', x.name, x.why || x.name));
      } else {
        say('about', draft.path === 'start' ? t('Your idea') : t('What the business does'), draft.does);
        if (clean(draft.industry)) say('about', t('Industry'), draft.industry);
        // Conroy's plan from the read-back (what Home and the first chat show) is remembered too
        const local = localRead(draft), r = draft.read || local;
        const list = a => (Array.isArray(a) ? a.map(clean).filter(Boolean) : []);
        // "I want to start a candle business" → "You want to start a candle business." (the same phrasing as the read-back)
        if (draft.path === 'start') say('goals', t('Start the business'), local.summary);
        const focus = list(r.focus).length ? list(r.focus) : list(local.focus);
        if (focus.length) say('goals', t('Where I’ll help first'), focus.join('; '));
        const steps = list(r.firstSteps).length ? list(r.firstSteps) : list(local.firstSteps);
        if (draft.path === 'start' && steps.length) say('goals', t('First steps'), steps.join('; '));
      }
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
    if (cur === 'hello') return show('where');
    if (cur === 'tell') return submitTell();
    if (cur === 'read') { if (draft.read) afterRead(); return; }
    if (cur === 'here') return pinStep() ? goPin() : finish();
    if (cur === 'pin') return pinAt === 'email' ? savePin() : finish();
  }, { signal: ctx.signal });
  back.addEventListener('click', () => {
    if (cur === 'read') { stopReading(); renderTell(); return show('tell', { dir: -1 }); }
    if (cur === 'tell') return show('where', { dir: -1 });
    if (cur === 'where') return addMode ? goBack() : show('hello', { dir: -1 });
    if (cur === 'here') { if (draft.read) { renderRead(); return show('read', { dir: -1 }); } return show('tell', { dir: -1 }); }
    if (cur === 'pin') {
      if (pinAt === 'again' && chooser?.back()) return;                // "Type it again" → "Create your app PIN"
      if (pinAt === 'email') return renderPin('first');                // start the PIN again
      pad?.destroy(); pad = null;
      return show('here', { dir: -1 });
    }
  }, { signal: ctx.signal });
  skip?.addEventListener('click', () => { stopReading(); goSample(); }, { signal: ctx.signal });
  root.querySelector('[data-cancel]')?.addEventListener('click', () => { stopReading(); goBack(); }, { signal: ctx.signal });
  root.querySelector('[data-demo]').addEventListener('click', () => {
    ui.toast(t('Demo: this is a prototype. What you type stays in this browser on this device.'), { icon: 'info', duration: 5200 });
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- a new language: the translator swaps the markup; rebuild what code wrote */
  document.addEventListener('mc:lang', () => {
    paintLang(); paintFoot(); paintUnlock(); chooser?.relabel();
    if (cur === 'tell') { paintChips(); paintCount(); }
    if (cur === 'read' && draft.read && draft.read.source === 'local') { draft.read = localRead(draft); renderRead(); }
  }, { signal: ctx.signal });

  /* ---------------------------------------------------------------- the first entrance (after the launch, if one plays) */
  if (draft.path) renderTell();
  paintFoot();
  setMark(addMode ? 'listening' : 'idle');
  const first = () => { if (!root.isConnected) return; wl.classList.add('is-in'); enterPanel(panels[cur]); };
  if (ctx.reduceMotion || !R.classList.contains('launch-on')) first();
  else {
    const mo = new MutationObserver(() => { if (!R.classList.contains('launch-on')) { mo.disconnect(); first(); } });
    mo.observe(R, { attributes: true, attributeFilter: ['class'] });
    ctx.onCleanup(() => mo.disconnect());
    ctx.launch.then(() => { mo.disconnect(); if (!wl.classList.contains('is-in')) first(); });
  }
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
