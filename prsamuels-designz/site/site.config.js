/* ============================================================
   PRSamuels Designz - starting settings
   These are the values the website starts with. Everything the owner changes
   in the dashboard (owner/) is stored separately and wins over this file.

   todo('...') marks something only the owner can answer. Customers
   never see these markers: the site hides the item or shows friendly
   wording. The owner dashboard lists every one still missing.
   To fill one in, replace  todo('...')  with the real value in quotes.
   ============================================================ */

const todo = (what) => `[Owner to fill in: ${what}]`;

export const config = {
  brand: {
    name: 'PRSamuels Designz',
    tagline: 'Chart your way to learning...',
    line: 'Custom-made charts for teachers, students and parents.',
    logo: todo('logo image file'),
    story: todo('her story, for the About page'),
    webAddress: todo('website address, for example https://www.example.com'),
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
    bundle: todo('bundle prices'),
    bulk: todo('bulk pricing for schools, if offered'),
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

  /* Do NOT type the account number here: this file is public.
     Enter it in the owner dashboard, under Settings. */
  bank: {
    paymentName: 'Paige Samuels-Falconer',
    bank: 'SCOTIA SAV',
    accountType: 'Savings',
    accountNumber: todo('bank account number'),
  },

  /* Words on the website. The dashboard edits all of these. */
  content: {
    hero: {
      title: 'Chart your way to learning...',
      line: 'Tailor-made classroom charts that make learning truly stand out!',
      second: 'Physical charts for classroom walls, kindergarten to grade 6.',
      third: 'PEP Content Charts, NSC Grades 1-6 Charts, K1-K3 Charts, Posters, Subject Labels and much more!',
    },
    about: {
      title: 'Custom-made charts for teachers, students and parents.',
      text: 'Get your captivating, tailor-made classroom charts that make learning truly stand out! Enhance engagement and motivate students with visuals designed specifically for them!',
    },
    faq: [
      { q: 'How long does delivery take?', a: 'Delivery occurs within 2-5 business days after payment is received.' },
      { q: 'How are charts delivered?', a: 'Charts are delivered via Knutsford, Zip Mail and In-Person pick up. The delivery fee varies depending on the chosen delivery method.' },
      { q: 'Can a chart be personalized?', a: 'Yes. Personalization options are available for charts.' },
      { q: 'Can I ask for a topic that is not in the shop?', a: 'Yes. Charts are created based on the specified topics. Use the custom chart page to ask for yours.' },
      { q: 'What size are the charts?', a: '11"x17", laminated.' },
      { q: 'How do I pay?', a: 'By bank transfer, arranged with PRSamuels Designz after you place your order. There is no online payment on this site.' },
    ],
  },

  /* The switch that stops new orders for a while, with a message for customers. */
  orders: { paused: false, message: '' },

  policies: { returns: todo('returns policy') },

  catalogue: {
    subjects: todo('subjects for each grade'),
    charts: todo('the real chart list and preview images'),
  },

  /* Leave empty for demo mode. To connect, see supabase/README.md.
     Use only the public key (named anon or publishable), never the
     service_role or secret key. */
  supabase: { url: 'https://ayfkvwxojdocvmohtrfo.supabase.co', anonKey: 'sb_publishable_DGNWhUGpAHqfE7At4LY0jw_gRz5h9sh' },
};

/* True when a value has really been provided. */
export const isFilled = (v) =>
  v !== undefined && v !== null && v !== '' &&
  !(typeof v === 'string' && v.startsWith('[Owner to fill in'));

/* Every item still missing, as { path, label }. */
export function missingItems(source = config) {
  const out = [];
  const walk = (node, path) => {
    if (typeof node === 'string' && node.startsWith('[Owner to fill in')) {
      out.push({ path, label: node.slice(19, -1).trim() });
    } else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(source, '');
  return out;
}
