/// <reference types="vitest/config" />
// ScholarHelm JA - build settings: React, Tailwind, the installable app
// (PWA) and the security headers file for free static hosting.
import { createHash } from 'node:crypto';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { liveBuildProblem } from './src/lib/liveBuild';
import { themeCss } from './build/themeCss';

// The opening screen's style, put inside index.html so the first paint
// does not wait for the stylesheet. The security policy allows exactly
// this text by its fingerprint (hash), and no other inline style.
const BOOT_CSS =
  'body{margin:0}.boot{display:flex;min-height:100vh;flex-direction:column;align-items:center;justify-content:center;' +
  'gap:.5rem;background:#faf8f3;color:#131614;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display",sans-serif;' +
  'text-align:center;padding:1.5rem}.boot p{margin:0}.boot-name{font-size:1.5rem;font-weight:700}.boot-small{font-size:.875rem}';
const BOOT_HASH = `'sha256-${createHash('sha256').update(BOOT_CSS).digest('base64')}'`;

/**
 * The Content Security Policy (docs/PHASES.md, step 3). The header in
 * _headers is the main one; index.html carries the same policy in a <meta>
 * tag for hosts that cannot send headers. A meta tag cannot carry
 * frame-ancestors, so that one is only in the header (and X-Frame-Options).
 */
export function contentSecurityPolicy(origin: string, header: boolean, trustedTypes = true, robotCheck = false): string {
  const wss = origin.replace(/^http/, 'ws');
  // Cloudflare Turnstile (security v3): its script and its frame, only when
  // the build has a site key. Nothing else from Cloudflare.
  const turnstile = 'https://challenges.cloudflare.com';
  return [
    "default-src 'self'",
    robotCheck ? `script-src 'self' ${turnstile}` : "script-src 'self'",
    ...(robotCheck ? [`frame-src ${turnstile}`] : []),
    `style-src 'self' ${BOOT_HASH}`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    // Checkpoint 4: the Live Map's free vector tiles (OpenFreeMap, no key). 31 December 2026: the free
    // Terrain Tiles for the hills (AWS Open Data, no key), that one folder only.
    `connect-src 'self' ${origin} ${wss} https://tiles.openfreemap.org https://s3.amazonaws.com/elevation-tiles-prod/`,
    "worker-src 'self'",
    "manifest-src 'self'",
    ...(header ? ["frame-ancestors 'none'"] : []),
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(trustedTypes ? ["require-trusted-types-for 'script'", 'trusted-types default'] : []),
  ].join('; ');
}

// Master fix Checkpoint 3: the Night styles follow Settings > Appearance (Auto, Light, Dark) as well as the
// phone. Runs on src/styles.css before Tailwind reads it (build/themeCss.ts).
function appearance(): Plugin {
  return {
    name: 'scholarhelm-appearance',
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]src[\\/]styles\.css(\?|$)/.test(id)) return null;
      return { code: themeCss(code), map: null };
    },
  };
}

