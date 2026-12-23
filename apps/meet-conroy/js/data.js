// Meet Conroy · demo data + date/money helpers.
// EVERYTHING HERE IS SAMPLE DATA for the clearly labelled demo business "Tasha's Beauty Salon".
// It is made up. Never show it as real, and never add real customers, reviews, plan prices or usage numbers.
// Dates are RELATIVE to today in America/Jamaica, so the demo always looks current.

export const TZ = 'America/Jamaica';

/* =====================================================================================
   ONE EDITABLE BLOCK. Change the demo here. Amounts are JMD unless a field says USD.
   Dates: daysAgo(n) / daysAhead(n) give 'YYYY-MM-DD' strings in Jamaica time.
   (DEMO itself is exported at the bottom of this file, after the helpers it uses.)
   ===================================================================================== */
function buildDemo() {
  const today = jaToday();
  const monday = mondayOf(today);
  return {
    sample: true,

    business: {
      name: "Tasha's Beauty Salon",
      owner: 'Tasha',
      ownerFull: 'Tasha [Owner to fill in: surname]',
      type: 'Beauty salon',
      tagline: 'Silk presses, braids and treatments in Kingston',
      area: 'Half Way Tree, Kingston',            // sample location
      address: 'Shop 4, [Sample] Plaza, Half Way Tree, Kingston',
      phone: '876-555-0142',                        // 555 = sample number
      whatsapp: '18765550142',
      email: 'hello@tashas-salon.example',
      website: 'https://tashas-salon.example',
      currency: 'JMD',
    },

    // Sample opening hours (24h "HH:MM"). Sunday hours exist (the Silk Press Sunday promo).
    hours: {
      sun: [['10:00', '16:00']],
      mon: [],
      tue: [['09:00', '18:00']],
      wed: [['09:00', '18:00']],
      thu: [['09:00', '19:00']],
      fri: [['09:00', '19:00']],
      sat: [['08:00', '18:00']],
    },

    // Sample prices (JMD). Shown with a "Sample" label in the UI.
    services: [
      { id: 'silk-press', name: 'Silk Press', price: 4500, mins: 90, note: 'Wash, blow-dry and press' },
      { id: 'wash-set', name: 'Wash & Set', price: 3000, mins: 60, note: 'Roller set or wrap' },
      { id: 'braids', name: 'Braids (knotless, medium)', price: 9000, mins: 240, note: 'Hair not included' },
      { id: 'treatment', name: 'Deep Treatment', price: 2500, mins: 45, note: 'Steam and protein' },
      { id: 'trim', name: 'Trim', price: 1500, mins: 30, note: 'Dusting or shape-up' },
    ],

    clients: [
      { id: 'c1', name: 'Shanique B.', phone: '876-555-0101', last: daysAgo(2, today), service: 'Silk Press', visits: 9, note: 'Prefers Sunday mornings' },
      { id: 'c2', name: 'Kerry-Ann M.', phone: '876-555-0102', last: daysAgo(5, today), service: 'Braids', visits: 4, note: 'Bring own hair' },
      { id: 'c3', name: 'Simone W.', phone: '876-555-0103', last: daysAgo(1, today), service: 'Wash & Set', visits: 12, note: '' },
      { id: 'c4', name: 'Tanya R.', phone: '876-555-0104', last: daysAgo(16, today), service: 'Deep Treatment', visits: 3, note: 'Sensitive scalp' },
      { id: 'c5', name: 'Natalie G.', phone: '876-555-0105', last: daysAgo(9, today), service: 'Silk Press', visits: 6, note: '' },
      { id: 'c6', name: 'Jodi-Ann P.', phone: '876-555-0106', last: daysAgo(23, today), service: 'Trim', visits: 2, note: '' },
      { id: 'c7', name: 'Shelly-Ann T.', phone: '876-555-0107', last: daysAgo(4, today), service: 'Silk Press', visits: 7, note: 'Pays by bank transfer' },
      { id: 'c8', name: 'Alicia H.', phone: '876-555-0108', last: daysAgo(30, today), service: 'Braids', visits: 1, note: 'New client' },
    ],

    invoices: [
      { id: 'INV-0042', client: 'Kerry-Ann M.', issued: daysAgo(5, today), due: daysAhead(2, today), status: 'sent',
        items: [{ desc: 'Braids (knotless, medium)', qty: 1, price: 9000 }, { desc: 'Deep Treatment', qty: 1, price: 2500 }] },
      { id: 'INV-0041', client: 'Shanique B.', issued: daysAgo(2, today), due: daysAgo(2, today), status: 'paid',
        items: [{ desc: 'Silk Press', qty: 1, price: 4500 }, { desc: 'Trim', qty: 1, price: 1500 }] },
      { id: 'INV-0040', client: 'Natalie G.', issued: daysAgo(9, today), due: daysAgo(2, today), status: 'overdue',
        items: [{ desc: 'Silk Press', qty: 1, price: 4500 }] },
      { id: 'INV-0038', client: 'Tanya R.', issued: daysAgo(16, today), due: daysAgo(9, today), status: 'overdue',
        items: [{ desc: 'Deep Treatment', qty: 1, price: 2500 }, { desc: 'Wash & Set', qty: 1, price: 3000 }] },
      { id: 'QUO-0007', client: 'Alicia H.', issued: daysAgo(1, today), due: daysAhead(13, today), status: 'quote',
        items: [{ desc: 'Braids (knotless, medium)', qty: 1, price: 9000 }] },
    ],

    // Daily Target (sample)
    target: { goal: 25000, sofar: 17500, bookings: 4, label: "Today's target" },

    // The Monday Bottleneck report: top 3, ranked, each with its evidence (sample).
    bottlenecks: {
      week: monday,                                  // the Monday this report is for
      items: [
        { rank: 1, title: 'Sunday afternoons turn people away',
          impact: 'About J$13,500 in bookings missed',
          evidence: ['7 Sunday booking requests came in after 2pm (sample).', '5 of them got no reply until Monday.', 'Every Sunday chair was full by 1pm.'],
          fix: 'Turn on an auto-reply with your open Sunday times, or add one more chair from 2pm to 4pm.' },
        { rank: 2, title: 'Three invoices are waiting on payment',
          impact: 'J$21,500 still owed',
          evidence: ['INV-0038, INV-0040 and INV-0042 are not paid yet (sample).', 'The oldest is 16 days old.'],
          fix: 'Send a friendly reminder today. I can draft it for you.' },
        { rank: 3, title: 'People ask the price, then go quiet',
          impact: '8 conversations with no booking',
          evidence: ['11 of 19 Instagram messages last week asked "how much?" (sample).', '8 of those 11 did not book.'],
          fix: 'Put the price in your posts and pin a price list to your profile.' },
      ],
    },

    // Business health check (sample report)
    health: {
      score: 72,
      ran: today,
      sections: [
        { id: 'money', name: 'Money', score: 78 },
        { id: 'customers', name: 'Customers', score: 81 },
        { id: 'marketing', name: 'Marketing', score: 58 },
        { id: 'time', name: 'Time', score: 70 },
      ],
      findings: [
        { tone: 'good', title: 'Your regulars keep coming back', detail: '6 of your last 10 clients booked again within six weeks (sample).' },
        { tone: 'fix', title: 'Prices are hard to find', detail: 'Your posts never show a price, so people have to ask (sample).' },
        { tone: 'fix', title: 'Money comes in late', detail: 'Invoices take about 9 days to get paid (sample). A reminder on day 3 would help.' },
      ],
    },

    // Things Tasha made. Files are real local media, so their downloads really work.
    library: [
      { id: 'promo-silk-press', type: 'image', title: 'Silk Press Sunday promo', made: daysAgo(1, today), format: 'PNG', w: 1080, h: 1350,
        src: 'assets/img/promo-silk-press.png', bytes: 2027716, mime: 'image/png',
        thumb: { w480: 'assets/img/promo-silk-press-480.webp', w960: 'assets/img/promo-silk-press-960.webp', jpg: 'assets/img/promo-silk-press.jpg' } },
      { id: 'promo-silk-press-square', type: 'image', title: 'Silk Press Sunday, square', made: daysAgo(1, today), format: 'PNG', w: 1080, h: 1080,
        src: 'assets/img/promo-silk-press-square.png', bytes: 1596646, mime: 'image/png',
        thumb: { w480: 'assets/img/promo-silk-press-square-480.webp', w960: 'assets/img/promo-silk-press-square-960.webp', jpg: 'assets/img/promo-silk-press-square.jpg' } },
      { id: 'promo-clip', type: 'video', title: 'Silk Press Sunday clip', made: daysAgo(1, today), format: 'MP4', w: 1080, h: 1350, secs: 9,
        src: 'assets/video/promo-clip.mp4', bytes: 1323128, mime: 'video/mp4', poster: 'assets/img/promo-clip-poster.jpg' },
      { id: 'card-png', type: 'image', title: 'Business card', made: daysAgo(3, today), format: 'PNG', make: 'card:png' },
      { id: 'inv-0042', type: 'document', title: 'Invoice INV-0042', made: daysAgo(5, today), format: 'PDF', make: 'invoice:INV-0042' },
      { id: 'inv-0041', type: 'document', title: 'Invoice INV-0041', made: daysAgo(2, today), format: 'PDF', make: 'invoice:INV-0041' },
      { id: 'report-monday', type: 'document', title: 'Monday Bottleneck report', made: monday, format: 'PDF', make: 'report:bottlenecks' },
      { id: 'report-health', type: 'document', title: 'Business health check', made: daysAgo(6, today), format: 'PDF', make: 'report:health' },
      { id: 'clients-csv', type: 'document', title: 'Client list', made: daysAgo(3, today), format: 'CSV', make: 'clients:csv' },
      { id: 'note-supplier', type: 'note', title: 'Supplier call: edge control', made: daysAgo(2, today), format: 'TXT', make: 'note:n1' },
      { id: 'note-sunday', type: 'note', title: 'Sunday ideas', made: daysAgo(4, today), format: 'MD', make: 'note:n2' },
      { id: 'chat-sunday', type: 'chat', title: 'Chat: Sunday post', made: daysAgo(1, today), format: 'TXT', make: 'chat:seed' },
    ],

    // Auto Post (platform names are text only; no other brands' logos)
    posts: [
      { id: 'p1', date: daysAhead(1, today), time: '10:00', platform: 'Instagram', media: 'promo-silk-press', status: 'scheduled',
        caption: 'Silk Press Sunday is here. Sleek, shiny, swing-ready hair, every Sunday 10am to 4pm. Book your chair on WhatsApp.' },
      { id: 'p2', date: daysAhead(2, today), time: '12:30', platform: 'Facebook', media: 'promo-silk-press-square', status: 'scheduled',
        caption: 'Sunday chairs are filling up. Message us on WhatsApp to book your silk press.' },
      { id: 'p3', date: daysAhead(4, today), time: '08:00', platform: 'WhatsApp Status', media: 'promo-clip', status: 'scheduled',
        caption: 'Open today 10am to 4pm. Walk-ins welcome while chairs last.' },
      { id: 'p4', date: null, time: null, platform: 'Instagram', media: 'promo-silk-press', status: 'draft',
        caption: 'Treatment Tuesday: give your hair a drink. Deep treatment with steam, [YOUR PRICE].' },
    ],

    notes: [
      { id: 'n1', title: 'Supplier call: edge control', made: daysAgo(2, today), hasAudio: false, duration: 102,
        transcript: 'Called the supplier about the edge control. They have the big tubs again next week. Price went up a little. Ask for the bulk price if I take twelve. Remember the Sunday promo needs more heat protectant too.',
        summary: ['Big tubs of edge control are back next week.', 'Ask for the bulk price on twelve.', 'Buy more heat protectant for Sundays.'],
        backup: 'Saved · encrypted backup' },
      { id: 'n2', title: 'Sunday ideas', made: daysAgo(4, today), hasAudio: false, duration: 70,
        transcript: 'Sunday: two chairs 10 to 2, add a third chair 2 to 4 if bookings come. Post the promo Thursday and Saturday. Ask Shanique if she wants the 10am slot every week.',
        summary: ['Add a third chair 2pm to 4pm if bookings come.', 'Post the promo Thursday and Saturday.', 'Offer Shanique a weekly 10am slot.'],
        backup: 'Saved · encrypted backup' },
    ],

    // Purchases (buyer side). Unlock only when payment is confirmed on the server (item 125).
    purchases: [
      { id: 'pu1', title: 'Salon Pricing Playbook', seller: 'Sample seller', kind: 'E-book', priceUSD: 12, status: 'confirmed',
        bought: daysAgo(8, today), cover: { w480: 'assets/img/ebook-salon-pricing-480.webp', w960: 'assets/img/ebook-salon-pricing-960.webp', jpg: 'assets/img/ebook-salon-pricing.jpg' },
        format: 'PDF', make: 'purchase:pu1' },
      { id: 'pu2', title: 'Client Retention Workbook', seller: 'Sample seller', kind: 'E-book', priceUSD: 15, status: 'waiting',
        bought: today, format: 'PDF' },
    ],
    downloadLimits: '[Owner to fill in: download limits per purchase]',

    // Conroy chat seed (Tasha writes in Patois; Conroy understands and answers warmly)
    chat: [
      { from: 'tasha', text: 'Conroy, mi need a post fi tell people seh wi open Sunday now.' },
      { from: 'conroy', text: "Got you, Tasha. Here's a Sunday post you can use." ,
        draft: { caption: 'Silk Press Sunday is here. Sleek, shiny, swing-ready hair, every Sunday 10am to 4pm. Book your chair on WhatsApp. [YOUR PRICE]', media: 'promo-silk-press' } },
      { from: 'tasha', text: 'Nice! How much fi put fi di silk press?' },
      { from: 'conroy', text: 'Your price list says J$4,500 for a silk press (sample). Say yes and I’ll put it in the post.' },
    ],

    // What Conroy already knows about the sample salon (docs/design-2026-12-22/ask-first.md 5.2: it "knows almost
    // everything", so it rarely asks; js/ask.js reads these like a real business's profile.facts). Saved today, so no
    // price or hours is old enough to confirm again. It still asks "Which day?" where it used to assume Sunday (B13).
    facts: Object.fromEntries([
      ['biz.channels', 'WhatsApp, Instagram'], ['biz.post_where', 'Instagram, Facebook'], ['biz.post_time', 'Evening'],
      ['biz.open_days', 'Tue, Wed, Thu, Fri, Sat, Sun'], ['biz.sell_mode', 'They book a time'], ['biz.best_customer', 'People nearby'],
      ['biz.love', 'The service'], ['biz.cta', 'WhatsApp me'], ['biz.currency', 'J$'], ['biz.country', 'Jamaica'], ['biz.reach', '30 to 100'],
      ['biz.product', 'Silk press, braids and treatments'], ['offer.price', 'J$4,500'], ['plan.goal_30_days', 'More customers'],
      ['ws.goal', 'Take bookings'], ['ws.look', 'Warm and friendly'], ['ws.address', 'tashassalon'],
    ].map(([k, value]) => [k, { value, id: '', at: `${today}T09:00:00-05:00`, sample: true }])),

    // Account (no plan prices or usage numbers: placeholders only)
    account: { name: 'Tasha', email: 'tasha@tashas-salon.example', plan: '[PLAN NAME]', usage: '[x of y left]', since: daysAgo(120, today) },

    /* ---- Run my business (round 5 part D, docs/design-2026-12-22/business-os.md 1.3). All sample, made up for the
       design: Tasha's last full week (Monday to Sunday before this one), the hand-offs, one guide, this week's
       results. Kinds and labels are keys; the words live in js/views/run.js (through t()). */
    // the sample hour: (money in − money out) ÷ hours worked, over the last 3 months (business-os.md 4.2)
    hourValue: { in: 412000, out: 142000, hours: 180, amount: 1500 },
    week: {
      from: addDays(monday, -7), to: addDays(monday, -1),
      // selling and planning got no time (4 hours planned, all pushed aside), so none of the week went to the goal (D-19)
      hours: 52, goalHours: 0, goal: 'More weekday bookings',
      // hours by kind (family and rest are never counted as lost)
      kinds: [['work', 31], ['admin', 11], ['fires', 5], ['travel', 3], ['posts', 2], ['selling', 0], ['planning', 0]],
      planned: 4,                                    // hours planned for selling and planning, all pushed aside
      most: [['booking', 7], ['fires', 5], ['supplier', 3]],
    },
    // the hand-off list (four labels) and the Hand-offs board (stages); hours a week; dept = the department key
    handoffs: [
      { id: 'h1', what: 'booking', label: 'conroy', stage: 'running', hours: 7, now: 1, dept: 'comms' },
      { id: 'h2', what: 'invoices', label: 'conroy', stage: 'well', hours: 1, dept: 'finance' },
      { id: 'h3', what: 'pricepost', label: 'conroy', stage: 'trying', hours: 1, dept: 'marketing' },
      { id: 'h4', what: 'supplier', label: 'conroy', stage: 'start', hours: 1, dept: 'ops' },
      { id: 'h5', what: 'prep', label: 'person', stage: 'running', hours: 3, dept: 'ops', person: 'Jhanelle P.' },
      { id: 'h6', what: 'stock', label: 'person', stage: 'trying', hours: 1, dept: 'ops', person: 'Jhanelle P.', guide: 'g1' },
      { id: 'h7', what: 'tuesday', label: 'stop', stage: 'start', hours: 1, dept: 'comms' },
      { id: 'h8', what: 'welcome', label: 'conroy', stage: 'ourway', hours: 1, dept: 'care' },
      { id: 'h9', what: 'comments', label: 'conroy', stage: 'stopped', hours: 1, dept: 'marketing' },
    ],
    keep: ['silk', 'consult', 'sunday', 'selling'],
    // next week's protected time (Plan my next week): [what, from, to]; each day's blocks show in that day's Daily Target
    plan: {
      mon: [['stock', '09:00', '10:00'], ['rest']],
      tue: [['sellblock', '09:00', '10:00'], ['silk', '10:00', '16:00']],
      wed: [['consult', '09:30', '10:00'], ['silk', '10:00', '16:00']],
      thu: [['sellblock', '09:00', '10:00'], ['silk', '10:00', '16:00']],
      fri: [['silk', '10:00', '16:00']],
      sat: [['silk', '09:00', '17:00']],
      sun: [['silk', '10:00', '16:00'], ['sunday', '17:00', '18:00']],
    },
    // a guide made from a sample Smart Note (Show me once)
    guides: [
      { id: 'g1', what: 'stock', dept: 'ops', person: 'Jhanelle P.', made: daysAgo(6, today),
        note: { title: 'Monday stock count', duration: 214,
          transcript: 'Every Monday before we open, count the stock on the back shelf. Start with the edge control, then the heat protectant, then the relaxer kits. Write each count on the sheet by the dryer. If anything is under three, put it on the order list. Shanique B. left a deposit for a relaxer kit, so keep one aside for her. If the supplier calls, their number is 876-555-0188. Do not open new boxes to count them. When you finish, send me the list on WhatsApp.' },
        mentions: { customers: 1, phones: 1 } },
    ],
    // this week's results (Friday), four weeks after the first hand-offs
    results: {
      hoursBack: 6, invoicesPaid: 2, replyBefore: '5 hours', replyNow: '10 minutes', drafts: [31, 35],
      moneyIn: 96500, moneyLinked: 21000,
      // the 3 drafts changed most this week: Conroy's words, then what was sent
      changed: [
        { id: 'c1', from: 'Hi Kerry-Ann, your appointment is confirmed for Saturday at 10.', to: 'Good day Kerry-Ann, see you Saturday at 10. Your chair is ready.', rule: 'Say “Good day” instead of “Hi”' },
        { id: 'c2', from: 'Your invoice INV-0040 is overdue. Please pay as soon as possible.', to: 'Hi Natalie, just a gentle reminder about INV-0040. You can pay by the link when it suits you.', rule: 'Keep money reminders gentle' },   // INV-0040 is Natalie G.'s
        { id: 'c3', from: 'We have open times on Wednesday at 11 and 2.', to: 'Wednesday at 11 or 2 is open. Which one suits you?', rule: 'End with a question' },
      ],
      // the numbers page (OS-24): this week, the last 4 weeks, the goal (where one is set)
      numbers: [
        { k: 'sales', unit: 'J$', now: 96500, weeks: [71000, 78500, 88000, 96500], goal: 100000 },
        { k: 'newCustomers', now: 4, weeks: [2, 3, 3, 4], goal: 5 },
        { k: 'leads', now: 9, won: 3, weeks: [5, 6, 8, 9] },
        { k: 'replies', now: 2, weeks: [14, 8, 4, 2] },
        { k: 'owed', unit: 'J$', now: 15500, weeks: [27000, 24500, 19000, 15500] },
        { k: 'posts', now: 5, weeks: [2, 3, 4, 5], goal: 5 },
        { k: 'stock', now: 2, weeks: [0, 1, 3, 2] },
      ],
      // money today (OS-16)
      money: { in: 18400, out: 6200, total: 52000 },
    },
  };
}

