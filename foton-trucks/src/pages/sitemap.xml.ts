import type { APIRoute } from 'astro';
import { trucks, CATEGORIES, siteUrl, truckPath } from '../lib/site';

/**
 * sitemap.xml built from the truck data. Needs `siteUrl` in
 * src/data/site.config.ts — sitemaps require absolute URLs.
 */
export const GET: APIRoute = () => {
  const paths = [
    '/',
    '/trucks/',
    ...CATEGORIES.map((c) => `/trucks/category/${c.slug}/`),
    ...trucks.map((t) => truckPath(t)),
    '/compare/',
    '/quote/',
    '/about/',
    '/legal/terms/',
    '/legal/privacy/',
    '/legal/deposits-refunds/',
  ];
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const body = siteUrl
    ? paths.map((p) => `  <url><loc>${esc(siteUrl + p)}</loc></url>`).join('\n')
    : `  <!-- Set siteUrl in src/data/site.config.ts to publish a sitemap. Pages: ${paths.join(' ')} -->`;
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
