/* ============================================================
   PRSamuels Designz - starting settings
   These are the values the website starts with. Everything the shop changes
   later is stored separately and wins over this file.

   todo('...') marks something only the shop can answer. Customers
   never see these markers: the site hides the item or shows friendly
   wording. The setup list shows what is still missing.
   To fill one in, replace  todo('...')  with the real value in quotes.
   ============================================================ */

const todo = (what) => `[Owner to fill in: ${what}]`;

export const config = {
  brand: {
    name: 'PRSamuels Designz',
    tagline: 'Chart your way to learning...',
    line: 'Custom-made charts for teachers, students and parents.',
    story: todo('her story, for the About page'),
    webAddress: todo('website address, for example https://www.example.com'), // then run: node tools/build.mjs
  },

  contact: {
    phone: '876-412-3930',
    email: 'samuels_paige@yahoo.com',
    tiktok: 'paristheteacher',
    whatsapp: todo('is 876-412-3930 on WhatsApp? true or false'),
    hours: todo('business hours'),
  },

  /* The one place the standard price is set. A product can override it. */
  pricing: {
    currency: 'JMD',
    chart: 800,
    personalization: todo('personalization price in JMD'),
  },

  chartDefaults: { size: '11"x17"', finish: 'Laminated' },

  delivery: {
    window: '2-5 business days after payment is received',
    methods: [
      { id: 'knutsford', name: 'Knutsford', needs: 'parish', fee: todo('Knutsford delivery fee') },
      { id: 'zipmail', name: 'Zip Mail', needs: 'address', fee: todo('Zip Mail delivery fee') },
      { id: 'pickup', name: 'In-Person pick up', needs: 'none', fee: todo('In-Person pick up fee, 0 if free') },
    ],
    pickupLocation: todo('pickup location'),
  },

  /* The two ways to pay. Settings has a switch for each. Paying in person is
     offered only with a delivery method the customer collects themselves. */
  payments: { bank: true, person: true },

  /* Do NOT type the account number here: this file is public.
     Enter it after signing in, under Settings. */
  bank: {
    paymentName: 'Paige Samuels-Falconer',
    bank: 'SCOTIA SAV',
    accountType: 'Savings',
    accountNumber: todo('bank account number'),
  },

  /* Words on the website. All of these can be edited after signing in. */
  content: {
    hero: {
      title: 'Chart your way to learning...',
      line: 'Tailor-made classroom charts that make learning truly stand out!',
      second: 'Physical charts for classroom walls, kindergarten to grade 6.',
      endTitle: 'Bright classrooms start here.',
      endLine: 'Sturdy 11"×17" laminated charts for Kindergarten to Grade 6.',
      third: 'Charts aligned with PEP and NSC topics, K1-K3 Charts, Posters, Subject Labels and much more!',
    },
    about: {
      title: 'Custom-made charts for teachers, students and parents.',
      text: 'Get your captivating, tailor-made classroom charts that make learning truly stand out! Enhance engagement and motivate students with visuals designed specifically for them!',
      list: ['Charts aligned with PEP and NSC topics', 'K1-K3 Charts', 'Posters', 'Subject Labels'],
    },
    faq: [
      { q: 'How long does delivery take?', a: 'When you pay by bank transfer, delivery occurs within 2-5 business days after payment is received. When you pay in person, PRSamuels Designz agrees the pickup time with you.' },
      { q: 'How are charts delivered?', a: 'Charts are delivered via Knutsford, Zip Mail and In-Person pick up. The delivery fee varies depending on the chosen delivery method.' },
      { q: 'Can a chart be personalized?', a: 'Yes. Personalization options are available for charts.' },
      { q: 'Can I ask for a topic that is not in the shop?', a: 'Yes. Charts are created based on the specified topics. Use the custom chart page to ask for yours.' },
      { q: 'What size are the charts?', a: '11"x17", laminated.' },
      { q: 'How do I pay?', a: 'There are two ways. By bank transfer: once PRSamuels Designz confirms your order, you get the bank details, and your charts are prepared after your payment is received. In person: choose in-person pickup and pay when you collect your charts. There is no online payment on this site.' },
      { q: 'How does paying in person work?', a: 'Choose in-person pickup and Pay in person at checkout, and say when is a good time to meet. PRSamuels Designz confirms your order, prepares it and agrees a time and place with you. You pay when you collect.' },
    ],
  },

  /* The switch that stops new orders for a while, with a message for customers. */
  orders: { paused: false, message: '' },

  /* What the legal pages say. These are filled in later.
     A line with a missing value stays off the page. `version` belongs to the text of
     the policy pages: tools/build.mjs moves it on when that text changes. Saved
     details have a version of their own. Orders and requests are stored with both. */
  legal: {
    version: '2026-12-29.4',
    legalName: todo('legal name of the business owner'),
    address: todo('business address'),
    registered: todo('is the business name registered? true or false'),
    effective: todo('effective date of the policies'),
    cancellation: todo('cancellation rules'),
    refunds: todo('return and refund rules'),
    unpaidDays: todo('days an unpaid order is held'),
    keepMonths: todo('months that finished orders and requests are kept'),
    gct: todo('do prices include GCT? included, extra or none'),
    host: todo('website host'),
    autoErase: false, // remove personal details by itself once keepMonths have passed
  },

  /* turnstile: the public site key of an optional Cloudflare Turnstile check.
     emailAlerts: switched on after its test email works.
     Both need the steps in supabase/README.md first. */
  security: { turnstile: '' },
  alerts: { email: false },

  /* Password reset emails need custom SMTP in Supabase (supabase/README.md).
     Until that is done, "Forgot password" says who to contact instead. */
  help: { resetEmail: false, name: 'Steven Scale Solutions', link: 'https://stevenscalesolutions.com' },

  /* Demo mode keeps everything in one browser. It is for testing only: the live
     site must keep this false, so a missing key can never open a pretend sign-in
     or take an order that reaches nobody. */
  demo: false,

  /* Use only the public key (named anon or publishable), never the
     service_role or secret key. */
  supabase: { url: 'https://ayfkvwxojdocvmohtrfo.supabase.co', anonKey: 'sb_publishable_DGNWhUGpAHqfE7At4LY0jw_gRz5h9sh' },
};

/* True when a value has really been provided. */
export const isFilled = (v) =>
  v !== undefined && v !== null && v !== '' &&
  !(typeof v === 'string' && v.startsWith('[Owner to fill in'));
