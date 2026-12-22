// Meet Conroy · asking before guessing (docs/design-2026-12-22/ask-first.md, BUILD-BRIEF-preview-round5.md part B).
// The offline brain: when a job needs a fact Conroy cannot find, and a wrong guess would matter, he asks up to 3 short
// questions on ONE card, then does the job with the answers. Every question has tap answers, "Type my own" and
// "Skip, use your best judgement"; the main button always works (anything unanswered counts as a skip). Business facts
// are saved once (profile.facts and Conroy's Brain); job facts stay with the job (the last answer is offered next time).
//
//   import * as ask from '../ask.js';
//   ask.BANK                                → { [question key]: { q, taps, multi, scope, … } }   (ask-first.md section 3)
//   ask.JOBS                                → { [job key]: { keys, will, button, ml } }          (ask-first.md 5.1)
//   ask.needed(job, { profile, text, ctx }) → null | plan { job, keys, vars }   (nothing to ask → null)
//         ctx.keys   the questions worth asking for this message (caller's "Ask when"); default: the job's list
//         ctx.known  { key: value } facts the message or the screen already gives (never asked)
//         ctx.vars   data for the taps: products, customers, days, slots, sales, price, amount, industry …
//         ctx.limit  at most this many questions (3; "Help me with this" asks 2)
//   ask.cardHTML(plan, { cid })             → the card's HTML (a <form class="ask">), in the language in use
//   ask.wire(form, plan, { onDone })        → live "Then I'll …" line, own boxes, Skip, the main button
//   await ask.card(el, plan)                → renders + wires in el → { answers }   (for screens other than the chat)
//   ask.read(form, plan)                    → { key: { id, value, label } | 'SKIPPED' }
//   ask.save(profile, answers, plan)        → business facts → profile.facts + Conroy's Brain; job facts remembered
//                                             as "Same as last time"; two whole skips → "go ahead without asking"
//   ask.fact(profile, key)                  → a saved business fact's value ('' if none, or older than 90 days for
//                                             a price, an offer or hours: those are confirmed, not asked again)
//   ask.basedOnHTML(used) / basedOnText(used) → "Based on: US$40 (you said) · WhatsApp (your usual) · … (my choice)"
//   ask.justDoIt(text)                      → true for "just do it", "go ahead", "don't ask"
//   ask.usedLine(facts, { legal })          → "I used: … Change any of these before you confirm." (money); legal:
//                                             "I used: … Tap any of these to change it." (no Confirm button there)
//   ask.priceRec(profile, product) / priceFor → the saved price of THAT product (offer.price@<product>), never another's
//   ask.productsOf(profile)                 → what the business sells, one item each (for "Which one is it for?")
import { t } from './i18n.js';
import { esc, announce, toast } from './ui.js';
import * as business from './business.js';
import * as brain from './brain.js';
import { countryName, countryInfo, money as moneyIn, openCountrySheet, isCountry } from './country.js';
import { DEMO, dayName, timeIn } from './data.js';
import { productOf } from './advice.js';

const DAY = 864e5, STALE = 90 * DAY;
const KEY_LAST = 'mc-ask-last', KEY_SKIPS = 'mc-ask-skips';
const o = (id, label, extra) => ({ id, label, ...(extra || {}) });
const clip = (s, n = 400) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};

/* ------------------------------------------------------------------ the frame (all through t(), in all 19 languages) */
export const FRAME = {
  head: () => t('A few quick questions, so I get this right.'),
  own: () => t('Type my own'),
  skip: () => t('Skip, use your best judgement'),
  then: result => t('Then I’ll {result}.', { result }),
  remember: () => t("I'll remember your answers about the business, so I don't ask again."),
  usage: (amount, button) => t('This uses about {amount} of your plan. Nothing is used until you tap {button}.', { amount, button }),
  based: () => t('Based on:'),
  said: () => t('(you said)'), usual: () => t('(your usual)'), choice: () => t('(my choice)'),
  same: value => t('Same as last time: {value}', { value }),
  rememberPrice: (price, product) => t('Remember {price} as your price for {product}?', { price, product }),
  saved: () => t("Saved to Conroy's Brain"),
  working: () => t('Working out what I need to ask…'),
  used: facts => t('I used: {facts}. Change any of these before you confirm.', { facts }),
  // a legal answer has no Confirm button: each fact it used is tapped to change it (B-18)
  usedLegal: facts => t('I used: {facts}. Tap any of these to change it.', { facts }),
  // a price they skipped is a gap left for them in the draft, not a choice Conroy made (B-20)
  priceGap: () => t('price left for you to fill in'),
  pickAll: () => t('(pick all that fit)'),
  ends: () => t('When does it end?'),
  date: () => t('Pick a date'),
  answered: () => t('Thanks. I have what I need.'),
  minLink: () => t('The lowest a link can be is US$9.'),
};
/** The main buttons (B.2): each says what it does. */
export const BUTTONS = {
  write: () => t('Write it'), quote: () => t('Make the quote'), research: () => t('Start research'), deeper: () => t('Look deeper'),
  website: () => t('Build my website'), link: () => t('Make the link'), plan: () => t('Make my plan'),
  code: () => t('Make the code'), receipt: () => t('Make the receipt'), refund: () => t('Get the refund ready'), steps: () => t('Show me the steps'),
  invoice: () => t('Make the invoice'), add: () => t('Add them'), go: () => t('Go ahead'),
};

/* ------------------------------------------------------------------ the question bank (ask-first.md section 3, exact English) */
const DAYS = () => [o('mon', t('Mon')), o('tue', t('Tue')), o('wed', t('Wed')), o('thu', t('Thu')), o('fri', t('Fri')), o('sat', t('Sat')), o('sun', t('Sun'))];
const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/** Day taps in the order they come next, starting tomorrow (a pick-one list keeps 6, so the day cut off is today's). */
const fromTomorrow = xs => { const t0 = (new Date().getDay() + 1) % 7, at = x => (WEEK.indexOf(x.id) - t0 + 7) % 7; return xs.every(x => WEEK.includes(x.id)) ? [...xs].sort((a, b) => at(a) - at(b)) : xs; };
/** "Evening" → 18:00: the hour a post goes out for "When do your customers look at their phones most?" (Auto Post uses it too) */
export const POST_TIMES = Object.freeze({ morning: '08:00', lunch: '12:00', evening: '18:00', late: '20:30' });
/** The next open day from the day keys a person picked ("tue,wed"), starting tomorrow, as a day name; '' when none fit. */
export const nextDayFrom = ids => { const t0 = new Date().getDay(); for (let i = 1; i <= 7; i++) { const k = WEEK[(t0 + i) % 7]; if ((ids || []).includes(k)) return dayName(k, { cap: true }); } return ''; };
const list = (xs, n = 4) => (xs || []).filter(Boolean).slice(0, n).map(x => (typeof x === 'string' ? o(x, x, { data: true }) : { ...x, data: true }));
const someoneNew = () => o('new', t('Someone new'));
/**
 * BANK[key] = { q(v), taps(v) → [{ id, label, own?, date? }], taps2?(v), multi?, scope: 'B'|'J', topic? (Brain section) }
 * own: a tap that opens the "Type my own" box (for example "Type the amount"); date: a tap that opens a date box.
 */
