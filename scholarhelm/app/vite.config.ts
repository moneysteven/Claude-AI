/// <reference types="vitest/config" />
// ScholarHelm JA - build settings: React, Tailwind, the installable app
// (PWA) and the security headers file for free static hosting.
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Writes dist/_headers (read by Cloudflare Pages and Netlify) with a strict
// Content Security Policy that only allows our own files and our own
// Supabase project.
function securityHeaders(supabaseUrl: string): Plugin {
  return {
    name: 'scholarhelm-security-headers',
    apply: 'build',
    generateBundle() {
      let origin = '';
      try {
        origin = new URL(supabaseUrl).origin;
      } catch {
        throw new Error('VITE_SUPABASE_URL is missing or not a web address. Copy .env.example to .env.local and fill it in.');
      }
      const wss = origin.replace(/^http/, 'ws');
      const csp = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        `connect-src 'self' ${origin} ${wss}`,
        "worker-src 'self'",
        "manifest-src 'self'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ].join('; ');
      const headers = [
        '/*',
        `  Content-Security-Policy: ${csp}`,
        '  X-Content-Type-Options: nosniff',
        '  Referrer-Policy: no-referrer',
        '  X-Frame-Options: DENY',
        '  Cross-Origin-Opener-Policy: same-origin',
        '  Strict-Transport-Security: max-age=31536000; includeSubDomains',
        '  Permissions-Policy: geolocation=(self), camera=(self), microphone=(), payment=(), usb=(), interest-cohort=()',
        '/assets/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '/index.html',
        '  Cache-Control: no-cache',
        '/sw.js',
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
  return {
    plugins: [
      react(),
      tailwindcss(),
      securityHeaders(env.VITE_SUPABASE_URL ?? ''),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'script-defer',
        includeAssets: ['icons/icon.svg'],
        manifest: {
          name: 'ScholarHelm JA',
          short_name: 'ScholarHelm',
          description: 'School app for Jamaican schools: attendance, homework, notices, messages and the school bus.',
          lang: 'en-JM',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#F3F4F6',
          theme_color: '#0B3D1E',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Stage 4: only the app's own files are kept on the phone.
          // School data is never cached by the service worker.
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/_/],
          cleanupOutdatedCaches: true,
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
      include: ['src/**/*.test.{ts,tsx}'],
    },
  };
});
