import type { ImageMetadata } from 'astro';
import { site } from '../data/site.config';
import trucksData from '../data/trucks.json';
import pricesData from '../data/prices.json';
import imagesData from '../data/images.json';
import notesData from '../data/model-notes.json';
import type {
  Category,
  Currency,
  ImageInfo,
  ModelNotes,
  PaymentProvider,
  PriceRecord,
  Truck,
} from './types';

export { site };

// ── Trucks & categories ─────────────────────────────────────────────────────

export const trucks = trucksData.trucks as unknown as Truck[];

export const CATEGORIES: { name: Category; slug: string; blurb: string }[] = [
  { name: 'Tippers', slug: 'tippers', blurb: 'Heavy 6×4 and 8×4 dump trucks for quarry, aggregate and construction work.' },
  { name: 'Refrigerated', slug: 'refrigerated', blurb: 'Refrigerated trucks for cold-chain work, from the medium-heavy Auman D BJ1186 to the light/medium Aumark S.' },
  { name: 'Tractor Heads', slug: 'tractor-heads', blurb: '6×4 tractor heads for container and trailer haulage.' },
  { name: 'Cargo', slug: 'cargo', blurb: 'Heavy-duty commercial trucks for freight and logistics.' },
  { name: 'Mixers', slug: 'mixers', blurb: 'Concrete mixer trucks.' },
];

export const categoryBySlug = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
export const categoryOf = (truck: Truck) => CATEGORIES.find((c) => c.name === truck.category)!;
export const trucksIn = (category: Category) => trucks.filter((t) => t.category === category);
export const getTruck = (id: string) => trucks.find((t) => t.id === id);

const notes = notesData.models as Record<string, ModelNotes>;
export const notesFor = (truck: Truck): ModelNotes => notes[truck.id] ?? { source_name: new URL(truck.source_url).hostname };

