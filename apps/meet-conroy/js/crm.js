// Meet Conroy · CRM & Accounting data (CHANGES-2026-12-12 §R3.4, §R3.5). Owner: the CRM builder. The screen is
// js/views/crm.js (#crm); Welcome's "I only want the CRM" path calls create().
//
//   import * as crm from '../crm.js';
// The price (decided by the owner on 23 December 2026: docs/design-2026-12-23/pricing-crm-enterprise.md, "Owner's
// decision"; the build: docs/design-2026-12-22/BUILD-BRIEF-preview-round5.md Part C). US$ a month, billed monthly through
// Whop; nothing is charged in the preview. Every screen and Conroy read these, so no price is typed twice:
//   crm.BUSINESS_USD 39 (once the cloud computer opens) · crm.BUSINESS_BEFORE_CLOUD_USD 35 (until then) · crm.CLOUD_COMPUTER_OPEN false
//   crm.EXTRA_PERSON_USD 14 · crm.CLIENT_BLOCK_USD 20 for each crm.CLIENT_BLOCK_SIZE 10 client companies (rounded up to tens)
//   crm.QUESTIONS_PACK_USD 16 (200 questions) · crm.STORAGE_PACK_USD 5 (10 GB a month) · crm.HOURS_PACK_USD 15 (10 hours,
//   only once the cloud computer opens) · crm.EXTRAS_LIMIT_USD 50 · crm.ALLOWANCE { business, person, block }
//   crm.cloudOpen(opts?) · crm.businessUSD(opts?) → 35 now, 39 with { cloudOpen: true }
//   crm.peopleCount(org)              → 1 (the owner) + every person with a name (the billed people)
//   crm.openPlaces(org)               → places waiting for a name (not billed)
//   crm.clientCompanies(org) · crm.clientBlocks(n) → Math.ceil(n / 10)  (0 → 0, 1 → 1, 10 → 1, 11 → 2, 25 → 3, 60 → 6)
//   crm.priceFor({ people, clientCompanies }, opts?) → 35 + 14 × (people − 1) + 20 × clientBlocks (Welcome, before an org)
//   crm.monthlyUSD(org, opts?)        → what the business pays today · crm.plannedUSD(org, opts?) → when everyone has joined
//   crm.allowance(org, opts?)         → { questions, gb, hours } for the billed people and client companies
//   crm.bill(org, opts?) · crm.billFor({ people, open, clientCompanies }, opts?) → { cloudOpen, business, people, extra,
//                                       open, clientCompanies, blocks, lines, total, planned, allowance }
//   crm.calcText(bill, { planned }?)  → "US$35 + 3 × US$14 + 3 × US$20" (the parts that make the total, in the app language)
//   crm.SUGGESTED_DEPARTMENTS         → ['Sales', 'Accounting', 'Customer service', 'Operations', 'Marketing', 'Human resources']
//   crm.AREAS                         → ['customers', 'deals', 'tasks', 'invoices', 'expenses', 'reports', 'tax', 'team']
//   crm.AREA_LABELS · crm.areaLabel(id) → 'Customers' … 'Tax & cloud computer' · 'Team & settings' (areaLabel translates)
//   crm.defaultAreas('Accounting')    → ['invoices', 'expenses', 'reports', 'tax']   (Sales → customers, deals, tasks; …)
//   const org = crm.create({ businessId, company, owner: { name, email }, departments: [{ name, seats }], clientCompanies })
//                                     → the stored org. Each department gets `seats` places (an internal word, never shown):
//                                       people with no name yet, waiting for one, not billed until they have it; all Staff:
//                                       nobody is made Manager without asking (B46), so #crm asks "Who leads this
//                                       department?" (departments[i].lead = a place's index also works).
//   crm.leadToAsk(org)                → the first department still waiting for that answer, or null
//   crm.setLead(businessId, deptId, 'owner' | personId | { name }) → "Me for now", or that person made its Manager (the
//                                     owner's own name typed is "Me for now": the owner is never added, or billed, twice)
//   crm.isOwnerName(org, name, { full }?) → the owner's name in full (or, without full, their first name), any case
//   crm.get(businessId = business.activeId()) → org | null   (the sample salon gets a sample org, every row sample: true)
//   crm.update(businessId, patch)     → the org with `patch` merged in (top level; arrays are replaced whole)
//   crm.onChange(detail => …)         → off()        (document event 'mc:crm', detail { businessId, type })
// Helpers the screen uses (also fine for others): people(org), person(org, id), canSee(org, personId, area),
// addDepartment / renameDepartment / removeDepartment, addPerson / updatePerson / removePerson,
// addRow / updateRow / removeRow (lists: customers, deals, tasks, expenses, income, files), DEAL_STAGES + stageLabel(id),
// EXPENSE_CATEGORIES, forget(businessId) (erase a business's CRM: for "Delete everything"), saved() (did the last
// write reach storage?).
//
// Org: { v, businessId, company, currency, country, owner: { id: 'owner', name, email }, clientCompanies (0 to 5,000),
//   departments: [{ id, name, people: [{ id, name, email, role: 'manager'|'staff', areas: [] }], lead?: 'owner', leadAsked?: true }],
//   customers: [{ id, name, phone, email, notes, createdAt }], deals: [{ id, title, customer, value, stage, updatedAt }],
//   tasks: [{ id, title, ownerId, due, done }], expenses: [{ id, date, desc, category, amount, kind: 'expense'|'bill', paid, due }],
//   income: [{ id, date, desc, amount }] (sales without an invoice: cash, card, transfers),
//   salesTax: { rate: number|null }, files: [{ id, name, size, from: 'crm'|'phone', addedAt }], filing: { [step]: true },
//   createdAt, updatedAt, sample?: true }
// Stored on this device only (localStorage 'mc-crm-<businessId>' via ui.store; an in-memory copy when storage is full or
// blocked). Nothing sensitive: never a tax login, a PIN or a code. People's emails are the business's own records.
// Prototype: in the real app each person signs in with their own email and password, and the server enforces their areas.
// On this device the CRM account itself is locked with a password typed on a keyboard, not the app PIN (js/password.js).
import { DEMO, daysAgo, daysAhead, jaToday, usd } from './data.js';
import { store } from './ui.js';
import * as business from './business.js';
import { t } from './i18n.js';

