import type { APIRoute } from 'astro';
import { categories, trucks } from '../lib/catalog';
import { siteUrl } from '../lib/site';

/** Indexable pages only (checkout and thank-you pages are noindex and left out). */
const paths = [
  '/',
  '/trucks/',
  ...categories.map((c) => `/trucks/${c.slug}/`),
  ...trucks.map((t) => `/trucks/${t.id}/`),
  '/compare/',
  '/quote/',
  '/about-this-site/',
  '/legal/terms/',
  '/legal/deposits-and-refunds/',
  '/legal/privacy/',
];

export const GET: APIRoute = () => {
  const urls = siteUrl
    ? paths.map((p) => `  <url><loc>${siteUrl}${p}</loc></url>`).join('\n')
    : '  <!-- Set siteUrl in src/data/site.config.ts (or SITE_URL at build time) to list pages here. -->';
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
