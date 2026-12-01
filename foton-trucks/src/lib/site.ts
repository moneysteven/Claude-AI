import { site } from '../data/site.config';

/** Name used in the header, titles and footer. Never invented: falls back to a plain description. */
export const displayName: string = (site.tradingName || site.businessName).trim();
export const headerLabel: string = displayName || 'Independent Truck Sales';
export const titleSuffix: string = displayName || 'Foton heavy trucks in Jamaica';

export const siteUrl: string = (site.siteUrl || process.env.SITE_URL || '').trim().replace(/\/+$/, '');

export function absoluteUrl(path: string): string | undefined {
  return siteUrl ? siteUrl + path : undefined;
}

// ── WhatsApp ─────────────────────────────────────────────────────────────────

export const whatsappDigits: string = site.whatsappNumber.replace(/\D/g, '');

/** wa.me link with a pre-filled message, or undefined when no number is configured. */
export function whatsappLink(message: string): string | undefined {
  if (!whatsappDigits) return undefined;
  return `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(message)}`;
}

export function whatsappMessageFor(truckName?: string): string {
  return truckName
    ? `Hello, I'm interested in the ${truckName}. Could you send me a quote and availability?`
    : `Hello, I'm interested in a Foton heavy truck. Could you help me with a quote?`;
}

// ── Contact / address ────────────────────────────────────────────────────────

export const addressLines: string[] = [
  site.addressLine1,
  site.addressLine2,
  [site.city, site.parish].filter(Boolean).join(', '),
]
  .map((s) => s.trim())
  .filter(Boolean);

/** Country is only shown alongside a real address, so the default label never stands alone. */
export const fullAddress: string[] = addressLines.length ? [...addressLines, site.country] : [];

export const phoneHref: string | undefined = site.phone ? `tel:${site.phone.replace(/[^\d+]/g, '')}` : undefined;

export const socialLinks = Object.entries(site.social)
  .filter(([, url]) => url.trim())
  .map(([name, url]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), url }));

export const hasAnyContact = Boolean(site.phone || site.email || whatsappDigits);

// ── Brand authorisation ──────────────────────────────────────────────────────

/** Owner-supplied wording, shown only when they have confirmed written authorisation. */
export const authorisedStatement: string | undefined =
  site.fotonAuthorisation.confirmed && site.fotonAuthorisation.statement.trim()
    ? site.fotonAuthorisation.statement.trim()
    : undefined;

export const independentNotice =
  'Independent sales site, not the official Foton or Key Motors storefront. Use of the Foton brand is subject to dealer authorisation.';

// ── Structured data ──────────────────────────────────────────────────────────

/** Organization JSON-LD built only from fields the owner has filled in. */
export function organizationJsonLd(): Record<string, unknown> {
  const org: Record<string, unknown> = { '@context': 'https://schema.org', '@type': 'Organization' };
  if (site.legalEntityName || site.businessName) org.name = (site.businessName || site.legalEntityName).trim();
  if (site.tradingName) org.alternateName = site.tradingName;
  if (siteUrl) org.url = siteUrl + '/';
  if (site.logoPath && siteUrl) org.logo = siteUrl + site.logoPath;
  if (site.phone) org.telephone = site.phone;
  if (site.email) org.email = site.email;
  if (addressLines.length) {
    org.address = {
      '@type': 'PostalAddress',
      streetAddress: [site.addressLine1, site.addressLine2].filter(Boolean).join(', ') || undefined,
      addressLocality: site.city || undefined,
      addressRegion: site.parish || undefined,
      addressCountry: site.country || undefined,
    };
  }
  const sameAs = socialLinks.map((s) => s.url);
  if (sameAs.length) org.sameAs = sameAs;
  return org;
}

// ── Build-time reminder of blank fields ──────────────────────────────────────

let warned = false;
export function warnBlankConfig(): void {
  if (warned) return;
  warned = true;
  const blank = (
    [
      'businessName',
      'phone',
      'whatsappNumber',
      'email',
      'addressLine1',
      'city',
      'parish',
      'logoPath',
      'hoursText',
      'siteUrl',
      'legalEntityName',
      'legalAddress',
      'quoteFormEndpoint',
    ] as const
  ).filter((k) => !String(site[k] ?? '').trim());
  if (blank.length) {
    console.warn(`\n[site.config.ts] Still blank (hidden on the site until filled in): ${blank.join(', ')}\n`);
  }
  if (!siteUrl) console.warn('[site.config.ts] siteUrl is blank: sitemap.xml will be empty and social previews will have no image URL.\n');
}