export const BANK = {
  // 3.0 business facts used across many jobs
  'biz.currency': { scope: 'B', topic: 'money', q: () => t('Which currency do your customers pay in?'),
    taps: v => [o('local', v.local || 'J$'), ...(v.local === 'US$' ? [] : [o('usd', 'US$')]), o('both', t('Both'))] },
  'biz.country': { scope: 'B', topic: 'about', q: () => t('Which country is the business in, or will it be?'),
    taps: v => [o(v.country || 'JM', v.countryName || countryName(v.country || 'JM')), o('pick', t('Pick a country'), { country: true })] },
  'biz.channels': { scope: 'B', topic: 'customers', multi: true, q: () => t('Where do customers find you now?'),
    taps: () => [o('whatsapp', 'WhatsApp'), o('instagram', 'Instagram'), o('facebook', 'Facebook'), o('tiktok', 'TikTok'), o('walkins', t('Walk-ins')), o('friends', t('Friends and family')), o('nowhere', t('Nowhere yet'))] },
  'biz.post_where': { scope: 'B', topic: 'preferences', multi: true, q: () => t('Where do you post?'),
    taps: () => [o('instagram', 'Instagram'), o('facebook', 'Facebook'), o('tiktok', 'TikTok'), o('x', 'X'), o('threads', 'Threads'), o('youtube', 'YouTube'), o('whatsapp', t('WhatsApp, I’ll share it myself'))] },
  'biz.post_time': { scope: 'B', topic: 'preferences', q: () => t('When do your customers look at their phones most?'),
    taps: () => [o('morning', t('Morning')), o('lunch', t('Lunchtime')), o('evening', t('Evening')), o('late', t('Late night'))] },
  'biz.open_days': { scope: 'B', topic: 'dates', multi: true, q: () => t('Which days are you open?'),
    taps: () => [...DAYS(), o('online', t('I’m online every day'))] },
  'biz.sell_mode': { scope: 'B', topic: 'about', q: () => t('Do customers book a time with you, or order something?'),
    taps: () => [o('book', t('They book a time')), o('order', t('They order')), o('both', t('Both'))] },
  'biz.best_customer': { scope: 'B', topic: 'customers', q: () => t('Who is your best customer?'),
    taps: () => [o('nearby', t('People nearby')), o('parents', t('Parents')), o('young', t('Young adults')), o('business', t('Businesses')), o('schools', t('Schools or churches')), o('overseas', t('People overseas'))] },
  'biz.love': { scope: 'B', topic: 'customers', q: () => t('What do happy customers say they love about it?'),
    taps: () => [o('quality', t('The quality')), o('price', t('The price')), o('service', t('The service')), o('quick', t('It’s quick')), o('fresh', t('It’s made fresh'))] },
  'biz.cta': { scope: 'B', topic: 'preferences', q: () => t('After people see your post, what should they do?'),
    taps: () => [o('whatsapp', t('WhatsApp me')), o('call', t('Call me')), o('book', t('Book a time')), o('online', t('Buy online')), o('come', t('Come in'))] },
  'biz.tone': { scope: 'B', topic: 'preferences', q: () => t('How do you like to sound?'),
    taps: () => [o('warm', t('Warm and friendly')), o('short', t('Short and simple')), o('pro', t('Professional')), o('fun', t('Fun'))] },
  'biz.tax': { scope: 'B', topic: 'money', q: v => t('Do you add {tax} to your prices?', { tax: v.tax || 'GCT' }),
    taps: () => [o('yes', t('Yes, I’ll type the rate'), { own: true }), o('no', t('No, I’m not registered for it')), o('unsure', t('Not sure'))] },
  'biz.terms': { scope: 'B', topic: 'money', q: () => t('When do customers usually pay you?'),
    taps: () => [o('before', t('Before I start')), o('on', t('When they get it')), o('7', t('Within 7 days')), o('30', t('Within 30 days'))] },
  'biz.registered': { scope: 'B', topic: 'about', q: () => t('Is the business registered yet?'),
    taps: () => [o('yes', t('Yes')), o('no', t('Not yet')), o('unsure', t('Not sure'))] },
  'biz.structure': { scope: 'B', topic: 'about', q: () => t('Is it just you, or do you have partners?'),
    taps: () => [o('me', t('Just me')), o('partners', t('With partners')), o('company', t('A company')), o('unsure', t('Not sure yet'))] },

  // 3.1 sales
  'offer.price': { scope: 'B', topic: 'offers', q: v => (v.stale && v.price ? t('Still {price}?', { price: v.price }) : t('What’s the price?')),
    // "Yes" and "Use {price}, your usual" carry the saved price itself, so the answer is the price, never the word (B-01)
    taps: v => (v.price ? [v.stale ? o('usual', t('Yes'), { value: v.price }) : o('usual', t('Use {price}, your usual', { price: v.price }), { value: v.price })] : []) },
  'sale.product': { scope: 'J', q: () => t('Which one is it for?'), taps: v => list(v.products) },
  'sale.who': { scope: 'J', q: () => t('Who are you sending it to?'),
    taps: () => [o('past', t('People who bought before')), o('asked', t('People who asked but didn’t buy')), o('new', t('New people')), o('business', t('A business'))] },
  'sale.offer': { scope: 'J', q: () => t('Is there a real offer right now?'), ends: true,
    taps: () => [o('none', t('No offer')), o('money', t('Money off')), o('bonus', t('A bonus or extra')), o('delivery', t('Delivery included'))] },
  'fu.who': { scope: 'J', q: () => t('Who are you following up with?'), taps: v => [...list(v.customers, 5), someoneNew()] },
  'fu.last': { scope: 'J', q: () => t('What happened last time?'),
    taps: () => [o('price', t('They asked the price')), o('quote', t('I sent a quote')), o('later', t('They said “maybe later”')), o('quiet', t('They didn’t reply')), o('unpaid', t('They haven’t paid yet'))] },
  'fu.when': { scope: 'J', q: () => t('When should it go?'),
    taps: () => [o('now', t('Now')), o('morning', t('Tomorrow morning')), o('3days', t('In 3 days')), o('day', t('Pick a day'), { date: true })] },
  'obj.said': { scope: 'J', q: () => t('What did they say?'),
    taps: () => [o('expensive', t('It’s too expensive')), o('think', t('I need to think about it')), o('cheaper', t('I can get it cheaper')), o('works', t('I’m not sure it works')), o('later', t('Not right now'))] },
  'obj.can_offer': { scope: 'J', multi: true, q: () => t('What can you really offer them?'),
    taps: () => [o('smaller', t('A smaller option')), o('plan', t('A payment plan')), o('guarantee', t('A guarantee I really give')), o('proof', t('Proof from real customers')), o('nothing', t('Nothing extra'))] },
  'obj.who': { scope: 'J', q: () => t('Who is it?'), taps: v => [...list(v.customers, 5), someoneNew()] },
  'cost.unit': { scope: 'B', topic: 'money', q: () => t('What does one cost you to make or buy?'),
    taps: () => [o('type', t('Type the amount'), { own: true }), o('help', t('Help me add it up'))] },
  'cost.time': { scope: 'B', topic: 'offers', q: () => t('How long does one take you?'),
    taps: () => [o('30m', t('Under 30 minutes')), o('1h', t('About an hour')), o('half', t('Half a day')), o('day', t('A day or more'))] },
  'price.market': { scope: 'J', q: () => t('Do you know what others charge?'),
    taps: () => [o('yes', t('Yes, I’ll type it'), { own: true }), o('look', t('No, look it up for me'))] },
  'q.customer': { scope: 'J', q: () => t('Who is the quote for?'), taps: v => [...list(v.customers, 5), someoneNew()] },
  'q.items': { scope: 'J', q: () => t('What’s in it, and how many?'), taps: v => list(v.products) },
  'q.date': { scope: 'J', q: () => t('When is it needed by?'),
    taps: () => [o('week', t('This week')), o('month', t('This month')), o('date', t('Pick a date'), { date: true }), o('none', t('No date'))] },

  // 3.2 research
  'rs.decision': { scope: 'J', q: () => t('What will this help you decide?'),
    taps: v => (v.job === 'research.competitors'
      ? [o('prices', t('My prices')), o('what', t('What to sell')), o('advertise', t('How to advertise')), o('where', t('Where to sell'))]
      : [o('start', t('Whether to start it')), o('who', t('Who to sell to')), o('charge', t('What to charge')), o('where', t('Where to sell'))]) },
  'rs.where': { scope: 'J', q: () => t('Which country or area?'),
    taps: v => [o(v.country || 'JM', v.countryName || countryName(v.country || 'JM')), o('caribbean', t('The Caribbean')), o('usa', t('USA')), o('uk', t('UK')), o('canada', t('Canada')), o('world', t('Worldwide'))]
      .filter((x, i, a) => a.findIndex(y => y.label === x.label) === i).slice(0, 6) },
  'rs.what': { scope: 'J', q: () => t('What exactly should I look into?'), taps: () => [] },
  'rc.names': { scope: 'J', q: () => t('Do you know who they are?'), taps: () => [o('yes', t('Yes, I’ll name them'), { own: true }), o('find', t('Find them for me'))] },
  'sp.what': { scope: 'J', q: () => t('What do you need, and how many?'), taps: () => [o('u50', t('Under 50')), o('50', t('50 to 500')), o('500', t('500 or more'))] },
  'sp.where': { scope: 'J', q: () => t('Where should the supplier be?'),
    taps: v => { const c = v.countryName || countryName(v.country || 'JM'); return [o('in', t('In {country}', { country: c })), o('ships', t('Ships to {country}', { country: c })), o('any', t('Anywhere'))]; } },
  'sp.when': { scope: 'J', q: () => t('When do you need it by?'), taps: () => [o('week', t('This week')), o('month', t('This month')), o('norush', t('No rush'))] },
  'pr.what': { scope: 'J', q: () => t('What exactly? Size, type or quality.'), taps: () => [] },
  'pr.side': { scope: 'J', q: () => t('Are you buying it or selling it?'), taps: () => [o('buy', t('Buying it (my cost)')), o('sell', t('Selling it (what customers pay)'))] },
  'gr.stage': { scope: 'B', topic: 'about', q: () => t('Where is the business now?'), taps: () => [o('idea', t('Just an idea')), o('started', t('Started, not registered')), o('registered', t('Registered'))] },
  'gr.use': { scope: 'J', multi: true, q: () => t('What is the money for?'),
    taps: () => [o('equipment', t('Equipment')), o('stock', t('Stock')), o('training', t('Training')), o('marketing', t('Marketing')), o('hiring', t('Hiring'))] },
  'rl.topic': { scope: 'J', q: () => t('What is it about?'),
    taps: () => [o('register', t('Registering')), o('tax', t('Tax')), o('hiring', t('Hiring someone')), o('online', t('Selling online')), o('import', t('Importing or exporting')), o('permits', t('Food or health permits'))] },

  // 3.3 posts
  'po.about': { scope: 'J', q: () => t('What is this post about?'),
    taps: () => [o('product', t('A product')), o('offer', t('An offer')), o('news', t('News or opening hours')), o('tip', t('A tip for customers')), o('behind', t('Behind the scenes'))] },
  'po.offer': { scope: 'J', q: () => t('What’s the offer, and when does it end?'), taps: () => [o('date', t('Pick a date'), { date: true })] },
  'po.when': { scope: 'J', q: () => t('When should it go out?'), taps: () => [o('today', t('Today')), o('tomorrow', t('Tomorrow')), o('pick', t('Pick a day and time'), { date: true })] },

  // 3.4 Storefront
  'st.kind': { scope: 'J', q: () => t('What are you selling?'),
    taps: () => [o('E-book', t('A guide or e-book')), o('Template', t('Templates')), o('Course', t('A course')), o('Other', t('Checklists or planners'))] },
  'st.buyer': { scope: 'J', q: v => (v.job === 'store.ideas' ? t('Who would buy it?') : t('Who is it for?')), taps: v => list(v.buyers, 3) },
  'st.result': { scope: 'J', q: () => t('What will they be able to do after?'), taps: () => [] },
  'st.price': { scope: 'J', q: () => t('What price? The lowest is US$9.'), taps: () => [o('help', t('Help me work it out'))] },
  'st.asked': { scope: 'B', topic: 'offers', q: () => t('What do people often ask you for help with?'), taps: () => [] },
  'st.range': { scope: 'J', q: () => t('What price feels right for it?'), taps: () => [o('9', t('US$9 to US$19')), o('20', t('US$20 to US$49')), o('50', t('US$50 or more'))] },

  // 3.5 payment links and invoices
  'link.amount': { scope: 'J', q: () => t('How much, and in which currency?'),
    taps: v => (v.amount ? [o('usd', t('{amount} in US$', { amount: v.amount })), ...(v.local && v.local !== 'US$' ? [o('local', t('{amount} in {local}', { amount: v.amount, local: v.local }))] : [])] : []) },
  'link.repeat': { scope: 'J', q: () => t('One payment, or every month?'), taps: () => [o('one_time', t('One payment')), o('monthly', t('Every month'))] },
  'link.for': { scope: 'J', q: () => t('What is the payment for?'), taps: v => list(v.products) },
  'dc.code': { scope: 'J', q: () => t('What should people type at checkout?'), taps: v => (v.percent ? [o(`SAVE${v.percent}`, `SAVE${v.percent}`)] : []) },
  'dc.ends': { scope: 'J', q: () => t('When does it end?'), taps: () => [o('date', t('Pick a date'), { date: true }), o('off', t('When I turn it off'))] },
  'inv.customer': { scope: 'J', q: () => t('Who is it for?'), taps: v => [...list(v.customers, 5), someoneNew()] },
  'inv.items': { scope: 'J', q: () => t('What’s on it, and how many?'), taps: v => list(v.products) },
  'rc.paid': { scope: 'J', q: () => t('When did they pay, and in which currency?'),
    taps: () => [o('today', t('Today')), o('yesterday', t('Yesterday')), o('date', t('Pick a date'), { date: true })],
    taps2: v => [o('USD', 'US$'), ...(v.local && v.local !== 'US$' ? [o('local', v.local)] : [])] },
  'rf.sale': { scope: 'J', q: () => t('Which sale, and how much back?'), taps: v => list(v.sales, 4), taps2: () => [o('all', t('All of it')), o('part', t('Part of it'))] },

  // 3.6 website
  'ws.goal': { scope: 'B', topic: 'goals', q: () => t('What should the website do first?'),
    taps: () => [o('orders', t('Take orders')), o('bookings', t('Take bookings')), o('work', t('Show my work and get enquiries')), o('info', t('Share information'))] },
  'ws.look': { scope: 'B', topic: 'preferences', q: () => t('How should it feel?'),
    taps: () => [o('warm', t('Warm and friendly')), o('clean', t('Clean and simple')), o('bold', t('Bold and bright')), o('calm', t('Calm and premium'))] },
  'ws.address': { scope: 'B', topic: 'about', q: () => t('What name should be in the web address?'), taps: v => (v.slug ? [o(v.slug, v.slug)] : []) },

  // 3.7 CRM records
  'cu.contact': { scope: 'J', q: () => t('What’s their name, and the best way to reach them?'), taps: () => [o('whatsapp', 'WhatsApp'), o('phone', t('Phone')), o('email', t('Email'))] },
  'cu.consent': { scope: 'J', q: () => t('Did they agree to get messages from you?'), taps: () => [o('yes', t('Yes, they agreed')), o('no', t('Not yet')), o('unsure', t('Not sure'))] },
  'cu.owner': { scope: 'J', q: () => t('Who looks after them?'), taps: v => [o('me', t('Me')), ...list(v.people, 5)] },
  'pe.email': { scope: 'J', q: () => t('What’s their email? They’ll sign in with it.'), taps: () => [] },
  'pe.dept': { scope: 'J', q: () => t('Which department?'), taps: v => [...list(v.departments, 5), o('new', t('A new department'))] },
  'pe.access': { scope: 'J', q: () => t('What should they be able to do?'),
    taps: v => (v.crmOnly ? [o('full', t('Full access')), o('ops', t('Operations')), o('salesmgr', t('Sales manager')), o('rep', t('Sales rep'))] : [o('manager', t('Manager')), o('staff', t('Staff'))]) },
  'dp.lead': { scope: 'J', q: () => t('Who leads this department?'), taps: v => [o('me', t('Me for now')), ...list(v.people, 5)] },

  // 3.8 legal
  'lg.topic': { scope: 'J', q: () => t('What is it about?'),
    taps: () => [o('register', t('Registering')), o('tax', t('Tax')), o('hiring', t('Hiring someone')), o('contract', t('A contract')), o('data', t('Customer data')), o('online', t('Selling online'))] },

  // 3.9 the five things
  'plan.goal_30_days': { scope: 'B', topic: 'goals', q: () => t('What do you want most in the next 30 days?'),
    taps: () => [o('first', t('My first sales')), o('more', t('More customers')), o('each', t('More from each customer')), o('organised', t('Get organised'))] },
  'biz.start_budget': { scope: 'B', topic: 'money', q: () => t('How much can you put in to start? You can skip this.'),
    taps: () => [o('none', t('Nothing for now')), o('u100', t('Under US$100')), o('100', t('US$100 to US$500')), o('500', t('Over US$500'))] },
  'biz.hours_week': { scope: 'B', topic: 'goals', q: () => t('How many hours a week can you give it?'),
    taps: () => [o('few', t('A few hours')), o('part', t('Part-time')), o('full', t('Full-time'))] },

  // 3.10 other places in chat, and the 5.3 places
  'goal.result': { scope: 'J', q: () => t('What do you want this to get you?'),
    taps: () => [o('orders', t('More orders')), o('bookings', t('More bookings')), o('paid', t('Get paid')), o('time', t('Save time'))] },
  'biz.reach': { scope: 'B', topic: 'customers', q: () => t('About how many people could you message today?'),
    taps: () => [o('u10', t('Under 10')), o('10', t('10 to 30')), o('30', t('30 to 100')), o('100', t('More than 100'))] },
  'cap.use': { scope: 'J', q: () => t('What do you need the money for?'), taps: () => [o('stock', t('Stock')), o('equipment', t('Equipment')), o('place', t('A place to work')), o('marketing', t('Marketing'))] },
  'cap.amount': { scope: 'J', q: () => t('About how much? You can skip this.'), taps: () => [o('u500', t('Under US$500')), o('500', t('US$500 to US$5,000')), o('5000', t('More than US$5,000'))] },
  'cap.when': { scope: 'J', q: () => t('By when?'), taps: () => [o('month', t('This month')), o('3m', t('In 3 months')), o('year', t('This year'))] },
  'biz.product': { scope: 'B', topic: 'offers', q: () => t('In a few words, what do you sell?'), taps: () => [] },
  'biz.industry': { scope: 'B', topic: 'about', q: v => t('Is this right: {industry}?', { industry: v.industry || '' }), taps: () => [o('yes', t('Yes')), o('change', t('Change'), { own: true })] },
  'biz.has_name': { scope: 'B', topic: 'about', q: () => t('Do you have a name yet?'), taps: () => [o('yes', t('Yes, I’ll type it'), { own: true }), o('suggest', t('Not yet, suggest one'))] },
  'job.day': { scope: 'J', q: () => t('Which day?'), taps: v => fromTomorrow(v.days?.length ? v.days : DAYS()).slice(0, 6) },
  'job.times': { scope: 'J', q: () => t('Which times are still open?'), taps: v => list(v.slots, 6), multi: true },
  custom: { scope: 'J', q: v => v.custom || '', taps: () => [] },

  // the business operating system (business-os.md 4.2 and 2.5, round 5 part D): new business facts, asked once
  'biz.main_goal': { scope: 'B', topic: 'goals', q: () => t('What matters most this quarter?'),
    taps: () => [o('sales', t('More sales')), o('customers', t('More customers')), o('paid', t('Get paid on time')), o('fewer', t('Work fewer hours')), o('launch', t('Launch something new'))] },
  'biz.hour_value': { scope: 'B', topic: 'money', q: () => t('What’s an hour of your time worth?'),
    taps: v => [...(v.hourEst ? [o('est', t('About {estimate}, from your records', { estimate: v.hourEst }), { value: v.hourEst })] : []),
      o('lo', t('Under {a}', { a: v.hourA })), o('mid', t('{a} to {b}', { a: v.hourA, b: v.hourB })), o('hi', t('More than {b}', { b: v.hourB }))] },
  'biz.best_work': { scope: 'B', topic: 'preferences', q: () => t('Which work do you most want to do yourself?'),
    taps: () => [o('selling', t('Selling')), o('work', t('Doing the work for customers')), o('care', t('Looking after customers')), o('plan', t('Planning and growing')), o('posts', t('Making posts and videos'))] },
  'biz.work_hours': { scope: 'B', topic: 'about', q: () => t('About how many hours a week do you work?'),
    taps: () => [o('u20', t('Under 20')), o('20', t('20 to 40')), o('40', t('40 to 60')), o('60', t('Over 60'))] },
  'sales.fit_rules': { scope: 'B', topic: 'customers', multi: true, q: () => t('What makes a good lead for you?'),
    taps: v => [o('budget', t('Budget over {x}', { x: v.fitBudget || 'US$200' })), o('area', t('In my area')), o('month', t('Needs it this month')), o('biz', t('A business, not a person'))] },
  'biz.field': { scope: 'B', topic: 'about', q: () => t('What’s your field, in a few words?'), taps: v => list([v.industry], 1) },
  'fin.books_help': { scope: 'B', topic: 'money', q: () => t('Who helps with your books?'),
    taps: v => [...list(v.people, 3), o('me', t('Just me')), o('outside', t('An accountant outside'))] },
  'os.msgs': { scope: 'B', topic: 'decisions', q: () => t('Who on your team can take messages?'), taps: v => [...list(v.people, 4), o('none', t('Nobody yet'))] },
  // job questions (the ready jobs in business-os.md 2.5)
  'os.meeting': { scope: 'J', q: () => t('What is the meeting for?'),
    taps: () => [o('decide', t('Decide something')), o('plan', t('Plan work')), o('check', t('Check progress')), o('customer', t('Meet a customer'))] },
  'os.there': { scope: 'J', multi: true, q: () => t('Who was there?'), taps: v => list(v.people, 5) },
  'os.customer': { scope: 'J', q: () => t('Who is it?'), taps: v => [...list(v.customers, 5), someoneNew()] },
  'os.new_customer': { scope: 'J', q: () => t('Who is the new customer?'), taps: v => [...list(v.customers, 5), someoneNew()] },
  'os.bought': { scope: 'J', q: () => t('What did they buy?'), taps: v => list(v.products) },
  'os.next_fit': { scope: 'J', q: () => t('What fits them next?'), taps: v => list(v.products) },
  'os.offer': { scope: 'J', q: () => t('What are you offering?'), taps: v => list(v.products) },
  'os.winback': { scope: 'J', q: () => t('What can you really offer to bring them back?'),
    taps: () => [o('reminder', t('A reminder only')), o('off', t('Money off')), o('bonus', t('A bonus or extra')), o('nothing', t('Nothing extra'))] },
  'os.said': { scope: 'J', q: () => t('What did they say?'),
    taps: () => [o('late', t('Late')), o('unhappy', t('Not happy with it')), o('wrong', t('Wrong item')), o('rude', t('Rude service'))] },
  'os.fix': { scope: 'J', q: () => t('What can you offer?'),
    taps: () => [o('redo', t('Redo it')), o('refund', t('Refund')), o('nexttime', t('Money off next time')), o('sorry', t('Sorry only'))] },
  'os.look': { scope: 'J', multi: true, q: () => t('Where should I look?'),
    taps: v => [o('msgs', t('My messages')), o('notes', t('My notes')), ...(v.job === 'mkt.customer_words' || v.job === 'prd.customers_say' ? [o('reviews', t('Reviews'))] : []), ...(v.job === 'prd.customers_say' ? [] : [o('paste', t('Paste them'), { own: true })])] },
  'os.lead': { scope: 'J', q: () => t('Which lead?'), taps: v => list(v.leads || v.customers, 4) },
  'os.reach': { scope: 'J', q: () => t('How will you reach them?'), taps: () => [o('call', t('Call')), o('whatsapp', 'WhatsApp')] },
  'os.where': { scope: 'J', q: () => t('Where?'), taps: () => [o('instagram', 'Instagram'), o('whatsapp', 'WhatsApp'), o('facebook', 'Facebook')] },
  'os.proof': { scope: 'J', q: () => t('Any proof to share?'), taps: () => [o('review', t('A review')), o('photo', t('A photo of work')), o('none', t('None'))] },
  'os.watches': { scope: 'J', q: v => (v.job === 'mkt.whats_working' ? t('Who watches?') : t('Who is it for?')), taps: v => list([v.bestCustomer], 1) },
  'os.topic': { scope: 'J', q: () => t('What is it about?'), taps: v => [...list(v.products, 3), ...(v.job === 'mkt.email' ? [o('news', t('News'))] : [])] },
  'os.story': { scope: 'J', q: () => t('A true story?'), taps: () => [o('memory', t('Use one from Memory'))] },
  'os.platform': { scope: 'J', q: () => t('Which platform?'), taps: () => [o('meta', t('Facebook and Instagram')), o('tiktok', 'TikTok'), o('youtube', 'YouTube'), o('google', 'Google')] },
  'os.budget': { scope: 'J', q: () => t('What can you spend?'), taps: () => [o('u50', t('Under US$50')), o('50', t('US$50 to 200')), o('more', t('More than {b}', { b: 'US$200' }))] },
  'os.post': { scope: 'J', q: () => t('Which one?'), taps: v => list(v.posts, 3) },
  'os.role': { scope: 'J', q: () => t('What’s the role?'), taps: v => list(v.departments, 3) },
  'os.hours': { scope: 'J', q: () => t('What hours?'), taps: () => [o('full', t('Full time')), o('part', t('Part time')), o('few', t('A few days'))] },
  'os.pay': { scope: 'J', q: () => t('What will you pay?'), taps: () => [o('type', t('Type it'), { own: true })] },
  'os.length': { scope: 'J', q: () => t('How long is each interview?'), taps: () => [o('15', t('15 min')), o('30', t('30 min')), o('60', t('1 hour'))] },
  'os.person': { scope: 'J', q: () => t('Who?'), taps: v => [...list(v.people, 5), someoneNew()] },
  'os.when': { scope: 'J', q: () => t('When should I do it?'),
    taps: () => [o('msg', t('When a message comes in')), o('morning', t('Every morning')), o('monday', t('Every Monday')), o('late', t('When an invoice is late'))] },
  'os.what': { scope: 'J', q: () => t('What should I do then?'), taps: () => [] },
  'os.check': { scope: 'J', q: () => t('After the first week, should I still check with you first?'), taps: () => [o('always', t('Every time')), o('unusual', t('Only if something is unusual'))] },
  'os.ideas': { scope: 'J', q: () => t('Which ideas?'), taps: () => [o('memory', t('Use my ideas in Memory'))] },
  'os.have': { scope: 'J', q: () => t('What do you have for it?'), taps: () => [o('time', t('Time only')), o('money', t('Some money')), o('both', t('Time and money'))] },
  'os.what_is': { scope: 'J', q: v => (v.job === 'prd.small_test' ? t('What do you want to try?') : v.job === 'prd.whats_new' ? t('What’s new?') : t('What is it?')), taps: () => [] },
  'os.spend': { scope: 'J', q: () => t('How much can you spend on it?'), taps: () => [o('nothing', t('Nothing extra')), o('u50', t('Under US$50')), o('more', t('More than {b}', { b: 'US$50' }))] },
  'os.project': { scope: 'J', q: () => t('Which project?'), taps: v => list(v.projects, 3) },
  'os.wrong': { scope: 'J', q: v => (v.job === 'build.tests' ? t('Which part?') : t('What went wrong?')), taps: () => [] },
  'os.deciding': { scope: 'J', q: () => t('What are you deciding?'), taps: () => [] },
  'os.by_when': { scope: 'J', q: () => t('By when?'), taps: () => [o('today', t('Today')), o('week', t('This week')), o('month', t('This month'))] },
};
// Keys for business facts kept on the profile; prices, offers and hours older than 90 days are confirmed, not asked again
// (a product's own price is kept as 'offer.price@<product>' and is dated the same way)
const DATED = new Set(['offer.price', 'biz.open_days', 'sale.offer']);
const isDated = key => DATED.has(key) || String(key).startsWith('offer.price@');