// Everything the plan leaves open. Shown as [Owner to fill in: …] and listed in the final message.
export const MISSING = [
  // the plan names and prices are decided (Teeny Plan, Javell Plan, Sanja Plan, Steven Plan, the CRM, Judy Team, Judy
  // Enterprise: content/plans.json, the owner's answers of 23 December 2026); what the build plan leaves open stays here
  'The images, video and 3D allowances of the individual plans (build plan item 107) and which plans have the features the build plan does not name',
  'Download limits per purchase',
  'Export link lifetime for "Download all my data" (plan says short-lived)',
  'Delivery method for purchases (Whop delivery or signed link) once the Whop sandbox is tested',
  'Keep or remove the "Made with Meet Conroy" line on paid storefronts',
  'A transparent PNG or vector version of the logo (sharper small icons)',
  'done-by-sss.jpg credit image for Account > About',
  'The Master Sales video and the orientation film (until then: coming soon)',
  'What happens after "Delete my account" (for example a waiting period). Removing a business is settled: keep everything or delete everything, with Undo',
  'Whop payout schedule for sellers',
  'Whop sign-in (OAuth) for real storefront connections',
  'The real Whop payment-link URL format (sample links use the reserved domain whop.example)',
  'How long Conroy keeps past conversations',
];

/* The Storefront's Whop facts in ONE place, so Storefront, Money, Home, Library, Purchases and Conroy quote the same
   numbers. feePct and minPriceUSD are set by the owner (docs/CHANGES-2026-12-17.md). Every amount on screen is worked out
   from feePct (js/money.js feeSplit), never typed. processingFee is Whop's own fee, set by Whop (it can change it): it is
   shown next to ours, never taken out of "You'll receive about …" (those say "before Whop's processing fee"). */
