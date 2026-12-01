import data from '../data/trucks.json';
import { specGroups } from '../data/spec-labels';

export interface Truck {
  id: string;
  name: string;
  category: CategoryName;
  summary: string;
  source_url: string;
  source_label: string;
  brochure_urls?: string[];
  related_urls?: string[];
  chassis_notes?: string;
  chassis_class?: string;
  specs: Record<string, string>;
  images: string[];
  image_notes: string;
}

export type CategoryName = 'Tippers' | 'Refrigerated' | 'Tractor Heads' | 'Cargo' | 'Mixers';

export interface Category {
  name: CategoryName;
  slug: string;
  /** Used in page titles, e.g. "Foton tipper trucks for sale". */
  plural: string;
  blurb: string;
}

/** Category order used everywhere (nav, tiles, filters). */
export const categories: Category[] = [
  { name: 'Tippers', slug: 'tippers', plural: 'tipper trucks', blurb: 'Heavy 8×4 and 6×4 dump trucks for quarry, construction and bulk haulage.' },
  { name: 'Refrigerated', slug: 'refrigerated', plural: 'refrigerated trucks', blurb: 'Job Ready refrigerated trucks for cold-chain distribution, from medium-heavy to light/medium chassis.' },
  { name: 'Tractor Heads', slug: 'tractor-heads', plural: 'tractor heads', blurb: '6×4 prime movers with automated transmissions for long-haul and container work.' },
  { name: 'Cargo', slug: 'cargo', plural: 'cargo trucks', blurb: 'Heavy-duty commercial trucks for container, bulk, tanker and logistics work.' },
  { name: 'Mixers', slug: 'mixers', plural: 'concrete mixer trucks', blurb: 'Concrete mixer trucks for ready-mix and construction sites.' },
];

export const trucks: Truck[] = data.trucks as Truck[];

export const currencyNote: string = data.currency_note;

export function getTruck(id: string): Truck | undefined {
  return trucks.find((t) => t.id === id);
}

export function categoryOf(truck: Truck): Category {
  const c = categories.find((c) => c.name === truck.category);
  if (!c) throw new Error(`Unknown category "${truck.category}" on ${truck.id}`);
  return c;
}

export function trucksIn(category: CategoryName): Truck[] {
  return trucks.filter((t) => t.category === category);
}

/**
 * The Aumark S is a light/medium truck. The brief requires it to be labelled
 * clearly so it is never mistaken for a heavy tipper or tractor.
 */
export function classLabel(truck: Truck): string | undefined {
  if (truck.chassis_class) return 'Light & medium refrigerated';
  return undefined;
}

/** Strip the leading "FOTON " for compact headings; the full name is kept elsewhere. */
export function shortName(truck: Truck): string {
  return truck.name.replace(/^FOTON\s+/i, '');
}

// ── Sources ──────────────────────────────────────────────────────────────────

const publishers: Record<string, string> = {
  'fotonintl.com': 'Foton International',
  'foton.cl': 'Foton Chile',
  'foton.co.nz': 'Foton New Zealand',
  'foton.mx': 'Foton Mexico',
  'files.foton.mx': 'Foton Mexico',
  'fotonmotor.co.za': 'Foton Trucks South Africa',
  'fotonmotor.com': 'Foton Motor (corporate)',
};

export function publisherOf(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, '');
  const name = publishers[host];
  if (!name) throw new Error(`No publisher name for ${host}; add it to publishers in src/lib/catalog.ts`);
  return name;
}

// ── Specs ────────────────────────────────────────────────────────────────────

/** Adds thousands separators to plain whole numbers ("65000" → "65,000"). Everything else is shown exactly as published. */
export function formatSpecValue(value: string): string {
  if (/^\d{4,}$/.test(value)) return Number(value).toLocaleString('en-US');
  return value;
}

function labelFromKey(key: string): string {
  const s = key.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Every known spec key with its label, in display order. */
export const specOrder: { key: string; label: string; group: string }[] = specGroups.flatMap((g) =>
  Object.entries(g.keys).map(([key, label]) => ({ key, label, group: g.title })),
);

export interface SpecRow {
  key: string;
  label: string;
  value: string;
}

/** Spec rows for one truck, grouped. Only fields that are published appear. */
export function specSections(truck: Truck): { title: string; rows: SpecRow[] }[] {
  const known = new Set(specOrder.map((s) => s.key));
  const sections = specGroups
    .map((g) => ({
      title: g.title,
      rows: Object.entries(g.keys)
        .filter(([key]) => truck.specs[key] !== undefined && truck.specs[key] !== '')
        .map(([key, label]) => ({ key, label, value: formatSpecValue(truck.specs[key]) })),
    }))
    .filter((s) => s.rows.length > 0);

  const extra = Object.entries(truck.specs)
    .filter(([key, v]) => !known.has(key) && v !== '')
    .map(([key, v]) => ({ key, label: labelFromKey(key), value: formatSpecValue(v) }));
  if (extra.length) sections.push({ title: 'Other published details', rows: extra });
  return sections;
}

export function labelFor(key: string): string {
  return specOrder.find((s) => s.key === key)?.label ?? labelFromKey(key);
}

/** One-line key spec for cards: drive configuration · power · engine. */
export function keySpecLine(truck: Truck): string {
  const s = truck.specs;
  const power = s.power?.split(' @ ')[0];
  return [s.drive_config, power, s.engine?.split(/\s*\(/)[0]].filter(Boolean).join(' · ');
}

/** Meta-description length text: cut at a word boundary. */
export function clip(text: string, max = 158): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '') + '…';
}