/* ------------------------------------------------------------------ the jobs (ask-first.md 5.1: one catalogue) */
const ML = new Set(['fin.refund', 'fin.payment_link', 'fin.discount_code', 'fin.invoice', 'sales.quote', 'fin.receipt', 'legal.advice', 'research.rules', 'research.grants']);
const label = (a, k) => (a && a[k] && a[k] !== 'SKIPPED' ? a[k].label : '');
const idsOf = (a, k) => (a && a[k] && a[k] !== 'SKIPPED' ? (a[k].ids || [a[k].id]).filter(Boolean) : []);
/** The follow-up day a card promises when the chat gives none: tomorrow (the local answer says "send the follow-up
 *  tomorrow"), never a fixed weekday. */
const tomorrowName = () => dayName(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][(new Date().getDay() + 1) % 7], { cap: true });
export const JOBS = {
  'sales.message': { keys: ['offer.price', 'sale.product', 'sale.who', 'sale.offer', 'biz.channels', 'biz.love'], button: BUTTONS.write, name: () => t('sales messages'),
    will: (a, v) => t('Then I’ll write your sales message for {channel}, ready to send, and a follow-up for {day}.', { channel: firstOf(label(a, 'biz.channels')) || v.channel || 'WhatsApp', day: v.followDay || tomorrowName() }) },
  'sales.follow_up': { keys: ['fu.who', 'fu.last', 'fu.when'], button: BUTTONS.write, name: () => t('follow-ups'),
    will: (a, v) => t('Then I’ll write the follow-up, ready to send, and remind you on {day} if they don’t reply.', { day: v.followDay || tomorrowName() }) },
  'sales.objection': { keys: ['obj.said', 'obj.can_offer', 'obj.who'], button: BUTTONS.write, name: () => t('replies to objections'),
    will: () => t('Then I’ll write your reply, calm and honest, and a follow-up if they go quiet.') },
  'sales.pricing': { keys: ['cost.unit', 'cost.time', 'price.market'], button: BUTTONS.write, name: () => t('pricing'),
    will: () => t('Then I’ll give you a price, show how I worked it out, and write how to say it to customers.') },
  'sales.quote': { keys: ['q.customer', 'q.items', 'biz.tax', 'q.date'], button: BUTTONS.quote, name: () => t('quotes'),
    will: () => t('Then I’ll make the quote as a PDF, ready for you to check and send.') },
  'sales.plan': { keys: ['biz.channels', 'biz.reach'], button: BUTTONS.plan, name: () => t('sales plans'),
    will: () => t('Then I’ll make your seven-day plan and write the first message, ready to send.') },
  'research.market': { keys: ['rs.decision', 'rs.where', 'rs.what'], button: BUTTONS.research, usage: true, name: () => t('research'),
    will: () => t('Then I’ll look into it and bring back a clear answer, with a link for every source.') },
  'research.competitors': { keys: ['rc.names', 'rs.where', 'rs.decision'], button: BUTTONS.research, usage: true, name: () => t('research'),
    will: () => t('Then I’ll compare them side by side, with links, and show where you can win.') },
  'research.suppliers': { keys: ['sp.what', 'sp.where', 'sp.when'], button: BUTTONS.research, usage: true, name: () => t('research'),
    will: () => t('Then I’ll find suppliers that fit, cheapest first where prices are shown, with links. I won’t contact or buy from anyone.') },
  'research.prices': { keys: ['pr.what', 'pr.side', 'rs.where'], button: BUTTONS.research, usage: true, name: () => t('research'),
    will: () => t('Then I’ll find what it sells for now, with the place, the date and a link for each price.') },
  'research.grants': { keys: ['biz.country', 'gr.stage', 'gr.use'], button: BUTTONS.research, usage: true, name: () => t('research'),
    will: () => t('Then I’ll find grants and funding you may qualify for, with deadlines and the official links.') },
  'research.rules': { keys: ['biz.country', 'rl.topic', 'biz.registered'], button: BUTTONS.research, usage: true, name: () => t('research'),
    will: (a, v) => t('Then I’ll explain the rules for {country} in plain words, with the official links.', { country: label(a, 'biz.country') || v.countryName || '' }) },
  'mkt.post': { keys: ['po.about', 'po.offer', 'offer.price', 'biz.post_where', 'biz.open_days', 'po.when'], button: BUTTONS.write, name: () => t('posts'),
    // the day and the time follow the answers as they come in (B-10): "Evening" → 18:00, the open days → the next one
    will: (a, v) => t('Then I’ll write the post and set it in Auto Post for {day} at {time}, ready for you to confirm.', {
      day: label(a, 'job.day') || label(a, 'po.when') || nextDayFrom(idsOf(a, 'biz.open_days')) || v.day || t('the next open day'),
      time: timeIn(POST_TIMES[idsOf(a, 'biz.post_time')[0]] || v.time || '10:00') }) },
  'chat.unclear': { keys: ['goal.result'], button: BUTTONS.go, name: () => t('questions like this'),
    will: () => t('Then I’ll do the one thing that gets you there, ready to use.') },
  'fin.payment_link': { keys: ['link.amount', 'link.repeat', 'link.for'], button: BUTTONS.link,
    will: (a, v) => (v.receive ? t('Then I’ll make the link for you to check. You get {amount} before Whop’s processing fee.', { amount: v.receive }) : t('Then I’ll make the link for you to check.')) },
  'fin.discount_code': { keys: ['dc.code', 'dc.ends'], button: BUTTONS.code, will: () => t('Then I’ll make the code for you to check.') },
  'fin.invoice': { keys: ['inv.customer', 'inv.items', 'biz.tax', 'biz.terms'], button: BUTTONS.invoice, will: () => t('Then I’ll make the invoice as a PDF, ready for you to check and send.') },
  'fin.receipt': { keys: ['rc.paid'], button: BUTTONS.receipt, will: () => t('Then I’ll make the receipt for you to check.') },
  'fin.refund': { keys: ['rf.sale'], button: BUTTONS.refund, will: () => t('Then I’ll get the refund ready. Nothing is sent until you confirm.') },
  'fin.capital': { keys: ['cap.use', 'cap.amount', 'cap.when'], button: BUTTONS.plan, name: () => t('money to start or grow'),
    will: () => t('Then I’ll show you how to start with what you have, and what to test before you spend.') },
  'build.website': { keys: ['ws.goal', 'ws.look', 'ws.address'], button: BUTTONS.website, usage: true, name: () => t('websites'),
    will: () => t('Then I’ll build you a modern website and show it to you before anything goes live.') },
  'crm.customer': { keys: ['cu.contact', 'cu.consent', 'cu.owner'], button: BUTTONS.add, name: () => t('new customers'),
    will: () => t('Then I’ll add them to your customers and set the first follow-up.') },
  'crm.person': { keys: ['pe.email', 'pe.dept', 'pe.access'], button: BUTTONS.go, name: () => t('team invites'),
    will: (a, v) => t('Then I’ll fill in the invite for {name} on your Team page, ready for you to confirm.', { name: v.name || t('them') }) },
  'crm.department': { keys: ['dp.lead', 'pe.access'], button: BUTTONS.go, name: () => t('new departments'),
    will: () => t('Then I’ll set up the department, ready for you to check.') },
  'legal.advice': { keys: ['biz.country', 'lg.topic', 'biz.structure', 'biz.registered'], button: BUTTONS.steps,
    will: (a, v) => t('Then I’ll give you the steps for {country}, with the offices and official links.', { country: label(a, 'biz.country') || v.countryName || '' }) },
  'plan.five_things': { keys: ['plan.goal_30_days', 'biz.channels', 'biz.start_budget', 'biz.hours_week'], button: BUTTONS.plan, name: () => t('your plan'),
    will: () => t('Then I’ll make your five things, each with a day and the result it should bring.') },
  'store.product': { keys: ['st.kind', 'st.buyer', 'st.result'], button: BUTTONS.write, name: () => t('products'),
    will: () => t('Then I’ll write the title, the description and the cover, ready for you to check.') },
  'store.ideas': { keys: ['st.asked', 'st.buyer', 'st.range'], button: BUTTONS.write, name: () => t('product ideas'),
    will: () => t('Then I’ll pick the product that fits you best and draft it.') },
  'store.price': { keys: ['st.price'], button: BUTTONS.go, will: () => t('Then I’ll set the price, ready for you to check.') },
};
/* The business operating system's ready jobs (business-os.md 2.5, round 5 part D): the same catalogue. Each has its
   department (js/views/run.js), its name and its "What you get" line word for word, at most 3 questions, and
   another: true where Conroy makes one result and puts [Make another] under it (a script, an ad, a video idea). */