/* ------------------------------------------------------------------ the price (decided 23 December 2026) */
// The CRM price, decided by the owner on 23 December 2026 (docs/design-2026-12-23/pricing-crm-enterprise.md,
// "Owner's decision"). US$ a month, billed monthly through Whop. Nothing is charged in the preview.
export const BUSINESS_USD = 39;               // the business, once the cloud computer opens
export const BUSINESS_BEFORE_CLOUD_USD = 35;  // until then (no cloud computer hours)
export const CLOUD_COMPUTER_OPEN = false;     // the preview: "The cloud computer runs in the real app."
export const EXTRA_PERSON_USD = 14;           // each extra person with a name
export const CLIENT_BLOCK_USD = 20;           // each 10 active client companies, rounded up to tens
export const CLIENT_BLOCK_SIZE = 10;
export const MAX_CLIENT_COMPANIES = 5000;
export const QUESTIONS_PACK_USD = 16;         // 200 more Smart assistant questions, until the next bill
export const STORAGE_PACK_USD = 5;            // 10 GB more storage, a month
export const HOURS_PACK_USD = 15;             // 10 more cloud computer hours, until the next bill (only once it opens)
export const EXTRAS_LIMIT_USD = 50;           // the default monthly limit for extras (the owner can change it)
export const PACKS = Object.freeze({ questions: 200, gb: 10, hours: 10 });   // what each add-on above brings
export const ALLOWANCE = Object.freeze({      // shared by the whole business
  business: Object.freeze({ questions: 250, gb: 5, hours: 3 }),
  person: Object.freeze({ questions: 70, gb: 1, hours: 0 }),
  block: Object.freeze({ questions: 50, gb: 5, hours: 5 }),
});
export const SUGGESTED_DEPARTMENTS = ['Sales', 'Accounting', 'Customer service', 'Operations', 'Marketing', 'Human resources'];
export const AREAS = ['customers', 'deals', 'tasks', 'invoices', 'expenses', 'reports', 'tax', 'team'];
export const AREA_LABELS = {
  customers: 'Customers', deals: 'Deals', tasks: 'Tasks', invoices: 'Invoices', expenses: 'Expenses',
  reports: 'Reports', tax: 'Tax & cloud computer', team: 'Team & settings',
};
/** The area's name in the app language (literal t() calls, so the string extractor collects each one). */
export function areaLabel(id) {
  switch (id) {
    case 'customers': return t('Customers');
    case 'deals': return t('Deals');
    case 'tasks': return t('Tasks');
    case 'invoices': return t('Invoices');
    case 'expenses': return t('Expenses');
    case 'reports': return t('Reports');
    case 'tax': return t('Tax & cloud computer');
    case 'team': return t('Team & settings');
    default: return String(id ?? '');
  }
}
export const DEAL_STAGES = ['new', 'talking', 'quote', 'won', 'lost'];
export function stageLabel(id) {
  switch (id) {
    case 'new': return t('New');
    case 'talking': return t('Talking');
    case 'quote': return t('Quote sent');
    case 'won': return t('Won');
    case 'lost': return t('Lost');
    default: return String(id ?? '');
  }
}
export const EXPENSE_CATEGORIES = ['Stock and supplies', 'Rent', 'Utilities', 'Wages', 'Marketing', 'Transport', 'Equipment', 'Other costs'];