// Writes dist/_headers (read by Cloudflare Pages and Netlify) with a strict
// Content Security Policy that only allows our own files and our own
// Supabase project.
function securityHeaders(supabaseUrl: string, robotCheck: boolean): Plugin {
  return {
    name: 'scholarhelm-security-headers',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        let out = html.replace('</title>', `</title>\n    <style>${BOOT_CSS}</style>`);
        // The same policy as the header, as a fallback for other hosts (first in <head>, before any script or style).
        try {
          const origin = new URL(supabaseUrl).origin;
          out = out.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(origin, false, true, robotCheck)}" />`);
        } catch {
          /* checked again in generateBundle */
        }
        // Start the connection to Supabase while the app's code downloads.
        try {
          const origin = new URL(supabaseUrl).origin;
          out = out.replace('</title>', `</title>\n    <link rel="preconnect" href="${origin}" crossorigin />`);
        } catch {
          /* checked again in generateBundle */
        }
        // Move the main stylesheet below the opening screen, so the opening
        // screen paints without waiting for it. (The app's code still waits
        // for it, so the app itself never shows unstyled.)
        const css = out.match(/\s*<link rel="stylesheet"[^>]*>/);
        if (css) out = out.replace(css[0], '').replace('    <noscript>', `    ${css[0].trim()}\n    <noscript>`);
        return out;
      },
    },
    generateBundle() {
      let origin = '';
      try {
        origin = new URL(supabaseUrl).origin;
      } catch {
        throw new Error('VITE_SUPABASE_URL is missing or not a web address. Copy .env.example to .env.local and fill it in.');
      }
      const csp = contentSecurityPolicy(origin, true, true, robotCheck);
      const swCsp = contentSecurityPolicy(origin, true, false);
      const headers = [
        '/*',
        `  Content-Security-Policy: ${csp}`,
        '  X-Content-Type-Options: nosniff',
        '  Referrer-Policy: no-referrer',
        '  X-Frame-Options: DENY',
        '  Cross-Origin-Opener-Policy: same-origin',
        '  Strict-Transport-Security: max-age=31536000; includeSubDomains',
        '  Permissions-Policy: geolocation=(self), camera=(self), microphone=(), payment=(), usb=(), interest-cohort=()',
        // The service worker gets the same policy without Trusted Types: the
        // page's default policy (src/lib/trustedTypes.ts) does not exist inside it.
        '/sw.js',
        '  ! Content-Security-Policy',
        `  Content-Security-Policy: ${swCsp}`,
        '  Cache-Control: no-cache',
        '/assets/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '/index.html',
        '  Cache-Control: no-cache',
        '',
      ].join('\n');
      this.emitFile({ type: 'asset', fileName: '_headers', source: headers });
      this.emitFile({ type: 'asset', fileName: '_redirects', source: '/*    /index.html   200\n' });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // Stage 1, Checkpoint 4: a live build (VITE_DEMO_MODE=false) must have the robot check.
  const liveProblem = mode === 'test' ? null : liveBuildProblem({ ...env, ...process.env });
  if (liveProblem) throw new Error(liveProblem);
  // Phones get Preact, a 4 KB stand-in for React's 65 KB renderer, with
  // the same components. Unit tests keep real React (mode 'test').
  const preact = mode !== 'test' && process.env.SCHOLARHELM_REACT !== '1';
  return {
    resolve: preact
      ? {
          alias: [
            { find: /^react-dom\/client$/, replacement: 'preact/compat/client' },
            { find: /^react-dom$/, replacement: 'preact/compat' },
            { find: /^react\/jsx-runtime$/, replacement: 'preact/jsx-runtime' },
            { find: /^react\/jsx-dev-runtime$/, replacement: 'preact/jsx-dev-runtime' },
            { find: /^react$/, replacement: 'preact/compat' },
          ],
        }
      : undefined,
    plugins: [
      react(),
      appearance(),
      tailwindcss(),
      securityHeaders(env.VITE_SUPABASE_URL ?? '', Boolean(env.VITE_TURNSTILE_SITE_KEY?.trim())),
      VitePWA({
        registerType: 'autoUpdate',
        // Registered from src/main.tsx right after the Trusted Types policy exists (a separate
        // registerSW.js could run first on a slow load and be blocked by the security policy).
        injectRegister: false,
        includeAssets: ['icons/icon.svg'],
        manifest: {
          name: 'ScholarHelm JA',
          short_name: 'ScholarHelm',
          description: 'School app for Jamaican schools: attendance, homework, notices, messages and the school bus.',
          lang: 'en-JM',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#FAF8F3',
          theme_color: '#FAF8F3',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Stage 4: only the app's own files are kept on the phone.
          // School data is never cached by the service worker.
          globPatterns: ['**/*.{js,mjs,css,html,svg,png,webp,woff2}'],
          // Checkpoint 4: the bundled map files (public/map, about 0.5 to 1.3 MB a parish)
          // are kept once opened, so the Live Map works with no signal. Map data only, no school data.
          runtimeCaching: [{
            urlPattern: ({ url }: { url: URL }) => url.origin === self.location.origin && url.pathname.startsWith('/map/'),
            handler: 'CacheFirst',
            options: { cacheName: 'sh-map-data', expiration: { maxEntries: 40 } },
          }],
          // The PNG logo is only for the reset email (email apps cannot show WebP).
          globIgnores: ['brand/logo-192.png'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/_/],
          cleanupOutdatedCaches: true,
          // Lock-screen alerts (web push). Does nothing until the owner sets up the keys.
          importScripts: ['push-sw.js'],
        },
      }),
    ],
    build: {
      target: 'es2020',
      sourcemap: false,
      chunkSizeWarningLimit: 300,
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'build/**/*.test.ts'],
      // Measured with: npm run test:coverage (docs/PHASES.md step 1).
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/**/__tests__/**', 'src/test/**', 'src/design/Gallery.tsx'],
        reporter: ['text-summary', 'json-summary'],
        reportsDirectory: './check-results/coverage',
      },
    },
  };
});