// research: true is a heavy job (business-os.md 2.0): it always shows the usage line, and its button is "Start research"
const osJob = (dept, title, get, keys = [], extra = {}) => ({ dept, title, get, keys, os: true, name: title, button: extra.research ? BUTTONS.research : BUTTONS.go,
  will: () => t('Then I’ll make it and show you the finished result.'), ...extra });
export const OS_JOBS = {
  // Communications
  'admin.sort': osJob('comms', () => t('Sort my inbox'), () => t('Your inbox in four piles, with replies drafted for the ones that need you'), ['os.msgs']),
  'admin.reply': osJob('comms', () => t('Reply like me'), () => t('One reply in your voice, ready to send')),
  'admin.agenda': osJob('comms', () => t('Meeting agenda'), () => t('A short agenda: why you are meeting, the points in order, and what must be decided before you leave'), ['os.meeting']),
  'admin.meeting_notes': osJob('comms', () => t('Notes and to-dos'), () => t('From a Smart Notes recording: what was decided, and who does what by when, filed as tasks'), ['os.there']),
  'admin.next_week': osJob('comms', () => t('Plan my next week'), () => t('Next week, day by day: your protected time first, everything else around it, and each day feeds your Daily Target')),
  // Customer Service
  'care.welcome_plan': osJob('care', () => t('Welcome a new customer'), () => t('A welcome message ready to send, and a short list for their first days (what you do, what they do) so they get what they paid for quickly'), ['os.new_customer', 'os.bought']),
  'care.might_leave': osJob('care', () => t('Customers who might leave'), () => t('The list from your records, each customer with one dated step and who does it'), ['os.winback']),
  'care.thank_you': osJob('care', () => t('Thank a regular customer'), () => t('A thank-you message for a customer who reached a milestone (their tenth visit, a year with you), with the next thing that fits them and how to book or buy it'), ['os.customer', 'os.next_fit']),
  'care.check_in': osJob('care', () => t('Check in with a big customer'), () => t('Talking points for a call with a regular customer: what they bought and how it went (from your records), one question to ask them, and one thing to offer next'), ['os.customer']),
  'care.complaint': osJob('care', () => t('Answer a complaint'), () => t('A calm, honest reply that offers only what is real, and who should handle it'), ['os.said', 'os.fix']),
  'care.questions': osJob('care', () => t('Answers to common questions'), () => t('The answer list for auto-replies, built from the questions customers really ask you'), ['os.look']),
  // Sales Team
  'sales.callback': osJob('sales', () => t('Call plan for a new lead'), () => t('A call plan for your newest lead: what to say first (about 30 seconds: who you are and why you are calling about what they asked), the two or three things to find out for your kind of business, and the next step to agree. Your notes save to the customer afterwards'), ['os.lead', 'sales.fit_rules', 'os.reach']),
  'sales.openers': osJob('sales', () => t('First messages to new followers'), () => t('For each person who followed or messaged you and is in your customer list, a first message written for them by name, sent one at a time after you check it, with a follow-up if they do not reply'), ['os.where', 'os.proof']),
  'sales.call_prep': osJob('sales', () => t('Before a sales call'), () => t('One page for the call: what you know about them from your records, what they asked for, the questions that matter for your kind of business, the price you will quote, and the next step to ask for'), ['os.customer', 'os.offer']),
  'sales.summary': osJob('sales', () => t('Sum up this conversation'), () => t('What they want, what is holding them back, and what happens next and when, filed to the customer'), ['os.customer']),
  'sales.won_lost': osJob('sales', () => t('Why we won or lost'), () => t('Once a month, what your closed sales have in common, each point with the sales behind it')),
  'sales.ready_to_buy': osJob('sales', () => t('Who’s ready to buy'), () => t('The list, with the reason for each person (“asked the price twice”)')),
  // Finance
  'fin.money_today': osJob('finance', () => t('Money today'), () => t('One sentence: what came in and went out yesterday, and about how much you have now')),
  'fin.money_ahead': osJob('finance', () => t('Money ahead'), () => t('The next 30 and 60 days from invoices, bills and your usual sales: the first date money may run short, and what would fix it')),
  'fin.unusual': osJob('finance', () => t('Anything unusual?'), () => t('The same expense twice, an amount far above the usual, a new payee or many refunds in a week, with the evidence. It never accuses anyone')),
  'fin.receipts': osJob('finance', () => t('Missing receipts'), () => t('Expenses with no photo, as a reminder list')),
  'fin.month_end': osJob('finance', () => t('Month-end checklist'), () => t('A tick list for closing the month: what to check, who does it and by which day, with your country’s tax name'), ['fin.books_help']),
  // Marketing
  'mkt.customer_words': osJob('marketing', () => t('What customers say'), () => t('Up to 12 points in your customers’ own words, grouped by what they want, each with where it came from'), ['os.look']),
  'mkt.ad_ideas': osJob('marketing', () => t('One ad, ready to run'), () => t('One ad for one platform: the words, a picture idea and the real proof behind it (a review or a result from your records)'), ['os.platform', 'os.watches', 'os.budget'], { another: true }),
  'mkt.email': osJob('marketing', () => t('Email to your customers'), () => t('One email ready to send from your own mailbox: a subject, a short note about something real this week, and one thing to do (book, buy or reply). Sent only after you approve, with an unsubscribe link and your address'), ['os.topic', 'biz.cta']),
  // Content Creation
  'mkt.whats_working': osJob('content', () => t('Your next video idea'), () => t('Looks at public posts and videos in your field that did well recently, and brings back the one idea to film first, fully drafted (a title, what to show first, what to say), built on your own stories, with a link to each post it learned from. Under it, at most two titles marked “Next week”. Never a copy of someone else’s post'), ['biz.field', 'os.watches', 'biz.post_where'], { another: true, usage: true, research: true }),
  'mkt.short_script': osJob('content', () => t('Short video script'), () => t('One script ready to film: it starts with a question customers really ask you, answers it with something true from your business, and ends with what to do next'), ['os.topic', 'os.story', 'biz.cta'], { another: true }),
  'mkt.long_outline': osJob('content', () => t('Longer video plan'), () => t('A plan for a video of about 5 minutes: what to show first, the parts in order, where a customer’s real words fit, what to ask viewers to do, and the extra shots to film'), ['os.topic', 'os.watches']),
  'mkt.reuse': osJob('content', () => t('Use it again'), () => t('One post or video turned into other shapes and scheduled in Auto Post'), ['os.post']),
  // Operations
  'ops.week': osJob('ops', () => t('Who does what this week'), () => t('A simple week for each person from tasks, bookings and guides, with a flag when one person carries too much')),
  'ops.busy_days': osJob('ops', () => t('Busy days ahead'), () => t('A warning before busy days, from past bookings, holidays and the seasons, with a suggestion for staff and stock')),
  'ops.reorder': osJob('ops', () => t('What to reorder'), () => t('The low-stock list with suppliers from Memory, and a draft order (approve to send)')),
  'ops.when_this_happens': osJob('ops', () => t('Hand this to Conroy'), () => t('A “When this happens” card from one sentence, a test run that sends nothing, and then you turn it on'), ['os.when', 'os.what', 'os.check']),
  // Human Resources
  'ppl.before_hire': osJob('hr', () => t('Before you hire'), () => t('What Conroy can take first, what is left for a person, the role in one line, the job post and a first-week plan')),
  'ppl.job_post': osJob('hr', () => t('Job post'), () => t('A plain, fair post: the work, the hours, the pay (your figure only, else “[PAY]”), how to apply'), ['os.role', 'os.hours', 'os.pay']),
  'ppl.interviews': osJob('hr', () => t('Book interviews'), () => t('Times offered from your calendar and the invitations drafted; you confirm each'), ['os.length']),
  'ppl.cv_notes': osJob('hr', () => t('Notes on applications'), () => t('Notes and questions to ask for each application, against the job’s must-haves. Conroy never ranks or rejects anyone. You decide'), ['os.role']),
  'ppl.first_week': osJob('hr', () => t('First week for a new person'), () => t('A checklist, the guides to read, who helps, and what “done” means by Friday'), ['os.person', 'os.role']),
  // Business Creation
  'prd.which_first': osJob('build', () => t('Which idea first?'), () => t('The one idea to try first from your list, for the time and money you have, with one line on why it beats the others'), ['os.ideas', 'os.have']),
  'prd.one_page': osJob('build', () => t('A plan on one page'), () => t('For something new: what it is, who it is for, what it costs to start, the first steps, and how you will know it is working'), ['os.what_is', 'os.watches']),
  'prd.small_test': osJob('build', () => t('Try it small first'), () => t('One small way to try the idea this week for little or no money, and the number that tells you to go ahead or stop'), ['os.what_is', 'os.spend']),
  'prd.customers_say': osJob('build', () => t('What customers are saying'), () => t('Once a month, a short note: what customers asked for most, what they liked and what they complained about, each with a real example and where it came from, and the one change Conroy recommends'), ['os.look']),
  'prd.whats_new': osJob('build', () => t('Tell customers what’s new'), () => t('A short message telling customers what is new and how it helps them, ready to post or send'), ['os.what_is']),
  'build.check': osJob('build', () => t('Check my change'), () => t('The security and legal check on the part of your website or app you just changed'), ['os.project']),
  'build.fix': osJob('build', () => t('Fix a problem'), () => t('Conroy finds what went wrong in your website or app, fixes the smallest part that solves it, and shows you it works'), ['os.wrong', 'os.project']),
  'build.howto': osJob('build', () => t('Update the how-to'), () => t('Your project’s how-to brought up to date with what changed'), ['os.project']),
  'build.tests': osJob('build', () => t('Check it still works'), () => t('Conroy tries what customers do on your site or app (open it, order, pay, book) and tells you what broke'), ['os.wrong']),
  'build.go_live': osJob('build', () => t('Before you go live'), () => t('A short tick list for putting your website or app live, and how to go back if something goes wrong'), ['os.project']),
  // Run my business (the owner's desk)
  'owner.week': osJob('owner', () => t('Check my week'), () => t('Where your week went, what it cost, and your hand-off list'), ['biz.main_goal', 'biz.hour_value', 'biz.best_work']),
  'owner.decide': osJob('owner', () => t('Help me decide'), () => t('One recommendation, the other ways considered and why not, and what would change Conroy’s mind'), ['os.deciding', 'os.by_when']),
  'owner.team_meeting': osJob('owner', () => t('Team meeting plan'), () => t('An agenda from your tasks and results: what was promised last week and whether it happened, this week’s priorities, who does what')),
  'owner.quarter': osJob('owner', () => t('Quarter report'), () => t('What changed since your starting points, the hand-offs running, what to stop, and your next three hand-offs')),
};
/* Each ready job's one "Next, I'll …" step under its result (business-os.md 2.5: one result, the "Based on" line and one
   next step). owner.week has none: it opens Check my week itself. */