/* ------------------------------------------------------------------ department defaults */
const DEFAULTS = [
  [/sales|sell|vent|vend|verkauf/i, ['customers', 'deals', 'tasks']],
  [/account|financ|book.?keep|\btax|payroll|compt|contab|buchhalt/i, ['invoices', 'expenses', 'reports', 'tax']],
  [/customer|client|support|service|front.?desk|help/i, ['customers', 'tasks']],
  [/operat|logist|warehouse|stock|production|deliver|kitchen|workshop/i, ['tasks', 'expenses']],
  [/market|brand|social|media|advert|promo/i, ['customers', 'deals', 'tasks']],
  [/human|^hr$|\bhr\b|people|recruit|staffing|personnel/i, ['team', 'tasks']],
];
/** Sensible access areas for a department, from its name (any language for the suggested six). */
export function defaultAreas(departmentName = '') {
  let name = String(departmentName ?? '').trim();
  // a suggested department shown (and picked) in another language maps back to its English name
  const i = SUGGESTED_DEPARTMENTS.findIndex(s => s.toLowerCase() === name.toLowerCase() || t(s).toLowerCase() === name.toLowerCase());
  if (i >= 0) name = SUGGESTED_DEPARTMENTS[i];
  const hit = DEFAULTS.find(([rx]) => rx.test(name));
  return [...(hit ? hit[1] : ['customers', 'tasks'])];
}

