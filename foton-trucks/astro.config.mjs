// @ts-check
import { defineConfig } from 'astro/config';
import { site } from './src/data/site.config.ts';

const siteUrl = (site.siteUrl || process.env.SITE_URL || '').trim().replace(/\/+$/, '');

export default defineConfig({
  // Used for canonical links and absolute social-image URLs.
  site: siteUrl || undefined,
  // Clean URLs: /trucks/auman-r-bj4269/ is built as trucks/auman-r-bj4269/index.html
  trailingSlash: 'always',
  build: { format: 'directory' },
  compressHTML: true,
  devToolbar: { enabled: false },
});