/** A short “key spec” line for cards, built only from published fields. */
export function keySpecLine(truck: Truck): string {
  const s = truck.specs;
  const parts = [
    s.drive_config,
    s.power?.split(/[@(]/)[0].trim(),
    s.body_capacity ?? (s.payload_kg ? `${Number(s.payload_kg).toLocaleString('en-US')} kg payload` : undefined),
    s.emission_standard?.split(/[ ,]/).slice(0, 2).join(' '),
  ].filter(Boolean);
  return parts.join(' · ');
}

export const truckPath = (truck: Truck | string) => `/trucks/${typeof truck === 'string' ? truck : truck.id}/`;

// ── Images ──────────────────────────────────────────────────────────────────

const imageFiles = import.meta.glob<{ default: ImageMetadata }>('../assets/trucks/*.{jpg,jpeg,png,webp}', {
  eager: true,
});
const imageSrc = new Map(Object.entries(imageFiles).map(([p, m]) => [p.split('/').pop()!, m.default]));
const imageInfo = imagesData.images as Record<string, ImageInfo>;

export interface SiteImage extends ImageInfo {
  name: string;
  src: ImageMetadata;
}

export function getSiteImage(name: string): SiteImage {
  const src = imageSrc.get(name);
  const info = imageInfo[name];
  if (!src) throw new Error(`Image "${name}" not found in src/assets/trucks. Run \`npm run images\`.`);
  if (!info) throw new Error(`Image "${name}" has no alt text in src/data/images.json.`);
  return { name, src, ...info };
}

/** The model's own listed photos, in order, skipping files that duplicate another listed file. */
export function truckImages(truck: Truck): SiteImage[] {
  return truck.images
    .filter((name) => {
      const dup = imageInfo[name]?.duplicateOf;
      return !(dup && truck.images.includes(dup));
    })
    .map(getSiteImage);
}

// ── Money ───────────────────────────────────────────────────────────────────

export type Money = Record<Currency, number | null>;

export function parseAmount(value: string | undefined): number | null {
  if (!value) return null;
  const s = value.replace(/[,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

export function formatMoney(n: number, currency: Currency): string {
  const prefix = currency === 'JMD' ? 'J$' : 'US$';
  return (
    prefix +
    n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })
  );
}

const currencyOrder = (): Currency[] =>
  [site.currencyPrimary, site.currencySecondary].filter(
    (c, i, a): c is Currency => (c === 'JMD' || c === 'USD') && a.indexOf(c) === i,
  );

export const hasMoney = (m: Money) => m.JMD !== null || m.USD !== null;

/** Ordered display strings, primary currency first. Empty when nothing is set. */
export function moneyLines(m: Money): { currency: Currency; text: string }[] {
  const order = currencyOrder();
  // If only the non-configured currency is set, still show it.
  const all: Currency[] = [...order, ...(['JMD', 'USD'] as Currency[]).filter((c) => !order.includes(c))];
  return all.filter((c) => m[c] !== null).map((c) => ({ currency: c, text: formatMoney(m[c]!, c) }));
}

// ── Pricing & payments ──────────────────────────────────────────────────────

const priceRecords = pricesData.prices as PriceRecord[];
const provider: PaymentProvider = site.paymentProvider === 'stripe' ? 'stripe' : 'fygaro';
export const paymentProvider = provider;
export const paymentProviderName = provider === 'stripe' ? 'Stripe' : 'Fygaro';

function resolvePaymentLink(raw: string | undefined): string | null {
  const value = (raw ?? '').trim();
  if (!value) return null;
  if (/^https:\/\/\S+$/i.test(value)) return value;
  if (provider === 'fygaro' && site.fygaroPaymentLinkBase && /^[A-Za-z0-9_-]+$/.test(value)) {
    return `${site.fygaroPaymentLinkBase.replace(/\/+$/, '')}/${value}/`;
  }
  return null;
}

function withReference(url: string, reference: string): string {
  if (!site.paymentAppendReference) return url;
  try {
    const u = new URL(url);
    u.searchParams.set(provider === 'stripe' ? 'client_reference_id' : 'client_reference', reference.slice(0, 40));
    return u.toString();
  } catch {
    return url;
  }
}

export interface Pricing {
  price: Money;
  hasPrice: boolean;
  deposit: Money;
  hasDeposit: boolean;
  depositIsDefault: boolean;
  depositLink: string | null;
  fullLink: string | null;
  canPayDeposit: boolean;
  canPayFull: boolean;
}

export function getPricing(truckId: string): Pricing {
  const rec = priceRecords.find((r) => r.id === truckId);
  const links = rec?.payment_links;
  const price: Money = { JMD: parseAmount(rec?.price_jmd), USD: parseAmount(rec?.price_usd) };
  const ownDeposit: Money = { JMD: parseAmount(rec?.deposit_jmd), USD: parseAmount(rec?.deposit_usd) };
  const defaultDeposit: Money = {
    JMD: parseAmount(site.reservationDepositDefaultJmd),
    USD: parseAmount(site.reservationDepositDefaultUsd),
  };
  const depositIsDefault = !hasMoney(ownDeposit) && hasMoney(defaultDeposit);
  const deposit = depositIsDefault ? defaultDeposit : ownDeposit;

  const ownDepositLink = resolvePaymentLink(provider === 'stripe' ? links?.stripe_deposit : links?.fygaro_deposit);
  const depositLinkRaw = depositIsDefault
    ? ownDepositLink ?? resolvePaymentLink(site.defaultDepositPaymentLinks[provider])
    : ownDepositLink;
  const fullLinkRaw = resolvePaymentLink(provider === 'stripe' ? links?.stripe_full : links?.fygaro_full);

  const hasPrice = hasMoney(price);
  const hasDeposit = hasMoney(deposit);
  const depositLink = hasDeposit && depositLinkRaw ? withReference(depositLinkRaw, `${truckId}-deposit`) : null;
  const fullLink = hasPrice && fullLinkRaw ? withReference(fullLinkRaw, `${truckId}-full`) : null;

  return {
    price,
    hasPrice,
    deposit,
    hasDeposit,
    depositIsDefault,
    depositLink,
    fullLink,
    canPayDeposit: Boolean(depositLink),
    canPayFull: Boolean(fullLink),
  };
}

// ── Contact & identity ──────────────────────────────────────────────────────

export const displayName = (site.tradingName || site.businessName).trim();

const waDigits = site.whatsappNumber.replace(/\D/g, '');
export const hasWhatsApp = /^\d{8,15}$/.test(waDigits);

export function whatsappLink(message: string): string | null {
  if (!hasWhatsApp) return null;
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`;
}

export function truckWhatsAppMessage(truck: Truck): string {
  return `Hello, I'm interested in the ${truck.name}. Could you send me a quote and availability? (Ref: ${truck.id})`;
}

export const DEFAULT_WHATSAPP_MESSAGE = 'Hello, I would like to ask about your Foton trucks.';

export const telHref = site.phone ? `tel:${site.phone.replace(/[^\d+]/g, '')}` : null;

export const siteUrl = site.siteUrl.trim().replace(/\/+$/, '');
export const absoluteUrl = (path: string) => (siteUrl ? `${siteUrl}${path}` : null);

export const addressLines = [
  site.addressLine1,
  site.addressLine2,
  [site.city, site.parish].filter(Boolean).join(', '),
  site.addressLine1 || site.city ? site.country : '',
].filter(Boolean);

export const authorisation = site.authorisation;

export const socialLinks = Object.entries(site.social).filter(([, url]) => /^https:\/\//.test(url));

// ── Paths ───────────────────────────────────────────────────────────────────

export const quotePath = (truckId?: string, type?: 'deposit' | 'full' | 'quote') => {
  const params = new URLSearchParams();
  if (truckId) params.set('model', truckId);
  if (type) params.set('type', type);
  const q = params.toString();
  return `/quote/${q ? `?${q}` : ''}`;
};
export const checkoutPath = (truckId: string, type: 'deposit' | 'full') => `/checkout/${truckId}/#${type}`;
export const comparePath = (...ids: string[]) => `/compare/${ids.length ? `?ids=${ids.join(',')}` : ''}`;
