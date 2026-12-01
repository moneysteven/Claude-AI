import { getImage } from 'astro:assets';
import type { Truck } from './types';
import {
  site,
  displayName,
  absoluteUrl,
  siteUrl,
  getPricing,
  truckImages,
  truckPath,
  addressLines,
  socialLinks,
} from './site';

type Json = Record<string, unknown>;

/** Removes empty values so we never publish blank or invented fields. */
function clean<T extends Json>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)),
  ) as T;
}

/**
 * Organization JSON-LD built only from site.config.ts. If the business name is
 * still blank, `name` is omitted rather than invented. Returns null when there
 * is nothing to say.
 */
export function organizationLd(): Json | null {
  const address =
    site.addressLine1 || site.city
      ? clean({
          '@type': 'PostalAddress',
          streetAddress: [site.addressLine1, site.addressLine2].filter(Boolean).join(', '),
          addressLocality: site.city,
          addressRegion: site.parish,
          addressCountry: site.country === 'Jamaica' ? 'JM' : site.country,
        })
      : undefined;
  const org = clean({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: site.businessName || undefined,
    alternateName: site.tradingName || undefined,
    legalName: site.legalEntityName || undefined,
    url: siteUrl ? `${siteUrl}/` : undefined,
    logo: site.logoPath && siteUrl ? absoluteUrl(site.logoPath) : undefined,
    telephone: site.phone || undefined,
    email: site.email || undefined,
    address,
    sameAs: socialLinks.map(([, url]) => url),
  });
  const meaningful = Object.keys(org).filter((k) => !k.startsWith('@'));
  return meaningful.length ? org : null;
}

export function websiteLd(): Json | null {
  if (!siteUrl) return null;
  return clean({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    url: `${siteUrl}/`,
    name: displayName || undefined,
  });
}

export function breadcrumbLd(items: { label: string; href: string }[]): Json | null {
  if (!siteUrl) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.label,
      item: absoluteUrl(item.href),
    })),
  };
}

/** Product + Vehicle JSON-LD from the published specs only. */
export async function truckLd(truck: Truck): Promise<Json> {
  const s = truck.specs;
  const pricing = getPricing(truck.id);
  const images = await Promise.all(
    truckImages(truck).map(async (img) => {
      const out = await getImage({ src: img.src, width: Math.min(1200, img.src.width), format: 'jpeg', quality: 80 });
      return absoluteUrl(out.src);
    }),
  );
  const currency = pricing.price[site.currencyPrimary] !== null ? site.currencyPrimary : pricing.price.JMD !== null ? 'JMD' : 'USD';
  const amount = pricing.price[currency];
  const seats = s.seats && /^\d+$/.test(s.seats) ? Number(s.seats) : undefined;

  return clean({
    '@context': 'https://schema.org',
    '@type': ['Product', 'Vehicle'],
    name: truck.name,
    description: truck.summary,
    category: truck.category,
    brand: { '@type': 'Brand', name: 'FOTON' },
    model: truck.name.replace(/^FOTON\s+/, ''),
    url: absoluteUrl(truckPath(truck)) ?? undefined,
    image: images.filter(Boolean),
    vehicleEngine: s.engine
      ? clean({ '@type': 'EngineSpecification', name: s.engine, fuelType: s.fuel })
      : undefined,
    fuelType: s.fuel,
    vehicleTransmission: s.transmission,
    driveWheelConfiguration: s.drive_config,
    vehicleSeatingCapacity: seats,
    offers:
      amount !== null
        ? clean({
            '@type': 'Offer',
            price: amount,
            priceCurrency: currency,
            url: absoluteUrl(truckPath(truck)) ?? undefined,
            seller: site.businessName ? { '@type': 'Organization', name: site.businessName } : undefined,
          })
        : undefined,
  });
}

export const addressText = addressLines.join(', ');