const OS_NEXT = {
  'admin.sort': () => t('Next, I’ll draft replies for the three that need you.'),
  'admin.reply': () => t('Next, I’ll write the next reply like this one.'),
  'admin.agenda': () => t('Next, I’ll share the agenda with everyone coming, after you check it.'),
  'admin.meeting_notes': () => t('Next, I’ll file each to-do as a task with its date.'),
  'admin.next_week': () => t('Next, I’ll put each day’s protected time in your Daily Target.'),
  'care.welcome_plan': () => t('Next, I’ll remind you on their third day to check in.'),
  'care.might_leave': () => t('Next, I’ll draft a short message for the first one on the list.'),
  'care.thank_you': () => t('Next, I’ll remind you of their next milestone.'),
  'care.check_in': () => t('Next, I’ll save what they tell you to their record after the call.'),
  'care.complaint': () => t('Next, I’ll check in a week that the fix worked.'),
  'care.questions': () => t('Next, I’ll use these answers in your auto-replies, after you check them.'),
  'sales.callback': () => t('Next, I’ll save your call notes to the customer and set the follow-up.'),
  'sales.openers': () => t('Next, I’ll write the follow-up for anyone who does not reply.'),
  'sales.call_prep': () => t('Next, I’ll write the follow-up message for after the call.'),
  'sales.summary': () => t('Next, I’ll remind you of the next step on its date.'),
  'sales.won_lost': () => t('Next, I’ll look again at the end of next month.'),
  'sales.ready_to_buy': () => t('Next, I’ll draft a message for the first person on the list.'),
  'fin.money_today': () => t('Next, I’ll tell you again tomorrow morning.'),
  'fin.money_ahead': () => t('Next, I’ll warn you a week before money may run short.'),
  'fin.unusual': () => t('Next, I’ll keep watching and tell you if it happens again.'),
  'fin.receipts': () => t('Next, I’ll remind you on Friday about any still missing.'),
  'fin.month_end': () => t('Next, I’ll remind each person of their part before the day.'),
  'mkt.customer_words': () => t('Next, I’ll use their words in your next post.'),
  'mkt.ad_ideas': () => t('Next, I’ll check after a week how the ad did.'),
  'mkt.email': () => t('Next, I’ll tell you how many opened it, a day after it goes out.'),
  'mkt.whats_working': () => t('Next, I’ll write the script for this idea.'),
  'mkt.short_script': () => t('Next, I’ll write the caption for when you post it.'),
  'mkt.long_outline': () => t('Next, I’ll write the title and the description.'),
  'mkt.reuse': () => t('Next, I’ll set each one in Auto Post for you to confirm.'),
  'ops.week': () => t('Next, I’ll tell you if anyone’s week gets too full.'),
  'ops.busy_days': () => t('Next, I’ll remind you a week before the first busy day.'),
  'ops.reorder': () => t('Next, I’ll draft the order for you to approve.'),
  'ops.when_this_happens': () => t('Next, I’ll run the test, and nothing is sent.'),
  'ppl.before_hire': () => t('Next, I’ll write the job post from this.'),
  'ppl.job_post': () => t('Next, I’ll make notes and questions for each application.'),
  'ppl.interviews': () => t('Next, I’ll remind you the day before each interview.'),
  'ppl.cv_notes': () => t('Next, I’ll offer interview times to the people you choose.'),
  'ppl.first_week': () => t('Next, I’ll ask you on Friday how their week went.'),
  'prd.which_first': () => t('Next, I’ll make a plan on one page for it.'),
  'prd.one_page': () => t('Next, I’ll find one small way to try it this week.'),
  'prd.small_test': () => t('Next, I’ll check the number with you at the end of the week.'),
  'prd.customers_say': () => t('Next, I’ll look again next month.'),
  'prd.whats_new': () => t('Next, I’ll set it in Auto Post for you to confirm.'),
  'build.check': () => t('Next, I’ll check again after your next change.'),
  'build.fix': () => t('Next, I’ll check tomorrow that it still works.'),
  'build.howto': () => t('Next, I’ll bring it up to date after your next change.'),
  'build.tests': () => t('Next, I’ll fix the smallest thing that broke, once you say yes.'),
  'build.go_live': () => t('Next, I’ll check it works an hour after it goes live.'),
  'owner.decide': () => t('Next, I’ll remind you on the day you said you would decide.'),
  'owner.team_meeting': () => t('Next, I’ll file who does what as tasks.'),
  'owner.quarter': () => t('Next, I’ll put your next three hand-offs on the board.'),
};
Object.entries(OS_NEXT).forEach(([k, f]) => { if (OS_JOBS[k]) OS_JOBS[k].next = f; });
// Check my week is a screen of its own (Run my business): its ready job opens it, never a chat result (D-10)
OS_JOBS['owner.week'].href = '#run?view=week&run=1';
Object.assign(JOBS, OS_JOBS);
/** The ready jobs of one department, in the catalogue's order. */
export const jobsOf = dept => Object.entries(OS_JOBS).filter(([, j]) => j.dept === dept).map(([key, j]) => ({ key, ...j }));
Object.entries(JOBS).forEach(([k, j]) => { j.ml = ML.has(k); });
const firstOf = s => String(s || '').split(/,\s*/)[0];
export const isMoneyOrLegal = job => ML.has(job);
export const GENERAL_ONLY = () => t('General guidance, not legal advice. For legal decisions, speak to a lawyer.');

