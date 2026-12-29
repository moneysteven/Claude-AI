/* ============================================================
   PRSamuels Designz - site settings
   Everything the owner may need to change lives in this file.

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

  policies: { returns: todo('returns policy') },

  catalogue: {
    subjects: todo('subjects for each grade'),
    charts: todo('the real chart list and preview images'),
  },

  /* Optional. Leave empty for demo mode. Use only the public anon key,
     never the service key. */
  supabase: { url: '', anonKey: '' },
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