export const WHOP = Object.freeze({
  feePct: 3,                                                         // Meet Conroy fee, % of each sale (owner, 17 December 2026; was 8)
  minPriceUSD: 9,                                                    // lowest product price, US$ (unchanged)
  processingFee: '2.7% + US$0.30',                                   // Whop's processing fee per payment (owner, 17 December 2026; Whop sets it)
  payoutSchedule: '[Owner to fill in: schedule]',
  oauth: '[Owner to fill in: Whop sign-in (OAuth) for the real app]',
  linkFormat: '[Owner to fill in: the real payment-link URL format]',
  madeWithLine: '[Owner to fill in: keep or remove on paid storefronts]',
  sampleLinkHost: 'whop.example',                                    // reserved example domain for sample links
  // Whop facts not yet confirmed (docs/CHANGES-2026-12-16.md, [Confirm with Whop]): null hides the line that needs them.
  // receiptEmail: 'Whop also emails the buyer its own receipt.' once Whop confirms it.
  facts: Object.freeze({ receiptEmail: null }),
});
/** Whop's processing fee inside a sentence: the same words with no-break spaces, so "2.7% + US$0.30" never breaks across
    two lines (in Arabic at 390 px it did: "2.7% +" on one line, "US$0.30." on the next). Table cells keep it whole in a <bdi>. */
