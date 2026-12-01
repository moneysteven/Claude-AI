import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

declare const process: { env: Record<string, string | undefined> }
const DEMO = process.env.VITE_DEMO === '1'   // demo build for the private preview: sample data, no service worker

// base './' so the built folder works from any path (Netlify Drop, a sub-folder, or a private preview)
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: DEMO,
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'brand/logo-white.png', 'fonts/*.woff2'],
      manifest: {
        name: 'Negril Auto Control Centre',
        short_name: 'Negril Auto',
        description: 'Sales, quotes, stock and reports for Negril Auto.',
        theme_color: '#060607',
        background_color: '#060607',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,woff2,svg}'],
        navigateFallback: 'index.html',
        // never cache Supabase API calls: live data must come from the server
        runtimeCaching: [],
      },
    }),
  ],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700,
  },
})
