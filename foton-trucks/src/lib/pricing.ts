import priceFile from '../data/prices.json';
import { site } from '../data/site.config';
import { trucks, type Truck } from './catalog';

export type Currency = 'JMD' | 'USD';
export type PayKind = 'deposit' | 'full';

interface PriceRecord {
  id: string;
  price_jmd: string;
  price_usd: string;
  deposit_jmd: string;
  deposit_usd: string;
  fygaro_deposit_link?: string;
  fygaro_full_link?: string;
  stripe_deposit_link?: string;
  stripe_full_link?: string;
}

const records = priceFile.prices as PriceRecord[];

// ── Validation (fails the build with a clear message) ─────────────────────────

function parseAmount(raw: string | undefined, where: string): number | null {
  const v = (raw ?? '').trim();
  if (v === '') return null;
  const clean = v.replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean) || Number(clean) <= 0) {
    throw new Error(`${where}: "${v}" is not a valid amount. Use numbers only, e.g. "12500000" or "12,500,000".`);
  }
  return Number(clean);
}

function checkLink(raw: string | undefined, where: string): string | null {
  const v = (raw ?? '').trim();
  if (v === '') return null;
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    throw new Error(`${where}: "${v}" is not a full URL. Paste the whole link, starting with https://`);
  }
  if (u.protocol !== 'https:') throw new Error(`${where}: payment links must start with https://`);
  return v;
}

{
  const ids = new Set(trucks.map((t) => t.id));
  for (const r of records) {
    if (!ids.has(r.id)) throw new Error(`prices.json has a record for unknown truck id "${r.id}".`);
  }
  for (const t of trucks) {
    if (!records.some((r) => r.id === t.id)) throw new Error(`prices.json is missing a record for "${t.id}".`);
  }
}

checkLink(site.fygaroPaymentLinkBase, 'site.config.ts fygaroPaymentLinkBase');
checkLink(site.stripeDefaultDepositLink, 'site.config.ts stripeDefaultDepositLink');
const defaultDeposit = {
  JMD: parseAmount(site.reservationDepositDefaultJmd, 'site.config.ts reservationDepositDefaultJmd'),
  USD: parseAmount(site.reservationDepositDefaultUsd, 'site.config.ts reservationDepositDefaultUsd'),
};

// ── Amounts ──────────────────────────────────────────────────────────────────

export interface Amounts {
  JMD: number | null;
  USD: number | null;
}

export interface TruckPricing {
  price: Amounts;
  deposit: Amounts;
  /** true when the deposit comes from the site-wide default, not this truck's record. */
  depositIsDefault: boolean;
  record: PriceRecord;
}

export function pricingFor(truck: Truck): TruckPricing {
  const r = records.find((x) => x.id === truck.id)!;
  const where = `prices.json (${truck.id})`;
  const price = { JMD: parseAmount(r.price_jmd, `${where} price_jmd`), USD: parseAmount(r.price_usd, `${where} price_usd`) };
  const own = { JMD: parseAmount(r.deposit_jmd, `${where} deposit_jmd`), USD: parseAmount(r.deposit_usd, `${where} deposit_usd`) };
  for (const k of ['fygaro_deposit_link', 'fygaro_full_link', 'stripe_deposit_link', 'stripe_full_link'] as const) {
    checkLink(r[k], `${where} ${k}`);
  }
  const hasOwn = own.JMD !== null || own.USD !== null;
  return { price, deposit: hasOwn ? own : defaultDeposit, depositIsDefault: !hasOwn, record: r };
}

export function hasAmount(a: Amounts): boolean {
  return a.JMD !== null || a.USD !== null;
}

export function formatMoney(amount: number, currency: Currency): string {
  return `${currency} ${amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

/** Primary then secondary currency, skipping blanks. */
export function moneyLines(a: Amounts): { currency: Currency; text: string }[] {
  const order: Currency[] = [site.currencyPrimary, site.currencySecondary].filter(
    (c, i, arr) => arr.indexOf(c) === i,
  ) as Currency[];
  return order.filter((c) => a[c] !== null).map((c) => ({ currency: c, text: formatMoney(a[c]!, c) }));
}

// ── Payment availability ─────────────────────────────────────────────────────

export interface PaymentOption {
  available: boolean;
  /** Why online payment is not available (for the owner / visitor message). */
  reason?: string;
  kind: PayKind;
  amounts: Amounts;
  /** Hosted payment page URL, including the truck reference. */
  url?: string;
  provider: 'fygaro' | 'stripe';
  providerLabel: string;
  /** Amount and currency the hosted page should charge, when the site sets it. */
  charge?: { amount: number; currency: Currency };
  /** Reference sent to the payment provider, e.g. "auman-r-bj4269-deposit". */
  reference: string;
}

function withParams(base: string, params: Record<string, string>): string {
  const u = new URL(base);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.toString();
}

export function paymentOption(truck: Truck, kind: PayKind): PaymentOption {
  const p = pricingFor(truck);
  const amounts = kind === 'deposit' ? p.deposit : p.price;
  const provider = site.paymentProvider;
  // Fygaro registers references of up to 40 characters; every id here fits.
  const reference = `${truck.id}-${kind}`.slice(0, 40);
  const base = {
    kind,
    amounts,
    provider,
    providerLabel: provider === 'stripe' ? 'Stripe' : 'Fygaro',
    reference,
  } as const;

  if (!hasAmount(amounts)) {
    return { ...base, available: false, reason: kind === 'deposit' ? 'No deposit amount is set for this truck yet.' : 'No price is set for this truck yet.' };
  }

  if (provider === 'stripe') {
    const own = kind === 'deposit' ? p.record.stripe_deposit_link : p.record.stripe_full_link;
    const fallback = kind === 'deposit' && p.depositIsDefault ? site.stripeDefaultDepositLink : '';
    const link = (own || fallback || '').trim();
    if (!link) return { ...base, available: false, reason: 'No Stripe Payment Link is set for this payment yet.' };
    return { ...base, available: true, url: withParams(link, { client_reference_id: reference.replace(/[^A-Za-z0-9_-]/g, '_') }) };
  }

  // Fygaro (default)
  const own = (kind === 'deposit' ? p.record.fygaro_deposit_link : p.record.fygaro_full_link)?.trim();
  if (own) {
    // A fixed-amount link made for this truck: the amount is set in Fygaro.
    return { ...base, available: true, url: withParams(own, { client_reference: reference }) };
  }
  const general = site.fygaroPaymentLinkBase.trim();
  if (!general) return { ...base, available: false, reason: 'No Fygaro payment link is set up yet.' };
  const amount = amounts[site.fygaroCurrency];
  if (amount === null) {
    return {
      ...base,
      available: false,
      reason: `No ${site.fygaroCurrency} amount is set, and the Fygaro button charges in ${site.fygaroCurrency}.`,
    };
  }
  return {
    ...base,
    available: true,
    charge: { amount, currency: site.fygaroCurrency },
    url: withParams(general, { amount: amount.toFixed(2), client_reference: reference }),
  };
}

/** True when any truck can be paid for online (used to tune copy on the home page). */
export function anyPaymentsLive(): boolean {
  return trucks.some((t) => paymentOption(t, 'deposit').available || paymentOption(t, 'full').available);
}