export const WHOP_FEE_TEXT = WHOP.processingFee.replace(/ /g, '\u00a0');

// Real local media used by the shell and views (sizes in bytes, measured from the files).
export const MEDIA = {
  emblem: { w256: 'assets/brand/emblem-256.webp', w512: 'assets/brand/emblem-512.webp', w1024: 'assets/brand/emblem-1024.webp', png512: 'assets/brand/emblem-512.png' },
  logo: { w960: 'assets/brand/logo-full-960.webp', w1600: 'assets/brand/logo-full-1600.webp', jpg: 'assets/brand/logo-full-960.jpg', w: 1024, h: 1024 },
  wordmark: { band: 'assets/brand/wordmark.webp', name: 'assets/brand/wordmark-name.webp', tag: 'assets/brand/wordmark-tag.webp' },
  capabilities: ['Invoices', 'Promo images', 'Video clips', 'Business cards', 'QR codes', 'Smart notes', 'Auto Post', 'Health check', 'Patois understood', 'Works offline'],
};

/* =====================================================================================
   Date helpers (America/Jamaica, UTC-5 all year). Calendar dates are 'YYYY-MM-DD' strings.
   ===================================================================================== */
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** Parts of a moment in Jamaica time. */
export function jaParts(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short',
  }).formatToParts(date).map(x => [x.type, x.value]));
  const hh = Number(p.hour) % 24, mm = Number(p.minute);
  const iso = `${p.year}-${p.month}-${p.day}`;
  return { iso, y: Number(p.year), m: Number(p.month), d: Number(p.day), hh, mm, wd: DAY_KEYS.indexOf(p.weekday.toLowerCase().slice(0, 3)), time: `${String(hh).padStart(2, '0')}:${p.minute}` };
}
export const jaToday = () => jaParts().iso;
const toUTC = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); };
const fromUTC = dt => dt.toISOString().slice(0, 10);
export function addDays(iso, n) { const dt = toUTC(iso); dt.setUTCDate(dt.getUTCDate() + n); return fromUTC(dt); }
export function daysAgo(n, from = jaToday()) { return addDays(from, -n); }
export function daysAhead(n, from = jaToday()) { return addDays(from, n); }
export function weekday(iso) { return toUTC(iso).getUTCDay(); }               // 0 = Sunday
export function mondayOf(iso = jaToday()) { const wd = weekday(iso); return addDays(iso, wd === 0 ? -6 : 1 - wd); }
export function weekDays(iso = jaToday()) { const mon = mondayOf(iso); return Array.from({ length: 7 }, (_, i) => addDays(mon, i)); }
export function daysBetween(a, b) { return Math.round((toUTC(b) - toUTC(a)) / 864e5); }