/* ------------------------------------------------------------------ small helpers */
const KEY = id => `crm-${id}`;
const cleanS = (s, max = 120) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanLong = (s, max = 10000) => String(s ?? '').trim().slice(0, max);
const cleanEmail = s => cleanS(s, 160).toLowerCase();
const num = v => { const n = Number(String(v ?? '').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };
const iso = s => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');
const arr = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
export const newId = (pre = 'x') => `${pre}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** a whole number of client companies, 0 to 5,000 (anything else → 0 or the nearest end) */
const wholeClients = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(0, Math.min(MAX_CLIENT_COMPANIES, n)) : 0; };
const areasOf = v => { const a = (Array.isArray(v) ? v : []).filter(x => AREAS.includes(x)); return AREAS.filter(x => a.includes(x)); };

function cleanPerson(p) {
  return { id: cleanS(p.id, 40) || newId('p'), name: cleanS(p.name, 80), email: cleanEmail(p.email),
    role: p.role === 'manager' ? 'manager' : 'staff', areas: areasOf(p.areas), ...(p.sample ? { sample: true } : {}) };
}
function cleanDept(d) {
  // lead: 'owner' when the owner leads it for now; leadAsked: "Who leads this department?" was answered (B46, review R-3)
  return { id: cleanS(d.id, 40) || newId('d'), name: cleanS(d.name, 60) || t('Department'), people: arr(d.people).slice(0, 500).map(cleanPerson),
    ...(d.lead === 'owner' ? { lead: 'owner' } : {}), ...(d.leadAsked ? { leadAsked: true } : {}) };
}
function normalise(o) {
  const tax = o.salesTax && typeof o.salesTax === 'object' ? o.salesTax : {};
  const rate = tax.rate === '' || tax.rate == null ? null : num(tax.rate);
  return {
    v: 1,
    businessId: String(o.businessId || ''),
    company: cleanS(o.company, 120),
    currency: cleanS(o.currency, 3).toUpperCase() || 'JMD',
    country: cleanS(o.country, 2).toUpperCase() || null,
    owner: { id: 'owner', name: cleanS(o.owner?.name, 80), email: cleanEmail(o.owner?.email) },
    clientCompanies: wholeClients(o.clientCompanies),
    departments: arr(o.departments).slice(0, 60).map(cleanDept),
    customers: arr(o.customers).slice(0, 5000).map(c => ({ id: cleanS(c.id, 40) || newId('c'), name: cleanS(c.name, 100), phone: cleanS(c.phone, 40),
      email: cleanEmail(c.email), notes: cleanLong(c.notes), createdAt: c.createdAt || new Date().toISOString(), ...(c.sample ? { sample: true } : {}) })),
    deals: arr(o.deals).slice(0, 5000).map(d => ({ id: cleanS(d.id, 40) || newId('deal'), title: cleanS(d.title, 140), customer: cleanS(d.customer, 100),
      value: Math.max(0, num(d.value)), stage: DEAL_STAGES.includes(d.stage) ? d.stage : 'new', updatedAt: d.updatedAt || new Date().toISOString(), ...(d.sample ? { sample: true } : {}) })),
    tasks: arr(o.tasks).slice(0, 5000).map(x => ({ id: cleanS(x.id, 40) || newId('t'), title: cleanS(x.title, 200), ownerId: cleanS(x.ownerId, 40) || 'owner',
      due: iso(x.due), done: !!x.done, ...(x.sample ? { sample: true } : {}) })),
    expenses: arr(o.expenses).slice(0, 5000).map(e => ({ id: cleanS(e.id, 40) || newId('e'), date: iso(e.date) || jaToday(), desc: cleanS(e.desc, 140),
      category: cleanS(e.category, 60) || 'Other costs', amount: Math.max(0, num(e.amount)), kind: e.kind === 'bill' ? 'bill' : 'expense',
      paid: e.kind === 'bill' ? !!e.paid : true, due: iso(e.due), ...(e.sample ? { sample: true } : {}) })),
    income: arr(o.income).slice(0, 5000).map(e => ({ id: cleanS(e.id, 40) || newId('i'), date: iso(e.date) || jaToday(), desc: cleanS(e.desc, 140),
      amount: Math.max(0, num(e.amount)), ...(e.sample ? { sample: true } : {}) })),
    salesTax: { rate: rate != null && rate >= 0 && rate <= 100 ? rate : null },
    files: arr(o.files).slice(0, 200).map(f => ({ id: cleanS(f.id, 40) || newId('f'), name: cleanS(f.name, 160), size: Math.max(0, Math.round(num(f.size))),
      from: f.from === 'phone' ? 'phone' : 'crm', addedAt: f.addedAt || new Date().toISOString() })),
    filing: o.filing && typeof o.filing === 'object' ? Object.fromEntries(Object.entries(o.filing).filter(([, v]) => v === true).slice(0, 40)) : {},
    createdAt: o.createdAt || new Date().toISOString(),
    updatedAt: o.updatedAt || new Date().toISOString(),
    ...(o.sample ? { sample: true } : {}),
  };
}

/* ------------------------------------------------------------------ storage (+ an in-memory copy) */
const mem = new Map();
let lastOk = true;
/** Did the last write reach this device's storage? (false: storage is full or blocked; the change lives until reload) */
export const saved = () => lastOk;
function read(id) {
  if (mem.has(id)) return mem.get(id);
  let v = null;
  try { v = store.get(KEY(id), null); } catch (e) { v = null; }
  const o = v && typeof v === 'object' && !Array.isArray(v) ? normalise({ ...v, businessId: id }) : null;
  if (o) mem.set(id, o);
  return o;
}
function write(id, o, type = 'update') {
  mem.set(id, o);
  try { lastOk = store.set(KEY(id), o) !== false; } catch (e) { lastOk = false; }
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('mc:crm', { detail: { businessId: id, type, saved: lastOk } }));
  return o;
}
const clone = o => JSON.parse(JSON.stringify(o));

/* ------------------------------------------------------------------ the sample salon's sample org */
function sampleOrg() {
  const today = jaToday(), b = DEMO.business, A = DEMO.account;
  const dom = String(A.email || 'tasha@tashas-salon.example').split('@')[1] || 'tashas-salon.example';
  const P = (id, name, user, role, dept) => ({ id, name, email: `${user}@${dom}`, role, areas: defaultAreas(dept), sample: true });
  const departments = [
    { id: 'd-sample-cs', name: 'Customer service', people: [P('p-s-kadian', 'Kadian R.', 'kadian', 'manager', 'Customer service'), P('p-s-jhanelle', 'Jhanelle P.', 'jhanelle', 'staff', 'Customer service')] },
    { id: 'd-sample-acc', name: 'Accounting', people: [P('p-s-marlon', 'Marlon D.', 'marlon', 'manager', 'Accounting')] },
    { id: 'd-sample-mkt', name: 'Marketing', people: [P('p-s-rochelle', 'Rochelle B.', 'rochelle', 'manager', 'Marketing')] },
  ];
  const customers = DEMO.clients.map(c => ({ id: `c-s-${c.id}`, name: c.name, phone: c.phone, email: '',
    notes: [c.note, `${c.visits} visits · last: ${c.service}`].filter(Boolean).join('. '), createdAt: `${c.last}T12:00:00.000Z`, sample: true }));
  const deals = [
    { id: 'deal-s-1', title: 'Bridal party braids (5 people)', customer: 'Alicia H.', value: 45000, stage: 'quote' },
    { id: 'deal-s-2', title: 'Monthly silk press package', customer: 'Shanique B.', value: 16000, stage: 'talking' },
    { id: 'deal-s-3', title: 'Graduation styles for a group of 6', customer: 'Simone W.', value: 27000, stage: 'new' },
    { id: 'deal-s-4', title: 'Treatment series (4 visits)', customer: 'Tanya R.', value: 10000, stage: 'won' },
    { id: 'deal-s-5', title: 'Loyalty bundle', customer: 'Natalie G.', value: 12000, stage: 'lost' },
  ].map(d => ({ ...d, updatedAt: `${daysAgo(2, today)}T12:00:00.000Z`, sample: true }));
  const tasks = [
    { id: 't-s-1', title: 'Post this Sunday\'s open times', ownerId: 'p-s-rochelle', due: today, done: false },
    { id: 't-s-2', title: 'Call Natalie G. about her open invoice', ownerId: 'p-s-marlon', due: daysAhead(1, today), done: false },
    { id: 't-s-3', title: 'Follow up on the bridal quote', ownerId: 'owner', due: daysAhead(2, today), done: false },
    { id: 't-s-4', title: 'Restock edge control and silk serum', ownerId: 'p-s-kadian', due: daysAhead(3, today), done: false },
    { id: 't-s-5', title: 'Count the cash drawer', ownerId: 'p-s-jhanelle', due: daysAgo(1, today), done: true },
  ].map(x => ({ ...x, sample: true }));
  const expenses = [
    { id: 'e-s-1', date: daysAgo(10, today), desc: 'Shop rent (this month)', category: 'Rent', amount: 65000, kind: 'expense' },
    { id: 'e-s-2', date: daysAgo(3, today), desc: 'Hair products restock', category: 'Stock and supplies', amount: 18500, kind: 'expense' },
    { id: 'e-s-3', date: daysAgo(5, today), desc: 'Social media ad', category: 'Marketing', amount: 4000, kind: 'expense' },
    { id: 'e-s-4', date: daysAgo(14, today), desc: 'Towels and capes', category: 'Stock and supplies', amount: 7600, kind: 'expense' },
    { id: 'e-s-5', date: daysAgo(2, today), desc: 'Electricity bill', category: 'Utilities', amount: 14200, kind: 'bill', paid: false, due: daysAhead(6, today) },
    { id: 'e-s-6', date: daysAgo(1, today), desc: 'Water bill', category: 'Utilities', amount: 3800, kind: 'bill', paid: false, due: daysAhead(12, today) },
  ].map(e => ({ ...e, sample: true }));
  const income = [
    { id: 'i-s-1', date: daysAgo(1, today), desc: 'Cash and card sales', amount: 118500 },
    { id: 'i-s-2', date: daysAgo(4, today), desc: 'Hair product sales', amount: 21600 },
    { id: 'i-s-3', date: daysAgo(8, today), desc: 'Cash and card sales', amount: 142000 },
  ].map(e => ({ ...e, sample: true }));
  return normalise({
    businessId: 'sample', company: b.name, currency: b.currency || 'JMD', country: 'JM',
    owner: { name: A.name || b.owner, email: A.email }, departments, customers, deals, tasks, expenses, income,
    salesTax: { rate: null }, files: [], filing: {}, createdAt: `${A.since}T12:00:00.000Z`, sample: true,
  });
}

/* ------------------------------------------------------------------ the API */
/**
 * Make a business's CRM. → the stored org (also replaces one that was there).
 * create({ businessId, company, owner: { name, email }, departments: [{ name, seats }], clientCompanies?, currency?, country? })
 * (`seats` is how many places a department starts with: people waiting for a name, never billed until named)
 */
export function create({ businessId = business.activeId(), company = '', owner = {}, departments = [], clientCompanies = 0, currency, country } = {}) {
  const id = String(businessId || '');
  if (!id || id === 'blank') return null;
  const prof = business.get(id) || {};
  const depts = (Array.isArray(departments) ? departments : []).map(d => (typeof d === 'string' ? { name: d } : d || {}))
    .filter(d => cleanS(d.name, 60)).slice(0, 60).map(d => {
      const n = Math.max(0, Math.min(500, Math.floor(Number(d.seats) || 0)));
      const areas = defaultAreas(d.name);
      return { id: newId('d'), name: cleanS(d.name, 60),
        people: Array.from({ length: n }, (_, i) => ({ id: newId('p'), name: '', email: '', role: d.lead === i ? 'manager' : 'staff', areas })) };   // B46: a lead only when chosen
    });
  const now = new Date().toISOString();
  const o = normalise({
    businessId: id, company: cleanS(company, 120) || prof.name || '', currency: currency || prof.currency || 'JMD',
    country: country || prof.country || null, owner: { name: owner.name || prof.owner || '', email: owner.email || '' },
    clientCompanies, departments: depts, customers: [], deals: [], tasks: [], expenses: [], income: [], salesTax: { rate: null }, files: [], filing: {},
    createdAt: now, updatedAt: now,
  });
  return clone(write(id, o, 'create'));
}
/** The business's CRM, or null when it has none yet (the sample salon always has its sample org). */
export function get(businessId = business.activeId()) {
  const id = String(businessId || '');
  if (!id || id === 'blank') return null;
  const o = read(id) || (id === 'sample' ? sampleOrg() : null);
  return o ? clone(o) : null;
}
/** Change a business's CRM: `patch` is merged at the top level (arrays replaced whole). → the org (or null). */
export function update(businessId, patch = {}) {
  const id = String(businessId || '');
  const cur = read(id) || (id === 'sample' ? sampleOrg() : null);
  if (!cur) return null;
  const next = normalise({ ...cur, ...(patch || {}), businessId: id, createdAt: cur.createdAt, updatedAt: new Date().toISOString(), ...(cur.sample ? { sample: true } : {}) });
  return clone(write(id, next, 'update'));
}
/** Erase a business's CRM from this device ("Delete everything"). */
export function forget(businessId) {
  const id = String(businessId || '');
  mem.delete(id);
  try { store.remove(KEY(id)); } catch (e) {}
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('mc:crm', { detail: { businessId: id, type: 'forget' } }));
}
/* ------------------------------------------------------------------ the price, worked out (Part C, C.2) */
/** Is the cloud computer open? opts.cloudOpen (tests pass { cloudOpen: true } for the later price), else the preview's. */
export const cloudOpen = (opts = {}) => (opts && typeof opts.cloudOpen === 'boolean' ? opts.cloudOpen : CLOUD_COMPUTER_OPEN);
/** The business price: US$39 once the cloud computer opens, US$35 until then. */
export const businessUSD = opts => (cloudOpen(opts) ? BUSINESS_USD : BUSINESS_BEFORE_CLOUD_USD);
const everyone = org => arr(org?.departments).flatMap(d => arr(d.people));
/** The billed people: the owner (always the first person) + every person with a name. */
export function peopleCount(org) {
  if (!org) return 0;
  return 1 + everyone(org).filter(p => cleanS(p.name, 80)).length;
}
/** Places waiting for a name (not billed until they have one). */
export const openPlaces = org => (org ? everyone(org).filter(p => !cleanS(p.name, 80)).length : 0);
/** The client companies an accountant or bookkeeper keeps books for: a whole number from 0 to 5,000. */
export const clientCompanies = org => wholeClients(org?.clientCompanies);
/** Client companies are counted in tens, rounded up: 0 → 0, 1 to 10 → 1, 11 to 20 → 2, 25 → 3, 60 → 6. */
export const clientBlocks = n => Math.ceil(wholeClients(n) / CLIENT_BLOCK_SIZE);
const wholePeople = n => Math.max(1, Math.floor(Number(n) || 1));
/** The monthly price for a number of people (the owner included) and client companies, before an org exists. */
export function priceFor({ people = 1, clientCompanies: c = 0 } = {}, opts) {
  return businessUSD(opts) + EXTRA_PERSON_USD * (wholePeople(people) - 1) + CLIENT_BLOCK_USD * clientBlocks(c);
}
/** What the business pays today: the owner + the named people, and its client companies. */
export const monthlyUSD = (org, opts) => (org ? priceFor({ people: peopleCount(org), clientCompanies: clientCompanies(org) }, opts) : 0);
/** The same once every place waiting for a name has one ("when everyone has joined"). */
export const plannedUSD = (org, opts) => (org ? priceFor({ people: peopleCount(org) + openPlaces(org), clientCompanies: clientCompanies(org) }, opts) : 0);
/** The shared monthly allowance for a number of people and client companies (hours only once the cloud computer opens). */
export function allowanceFor({ people = 1, clientCompanies: c = 0 } = {}, opts) {
  const extra = wholePeople(people) - 1, blocks = clientBlocks(c), A = ALLOWANCE;
  return { questions: A.business.questions + A.person.questions * extra + A.block.questions * blocks,
    gb: A.business.gb + A.person.gb * extra + A.block.gb * blocks,
    hours: cloudOpen(opts) ? A.business.hours + A.person.hours * extra + A.block.hours * blocks : 0 };
}
export const allowance = (org, opts) => allowanceFor({ people: peopleCount(org) || 1, clientCompanies: clientCompanies(org) }, opts);
/**
 * The bill, one source for every screen and for Conroy's answer:
 * { cloudOpen, business, people, extra, open, clientCompanies, blocks,
 *   lines: [{ key: 'business' | 'people' | 'clients', n, unit, usd }], total, planned, allowance }
 * people: the billed people (the owner + named people); open: places waiting for a name (counted only in `planned`).
 */
export function billFor({ people = 1, open = 0, clientCompanies: c = 0 } = {}, opts) {
  const ppl = wholePeople(people), waiting = Math.max(0, Math.floor(Number(open) || 0)), cc = wholeClients(c);
  const business = businessUSD(opts), extra = ppl - 1, blocks = clientBlocks(cc);
  const lines = [{ key: 'business', n: 1, unit: business, usd: business }];
  if (extra > 0) lines.push({ key: 'people', n: extra, unit: EXTRA_PERSON_USD, usd: extra * EXTRA_PERSON_USD });
  if (blocks > 0) lines.push({ key: 'clients', n: blocks, unit: CLIENT_BLOCK_USD, usd: blocks * CLIENT_BLOCK_USD });
  return { cloudOpen: cloudOpen(opts), business, people: ppl, extra, open: waiting, clientCompanies: cc, blocks, lines,
    total: priceFor({ people: ppl, clientCompanies: cc }, opts), planned: priceFor({ people: ppl + waiting, clientCompanies: cc }, opts),
    allowance: allowanceFor({ people: ppl, clientCompanies: cc }, opts) };
}
export const bill = (org, opts) => billFor({ people: peopleCount(org) || 1, open: openPlaces(org), clientCompanies: clientCompanies(org) }, opts);
/**
 * The sum behind a total, in the app language: "US$35 + 3 × US$14 + 3 × US$20". With { planned: true } the places waiting
 * for a name count as people (the total "when everyone has joined"). Money as US$ (data.usd), never translated.
 */
export function calcText(b, { planned = false } = {}) {
  if (!b) return '';
  const extra = planned ? b.extra + b.open : b.extra;
  const parts = [usd(b.business)];
  if (extra > 0) parts.push(t('{n} × {price}', { n: extra, price: usd(EXTRA_PERSON_USD) }));
  if (b.blocks > 0) parts.push(t('{n} × {price}', { n: b.blocks, price: usd(CLIENT_BLOCK_USD) }));
  return parts.join(' + ');
}
/**
 * The plan's shared lines (Part C, C.4 S1 to S8), in the app language, with the money filled from the constants above:
 * Welcome, the set-up form, the Plan and people card and the cloud computer tab all use these, so the words are said once.
 */
export function priceWords(opts) {
  const open = cloudOpen(opts);
  return {
    allowance: open ? t('You, as many departments as you need, and 250 Smart assistant questions, 5 GB and 3 hours of the cloud computer a month, shared by your team.')
      : t('You, as many departments as you need, and 250 Smart assistant questions and 5 GB a month, shared by your team.'),
    person: t('Each person signs in as themselves and adds 70 questions and 1 GB.'),
    clients: open ? t('For accountants and bookkeepers. Each 10 add 50 questions, 5 GB and 5 hours of the cloud computer.')
      : t('For accountants and bookkeepers. Each 10 add 50 questions and 5 GB.'),
    // shown only while the cloud computer is not open
    cloudNote: open ? '' : t('The cloud computer for tax websites is coming. When it opens, your business price becomes {after} a month, with 3 hours of it each month. We tell you 30 days before, and the new price starts at your first renewal after it opens.', { after: usd(BUSINESS_USD) }),
    billing: t('Billed monthly in US dollars. You are the first person, included in your business price.'),
    departments: t('Everyone signs in as themselves. Your departments share the questions and storage, and you can give a department its own share.'),
    folders: t('Client company folders come with the real app.'),
    tens: t('Client companies are counted in tens: 1 to 10 is one ten, 11 to 20 is two.'),
  };
}
/** "{n} client companies, counted as {rounded}: {tens} × {block}" and its kin (a bill line), or '' with none. */
export function clientsLine(n) {
  const c = wholeClients(n), tens = clientBlocks(c), block = usd(CLIENT_BLOCK_USD);
  if (!c) return '';
  if (c === 1) return t('1 client company, counted as 10: 1 × {block}', { block });
  if (c % CLIENT_BLOCK_SIZE === 0) return t('{n} client companies: {tens} × {block}', { n: c.toLocaleString('en-US'), tens, block });
  return t('{n} client companies, counted as {rounded}: {tens} × {block}', { n: c.toLocaleString('en-US'), rounded: (tens * CLIENT_BLOCK_SIZE).toLocaleString('en-US'), tens, block });
}
/** "{n} extra people × {extra}" / "1 extra person × {extra}" (a bill line), or '' with none. */
export function extraLine(n) {
  const k = Math.max(0, Math.floor(Number(n) || 0)), extra = usd(EXTRA_PERSON_USD);
  if (!k) return '';
  return k === 1 ? t('1 extra person × {extra}', { extra }) : t('{n} extra people × {extra}', { n: k, extra });
}
/** Bill pieces joined for a screen reader (ui.announce or a live region; never shown): each piece ends as a sentence, so
 *  the reader pauses between them (review W-2, W-7). */
export function spoken(parts) {
  return (parts || []).map(s => String(s || '').trim()).filter(Boolean).map(s => (/[.!?\u3002\uff01\uff1f\u061f\u0964]$/.test(s) ? s : `${s}.`)).join(' ');
}
/** Listen for CRM changes: onChange(detail => …) → off(). detail: { businessId, type: 'create'|'update'|'forget', saved } */
export function onChange(fn) {
  const h = e => fn(e.detail);
  document.addEventListener('mc:crm', h);
  return () => document.removeEventListener('mc:crm', h);
}

/* ------------------------------------------------------------------ people */
/** Everyone in the org as one list, the owner first: [{ id, name, email, role: 'owner'|'manager'|'staff', areas, departmentId, departmentName }] */
export function people(org) {
  if (!org) return [];
  return [{ ...org.owner, id: 'owner', role: 'owner', areas: [...AREAS], departmentId: null, departmentName: '' },
    ...arr(org.departments).flatMap(d => arr(d.people).map(p => ({ ...p, departmentId: d.id, departmentName: d.name })))];
}
export const person = (org, id) => people(org).find(p => p.id === id) || null;
/** Can this person use this area? The owner can use every area. */
export function canSee(org, personId, area) {
  if (!personId || personId === 'owner') return true;
  const p = person(org, personId);
  return !!p && p.areas.includes(area);
}
const withDepts = (id, fn) => { const o = get(id); if (!o) return null; const d = clone(o.departments); const r = fn(d, o); return r === false ? null : update(id, { departments: d }); };
/** Add a department (default areas from its name). → its id, or null */
export function addDepartment(businessId, name) {
  const nm = cleanS(name, 60); if (!nm) return null;
  const dept = { id: newId('d'), name: nm, people: [] };
  return withDepts(businessId, d => { d.push(dept); }) ? dept.id : null;
}
export function renameDepartment(businessId, deptId, name) {
  const nm = cleanS(name, 60); if (!nm) return null;
  return withDepts(businessId, d => { const x = d.find(y => y.id === deptId); if (!x) return false; x.name = nm; });
}
export function removeDepartment(businessId, deptId) {
  return withDepts(businessId, d => { const i = d.findIndex(y => y.id === deptId); if (i < 0) return false; d.splice(i, 1); });
}
/** Add a person to a department (no name yet: a place waiting for a name). Areas default from the department. → the person's id, or null */
export function addPerson(businessId, deptId, { name = '', email = '', role, areas } = {}) {
  let pid = null;
  const r = withDepts(businessId, d => {
    const x = d.find(y => y.id === deptId); if (!x) return false;
    pid = newId('p');
    x.people.push({ id: pid, name, email, role: role === 'manager' ? 'manager' : 'staff', areas: areas || defaultAreas(x.name) });   // B46: manager only when picked
  });
  return r ? pid : null;
}
/** Change a person: { name, email, role, areas, departmentId (moves them) }. */
export function updatePerson(businessId, personId, patch = {}) {
  return withDepts(businessId, d => {
    const from = d.find(y => y.people.some(p => p.id === personId)); if (!from) return false;
    const i = from.people.findIndex(p => p.id === personId);
    const p = { ...from.people[i], ...patch, id: personId };
    delete p.departmentId; delete p.sample;
    if (patch.departmentId && patch.departmentId !== from.id) {
      const to = d.find(y => y.id === patch.departmentId); if (!to) return false;
      from.people.splice(i, 1); to.people.push(p);
    } else from.people[i] = p;
  });
}
/** The first department still waiting for "Who leads this department?" (no manager, the owner not leading it, not
 *  answered), or null. The sample's org never asks. */
export function leadToAsk(org) {
  if (!org || org.sample) return null;
  return arr(org.departments).find(d => !d.leadAsked && d.lead !== 'owner' && !arr(d.people).some(p => p.role === 'manager')) || null;
}
/**
 * Is this typed name the owner's own? The owner's name in full, or its first word(s) ("Dana" for "Dana Brown"), any case.
 * The owner is always the first person, in the business price: never added again as a person (that would bill them twice).
 */
export function isOwnerName(org, name, { full = false } = {}) {
  const own = cleanS(org?.owner?.name, 80).toLowerCase(), nm = cleanS(name, 80).toLowerCase();
  if (!own || !nm) return false;
  return nm === own || (!full && own.startsWith(`${nm} `));
}
/**
 * Who leads a department (B46: never guessed): 'owner' ("Me for now"), a person's id (made its manager), or
 * { name } typed (the first place waiting for a name gets it, else a new person is added). The owner's own name typed
 * (in full, or their first name when no one in the department has exactly that name) is "Me for now": nobody is added,
 * so the owner is never billed as an extra person. → the org, or null
 */
export function setLead(businessId, deptId, who) {
  return withDepts(businessId, (d, o) => {
    const x = d.find(y => y.id === deptId); if (!x) return false;
    x.leadAsked = true;
    if (who === 'owner' || !who) { x.lead = 'owner'; return; }
    let p = typeof who === 'string' ? x.people.find(y => y.id === who) : null;
    if (!p && who && typeof who === 'object' && cleanS(who.name, 80)) {
      const nm = cleanS(who.name, 80), same = x.people.find(y => y.name && y.name.toLowerCase() === nm.toLowerCase());
      if (isOwnerName(o, nm, { full: true }) || (!same && isOwnerName(o, nm))) { x.lead = 'owner'; return; }
    }
    delete x.lead;
    if (!p && who && typeof who === 'object' && cleanS(who.name, 80)) {
      const nm = cleanS(who.name, 80);
      p = x.people.find(y => y.name && y.name.toLowerCase() === nm.toLowerCase()) || x.people.find(y => !y.name);
      if (p && !p.name) p.name = nm;
      if (!p) { p = { id: newId('p'), name: nm, email: '', role: 'staff', areas: defaultAreas(x.name) }; x.people.push(p); }
    }
    if (!p) { x.lead = 'owner'; return; }
    p.role = 'manager';
  });
}
export function removePerson(businessId, personId) {
  return withDepts(businessId, d => {
    const from = d.find(y => y.people.some(p => p.id === personId)); if (!from) return false;
    from.people = from.people.filter(p => p.id !== personId);
  });
}

/* ------------------------------------------------------------------ rows: customers, deals, tasks, expenses, income, files */
const LISTS = new Set(['customers', 'deals', 'tasks', 'expenses', 'income', 'files']);
const PRE = { customers: 'c', deals: 'deal', tasks: 't', expenses: 'e', income: 'i', files: 'f' };
/** Add a row to a list (newest first). → the row's id, or null */
export function addRow(businessId, list, row = {}) {
  if (!LISTS.has(list)) return null;
  const o = get(businessId); if (!o) return null;
  const id = newId(PRE[list]);
  const r = update(businessId, { [list]: [{ ...row, id, sample: undefined }, ...o[list]] });
  return r ? id : null;
}
export function updateRow(businessId, list, rowId, patch = {}) {
  if (!LISTS.has(list)) return null;
  const o = get(businessId); if (!o) return null;
  const i = o[list].findIndex(x => x.id === rowId); if (i < 0) return null;
  const rows = [...o[list]]; rows[i] = { ...rows[i], ...patch, id: rowId };
  return update(businessId, { [list]: rows });
}
export function removeRow(businessId, list, rowId) {
  if (!LISTS.has(list)) return null;
  const o = get(businessId); if (!o) return null;
  return update(businessId, { [list]: o[list].filter(x => x.id !== rowId) });
}