/* ------------------------------------------------------------------ what is already known */
// the sample salon knows almost everything (js/data.js DEMO.facts); what the person answers there is kept on top
const factsOf = p => ({ ...(p?.sample || p?.id === 'sample' ? DEMO.facts || {} : {}), ...(p && p.facts && typeof p.facts === 'object' ? p.facts : {}) });
/** A saved business fact: { value, id, at } or null. Prices, offers and hours older than 90 days come back with stale: true. */
export function factRec(profile, key) {
  const f = factsOf(profile)[key];
  if (!f || f.value == null || f.value === '') return null;
  const at = Date.parse(f.at || '') || 0;
  return { ...f, stale: isDated(key) && at > 0 && Date.now() - at > STALE };
}
export const fact = (profile, key) => { const r = factRec(profile, key); return r && !r.stale ? String(r.value) : ''; };

/* ------------------------------------------------------------------ prices, one per product (ask-first.md 3.1: "B (per product)") */
// A price is kept for the product it was given for: 'offer.price@<product key>' = { value, id, at, product }. The plain
// 'offer.price' is the business's usual price (the first one saved, or one given with no product), with the product it
// belongs to. A price is only ever used for its own product: the patty price never goes into a lunch-box message (B-03).
const PRICE = 'offer.price';
const singular = w => (w.length > 3 && /ies$/.test(w) ? `${w.slice(0, -3)}y` : w.length > 3 && /(?:ches|shes|xes|sses|zes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w);
/** "my Beef and callaloo patties" → "beef and callaloo patty": the key a product's price is kept under ('' for none) */
export const productKey = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim()
  .replace(/^(?:(?:my|our|the|a|an|mi|di|wi|some)\s+)+/, '').split(/\s+/).filter(Boolean).map(singular).join(' ').slice(0, 60);
/** The same product? "patties" and "Beef and callaloo patties" yes; "lunch boxes" and "patties" no; "rum cake" and "fruit cake" no. */
export function sameProduct(a, b) {
  const ka = productKey(a), kb = productKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  const [short, long] = ka.length <= kb.length ? [ka, kb] : [kb, ka];
  const lw = long.split(' ');
  return short.split(' ').every(w => lw.includes(w));
}
/** What a business sells, one item each: "Beef and callaloo patties, coco bread and lunch boxes" → three (a list needs commas). */
export function productsOf(p) {
  const does = String(p?.does || '').replace(/\s+/g, ' ').trim().split(/[.!?;:()\n]/)[0];
  const one = () => { const x = productOf(p || {}); return x ? [x] : []; };
  if (!does || !/,/.test(does)) return one();
  const parts = does.split(/\s*,\s*/), last = parts.pop();
  const out = [...parts, ...last.split(/\s+(?:and|&|or)\s+/i)].map(x => x.trim().replace(/^(?:and|&|or)\s+/i, '').replace(/^(?:(?:a|an|the|my|our|some)\s+)+/i, ''))
    .filter(x => x && x.split(' ').length <= 5 && x.length <= 40);
  return out.length > 1 ? out.slice(0, 6) : one();
}
/** the product a saved price record belongs to ('' when it was given for the business as a whole) */
const priceProduct = r => String(r?.product || (r?.id && !/^(?:__|usual$)/.test(r.id) ? r.id : '') || '');
/**
 * The saved price for a product: { value, at, stale, product } or null. With no product, the usual price. A price saved
 * for no product in particular counts for a product only when the business sells one thing (opts.products ≤ 1).
 */
export function priceRec(profile, product = '', { products = null } = {}) {
  const k = productKey(product), g = factRec(profile, PRICE);
  if (!k) return g ? { ...g, product: priceProduct(g) } : null;
  const own = factRec(profile, `${PRICE}@${k}`);
  if (own) return { ...own, product: own.product || product };
  for (const key of Object.keys(factsOf(profile))) {
    if (key.startsWith(`${PRICE}@`) && sameProduct(key.slice(PRICE.length + 1), product)) { const r = factRec(profile, key); if (r) return { ...r, product: r.product || product }; }
  }
  if (g) {
    const gp = priceProduct(g), one = (products || productsOf(profile)).length <= 1;
    if (gp ? sameProduct(gp, product) : one) return { ...g, product: gp || product };
  }
  return null;
}
/** The price to use for a product right now ('' when none is saved, or it is old enough to confirm first). */
export const priceFor = (profile, product = '', opts) => { const r = priceRec(profile, product, opts); return r && !r.stale ? String(r.value) : ''; };
/** "just do it": no card (money and legal jobs still show what Conroy used on the Confirm card). */
export const justDoIt = text => /\b(?:just\s+(?:do|write|make|send)\s+it|jus(?:t)?\s+do\s+it|go\s+ahead|don'?t\s+ask(?:\s+me)?|no\s+questions|use\s+your\s+(?:best\s+)?judge?ment|surprise\s+me|jus\s+gwaan|you\s+choose|you\s+pick)\b/i.test(String(text || '').replace(/[’`]/g, "'"));
const lastAll = () => store.get(KEY_LAST, {});
const lastOf = (bizId, key) => { const v = lastAll()[`${bizId}|${key}`]; return v && v.value ? v : null; };
/** The "go ahead without asking" preference for a kind of job (saved after two whole skips; turned off by forgetting it in Memory). */
function goAhead(bizId, job) {
  if (ML.has(job) || !brain.isOn()) return false;
  return brain.list(bizId, { topic: 'preferences' }).some(r => r.source?.ref === `ask-go:${job}`);
}

/**
 * Which questions to ask for a job. → null when nothing needs asking (go ahead), else the plan for the card.
 * Never more than 3 (ctx.limit can lower it), in the job's priority order, skipping anything saved or already said.
 */
export function needed(job, { profile = business.active(), text = '', ctx = {} } = {}) {
  const J = JOBS[job];
  if (!J) return null;
  const bizId = profile?.id || 'blank';
  if (justDoIt(text)) return null;
  if (goAhead(bizId, job)) return null;
  const known = ctx.known || {};
  const limit = Math.max(1, Math.min(3, ctx.limit || 3));
  const vars = { ...defaultVars(profile), ...(ctx.vars || {}), job };
  const keys = [];
  for (const key of ctx.keys || J.keys) {
    if (!BANK[key] || keys.includes(key)) continue;
    if (known[key] != null && known[key] !== '') continue;
    if (key === 'biz.tone') continue;                                   // never asked on its own (the house style)
    if (key === 'sale.product' && (vars.products || []).length < 2) continue;   // one thing sold: nothing to choose
    // a price is per product (B-03): the price of this job's product, never another product's
    const rec = BANK[key].scope === 'B' ? (key === PRICE ? priceRec(profile, vars.product, { products: vars.products }) : factRec(profile, key)) : null;
    if (rec && !rec.stale) continue;                                    // a saved business fact is never asked again
    if (rec && rec.stale && key === 'offer.price') { vars.stale = true; vars.price = vars.price || rec.value; }
    keys.push(key);
    if (keys.length >= limit) break;
  }
  if (!keys.length) return null;
  // "Same as last time": the last answer to a job fact, offered as the first tap
  const last = {};
  for (const k of keys) if (BANK[k].scope === 'J') { const l = lastOf(bizId, k); if (l) last[k] = l; }
  return { job, keys, vars, last, custom: ctx.custom || '' };
}
function defaultVars(p) {
  const code = (p && isCountry(p.country) && String(p.country).toUpperCase()) || (p?.sample ? 'JM' : 'JM');
  const cur = p?.sample ? 'JMD' : String(p?.currency || countryInfo(code).currency || 'JMD').toUpperCase();
  return { country: code, countryName: countryName(code), local: signOf(cur), localCur: cur, tax: countryInfo(code).salesTax || 'GCT',
    bizName: p?.name || '', slug: slugOf(p?.name || '') };
}
export const signOf = cur => { try { return moneyIn(1, cur).replace(/[\d.,\s]/g, '') || cur; } catch (e) { return cur; } };
const slugOf = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 30);

/* ------------------------------------------------------------------ the card */
let seq = 0;
const tapsFor = (key, v, last) => {
  const B = BANK[key]; let taps = (B.taps ? B.taps(v) : []) || [];
  if (last && !taps.some(x => x.label === last.value)) taps = [o('__last', FRAME.same(last.value), { value: last.value }), ...taps];
  return taps.slice(0, B.multi ? 8 : 6);
};
function questionHTML(plan, key, i, cid, ans, done) {
  const B = BANK[key], v = { ...plan.vars, custom: plan.custom };
  const name = `${cid}-${i}`, type = B.multi ? 'checkbox' : 'radio';
  const a = ans?.[key];
  const picked = id => (a && a !== 'SKIPPED' ? (a.ids || [a.id]).includes(id) : false);
  const dis = done ? ' disabled' : '';
  const tap = (x, cls = '') => `<label class="ask__tap${cls}${x.data ? ' ask__tap--data' : ''}"><input type="${type}" name="${name}" value="${esc(x.id)}" data-label="${esc(x.label)}"${x.value ? ` data-value="${esc(x.value)}"` : ''}${x.own ? ' data-own' : ''}${x.date ? ' data-date' : ''}${x.country ? ' data-country' : ''}${picked(x.id) ? ' checked' : ''}${dis}><span${x.data ? ' translate="no"' : ''}><bdi>${esc(x.label)}</bdi></span></label>`;
  const taps = tapsFor(key, v, plan.last?.[key]);
  const own = a && a !== 'SKIPPED' && a.own ? a.own : '';
  const t2 = B.taps2 ? B.taps2(v) : [];
  const a2 = a && a !== 'SKIPPED' ? a.id2 : '';
  const showOwn = !!own || (a && a !== 'SKIPPED' && (a.ids || [a.id]).some(id => id === '__own' || taps.find(x => x.id === id)?.own));
  const showDate = (a && a !== 'SKIPPED' && a.date) || false;
  const qid = `${cid}-q${i}`;
  return `<li class="ask__q">
    <fieldset class="ask__set" data-key="${esc(key)}" data-multi="${B.multi ? 1 : 0}" aria-labelledby="${qid}"${dis}>
      <legend class="ask__legend" id="${qid}"><span class="ask__n" aria-hidden="true">${i + 1}</span><span class="ask__qt"${key === 'custom' ? ' translate="no"' : ''}>${esc(B.q(v))}</span>${B.multi ? ` <span class="ask__hint">${esc(FRAME.pickAll())}</span>` : ''}</legend>
      <div class="ask__taps">${taps.map(x => tap(x)).join('')}${tap(o('__own', FRAME.own()), ' ask__tap--own')}${tap(o('__skip', FRAME.skip()), ' ask__tap--skip')}</div>
      ${t2.length ? `<div class="ask__taps ask__taps--2" role="radiogroup" aria-labelledby="${qid}">${t2.map(x => `<label class="ask__tap ask__tap--sm"><input type="radio" name="${name}-b" value="${esc(x.id)}" data-label="${esc(x.label)}"${a2 === x.id ? ' checked' : ''}${dis}><span><bdi>${esc(x.label)}</bdi></span></label>`).join('')}</div>` : ''}
      <div class="ask__own" data-own-box${showOwn ? '' : ' hidden'}><label class="sr-only" for="${name}-own">${esc(B.q(v))} ${esc(FRAME.own())}</label><textarea class="textarea ask__box" id="${name}-own" rows="2" translate="no"${dis}>${esc(own)}</textarea></div>
      <div class="ask__date" data-date-box${showDate ? '' : ' hidden'}><label class="label" for="${name}-date">${esc(B.ends ? FRAME.ends() : FRAME.date())}</label><input class="input" type="date" id="${name}-date" value="${esc(showDate || '')}"${dis}></div>
    </fieldset></li>`;
}
/** The words for the "Then I'll …" line from the answers so far. */
export function willText(plan, answers = {}) {
  const J = JOBS[plan.job];
  if (plan.will) return /^then\b/i.test(plan.will) ? plan.will : FRAME.then(plan.will.replace(/[.!]+$/, ''));
  return J ? J.will(answers, plan.vars || {}) : '';
}
/* Research caps (ask-first.md 4.4, provisional until the owner replaces them): a quick look reads at most 5 searches
   and 5 pages, full research at most 20 and 20. The preview has no usage meter, so the usage line names the run's size
   from these caps; the real app shows the meter's own estimate in messages (plan 8.1). */
export const RESEARCH_CAPS = { quick: { searches: 5, pages: 5 }, full: { searches: 20, pages: 20 } };
/** "{amount}" for the usage line: the research run's size, or one website build. '' when the job has no usage line. */
export function usageAmount(job, { deeper = false } = {}) {
  // research.* and the heavy ready jobs that look things up (research: true, D-11): the quick look's or full research's cap
  if (/^research\./.test(String(job)) || JOBS[job]?.research) return t('{searches} searches and {pages} pages', RESEARCH_CAPS[deeper ? 'full' : 'quick']);
  if (job === 'build.website') return t('one website build');
  return '';
}
/** The card (a <form>). plan.answers + plan.done draw it answered (in the chat history). */
export function cardHTML(plan, { cid = `ask${++seq}`, sample = false, nested = false } = {}) {
  const J = JOBS[plan.job] || {};
  const done = !!plan.done, ans = plan.answers || {};
  const btn = plan.button || (J.button ? J.button() : BUTTONS.go());
  const amt = J.usage && !done ? usageAmount(plan.job) : '';
  const usage = amt ? `<p class="ask__usage">${esc(FRAME.usage(amt, btn))}</p>` : '';
  // inside another form (the Storefront editor) the card is a labelled group, its main button a plain button
  const tag = nested ? 'div' : 'form';
  return `<${tag} class="ask${done ? ' is-done' : ''}" data-ask="${esc(cid)}" data-job="${esc(plan.job)}"${nested ? ' role="group"' : ' novalidate'} aria-labelledby="${cid}-h">
    <div class="ask__head"><conroy-mark size="28" static></conroy-mark><p class="ask__h" id="${cid}-h">${esc(FRAME.head())}</p>${sample ? `<span class="pill pill--caps pill--gold">${esc(t('Sample'))}</span>` : ''}</div>
    <ol class="ask__qs" role="list">${plan.keys.map((k, i) => questionHTML(plan, k, i, cid, ans, done)).join('')}</ol>
    <p class="ask__will" id="${cid}-will" aria-live="polite" data-will>${esc(willText(plan, ans))}</p>
    ${usage}
    ${done ? `<p class="ask__done">${esc(FRAME.answered())}</p>` : `<div class="ask__acts"><button class="btn btn--gold ask__go" type="${nested ? 'button' : 'submit'}" data-ask-go aria-describedby="${cid}-will">${esc(btn)}</button></div>
    <p class="ask__remember">${esc(FRAME.remember())}</p>`}
  </${tag}>`;
}
/** The answers on the card now. Anything not answered is 'SKIPPED'. */
export function read(form, plan) {
  const out = {};
  form.querySelectorAll('.ask__set').forEach(fs => {
    const key = fs.dataset.key;
    const boxes = [...fs.querySelectorAll('.ask__taps:not(.ask__taps--2) input:checked')];
    const ownTxt = clip(fs.querySelector('.ask__box')?.value, 4000);
    const date = fs.querySelector('[data-date-box]:not([hidden]) input')?.value || '';
    const sec = fs.querySelector('.ask__taps--2 input:checked');
    const real = boxes.filter(b => b.value !== '__skip');
    if (!real.length || boxes.some(b => b.value === '__skip')) { out[key] = 'SKIPPED'; return; }
    const labels = [], ids = [];
    for (const b of real) {
      if (b.value === '__own' || b.hasAttribute('data-own')) { if (ownTxt) { labels.push(ownTxt); ids.push(b.value); } continue; }
      if (b.hasAttribute('data-date')) { if (date) { labels.push(date); ids.push(b.value); } continue; }
      ids.push(b.dataset.code || b.value); labels.push(b.dataset.value || b.dataset.label);
    }
    if (!labels.length) { out[key] = 'SKIPPED'; return; }
    // an offer, a "Pick a date" or "Part of it": the date or the words go with it
    const value = labels.join(', ');
    out[key] = { id: ids[0], ids, value, label: value, ...(ownTxt ? { own: ownTxt } : {}), ...(date ? { date } : {}), ...(sec ? { id2: sec.value, label2: sec.dataset.label } : {}) };
    if (key === 'biz.country' && isCountry(ids[0])) out[key].code = String(ids[0]).toUpperCase();
    if (fs.querySelector('.ask__date:not([hidden])') && date && !ids.includes('date') && BANK[key]?.ends) out[key].ends = date;
  });
  return out;
}
/** Show the own box when "Type my own" (or a tap that types, like "Type the amount") is on; the date box for a date. */
export function syncSet(fs) {
  const on = [...fs.querySelectorAll('.ask__taps:not(.ask__taps--2) input:checked')];
  fs.querySelector('[data-own-box]').hidden = !on.some(b => b.value === '__own' || b.hasAttribute('data-own'));
  const B = BANK[fs.dataset.key] || {};
  fs.querySelector('[data-date-box]').hidden = !on.some(b => b.hasAttribute('data-date') || (B.ends && !['none', '__skip', '__own'].includes(b.value)));
}
/** One change on a card (delegated from the chat, or wired below): Skip clears the others, boxes open, "Then I'll" follows. */
export async function onChange(form, plan, e) {
  const b = e.target; const fs = b.closest?.('.ask__set'); if (!fs) return null;
  if (b.type === 'checkbox' && b.checked) {
    if (b.value === '__skip') fs.querySelectorAll('.ask__taps:not(.ask__taps--2) input').forEach(x => { if (x !== b) x.checked = false; });
    else { const sk = fs.querySelector('input[value="__skip"]'); if (sk) sk.checked = false; }
  }
  if (b.hasAttribute('data-country') && b.checked) {
    const code = await openCountrySheet({ current: plan.vars?.country, save: false }).catch(() => null);
    if (code) { b.dataset.value = countryName(code); b.dataset.code = code; b.closest('label').querySelector('bdi').textContent = countryName(code); }
  }
  syncSet(fs);
  if ((b.value === '__own' || b.hasAttribute('data-own')) && b.checked) fs.querySelector('.ask__box')?.focus();
  const now = read(form, plan);
  const w = form.querySelector('[data-will]'); if (w) { const nu = willText(plan, now); if (w.textContent !== nu) w.textContent = nu; }
  return now;
}
/** Wire a card that is not in the chat (Welcome, Storefront, Auto Post, Create, CRM). */
export function wire(form, plan, { onDone, onChange: changed, signal } = {}) {
  const opts = signal ? { signal } : undefined;
  form.addEventListener('change', async e => { const now = await onChange(form, plan, e); if (now) changed?.(now); }, opts);
  form.addEventListener('input', e => { if (e.target.matches('.ask__box, input[type="date"]')) changed?.(read(form, plan)); }, opts);
  if (form.tagName === 'FORM') form.addEventListener('submit', e => { e.preventDefault(); onDone?.(read(form, plan)); }, opts);
  else form.querySelector('[data-ask-go]')?.addEventListener('click', () => onDone?.(read(form, plan)), opts);
  form.querySelectorAll('.ask__set').forEach(syncSet);
}
/** For screens other than the chat: the card in el, answered (or skipped) → { answers } */
export function card(el, plan, { signal, sample = false } = {}) {
  const nested = !!el.closest('form');
  el.innerHTML = cardHTML(plan, { sample, nested });
  const form = el.querySelector('.ask');
  requestAnimationFrame(() => showHead(form));
  return new Promise(res => wire(form, plan, { signal, onDone: answers => res({ answers, form }) }));
}
/** The card shows where it was asked; when its first lines are out of sight (a long sheet, a short phone) they are
 *  brought into view, so the person sees the questions start, not the middle of them. */
function showHead(form) {
  const head = form?.querySelector('.ask__head'); if (!head || !head.isConnected) return;
  let box = head.parentElement;
  while (box && box !== document.body && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight + 1)) box = box.parentElement;
  const view = box && box !== document.body ? box.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
  const r = head.getBoundingClientRect(), topbar = view.top === 0 ? 72 : 0;          // the app's top bar sits over the page
  const tabs = view.top === 0 ? document.querySelector('.tabbar') : null;             // and the phone's tab bar under it
  const limit = Math.min(view.bottom, tabs && tabs.getClientRects().length ? tabs.getBoundingClientRect().top : Infinity);
  const first = form.querySelector('.ask__legend') || head;                             // the first question must show too
  if (r.top >= view.top + topbar && first.getBoundingClientRect().bottom <= limit) return;
  head.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
/** Draw a card as answered (inputs locked, the main button gone). */
export function markDone(form) {
  form.classList.add('is-done');
  form.querySelectorAll('input, textarea, button, fieldset').forEach(x => { x.disabled = true; });
  form.querySelector('.ask__acts')?.remove(); form.querySelector('.ask__remember')?.remove(); form.querySelector('.ask__usage')?.remove();
  if (!form.querySelector('.ask__done')) form.insertAdjacentHTML('beforeend', `<p class="ask__done">${esc(FRAME.answered())}</p>`);
}

/* ------------------------------------------------------------------ saving */
/**
 * Business facts → profile.facts (+ one line each in Conroy's Brain, "How you like things", "Products…" …). Job facts are
 * remembered on this device as "Same as last time". A whole card skipped twice for the same kind of job (never money or
 * legal) saves "For {kind}, go ahead without asking" in Memory. → { saved: [brain records], facts: {key: value}, goAhead }
 */
export function save(profile, answers = {}, plan = {}) {
  const bizId = profile?.id;
  const out = { saved: [], facts: {}, goAhead: false };
  if (!bizId || bizId === 'blank') return out;
  const now = new Date().toISOString();
  const patch = {}, last = lastAll();
  let any = false;
  for (const [key, a] of Object.entries(answers)) {
    const B = BANK[key];
    if (!B || a === 'SKIPPED' || !a || !a.value) continue;
    any = true;
    if (key === PRICE) {
      // a price belongs to its product (B-03); "Yes" / "Use {price}, your usual" keeps the saved price and makes it
      // fresh again for another 90 days (B-01): the value is the price, never the word on the tap
      const sp = answers['sale.product'], asked = clip(sp && sp !== 'SKIPPED' ? sp.value : plan.vars?.product || '', 60);
      const was = a.id === 'usual' ? priceRec(profile, asked, { products: plan.vars?.products }) : null;
      const product = asked || clip(was?.product || '', 60);
      const value = clip(was?.value || a.value, 400), k = productKey(product);
      const rec = { value, id: a.id || '', at: now, product };
      const g = factRec(profile, PRICE);
      if (k) { patch[`${PRICE}@${k}`] = rec; out.facts[`${PRICE}@${k}`] = value; }
      if (!k || !g || !priceProduct(g) || sameProduct(priceProduct(g), product)) { patch[PRICE] = rec; out.facts[PRICE] = value; }
      if (brain.isOn()) {
        const r = brain.remember({ businessId: bizId, topic: B.topic, title: clip(product ? `${product} ${value}` : value, 60), text: product ? t('{product} costs {price}.', { product, price: value }) : t('Your price is {price}.', { price: value }), source: { kind: 'chat', ref: `ask:${PRICE}`, label: t('From your answers') } });
        if (r) out.saved.push(r);
      }
    } else if (B.scope === 'B') {
      patch[key] = { value: clip(a.value, 400), id: a.id || '', at: now };
      out.facts[key] = a.value;
      if (brain.isOn()) {
        const r = brain.remember({ businessId: bizId, topic: B.topic || 'about', title: clip(B.q(plan.vars || {}), 60), text: `${B.q(plan.vars || {})} ${a.value}`, source: { kind: 'chat', ref: `ask:${key}`, label: t('From your answers') } });
        if (r) out.saved.push(r);
      }
    } else last[`${bizId}|${key}`] = { value: clip(a.value, 120), at: now };
  }
  if (Object.keys(patch).length) {
    try { business.update(bizId, { facts: patch }); } catch (e) { console.error(e); }
    if (patch['biz.country']?.id && isCountry(answers['biz.country']?.code || patch['biz.country'].id)) {
      const code = String(answers['biz.country']?.code || patch['biz.country'].id).toUpperCase();
      try { business.update(bizId, { country: code, currency: countryInfo(code).currency, countryFrom: 'chosen' }); } catch (e) {}
    }
  }
  store.set(KEY_LAST, last);
  // two whole skips for the same kind of job → go ahead without asking (changeable in Memory; never money or legal).
  // Any answer for that kind of job starts the count again; so does taking the preference out of Memory (B-06): a card
  // only shows while the preference is off, so a count already at 2 means it was removed, and it starts from nothing.
  if (plan.job && JOBS[plan.job] && !ML.has(plan.job)) {
    const sk = store.get(KEY_SKIPS, {}), k = `${bizId}|${plan.job}`;
    if (any) { if (sk[k]) { delete sk[k]; store.set(KEY_SKIPS, sk); } }
    else {
      if ((sk[k] || 0) >= 2 && !goAhead(bizId, plan.job)) sk[k] = 0;
      sk[k] = (sk[k] || 0) + 1; store.set(KEY_SKIPS, sk);
      if (sk[k] >= 2 && brain.isOn() && JOBS[plan.job].name) {
        const text = t('For {kind}, go ahead without asking.', { kind: JOBS[plan.job].name() });
        const r = brain.remember({ businessId: bizId, topic: 'preferences', title: text.slice(0, 60), text, source: { kind: 'chat', ref: `ask-go:${plan.job}`, label: t('From your answers') } });
        if (r) { out.saved.push(r); out.goAhead = true; }
      }
    }
  }
  return out;
}
/** Take the "go ahead without asking" count back to nothing (Memory: the preference was removed). */
export function resetSkips(bizId, job) { const sk = store.get(KEY_SKIPS, {}), k = `${bizId}|${job}`; if (k in sk) { delete sk[k]; store.set(KEY_SKIPS, sk); } }
/** The chip after saving: "Saved to Conroy's Brain" with Undo (the records go back out of the Brain and the profile). */
export function savedToast(profile, res) {
  if (!res?.saved?.length) return;
  const ids = res.saved.filter(r => !r.merged).map(r => r.id);
  toast(FRAME.saved(), { icon: 'brain', tone: 'success', action: ids.length ? { label: t('Undo'), onClick: () => {
    ids.forEach(id => brain.forget(id));
    const facts = { ...(factsOf(business.get(profile.id) || profile)) };
    Object.keys(res.facts || {}).forEach(k => { delete facts[k]; });
    try { business.update(profile.id, { facts: null }); business.update(profile.id, { facts }); } catch (e) {}
    announce(t('Undone'));
  } } : undefined });
}

/* ------------------------------------------------------------------ "Based on" and "I used" */
/** used: [{ label, how: 'said'|'usual'|'choice', key? }] */
// how: 'said' | 'usual' | 'choice', or 'gap' for a fact left for them to fill in (a skipped price): no mark after it
export function basedOnText(used = []) {
  const how = { said: FRAME.said(), usual: FRAME.usual(), choice: FRAME.choice(), gap: '' };
  const xs = used.filter(u => u && u.label);
  return xs.length ? `${FRAME.based()} ${xs.map(u => `${u.label}${u.how === 'gap' ? '' : ` ${how[u.how] || how.choice}`}`).join(' · ')}` : '';
}
export function basedOnHTML(used = [], { tap = false } = {}) {
  const how = { said: FRAME.said(), usual: FRAME.usual(), choice: FRAME.choice() };
  const xs = used.filter(u => u && u.label);
  if (!xs.length) return '';
  const one = u => {
    const inner = u.how === 'gap' ? `<span>${esc(u.label)}</span>` : `<bdi translate="no">${esc(u.label)}</bdi> <span class="ask-based__how">${esc(how[u.how] || how.choice)}</span>`;
    return tap && u.key ? `<button type="button" class="ask-based__f" data-ask-redo="${esc(u.key)}">${inner}</button>` : `<span class="ask-based__f">${inner}</span>`;
  };
  return `<p class="ask-based"><span class="ask-based__k">${esc(FRAME.based())}</span> ${xs.map(one).join('<span class="ask-based__dot" aria-hidden="true"> · </span>')}</p>`;
}
/** "I used: US$40 · one payment · for Rum cake. Change any of these before you confirm." */
export const usedLine = (facts, { legal = false } = {}) => { const xs = (facts || []).filter(Boolean); return xs.length ? (legal ? FRAME.usedLegal : FRAME.used)(xs.join(' · ')) : ''; };
/** Facts from a card for a result: what they said, their usual, or Conroy's choice for a skip. */
export function usedFrom(plan, answers = {}, choices = {}) {
  const out = [];
  for (const k of plan.keys || []) {
    const a = answers[k];
    if (a && a !== 'SKIPPED') out.push({ key: k, label: a.label2 ? `${a.label} · ${a.label2}` : a.label, how: a.id === 'usual' || a.id === '__last' ? 'usual' : 'said' });
    else if (choices[k]) out.push({ key: k, label: choices[k], how: 'choice' });
  }
  return out;
}

/* ------------------------------------------------------------------ the price chip (B21) */
/** A price said in chat is not kept silently: "Remember {price} as your price for {product}?" [Yes] [No]. */
export function rememberPrice(profile, price, product) {
  const p = clip(price, 40), what = clip(product, 60);
  if (!profile?.id || !p) return null;
  // kept for its product (B-03); it is the usual price too when there is none yet, or it was for the same product
  const rec = { value: p, id: what, at: new Date().toISOString(), product: what }, k = productKey(what), g = factRec(profile, PRICE);
  const facts = { ...(k ? { [`${PRICE}@${k}`]: rec } : {}), ...(!k || !g || !priceProduct(g) || sameProduct(priceProduct(g), what) ? { [PRICE]: rec } : {}) };
  try { business.update(profile.id, { facts }); } catch (e) {}
  return brain.isOn() ? brain.remember({ businessId: profile.id, topic: 'offers', title: what ? clip(`${what} ${p}`, 60) : p, text: what ? t('{product} costs {price}.', { product: what, price: p }) : t('Your price is {price}.', { price: p }), source: { kind: 'chat', ref: 'ask:offer.price', label: t('From your answers') } }) : null;
}