/* Dates in the app's language (CHANGES 0.3): English and Patwa keep the en-GB style ("Wed 2 Dec"); every other language
   gets its own day and month names from Intl ("Mi., 2. Dez.", "12月2日周三"), read from <html lang> at the moment of
   formatting (js/i18n.js sets it), so a date is never left in English inside a translated screen. The browser has no
   calendar names for Haitian Creole and Yoruba: those use the names below, in the en-GB order. */
const CAL = {
  ht: { day: ['dimanch', 'lendi', 'madi', 'mèkredi', 'jedi', 'vandredi', 'samdi'], dayS: ['dim', 'len', 'mad', 'mèk', 'jed', 'van', 'sam'],
    month: ['janvye', 'fevriye', 'mas', 'avril', 'me', 'jen', 'jiyè', 'out', 'septanm', 'oktòb', 'novanm', 'desanm'],
    monthS: ['jan', 'fev', 'mas', 'avr', 'me', 'jen', 'jiy', 'out', 'sep', 'okt', 'nov', 'des'] },
  yo: { day: ['Ọjọ́ Àìkú', 'Ọjọ́ Ajé', 'Ọjọ́ Ìṣẹ́gun', 'Ọjọ́rú', 'Ọjọ́bọ̀', 'Ọjọ́ Ẹtì', 'Ọjọ́ Àbámẹ́ta'], dayS: ['Àìkú', 'Ajé', 'Ìṣẹ́gun', 'Ọjọ́rú', 'Ọjọ́bọ̀', 'Ẹtì', 'Àbámẹ́ta'],
    month: ['Ṣẹ́rẹ́', 'Èrèlè', 'Ẹrẹ̀nà', 'Ìgbé', 'Ẹ̀bibi', 'Òkúdu', 'Agẹmọ', 'Ògún', 'Owewe', 'Ọ̀wàrà', 'Bélú', 'Ọ̀pẹ'] },
};
const uiLang = () => (typeof document !== 'undefined' && document.documentElement.lang) || 'en';
const englishDates = l => /^(en|jam)\b/.test(l);
function fmtIn(d, opts) {
  const l = uiLang(), o = { timeZone: 'UTC', numberingSystem: 'latn', ...opts };   // the app's numbers are 0-9 everywhere
  if (englishDates(l)) return new Intl.DateTimeFormat('en-GB', o).format(d);
  const cal = CAL[l.split('-')[0]];
  if (!cal) { try { return new Intl.DateTimeFormat(l, o).format(d); } catch (e) { return new Intl.DateTimeFormat('en-GB', o).format(d); } }
  return new Intl.DateTimeFormat('en-GB', o).formatToParts(d).map(p =>
    p.type === 'weekday' ? (opts.weekday === 'long' ? cal.day : cal.dayS)[d.getUTCDay()]
      : p.type === 'month' && /^(long|short|narrow)$/.test(opts.month) ? (opts.month === 'long' ? cal.month : cal.monthS || cal.month)[d.getUTCMonth()]
        : p.value).join('');
}
const upperIn = s => { try { return s.toLocaleUpperCase(uiLang()); } catch (e) { return s.toUpperCase(); } };

