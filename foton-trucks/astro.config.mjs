// @ts-check
import { defineConfig } from 'astro/config';
import { site } from './src/data/site.config.ts';

const siteUrl = site.siteUrl.trim().replace(/\/+$/, '');

export default defineConfig({
  // Your live domain from src/data/site.config.ts (blank until you set it).
  site: siteUrl || undefined,
  // Clean URLs: /trucks/auman-r-bj4269/
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
});