/** fmtDate('2026-12-02') → "Wed 2 Dec" (in the app's language); pass Intl options to change it. */
export function fmtDate(iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  if (!iso) return '';
  return fmtIn(toUTC(iso), opts);
}
/** "WEDNESDAY · 2 DECEMBER" for hero eyebrows (today in Jamaica by default), in the app's language. */
export function eyebrowDate(iso = jaToday()) {
  const d = toUTC(iso);
  return upperIn(`${fmtIn(d, { weekday: 'long' })} · ${fmtIn(d, { day: 'numeric', month: 'long' })}`);
}
/** dayName('fri') → "Friday" in the app's language ("Freitag", "vendredi"); for words on screen. Text that is written
 *  in English on purpose (a sample caption, the AI's instructions) keeps DAY_NAMES. */
export function dayName(key, { cap = false } = {}) {
  const i = DAY_KEYS.indexOf(key);
  if (i < 0) return '';
  if (englishDates(uiLang())) return DAY_NAMES[key];
  const s = fmtIn(new Date(Date.UTC(2026, 10, 1 + i, 12)), { weekday: 'long' });   // 1 Nov 2026 is a Sunday
  return cap ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s;
}
/** "Today", "Yesterday", "3 days ago", or a date. */
export function relDay(iso, today = jaToday()) {
  const n = daysBetween(iso, today);
  if (n === 0) return 'Today'; if (n === 1) return 'Yesterday'; if (n === -1) return 'Tomorrow';
  if (n > 1 && n < 7) return `${n} days ago`;
  return fmtDate(iso);
}
/** Time of day in Jamaica → greeting for the Home hero: { part, word }.  word is Conroy's warm form. */
export function greeting(date = new Date()) {
  const h = jaParts(date).hh;
  if (h < 12) return { part: 'morning', word: "Mornin'" };
  if (h < 17) return { part: 'afternoon', word: 'Afternoon' };
  return { part: 'evening', word: "Evenin'" };
}
/** "14:00" → "2pm", "09:30" → "9:30am". */
export function fmtTime(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number), ap = h >= 12 ? 'pm' : 'am', h12 = h % 12 || 12;
  return m ? `${h12}:${String(m).padStart(2, '0')}${ap}` : `${h12}${ap}`;
}
/** A time of day on screen, the way the app's language writes it: "2pm" (English, Patois, Yoruba), "14:00" (de, fr, …),
 *  "오후 2:00" (ko). Text written in English on purpose (a sample caption, the AI's instructions, a .txt file) keeps fmtTime. */
export function timeIn(hhmm) {
  if (!hhmm) return '';
  const l = uiLang();
  if (/^(en|jam|yo)\b/.test(l)) return fmtTime(hhmm);
  const [h, m] = hhmm.split(':').map(Number), d = new Date(Date.UTC(2026, 0, 1, h, m || 0));
  const o = { hour: 'numeric', minute: '2-digit', timeZone: 'UTC', numberingSystem: 'latn' };
  try { return new Intl.DateTimeFormat(CAL[l.split('-')[0]] ? 'en-GB' : l, o).format(d); } catch (e) { return new Intl.DateTimeFormat('en-GB', o).format(d); }
}
/** Open now? From weekly hours like DEMO.hours, in Jamaica time.
 *  → { open, label, todayKey }   e.g. { open:true, label:'Open now · closes 6pm' } */
export function openNow(hours = DEMO.hours, date = new Date()) {
  const p = jaParts(date), key = DAY_KEYS[p.wd], now = p.time;
  const slot = (hours[key] || []).find(([a, b]) => now >= a && now < b);
  if (slot) return { open: true, label: `Open now · closes ${fmtTime(slot[1])}`, todayKey: key, at: slot[1] };
  const later = (hours[key] || []).find(([a]) => now < a);
  if (later) return { open: false, label: `Closed · opens ${fmtTime(later[0])}`, todayKey: key, at: later[0] };
  for (let i = 1; i <= 7; i++) {
    const k = DAY_KEYS[(p.wd + i) % 7], s = (hours[k] || [])[0];
    if (s) { const name = i === 1 ? 'tomorrow' : k[0].toUpperCase() + k.slice(1); return { open: false, label: `Closed · opens ${name} ${fmtTime(s[0])}`, todayKey: key, at: s[0], next: i === 1 ? 'tomorrow' : k }; }
  }
  return { open: false, label: 'Closed', todayKey: key };
}
export const DAY_NAMES = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };
export const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/* =====================================================================================
   Money: "J$4,500" for JMD (no decimals unless needed), "US$9" for USD. Use .tnum in the UI.
   ===================================================================================== */
const fmtN = (n, dp) => new Intl.NumberFormat('en-JM', { minimumFractionDigits: dp, maximumFractionDigits: dp }).format(n);
export function jmd(n) { const dp = Math.round(n) === n ? 0 : 2; return `J$${fmtN(n, dp)}`; }
export function usd(n) { const dp = Math.round(n) === n ? 0 : 2; return `US$${fmtN(n, dp)}`; }
/* round 3 (CHANGES-2026-12-12 §R3.2): a business's currency follows its country (js/country.js), so money() takes any
   ISO 4217 code: J$ / US$ as before, the Caribbean dollars with their local prefix (TT$, Bds$, B$, G$, CI$, EC$ …),
   a narrow symbol where there is one (€, £, ₦, ₹), else the code ('AED 4,500'). Same output as country.money(). */
const CUR_PREFIX = { JMD: 'J$', USD: 'US$', TTD: 'TT$', BBD: 'Bds$', BSD: 'B$', GYD: 'G$', KYD: 'CI$', XCD: 'EC$', BZD: 'BZ$', BMD: 'BD$', CAD: 'CA$', AUD: 'A$', NZD: 'NZ$', HKD: 'HK$', SGD: 'S$', TWD: 'NT$' };
/** The sign written before an amount: 'J$', 'TT$', '€', '₦', or the code ('AED') when there is no symbol. */
export function currencySign(cur = 'JMD') {
  const c = String(cur || 'JMD').toUpperCase();
  if (CUR_PREFIX[c]) return CUR_PREFIX[c];
  try {
    const sym = new Intl.NumberFormat('en-US', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find(x => x.type === 'currency')?.value;
    if (sym && sym !== '$' && sym !== c) return sym;
  } catch (e) {}
  return c;
}
export function money(n, cur = 'JMD') {
  const c = String(cur || 'JMD').toUpperCase();
  if (c === 'USD') return usd(n);
  if (c === 'JMD') return jmd(n);
  const dp = Math.round(n) === n ? 0 : 2, s = currencySign(c);
  return /[A-Z]$/.test(s) ? `${s} ${fmtN(n, dp)}` : `${s}${fmtN(n, dp)}`;
}
export function lineTotal(item) { return (Number(item.qty) || 0) * (Number(item.price) || 0); }
export function invoiceTotal(inv) { return (inv.items || []).reduce((s, it) => s + lineTotal(it), 0); }
export const findInvoice = id => DEMO.invoices.find(i => i.id === id);
export const findLibrary = id => DEMO.library.find(i => i.id === id);
export const findService = id => DEMO.services.find(s => s.id === id);

// Built last: buildDemo() uses the helpers above.
export const DEMO = buildDemo();
